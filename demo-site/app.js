/**
 * SecureApp - Application Logic
 * Demo site for QA Testing Practice
 *
 * INTENTIONAL BUGS (for QA practice):
 *  BUG-001: User enumeration - different error message for wrong email vs wrong password
 *  BUG-002: CAPTCHA answer stored in hidden DOM element (#captcha-answer)
 *  BUG-003: Remember me token never expires (no TTL)
 *  BUG-004: XSS - username rendered via innerHTML on home page
 *  BUG-005: Password strength meter marks "Password1!" as Strong (common pattern bypass)
 *  BUG-006: Email comparison is case-sensitive (User@Test.com ≠ user@test.com)
 *  BUG-007: No CAPTCHA refresh on wrong answer (replayable)
 *  BUG-008: Login attempt counter never resets after successful login
 *  BUG-009: Registration allows username with only spaces after trim check
 *  BUG-010: Phone number field accepts alphabetic characters (no strict validation)
 */

'use strict';

/* ============================================================
   Storage Helpers
   ============================================================ */
const DB = {
  getUsers: () => JSON.parse(localStorage.getItem('secureapp_users') || '[]'),
  saveUsers: (users) => localStorage.setItem('secureapp_users', JSON.stringify(users)),
  getSession: () => JSON.parse(localStorage.getItem('secureapp_session') || 'null'),
  saveSession: (session) => localStorage.setItem('secureapp_session', JSON.stringify(session)),
  clearSession: () => localStorage.removeItem('secureapp_session'),
  getLockouts: () => JSON.parse(localStorage.getItem('secureapp_lockouts') || '{}'),
  saveLockouts: (data) => localStorage.setItem('secureapp_lockouts', JSON.stringify(data)),
  getAttempts: () => JSON.parse(localStorage.getItem('secureapp_attempts') || '{}'),
  saveAttempts: (data) => localStorage.setItem('secureapp_attempts', JSON.stringify(data)),
};

/* ============================================================
   Password Utilities
   ============================================================ */
const PasswordUtils = {
  /**
   * Check password strength.
   * BUG-005: Any password matching /^(?=.*[A-Z])(?=.*[a-z])(?=.*\d)(?=.*\W).{8,}$/
   * is rated "Strong" even if it's a known common pattern like "Password1!"
   */
  getStrength(password) {
    if (!password) return { score: 0, label: '', color: '' };
    let score = 0;
    if (password.length >= 8)  score++;
    if (password.length >= 12) score++;
    if (/[A-Z]/.test(password)) score++;
    if (/[a-z]/.test(password)) score++;
    if (/[0-9]/.test(password)) score++;
    if (/[^A-Za-z0-9]/.test(password)) score++;
    // BUG-005: score 6 = "Strong" even for "Password1!" which is in breach databases
    const map = {
      0: { label: '', color: '', pct: 0 },
      1: { label: 'อ่อนแอมาก', color: '#d93025', pct: 16 },
      2: { label: 'อ่อนแอ', color: '#e37400', pct: 32 },
      3: { label: 'ปานกลาง', color: '#e37400', pct: 50 },
      4: { label: 'ดี', color: '#1a73e8', pct: 66 },
      5: { label: 'แข็งแกร่ง', color: '#188038', pct: 83 },
      6: { label: 'แข็งแกร่งมาก', color: '#188038', pct: 100 },
    };
    return map[Math.min(score, 6)];
  },

  meetsPolicy(password) {
    return (
      password.length >= 8 &&
      /[A-Z]/.test(password) &&
      /[a-z]/.test(password) &&
      /[0-9]/.test(password) &&
      /[^A-Za-z0-9]/.test(password)
    );
  },

  policyErrors(password) {
    const errors = [];
    if (password.length < 8) errors.push('ต้องมีความยาวอย่างน้อย 8 ตัวอักษร');
    if (!/[A-Z]/.test(password)) errors.push('ต้องมีตัวพิมพ์ใหญ่อย่างน้อย 1 ตัว');
    if (!/[a-z]/.test(password)) errors.push('ต้องมีตัวพิมพ์เล็กอย่างน้อย 1 ตัว');
    if (!/[0-9]/.test(password)) errors.push('ต้องมีตัวเลขอย่างน้อย 1 ตัว');
    if (!/[^A-Za-z0-9]/.test(password)) errors.push('ต้องมีอักขระพิเศษอย่างน้อย 1 ตัว (เช่น !@#$)');
    return errors;
  }
};

