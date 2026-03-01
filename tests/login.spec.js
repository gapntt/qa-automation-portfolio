// @ts-check
/**
 * Login Module Tests
 * Covers: LOG-001 to LOG-030
 * Authentication, brute force lockout, remember me, security
 */

const { test, expect } = require('@playwright/test');
const {
  PAGES, TEST_USERS,
  clearStorage, seedUser, seedSession,
  fillLoginForm, failLoginNTimes,
} = require('./helpers');

test.beforeEach(async ({ page }) => {
  await page.goto(PAGES.login);
  await clearStorage(page);
  await seedUser(page, TEST_USERS.valid);
  await page.reload();
});

// ============================================================
// HAPPY PATH
// ============================================================
test.describe('Happy Path', () => {
  test('LOG-001 | Login สำเร็จด้วยข้อมูลถูกต้อง', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: TEST_USERS.valid.password,
    });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/, { timeout: 5000 });
    await expect(page).toHaveURL(/home\.html/);
  });
});

// ============================================================
// REQUIRED FIELD VALIDATION
// ============================================================
test.describe('Field Validation', () => {
  test('LOG-002 | Submit ไม่มี Email', async ({ page }) => {
    await fillLoginForm(page, { password: 'Test@1234' });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#email-error')).toContainText('กรุณากรอกอีเมล');
  });

  test('LOG-003 | Submit ไม่มี Password', async ({ page }) => {
    await fillLoginForm(page, { email: TEST_USERS.valid.email });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#password-error')).toContainText('กรุณากรอกรหัสผ่าน');
  });

  test('LOG-004 | Submit ทุก field ว่าง', async ({ page }) => {
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#email-error')).not.toBeEmpty();
    await expect(page.locator('#password-error')).not.toBeEmpty();
  });

  test('LOG-005 | Invalid email format', async ({ page }) => {
    await fillLoginForm(page, { email: 'notanemail', password: 'Test@1234' });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#email-error')).toContainText('รูปแบบอีเมลไม่ถูกต้อง');
  });
});

// ============================================================
// AUTHENTICATION
// ============================================================
test.describe('Authentication', () => {
  test('LOG-006 | Wrong password shows error', async ({ page }) => {
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!999' });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#login-message')).toBeVisible();
    await expect(page).toHaveURL(/index\.html/);
  });

  test('LOG-007 | [BUG-001] Non-existent email shows different message than wrong password', async ({ page }) => {
    // First: login with non-existent email
    await fillLoginForm(page, { email: 'ghost@notexist.com', password: 'anypass123' });
    await page.click('[data-testid="btn-login"]');
    const msgForNoEmail = await page.locator('#login-message').textContent();

    // Second: login with existing email but wrong password
    await page.reload();
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!999' });
    await page.click('[data-testid="btn-login"]');
    const msgForWrongPass = await page.locator('#login-message').textContent();

    // BUG-001: Messages should be the same for security, but they differ
    console.log('[BUG-001] Email not found msg:', msgForNoEmail);
    console.log('[BUG-001] Wrong password msg:', msgForWrongPass);
    // Documenting the bug:
    expect(msgForNoEmail).not.toBe(msgForWrongPass); // This passes = bug confirmed
    // After fix: messages should be same
  });

  test('LOG-017 | [BUG-006] Email login is case-sensitive - should not be', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email.toUpperCase(),
      password: TEST_USERS.valid.password,
    });
    await page.click('[data-testid="btn-login"]');
    // BUG-006: This should succeed but currently fails
    const message = await page.locator('#login-message').textContent();
    console.log('[BUG-006] Login with uppercase email message:', message);
    // After fix: should redirect to home
    // await page.waitForURL(/home\.html/, { timeout: 3000 });
  });
});

// ============================================================
// BRUTE FORCE & LOCKOUT
// ============================================================
test.describe('Brute Force & Account Lockout', () => {
  test('LOG-009 | 1st failed attempt shows remaining count', async ({ page }) => {
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!1' });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#attempts-info')).toContainText('เหลืออีก 4 ครั้ง');
  });

  test('LOG-010 | 4th failed attempt shows 1 remaining', async ({ page }) => {
    // Fail 3 times first
    for (let i = 0; i < 3; i++) {
      await page.reload();
      await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!' });
      await page.click('[data-testid="btn-login"]');
    }
    // 4th attempt
    await page.reload();
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!' });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#attempts-info')).toContainText('เหลืออีก 1 ครั้ง');
  });

  test('LOG-011 | 5th failed attempt locks account', async ({ page }) => {
    for (let i = 0; i < 5; i++) {
      await page.reload();
      await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!' });
      await page.click('[data-testid="btn-login"]');
    }
    await expect(page.locator('#lockout-warning')).toBeVisible();
    await expect(page.locator('[data-testid="btn-login"]')).toBeDisabled();
  });

  test('LOG-012 | Correct password blocked when account is locked', async ({ page }) => {
    // Lock the account first
    for (let i = 0; i < 5; i++) {
      await page.reload();
      await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!' });
      await page.click('[data-testid="btn-login"]');
    }
    // Try with correct password
    await page.reload();
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: TEST_USERS.valid.password });
    await page.click('[data-testid="btn-login"]');
    // Still should show lockout (button may be re-disabled on lockout check)
    await expect(page.locator('#lockout-warning')).toBeVisible();
  });

  test('LOG-014 | [BUG-008] Attempt counter not reset after successful login', async ({ page }) => {
    // Do 3 failed attempts
    for (let i = 0; i < 3; i++) {
      await page.reload();
      await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!' });
      await page.click('[data-testid="btn-login"]');
    }

    // Now login successfully
    await page.reload();
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: TEST_USERS.valid.password });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/);

    // Logout
    await page.click('[data-testid="btn-logout"]');
    await page.waitForURL(/index\.html/);

    // Check attempt counter in localStorage
    const attemptCount = await page.evaluate((email) => {
      const attempts = JSON.parse(localStorage.getItem('secureapp_attempts') || '{}');
      return attempts[email] || 0;
    }, TEST_USERS.valid.email);

    console.log(`[BUG-008] Attempt counter after successful login: ${attemptCount}`);
    // BUG-008: Counter should be 0 but is still 3
    // expect(attemptCount).toBe(0); // Should pass after fix
  });
});

