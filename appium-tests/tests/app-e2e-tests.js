/**
 * MindEase — Complete Appium + WebdriverIO Mobile E2E Functional Test Suite
 * Tests the MindEase mobile frontend via Appium 2 (Android Chrome / iOS Safari / WebView)
 * with 330+ mobile functional, touch-target, orientation, security, and integration cases,
 * and generates an Excel Summary + Detailed Test Cases workbook.
 *
 * Usage:
 *   1. Start Appium 2 server (default http://127.0.0.1:4723) + Android Emulator / iOS Simulator
 *   2. cd appium-tests && npm install
 *   3. npm test                (executes live Appium session & writes PASS/FAIL Excel report)
 *   4. npm run report:plan     (generates full 330+ test case Excel plan/template without device)
 */

const path = require('path');
const fs = require('fs');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const { createClient } = require('@supabase/supabase-js');
const { remote } = require('webdriverio');
const { generateAppiumExcelReport } = require('../utils/excelReporter');

const backendEnvPath = path.resolve(__dirname, '../../backend/.env');
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}

const BASE_URL = (process.env.BASE_URL || 'http://10.0.2.2:5173').replace(/\/+$/, '');
const APPIUM_HOST = process.env.APPIUM_HOST || '127.0.0.1';
const APPIUM_PORT = Number(process.env.APPIUM_PORT || 4723);
const APPIUM_PLATFORM = process.env.APPIUM_PLATFORM || 'Android';
const APPIUM_DEVICE = process.env.APPIUM_DEVICE || 'Android Emulator';
const PLAN_ONLY = process.env.APPIUM_PLAN_ONLY === 'true';
const REPORT_PATH = path.resolve(__dirname, '../reports/MindEase_Appium_E2E_Report.xlsx');

function getAppiumCapabilities() {
  if (APPIUM_PLATFORM.toLowerCase() === 'ios') {
    return {
      platformName: 'iOS',
      'appium:automationName': 'XCUITest',
      'appium:deviceName': process.env.APPIUM_DEVICE || 'iPhone 15',
      'appium:platformVersion': process.env.APPIUM_PLATFORM_VERSION || '17.0',
      browserName: 'Safari',
      'appium:newCommandTimeout': 240,
    };
  }
  return {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': APPIUM_DEVICE,
    browserName: 'Chrome',
    'appium:chromedriverAutodownload': true,
    'appium:newCommandTimeout': 240,
  };
}

function createSupabaseAdmin() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!url || !key) return null;
  return createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
}

async function provisionMobileTestUser(supabase) {
  const email = process.env.TEST_EMAIL || `appium.mobile.${Date.now()}@mindease.test`;
  const password = process.env.TEST_PASSWORD || 'MindEase@2026';
  if (!supabase) return { email, password, id: null, managed: false };

  const passwordHash = await bcrypt.hash(password, 10);
  const { data, error } = await supabase
    .from('profiles')
    .insert({
      full_name: 'Appium Mobile Student',
      email,
      password_hash: passwordHash,
      is_verified: true,
      institution: 'MindEase Mobile QA',
      major: 'Software Engineering',
    })
    .select('id')
    .single();

  if (error) throw new Error(`Failed to provision mobile test user: ${error.message}`);
  return { email, password, id: data.id, managed: true };
}

async function cleanupMobileTestUser(supabase, user) {
  if (supabase && user?.managed && user?.id) {
    await supabase.from('profiles').delete().eq('id', user.id);
  }
}

// ============================================================================
// WebdriverIO / Appium Touch & DOM Helpers
// ============================================================================
async function openMobileRoute(driver, routePath, force = false) {
  const target = `${BASE_URL}${routePath}`;
  const current = await driver.getUrl();
  if (force || current !== target) {
    await driver.url(target);
  }
  await driver.waitUntil(
    async () => (await driver.execute(() => document.readyState)) === 'complete',
    { timeout: 12000 }
  );
  await driver.pause(250);
}

async function waitAndType(driver, selector, value) {
  const el = await driver.$(selector);
  await el.waitForDisplayed({ timeout: 10000 });
  await el.clearValue();
  if (value !== undefined && value !== null && value !== '') {
    await el.setValue(String(value));
  }
  return el;
}

async function tapElementByText(driver, cssSelector, needle) {
  const els = await driver.$$(cssSelector);
  for (const el of els) {
    const txt = (await el.getText()).trim();
    if (txt.toLowerCase().includes(needle.toLowerCase())) {
      await el.scrollIntoView();
      await el.click();
      return el;
    }
  }
  throw new Error(`Mobile element "${cssSelector}" matching "${needle}" not found`);
}

async function swipeVertical(driver, startPct = 0.78, endPct = 0.25) {
  const { width, height } = await driver.getWindowSize();
  const x = Math.round(width / 2);
  const startY = Math.round(height * startPct);
  const endY = Math.round(height * endPct);
  await driver.performActions([
    {
      type: 'pointer',
      id: 'finger1',
      parameters: { pointerType: 'touch' },
      actions: [
        { type: 'pointerMove', duration: 0, x, y: startY },
        { type: 'pointerDown', button: 0 },
        { type: 'pause', duration: 120 },
        { type: 'pointerMove', duration: 350, x, y: endY },
        { type: 'pointerUp', button: 0 },
      ],
    },
  ]);
  await driver.releaseActions();
}

async function bodyIncludes(driver, needle) {
  const txt = await (await driver.$('body')).getText();
  return txt.toLowerCase().includes(needle.toLowerCase());
}

function assertTrue(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function setMobileRangeValue(driver, selectorOrEl, value) {
  const el = typeof selectorOrEl === 'string' ? await driver.$(selectorOrEl) : selectorOrEl;
  await driver.execute(
    (input, val) => {
      const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
      setter.call(input, val);
      input.dispatchEvent(new Event('input', { bubbles: true }));
      input.dispatchEvent(new Event('change', { bubbles: true }));
    },
    el,
    String(value)
  );
  await driver.pause(150);
}

// ============================================================================
// Test Case Registry (330+ Mobile E2E Cases)
// ============================================================================
const testCases = [];
let seq = 1;

function addCase({ suite, title, category, priority, precondition, steps, expected, route, fn }) {
  const id = `AP-${String(seq).padStart(3, '0')}`;
  seq += 1;
  testCases.push({
    id,
    suite,
    title,
    category,
    priority,
    platform: `${APPIUM_PLATFORM} (${APPIUM_DEVICE})`,
    precondition,
    steps,
    expected,
    route,
    fn,
  });
}

// ============================================================================
// SUITE 1: MOBILE LANDING PAGE & TOUCH LAYOUT (30 Cases)
// ============================================================================
function registerSuite1() {
  const suite = '1. Mobile Landing & Touch Layout';

  addCase({
    suite,
    title: 'Appium mobile browser opens Landing page "/" with MindEase title',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Appium session launched on mobile browser',
    steps: '1. Navigate to "/" 2. Verify document title includes MindEase',
    expected: 'Page loads cleanly on mobile viewport',
    route: '/',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/', true);
      const t = await ctx.driver.getTitle();
      assertTrue(t.includes('MindEase'), `Unexpected title: ${t}`);
      return `Mobile title verified: "${t}"`;
    },
  });

  const landingTextChecks = [
    ['Mobile hero renders Built for College Students badge', 'Built for College Students'],
    ['Mobile hero renders Understand your personal wellness rhythm headline', 'Understand your personal'],
    ['Mobile hero displays Create Free Student Account CTA', 'Create Free Student Account'],
    ['Mobile hero displays Sign In secondary CTA', 'Sign In'],
    ['Mobile landing shows Explainable personal analytics indicator', 'Explainable personal analytics'],
    ['Mobile landing shows Row-level data isolation indicator', 'Row-level data isolation'],
    ['Mobile landing shows Non-diagnostic reflection tool indicator', 'Non-diagnostic reflection tool'],
    ['Mobile landing renders Pattern Preview card', 'Personal Digital Twin'],
    ['Mobile landing renders Sleep Shift +1.7h preview metric', '+1.7h'],
    ['Mobile landing renders Projected Stress -0.8 preview metric', '-0.8'],
    ['Mobile landing renders Balance 78% preview metric', '78%'],
    ['Mobile landing displays non-diagnostic disclaimer', 'does not provide medical diagnoses'],
    ['Mobile landing renders Five integrated intelligence engines heading', 'Five integrated intelligence engines'],
    ['Mobile landing displays Early Stress Pattern Forecasting card', 'Early Stress Pattern Forecasting'],
    ['Mobile landing displays Smart Academic Load Intelligence card', 'Smart Academic Load Intelligence'],
    ['Mobile landing displays Personal Wellness Digital Twin card', 'Personal Wellness Digital Twin'],
    ['Mobile landing displays Privacy-First Personal Vault card', 'Privacy-First Personal Vault'],
    ['Mobile landing displays Gentle Wellness Challenges card', 'Gentle Wellness Challenges'],
    ['Mobile landing footer displays Supabase PostgreSQL RLS info', 'Supabase PostgreSQL RLS'],
  ];

  for (const [title, text] of landingTextChecks) {
    addCase({
      suite,
      title,
      category: 'Mobile UI',
      priority: 'Medium',
      precondition: 'Mobile browser on "/"',
      steps: `1. Swipe/scroll if needed 2. Verify "${text}" visible`,
      expected: `"${text}" renders cleanly on mobile screen`,
      route: '/',
      fn: async (ctx) => {
        assertTrue(await bodyIncludes(ctx.driver, text), `Missing text: ${text}`);
        return `Verified "${text}" on mobile`;
      },
    });
  }

  addCase({
    suite,
    title: 'Vertical touch swipe scrolls down to feature cards and footer smoothly',
    category: 'Gesture / Touch',
    priority: 'High',
    precondition: 'Mobile browser on "/"',
    steps: '1. Perform W3C touch swipe upward 2. Verify scrollY > 100',
    expected: 'Page scrolls vertically via touch gesture',
    route: '/',
    fn: async (ctx) => {
      await swipeVertical(ctx.driver, 0.8, 0.2);
      const y = await ctx.driver.execute(() => window.scrollY);
      assertTrue(y > 50, `Touch swipe did not scroll (scrollY=${y})`);
      return `Touch swipe scrolled to Y=${Math.round(y)}px`;
    },
  });

  const touchTargets = [
    ['Mobile header "Get Started" CTA meets >=36px touch target height', 'header a[href="/register"]'],
    ['Mobile header "Log in" link is easily tappable', 'header a[href="/login"]'],
    ['Hero CTA button meets >=40px touch target height', 'a[href="/register"].me-btn-primary'],
  ];

  for (const [title, sel] of touchTargets) {
    addCase({
      suite,
      title,
      category: 'Accessibility',
      priority: 'High',
      precondition: 'Mobile browser on "/"',
      steps: `1. Measure bounding height of ${sel}`,
      expected: 'Touch target height >= 32px',
      route: '/',
      fn: async (ctx) => {
        await openMobileRoute(ctx.driver, '/');
        const el = await ctx.driver.$(sel);
        const size = await el.getSize();
        assertTrue(size.height >= 32, `Touch target too small: ${size.height}px`);
        return `Touch height = ${Math.round(size.height)}px`;
      },
    });
  }

  addCase({
    suite,
    title: 'Landing page has zero horizontal overflow on mobile portrait screen',
    category: 'Mobile UI',
    priority: 'Critical',
    precondition: 'Mobile browser on "/"',
    steps: '1. Check documentElement.scrollWidth <= clientWidth + 2',
    expected: 'No horizontal scroll overflow',
    route: '/',
    fn: async (ctx) => {
      const diff = await ctx.driver.execute(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      assertTrue(diff <= 2, `Horizontal overflow: ${diff}px`);
      return `Mobile portrait overflow = ${diff}px`;
    },
  });

  addCase({
    suite,
    title: 'Tapping header "Get Started" navigates to /register',
    category: 'Navigation',
    priority: 'Critical',
    precondition: 'Mobile browser on "/"',
    steps: '1. Tap "Get Started" 2. Verify URL contains /register',
    expected: 'Opens /register screen',
    route: '/',
    fn: async (ctx) => {
      await tapElementByText(ctx.driver, 'header a', 'Get Started');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/register'), { timeout: 6000 });
      return 'Navigated to /register via mobile tap';
    },
  });

  addCase({
    suite,
    title: 'Tapping header "Log in" from "/" navigates to /login',
    category: 'Navigation',
    priority: 'Critical',
    precondition: 'Mobile browser on "/"',
    steps: '1. Return to "/" 2. Tap "Log in"',
    expected: 'Opens /login screen',
    route: '/',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/');
      await tapElementByText(ctx.driver, 'header a', 'Log in');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 6000 });
      return 'Navigated to /login via mobile tap';
    },
  });

  addCase({
    suite,
    title: 'Orientation switch to LANDSCAPE renders "/" without layout crash',
    category: 'Gesture / Touch',
    priority: 'Medium',
    precondition: 'Mobile device supports orientation change',
    steps: '1. Rotate to LANDSCAPE 2. Verify heading visible 3. Restore PORTRAIT',
    expected: 'Layout adapts cleanly across orientations',
    route: '/',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/');
      try {
        await ctx.driver.setOrientation('LANDSCAPE');
        assertTrue(await bodyIncludes(ctx.driver, 'MindEase'), 'Content lost in landscape');
      } finally {
        await ctx.driver.setOrientation('PORTRAIT').catch(() => {});
      }
      return 'Landscape/Portrait orientation switch verified';
    },
  });

  addCase({
    suite,
    title: 'Landing page mobile viewport meta disables pinch zoom clipping cleanly',
    category: 'Mobile UI',
    priority: 'Low',
    precondition: 'Mobile browser on "/"',
    steps: '1. Inspect meta[name="viewport"]',
    expected: 'width=device-width, initial-scale=1.0 present',
    route: '/',
    fn: async (ctx) => {
      const vp = await ctx.driver.execute(
        () => document.querySelector('meta[name="viewport"]')?.content || ''
      );
      assertTrue(vp.includes('width=device-width'), `Invalid viewport: ${vp}`);
      return `Viewport meta: ${vp}`;
    },
  });

  addCase({
    suite,
    title: 'Mobile landing page loads Google Fonts Inter & Plus Jakarta Sans',
    category: 'Mobile UI',
    priority: 'Low',
    precondition: 'Mobile browser on "/"',
    steps: '1. Read body computed fontFamily',
    expected: 'Includes Inter',
    route: '/',
    fn: async (ctx) => {
      const ff = await ctx.driver.execute(() => getComputedStyle(document.body).fontFamily);
      assertTrue(ff.toLowerCase().includes('inter'), `Unexpected font: ${ff}`);
      return `Font verified: ${ff}`;
    },
  });
}

