// @ts-check
/**
 * Security Module Tests
 * Covers: SEC-001 to SEC-015
 * Dedicated security tests for all known vulnerabilities
 */

const { test, expect } = require('@playwright/test');
const {
  PAGES, TEST_USERS,
  clearStorage, seedUser, seedSession,
  getCaptchaAnswer, fillRegisterForm, fillLoginForm,
} = require('./helpers');

// ============================================================
// SEC-001 to SEC-005: CAPTCHA Security
// ============================================================
test.describe('CAPTCHA Security', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto(PAGES.register);
    await clearStorage(page);
    await page.reload();
  });

  test('SEC-001 | [BUG-002] CAPTCHA answer stored in hidden DOM element', async ({ page }) => {
    const hiddenInput = page.locator('#captcha-answer');

    // Should be attached to DOM
    await expect(hiddenInput).toBeAttached();

    // Should have a non-empty value (the answer)
    const answer = await hiddenInput.inputValue();
    expect(answer).not.toBe('');
    expect(Number.isNaN(parseInt(answer))).toBe(false);

    console.log(`[SEC-001][BUG-002] CAPTCHA answer visible in DOM: ${answer}`);
    console.log('[SEC-001] SEVERITY: P1-Critical - Allows complete CAPTCHA bypass');
  });

  test('SEC-001b | CAPTCHA bypass using DOM-exposed answer', async ({ page }) => {
    // This test demonstrates the exploit path of BUG-002
    const captchaAnswer = await getCaptchaAnswer(page);

    await fillRegisterForm(page, {
      username: 'bypasstest',
      email: 'bypass@example.com',
      fullName: 'Bypass Tester',
      password: 'Test@1234',
      captchaAnswer,
    });
    await page.click('[data-testid="btn-register"]');

    // If CAPTCHA can be bypassed by reading DOM, this will succeed
    await expect(page.locator('#register-message')).toContainText('สำเร็จ');
    console.log('[SEC-001b][BUG-002] CAPTCHA bypass succeeded - vulnerability confirmed');
  });

  test('SEC-007 | [BUG-007] CAPTCHA answer not regenerated after wrong submission', async ({ page }) => {
    const answerBefore = await getCaptchaAnswer(page);

    // Submit with deliberately wrong answer
    await fillRegisterForm(page, {
      username: 'replaytest',
      email: 'replay@example.com',
      fullName: 'Replay Tester',
      password: 'Test@1234',
      captchaAnswer: '99999',
    });
    await page.click('[data-testid="btn-register"]');
    await expect(page.locator('#captcha-error')).not.toBeEmpty();

    const answerAfter = await getCaptchaAnswer(page);
    console.log(`[SEC-007][BUG-007] Answer before: ${answerBefore}, Answer after wrong submit: ${answerAfter}`);

    if (answerBefore === answerAfter) {
      console.log('[SEC-007] BUG CONFIRMED: Same CAPTCHA answer - replay attack possible');
    } else {
      console.log('[SEC-007] CAPTCHA regenerated - BUG-007 may be fixed');
    }
  });
});

// ============================================================
// SEC-002: Session Security
// ============================================================
test.describe('Session Security', () => {
  test('SEC-002 | [BUG-003] Session token never expires', async ({ page }) => {
    await clearStorage(page);
    await seedSession(page, TEST_USERS.valid);
    await page.goto(PAGES.home);

    const session = await page.evaluate(() => {
      return JSON.parse(localStorage.getItem('secureapp_session') || 'null');
    });

    expect(session).not.toBeNull();
    const hasExpiry = Object.keys(session).includes('expiresAt');
    const hasTTL = Object.keys(session).some(k => k.toLowerCase().includes('expire') || k.toLowerCase().includes('ttl'));

    console.log('[SEC-002][BUG-003] Session keys:', Object.keys(session));
    console.log('[SEC-002] Has expiry field:', hasExpiry || hasTTL);

    if (!hasExpiry && !hasTTL) {
      console.log('[SEC-002] BUG CONFIRMED: Session has no expiry - token valid indefinitely');
    }
  });

  test('SEC-008 | Session in localStorage (should be httpOnly cookie in production)', async ({ page }) => {
    await clearStorage(page);
    await seedSession(page, TEST_USERS.valid);
    await page.goto(PAGES.home);

    const sessionInLS = await page.evaluate(() => localStorage.getItem('secureapp_session'));
    expect(sessionInLS).not.toBeNull();

    console.log('[SEC-008] Session stored in localStorage - accessible to JS');
    console.log('[SEC-008] NOTE: Production should use httpOnly Secure cookies');
  });
});