/* ============================================================
   Validation Helpers
   ============================================================ */
const Validate = {
  email(email) {
    const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return re.test(email);
  },
  username(username) {
    // 3-20 chars, alphanumeric + underscore + hyphen
    return /^[a-zA-Z0-9_-]{3,20}$/.test(username);
  },
  // BUG-010: phone validation is too lenient - accepts letters if mixed with enough digits
  phone(phone) {
    if (!phone) return true; // optional
    return phone.replace(/[\s\-()]/g, '').length >= 9;
  }
};

/* ============================================================
   CAPTCHA
   ============================================================ */
const Captcha = {
  current: null,
  generate() {
    const a = Math.floor(Math.random() * 10) + 1;
    const b = Math.floor(Math.random() * 10) + 1;
    const ops = ['+', '-', '*'];
    const op = ops[Math.floor(Math.random() * ops.length)];
    let answer;
    if (op === '+') answer = a + b;
    else if (op === '-') answer = a - b;
    else answer = a * b;
    this.current = { question: `${a} ${op} ${b} = ?`, answer };
    return this.current;
  },
  verify(input) {
    return parseInt(input, 10) === this.current?.answer;
  }
};

/* ============================================================
   Auth Logic
   ============================================================ */
const Auth = {
  MAX_ATTEMPTS: 5,
  LOCKOUT_MS: 5 * 60 * 1000, // 5 minutes

  isLocked(email) {
    const lockouts = DB.getLockouts();
    const lock = lockouts[email];
    if (!lock) return false;
    if (Date.now() < lock.until) return { locked: true, remaining: Math.ceil((lock.until - Date.now()) / 1000) };
    // Expired lockout
    delete lockouts[email];
    DB.saveLockouts(lockouts);
    return false;
  },

  getAttemptCount(email) {
    return DB.getAttempts()[email] || 0;
  },

  incrementAttempts(email) {
    const attempts = DB.getAttempts();
    attempts[email] = (attempts[email] || 0) + 1;
    DB.saveAttempts(attempts);
    if (attempts[email] >= this.MAX_ATTEMPTS) {
      const lockouts = DB.getLockouts();
      lockouts[email] = { until: Date.now() + this.LOCKOUT_MS };
      DB.saveLockouts(lockouts);
    }
    return attempts[email];
  },

  resetAttempts(email) {
    // BUG-008: This function is defined but NEVER called after successful login
    const attempts = DB.getAttempts();
    delete attempts[email];
    DB.saveAttempts(attempts);
  },

  /**
   * BUG-001: User enumeration
   * Returns different messages for "email not found" vs "wrong password"
   */
  login(email, password) {
    const users = DB.getUsers();
    // BUG-006: Case-sensitive email comparison (no .toLowerCase())
    const user = users.find(u => u.email === email);
    if (!user) {
      return { success: false, error: 'ไม่พบบัญชีที่ใช้อีเมลนี้' }; // BUG-001
    }
    if (user.password !== password) {
      return { success: false, error: 'รหัสผ่านไม่ถูกต้อง' }; // BUG-001
    }
    // BUG-008: resetAttempts is NOT called here, so attempt counter persists
    return { success: true, user };
  },

  register(data) {
    const users = DB.getUsers();
    // BUG-006: case-sensitive duplicate check
    if (users.find(u => u.email === data.email)) {
      return { success: false, field: 'email', error: 'อีเมลนี้ถูกใช้งานแล้ว' };
    }
    if (users.find(u => u.username === data.username)) {
      return { success: false, field: 'username', error: 'ชื่อผู้ใช้นี้ถูกใช้งานแล้ว' };
    }
    const newUser = {
      id: Date.now().toString(),
      username: data.username,
      email: data.email,
      password: data.password, // plaintext - demo only
      fullName: data.fullName,
      phone: data.phone || '',
      registeredAt: new Date().toISOString(),
    };
    users.push(newUser);
    DB.saveUsers(users);
    return { success: true, user: newUser };
  },

  createSession(user, remember) {
    const session = {
      userId: user.id,
      username: user.username,
      email: user.email,
      // BUG-003: No expiry when remember=true, no expiry at all actually
      createdAt: Date.now(),
      remember,
    };
    DB.saveSession(session);
    return session;
  },

  logout() {
    // BUG-008 related: session is removed from storage but the token in memory is not invalidated
    DB.clearSession();
  },

  requireAuth() {
    const session = DB.getSession();
    if (!session) {
      window.location.href = 'index.html';
      return null;
    }
    return session;
  },

  getCurrentUser() {
    const session = DB.getSession();
    if (!session) return null;
    const users = DB.getUsers();
    return users.find(u => u.id === session.userId) || null;
  }
};

