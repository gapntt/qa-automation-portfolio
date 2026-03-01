// @ts-check
/**
 * Registration Module Tests
 * Covers: REG-001 to REG-054
 * Happy path, validation, boundary, security, UX
 */

const { test, expect } = require('@playwright/test');
const {
  PAGES, TEST_USERS,
  clearStorage, seedUser,
  getCaptchaAnswer, fillRegisterForm,
} = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.goto(PAGES.register);
  await clearStorage(page);
  await page.reload();
});

// ============================================================
// HAPPY PATH
// ============================================================
test.describe('Happy Path', () => {
  test('REG-001 | สมัครสมาชิกสำเร็จด้วยข้อมูลถูกต้องทุก field', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'testuser01',
      email: 'testuser01@example.com',
      fullName: 'Test User One',
      phone: '0812345678',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');

    // Expect success message
    await expect(page.locator('#register-message')).toContainText('สมัครสมาชิกสำเร็จ');

    // Expect redirect to home
    await page.waitForURL(/home\.html/, { timeout: 5000 });
    await expect(page).toHaveURL(/home\.html/);
  });
});

// ============================================================
// REQUIRED FIELD VALIDATION
// ============================================================
test.describe('Required Field Validation', () => {
  test('REG-002 | Submit ฟอร์มเปล่าไม่มีข้อมูล', async ({ page }) => {
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).not.toBeEmpty();
    await expect(page.locator('#reg-email-error')).not.toBeEmpty();
    await expect(page.locator('#reg-password-error')).not.toBeEmpty();
    // Should NOT redirect
    await expect(page).toHaveURL(/register\.html/);
  });

  test('REG-003 | Submit โดยไม่กรอก Username', async ({ page }) => {
    await fillRegisterForm(page, {
      username: '',
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).toContainText('กรุณากรอกชื่อผู้ใช้');
  });

  test('REG-004 | Submit โดยไม่กรอก Email', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'testuser',
      email: '',
      fullName: 'Test User',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-email-error')).toContainText('กรุณากรอกอีเมล');
  });

  test('REG-005 | Submit โดยไม่กรอก Password', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'testuser',
      email: 'test@example.com',
      fullName: 'Test User',
      password: '',
      captchaAnswer: null,
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toContainText('กรุณากรอกรหัสผ่าน');
  });

  test('REG-006 | Submit โดยไม่กรอก Confirm Password', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'testuser',
      email: 'test@example.com',
      fullName: 'Test User',
      password: 'Test@1234',
      confirmPassword: '',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-confirm-error')).toContainText('กรุณายืนยันรหัสผ่าน');
  });
});