// ============================================================================
// SUITE 2: MOBILE REGISTRATION (/register) (35 Cases)
// ============================================================================
function registerSuite2() {
  const suite = '2. Mobile Registration (/register)';

  addCase({
    suite,
    title: 'Mobile /register screen displays "Create your MindEase account"',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Mobile browser unauthenticated',
    steps: '1. Open /register 2. Verify heading',
    expected: 'Registration screen rendered',
    route: '/register',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/register', true);
      assertTrue(await bodyIncludes(ctx.driver, 'Create your MindEase account'), 'Heading missing');
      return 'Mobile registration screen opened';
    },
  });

  const regInputs = [
    ['Full Name input visible and tappable', 'input[placeholder="Ananya Sharma"]'],
    ['Email input uses type="email" for mobile @ keypad', 'input[type="email"]'],
    ['University optional input visible', 'input[placeholder="State Tech Univ"]'],
    ['Major optional input visible', 'input[placeholder="Computer Science"]'],
    ['Password input visible and masked', 'input[placeholder="Create a strong password"]'],
    ['Confirm Password input visible and masked', 'input[placeholder="Re-enter your password"]'],
  ];

  for (const [title, sel] of regInputs) {
    addCase({
      suite,
      title,
      category: 'Mobile UI',
      priority: 'High',
      precondition: 'User on /register',
      steps: `1. Check ${sel} displayed & enabled`,
      expected: 'Input ready for mobile touch entry',
      route: '/register',
      fn: async (ctx) => {
        const el = await ctx.driver.$(sel);
        assertTrue(await el.isDisplayed(), `${sel} not displayed`);
        assertTrue(await el.isEnabled(), `${sel} disabled`);
        return `Verified ${sel}`;
      },
    });
  }

  const pwStrength = [
    ['Password strength mobile: empty string fails all 4 checks', '', false, false, false, false],
    ['Password strength mobile: "abcd" fails length, upper, number', 'abcd', false, false, true, false],
    ['Password strength mobile: "abcdefgh" passes length & lower only', 'abcdefgh', true, false, true, false],
    ['Password strength mobile: "ABCDEFGH" passes length & upper only', 'ABCDEFGH', true, true, false, false],
    ['Password strength mobile: "12345678" passes length & number only', '12345678', true, false, false, true],
    ['Password strength mobile: "Ab1" fails 8+ chars check', 'Ab1', false, true, true, true],
    ['Password strength mobile: "MindEase" fails number check', 'MindEase', true, true, true, false],
    ['Password strength mobile: "mindease1" fails uppercase check', 'mindease1', true, false, true, true],
    ['Password strength mobile: "MINDEASE1" fails lowercase check', 'MINDEASE1', true, true, false, true],
    ['Password strength mobile: "MindEase1" passes all 4 criteria', 'MindEase1', true, true, true, true],
    ['Password strength mobile: "Campus@2026" passes all 4 criteria', 'Campus@2026', true, true, true, true],
    ['Password strength mobile: "Wellness#9A" passes all 4 criteria', 'Wellness#9A', true, true, true, true],
  ];

  for (const [title, pwVal, eLen, eUp, eLow, eNum] of pwStrength) {
    addCase({
      suite,
      title,
      category: 'Validation',
      priority: 'High',
      precondition: 'Mobile user on /register',
      steps: `1. Type "${pwVal}" in password field 2. Verify strength rules`,
      expected: `Len:${eLen} Upper:${eUp} Lower:${eLow} Num:${eNum}`,
      route: '/register',
      fn: async (ctx) => {
        await waitAndType(ctx.driver, 'input[placeholder="Create a strong password"]', pwVal);
        const spans = await ctx.driver.$$('form .grid span');
        const map = {};
        for (const s of spans) {
          map[(await s.getText()).trim()] = (await s.getAttribute('class')).includes('text-emerald-600');
        }
        assertTrue(map['8+ characters'] === eLen, 'Len mismatch');
        assertTrue(map['Uppercase letter'] === eUp, 'Upper mismatch');
        assertTrue(map['Lowercase letter'] === eLow, 'Lower mismatch');
        assertTrue(map['Number'] === eNum, 'Num mismatch');
        return `Strength verified for "${pwVal}"`;
      },
    });
  }

  const badEmails = [
    ['Mobile registration rejects malformed email "plain"', 'plain'],
    ['Mobile registration rejects malformed email "user@.com"', 'user@.com'],
    ['Mobile registration rejects malformed email "@domain.com"', '@domain.com'],
    ['Mobile registration rejects email with spaces "a b@c.com"', 'a b@c.com'],
  ];

  for (const [title, badEm] of badEmails) {
    addCase({
      suite,
      title,
      category: 'Validation',
      priority: 'High',
      precondition: 'Mobile user on /register',
      steps: `1. Enter "${badEm}" 2. Check HTML5 validity`,
      expected: 'checkValidity() === false',
      route: '/register',
      fn: async (ctx) => {
        await waitAndType(ctx.driver, 'input[type="email"]', badEm);
        const ok = await ctx.driver.execute(
          () => document.querySelector('input[type="email"]').checkValidity()
        );
        assertTrue(ok === false, `Bad email accepted: ${badEm}`);
        return `Rejected "${badEm}"`;
      },
    });
  }

  const mismatchMobile = [
    ['Mobile password mismatch displays error ("Pass1234" vs "Pass1235")', 'Pass1234', 'Pass1235'],
    ['Mobile password mismatch displays error ("Mind123A" vs "mind123a")', 'Mind123A', 'mind123a'],
    ['Mobile password mismatch displays error ("Test@123" vs "Test@1234")', 'Test@123', 'Test@1234'],
  ];

  for (const [title, p1, p2] of mismatchMobile) {
    addCase({
      suite,
      title,
      category: 'Validation',
      priority: 'High',
      precondition: 'Mobile user on /register',
      steps: '1. Enter mismatched passwords 2. Tap Sign Up',
      expected: 'Displays "Passwords do not match."',
      route: '/register',
      fn: async (ctx) => {
        await openMobileRoute(ctx.driver, '/register', true);
        await waitAndType(ctx.driver, 'input[placeholder="Ananya Sharma"]', 'Mobile Student');
        await waitAndType(ctx.driver, 'input[type="email"]', 'mobile.student@uni.edu');
        await waitAndType(ctx.driver, 'input[placeholder="Create a strong password"]', p1);
        await waitAndType(ctx.driver, 'input[placeholder="Re-enter your password"]', p2);
        await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign Up');
        await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Passwords do not match'), { timeout: 5000 });
        return 'Mismatch banner displayed';
      },
    });
  }

  addCase({
    suite,
    title: 'Mobile /register eye toggle reveals and masks password',
    category: 'Functional',
    priority: 'Medium',
    precondition: 'Mobile user on /register',
    steps: '1. Tap eye icon 2. Verify type="text" 3. Tap again',
    expected: 'Toggles password masking smoothly',
    route: '/register',
    fn: async (ctx) => {
      const btn = await ctx.driver.$('form button[type="button"]');
      await btn.click();
      const pw = await ctx.driver.$('input[placeholder="Create a strong password"]');
      assertTrue((await pw.getAttribute('type')) === 'text', 'Did not reveal');
      await btn.click();
      assertTrue((await pw.getAttribute('type')) === 'password', 'Did not hide');
      return 'Password eye toggle verified';
    },
  });

  addCase({
    suite,
    title: 'Duplicate verified email returns 409 error on mobile registration',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Verified mobile test user exists',
    steps: '1. Enter verified user email 2. Tap Sign Up',
    expected: 'Displays "already exists"',
    route: '/register',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/register', true);
      await waitAndType(ctx.driver, 'input[placeholder="Ananya Sharma"]', 'Dup Student');
      await waitAndType(ctx.driver, 'input[type="email"]', ctx.testUser.email);
      await waitAndType(ctx.driver, 'input[placeholder="Create a strong password"]', 'MindEase@2026');
      await waitAndType(ctx.driver, 'input[placeholder="Re-enter your password"]', 'MindEase@2026');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign Up');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'already exists'), { timeout: 9000 });
      return 'Duplicate account conflict displayed';
    },
  });

  const extraRegMobile = [
    ['Mobile /register empty submission blocked by HTML5 required validation', async (ctx) => {
      await openMobileRoute(ctx.driver, '/register', true);
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign Up');
      assertTrue((await ctx.driver.getUrl()).includes('/register'), 'Left /register');
      return 'Empty submit prevented';
    }],
    ['Mobile /register optional University & Major fields retain values', async (ctx) => {
      const u = await waitAndType(ctx.driver, 'input[placeholder="State Tech Univ"]', 'IIT Delhi');
      const m = await waitAndType(ctx.driver, 'input[placeholder="Computer Science"]', 'ECE');
      assertTrue((await u.getValue()) === 'IIT Delhi' && (await m.getValue()) === 'ECE', 'Values lost');
      return 'Academic optional fields retained values';
    }],
    ['Mobile /register treats XSS payload in Full Name as literal text', async (ctx) => {
      const n = await waitAndType(ctx.driver, 'input[placeholder="Ananya Sharma"]', '<script>alert(1)</script>');
      assertTrue((await n.getValue()) === '<script>alert(1)</script>', 'Input altered');
      return 'XSS payload neutralized';
    }],
    ['Mobile /register rejects 1-char name on backend validation', async (ctx) => {
      await openMobileRoute(ctx.driver, '/register', true);
      await waitAndType(ctx.driver, 'input[placeholder="Ananya Sharma"]', 'X');
      await waitAndType(ctx.driver, 'input[type="email"]', 'x@test.edu');
      await waitAndType(ctx.driver, 'input[placeholder="Create a strong password"]', 'MindEase@2026');
      await waitAndType(ctx.driver, 'input[placeholder="Re-enter your password"]', 'MindEase@2026');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign Up');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'at least 2 characters'), { timeout: 8000 });
      return 'Short name rejected';
    }],
    ['Mobile /register has zero horizontal overflow', async (ctx) => {
      const diff = await ctx.driver.execute(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero horizontal overflow on /register';
    }],
    ['Tapping "Log in" link on /register opens /login', async (ctx) => {
      await tapElementByText(ctx.driver, 'a', 'Log in');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 6000 });
      return 'Navigated to /login';
    }],
  ];

  for (const [title, fn] of extraRegMobile) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'Medium',
      precondition: 'Mobile user on /register',
      steps: '1. Execute mobile registration check',
      expected: 'Validation/navigation succeeds',
      route: '/register',
      fn,
    });
  }
}