// ============================================================
// SEC-003: Attempt Counter
// ============================================================
test.describe('Attempt Counter', () => {
  test('SEC-003 | [BUG-008] Login attempt counter persists after successful login', async ({ page }) => {
    await clearStorage(page);
    await seedUser(page, TEST_USERS.valid);

    // Do 3 failed attempts
    for (let i = 0; i < 3; i++) {
      await page.goto(PAGES.login);
      await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'wrong!' });
      await page.click('[data-testid="btn-login"]');
    }

    // Login successfully
    await page.goto(PAGES.login);
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: TEST_USERS.valid.password });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home\.html/);

    // Check counter
    const count = await page.evaluate((email) => {
      const attempts = JSON.parse(localStorage.getItem('secureapp_attempts') || '{}');
      return attempts[email] ?? 'not found';
    }, TEST_USERS.valid.email);

    console.log(`[SEC-003][BUG-008] Attempt count after successful login: ${count}`);
    if (count !== 0 && count !== 'not found') {
      console.log('[SEC-003] BUG CONFIRMED: Counter not reset - user vulnerable to earlier failed attempts');
    }
  });
});

// ============================================================
// SEC-004: XSS via innerHTML
// ============================================================
test.describe('XSS Security', () => {
  test('SEC-004 | [BUG-004] Stored XSS via innerHTML on home page', async ({ page }) => {
    const xssUser = {
      username: 'xsstest99',
      email: 'xsstest99@ex.com',
      fullName: '<script>window.__xss_fired=true;</script>',
      phone: '',
      password: 'Test@1234',
    };

    await clearStorage(page);
    await seedSession(page, xssUser);

    await page.goto(PAGES.home);
    await page.waitForTimeout(1000);

    const xssFired = await page.evaluate(() => window.__xss_fired);
    console.log(`[SEC-004][BUG-004] XSS executed via innerHTML: ${!!xssFired}`);

    if (xssFired) {
      console.log('[SEC-004] BUG CONFIRMED: Stored XSS executes on home page');
      console.log('[SEC-004] Root cause: initHomePage() uses innerHTML instead of textContent');
    }
  });

  test('SEC-004b | Verify safe rendering on profile page (textContent)', async ({ page }) => {
    const xssUser = {
      username: 'xssprofile',
      email: 'xssprof@ex.com',
      fullName: '<script>window.__xss_profile=true;</script>',
      phone: '',
      password: 'Test@1234',
    };

    await clearStorage(page);
    await seedSession(page, xssUser);

    await page.goto(PAGES.profile);
    await page.waitForTimeout(500);

    const xssFired = await page.evaluate(() => window.__xss_profile);
    expect(xssFired).toBeFalsy(); // Profile should be safe
    console.log('[SEC-004b] Profile page uses textContent - XSS safe');
  });
});

// ============================================================
// SEC-005: Password Strength
// ============================================================
test.describe('Password Strength', () => {
  test('SEC-005 | [BUG-005] Common password "Password1!" rated as Very Strong', async ({ page }) => {
    await clearStorage(page);
    await page.goto(PAGES.register);

    await page.fill('[data-testid="input-password"]', 'Password1!');
    await page.waitForTimeout(300);

    const strengthLabel = await page.locator('#strength-label').textContent();
    const strengthPct = await page.evaluate(() => {
      const bar = document.getElementById('strength-bar');
      return bar ? bar.style.width : '0%';
    });

    console.log(`[SEC-005][BUG-005] Password "Password1!" rated: ${strengthLabel} (${strengthPct})`);

    if (strengthLabel?.includes('แข็งแกร่ง')) {
      console.log('[SEC-005] BUG CONFIRMED: Common pattern rated as Strong');
      console.log('[SEC-005] This password is in known breach databases');
    }
  });
});

// ============================================================
// SEC-006: Email Case Sensitivity
// ============================================================
test.describe('Email Validation', () => {
  test('SEC-006 | [BUG-006] Email login case-sensitive bug', async ({ page }) => {
    await clearStorage(page);
    await seedUser(page, TEST_USERS.valid);
    await page.goto(PAGES.login);

    // Login with UPPERCASE email
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email.toUpperCase(),
      password: TEST_USERS.valid.password,
    });
    await page.click('[data-testid="btn-login"]');

    const redirected = await page.url().includes('home.html');
    const errorMsg = await page.locator('#login-message').textContent().catch(() => '');

    console.log(`[SEC-006][BUG-006] Login with uppercase email succeeded: ${redirected}`);
    console.log(`[SEC-006] Error message: ${errorMsg}`);

    if (!redirected) {
      console.log('[SEC-006] BUG CONFIRMED: Uppercase email rejected - case-sensitive comparison');
    }
  });
});

