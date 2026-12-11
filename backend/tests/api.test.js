const test = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const crypto = require('node:crypto');

// Set test env before importing app
process.env.NODE_ENV = 'test';
process.env.JWT_ACCESS_SECRET = 'test-access-secret-mindease-1234567890';
process.env.JWT_REFRESH_SECRET = 'test-refresh-secret-mindease-1234567890';
process.env.SUPABASE_URL = 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_ROLE_KEY = 'test-service-role-key';
process.env.RESEND_API_KEY = 're_test_key';

const { setSupabaseClientForTesting } = require('../src/config/supabase');
const { setResendClientForTesting } = require('../src/config/resend');
const app = require('../src/app');

function createInMemorySupabase() {
  const db = {
    profiles: [],
    wellness_checkins: [],
    journal_entries: [],
    academic_events: [],
    recommendations: [],
    wellness_challenges: [
      {
        id: '11111111-1111-4111-8111-111111111111',
        slug: 'mindful-10-min-walk',
        title: 'Take a 10-minute walk outdoors',
        category: 'physical_activity',
        frequency: 'daily',
        description: 'Step outside for 10 minutes.',
        target_count: 1,
        estimated_minutes: 10,
        badge_name: 'Fresh Air Explorer',
        badge_icon: 'footprints',
        gentle_tip: 'Enjoy the pause.',
        is_active: true,
      },
    ],
    user_challenges: [],
    wellness_scenarios: [],
    email_verification_codes: [],
    refresh_tokens: [],
  };

  class QueryBuilder {
    constructor(table) {
      this.table = table;
      this.action = 'select';
      this.payload = null;
      this.filters = [];
      this.orderBy = null;
      this.limitVal = null;
      this.singleMode = null;
      this.upsertOpts = null;
      this.wantCount = false;
    }

    select(_cols = '*', opts = {}) {
      if (this.action === 'select') this.action = 'select';
      if (opts?.count) this.wantCount = true;
      return this;
    }

    insert(rows) {
      this.action = 'insert';
      this.payload = Array.isArray(rows) ? rows : [rows];
      return this;
    }

    upsert(rows, opts = {}) {
      this.action = 'upsert';
      this.payload = Array.isArray(rows) ? rows : [rows];
      this.upsertOpts = opts;
      return this;
    }

    update(patch) {
      this.action = 'update';
      this.payload = patch;
      return this;
    }

    delete(opts = {}) {
      this.action = 'delete';
      if (opts?.count) this.wantCount = true;
      return this;
    }

    eq(col, val) {
      this.filters.push((row) => row[col] === val);
      return this;
    }

    in(col, vals) {
      this.filters.push((row) => vals.includes(row[col]));
      return this;
    }

    is(col, val) {
      this.filters.push((row) => (val === null ? row[col] == null : row[col] === val));
      return this;
    }

    gte(col, val) {
      this.filters.push((row) => row[col] >= val);
      return this;
    }

    lte(col, val) {
      this.filters.push((row) => row[col] <= val);
      return this;
    }

    order(col, { ascending = true } = {}) {
      this.orderBy = { col, ascending };
      return this;
    }

    limit(n) {
      this.limitVal = n;
      return this;
    }

    single() {
      this.singleMode = 'single';
      return this.execute();
    }

    maybeSingle() {
      this.singleMode = 'maybeSingle';
      return this.execute();
    }

    then(resolve, reject) {
      return this.execute().then(resolve, reject);
    }

    async execute() {
      const rows = db[this.table];
      const now = new Date().toISOString();

      const applyFilters = (list) =>
        list.filter((row) => this.filters.every((fn) => fn(row)));

      const enrichJoin = (row) => {
        if (this.table === 'user_challenges') {
          const ch = db.wellness_challenges.find((c) => c.id === row.challenge_id);
          return { ...row, wellness_challenges: ch || null };
        }
        return { ...row };
      };

      if (this.action === 'insert') {
        const created = this.payload.map((item) => {
          const rec = {
            id: item.id || crypto.randomUUID(),
            created_at: item.created_at || now,
            updated_at: item.updated_at || now,
            ...item,
          };
          rows.push(rec);
          return enrichJoin(rec);
        });
        return this.formatResult(created);
      }

      if (this.action === 'upsert') {
        const resultRows = [];
        for (const item of this.payload) {
          let existing = null;
          if (this.table === 'wellness_checkins') {
            existing = rows.find(
              (r) => r.user_id === item.user_id && r.checkin_date === item.checkin_date
            );
          }
          if (existing) {
            Object.assign(existing, item, { updated_at: now });
            resultRows.push(enrichJoin(existing));
          } else {
            const rec = {
              id: crypto.randomUUID(),
              created_at: now,
              updated_at: now,
              ...item,
            };
            rows.push(rec);
            resultRows.push(enrichJoin(rec));
          }
        }
        return this.formatResult(resultRows);
      }

      if (this.action === 'update') {
        const matched = applyFilters(rows);
        for (const r of matched) {
          Object.assign(r, this.payload, { updated_at: now });
        }
        return this.formatResult(matched.map(enrichJoin));
      }

      if (this.action === 'delete') {
        const matched = applyFilters(rows);
        const ids = new Set(matched.map((r) => r.id));
        db[this.table] = rows.filter((r) => !ids.has(r.id));
        return { data: null, error: null, count: matched.length };
      }

      // select
      let matched = applyFilters(rows).map(enrichJoin);
      if (this.orderBy) {
        const { col, ascending } = this.orderBy;
        matched.sort((a, b) => {
          if (a[col] === b[col]) return 0;
          return (a[col] > b[col] ? 1 : -1) * (ascending ? 1 : -1);
        });
      }
      if (this.limitVal !== null) {
        matched = matched.slice(0, this.limitVal);
      }
      return this.formatResult(matched);
    }

    formatResult(resultRows) {
      if (this.singleMode === 'single') {
        if (resultRows.length === 0) {
          return { data: null, error: { message: 'Not found' } };
        }
        return { data: resultRows[0], error: null };
      }
      if (this.singleMode === 'maybeSingle') {
        return { data: resultRows[0] || null, error: null };
      }
      return { data: resultRows, error: null, count: resultRows.length };
    }
  }

  return {
    from: (table) => new QueryBuilder(table),
  };
}