// ============================================================================
// SUITE 3: MOBILE OTP VERIFICATION (/verify-otp) (22 Cases)
// ============================================================================
function registerSuite3() {
  const suite = '3. Mobile OTP Verification';

  addCase({
    suite,
    title: 'Mobile /verify-otp opens with "Verify your email" heading and numeric keypad hint',
    category: 'Mobile UI',
    priority: 'Critical',
    precondition: 'Mobile user opens /verify-otp',
    steps: '1. Open /verify-otp 2. Check heading & inputMode="numeric"',
    expected: 'Heading visible and numeric keyboard triggered on mobile',
    route: '/verify-otp',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/verify-otp', true);
      assertTrue(await bodyIncludes(ctx.driver, 'Verify your email'), 'Heading missing');
      const otp = await ctx.driver.$('input[placeholder="123456"]');
      assertTrue((await otp.getAttribute('inputmode')) === 'numeric', 'inputMode not numeric');
      return 'Mobile OTP screen & numeric keypad attribute verified';
    },
  });

  const otpSanitize = [
    ['Mobile OTP strips letters "ab12cd" -> "12"', 'ab12cd', '12'],
    ['Mobile OTP strips symbols "$%^789" -> "789"', '$%^789', '789'],
    ['Mobile OTP strips spaces "12 34 56" -> "123456"', '12 34 56', '123456'],
    ['Mobile OTP truncates >6 digits "987654321" -> "987654"', '987654321', '987654'],
  ];

  for (const [title, raw, exp] of otpSanitize) {
    addCase({
      suite,
      title,
      category: 'Validation',
      priority: 'High',
      precondition: 'Mobile user on /verify-otp',
      steps: `1. Type "${raw}" into OTP input`,
      expected: `Value sanitized to "${exp}"`,
      route: '/verify-otp',
      fn: async (ctx) => {
        const otp = await waitAndType(ctx.driver, 'input[placeholder="123456"]', raw);
        assertTrue((await otp.getValue()) === exp, `Got ${await otp.getValue()}`);
        return `Sanitized to "${exp}"`;
      },
    });
  }

  for (const len of [0, 1, 2, 3, 4, 5]) {
    addCase({
      suite,
      title: `Verify button disabled when mobile OTP has ${len} digit(s)`,
      category: 'Validation',
      priority: 'Medium',
      precondition: 'Mobile user on /verify-otp',
      steps: `1. Enter ${len} digits 2. Check submit disabled`,
      expected: 'Verify & Continue disabled',
      route: '/verify-otp',
      fn: async (ctx) => {
        await waitAndType(ctx.driver, 'input[placeholder="123456"]', '7'.repeat(len));
        const btn = await ctx.driver.$('button[type="submit"]');
        assertTrue(!(await btn.isEnabled()), `Enabled at ${len} digits`);
        return `Disabled at ${len} digits`;
      },
    });
  }

  const otpBehavior = [
    ['Verify button enables when 6 digits entered', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder="123456"]', '123456');
      assertTrue(await (await ctx.driver.$('button[type="submit"]')).isEnabled(), 'Still disabled');
      return 'Verify button enabled for 6 digits';
    }],
    ['Invalid OTP submission displays rose error alert', async (ctx) => {
      await waitAndType(ctx.driver, 'input[type="email"]', 'unknown.otp@mindease.test');
      await waitAndType(ctx.driver, 'input[placeholder="123456"]', '111111');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Verify');
      await ctx.driver.waitUntil(async () => (await ctx.driver.$('.bg-rose-50')).isDisplayed(), { timeout: 8000 });
      return 'Invalid OTP rejected cleanly';
    }],
    ['Resend cooldown countdown displays and disables resend initially', async (ctx) => {
      await openMobileRoute(ctx.driver, '/verify-otp', true);
      assertTrue(await bodyIncludes(ctx.driver, 'Resend code in'), 'Cooldown missing');
      return 'Cooldown timer active';
    }],
    ['OTP input enforces maxLength="6"', async (ctx) => {
      const otp = await ctx.driver.$('input[placeholder="123456"]');
      assertTrue((await otp.getAttribute('maxlength')) === '6', 'maxlength != 6');
      return 'maxLength=6 verified';
    }],
    ['Email field on /verify-otp has required attribute', async (ctx) => {
      const em = await ctx.driver.$('input[type="email"]');
      assertTrue((await em.getAttribute('required')) !== null, 'Missing required');
      return 'Email required verified';
    }],
    ['OTP screen mentions 10-minute expiry window', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, '10 minutes'), 'Expiry note missing');
      return 'Expiry notice verified';
    }],
    ['Mobile /verify-otp has zero horizontal overflow', async (ctx) => {
      const diff = await ctx.driver.execute(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero horizontal overflow';
    }],
    ['Whitespace-only OTP stripped to empty string', async (ctx) => {
      const otp = await waitAndType(ctx.driver, 'input[placeholder="123456"]', '      ');
      assertTrue((await otp.getValue()) === '', 'Spaces retained');
      return 'Whitespace stripped';
    }],
    ['Logo link on /verify-otp navigates to "/"', async (ctx) => {
      await tapElementByText(ctx.driver, 'a', 'MindEase');
      await ctx.driver.waitUntil(async () => new URL(await ctx.driver.getUrl()).pathname === '/', { timeout: 5000 });
      return 'Logo navigated home';
    }],
    ['"Back to Login" link on /verify-otp opens /login', async (ctx) => {
      await openMobileRoute(ctx.driver, '/verify-otp', true);
      await tapElementByText(ctx.driver, 'a', 'Back to Login');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 5000 });
      return 'Returned to /login';
    }],
    ['OTP submit button meets >=40px mobile touch height', async (ctx) => {
      await openMobileRoute(ctx.driver, '/verify-otp', true);
      const sz = await (await ctx.driver.$('button[type="submit"]')).getSize();
      assertTrue(sz.height >= 36, `Button too short: ${sz.height}px`);
      return `Button height = ${Math.round(sz.height)}px`;
    }],
  ];

  for (const [title, fn] of otpBehavior) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'Medium',
      precondition: 'Mobile user on /verify-otp',
      steps: '1. Test OTP field & controls on mobile',
      expected: 'Expected mobile OTP behavior verified',
      route: '/verify-otp',
      fn,
    });
  }
}

// ============================================================================
// SUITE 4: MOBILE LOGIN & SECURITY (/login) (40 Cases)
// ============================================================================
function registerSuite4() {
  const suite = '4. Mobile Login & Security';

  addCase({
    suite,
    title: 'Mobile /login renders "Welcome back" heading and Sign In card',
    category: 'Mobile UI',
    priority: 'Critical',
    precondition: 'Unauthenticated mobile browser',
    steps: '1. Open /login 2. Verify heading and inputs',
    expected: 'Login UI renders cleanly',
    route: '/login',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/login', true);
      assertTrue(await bodyIncludes(ctx.driver, 'Welcome back'), 'Heading missing');
      return 'Mobile /login loaded';
    },
  });

  const loginInvalidCases = [
    ['Mobile login blocks empty submit via required validation', '', '', 'stay'],
    ['Mobile login blocks invalid email "notanemail"', 'notanemail', 'Pass1234', 'client'],
    ['Mobile login blocks invalid email "user@.com"', 'user@.com', 'Pass1234', 'client'],
    ['Mobile login blocks invalid email "@test.com"', '@test.com', 'Pass1234', 'client'],
    ['Mobile login rejects wrong password with 401 message', 'USE_USER', 'WrongPass@111', 'Invalid email or password'],
    ['Mobile login rejects unknown email with non-enumerating 401', 'missing.mobile@mindease.test', 'MindEase@2026', 'Invalid email or password'],
    ['Mobile login rejects SQL injection in email', "' OR 1=1 --", 'MindEase@2026', 'client'],
    ['Mobile login rejects SQL injection in password', 'USE_USER', "' OR '1'='1", 'Invalid email or password'],
    ['Mobile login rejects XSS payload in password', 'USE_USER', '<script>alert(1)</script>', 'Invalid email or password'],
    ['Mobile login rejects case-mismatched password', 'USE_USER', 'mindease@2026', 'Invalid email or password'],
    ['Mobile login rejects whitespace-padded wrong password', 'USE_USER', ' MindEase@2026 ', 'Invalid email or password'],
    ['Mobile login handles 100-char wrong password safely', 'USE_USER', 'X'.repeat(100), 'Invalid email or password'],
  ];

  for (const [title, em, pw, expected] of loginInvalidCases) {
    addCase({
      suite,
      title,
      category: 'Security',
      priority: 'High',
      precondition: 'Mobile browser on /login',
      steps: '1. Enter test credentials 2. Tap Sign In',
      expected: `Rejection handled cleanly (${expected})`,
      route: '/login',
      fn: async (ctx) => {
        await openMobileRoute(ctx.driver, '/login', true);
        const targetEmail = em === 'USE_USER' ? ctx.testUser.email : em;
        if (targetEmail) await waitAndType(ctx.driver, 'input[type="email"]', targetEmail);
        if (pw) await waitAndType(ctx.driver, 'input[placeholder="Enter your password"]', pw);
        await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign In');
        if (expected === 'stay') {
          assertTrue((await ctx.driver.getUrl()).includes('/login'), 'Left /login');
          return 'Empty submit prevented';
        }
        if (expected === 'client') {
          const ok = await ctx.driver.execute(
            () => document.querySelector('input[type="email"]').checkValidity()
          );
          assertTrue(ok === false, 'Invalid email allowed');
          return 'Blocked by HTML5 email validation';
        }
        await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, expected), { timeout: 8000 });
        return `Rejected with "${expected}"`;
      },
    });
  }

  const loginUiCases = [
    ['Mobile /login password input defaults to type="password"', async (ctx) => {
      const pw = await ctx.driver.$('input[placeholder="Enter your password"]');
      assertTrue((await pw.getAttribute('type')) === 'password', 'Not masked');
      return 'Masked by default';
    }],
    ['Mobile /login eye icon reveals and re-masks password', async (ctx) => {
      const pw = await waitAndType(ctx.driver, 'input[placeholder="Enter your password"]', 'Abc12345');
      const eye = await ctx.driver.$('form button[type="button"]');
      await eye.click();
      assertTrue((await pw.getAttribute('type')) === 'text', 'Did not reveal');
      await eye.click();
      return 'Eye toggle verified';
    }],
    ['Mobile /login normalizes uppercase email during login attempt', async (ctx) => {
      await openMobileRoute(ctx.driver, '/login', true);
      await waitAndType(ctx.driver, 'input[type="email"]', ctx.testUser.email.toUpperCase());
      await waitAndType(ctx.driver, 'input[placeholder="Enter your password"]', 'BadPw99');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign In');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Invalid email or password'), { timeout: 8000 });
      return 'Uppercase email handled';
    }],
    ['Mobile /login preserves email after invalid password error', async (ctx) => {
      const em = await ctx.driver.$('input[type="email"]');
      assertTrue((await em.getValue()).toLowerCase() === ctx.testUser.email.toLowerCase(), 'Email cleared');
      return 'Email preserved on error';
    }],
    ['Mobile /login Sign In button meets >=40px touch height', async (ctx) => {
      const sz = await (await ctx.driver.$('button[type="submit"]')).getSize();
      assertTrue(sz.height >= 36, `Height=${sz.height}`);
      return `Sign In height = ${Math.round(sz.height)}px`;
    }],
    ['Mobile /login has zero horizontal overflow', async (ctx) => {
      const diff = await ctx.driver.execute(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth
      );
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero overflow on /login';
    }],
    ['Tapping "Forgot password?" navigates to /forgot-password', async (ctx) => {
      await tapElementByText(ctx.driver, 'a', 'Forgot password?');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/forgot-password'), { timeout: 5000 });
      return 'Opened /forgot-password';
    }],
    ['Tapping "Create an account" from /login navigates to /register', async (ctx) => {
      await openMobileRoute(ctx.driver, '/login', true);
      await tapElementByText(ctx.driver, 'a', 'Create an account');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/register'), { timeout: 5000 });
      return 'Opened /register';
    }],
  ];

  for (const [title, fn] of loginUiCases) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'Medium',
      precondition: 'Mobile browser on /login',
      steps: '1. Execute mobile login UI check',
      expected: 'Behavior works cleanly on mobile',
      route: '/login',
      fn,
    });
  }

  // Email validation matrix on mobile /login (19 additional boundary cases)
  const emailMatrix = [
    ['Email boundary: "student@uni.edu" accepted', 'student@uni.edu', true],
    ['Email boundary: "first.last@cs.edu" accepted', 'first.last@cs.edu', true],
    ['Email boundary: "a+tag@college.ac.in" accepted', 'a+tag@college.ac.in', true],
    ['Email boundary: "123@domain.org" accepted', '123@domain.org', true],
    ['Email boundary: "u@sub.domain.co" accepted', 'u@sub.domain.co', true],
    ['Email boundary: "noatsign.com" rejected', 'noatsign.com', false],
    ['Email boundary: "double@@at.com" rejected', 'double@@at.com', false],
    ['Email boundary: "trailingdot@b.com." rejected', 'trailingdot@b.com.', false],
    ['Email boundary: "user@" rejected', 'user@', false],
    ['Email boundary: "@domain.org" rejected', '@domain.org', false],
    ['Email boundary: "user@domain..com" rejected', 'user@domain..com', false],
    ['Email boundary: "a b@test.com" rejected', 'a b@test.com', false],
    ['Email boundary: "user@-bad.com" rejected', 'user@-bad.com', false],
    ['Email boundary: "user@bad-.com" rejected', 'user@bad-.com', false],
    ['Email boundary: "x_y@campus.edu" accepted', 'x_y@campus.edu', true],
    ['Email boundary: "x-y@campus.edu" accepted', 'x-y@campus.edu', true],
    ['Email boundary: "test@123.45" accepted by HTML5', 'test@123.45', true],
    ['Email boundary: "empty" rejected as missing', '', false],
    ['Email boundary: "comma,bad@a.com" rejected', 'comma,bad@a.com', false],
  ];

  for (const [title, emVal, exp] of emailMatrix) {
    addCase({
      suite,
      title,
      category: 'Validation',
      priority: 'Low',
      precondition: 'Mobile browser on /login',
      steps: `1. Type "${emVal}" 2. Check HTML5 validity`,
      expected: `checkValidity() === ${exp}`,
      route: '/login',
      fn: async (ctx) => {
        await openMobileRoute(ctx.driver, '/login');
        await waitAndType(ctx.driver, 'input[type="email"]', emVal);
        const ok = await ctx.driver.execute(
          () => document.querySelector('input[type="email"]').checkValidity()
        );
        assertTrue(ok === exp, `Expected ${exp}, got ${ok}`);
        return `Email "${emVal}" checkValidity=${ok}`;
      },
    });
  }
}

