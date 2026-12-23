import { useEffect, useRef, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { Download, Loader2, Upload } from 'lucide-react';
import { useAccessGuard } from '../../hooks/useAccessGuard';
import { useAuth } from '../../hooks/useAuth';
import { getAutoBackupHistory } from '../../hooks/useAutoBackup';
import { exportWorkspaceData, factoryResetWorkspace, restoreWorkspaceData } from '../../services/apiBackup';
import { downloadCsv, downloadJson } from '../../utils/exportUtils';
import { toISODate } from '../../utils/workQueue';
import ConfirmDialog from '../ui/ConfirmDialog';
import { Button } from '../ui/Button';
import { useToast } from '../ui/Toast';
import { Row, Rows, Section } from './parts';

const TABLES = [['deals', 'ดีล'], ['customers', 'ลูกค้า'], ['activities', 'กิจกรรม']];
const flat = (rows) => rows.map((row) => Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v && typeof v === 'object' ? JSON.stringify(v) : v])));
const countText = (data) => TABLES.map(([key, label]) => `${(data?.[key] || []).length} ${label}`).join(' · ');

export function BackupSection() {
  const { user } = useAuth();
  const { premium } = useAccessGuard();
  const { success, error } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef(null);
  const [busy, setBusy] = useState(null);
  const [history, setHistory] = useState(null);
  const [restoring, setRestoring] = useState(null); // backup waiting for confirmation
  const [resetting, setResetting] = useState(false);

  useEffect(() => {
    (user?.id ? getAutoBackupHistory(user.id) : Promise.resolve([])).then(setHistory, () => setHistory([]));
  }, [user?.id]);

  const refresh = () => Promise.all(TABLES.map(([key]) => queryClient.invalidateQueries({ queryKey: [key] })));

  const run = async (name, task, failure) => {
    setBusy(name);
    try {
      await task();
    } catch (err) {
      error(failure);
      throw err;
    } finally {
      setBusy(null);
    }
  };

  const exportJson = () => run('json', async () => {
    const file = await exportWorkspaceData(user.id);
    downloadJson(file, `nova-crm-backup-${toISODate(new Date())}`);
    success(`สำรองแล้ว: ${countText(file.data)}`);
  }, 'สำรองข้อมูลไม่สำเร็จ ลองใหม่อีกครั้ง').catch(() => {});

  const exportCsv = (table, label) => run(table, async () => {
    const { data } = await exportWorkspaceData(user.id);
    if (!data[table].length) return error(`ยังไม่มีข้อมูล${label}`);
    downloadCsv(flat(data[table]), `nova-crm-${table}-${toISODate(new Date())}`);
    return success(`ดาวน์โหลด${label} ${data[table].length} รายการแล้ว`);
  }, 'ส่งออกไม่สำเร็จ ลองใหม่อีกครั้ง').catch(() => {});

  const pickFile = async (e) => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      const backup = JSON.parse(await file.text());
      if (!TABLES.some(([key]) => Array.isArray(backup?.data?.[key]))) throw new Error('not a backup');
      setRestoring({ backup, from: file.name });
    } catch {
      error('ไฟล์นี้ไม่ใช่ไฟล์สำรองของ Nova CRM');
    }
  };

  const restore = () => run('restore', async () => {
    await restoreWorkspaceData(restoring.backup, user.id);
    await refresh();
    success('กู้คืนข้อมูลแล้ว');
  }, 'กู้คืนไม่สำเร็จ ข้อมูลบางส่วนอาจถูกเขียนไปแล้ว ลองอีกครั้งได้');

  const reset = () => run('reset', async () => {
    await factoryResetWorkspace(user.id);
    await refresh();
    success('ล้างข้อมูลแล้ว');
  }, 'ล้างข้อมูลไม่ครบ ลองใหม่อีกครั้ง');

  const icon = (name, Icon) => (busy === name ? <Loader2 size={15} className="animate-spin" /> : <Icon size={15} />);

  return (
    <div className="space-y-4">
      <Section title="สำรองและส่งออก">
        <Rows>
          <Row label="ไฟล์สำรองทั้งหมด" note="ใช้กู้คืนกลับเข้าระบบได้">
            <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => premium(exportJson)}>{icon('json', Download)} ดาวน์โหลด</Button>
          </Row>
          <Row label="ตาราง CSV" note="เปิดใน Excel ได้" className="flex-wrap">
            <span className="flex gap-2">
              {TABLES.map(([key, label]) => (
                <Button key={key} variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => premium(() => exportCsv(key, label))}>{icon(key, Download)} {label}</Button>
              ))}
            </span>
          </Row>
          <Row label="กู้คืนจากไฟล์" note="รายการเดิมจะถูกแทนที่ รายการที่หายไปจะกลับมา">
            <input ref={fileRef} type="file" accept=".json,application/json" onChange={pickFile} className="hidden" aria-label="ไฟล์สำรอง" />
            <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => premium(() => fileRef.current?.click())}>{icon('restore', Upload)} เลือกไฟล์</Button>
          </Row>
        </Rows>
      </Section>

      <Section title="สำรองอัตโนมัติ" note="วันละครั้ง ย้อนหลัง 7 วัน เก็บในเบราว์เซอร์นี้">
        {history === null && <p className="text-sm text-ink-3">กำลังโหลด</p>}
        {history?.length === 0 && <p className="text-sm text-ink-3">ยังไม่มีไฟล์สำรองในเบราว์เซอร์นี้</p>}
        {history?.length > 0 && (
          <Rows>
            {history.map((b) => {
              const when = new Date(b.date).toLocaleString('th-TH', { dateStyle: 'medium', timeStyle: 'short' });
              return (
                <Row key={b.id} label={when} note={`${b.dealsCount} ดีล · ${b.customersCount} ลูกค้า · ${b.activitiesCount} กิจกรรม`}>
                  <Button variant="outline" size="sm" disabled={Boolean(busy)} onClick={() => premium(() => setRestoring({ backup: b.data, from: when }))}>กู้คืน</Button>
                </Row>
              );
            })}
          </Rows>
        )}
      </Section>

      <Section
        title="ล้างข้อมูลทั้งหมด"
        note="ลบดีล ลูกค้า และกิจกรรมของคุณถาวร ไม่กระทบข้อมูลของคนอื่น"
        action={<Button variant="destructive" size="sm" disabled={Boolean(busy)} onClick={() => premium(() => setResetting(true))}>ล้างข้อมูล</Button>}
      />

      <ConfirmDialog
        open={Boolean(restoring)}
        onOpenChange={(open) => !open && setRestoring(null)}
        variant="warning"
        title="กู้คืนข้อมูลชุดนี้?"
        description={restoring ? `${restoring.from} มี ${countText(restoring.backup.data)} รายการที่ตรงกันจะถูกแทนที่ด้วยข้อมูลในไฟล์` : ''}
        confirmLabel="กู้คืน"
        onConfirm={restore}
      />
      <ConfirmDialog
        open={resetting}
        onOpenChange={setResetting}
        title="ล้างข้อมูลทั้งหมด?"
        description="ดีล ลูกค้า และกิจกรรมทั้งหมดของคุณจะถูกลบถาวร ถ้ายังไม่ได้ดาวน์โหลดไฟล์สำรอง ให้กดยกเลิกแล้วทำก่อน"
        confirmLabel="ล้างข้อมูลทั้งหมด"
        onConfirm={reset}
      />
    </div>
  );
}