function createMockResend(sentEmails) {
  return {
    emails: {
      send: async (payload) => {
        sentEmails.push(payload);
        return { id: 'mock-email-id' };
      },
    },
  };
}

async function request(server, method, path, { body, cookies = [] } = {}) {
  const addr = server.address();
  const payload = body ? JSON.stringify(body) : null;

  return new Promise((resolve, reject) => {
    const req = http.request(
      {
        hostname: '127.0.0.1',
        port: addr.port,
        path,
        method,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...(cookies.length ? { Cookie: cookies.join('; ') } : {}),
        },
      },
      (res) => {
        const chunks = [];
        res.on('data', (c) => chunks.push(c));
        res.on('end', () => {
          const rawBuf = Buffer.concat(chunks);
          const rawText = rawBuf.toString('utf8');
          const setCookies = (res.headers['set-cookie'] || []).map((c) => c.split(';')[0]);
          let json = null;
          try {
            json = JSON.parse(rawText);
          } catch {
            // non-JSON (CSV/PDF)
          }
          resolve({ status: res.statusCode, json, rawText, rawBuf, setCookies });
        });
      }
    );
    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });
}

function mergeCookies(existing, incoming) {
  const map = new Map();
  for (const c of [...existing, ...incoming]) {
    const [k, ...v] = c.split('=');
    map.set(k, v.join('='));
  }
  return Array.from(map.entries()).map(([k, v]) => `${k}=${v}`);
}