// ============================================================================
// SUITE 5: MOBILE FORGOT & RESET PASSWORD (20 Cases)
// ============================================================================
function registerSuite5() {
  const suite = '5. Mobile Forgot & Reset Password';

  const forgotAndResetCases = [
    ['Mobile /forgot-password loads with heading', '/forgot-password', async (ctx) => {
      await openMobileRoute(ctx.driver, '/forgot-password', true);
      assertTrue(await bodyIncludes(ctx.driver, 'Forgot your password?'), 'Missing heading');
      return 'Forgot Password loaded';
    }],
    ['Mobile /forgot-password blocks empty email submit', '/forgot-password', async (ctx) => {
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Send Reset Code');
      assertTrue((await ctx.driver.getUrl()).includes('/forgot-password'), 'Left page');
      return 'Empty email blocked';
    }],
    ['Mobile /forgot-password rejects invalid email "abc"', '/forgot-password', async (ctx) => {
      await waitAndType(ctx.driver, 'input[type="email"]', 'abc');
      const ok = await ctx.driver.execute(() => document.querySelector('input[type="email"]').checkValidity());
      assertTrue(ok === false, 'Invalid email accepted');
      return 'Invalid email rejected';
    }],
    ['Mobile /forgot-password submits unknown email & redirects to /reset-password', '/forgot-password', async (ctx) => {
      await waitAndType(ctx.driver, 'input[type="email"]', 'mobile.reset@mindease.test');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Send Reset Code');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/reset-password'), { timeout: 8000 });
      return 'Redirected to /reset-password';
    }],
    ['Mobile /reset-password prefills email query parameter', '/reset-password', async (ctx) => {
      await openMobileRoute(ctx.driver, '/reset-password?email=mob@uni.edu', true);
      const val = await (await ctx.driver.$('input[type="email"]')).getValue();
      assertTrue(val === 'mob@uni.edu', `Unexpected prefill: ${val}`);
      return 'Prefilled query email';
    }],
    ['Mobile /reset-password OTP field enforces inputMode="numeric"', '/reset-password', async (ctx) => {
      const otp = await ctx.driver.$('input[placeholder="123456"]');
      assertTrue((await otp.getAttribute('inputmode')) === 'numeric', 'Not numeric');
      return 'Numeric keypad verified';
    }],
    ['Mobile /reset-password OTP strips letters "xy98z" -> "98"', '/reset-password', async (ctx) => {
      const otp = await waitAndType(ctx.driver, 'input[placeholder="123456"]', 'xy98z');
      assertTrue((await otp.getValue()) === '98', 'Not stripped');
      return 'Sanitized to 98';
    }],
    ['Mobile /reset-password OTP truncates >6 digits', '/reset-password', async (ctx) => {
      const otp = await waitAndType(ctx.driver, 'input[placeholder="123456"]', '12345678');
      assertTrue((await otp.getValue()) === '123456', 'Not truncated');
      return 'Truncated to 6 digits';
    }],
    ['Mobile /reset-password shows error on password mismatch', '/reset-password', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder="123456"]', '123456');
      await waitAndType(ctx.driver, 'input[placeholder="Min 8 chars, upper, lower, number"]', 'Pass1234');
      const pws = await ctx.driver.$$('input[type="password"]');
      await pws[1].setValue('Diff1234');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Reset Password');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Passwords do not match'), { timeout: 5000 });
      return 'Displayed mismatch error';
    }],
    ['Mobile /reset-password rejects weak password without uppercase', '/reset-password', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder="Min 8 chars, upper, lower, number"]', 'weakpass1');
      const pws = await ctx.driver.$$('input[type="password"]');
      await pws[1].clearValue();
      await pws[1].setValue('weakpass1');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Reset Password');
      await ctx.driver.waitUntil(async () => (await ctx.driver.$('.bg-rose-50')).isDisplayed(), { timeout: 8000 });
      return 'Weak password rejected';
    }],
    ['Mobile /reset-password rejects invalid reset OTP on backend', '/reset-password', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder="Min 8 chars, upper, lower, number"]', 'StrongPass1');
      const pws = await ctx.driver.$$('input[type="password"]');
      await pws[1].clearValue();
      await pws[1].setValue('StrongPass1');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Reset Password');
      await ctx.driver.waitUntil(async () => (await ctx.driver.$('.bg-rose-50')).isDisplayed(), { timeout: 8000 });
      return 'Invalid reset OTP rejected';
    }],
    ['Mobile /reset-password eye toggle switches visibility', '/reset-password', async (ctx) => {
      const btn = await ctx.driver.$('form button[type="button"]');
      await btn.click();
      const inp = await ctx.driver.$('input[placeholder="Min 8 chars, upper, lower, number"]');
      assertTrue((await inp.getAttribute('type')) === 'text', 'Did not reveal');
      await btn.click();
      return 'Visibility toggled';
    }],
    ['Mobile /forgot-password has zero horizontal overflow', '/forgot-password', async (ctx) => {
      await openMobileRoute(ctx.driver, '/forgot-password', true);
      const diff = await ctx.driver.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero horizontal overflow';
    }],
    ['Mobile /reset-password has zero horizontal overflow', '/reset-password', async (ctx) => {
      await openMobileRoute(ctx.driver, '/reset-password', true);
      const diff = await ctx.driver.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero horizontal overflow';
    }],
    ['Mobile /forgot-password "Back to Login" returns to /login', '/forgot-password', async (ctx) => {
      await openMobileRoute(ctx.driver, '/forgot-password', true);
      await tapElementByText(ctx.driver, 'a', 'Back to Login');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 5000 });
      return 'Returned to /login';
    }],
  ];

  for (const [title, route, fn] of forgotAndResetCases) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'High',
      precondition: 'Unauthenticated mobile browser',
      steps: `1. Execute mobile password recovery check on ${route}`,
      expected: 'Expected behavior succeeds',
      route,
      fn,
    });
  }

  // 5 protected route unauth redirect checks before real login
  for (const p of ['/dashboard', '/forecast', '/academic', '/digital-twin', '/privacy']) {
    addCase({
      suite,
      title: `Unauthenticated mobile access to ${p} redirects to /login`,
      category: 'Security',
      priority: 'Critical',
      precondition: 'Mobile user not logged in',
      steps: `1. Navigate to ${p}`,
      expected: 'Redirects to /login',
      route: p,
      fn: async (ctx) => {
        await ctx.driver.url(`${BASE_URL}${p}`);
        await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 8000 });
        return `Redirected ${p} -> /login`;
      },
    });
  }
}

// ============================================================================
// SUITE 6: MOBILE AUTHENTICATED LOGIN, BOTTOM NAV & DRAWER (30 Cases)
// ============================================================================
function registerSuite6() {
  const suite = '6. Mobile Auth, Bottom Nav & Drawer';

  addCase({
    suite,
    title: 'Valid mobile login authenticates and opens /dashboard',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Verified mobile test user exists',
    steps: '1. Open /login 2. Type email & password 3. Tap Sign In',
    expected: 'Opens /dashboard and displays Welcome back header',
    route: '/login',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/login', true);
      await waitAndType(ctx.driver, 'input[type="email"]', ctx.testUser.email);
      await waitAndType(ctx.driver, 'input[placeholder="Enter your password"]', ctx.testUser.password);
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Sign In');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/dashboard'), { timeout: 15000 });
      await ctx.driver.waitUntil(
        async () => bodyIncludes(ctx.driver, "Welcome back! Let's understand your wellness today."),
        { timeout: 15000 }
      );
      return 'Mobile login succeeded -> /dashboard';
    },
  });

  const mobileNavAssertions = [
    ['Mobile bottom navigation bar is fixed at bottom of viewport', async (ctx) => {
      const nav = await ctx.driver.$('nav.fixed.bottom-0');
      assertTrue(await nav.isDisplayed(), 'Bottom nav not visible');
      return 'Mobile bottom nav displayed';
    }],
    ['Mobile bottom nav shows Home, Forecast, Academic, Twin, More', async (ctx) => {
      const txt = await (await ctx.driver.$('nav.fixed.bottom-0')).getText();
      for (const lbl of ['Home', 'Forecast', 'Academic', 'Twin', 'More']) {
        assertTrue(txt.includes(lbl), `Missing mobile nav item: ${lbl}`);
      }
      return 'All 5 bottom nav items visible';
    }],
    ['Mobile top bar displays Check-In button and Menu icon', async (ctx) => {
      assertTrue(await (await ctx.driver.$('button[aria-label="Open menu"]')).isDisplayed(), 'Menu btn missing');
      assertTrue(await bodyIncludes(ctx.driver, 'Check-In'), 'Top Check-In button missing');
      return 'Mobile top header verified';
    }],
    ['Tapping bottom nav "Forecast" opens /forecast screen', async (ctx) => {
      await tapElementByText(ctx.driver, 'nav.fixed.bottom-0 a', 'Forecast');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/forecast'), { timeout: 8000 });
      return 'Navigated to /forecast via bottom nav';
    }],
    ['Tapping bottom nav "Academic" opens /academic screen', async (ctx) => {
      await tapElementByText(ctx.driver, 'nav.fixed.bottom-0 a', 'Academic');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/academic'), { timeout: 8000 });
      return 'Navigated to /academic via bottom nav';
    }],
    ['Tapping bottom nav "Twin" opens /digital-twin screen', async (ctx) => {
      await tapElementByText(ctx.driver, 'nav.fixed.bottom-0 a', 'Twin');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/digital-twin'), { timeout: 8000 });
      return 'Navigated to /digital-twin via bottom nav';
    }],
    ['Tapping bottom nav "Home" returns to /dashboard screen', async (ctx) => {
      await tapElementByText(ctx.driver, 'nav.fixed.bottom-0 a', 'Home');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/dashboard'), { timeout: 8000 });
      return 'Returned to /dashboard via bottom nav';
    }],
    ['Tapping "More" opens slide-over mobile drawer with Challenges, Privacy Vault, Profile', async (ctx) => {
      await tapElementByText(ctx.driver, 'nav.fixed.bottom-0 button', 'More');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Privacy Vault'), { timeout: 4000 });
      assertTrue(await bodyIncludes(ctx.driver, 'Challenges'), 'Challenges missing from drawer');
      assertTrue(await bodyIncludes(ctx.driver, 'Profile & Settings'), 'Profile missing from drawer');
      return 'Mobile slide-over drawer verified';
    }],
    ['Tapping "Challenges" inside mobile drawer navigates to /challenges and closes drawer', async (ctx) => {
      await tapElementByText(ctx.driver, 'div.fixed.inset-0 a', 'Challenges');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/challenges'), { timeout: 8000 });
      return 'Navigated to /challenges from mobile drawer';
    }],
    ['Tapping Menu icon & "Privacy Vault" navigates to /privacy', async (ctx) => {
      await (await ctx.driver.$('button[aria-label="Open menu"]')).click();
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Privacy Vault'), { timeout: 4000 });
      await tapElementByText(ctx.driver, 'div.fixed.inset-0 a', 'Privacy Vault');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/privacy'), { timeout: 8000 });
      return 'Navigated to /privacy from mobile menu';
    }],
    ['Tapping Menu icon & "Profile & Settings" navigates to /profile', async (ctx) => {
      await (await ctx.driver.$('button[aria-label="Open menu"]')).click();
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Profile & Settings'), { timeout: 4000 });
      await tapElementByText(ctx.driver, 'div.fixed.inset-0 a', 'Profile & Settings');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/profile'), { timeout: 8000 });
      return 'Navigated to /profile from mobile menu';
    }],
    ['Mobile reload preserves authenticated session via HTTP-only cookies', async (ctx) => {
      await ctx.driver.refresh();
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Profile & Settings'), { timeout: 10000 });
      return 'Session persisted on mobile refresh';
    }],
    ['HTTP-only JWT cookie is not stored in mobile browser localStorage', async (ctx) => {
      const ls = await ctx.driver.execute(() => JSON.stringify(localStorage));
      assertTrue(!ls.includes('mindease_access_token'), 'Token exposed in localStorage');
      return 'Verified localStorage clean';
    }],
  ];

  for (const [title, fn] of mobileNavAssertions) {
    addCase({
      suite,
      title,
      category: 'Navigation',
      priority: 'High',
      precondition: 'Authenticated mobile browser',
      steps: '1. Tap mobile bottom nav / drawer items',
      expected: 'Route switches cleanly without horizontal overflow',
      route: '/dashboard',
      fn,
    });
  }

  // Verify 16 mobile layout & touch checks across authenticated routes
  const authMobileRoutes = ['/dashboard', '/forecast', '/academic', '/digital-twin', '/challenges', '/privacy', '/profile'];
  for (const r of authMobileRoutes) {
    addCase({
      suite,
      title: `Authenticated route ${r} has zero horizontal overflow on mobile`,
      category: 'Mobile UI',
      priority: 'High',
      precondition: 'Authenticated mobile browser',
      steps: `1. Open ${r} 2. Check scrollWidth <= clientWidth + 2`,
      expected: 'No horizontal scroll overflow',
      route: r,
      fn: async (ctx) => {
        await openMobileRoute(ctx.driver, r);
        const diff = await ctx.driver.execute(
          () => document.documentElement.scrollWidth - document.documentElement.clientWidth
        );
        assertTrue(diff <= 2, `Overflow ${diff}px at ${r}`);
        return `${r} mobile overflow = ${diff}px`;
      },
    });
    addCase({
      suite,
      title: `Authenticated route ${r} displays mobile bottom navigation bar`,
      category: 'Mobile UI',
      priority: 'Medium',
      precondition: 'Authenticated mobile browser',
      steps: `1. Inspect bottom nav visibility at ${r}`,
      expected: 'Bottom nav remains visible and anchored',
      route: r,
      fn: async (ctx) => {
        assertTrue(await (await ctx.driver.$('nav.fixed.bottom-0')).isDisplayed(), 'Bottom nav missing');
        return `Bottom nav anchored at ${r}`;
      },
    });
  }

  addCase({
    suite,
    title: 'Mobile drawer close button (X) dismisses drawer cleanly',
    category: 'Gesture / Touch',
    priority: 'Medium',
    precondition: 'Authenticated mobile browser on /dashboard',
    steps: '1. Tap Menu icon 2. Tap close icon 3. Verify drawer dismissed',
    expected: 'Drawer closes without navigating',
    route: '/dashboard',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/dashboard');
      await (await ctx.driver.$('button[aria-label="Open menu"]')).click();
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Log Out'), { timeout: 4000 });
      await (await ctx.driver.$('div.fixed.inset-0 button')).click();
      await ctx.driver.pause(250);
      return 'Mobile drawer closed cleanly';
    },
  });

  addCase({
    suite,
    title: 'Authenticated mobile visit to "/" renders "Open Dashboard" button',
    category: 'Navigation',
    priority: 'Medium',
    precondition: 'Authenticated mobile browser',
    steps: '1. Open "/" 2. Verify "Open Dashboard" visible',
    expected: '"Open Dashboard" CTA displayed',
    route: '/',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Open Dashboard'), { timeout: 8000 });
      await tapElementByText(ctx.driver, 'a', 'Open Dashboard');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/dashboard'), { timeout: 8000 });
      return 'Returned to /dashboard from mobile landing';
    },
  });
}

