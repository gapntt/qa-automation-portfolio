// @ts-check
const { test, expect } = require('@playwright/test');

const BASE = 'http://localhost:5001';

test.describe('🏥 Clinic Booking Demo', () => {

  test('DEMO-01 | คนไข้ที่ 1 — นายสมชาย จองคิว 09:00', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForTimeout(800);

    await page.fill('[name="name"]', 'นายสมชาย ใจดี');
    await page.waitForTimeout(500);
    await page.fill('[name="phone"]', '081-111-2222');
    await page.waitForTimeout(500);
    await page.fill('[name="reason"]', 'ไข้สูง 38.5 มีน้ำมูก ปวดเมื่อยตัว');
    await page.waitForTimeout(500);

    // เลือกวันที่
    await page.selectOption('[name="date"]', { index: 1 });
    await page.waitForTimeout(1000);

    // กด slot 09:00
    await page.locator('.slot-btn', { hasText: '09:00' }).click();
    await page.waitForTimeout(600);

    // ยืนยัน
    await page.click('button[type="submit"]');
    await page.waitForURL(/confirm/, { timeout: 5000 });
    await page.waitForTimeout(1500);

    await expect(page.locator('.booking-id')).toBeVisible();
    const id = await page.locator('.booking-id').textContent();
    console.log('  ✅ Booking ID:', id?.trim());
  });

  test('DEMO-02 | คนไข้ที่ 2 — น.ส.วิไลพร จองคิว 10:00', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForTimeout(800);

    await page.fill('[name="name"]', 'น.ส.วิไลพร แก้วใส');
    await page.waitForTimeout(500);
    await page.fill('[name="phone"]', '082-333-4444');
    await page.waitForTimeout(500);
    await page.fill('[name="reason"]', 'ปวดหัวข้างเดียว ตาพร่า เป็นมา 2 วัน');
    await page.waitForTimeout(500);

    await page.selectOption('[name="date"]', { index: 1 });
    await page.waitForTimeout(1000);

    await page.locator('.slot-btn', { hasText: '10:00' }).click();
    await page.waitForTimeout(600);

    await page.click('button[type="submit"]');
    await page.waitForURL(/confirm/, { timeout: 5000 });
    await page.waitForTimeout(1500);

    const id = await page.locator('.booking-id').textContent();
    console.log('  ✅ Booking ID:', id?.trim());
  });

  test('DEMO-03 | คนไข้ที่ 3 — นายประสิทธิ์ จองคิว 13:00', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForTimeout(800);

    await page.fill('[name="name"]', 'นายประสิทธิ์ ทองดี');
    await page.waitForTimeout(500);
    await page.fill('[name="phone"]', '083-555-6666');
    await page.waitForTimeout(500);
    await page.fill('[name="reason"]', 'ตรวจสุขภาพประจำปี');
    await page.waitForTimeout(500);

    await page.selectOption('[name="date"]', { index: 1 });
    await page.waitForTimeout(1000);

    await page.locator('.slot-btn', { hasText: '13:00' }).click();
    await page.waitForTimeout(600);

    await page.click('button[type="submit"]');
    await page.waitForURL(/confirm/, { timeout: 5000 });
    await page.waitForTimeout(1500);

    const id = await page.locator('.booking-id').textContent();
    console.log('  ✅ Booking ID:', id?.trim());
  });

  test('DEMO-04 | ทดสอบจอง slot ที่เต็มแล้ว — 09:00 ต้อง disabled', async ({ page }) => {
    await page.goto(BASE);
    await page.waitForTimeout(800);

    await page.selectOption('[name="date"]', { index: 1 });
    await page.waitForTimeout(1200);

    // 09:00 ต้อง disabled แล้ว
    const slot = page.locator('.slot-btn', { hasText: '09:00' });
    await expect(slot).toBeDisabled();
    await page.waitForTimeout(1000);
    console.log('  ✅ Slot 09:00 disabled เรียบร้อย — ป้องกันจองซ้ำได้');
  });

  test('DEMO-05 | Admin — Login และดูรายการทั้งหมด', async ({ page }) => {
    await page.goto(`${BASE}/admin`);
    await page.waitForTimeout(800);

    // Login
    await page.fill('[name="password"]', '1234');
    await page.waitForTimeout(500);
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin$/, { timeout: 5000 });
    await page.waitForTimeout(1500);

    // ดู stats
    const total = await page.locator('.stat-card').first().locator('.fs-2').textContent();
    console.log('  📊 นัดทั้งหมด:', total?.trim(), 'รายการ');
    await page.waitForTimeout(1000);
  });

  test('DEMO-06 | Admin — ยืนยันนัดของ นายสมชาย', async ({ page }) => {
    await page.goto(`${BASE}/admin`);
    await page.fill('[name="password"]', '1234');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin$/, { timeout: 5000 });
    await page.waitForTimeout(1200);

    // เปลี่ยนสถานะแถวแรก → ยืนยัน
    const firstRow = page.locator('tbody tr').first();
    await firstRow.locator('select[name="status"]').selectOption('confirmed');
    await page.waitForTimeout(600);
    await firstRow.locator('button[title="บันทึก"]').click();
    await page.waitForURL(/\/admin/, { timeout: 5000 });
    await page.waitForTimeout(1500);

    console.log('  ✅ เปลี่ยนสถานะเป็น "ยืนยันแล้ว" สำเร็จ');
  });

  test('DEMO-07 | Admin — Export Excel', async ({ page }) => {
    await page.goto(`${BASE}/admin`);
    await page.fill('[name="password"]', '1234');
    await page.click('button[type="submit"]');
    await page.waitForURL(/\/admin$/, { timeout: 5000 });
    await page.waitForTimeout(1000);

    // คลิก Export
    const [ download ] = await Promise.all([
      page.waitForEvent('download'),
      page.click('a[href="/admin/export"]'),
    ]);
    await page.waitForTimeout(1500);

    console.log('  ✅ Export ไฟล์:', download.suggestedFilename());
  });

  test('DEMO-08 | คนไข้ตรวจสอบสถานะด้วย Booking ID', async ({ page }) => {
    await page.goto(`${BASE}/status`);
    await page.waitForTimeout(800);

    await page.fill('[name="id"]', 'CLN-20260301-001');
    await page.waitForTimeout(500);
    await page.click('button[type="submit"]');
    await page.waitForTimeout(1500);

    const badge = page.locator('.badge').first();
    const status = await badge.textContent();
    console.log('  ✅ สถานะของ CLN-20260301-001:', status?.trim());
  });

});