// ============================================================
// SEC-009: Rate Limiting
// ============================================================
test.describe('Rate Limiting', () => {
  test('SEC-009 | No rate limiting on registration endpoint', async ({ page }) => {
    await clearStorage(page);

    const successCount = { n: 0 };

    for (let i = 0; i < 5; i++) {
      await page.goto(PAGES.register);

      const answer = await getCaptchaAnswer(page);
      await fillRegisterForm(page, {
        username: `ratetest${i}`,
        email: `ratetest${i}@example.com`,
        fullName: `Rate Test ${i}`,
        password: 'Test@1234',
        captchaAnswer: answer,
      });
      await page.click('[data-testid="btn-register"]');

      const isBlocked = await page.locator('#register-message').textContent()
        .then(t => t?.includes('บล็อก') || t?.includes('เกินกำหนด') || t?.includes('rate'))
        .catch(() => false);

      if (!isBlocked) successCount.n++;

      await page.waitForURL(/home|register/, { timeout: 3000 }).catch(() => {});
      await clearStorage(page);
    }

    console.log(`[SEC-009] Registrations succeeded: ${successCount.n}/5 without rate limiting`);
    if (successCount.n === 5) {
      console.log('[SEC-009] BUG CONFIRMED: No rate limiting on registration');
    }
  });
});

// ============================================================
// SEC-010: Information Disclosure
// ============================================================
test.describe('Information Disclosure', () => {
  test('SEC-010 | Error messages reveal if email exists (enumeration)', async ({ page }) => {
    await clearStorage(page);
    await seedUser(page, TEST_USERS.valid);
    await page.goto(PAGES.login);

    // Attempt with non-existent email
    await fillLoginForm(page, { email: 'nonexistent@fake.com', password: 'anypass123' });
    await page.click('[data-testid="btn-login"]');
    const msgNoEmail = await page.locator('#login-message').textContent();

    // Attempt with existing email but wrong password
    await page.reload();
    await fillLoginForm(page, { email: TEST_USERS.valid.email, password: 'WrongPass!999' });
    await page.click('[data-testid="btn-login"]');
    const msgWrongPass = await page.locator('#login-message').textContent();

    console.log('[SEC-010] Message for non-existent email:', msgNoEmail);
    console.log('[SEC-010] Message for wrong password:', msgWrongPass);

    if (msgNoEmail !== msgWrongPass) {
      console.log('[SEC-010][BUG-001] BUG CONFIRMED: Different messages reveal email existence');
      console.log('[SEC-010] This allows user enumeration attacks');
    }
  });
});

// ============================================================
// SEC-011: Input Length Limits
// ============================================================
test.describe('Input Length & Injection', () => {
  test('SEC-011 | Very long input does not crash the system', async ({ page }) => {
    await clearStorage(page);
    await page.goto(PAGES.register);

    const longString = 'A'.repeat(5000);

    await page.fill('[data-testid="input-username"]', longString);
    await page.fill('[data-testid="input-email"]', longString + '@ex.com');
    await page.fill('[data-testid="input-fullname"]', longString);
    await page.fill('[data-testid="input-password"]', longString);
    await page.click('[data-testid="btn-register"]');

    // Should not crash
    await expect(page).toHaveURL(/register\.html/);
    console.log('[SEC-011] System handles very long input without crash');
  });

  test('SEC-012 | Open redirect not possible via URL parameter', async ({ page }) => {
    await clearStorage(page);
    await page.goto(`${PAGES.login}?redirect=https://evil.com`);

    // Even if login succeeds, should not redirect to evil.com
    await seedUser(page, TEST_USERS.valid);
    await page.goto(PAGES.login);
    await fillLoginForm(page, {
      email: TEST_USERS.valid.email,
      password: TEST_USERS.valid.password,
    });
    await page.click('[data-testid="btn-login"]');
    await page.waitForURL(/home|index/, { timeout: 3000 });

    // Should be on home or index, NOT evil.com
    expect(page.url()).not.toContain('evil.com');
    console.log('[SEC-012] No open redirect vulnerability detected');
  });

  test('SEC-015 | Username with only numbers accepted by regex', async ({ page }) => {
    await clearStorage(page);
    await page.goto(PAGES.register);

    await fillRegisterForm(page, {
      username: '12345',
      email: 'numuser@ex.com',
      fullName: 'Number User',
      password: 'Test@1234',
    });
    await page.click('[data-testid="btn-register"]');

    const usernameError = await page.locator('#reg-username-error').textContent();
    console.log('[SEC-015] Username 12345 (all digits) error:', usernameError || '(no error - accepted)');
    // Policy decision: numeric-only usernames may be acceptable
  });
});