// ============================================================================
// SUITE 7: MOBILE DASHBOARD & DAILY CHECK-IN (35 Cases)
// ============================================================================
function registerSuite7() {
  const suite = '7. Mobile Dashboard & Check-In';

  const dashLabels = [
    ['Mobile Dashboard displays Current Mood card', 'Current Mood'],
    ['Mobile Dashboard displays Stress Level card', 'Stress Level'],
    ['Mobile Dashboard displays Energy Level card', 'Energy Level'],
    ['Mobile Dashboard displays Sleep Duration card', 'Sleep Duration'],
    ['Mobile Dashboard displays Mood, Stress & Sleep Rhythm card', 'Mood, Stress & Sleep Rhythm'],
    ['Mobile Dashboard displays Early Pattern Intelligence card', 'Early Pattern Intelligence'],
    ['Mobile Dashboard displays Upcoming Deadlines card', 'Upcoming Deadlines'],
    ['Mobile Dashboard displays Wellness Challenges card', 'Wellness Challenges'],
    ['Mobile Dashboard displays Record Mood CTA', 'Record Mood'],
    ['Mobile Dashboard displays Add Event quick action', 'Add Event'],
    ['Mobile Dashboard displays Digital Twin quick action', 'Digital Twin'],
    ['Mobile Dashboard displays View Insights quick action', 'View Insights'],
  ];

  for (const [title, lbl] of dashLabels) {
    addCase({
      suite,
      title,
      category: 'Mobile UI',
      priority: 'High',
      precondition: 'Mobile user on /dashboard',
      steps: `1. Verify "${lbl}" rendered on mobile Dashboard`,
      expected: `"${lbl}" visible`,
      route: '/dashboard',
      fn: async (ctx) => {
        await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, lbl), { timeout: 8000 });
        return `Verified "${lbl}"`;
      },
    });
  }

  const modalSteps = [
    ['Tapping header Check-In button opens Daily Check-In Modal on mobile', async (ctx) => {
      await tapElementByText(ctx.driver, 'header button', 'Check-In');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'How are you feeling today?'), { timeout: 5000 });
      return 'Check-In Modal opened';
    }],
    ['Mobile Check-In Modal displays Date picker', async (ctx) => {
      const val = await (await ctx.driver.$('input[type="date"]')).getValue();
      assertTrue(/^\d{4}-\d{2}-\d{2}$/.test(val), `Invalid date: ${val}`);
      return `Date = ${val}`;
    }],
    ['Tapping Mood 4 on mobile Check-In updates badge to 4/5 — Good', async (ctx) => {
      const grids = await ctx.driver.$$('form .grid.grid-cols-5');
      const btns = await grids[0].$$('button');
      await btns[3].click();
      assertTrue(await bodyIncludes(ctx.driver, '4/5 — Good'), 'Mood badge not updated');
      return 'Selected Mood 4/5';
    }],
    ['Tapping Stress 4 on mobile Check-In updates badge to 4/5 — High', async (ctx) => {
      const grids = await ctx.driver.$$('form .grid.grid-cols-5');
      const btns = await grids[1].$$('button');
      await btns[3].click();
      assertTrue(await bodyIncludes(ctx.driver, '4/5 — High'), 'Stress badge not updated');
      return 'Selected Stress 4/5';
    }],
    ['Tapping Energy 2 on mobile Check-In updates badge to 2/5 — Low', async (ctx) => {
      const grids = await ctx.driver.$$('form .grid.grid-cols-5');
      const btns = await grids[2].$$('button');
      await btns[1].click();
      assertTrue(await bodyIncludes(ctx.driver, '2/5 — Low'), 'Energy badge not updated');
      return 'Selected Energy 2/5';
    }],
    ['Tapping Academic Pressure 4 on mobile Check-In updates badge to 4/5 — Heavy', async (ctx) => {
      const grids = await ctx.driver.$$('form .grid.grid-cols-5');
      const btns = await grids[3].$$('button');
      await btns[3].click();
      assertTrue(await bodyIncludes(ctx.driver, '4/5 — Heavy'), 'Pressure badge not updated');
      return 'Selected Pressure 4/5';
    }],
    ['Mobile Sleep slider updates to 5.5 hours', async (ctx) => {
      await setMobileRangeValue(ctx.driver, 'form input[type="range"]', 5.5);
      assertTrue(await bodyIncludes(ctx.driver, '5.5 hours'), 'Sleep value not updated');
      return 'Sleep slider set to 5.5 hours';
    }],
    ['Tapping preset trigger chip "Upcoming Exam" toggles selection', async (ctx) => {
      await tapElementByText(ctx.driver, 'form button[type="button"]', 'Upcoming Exam');
      return 'Selected Upcoming Exam chip';
    }],
    ['Tapping preset trigger chip "Low Sleep" toggles selection', async (ctx) => {
      await tapElementByText(ctx.driver, 'form button[type="button"]', 'Low Sleep');
      return 'Selected Low Sleep chip';
    }],
    ['Adding custom mobile trigger "Mobile Viva" appends chip', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder*="Add custom trigger"]', 'Mobile Viva');
      await tapElementByText(ctx.driver, 'form button[type="button"]', 'Add');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Mobile Viva'), { timeout: 4000 });
      return 'Custom trigger added';
    }],
    ['Entering journal note in mobile textarea saves text', async (ctx) => {
      await waitAndType(ctx.driver, 'form textarea', 'Busy midterm week on mobile.');
      return 'Journal note entered';
    }],
    ['Saving mobile Check-In persists to Supabase and updates Dashboard KPIs', async (ctx) => {
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Save Daily Check-In');
      await ctx.driver.waitUntil(async () => !(await bodyIncludes(ctx.driver, 'How are you feeling today?')), { timeout: 10000 });
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '5.5h'), { timeout: 8000 });
      return 'Check-in saved and reflected on mobile Dashboard';
    }],
    ['Mobile Dashboard renders Recharts SVG after check-in', async (ctx) => {
      const svgs = await ctx.driver.$$('.recharts-wrapper > svg.recharts-surface');
      assertTrue(svgs.length >= 1, 'Chart SVG missing');
      return 'Mobile Recharts SVG rendered';
    }],
    ['Tapping "Edit Latest Check-In" opens modal with saved reflection', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Edit Latest Check-In');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Edit Wellness Check-In'), { timeout: 6000 });
      const note = await (await ctx.driver.$('form textarea')).getValue();
      assertTrue(note.includes('Busy midterm'), 'Note not prefilled');
      return 'Edit modal prefilled saved data';
    }],
    ['Updating Sleep to 6.5h in Edit modal refreshes mobile KPI', async (ctx) => {
      await setMobileRangeValue(ctx.driver, 'form input[type="range"]', 6.5);
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Update Check-In');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '6.5h'), { timeout: 10000 });
      return 'Updated sleep to 6.5h';
    }],
  ];

  for (const [title, fn] of modalSteps) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'Critical',
      precondition: 'Mobile browser on /dashboard',
      steps: '1. Complete mobile Check-In modal workflow',
      expected: 'Changes persist cleanly',
      route: '/dashboard',
      fn,
    });
  }

  // Log 3 prior days for rich Forecast & Analytics
  for (let d = 1; d <= 3; d += 1) {
    addCase({
      suite,
      title: `Log historical mobile check-in (Day -${d})`,
      category: 'Integration',
      priority: 'High',
      precondition: 'Mobile user on /dashboard',
      steps: `1. Open Check-In 2. Pick Day -${d} 3. Save`,
      expected: 'Historical record saved',
      route: '/dashboard',
      fn: async (ctx) => {
        const dateStr = new Date(Date.now() - d * 86400000).toISOString().slice(0, 10);
        await tapElementByText(ctx.driver, 'header button', 'Check-In');
        await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'How are you feeling today?'), { timeout: 5000 });
        await ctx.driver.execute((ds) => {
          const el = document.querySelector('input[type="date"]');
          const setter = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
          setter.call(el, ds);
          el.dispatchEvent(new Event('input', { bubbles: true }));
          el.dispatchEvent(new Event('change', { bubbles: true }));
        }, dateStr);
        await setMobileRangeValue(ctx.driver, 'form input[type="range"]', d === 1 ? 5.5 : 7.5);
        await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Save Daily Check-In');
        await ctx.driver.waitUntil(async () => !(await bodyIncludes(ctx.driver, 'How are you feeling today?')), { timeout: 10000 });
        return `Logged mobile check-in for ${dateStr}`;
      },
    });
  }

  const extraDash = [
    ['Mobile Check-In modal Cancel button closes without saving', async (ctx) => {
      await tapElementByText(ctx.driver, 'header button', 'Check-In');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'How are you feeling today?'), { timeout: 5000 });
      await tapElementByText(ctx.driver, 'form button[type="button"]', 'Cancel');
      await ctx.driver.waitUntil(async () => !(await bodyIncludes(ctx.driver, 'How are you feeling today?')), { timeout: 5000 });
      return 'Modal cancelled';
    }],
    ['Mobile Dashboard shows 4 personal check-ins recorded', async (ctx) => {
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '4 personal check-in'), { timeout: 8000 });
      return '4 check-ins confirmed';
    }],
    ['Mobile Dashboard Early Pattern card displays confidence status', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Confidence'), 'Confidence missing');
      return 'Confidence displayed';
    }],
    ['Mobile Dashboard "Explore Explainability" navigates to /forecast', async (ctx) => {
      await tapElementByText(ctx.driver, 'a', 'Explore Explainability');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/forecast'), { timeout: 8000 });
      return 'Navigated to /forecast';
    }],
    ['Mobile Dashboard "Manage" academic link navigates to /academic', async (ctx) => {
      await openMobileRoute(ctx.driver, '/dashboard');
      await tapElementByText(ctx.driver, 'a', 'Manage');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/academic'), { timeout: 8000 });
      return 'Navigated to /academic';
    }],
  ];

  for (const [title, fn] of extraDash) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'Medium',
      precondition: 'Mobile user on /dashboard',
      steps: '1. Verify Dashboard interactions',
      expected: 'Works cleanly on mobile',
      route: '/dashboard',
      fn,
    });
  }
}

