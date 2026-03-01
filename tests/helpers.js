/**
 * Test Helpers - Shared utilities for all test specs
 */

const path = require('path');

const BASE_URL = `file://${path.join(__dirname, '..', 'demo-site')}`;
const PAGES = {
  login:    `${BASE_URL}/index.html`,
  register: `${BASE_URL}/register.html`,
  home:     `${BASE_URL}/home.html`,
  profile:  `${BASE_URL}/profile.html`,
};

const TEST_USERS = {
  valid: {
    username: 'testuser01',
    email: 'testuser01@example.com',
    fullName: 'Test User One',
    phone: '0812345678',
    password: 'Test@1234',
  },
  valid2: {
    username: 'testuser02',
    email: 'testuser02@example.com',
    fullName: 'Test User Two',
    phone: '',
    password: 'SecureP@ss99',
  },
};

const STORAGE_KEYS = [
  'secureapp_users',
  'secureapp_session',
  'secureapp_lockouts',
  'secureapp_attempts',
];

/**
 * Clear all SecureApp localStorage data.
 * ใช้ evaluate() แทน addInitScript() เพื่อไม่ให้รันซ้ำทุกครั้งที่ navigate
 */
async function clearStorage(page) {
  await page.evaluate((keys) => {
    keys.forEach(k => localStorage.removeItem(k));
  }, STORAGE_KEYS);
}

/**
 * Seed a user into localStorage via evaluate (ต้อง navigate มาก่อน)
 */
async function seedUser(page, user = TEST_USERS.valid) {
  await page.evaluate((u) => {
    const users = JSON.parse(localStorage.getItem('secureapp_users') || '[]');
    if (!users.find(x => x.email === u.email)) {
      users.push({
        id: String(Date.now()),
        username: u.username,
        email: u.email,
        password: u.password,
        fullName: u.fullName,
        phone: u.phone || '',
        registeredAt: new Date().toISOString(),
      });
      localStorage.setItem('secureapp_users', JSON.stringify(users));
    }
  }, user);
}

/**
 * Create a session via evaluate (bypass UI login)
 */
async function seedSession(page, user = TEST_USERS.valid) {
  await seedUser(page, user);
  await page.evaluate((u) => {
    const users = JSON.parse(localStorage.getItem('secureapp_users') || '[]');
    const found = users.find(x => x.email === u.email);
    if (found) {
      localStorage.setItem('secureapp_session', JSON.stringify({
        userId: found.id,
        username: found.username,
        email: found.email,
        createdAt: Date.now(),
        remember: false,
      }));
    }
  }, user);
}

/**
 * อ่าน CAPTCHA answer จาก hidden DOM input (demonstrates BUG-002)
 */
async function getCaptchaAnswer(page) {
  return await page.locator('#captcha-answer').inputValue();
}

/**
 * Fill registration form
 * captchaAnswer = 'auto' → อ่านจาก DOM อัตโนมัติ (BUG-002 exploit)
 */
async function fillRegisterForm(page, {
  username,
  email,
  fullName,
  phone = '',
  password,
  confirmPassword,
  captchaAnswer = 'auto',
  acceptTerms = true,
} = {}) {
  if (username  !== undefined) await page.fill('[data-testid="input-username"]', username);
  if (email     !== undefined) await page.fill('[data-testid="input-email"]', email);
  if (fullName  !== undefined) await page.fill('[data-testid="input-fullname"]', fullName);
  if (phone)                   await page.fill('[data-testid="input-phone"]', phone);

  if (password  !== undefined) await page.fill('[data-testid="input-password"]', password);

  const confirm = confirmPassword !== undefined ? confirmPassword : password;
  if (confirm !== undefined)   await page.fill('[data-testid="input-confirm-password"]', confirm);

  if (captchaAnswer === 'auto') {
    const answer = await getCaptchaAnswer(page);
    await page.fill('[data-testid="input-captcha"]', answer);
  } else if (captchaAnswer !== null) {
    await page.fill('[data-testid="input-captcha"]', String(captchaAnswer));
  }

  if (acceptTerms) {
    const checked = await page.isChecked('[data-testid="checkbox-terms"]');
    if (!checked) await page.check('[data-testid="checkbox-terms"]');
  }
}

/**
 * Fill login form
 */
async function fillLoginForm(page, { email, password, rememberMe = false } = {}) {
  if (email)    await page.fill('[data-testid="input-email"]', email);
  if (password) await page.fill('[data-testid="input-password"]', password);
  if (rememberMe) {
    const checked = await page.isChecked('[data-testid="checkbox-remember"]');
    if (!checked) await page.check('[data-testid="checkbox-remember"]');
  }
}

/**
 * ทำ N failed login attempts สำหรับ email ที่กำหนด
 */
async function failLoginNTimes(page, email, n = 5) {
  for (let i = 0; i < n; i++) {
    await page.goto(PAGES.login);
    await fillLoginForm(page, { email, password: 'WrongPass!999' });
    await page.click('[data-testid="btn-login"]');
  }
}

module.exports = {
  BASE_URL,
  PAGES,
  TEST_USERS,
  clearStorage,
  seedUser,
  seedSession,
  getCaptchaAnswer,
  fillRegisterForm,
  fillLoginForm,
  failLoginNTimes,
};
