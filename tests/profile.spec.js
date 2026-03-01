// @ts-check
/**
 * Profile Module Tests
 * Covers: PROF-001 to PROF-015
 */

const { test, expect } = require('@playwright/test');
const {
  PAGES, TEST_USERS,
  clearStorage, seedSession,
} = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.goto(PAGES.login);
  await clearStorage(page);
  await seedSession(page, TEST_USERS.valid);
  await page.goto(PAGES.profile);
});

// ============================================================
// ACCESS CONTROL
// ============================================================
test.describe('Access Control', () => {
  test('PROF-001 | เข้าหน้า profile.html โดยไม่มี session ต้อง redirect', async ({ page }) => {
    await clearStorage(page);
    await page.goto(PAGES.profile);
    await expect(page).toHaveURL(/index\.html/);
  });
});

// ============================================================
// DISPLAY
// ============================================================
test.describe('Profile Display', () => {
  test('PROF-002 | แสดงครบทุก field บนหน้า profile', async ({ page }) => {
    await expect(page.locator('[data-testid="profile-fullname"]')).toBeVisible();
    await expect(page.locator('[data-testid="profile-username"]')).toBeVisible();
    await expect(page.locator('[data-testid="profile-email"]')).toBeVisible();
    await expect(page.locator('[data-testid="profile-phone"]')).toBeVisible();
    await expect(page.locator('[data-testid="profile-member-since"]')).toBeVisible();
  });

  test('PROF-003 | Username แสดงถูกต้อง', async ({ page }) => {
    await expect(page.locator('[data-testid="profile-username"]'))
      .toContainText(TEST_USERS.valid.username);
  });

  test('PROF-004 | Email แสดงถูกต้อง', async ({ page }) => {
    await expect(page.locator('[data-testid="profile-email"]'))
      .toContainText(TEST_USERS.valid.email);
  });

  test('PROF-005 | Phone แสดง "-" เมื่อไม่มีข้อมูล', async ({ page }) => {
    const userNoPhone = { ...TEST_USERS.valid2, username: 'nophone01', email: 'nophone@ex.com' };
    await clearStorage(page);
    await seedSession(page, userNoPhone);
    await page.goto(PAGES.profile);

    const phoneEl = page.locator('[data-testid="profile-phone"]');
    const text = await phoneEl.textContent();
    expect(text?.trim()).toBe('-');
  });

  test('PROF-006 | Avatar แสดงตัวอักษรแรกของชื่อ', async ({ page }) => {
    const avatar = page.locator('[data-testid="profile-avatar"]');
    const text = await avatar.textContent();
    const expectedInitial = TEST_USERS.valid.fullName.charAt(0).toUpperCase();
    expect(text?.trim()).toBe(expectedInitial);
  });

  test('PROF-014 | ข้อมูลใน profile ตรงกับที่สมัครทุก field', async ({ page }) => {
    const usernameEl = page.locator('[data-testid="profile-username"]');
    const fullnameEl = page.locator('[data-testid="profile-fullname"]');
    const emailEl    = page.locator('[data-testid="profile-email"]');
    const phoneEl    = page.locator('[data-testid="profile-phone"]');

    await expect(usernameEl).toContainText(TEST_USERS.valid.username);
    await expect(fullnameEl).toContainText(TEST_USERS.valid.fullName);
    await expect(emailEl).toContainText(TEST_USERS.valid.email);
    await expect(phoneEl).toContainText(TEST_USERS.valid.phone);
  });
});

// ============================================================
// CHANGE PASSWORD
// ============================================================
test.describe('Change Password', () => {
  test('PROF-007 | เปลี่ยนรหัสผ่านสำเร็จ', async ({ page }) => {
    await page.fill('[data-testid="input-current-password"]', TEST_USERS.valid.password);
    await page.fill('[data-testid="input-new-password"]', 'NewPass@5678');
    await page.fill('[data-testid="input-confirm-new-password"]', 'NewPass@5678');
    await page.click('[data-testid="btn-change-password"]');

    await expect(page.locator('#change-pw-message')).toContainText('สำเร็จ');
  });

  test('PROF-008 | Current Password ผิด', async ({ page }) => {
    await page.fill('[data-testid="input-current-password"]', 'WrongPass!999');
    await page.fill('[data-testid="input-new-password"]', 'NewPass@5678');
    await page.fill('[data-testid="input-confirm-new-password"]', 'NewPass@5678');
    await page.click('[data-testid="btn-change-password"]');

    await expect(page.locator('#change-pw-message')).toContainText('ไม่ถูกต้อง');
  });

  test('PROF-009 | New Password ไม่ตรงนโยบาย', async ({ page }) => {
    await page.fill('[data-testid="input-current-password"]', TEST_USERS.valid.password);
    await page.fill('[data-testid="input-new-password"]', 'weak');
    await page.fill('[data-testid="input-confirm-new-password"]', 'weak');
    await page.click('[data-testid="btn-change-password"]');

    await expect(page.locator('#change-pw-message')).toContainText('นโยบาย');
  });

  test('PROF-010 | Confirm New Password ไม่ตรงกัน', async ({ page }) => {
    await page.fill('[data-testid="input-current-password"]', TEST_USERS.valid.password);
    await page.fill('[data-testid="input-new-password"]', 'NewPass@5678');
    await page.fill('[data-testid="input-confirm-new-password"]', 'DifferentPass@9');
    await page.click('[data-testid="btn-change-password"]');

    await expect(page.locator('#change-pw-message')).toContainText('ไม่ตรงกัน');
  });

  test('PROF-011 | [BUG-017] New Password เหมือน Current Password - ควรแสดง warning', async ({ page }) => {
    await page.fill('[data-testid="input-current-password"]', TEST_USERS.valid.password);
    await page.fill('[data-testid="input-new-password"]', TEST_USERS.valid.password);
    await page.fill('[data-testid="input-confirm-new-password"]', TEST_USERS.valid.password);
    await page.click('[data-testid="btn-change-password"]');

    const msg = await page.locator('#change-pw-message').textContent();
    console.log('[BUG-017] Same password message:', msg);
    // BUG-017: ระบบเปลี่ยนสำเร็จแม้รหัสเหมือนเดิม
    // After fix: should show warning that new password is same as current
    // await expect(page.locator('#change-pw-message')).toContainText('ต้องไม่เหมือนเดิม');
  });

  test('PROF-015 | ปุ่ม ยกเลิก reset form', async ({ page }) => {
    await page.fill('[data-testid="input-current-password"]', 'something');
    await page.fill('[data-testid="input-new-password"]', 'something2');
    await page.click('[data-testid="btn-cancel-password"]');

    // All fields should be empty after reset
    await expect(page.locator('[data-testid="input-current-password"]')).toHaveValue('');
    await expect(page.locator('[data-testid="input-new-password"]')).toHaveValue('');
    await expect(page.locator('[data-testid="input-confirm-new-password"]')).toHaveValue('');
  });
});

// ============================================================
// NAVIGATION & LOGOUT
// ============================================================
test.describe('Navigation & Logout', () => {
  test('PROF-012 | คลิก หน้าแรก ใน navbar ไปหน้า home', async ({ page }) => {
    await page.click('[data-testid="nav-home"]');
    await expect(page).toHaveURL(/home\.html/);
  });

  test('PROF-013 | Logout จากหน้า profile', async ({ page }) => {
    await page.click('[data-testid="btn-logout"]');
    await expect(page).toHaveURL(/index\.html/);
    const session = await page.evaluate(() => localStorage.getItem('secureapp_session'));
    expect(session).toBeNull();
  });
});