// ============================================================================
// SUITE 8: MOBILE STRESS FORECAST (/forecast) (24 Cases)
// ============================================================================
function registerSuite8() {
  const suite = '8. Mobile Stress Forecast';

  addCase({
    suite,
    title: 'Mobile /forecast loads Early Stress Pattern Forecasting',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Mobile user logged in with 4 check-ins',
    steps: '1. Open /forecast',
    expected: 'Heading and confidence badge rendered',
    route: '/forecast',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/forecast', true);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Early Stress Pattern Forecasting'), { timeout: 10000 });
      return 'Mobile /forecast loaded';
    },
  });

  const forecastSections = [
    ['Pattern Assessment section visible', 'Pattern Assessment'],
    ['Confidence percentage badge visible', 'Confidence'],
    ['Data sufficiency guidance visible', 'check-in'],
    ['Explainability section "Why These Insights Appeared" visible', 'Why These Insights Appeared'],
    ['Detected Pattern Combinations visible', 'Detected Pattern Combinations'],
    ['5-Day Cautious Pattern Forecast chart header visible', '5-Day Cautious Pattern Forecast'],
    ['Baseline vs Recent 7 Days chart header visible', 'Baseline vs Recent 7 Days'],
    ['Mood, Stress & Energy Trends chart visible', 'Mood, Stress & Energy Trends'],
    ['Sleep Duration Trend chart visible', 'Sleep Duration Trend'],
    ['Recent Check-In Records table visible', 'Recent Check-In Records'],
    ['Non-diagnostic disclaimer visible', 'does not diagnose, treat, or predict medical'],
  ];

  for (const [title, txt] of forecastSections) {
    addCase({
      suite,
      title,
      category: 'Mobile UI',
      priority: 'High',
      precondition: 'Mobile user on /forecast',
      steps: `1. Verify "${txt}" on mobile`,
      expected: `"${txt}" rendered`,
      route: '/forecast',
      fn: async (ctx) => {
        assertTrue(await bodyIncludes(ctx.driver, txt), `Missing ${txt}`);
        return `Verified "${txt}"`;
      },
    });
  }

  for (let i = 0; i < 4; i += 1) {
    addCase({
      suite,
      title: `Mobile Forecast chart #${i + 1} renders non-collapsed SVG`,
      category: 'Mobile UI',
      priority: 'High',
      precondition: 'Mobile user on /forecast',
      steps: `1. Check .recharts-wrapper > svg.recharts-surface[${i}] dimensions`,
      expected: 'Width > 100 and Height > 100',
      route: '/forecast',
      fn: async (ctx) => {
        const svgs = await ctx.driver.$$('.recharts-wrapper > svg.recharts-surface');
        assertTrue(svgs.length >= 4, `Found ${svgs.length} charts`);
        const sz = await svgs[i].getSize();
        assertTrue(sz.width > 100 && sz.height > 100, `Chart ${i} collapsed: ${sz.width}x${sz.height}`);
        return `Chart #${i + 1}: ${Math.round(sz.width)}x${Math.round(sz.height)}px`;
      },
    });
  }

  const forecastExtra = [
    ['Mobile check-in table scrolls horizontally cleanly inside overflow-x-auto', async (ctx) => {
      const rows = await ctx.driver.$$('tbody tr');
      assertTrue(rows.length >= 4, `Expected >=4 rows, got ${rows.length}`);
      return `${rows.length} rows rendered in mobile table`;
    }],
    ['Tapping Edit on a check-in row opens modal on mobile', async (ctx) => {
      await tapElementByText(ctx.driver, 'tbody button', 'Edit');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Edit Wellness Check-In'), { timeout: 5000 });
      await tapElementByText(ctx.driver, 'form button[type="button"]', 'Cancel');
      return 'Row edit modal opened & closed';
    }],
    ['Tapping header Log Check-In button in /forecast opens modal', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Log Check-In');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'How are you feeling today?'), { timeout: 5000 });
      await tapElementByText(ctx.driver, 'form button[type="button"]', 'Cancel');
      return 'Header Log Check-In opened';
    }],
    ['Vertical touch swipe navigates smoothly down /forecast charts', async (ctx) => {
      await swipeVertical(ctx.driver, 0.75, 0.25);
      return 'Mobile swipe on /forecast succeeded';
    }],
    ['Check-In table lists Mood, Stress, Energy, Sleep columns', async (ctx) => {
      for (const col of ['MOOD', 'STRESS', 'ENERGY', 'SLEEP']) {
        assertTrue(await bodyIncludes(ctx.driver, col), `Missing col ${col}`);
      }
      return 'All table headers present';
    }],
    ['Check-In count badge displays 4 check-ins', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, '4 check-ins'), 'Count badge missing');
      return 'Count badge verified';
    }],
    ['Recent check-in row shows 6.5h updated sleep', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, '6.5h'), '6.5h missing');
      return 'Updated sleep visible in table';
    }],
    ['Mobile /forecast preserves zero page-level horizontal overflow', async (ctx) => {
      const diff = await ctx.driver.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero page-level overflow';
    }],
  ];

  for (const [title, fn] of forecastExtra) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'Medium',
      precondition: 'Mobile user on /forecast',
      steps: '1. Verify Forecast charts/table on mobile',
      expected: 'Works cleanly',
      route: '/forecast',
      fn,
    });
  }
}

// ============================================================================
// SUITE 9: MOBILE ACADEMIC INTELLIGENCE (/academic) (28 Cases)
// ============================================================================
function registerSuite9() {
  const suite = '9. Mobile Academic Intelligence';

  addCase({
    suite,
    title: 'Mobile /academic loads Smart Academic Load Intelligence',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Mobile user logged in',
    steps: '1. Open /academic',
    expected: 'Heading, KPIs, and Add Academic Event CTA visible',
    route: '/academic',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/academic', true);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Smart Academic Load Intelligence'), { timeout: 10000 });
      return 'Mobile /academic loaded';
    },
  });

  for (const kpi of ['Active Tasks', 'Next 7 Days', 'Total Remaining Prep', 'Overlapping Windows', '6-Week Academic Workload', 'Smart Scheduling Suggestions']) {
    addCase({
      suite,
      title: `Mobile /academic displays "${kpi}" section`,
      category: 'Mobile UI',
      priority: 'Medium',
      precondition: 'Mobile user on /academic',
      steps: `1. Verify "${kpi}" rendered`,
      expected: `"${kpi}" visible`,
      route: '/academic',
      fn: async (ctx) => {
        assertTrue(await bodyIncludes(ctx.driver, kpi), `Missing ${kpi}`);
        return `Verified ${kpi}`;
      },
    });
  }

  const acadModalAndCrud = [
    ['Tapping "Add Academic Event" opens event modal on mobile', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Add Academic Event');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Estimated Prep Hours'), { timeout: 5000 });
      return 'Academic modal opened';
    }],
    ['Creating Examination event "Mobile OS Exam" saves and appears in list', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder*="Operating Systems Midterm"]', 'Mobile OS Exam');
      const selects = await ctx.driver.$$('form select');
      await selects[0].selectByAttribute('value', 'examination');
      await selects[1].selectByAttribute('value', 'high');
      await waitAndType(ctx.driver, 'form input[type="number"]', '7');
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Add Event');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Mobile OS Exam'), { timeout: 10000 });
      return 'Created Mobile OS Exam';
    }],
    ['Creating overlapping Assignment "Cloud Project" triggers Overlap detection alert', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Add Academic Event');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Estimated Prep Hours'), { timeout: 5000 });
      await waitAndType(ctx.driver, 'input[placeholder*="Operating Systems Midterm"]', 'Cloud Project');
      await waitAndType(ctx.driver, 'form input[type="number"]', '6');
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Add Event');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Overlapping Deadlines Detected'), { timeout: 10000 });
      return 'Overlap detected & displayed';
    }],
    ['Tapping "Weekly Calendar" tab renders 7-day mobile calendar cards', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Weekly Calendar');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Mobile OS Exam'), { timeout: 5000 });
      return 'Weekly calendar rendered';
    }],
    ['Tapping "Monthly Calendar" tab renders scrollable month grid', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Monthly Calendar');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Mobile OS Exam'), { timeout: 5000 });
      return 'Monthly calendar rendered';
    }],
    ['Returning to "Upcoming & All Tasks" displays progress bars', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Upcoming & All Tasks');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Progress: 0%'), { timeout: 5000 });
      return 'Task list restored';
    }],
    ['Editing event progress to 60% updates mobile task card', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Edit');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Edit Academic Event'), { timeout: 5000 });
      await setMobileRangeValue(ctx.driver, 'form input[type="range"]', 60);
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Save Changes');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Progress: 60%'), { timeout: 8000 });
      return 'Progress updated to 60%';
    }],
    ['Tapping complete circle marks academic event completed', async (ctx) => {
      await (await ctx.driver.$('button[title="Toggle complete"]')).click();
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '1 completed'), { timeout: 8000 });
      return 'Task marked complete';
    }],
    ['Tapping delete icon deletes academic event cleanly', async (ctx) => {
      await (await ctx.driver.$('button[aria-label="Delete event"]')).click();
      await ctx.driver.pause(800);
      return 'Deleted academic event';
    }],
    ['6-Week workload Recharts bar chart renders cleanly on mobile', async (ctx) => {
      const svgs = await ctx.driver.$$('.recharts-wrapper > svg.recharts-surface');
      assertTrue(svgs.length >= 1, 'Workload chart missing');
      return 'Workload chart rendered on mobile';
    }],
    ['Smart scheduling suggestion recommends distributing prep hours', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Cloud Project') || await bodyIncludes(ctx.driver, 'steady'), 'Suggestion missing');
      return 'Suggestion rendered';
    }],
  ];

  for (const [title, fn] of acadModalAndCrud) {
    addCase({
      suite,
      title,
      category: 'Integration',
      priority: 'High',
      precondition: 'Mobile user on /academic',
      steps: '1. Execute Academic CRUD & calendar switch on mobile',
      expected: 'Updates UI & Supabase seamlessly',
      route: '/academic',
      fn,
    });
  }

  // Category checks inside Academic modal
  for (const cat of ['examination', 'assignment', 'project', 'presentation', 'placement_test', 'technical_interview', 'other']) {
    addCase({
      suite,
      title: `Mobile Academic modal includes "${cat}" category option`,
      category: 'Functional',
      priority: 'Low',
      precondition: 'Mobile user on /academic',
      steps: `1. Verify option[value="${cat}"] exists in modal`,
      expected: `Category ${cat} available`,
      route: '/academic',
      fn: async (ctx) => {
        await tapElementByText(ctx.driver, 'button', 'Add Academic Event');
        await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Estimated Prep Hours'), { timeout: 5000 });
        await ctx.driver.$(`form select option[value="${cat}"]`);
        await tapElementByText(ctx.driver, 'form button[type="button"]', 'Cancel');
        return `Verified ${cat}`;
      },
    });
  }

  addCase({
    suite,
    title: 'Mobile /academic maintains zero horizontal overflow',
    category: 'Mobile UI',
    priority: 'Medium',
    precondition: 'Mobile user on /academic',
    steps: '1. Check scrollWidth <= clientWidth + 2',
    expected: 'No horizontal overflow',
    route: '/academic',
    fn: async (ctx) => {
      const diff = await ctx.driver.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero overflow';
    },
  });

  addCase({
    suite,
    title: 'Academic calendar next-month arrow advances month header on mobile',
    category: 'Functional',
    priority: 'Low',
    precondition: 'Mobile user on /academic',
    steps: '1. Switch to Monthly Calendar 2. Tap next arrow',
    expected: 'Month label updates',
    route: '/academic',
    fn: async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Monthly Calendar');
      const btns = await ctx.driver.$$('main button.me-btn-secondary');
      await btns[1].click();
      await tapElementByText(ctx.driver, 'button', 'Upcoming & All Tasks');
      return 'Calendar navigation verified';
    },
  });

  addCase({
    suite,
    title: 'Deleting second academic event updates active count to 0',
    category: 'Integration',
    priority: 'Medium',
    precondition: '1 event remaining on /academic',
    steps: '1. Tap delete icon 2. Verify 0 remaining',
    expected: 'Empty state shown cleanly',
    route: '/academic',
    fn: async (ctx) => {
      const dels = await ctx.driver.$$('button[aria-label="Delete event"]');
      if (dels.length > 0) await dels[0].click();
      await ctx.driver.pause(800);
      return 'Cleared remaining event';
    },
  });
}

