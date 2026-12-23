import { test, expect } from '@playwright/test';

// Runs in the guest trial, whose data stays in the browser, so it needs no account
// and never touches real records.
test('a guest can create a deal, close it as won, and see it in the month total', async ({ page }) => {
  await page.goto('/login');
  await page.getByRole('button', { name: 'ลองใช้ก่อนโดยไม่ต้องสมัคร' }).click();
  await page.getByText('ดูเองก่อน').click();
  await page.getByRole('button', { name: 'รับทราบ' }).click();

  await page.goto('/pipeline');
  const summary = page.getByLabel('สรุปประจำเดือน');
  const wonBefore = Number((await summary.getByText(/^ปิดได้ \d+ ดีล$/).textContent()).match(/\d+/)[0]);

  await page.getByRole('button', { name: 'สร้างดีล' }).first().click();
  const form = page.getByRole('dialog');
  await form.getByLabel('ชื่อบริษัท').fill('บริษัท ทดสอบ จำกัด');
  await form.getByLabel('ชื่อดีล').fill('ดีลทดสอบ');
  await form.getByLabel('มูลค่า (บาท)').fill('100000');
  const due = new Date(Date.now() + 45 * 86_400_000).toISOString().slice(0, 10); // always another month
  await form.getByLabel('คาดว่าจะปิด').fill(due);
  await form.getByRole('button', { name: 'สร้างดีล' }).click();

  // The board turns to the month the deal is due in
  await page.getByRole('heading', { name: 'บริษัท ทดสอบ จำกัด' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'ปิดได้', exact: true }).click();
  const close = page.getByRole('dialog').last();
  await close.getByRole('button', { name: 'ราคาดีกว่าคู่แข่ง' }).click();
  await close.getByRole('button', { name: 'บันทึกว่าปิดได้' }).click();

  await summary.getByRole('button', { name: 'เดือนนี้' }).click();
  await expect(summary.getByText(`ปิดได้ ${wonBefore + 1} ดีล`)).toBeVisible();
  await expect(page.getByRole('heading', { name: 'บริษัท ทดสอบ จำกัด' })).toBeVisible();
});