/* ============================================================
   UI Helpers
   ============================================================ */
function showError(inputEl, msgEl, message) {
  if (inputEl) inputEl.classList.add('is-invalid');
  if (msgEl) msgEl.textContent = message;
}

function clearError(inputEl, msgEl) {
  if (inputEl) { inputEl.classList.remove('is-invalid'); inputEl.classList.remove('is-valid'); }
  if (msgEl) msgEl.textContent = '';
}

function showSuccess(inputEl) {
  if (inputEl) { inputEl.classList.remove('is-invalid'); inputEl.classList.add('is-valid'); }
}

function showAlert(el, type, message) {
  el.className = `alert alert-${type}`;
  el.textContent = message;
  el.classList.remove('hidden');
}

function hideAlert(el) {
  el.classList.add('hidden');
}

/* ============================================================
   Toggle Password Visibility
   ============================================================ */
function initPasswordToggles() {
  document.querySelectorAll('.toggle-password').forEach(btn => {
    btn.addEventListener('click', () => {
      const targetId = btn.dataset.target;
      const input = document.getElementById(targetId);
      if (!input) return;
      input.type = input.type === 'password' ? 'text' : 'password';
      btn.textContent = input.type === 'password' ? '👁' : '🙈';
    });
  });
}

/* ============================================================
   LOGIN PAGE
   ============================================================ */
function initLoginPage() {
  const session = DB.getSession();
  if (session) { window.location.href = 'home.html'; return; }

  initPasswordToggles();

  const form = document.getElementById('login-form');
  const emailInput = document.getElementById('email');
  const passwordInput = document.getElementById('password');
  const emailError = document.getElementById('email-error');
  const passwordError = document.getElementById('password-error');
  const msgEl = document.getElementById('login-message');
  const attemptsInfo = document.getElementById('attempts-info');
  const lockoutWarn = document.getElementById('lockout-warning');
  const lockoutTimer = document.getElementById('lockout-timer');
  const loginBtn = document.getElementById('login-btn');

  let lockoutInterval = null;

  function checkLockout(email) {
    const lock = Auth.isLocked(email);
    if (lock && lock.locked) {
      lockoutWarn.classList.remove('hidden');
      lockoutTimer.textContent = lock.remaining;
      loginBtn.disabled = true;
      if (lockoutInterval) clearInterval(lockoutInterval);
      lockoutInterval = setInterval(() => {
        const updated = Auth.isLocked(email);
        if (updated && updated.locked) {
          lockoutTimer.textContent = updated.remaining;
        } else {
          lockoutWarn.classList.add('hidden');
          loginBtn.disabled = false;
          clearInterval(lockoutInterval);
        }
      }, 1000);
      return true;
    }
    return false;
  }

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert(msgEl);
    clearError(emailInput, emailError);
    clearError(passwordInput, passwordError);

    const email = emailInput.value.trim();
    const password = passwordInput.value;

    let valid = true;
    if (!email) { showError(emailInput, emailError, 'กรุณากรอกอีเมล'); valid = false; }
    else if (!Validate.email(email)) { showError(emailInput, emailError, 'รูปแบบอีเมลไม่ถูกต้อง'); valid = false; }
    if (!password) { showError(passwordInput, passwordError, 'กรุณากรอกรหัสผ่าน'); valid = false; }
    if (!valid) return;

    if (checkLockout(email)) return;

    const result = Auth.login(email, password);
    if (!result.success) {
      const count = Auth.incrementAttempts(email);
      const remaining = Auth.MAX_ATTEMPTS - count;
      if (remaining > 0) {
        attemptsInfo.textContent = `ความพยายามที่ล้มเหลว: ${count}/${Auth.MAX_ATTEMPTS} — เหลืออีก ${remaining} ครั้ง`;
      }
      showAlert(msgEl, 'danger', result.error);
      checkLockout(email);
    } else {
      const remember = document.getElementById('remember-me')?.checked || false;
      Auth.createSession(result.user, remember);
      window.location.href = 'home.html';
    }
  });
}