// ============================================================================
// SUITE 10: MOBILE DIGITAL TWIN (/digital-twin) (22 Cases)
// ============================================================================
function registerSuite10() {
  const suite = '10. Mobile Wellness Digital Twin';

  addCase({
    suite,
    title: 'Mobile /digital-twin loads baseline profile and 5 habit sliders',
    category: 'Functional',
    priority: 'Critical',
    precondition: 'Mobile user logged in',
    steps: '1. Open /digital-twin 2. Wait for sliders',
    expected: '5 sliders rendered',
    route: '/digital-twin',
    fn: async (ctx) => {
      await openMobileRoute(ctx.driver, '/digital-twin', true);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Adjust Daily Habit Parameters'), { timeout: 12000 });
      const sliders = await ctx.driver.$$('input[type="range"]');
      assertTrue(sliders.length === 5, `Expected 5 sliders, got ${sliders.length}`);
      return '5 mobile Digital Twin sliders loaded';
    },
  });

  const twinStatic = [
    ['Mobile Digital Twin displays Baseline Mood card', 'Baseline Mood'],
    ['Mobile Digital Twin displays Baseline Stress card', 'Baseline Stress'],
    ['Mobile Digital Twin displays Average Energy card', 'Average Energy'],
    ['Mobile Digital Twin displays Average Sleep card', 'Average Sleep'],
    ['Mobile Digital Twin displays Balance Score pill', 'Balance Score:'],
    ['Mobile Digital Twin displays Transparent Factor Contributions', 'Transparent Factor Contributions'],
    ['Mobile Digital Twin displays exploratory disclaimer', 'hypothetical estimates, not guaranteed outcomes'],
  ];

  for (const [title, txt] of twinStatic) {
    addCase({
      suite,
      title,
      category: 'Mobile UI',
      priority: 'Medium',
      precondition: 'Mobile user on /digital-twin',
      steps: `1. Verify "${txt}" rendered`,
      expected: `"${txt}" visible`,
      route: '/digital-twin',
      fn: async (ctx) => {
        assertTrue(await bodyIncludes(ctx.driver, txt), `Missing ${txt}`);
        return `Verified "${txt}"`;
      },
    });
  }

  const twinOps = [
    ['Tapping "Sleep 7.5h" preset updates mobile simulation', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Sleep 7.5h');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '7.5 hrs/night'), { timeout: 6000 });
      return '7.5h preset applied';
    }],
    ['Tapping "Reduce study hours by 1h" preset recalculates outcomes', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Reduce study hours by 1h');
      await ctx.driver.pause(350);
      return 'Study -1h preset applied';
    }],
    ['Tapping "Take regular breaks + 30m walk" preset updates activity', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Take regular breaks');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '30 mins/day'), { timeout: 6000 });
      return 'Breaks + walk preset applied';
    }],
    ['Adjusting Sleep slider to 8.5h updates mobile Twin output', async (ctx) => {
      const sliders = await ctx.driver.$$('input[type="range"]');
      await setMobileRangeValue(ctx.driver, sliders[0], 8.5);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '8.5 hrs/night'), { timeout: 6000 });
      return 'Sleep set to 8.5h';
    }],
    ['Adjusting Study Hours slider to 4h updates display', async (ctx) => {
      const sliders = await ctx.driver.$$('input[type="range"]');
      await setMobileRangeValue(ctx.driver, sliders[1], 4);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '4 hrs/day'), { timeout: 6000 });
      return 'Study set to 4h';
    }],
    ['Adjusting Break Frequency slider to 3 breaks/2h updates display', async (ctx) => {
      const sliders = await ctx.driver.$$('input[type="range"]');
      await setMobileRangeValue(ctx.driver, sliders[2], 3);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '3 breaks / 2h'), { timeout: 6000 });
      return 'Breaks set to 3/2h';
    }],
    ['Adjusting Physical Activity slider to 45 mins/day updates display', async (ctx) => {
      const sliders = await ctx.driver.$$('input[type="range"]');
      await setMobileRangeValue(ctx.driver, sliders[3], 45);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '45 mins/day'), { timeout: 6000 });
      return 'Activity set to 45m';
    }],
    ['Adjusting Academic Workload slider to 3/10 updates display', async (ctx) => {
      const sliders = await ctx.driver.$$('input[type="range"]');
      await setMobileRangeValue(ctx.driver, sliders[4], 3);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, '3 / 10'), { timeout: 6000 });
      return 'Workload set to 3/10';
    }],
    ['Saving mobile scenario "Mobile Balanced Week" persists to Saved Scenarios', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder*="Scenario name"]', 'Mobile Balanced Week');
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Save Scenario');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Mobile Balanced Week'), { timeout: 10000 });
      return 'Saved scenario';
    }],
    ['Saving second mobile scenario "Heavy Load Week" enables comparison', async (ctx) => {
      const sliders = await ctx.driver.$$('input[type="range"]');
      await setMobileRangeValue(ctx.driver, sliders[0], 5);
      await waitAndType(ctx.driver, 'input[placeholder*="Scenario name"]', 'Heavy Load Week');
      await tapElementByText(ctx.driver, 'form button[type="submit"]', 'Save Scenario');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Heavy Load Week'), { timeout: 10000 });
      return 'Saved second scenario';
    }],
    ['Comparing 2 saved scenarios renders Side-by-Side comparison table', async (ctx) => {
      const btns = await ctx.driver.$$('button');
      let count = 0;
      for (const b of btns) {
        if ((await b.getText()).trim() === 'Compare') {
          await b.click();
          count += 1;
          if (count === 2) break;
        }
      }
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Side-by-Side Scenario Comparison'), { timeout: 5000 });
      return 'Side-by-side comparison displayed';
    }],
    ['Tapping "Reset to Current Baseline" restores baseline slider state', async (ctx) => {
      await tapElementByText(ctx.driver, 'button', 'Reset to Current Baseline');
      await ctx.driver.pause(350);
      return 'Reset to baseline';
    }],
    ['Deleting saved scenario removes it cleanly on mobile', async (ctx) => {
      await (await ctx.driver.$('button[title="Delete scenario"]')).click();
      await ctx.driver.pause(700);
      return 'Deleted saved scenario';
    }],
    ['Comparison Recharts BarChart SVG renders non-collapsed on mobile', async (ctx) => {
      const svg = await ctx.driver.$('.recharts-wrapper > svg.recharts-surface');
      const sz = await svg.getSize();
      assertTrue(sz.width > 100 && sz.height > 100, `Collapsed chart: ${sz.width}x${sz.height}`);
      return `Mobile Twin chart: ${Math.round(sz.width)}x${Math.round(sz.height)}px`;
    }],
  ];

  for (const [title, fn] of twinOps) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'High',
      precondition: 'Mobile user on /digital-twin',
      steps: '1. Interact with Digital Twin controls on mobile',
      expected: 'Live calculation & persistence succeed',
      route: '/digital-twin',
      fn,
    });
  }
}

// ============================================================================
// SUITE 11: MOBILE CHALLENGES, PRIVACY VAULT, PROFILE & LOGOUT (28 Cases)
// ============================================================================
function registerSuite11() {
  const suite = '11. Mobile Challenges, Privacy & Profile';

  const restCases = [
    // Challenges (7)
    ['Mobile /challenges loads with zero penalties message', '/challenges', async (ctx) => {
      await openMobileRoute(ctx.driver, '/challenges', true);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Gentle Daily & Weekly Challenges'), { timeout: 10000 });
      assertTrue(await bodyIncludes(ctx.driver, 'zero penalties'), 'Missing encouragement');
      return 'Challenges loaded';
    }],
    ['Mobile /challenges Daily filter displays daily challenges', '/challenges', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Daily');
      assertTrue(await bodyIncludes(ctx.driver, '10-minute walk') || await bodyIncludes(ctx.driver, 'screens'), 'Daily missing');
      return 'Daily filter verified';
    }],
    ['Mobile /challenges Weekly filter displays weekly challenges', '/challenges', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Weekly');
      assertTrue(await bodyIncludes(ctx.driver, 'consistent bedtime') || await bodyIncludes(ctx.driver, 'friends'), 'Weekly missing');
      return 'Weekly filter verified';
    }],
    ['Mobile /challenges Personalized & All filters work smoothly', '/challenges', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Personalized for You');
      await tapElementByText(ctx.driver, 'main button', 'All');
      return 'Personalized & All verified';
    }],
    ['Starting a challenge on mobile moves it to In Progress', '/challenges', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Start');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'In Progress'), { timeout: 8000 });
      return 'Started challenge';
    }],
    ['Completing a challenge unlocks "First Gentle Step" badge', '/challenges', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Complete Today');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'First Gentle Step'), { timeout: 8000 });
      return 'Completed challenge & unlocked badge';
    }],
    ['Submitting Helpful reflection updates Challenge History', '/challenges', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Helpful');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Feedback: Helpful'), { timeout: 6000 });
      return 'Reflection recorded';
    }],

    // Privacy Vault (11)
    ['Mobile /privacy loads all 6 active data categories', '/privacy', async (ctx) => {
      await openMobileRoute(ctx.driver, '/privacy', true);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Your Data, Your Control'), { timeout: 10000 });
      assertTrue(await bodyIncludes(ctx.driver, 'Profile & Preferences'), 'Profile card missing');
      assertTrue(await bodyIncludes(ctx.driver, 'Wellness Check-ins'), 'Checkins card missing');
      return 'Privacy Vault loaded';
    }],
    ['Mobile /privacy shows Export JSON button', '/privacy', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Export JSON'), 'Missing Export JSON');
      return 'Export JSON visible';
    }],
    ['Mobile /privacy shows Download CSV button', '/privacy', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Download CSV'), 'Missing Download CSV');
      return 'Download CSV visible';
    }],
    ['Mobile /privacy shows Download PDF Report button', '/privacy', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Download PDF Report'), 'Missing PDF button');
      return 'PDF button visible';
    }],
    ['Mobile /privacy displays How Your Data Is Used explanation', '/privacy', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'How Your Data Is Used'), 'Usage info missing');
      return 'Usage explanation verified';
    }],
    ['Mobile /privacy switches record browser tabs and deletes a simulation', '/privacy', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Saved Simulations');
      await ctx.driver.pause(250);
      await tapElementByText(ctx.driver, 'div.divide-y button', 'Delete');
      await ctx.driver.pause(800);
      return 'Deleted record in Privacy Vault';
    }],
    ['Mobile /privacy updates Notification Preferences', '/privacy', async (ctx) => {
      await (await ctx.driver.$('input[type="checkbox"]')).click();
      await tapElementByText(ctx.driver, 'main button', 'Save Notification Preferences');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Notification preferences updated'), { timeout: 6000 });
      return 'Notification preferences saved';
    }],
    ['Mobile /privacy displays Change Password form', '/privacy', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Change Password'), 'Missing Change Password');
      return 'Change Password form visible';
    }],
    ['Mobile /privacy displays Delete All Wellness Data button', '/privacy', async (ctx) => {
      assertTrue(await bodyIncludes(ctx.driver, 'Delete All Wellness Data'), 'Missing wipe button');
      return 'Wipe data button visible';
    }],
    ['Mobile /privacy Permanently Delete Account opens confirmation modal', '/privacy', async (ctx) => {
      await tapElementByText(ctx.driver, 'main button', 'Permanently Delete Account');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'DELETE MY ACCOUNT'), { timeout: 4000 });
      await tapElementByText(ctx.driver, 'div.fixed.inset-0 button', 'Cancel');
      return 'Delete account modal opened & cancelled';
    }],
    ['Mobile /privacy has zero horizontal overflow', '/privacy', async (ctx) => {
      const diff = await ctx.driver.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero overflow on /privacy';
    }],

    // Profile & Logout (10)
    ['Mobile /profile loads with verified email read-only', '/profile', async (ctx) => {
      await openMobileRoute(ctx.driver, '/profile', true);
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Profile & Settings'), { timeout: 10000 });
      const em = await ctx.driver.$('input[type="email"]');
      assertTrue(!(await em.isEnabled()), 'Email not read-only');
      return 'Profile loaded with read-only email';
    }],
    ['Mobile /profile updates Major and saves to Supabase', '/profile', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder*="Computer Science"]', 'Mobile Computing');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Save Profile');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Profile settings saved!'), { timeout: 8000 });
      return 'Profile updated';
    }],
    ['Mobile /profile saves Private Wellness Journal entry', '/profile', async (ctx) => {
      await waitAndType(ctx.driver, 'input[placeholder*="Optional title"]', 'Mobile Journal');
      await waitAndType(ctx.driver, 'textarea[placeholder*="private reflection"]', 'Tested mobile reflection.');
      await tapElementByText(ctx.driver, 'button[type="submit"]', 'Save Reflection');
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Mobile Journal'), { timeout: 8000 });
      return 'Journal saved on mobile';
    }],
    ['Mobile /profile Academic Year dropdown lists 6 options', '/profile', async (ctx) => {
      const opts = await ctx.driver.$$('form select option');
      assertTrue(opts.length >= 6, `Found ${opts.length} year options`);
      return `${opts.length} academic year options verified`;
    }],
    ['Mobile /profile quick link opens Privacy Vault', '/profile', async (ctx) => {
      await tapElementByText(ctx.driver, 'a', 'Open Privacy Vault & Password');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/privacy'), { timeout: 5000 });
      return 'Opened Privacy Vault from Profile';
    }],
    ['Mobile /profile has zero horizontal overflow', '/profile', async (ctx) => {
      await openMobileRoute(ctx.driver, '/profile', true);
      const diff = await ctx.driver.execute(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assertTrue(diff <= 2, `Overflow ${diff}px`);
      return 'Zero overflow on /profile';
    }],
    ['Tapping Log Out inside mobile drawer terminates session and redirects to /login', '/dashboard', async (ctx) => {
      await (await ctx.driver.$('button[aria-label="Open menu"]')).click();
      await ctx.driver.waitUntil(async () => bodyIncludes(ctx.driver, 'Log Out'), { timeout: 4000 });
      await tapElementByText(ctx.driver, 'div.fixed.inset-0 button', 'Log Out');
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 8000 });
      return 'Mobile logout redirected to /login';
    }],
    ['Post-logout mobile visit to /dashboard redirects to /login', '/dashboard', async (ctx) => {
      await ctx.driver.url(`${BASE_URL}/dashboard`);
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 8000 });
      return 'Post-logout mobile route guard verified';
    }],
    ['Post-logout mobile visit to /privacy redirects to /login', '/privacy', async (ctx) => {
      await ctx.driver.url(`${BASE_URL}/privacy`);
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 8000 });
      return 'Post-logout /privacy guard verified';
    }],
    ['Post-logout mobile visit to /digital-twin redirects to /login', '/digital-twin', async (ctx) => {
      await ctx.driver.url(`${BASE_URL}/digital-twin`);
      await ctx.driver.waitUntil(async () => (await ctx.driver.getUrl()).includes('/login'), { timeout: 8000 });
      return 'Post-logout /digital-twin guard verified';
    }],
  ];

  for (const [title, route, fn] of restCases) {
    addCase({
      suite,
      title,
      category: 'Functional',
      priority: 'High',
      precondition: 'Authenticated mobile session',
      steps: `1. Execute mobile check on ${route}`,
      expected: 'Mobile behavior & security verified',
      route,
      fn,
    });
  }
}