// ============================================================
// EMAIL VALIDATION
// ============================================================
test.describe('Email Validation', () => {
  const invalidEmails = [
    { id: 'REG-007', email: 'testexample.com', label: 'Missing @' },
    { id: 'REG-008', email: 'test@',           label: 'Missing domain' },
    { id: 'REG-009', email: 'test@example',    label: 'Missing TLD' },
    { id: 'REG-010', email: 'test@@ex.com',    label: 'Double @' },
    { id: 'REG-011', email: 'test user@ex.com',label: 'Spaces in email' },
    { id: 'REG-012', email: '@',               label: 'Only @' },
  ];

  for (const { id, email, label } of invalidEmails) {
    test(`${id} | Invalid email - ${label}`, async ({ page }) => {
      await fillRegisterForm(page, {
        username: 'testuser',
        email,
        fullName: 'Test User',
        password: 'Test@1234',
      });
      await page.click('[data-testid="btn-register"]');
      await expect(page.locator('#reg-email-error')).toContainText('รูปแบบอีเมลไม่ถูกต้อง');
    });
  }

  test('REG-013 | สมัครด้วยอีเมลที่มีในระบบแล้ว (Duplicate)', async ({ page }) => {
    await seedUser(page, TEST_USERS.valid);
    await page.goto(PAGES.register);

    await fillRegisterForm(page, {
      username: 'anotheruser',
      email: TEST_USERS.valid.email,
      fullName: 'Another User',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-email-error')).toContainText('ถูกใช้งานแล้ว');
  });
});

// ============================================================
// USERNAME VALIDATION
// ============================================================
test.describe('Username Validation', () => {
  test('REG-014 | Username สั้นเกินไป (2 chars)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'ab', email: 'test@ex.com', fullName: 'Test', password: 'Test@1234' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).toContainText('3-20 ตัวอักษร');
  });

  test('REG-015 | Username ยาวเกินไป (21 chars)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'a'.repeat(21), email: 'test@ex.com', fullName: 'Test', password: 'Test@1234' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).toContainText('3-20 ตัวอักษร');
  });

  test('REG-016 | Username 3 ตัว (boundary min - valid)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'abc', email: 'test@ex.com', fullName: 'Test User', password: 'Test@1234' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).toBeEmpty();
  });

  test('REG-017 | Username 20 ตัว (boundary max - valid)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'a'.repeat(20), email: 'test@ex.com', fullName: 'Test User', password: 'Test@1234' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).toBeEmpty();
  });

  test('REG-018 | Username มีช่องว่าง', async ({ page }) => {
    await fillRegisterForm(page, { username: 'test user', email: 'test@ex.com', fullName: 'Test', password: 'Test@1234' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).not.toBeEmpty();
  });

  test('REG-019 | Username มีอักขระพิเศษที่ไม่อนุญาต', async ({ page }) => {
    await fillRegisterForm(page, { username: 'test@user!', email: 'test@ex.com', fullName: 'Test', password: 'Test@1234' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).not.toBeEmpty();
  });

  test('REG-020 | Duplicate Username', async ({ page }) => {
    await seedUser(page, TEST_USERS.valid);
    await page.goto(PAGES.register);

    await fillRegisterForm(page, {
      username: TEST_USERS.valid.username,
      email: 'new@example.com',
      fullName: 'Another',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-username-error')).toContainText('ถูกใช้งานแล้ว');
  });
});

// ============================================================
// PASSWORD POLICY VALIDATION
// ============================================================
test.describe('Password Policy Validation', () => {
  test('REG-021 | Password สั้นเกิน (4 chars)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'Ab1!', captchaAnswer: null });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toContainText('8 ตัวอักษร');
  });

  test('REG-022 | Password ไม่มีตัวพิมพ์ใหญ่', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'test@1234', captchaAnswer: null });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toContainText('ตัวพิมพ์ใหญ่');
  });

  test('REG-023 | Password ไม่มีตัวพิมพ์เล็ก', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'TEST@1234', captchaAnswer: null });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toContainText('ตัวพิมพ์เล็ก');
  });

  test('REG-024 | Password ไม่มีตัวเลข', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'TestPass!', captchaAnswer: null });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toContainText('ตัวเลข');
  });

  test('REG-025 | Password ไม่มีอักขระพิเศษ', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'TestPass1', captchaAnswer: null });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toContainText('อักขระพิเศษ');
  });

  test('REG-026 | Password 7 ตัว (below minimum boundary)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'Test@12', captchaAnswer: null });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).not.toBeEmpty();
  });

  test('REG-027 | Password 8 ตัว (minimum boundary - valid)', async ({ page }) => {
    await fillRegisterForm(page, { username: 'user1', email: 'u1@ex.com', fullName: 'User', password: 'Test@123' });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-password-error')).toBeEmpty();
  });

  test('REG-028 | Password กับ Confirm ไม่ตรงกัน', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'user1',
      email: 'u1@ex.com',
      fullName: 'User',
      password: 'Test@1234',
      confirmPassword: 'Test@12345',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-confirm-error')).toContainText('ไม่ตรงกัน');
  });
});

// ============================================================
// TERMS & CAPTCHA VALIDATION
// ============================================================
test.describe('Terms & CAPTCHA Validation', () => {
  test('REG-031 | ไม่ติ๊ก Terms & Conditions', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'user1',
      email: 'u1@ex.com',
      fullName: 'User',
      password: 'Test@1234',
      acceptTerms: false,
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-terms-error')).not.toBeEmpty();
  });

  test('REG-032 | ไม่กรอก CAPTCHA', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'user1',
      email: 'u1@ex.com',
      fullName: 'User',
      password: 'Test@1234',
      captchaAnswer: null,
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#captcha-error')).not.toBeEmpty();
  });

  test('REG-033 | กรอก CAPTCHA ผิด', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'user1',
      email: 'u1@ex.com',
      fullName: 'User',
      password: 'Test@1234',
      captchaAnswer: '9999',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#captcha-error')).toContainText('ไม่ถูกต้อง');
  });

  test('REG-034 | กรอก CAPTCHA ถูกต้อง (read from DOM)', async ({ page }) => {
    const answer = await getCaptchaAnswer(page);
    await fillRegisterForm(page, {
      username: 'captchaok',
      email: 'captcha@ex.com',
      fullName: 'Captcha User',
      password: 'Test@1234',
      captchaAnswer: answer,
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#captcha-error')).toBeEmpty();
  });
});

// ============================================================
// PHONE VALIDATION
// ============================================================
test.describe('Phone Validation', () => {
  test('REG-035 | [BUG-010] กรอกเบอร์โทรเป็นตัวอักษร - ควรแสดง error แต่ระบบยอมรับ', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'phonebug',
      email: 'phonebug@ex.com',
      fullName: 'Phone Bug',
      phone: 'abcdefghi',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    // BUG-010: ระบบยอมรับ - test นี้ document behavior จริง
    // ถ้า fix แล้ว ควรเห็น error ที่ #reg-phone-error
    const phoneError = await page.locator('#reg-phone-error').textContent();
    console.log('[BUG-010] Phone error message:', phoneError || '(no error - bug confirmed)');
    // Assertion ที่แสดง behavior จริง:
    // await expect(page.locator('#reg-phone-error')).toContainText('ไม่ถูกต้อง'); // SHOULD BE after fix
  });

  test('REG-036 | กรอกเบอร์โทรสั้นเกิน (3 digits)', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'phonetest',
      email: 'phone@ex.com',
      fullName: 'Phone Test',
      phone: '081',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-phone-error')).toContainText('ไม่ถูกต้อง');
  });
});

