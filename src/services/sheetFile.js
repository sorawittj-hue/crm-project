import localforage from 'localforage';
import { create } from 'zustand';
import { queryClient } from '../lib/queryClient';
import { keepForAccount, readSalesWorkbook } from '../utils/salesSheet';
import { deleteSalesSheet, fetchSavedFileTime, saveSalesSheet } from './apiSalesSheet';

/**
 * The link between the app and a workbook on this computer. The browser is only ever asked for permission to
 * read, so the app cannot change the file. The link lives in this browser and belongs to one account.
 */

const CHECK_EVERY = 60_000;
const SAVE_AGAIN_AFTER = 60 * 60_000; // Keeps "last read" fresh while the file stays the same
const MAX_BYTES = 20 * 1024 * 1024;
const READ = { mode: 'read' };

const PROBLEMS = {
  protected: 'ไฟล์นี้ใส่รหัสหรือถูกบริษัทเข้ารหัสไว้ แอพจึงอ่านไม่ได้',
  damaged: 'เปิดไฟล์นี้ไม่ได้ ต้องเป็นไฟล์ Excel นามสกุล .xlsx',
  layout: 'ไม่พบตารางยอดขายในไฟล์นี้ ต้องมีชีตที่มีหัวตาราง เดือนที่ และ ยอด ตามด้วยชื่อพนักงาน',
  person: 'ไม่พบคนที่เลือกไว้ในไฟล์ เลือกไฟล์อีกครั้งเพื่อตั้งค่าใหม่',
  large: 'ไฟล์ใหญ่เกิน 20 MB',
  older: 'ไฟล์บนเครื่องนี้เก่ากว่ายอดที่บันทึกไว้ รอให้ OneDrive ซิงก์ หรือเลือกไฟล์อีกครั้ง',
  missing: 'ไม่พบไฟล์ที่เดิม อาจถูกย้ายหรือเปลี่ยนชื่อ เลือกไฟล์อีกครั้ง',
  busy: 'อ่านไฟล์ไม่ได้ชั่วคราว จะลองใหม่ให้เองใน 1 นาที',
  save: 'อ่านไฟล์ได้ แต่บันทึกไม่ได้ จะลองใหม่ให้เองใน 1 นาที',
};
export const sheetProblem = (error) => PROBLEMS[error?.code] || PROBLEMS[error?.name === 'NotFoundError' ? 'missing' : 'busy'];

export const canFollowFile = () => typeof window !== 'undefined' && 'showOpenFilePicker' in window;

let links = null;
const store = () => (links ||= localforage.createInstance({ name: 'NovaSalesFile', storeName: 'links', driver: localforage.INDEXEDDB }));

/** status: 'none' no file on this computer, 'ask' needs permission again, 'ready', 'problem' */
const EMPTY = { status: 'none', problem: '', fileName: '', year: null, reading: false };
export const useSheetFile = create(() => EMPTY);
const show = (changes) => useSheetFile.setState(changes);

const readFigures = async (file) => {
  if (file.size > MAX_BYTES) throw Object.assign(new Error('File too large'), { code: 'large' });
  return readSalesWorkbook(await file.arrayBuffer());
};

/** Asks for a file. Resolves to `{ file, handle, figures }`, or null when the person cancels. */
export async function pickSheetFile() {
  let handle;
  try {
    [handle] = await window.showOpenFilePicker({
      id: 'sales-file',
      types: [{ description: 'Excel', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }],
    });
  } catch (error) {
    if (error.name === 'AbortError') return null;
    throw error;
  }
  const file = await handle.getFile();
  return { file, handle, figures: await readFigures(file) };
}

/** The same for browsers that cannot keep a link to a file: read once from a file input. */
export const readSheetFile = async (file) => ({ file, handle: null, figures: await readFigures(file) });

let last = { userId: null, modified: 0, savedAt: 0 };

async function save(userId, file, figures, choice) {
  const data = keepForAccount(figures, choice);
  await saveSalesSheet({ data, fileName: file.name, modified: file.lastModified }).catch((error) => {
    console.error('Unable to save the sales file figures:', error);
    throw Object.assign(new Error('Not saved'), { code: 'save' });
  });
  last = { userId, modified: file.lastModified, savedAt: Date.now() };
  await queryClient.invalidateQueries({ queryKey: ['sales_sheet', userId] });
}

/** Starts using a picked file. `choice` is `{ me, everyone, useTargets }`. */
export async function linkSheetFile(userId, { file, handle, figures }, choice) {
  await save(userId, file, figures, choice);
  if (handle) {
    await store().setItem(userId, { handle, choice, year: figures.year });
    show({ status: 'ready', problem: '', fileName: file.name, year: figures.year });
  }
}

/** Reads the linked file when it changed. `always` reads it even when it looks the same. */
export async function readLinkedFile(userId, { always = false } = {}) {
  if (useSheetFile.getState().reading) return;
  show({ reading: true });
  try {
    const link = canFollowFile() ? await store().getItem(userId) : null;
    if (!link) return show({ status: 'none', problem: '' });
    show({ fileName: link.handle.name });
    if (await link.handle.queryPermission(READ) !== 'granted') return show({ status: 'ask', problem: '' });

    const file = await link.handle.getFile();
    const fresh = last.userId === userId && last.modified === file.lastModified && Date.now() - last.savedAt < SAVE_AGAIN_AFTER;
    if (fresh && !always) return show({ status: 'ready', problem: '' });
    const figures = await readFigures(file);
    const saved = await fetchSavedFileTime(figures.year);
    if (saved === null && link.year === figures.year) {
      // The figures were removed on another device, so this link has ended too
      await store().removeItem(userId);
      return show(EMPTY);
    }
    // A second computer whose copy has not synced yet must not bring old figures back
    if (file.lastModified < saved) throw Object.assign(new Error('Older file'), { code: 'older' });
    await save(userId, file, figures, link.choice);
    if (link.year !== figures.year) await store().setItem(userId, { ...link, year: figures.year });
    return show({ status: 'ready', problem: '', year: figures.year });
  } catch (error) {
    if (!error.code) console.warn('Sales file not read:', error);
    return show({ status: 'problem', problem: sheetProblem(error) });
  } finally {
    show({ reading: false });
  }
}

/** Must run from a click, or the browser refuses to ask. */
export async function allowLinkedFile(userId) {
  const link = await store().getItem(userId);
  if (link && await link.handle.requestPermission(READ) === 'granted') await readLinkedFile(userId, { always: true });
}

/** Goes back to the figures the app had before, on every device. The file itself is not touched. */
export async function unlinkSheetFile(userId) {
  await deleteSalesSheet();
  if (canFollowFile()) await store().removeItem(userId);
  show(EMPTY);
  queryClient.removeQueries({ queryKey: ['sheet_checked', userId] });
  await Promise.all([['sales_sheet', userId], ['deals', userId]].map((queryKey) => queryClient.invalidateQueries({ queryKey })));
}

/** Keeps the figures up to date while the app is open. Returns a function that stops it. */
export function followSheetFile(userId) {
  const check = () => readLinkedFile(userId);
  const onShow = () => document.visibilityState === 'visible' && check();
  check();
  const timer = setInterval(check, CHECK_EVERY);
  document.addEventListener('visibilitychange', onShow);
  return () => {
    clearInterval(timer);
    document.removeEventListener('visibilitychange', onShow);
    show(EMPTY);
  };
}