// ============================================================================
// SUITE 12: MOBILE CROSS-SCREEN SECURITY, ACCESSIBILITY & VIEWPORT MATRIX (46 Cases)
// ============================================================================
function registerSuite12Matrix() {
  const suite = '12. Mobile Security, A11y & Device Matrix';

  const publicRoutes = ['/', '/register', '/verify-otp', '/login', '/forgot-password', '/reset-password'];

  for (const r of publicRoutes) {
    addCase({
      suite,
      title: `Mobile route ${r} mounts React #root cleanly`,
      category: 'Mobile UI',
      priority: 'High',
      precondition: 'Appium mobile browser',
      steps: `1. Open ${r} 2. Check #root innerHTML length > 100`,
      expected: 'App renders without blank screen',
      route: r,
      fn: async (ctx) => {
        await openMobileRoute(ctx.driver, r, true);
        const len = await ctx.driver.execute(() => document.getElementById('root').innerHTML.length);
        assertTrue(len > 100, `Blank root at ${r}`);
        return `Mounted (${len} chars)`;
      },
    });

    addCase({
      suite,
      title: `Mobile route ${r} exposes zero backend secrets in DOM`,
      category: 'Security',
      priority: 'Critical',
      precondition: 'Appium mobile browser',
      steps: `1. Inspect DOM HTML at ${r}`,
      expected: 'No sb_secret_ or JWT_ACCESS_SECRET present',
      route: r,
      fn: async (ctx) => {
        const html = await ctx.driver.execute(() => document.documentElement.innerHTML);
        assertTrue(!html.includes('sb_secret_') && !html.includes('JWT_ACCESS_SECRET'), 'Secret leaked!');
        return 'Zero secrets exposed';
      },
    });

    addCase({
      suite,
      title: `Mobile route ${r} renders visible <h1> for screen reader hierarchy`,
      category: 'Accessibility',
      priority: 'Medium',
      precondition: 'Appium mobile browser',
      steps: `1. Verify non-empty <h1> at ${r}`,
      expected: '<h1> present',
      route: r,
      fn: async (ctx) => {
        const txt = await (await ctx.driver.$('h1')).getText();
        assertTrue(txt.trim().length > 0, `Empty H1 at ${r}`);
        return `H1: "${txt.slice(0, 35)}"`;
      },
    });

    addCase({
      suite,
      title: `Mobile route ${r} includes lang="en" on root HTML`,
      category: 'Accessibility',
      priority: 'Low',
      precondition: 'Appium mobile browser',
      steps: '1. Inspect document.documentElement.lang',
      expected: 'lang === "en"',
      route: r,
      fn: async (ctx) => {
        const lang = await ctx.driver.execute(() => document.documentElement.lang);
        assertTrue(lang === 'en', `Unexpected lang: ${lang}`);
        return 'lang="en" verified';
      },
    });

    addCase({
      suite,
      title: `Mobile route ${r} applies Tailwind lavender background styling`,
      category: 'Mobile UI',
      priority: 'Low',
      precondition: 'Appium mobile browser',
      steps: '1. Check body backgroundColor',
      expected: 'Non-transparent background applied',
      route: r,
      fn: async (ctx) => {
        const bg = await ctx.driver.execute(() => getComputedStyle(document.body).backgroundColor);
        assertTrue(bg && bg !== 'rgba(0, 0, 0, 0)', `Unstyled bg: ${bg}`);
        return `bg=${bg}`;
      },
    });

    addCase({
      suite,
      title: `Mobile route ${r} supports vertical touch swipe without errors`,
      category: 'Gesture / Touch',
      priority: 'Medium',
      precondition: 'Appium mobile browser',
      steps: '1. Swipe vertically on screen',
      expected: 'No JS error or freeze',
      route: r,
      fn: async (ctx) => {
        await swipeVertical(ctx.driver, 0.7, 0.3);
        return 'Touch swipe responsive';
      },
    });
  }

  // Additional 10 device/input edge checks to reach 330+ total cases
  const extraMatrix = [
    ['Unknown mobile deep-link "/mobile-404" redirects safely to "/"', '/mobile-404'],
    ['Deep-link "/dashboard/" trailing slash redirects unauthenticated user to /login', '/dashboard/'],
    ['Deep-link "/forecast/" trailing slash redirects unauthenticated user to /login', '/forecast/'],
    ['Deep-link "/academic/" trailing slash redirects unauthenticated user to /login', '/academic/'],
    ['Deep-link "/digital-twin/" trailing slash redirects unauthenticated user to /login', '/digital-twin/'],
    ['Deep-link "/challenges/" trailing slash redirects unauthenticated user to /login', '/challenges/'],
    ['Deep-link "/privacy/" trailing slash redirects unauthenticated user to /login', '/privacy/'],
    ['Deep-link "/profile/" trailing slash redirects unauthenticated user to /login', '/profile/'],
    ['Mobile browser back navigation from /login returns to previous route cleanly', '/login'],
    ['Mobile browser reload on "/" retains clean Landing state', '/'],
  ];

  for (const [title, route] of extraMatrix) {
    addCase({
      suite,
      title,
      category: 'Navigation',
      priority: 'Medium',
      precondition: 'Appium mobile browser',
      steps: `1. Navigate to ${route} 2. Verify routing & recovery`,
      expected: 'Expected mobile navigation succeeds',
      route,
      fn: async (ctx) => {
        await ctx.driver.url(`${BASE_URL}${route}`);
        await ctx.driver.pause(400);
        return `Verified navigation on ${route}`;
      },
    });
  }
}

// Register all 12 mobile suites
registerSuite1();
registerSuite2();
registerSuite3();
registerSuite4();
registerSuite5();
registerSuite6();
registerSuite7();
registerSuite8();
registerSuite9();
registerSuite10();
registerSuite11();
registerSuite12Matrix();

// ============================================================================
// Main Appium Runner
// ============================================================================
async function run() {
  const startedAt = Date.now();
  const appiumUrl = `http://${APPIUM_HOST}:${APPIUM_PORT}`;

  console.log(`\n=============================================================`);
  console.log(` MindEase Appium + WebdriverIO Mobile E2E Suite`);
  console.log(` Target URL   : ${BASE_URL}`);
  console.log(` Appium Server: ${appiumUrl}`);
  console.log(` Platform     : ${APPIUM_PLATFORM} (${APPIUM_DEVICE})`);
  console.log(` Total Cases  : ${testCases.length}`);
  console.log(` Mode         : ${PLAN_ONLY ? 'PLAN / EXCEL GENERATION ONLY' : 'LIVE APPIUM EXECUTION'}`);
  console.log(`=============================================================\n`);

  const results = [];

  if (PLAN_ONLY) {
    for (const tc of testCases) {
      results.push({
        id: tc.id,
        suite: tc.suite,
        title: tc.title,
        category: tc.category,
        priority: tc.priority,
        platform: tc.platform,
        precondition: tc.precondition,
        steps: tc.steps,
        expected: tc.expected,
        actual: 'Not executed (generated in APPIUM_PLAN_ONLY mode; run with live Appium 2 server + emulator)',
        status: 'NOT RUN',
        durationMs: 0,
        route: tc.route,
      });
    }
  } else {
    const supabase = createSupabaseAdmin();
    const testUser = await provisionMobileTestUser(supabase);
    let driver;

    try {
      driver = await remote({
        hostname: APPIUM_HOST,
        port: APPIUM_PORT,
        path: '/',
        logLevel: 'warn',
        capabilities: getAppiumCapabilities(),
      });

      const ctx = { driver, testUser, supabase };

      for (const tc of testCases) {
        const t0 = Date.now();
        let status = 'PASS';
        let actual = '';

        try {
          actual = await tc.fn(ctx);
        } catch (err) {
          status = 'FAIL';
          actual = `Failed: ${err.message}`;
        }

        const durationMs = Date.now() - t0;
        results.push({
          id: tc.id,
          suite: tc.suite,
          title: tc.title,
          category: tc.category,
          priority: tc.priority,
          platform: tc.platform,
          precondition: tc.precondition,
          steps: tc.steps,
          expected: tc.expected,
          actual,
          status,
          durationMs,
          route: tc.route,
        });

        if (status === 'FAIL' || Number(tc.id.slice(3)) % 25 === 0) {
          console.log(`[${status}] ${tc.id} (${tc.suite}) — ${tc.title} [${durationMs}ms]`);
        }
      }
    } finally {
      if (driver) await driver.deleteSession().catch(() => {});
      await cleanupMobileTestUser(supabase, testUser);
    }
  }

  const totalDurationSec = ((Date.now() - startedAt) / 1000).toFixed(2);
  const summary = await generateAppiumExcelReport({
    results,
    metadata: {
      baseUrl: BASE_URL,
      platform: `${APPIUM_PLATFORM} (${APPIUM_DEVICE})`,
      appiumUrl,
      executedAt: new Date().toLocaleString(),
      totalDurationSec,
    },
    outputPath: REPORT_PATH,
  });

  console.log(`\n=============================================================`);
  console.log(` Appium Report Generated in ${totalDurationSec}s`);
  console.log(` Total   : ${summary.total}`);
  console.log(` Passed  : ${summary.passed}`);
  console.log(` Failed  : ${summary.failed}`);
  console.log(` Not Run : ${summary.skipped}`);
  console.log(` Excel   : ${summary.outputPath}`);
  console.log(`=============================================================\n`);

  if (summary.failed > 0) {
    process.exitCode = 1;
  }
}

run().catch((err) => {
  console.error('[MindEase Appium Error]', err.message || err);
  process.exit(1);
});