/* ============================================================
   REGISTER PAGE
   ============================================================ */
function initRegisterPage() {
  const session = DB.getSession();
  if (session) { window.location.href = 'home.html'; return; }

  initPasswordToggles();

  // Generate CAPTCHA
  const captchaData = Captcha.generate();
  const captchaQuestion = document.getElementById('captcha-question');
  const captchaAnswerHidden = document.getElementById('captcha-answer'); // BUG-002: answer in DOM
  if (captchaQuestion) captchaQuestion.textContent = captchaData.question;
  if (captchaAnswerHidden) captchaAnswerHidden.value = captchaData.answer; // BUG-002

  document.getElementById('captcha-refresh')?.addEventListener('click', () => {
    // BUG-007: CAPTCHA IS refreshed here but attempt count is not tracked
    const newData = Captcha.generate();
    captchaQuestion.textContent = newData.question;
    captchaAnswerHidden.value = newData.answer; // BUG-002 persists
  });

  // Password strength meter
  const passwordInput = document.getElementById('reg-password');
  const strengthBar = document.getElementById('strength-bar');
  const strengthLabel = document.getElementById('strength-label');
  passwordInput?.addEventListener('input', () => {
    const s = PasswordUtils.getStrength(passwordInput.value);
    if (strengthBar) { strengthBar.style.width = s.pct + '%'; strengthBar.style.background = s.color; }
    if (strengthLabel) { strengthLabel.textContent = s.label; strengthLabel.style.color = s.color; }
  });

  const form = document.getElementById('register-form');
  const msgEl = document.getElementById('register-message');

  form?.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert(msgEl);

    const fields = {
      username: document.getElementById('reg-username'),
      email: document.getElementById('reg-email'),
      fullName: document.getElementById('reg-fullname'),
      phone: document.getElementById('reg-phone'),
      password: document.getElementById('reg-password'),
      confirmPassword: document.getElementById('reg-confirm-password'),
      captchaInput: document.getElementById('captcha-input'),
      terms: document.getElementById('reg-terms'),
    };

    const errors = {
      username: document.getElementById('reg-username-error'),
      email: document.getElementById('reg-email-error'),
      fullName: document.getElementById('reg-fullname-error'),
      phone: document.getElementById('reg-phone-error'),
      password: document.getElementById('reg-password-error'),
      confirmPassword: document.getElementById('reg-confirm-error'),
      captcha: document.getElementById('captcha-error'),
      terms: document.getElementById('reg-terms-error'),
    };

    // Clear all errors
    Object.keys(fields).forEach(k => {
      clearError(fields[k], errors[k]);
    });

    let valid = true;
    const data = {};

    // Username
    const username = fields.username.value.trim();
    // BUG-009: trim() is applied, but a username like "   " becomes "" and then caught,
    // however "a  b" trimmed is "a  b" which still has spaces inside - and passes validate
    if (!username) {
      showError(fields.username, errors.username, 'กรุณากรอกชื่อผู้ใช้'); valid = false;
    } else if (!Validate.username(username)) {
      showError(fields.username, errors.username, 'ชื่อผู้ใช้ต้องมี 3-20 ตัวอักษร (a-z, 0-9, _, -)'); valid = false;
    } else {
      data.username = username;
      showSuccess(fields.username);
    }

    // Email
    const email = fields.email.value.trim();
    if (!email) {
      showError(fields.email, errors.email, 'กรุณากรอกอีเมล'); valid = false;
    } else if (!Validate.email(email)) {
      showError(fields.email, errors.email, 'รูปแบบอีเมลไม่ถูกต้อง'); valid = false;
    } else {
      data.email = email;
      showSuccess(fields.email);
    }

    // Full Name
    const fullName = fields.fullName.value.trim();
    if (!fullName) {
      showError(fields.fullName, errors.fullName, 'กรุณากรอกชื่อ-นามสกุล'); valid = false;
    } else if (fullName.length < 2) {
      showError(fields.fullName, errors.fullName, 'ชื่อ-นามสกุลต้องมีอย่างน้อย 2 ตัวอักษร'); valid = false;
    } else {
      data.fullName = fullName;
      showSuccess(fields.fullName);
    }

    // Phone (optional) - BUG-010: accepts "abc123456" as valid phone
    const phone = fields.phone.value.trim();
    if (phone && !Validate.phone(phone)) {
      showError(fields.phone, errors.phone, 'เบอร์โทรศัพท์ไม่ถูกต้อง'); valid = false;
    } else {
      data.phone = phone;
      if (phone) showSuccess(fields.phone);
    }

    // Password
    const password = fields.password.value;
    if (!password) {
      showError(fields.password, errors.password, 'กรุณากรอกรหัสผ่าน'); valid = false;
    } else {
      const policyErrs = PasswordUtils.policyErrors(password);
      if (policyErrs.length > 0) {
        showError(fields.password, errors.password, policyErrs[0]); valid = false;
      } else {
        data.password = password;
        showSuccess(fields.password);
      }
    }

    // Confirm Password
    const confirmPassword = fields.confirmPassword.value;
    if (!confirmPassword) {
      showError(fields.confirmPassword, errors.confirmPassword, 'กรุณายืนยันรหัสผ่าน'); valid = false;
    } else if (password && confirmPassword !== password) {
      showError(fields.confirmPassword, errors.confirmPassword, 'รหัสผ่านไม่ตรงกัน'); valid = false;
    } else if (password) {
      showSuccess(fields.confirmPassword);
    }

    // CAPTCHA
    const captchaVal = fields.captchaInput.value.trim();
    if (!captchaVal) {
      showError(fields.captchaInput, errors.captcha, 'กรุณากรอกผลลัพธ์ CAPTCHA'); valid = false;
    } else if (!Captcha.verify(captchaVal)) {
      // BUG-007: CAPTCHA is NOT regenerated on wrong answer - same question can be retried
      showError(fields.captchaInput, errors.captcha, 'CAPTCHA ไม่ถูกต้อง กรุณาลองอีกครั้ง'); valid = false;
    }

    // Terms
    if (!fields.terms.checked) {
      if (errors.terms) errors.terms.textContent = 'กรุณายอมรับข้อกำหนดและเงื่อนไข';
      valid = false;
    }

    if (!valid) return;

    const result = Auth.register(data);
    if (!result.success) {
      if (result.field === 'email') {
        showError(fields.email, errors.email, result.error);
      } else if (result.field === 'username') {
        showError(fields.username, errors.username, result.error);
      } else {
        showAlert(msgEl, 'danger', result.error);
      }
      return;
    }

    showAlert(msgEl, 'success', 'สมัครสมาชิกสำเร็จ! กำลังเข้าสู่ระบบ...');
    Auth.createSession(result.user, false);
    setTimeout(() => { window.location.href = 'home.html'; }, 1500);
  });
}