test('End-to-end API flow: Auth OTP, Cookies, Check-in, Forecast, Recs, Academic, Digital Twin, Challenges, Privacy & Isolation', async () => {
  const sentEmails = [];
  setSupabaseClientForTesting(createInMemorySupabase());
  setResendClientForTesting(createMockResend(sentEmails));

  const server = app.listen(0);
  await new Promise((resolve) => server.once('listening', resolve));

  try {
    // 1. Health check
    const health = await request(server, 'GET', '/api/health');
    assert.equal(health.status, 200);
    assert.equal(health.json.status, 'ok');

    // 2. Unauthenticated request blocked
    const unauth = await request(server, 'GET', '/api/wellness/dashboard');
    assert.equal(unauth.status, 401);

    // 3. Register User A
    const regA = await request(server, 'POST', '/api/auth/register', {
      body: {
        fullName: 'Aarav Patel',
        email: 'aarav@student.edu',
        password: 'Password123',
        confirmPassword: 'Password123',
      },
    });
    assert.equal(regA.status, 201);
    assert.equal(sentEmails.length, 1);

    const otpMatch = sentEmails[0].subject.match(/\d{6}/);
    assert.ok(otpMatch, 'OTP should be delivered via Resend email');
    const otpA = otpMatch[0];

    // 4. Verify OTP & receive HTTP-only cookies
    const verifyA = await request(server, 'POST', '/api/auth/verify-otp', {
      body: { email: 'aarav@student.edu', otp: otpA },
    });
    assert.equal(verifyA.status, 200);
    assert.ok(verifyA.setCookies.some((c) => c.startsWith('mindease_access_token=')));
    let cookiesA = verifyA.setCookies;

    // 5. Save daily wellness check-in
    const checkinRes = await request(server, 'POST', '/api/wellness/checkins', {
      cookies: cookiesA,
      body: {
        mood: 3,
        stress: 4,
        energy: 2,
        sleepHours: 5.5,
        academicLoad: 4,
        stressTriggers: ['Upcoming Exam'],
        note: 'Preparing for OS midterm',
      },
    });
    assert.equal(checkinRes.status, 201);
    const checkinIdA = checkinRes.json.data.checkin.id;

    // 6. Academic Event + Analysis
    const tomorrow = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString();
    const acadRes = await request(server, 'POST', '/api/academic', {
      cookies: cookiesA,
      body: {
        title: 'OS Midterm Exam',
        category: 'examination',
        dueDate: tomorrow,
        priority: 'high',
        estimatedHours: 8,
      },
    });
    assert.equal(acadRes.status, 201);

    const acadAnalysis = await request(server, 'GET', '/api/academic/analysis', { cookies: cookiesA });
    assert.equal(acadAnalysis.status, 200);
    assert.equal(acadAnalysis.json.data.analysis.summary.activeCount, 1);

    // 7. Stress Forecast
    const forecastRes = await request(server, 'GET', '/api/forecast', { cookies: cookiesA });
    assert.equal(forecastRes.status, 200);
    assert.equal(forecastRes.json.data.forecastSeries.length, 5);

    // 8. Digital Twin simulate & save scenario
    const simRes = await request(server, 'POST', '/api/digital-twin/simulate', {
      cookies: cookiesA,
      body: {
        sleepHours: 7.5,
        studyHours: 5,
        breakFrequency: 2,
        physicalActivityMinutes: 30,
        academicWorkloadLevel: 5,
      },
    });
    assert.equal(simRes.status, 200);
    assert.ok(simRes.json.data.outcomes.projectedBalance > 0);

    const saveSimRes = await request(server, 'POST', '/api/digital-twin/scenarios', {
      cookies: cookiesA,
      body: {
        name: 'Balanced Exam Week',
        inputs: {
          sleepHours: 7.5,
          studyHours: 5,
          breakFrequency: 2,
          physicalActivityMinutes: 30,
          academicWorkloadLevel: 5,
        },
      },
    });
    assert.equal(saveSimRes.status, 201);

    // 10. Challenges start & complete
    const startCh = await request(server, 'POST', '/api/challenges/start', {
      cookies: cookiesA,
      body: { challengeId: '11111111-1111-4111-8111-111111111111' },
    });
    assert.equal(startCh.status, 201);
    const ucId = startCh.json.data.userChallenge.id;

    const progCh = await request(server, 'PATCH', `/api/challenges/${ucId}/progress`, {
      cookies: cookiesA,
      body: { increment: 1 },
    });
    assert.equal(progCh.status, 200);
    assert.equal(progCh.json.data.userChallenge.status, 'completed');

    // 11. Privacy Exports (JSON, CSV, PDF)
    const expJson = await request(server, 'GET', '/api/privacy/export/json', { cookies: cookiesA });
    assert.equal(expJson.status, 200);
    assert.equal(expJson.json.wellnessCheckins.length, 1);

    const expCsv = await request(server, 'GET', '/api/privacy/export/csv', { cookies: cookiesA });
    assert.equal(expCsv.status, 200);
    assert.ok(expCsv.rawText.includes('WELLNESS_CHECKIN'));

    const expPdf = await request(server, 'GET', '/api/privacy/export/pdf', { cookies: cookiesA });
    assert.equal(expPdf.status, 200);
    assert.equal(expPdf.rawBuf.subarray(0, 4).toString('utf8'), '%PDF');

    // 12. Token refresh rotation
    const refreshRes = await request(server, 'POST', '/api/auth/refresh', { cookies: cookiesA });
    assert.equal(refreshRes.status, 200);
    cookiesA = mergeCookies(cookiesA, refreshRes.setCookies);

    // 13. Cross-user isolation: Register User B and verify User B cannot delete User A's check-in
    await request(server, 'POST', '/api/auth/register', {
      body: {
        fullName: 'Maya Nair',
        email: 'maya@student.edu',
        password: 'Password123',
        confirmPassword: 'Password123',
      },
    });
    const otpB = sentEmails[1].subject.match(/\d{6}/)[0];
    const verifyB = await request(server, 'POST', '/api/auth/verify-otp', {
      body: { email: 'maya@student.edu', otp: otpB },
    });
    const cookiesB = verifyB.setCookies;

    const crossDelete = await request(server, 'DELETE', `/api/wellness/checkins/${checkinIdA}`, {
      cookies: cookiesB,
    });
    assert.equal(crossDelete.status, 404, 'User B must not be able to delete User A record');
  } finally {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
});