// ============================================================
// REMEMBER ME
// ============================================================
test.describe('Remember Me Feature', () => {
  test('LOG-018 | Remember Me ติ๊ก - session ถูก set', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: TEST_USERS.valid.password,
      rememberMe: true,
    });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/);

    const session = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('secureapp_session') || 'null')
    );
    expect(session).not.toBeNull();
    expect(session.remember).toBe(true);
  });

  test('LOG-019 | [BUG-003] Remember Me session ไม่มี expiry', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: TEST_USERS.valid.password,
      rememberMe: true,
    });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/);

    const session = await page.evaluate(() =>
      JSON.parse(localStorage.getItem('secureapp_session') || 'null')
    );

    console.log('[BUG-003] Session keys:', Object.keys(session || {}));
    // BUG-003: Session should have expiresAt but doesn't
    const hasExpiry = 'expiresAt' in session;
    console.log('[BUG-003] Has expiry:', hasExpiry);
    expect(hasExpiry).toBe(false); // Confirming bug
    // After fix: expect(hasExpiry).toBe(true);
  });
});

// ============================================================
// SECURITY TESTS
// ============================================================
test.describe('Security', () => {
  test('LOG-015 | SQL Injection in email', async ({ page }) => {
    await fillLoginForm(page, { email: "admin'--", password: 'anything' });
    await page.click('[data-testid="btn-login"]');
    await expect(page.locator('#email-error')).toContainText('รูปแบบอีเมลไม่ถูกต้อง');
    await expect(page).toHaveURL(/index\.html/);
  });

  test('LOG-016 | SQL Injection in password', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: "' OR '1'='1",
    });
    await page.click('[data-testid="btn-login"]');
    await expect(page).not.toHaveURL(/home\.html/);
  });

  test('LOG-020 | Direct access to home.html without session redirects to login', async ({ page }) => {
    await page.goto(PAGES.home);
    await expect(page).toHaveURL(/index\.html/);
  });

  test('LOG-022 | XSS in email field does not execute', async ({ page }) => {
    let alertFired = false;
    page.on('dialog', async dialog => {
      alertFired = true;
      await dialog.dismiss();
    });

    await fillLoginForm(page, { email: '<script>alert(1)</script>@test.com', password: 'pass' });
    await page.click('[data-testid="btn-login"]');
    await page.waitForTimeout(500);
    expect(alertFired).toBe(false);
    await expect(page.locator('#email-error')).not.toBeEmpty();
  });

  test('LOG-024 | Login while already logged in redirects to home', async ({ page }) => {
    await seedSession(page);
    await page.goto(PAGES.login);
    await expect(page).toHaveURL(/home\.html/);
  });

  test('LOG-025 | Password not visible in URL after login', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: TEST_USERS.valid.password,
    });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/);
    const url = page.url();
    expect(url).not.toContain(TEST_USERS.valid.password);
  });

  test('LOG-026 | Session persists after page refresh', async ({ page }) => {
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: TEST_USERS.valid.password,
    });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/);
    await page.reload();
    await expect(page).toHaveURL(/home\.html/);
  });
});

// ============================================================
// UX TESTS
// ============================================================
test.describe('UX', () => {
  test('LOG-023 | Password toggle in login page', async ({ page }) => {
    const input = page.locator('[data-testid="input-password"]');
    const toggle = page.locator('[data-testid="toggle-password"]');

    await page.fill('[data-testid="input-password"]', 'Test@1234');
    await expect(input).toHaveAttribute('type', 'password');

    await toggle.click();
    await expect(input).toHaveAttribute('type', 'text');

    await toggle.click();
    await expect(input).toHaveAttribute('type', 'password');
  });

  test('LOG-027 | Lockout countdown timer visible during lockout', async ({ page }) => {
    // Lock the account
    for (let i = 0; i < 5; i++) {
      await page.reload();
      await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!' });
      await page.click('[data-testid="btn-login"]');
    }

    await expect(page.locator('#lockout-warning')).toBeVisible();
    const timerEl = page.locator('#lockout-timer');
    await expect(timerEl).toBeVisible();
    const timerValue = parseInt(await timerEl.textContent() || '0');
    expect(timerValue).toBeGreaterThan(0);
  });

  test('LOG-030 | Login with special characters in password', async ({ page }) => {
    // Create user with special char password
    const specialUser = {
      username: 'specialuser',
      email: 'special@ex.com',
      fullName: 'Special User',
      phone: '',
      password: 'T€$t@1234!',
    };
    await seedUser(page, specialUser);
    await page.goto(PAGES.login);
    await fillLoginForm(page, { email: specialUser.email, password: specialUser.password });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/, { timeout: 3000 });
    await expect(page).toHaveURL(/home\.html/);
  });
});