/* ============================================================
   HOME PAGE
   ============================================================ */
function initHomePage() {
  const session = Auth.requireAuth();
  if (!session) return;

  const user = Auth.getCurrentUser();
  if (!user) { Auth.logout(); window.location.href = 'index.html'; return; }

  // BUG-004: XSS vulnerability - username rendered via innerHTML
  const welcomeEl = document.getElementById('welcome-username');
  if (welcomeEl) {
    welcomeEl.innerHTML = `ยินดีต้อนรับ, <strong>${user.username}</strong>!`; // BUG-004: should use textContent
  }

  const memberSince = document.getElementById('member-since');
  if (memberSince) {
    memberSince.textContent = new Date(user.registeredAt).toLocaleDateString('th-TH', {
      year: 'numeric', month: 'long', day: 'numeric'
    });
  }

  document.getElementById('nav-username')?.textContent && (
    document.getElementById('nav-username').textContent = user.username
  );

  document.querySelectorAll('.btn-logout').forEach(btn => {
    btn.addEventListener('click', () => {
      Auth.logout();
      window.location.href = 'index.html';
    });
  });
}

/* ============================================================
   PROFILE PAGE
   ============================================================ */
function initProfilePage() {
  const session = Auth.requireAuth();
  if (!session) return;

  const user = Auth.getCurrentUser();
  if (!user) { Auth.logout(); window.location.href = 'index.html'; return; }

  // Populate profile info
  const safe = (str) => str ? String(str).replace(/</g, '&lt;').replace(/>/g, '&gt;') : '-';

  // Avatar initial
  const avatarEl = document.getElementById('profile-avatar');
  if (avatarEl) avatarEl.textContent = (user.fullName || user.username).charAt(0).toUpperCase();

  const fields = {
    'profile-fullname':    user.fullName,
    'profile-username':    user.username,
    'profile-email':       user.email,
    'profile-phone':       user.phone || '-',
    'profile-member-since': new Date(user.registeredAt).toLocaleDateString('th-TH', {
      year: 'numeric', month: 'long', day: 'numeric'
    }),
    'nav-username':        user.username,
  };
  Object.entries(fields).forEach(([id, val]) => {
    const el = document.getElementById(id);
    if (el) el.textContent = val || '-';
  });

  // Logout buttons
  document.querySelectorAll('.btn-logout').forEach(btn => {
    btn.addEventListener('click', () => { Auth.logout(); window.location.href = 'index.html'; });
  });

  // Change Password Form
  const changePwForm = document.getElementById('change-password-form');
  const changePwMsg = document.getElementById('change-pw-message');
  changePwForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    hideAlert(changePwMsg);
    const current = document.getElementById('current-password').value;
    const newPw = document.getElementById('new-password').value;
    const confirmPw = document.getElementById('confirm-new-password').value;

    if (current !== user.password) {
      showAlert(changePwMsg, 'danger', 'รหัสผ่านปัจจุบันไม่ถูกต้อง');
      return;
    }
    if (!PasswordUtils.meetsPolicy(newPw)) {
      showAlert(changePwMsg, 'danger', 'รหัสผ่านใหม่ไม่ตรงตามนโยบาย');
      return;
    }
    if (newPw !== confirmPw) {
      showAlert(changePwMsg, 'danger', 'รหัสผ่านใหม่ไม่ตรงกัน');
      return;
    }
    // Update password
    const users = DB.getUsers();
    const idx = users.findIndex(u => u.id === user.id);
    if (idx !== -1) {
      users[idx].password = newPw;
      DB.saveUsers(users);
      changePwForm.reset();
      showAlert(changePwMsg, 'success', 'เปลี่ยนรหัสผ่านสำเร็จ');
    }
  });
}