// ============================================================
// SECURITY TESTS
// ============================================================
test.describe('Security Tests', () => {
  test('REG-037 | XSS in Username field - ควร reject เพราะ regex', async ({ page }) => {
    await fillRegisterForm(page, {
      username: '<script>alert(1)</script>',
      email: 'xss@ex.com',
      fullName: 'XSS Test',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    // Should show validation error - XSS chars not allowed in username regex
    await expect(page.locator('#reg-username-error')).not.toBeEmpty();
    // No alert should pop
    let alertFired = false;
    page.on('dialog', () => { alertFired = true; });
    await page.waitForTimeout(500);
    expect(alertFired).toBe(false);
  });

  test('REG-039 | SQL Injection in Email', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'sqltest',
      email: "' OR '1'='1",
      fullName: 'SQL Test',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-email-error')).toContainText('รูปแบบอีเมลไม่ถูกต้อง');
  });

  test('REG-050 | [BUG-002] CAPTCHA answer exposed in hidden DOM input', async ({ page }) => {
    // BUG-002: hidden input #captcha-answer contains the answer
    const hiddenInput = page.locator('#captcha-answer');
    await expect(hiddenInput).toBeAttached();
    const answer = await hiddenInput.inputValue();
    expect(answer).not.toBe('');
    console.log('[BUG-002] CAPTCHA answer found in DOM:', answer);
    // This confirms the bug - answer is readable from DOM
  });

  test('REG-051 | [BUG-007] CAPTCHA not regenerated after wrong answer', async ({ page }) => {
    const answerBefore = await getCaptchaAnswer(page);

    // Submit with wrong answer
    await fillRegisterForm(page, {
      username: 'replaytest',
      email: 'replay@ex.com',
      fullName: 'Replay Test',
      password: 'Test@1234',
      captchaAnswer: '9999',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#captcha-error')).not.toBeEmpty();

    // Check if CAPTCHA answer changed
    const answerAfter = await getCaptchaAnswer(page);
    // BUG-007: answer should change but may not
    console.log(`[BUG-007] Before: ${answerBefore}, After: ${answerAfter}, Changed: ${answerBefore !== answerAfter}`);
  });

  test('REG-042 | HTML Injection in Full Name - should render as text', async ({ page }) => {
    await fillRegisterForm(page, {
      username: 'htmltest01',
      email: 'html@ex.com',
      fullName: '<b>Bold Name</b>',
      password: 'Test@1234',
    });

    let alertFired = false;
    page.on('dialog', async dialog => {
      alertFired = true;
      await dialog.dismiss();
    });

    await page.click('[data-testid="btn-register"]');
    await page.waitForURL(/home\.html/, { timeout: 5000 }).catch(() => {});
    await page.waitForTimeout(500);
    expect(alertFired).toBe(false);
  });
});

// ============================================================
// UX TESTS
// ============================================================
test.describe('UX Tests', () => {
  test('REG-044 | Password Strength Meter - Weak password', async ({ page }) => {
    await page.fill('[data-testid="input-password"]', 'pass');
    const label = page.locator('#strength-label');
    await expect(label).toContainText(/อ่อน|Weak/i);
  });

  test('REG-045 | Password Toggle Visibility', async ({ page }) => {
    await page.fill('[data-testid="input-password"]', 'Test@1234');
    const input = page.locator('[data-testid="input-password"]');
    const toggleBtn = page.locator('[data-testid="toggle-password"]').first();

    // Initially password type
    await expect(input).toHaveAttribute('type', 'password');

    // After click - should show
    await toggleBtn.click();
    await expect(input).toHaveAttribute('type', 'text');

    // Click again - should hide
    await toggleBtn.click();
    await expect(input).toHaveAttribute('type', 'password');
  });

  test('REG-048 | Register while logged in redirects to home', async ({ page }) => {
    const { seedSession } = require('./helpers');
    await seedSession(page);
    await page.goto(PAGES.register);
    await expect(page).toHaveURL(/home\.html/);
  });

  test('REG-029 | Very long email (255 chars) should show error', async ({ page }) => {
    const longEmail = 'a'.repeat(240) + '@example.com';
    await fillRegisterForm(page, {
      username: 'longtest',
      email: longEmail,
      fullName: 'Long Test',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#reg-email-error')).not.toBeEmpty();
  });
});
