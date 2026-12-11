/**
 * MindEase — Baseline / Load Test Runner
 * Simulates 100 concurrent Virtual Users (VUs) running continuously for 60 seconds (1 minute)
 * against the MindEase REST API, recording RPS, Min/Avg/Max/P95/P99 response times,
 * and generating a detailed Excel performance report.
 *
 * Usage:
 *   cd load-tests
 *   npm install
 *   npm test
 */

const path = require('path');
const fs = require('fs');
const http = require('http');
const https = require('https');
const bcrypt = require('bcryptjs');
const dotenv = require('dotenv');
const ExcelJS = require('exceljs');
const { createClient } = require('@supabase/supabase-js');

const backendEnvPath = path.resolve(__dirname, '../backend/.env');
if (fs.existsSync(backendEnvPath)) {
  dotenv.config({ path: backendEnvPath });
}

const API_BASE_URL = (process.env.API_BASE_URL || 'http://localhost:5000/api').replace(/\/+$/, '');
const VUS = Number(process.env.VUS || 100);
const DURATION_SECONDS = Number(process.env.DURATION_SECONDS || 60);
const THINK_TIME_MS = Number(process.env.THINK_TIME_MS ?? 1200);
const REPORT_PATH = path.resolve(__dirname, 'reports/MindEase_Load_Test_Report.xlsx');

function httpRequest(urlStr, { method = 'GET', headers = {}, body = null, agent = null } = {}) {
  return new Promise((resolve) => {
    const start = process.hrtime.bigint();
    const urlObj = new URL(urlStr);
    const lib = urlObj.protocol === 'https:' ? https : http;
    const payload = body ? JSON.stringify(body) : null;

    const req = lib.request(
      urlObj,
      {
        method,
        agent,
        headers: {
          ...(payload ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(payload) } : {}),
          ...headers,
        },
        timeout: 10000,
      },
      (res) => {
        res.on('data', () => {});
        res.on('end', () => {
          const ms = Number(process.hrtime.bigint() - start) / 1e6;
          resolve({
            ok: res.statusCode >= 200 && res.statusCode < 400,
            status: res.statusCode,
            ms,
            headers: res.headers,
          });
        });
      }
    );

    req.on('timeout', () => {
      req.destroy(new Error('Request timeout'));
    });

    req.on('error', (err) => {
      const ms = Number(process.hrtime.bigint() - start) / 1e6;
      resolve({ ok: false, status: 0, ms, error: err.message });
    });

    if (payload) req.write(payload);
    req.end();
  });
}

async function setupLoadTestSession() {
  const url = (process.env.SUPABASE_URL || '').replace(/\/rest\/v1\/?$/i, '').replace(/\/+$/, '');
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY || '';
  if (!url || !key) return { cookie: null, cleanup: async () => {} };

  const sb = createClient(url, key, { auth: { autoRefreshToken: false, persistSession: false } });
  const email = `loadtest.${Date.now()}@mindease.test`;
  const password = 'LoadTest@2026';
  const hash = await bcrypt.hash(password, 10);

  const { data: user } = await sb
    .from('profiles')
    .insert({ full_name: 'Load Test Student', email, password_hash: hash, is_verified: true })
    .select('id')
    .single();

  if (!user) return { cookie: null, cleanup: async () => {} };

  // Seed 2 check-ins for realistic analytics load
  await sb.from('wellness_checkins').insert([
    { user_id: user.id, checkin_date: new Date().toISOString().slice(0, 10), mood: 4, stress: 3, energy: 4, sleep_hours: 7.5 },
    { user_id: user.id, checkin_date: new Date(Date.now() - 86400000).toISOString().slice(0, 10), mood: 3, stress: 4, energy: 3, sleep_hours: 6.0 },
  ]);

  const loginRes = await httpRequest(`${API_BASE_URL}/auth/login`, {
    method: 'POST',
    body: { email, password },
  });
  const cookie = (loginRes.headers?.['set-cookie'] || []).map((c) => c.split(';')[0]).join('; ');

  return {
    cookie: cookie || null,
    cleanup: async () => {
      await sb.from('profiles').delete().eq('id', user.id);
    },
  };
}

function percentile(sortedArr, pct) {
  if (sortedArr.length === 0) return 0;
  const idx = Math.min(sortedArr.length - 1, Math.floor((pct / 100) * sortedArr.length));
  return sortedArr[idx];
}

function summarizeLatencies(arr) {
  if (arr.length === 0) return { min: 0, avg: 0, max: 0, p50: 0, p95: 0, p99: 0 };
  const sorted = [...arr].sort((a, b) => a - b);
  const sum = sorted.reduce((a, b) => a + b, 0);
  return {
    min: Number(sorted[0].toFixed(2)),
    avg: Number((sum / sorted.length).toFixed(2)),
    max: Number(sorted[sorted.length - 1].toFixed(2)),
    p50: Number(percentile(sorted, 50).toFixed(2)),
    p95: Number(percentile(sorted, 95).toFixed(2)),
    p99: Number(percentile(sorted, 99).toFixed(2)),
  };
}

async function generateLoadExcelReport({ summary, endpointRows, bucketRows, outputPath }) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const wb = new ExcelJS.Workbook();
  wb.creator = 'MindEase Load Test Runner';

  const styleHdr = (row, bg = '4C1D95') => {
    row.height = 24;
    row.eachCell((c) => {
      c.font = { bold: true, color: { argb: 'FFFFFF' }, size: 11 };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      c.alignment = { vertical: 'middle', horizontal: 'center' };
    });
  };

  // Sheet 1: Load Test Summary
  const s1 = wb.addWorksheet('Load Test Summary');
  s1.columns = [{ width: 34 }, { width: 22 }, { width: 44 }];
  styleHdr(s1.addRow(['Metric', 'Observed Value', 'Notes']));
  const rows = [
    ['Target API Base URL', summary.baseUrl, 'Backend under test'],
    ['Virtual Users (Concurrency)', summary.vus, 'Continuous concurrent virtual users'],
    ['Test Duration (Seconds)', summary.durationSec, 'Continuous steady-state load window'],
    ['Total Requests Sent', summary.totalRequests, 'Total HTTP requests completed across all VUs'],
    ['Successful Requests (2xx/3xx)', summary.successCount, 'Requests returning healthy HTTP status'],
    ['Failed / Throttled Requests', summary.failCount, 'Non-2xx/3xx or network timeouts'],
    ['Error Rate (%)', `${summary.errorRatePct}%`, 'Failed requests / total requests'],
    ['Throughput (Requests / Sec)', `${summary.rps} req/sec`, 'Overall sustained RPS'],
    ['Average Response Time (ms)', `${summary.latencies.avg} ms`, 'Mean end-to-end latency'],
    ['Minimum Response Time (ms)', `${summary.latencies.min} ms`, 'Fastest observed response'],
    ['Median (P50) Response Time (ms)', `${summary.latencies.p50} ms`, '50th percentile latency'],
    ['P95 Response Time (ms)', `${summary.latencies.p95} ms`, '95th percentile latency'],
    ['P99 Response Time (ms)', `${summary.latencies.p99} ms`, '99th percentile latency'],
    ['Maximum Response Time (ms)', `${summary.latencies.max} ms`, 'Slowest observed response'],
  ];
  rows.forEach((r) => s1.addRow(r));

  // Sheet 2: Endpoint Performance
  const s2 = wb.addWorksheet('Endpoint Breakdown');
  s2.columns = [
    { header: 'Endpoint', key: 'endpoint', width: 32 },
    { header: 'Total Requests', key: 'total', width: 16 },
    { header: 'Success', key: 'success', width: 12 },
    { header: 'Failures', key: 'fail', width: 12 },
    { header: 'RPS', key: 'rps', width: 12 },
    { header: 'Min (ms)', key: 'min', width: 12 },
    { header: 'Avg (ms)', key: 'avg', width: 12 },
    { header: 'P95 (ms)', key: 'p95', width: 12 },
    { header: 'Max (ms)', key: 'max', width: 12 },
  ];
  styleHdr(s2.getRow(1), '6D28D9');
  endpointRows.forEach((r) => s2.addRow(r));

  // Sheet 3: Time-Series (5-second windows)
  const s3 = wb.addWorksheet('10s Interval Metrics');
  s3.columns = [
    { header: 'Interval Window', key: 'window', width: 20 },
    { header: 'Requests', key: 'requests', width: 14 },
    { header: 'RPS', key: 'rps', width: 14 },
    { header: 'Avg Latency (ms)', key: 'avgMs', width: 18 },
    { header: 'Errors', key: 'errors', width: 12 },
  ];
  styleHdr(s3.getRow(1), '4C1D95');
  bucketRows.forEach((b) => s3.addRow(b));

  await wb.xlsx.writeFile(outputPath);
}

async function main() {
  console.log(`\n=============================================================`);
  console.log(` MindEase Baseline Load Test`);
  console.log(` Target   : ${API_BASE_URL}`);
  console.log(` Load     : ${VUS} Virtual Users continuously for ${DURATION_SECONDS}s`);
  console.log(`=============================================================\n`);

  const session = await setupLoadTestSession();
  const endpoints = session.cookie
    ? [
        { name: 'GET /api/health', url: `${API_BASE_URL}/health`, auth: false },
        { name: 'GET /api/wellness/analytics', url: `${API_BASE_URL}/wellness/analytics`, auth: true },
        { name: 'GET /api/forecast', url: `${API_BASE_URL}/forecast`, auth: true },
        { name: 'GET /api/academic/analysis', url: `${API_BASE_URL}/academic/analysis`, auth: true },
        { name: 'GET /api/challenges', url: `${API_BASE_URL}/challenges`, auth: true },
      ]
    : [{ name: 'GET /api/health', url: `${API_BASE_URL}/health`, auth: false }];

  const agent = new http.Agent({ keepAlive: true, maxSockets: VUS * 2 });
  const endTime = Date.now() + DURATION_SECONDS * 1000;
  const startTime = Date.now();

  const allLatencies = [];
  const perEndpoint = new Map(endpoints.map((e) => [e.name, { latencies: [], ok: 0, fail: 0, rateLimited: 0 }]));
  const buckets = new Map();
  let successCount = 0;
  let failCount = 0;
  let rateLimitedCount = 0;

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

  async function virtualUserWorker(vuId) {
    let idx = vuId % endpoints.length;
    // Stagger initial VU ramp-up slightly within first second
    await sleep((vuId % 20) * 25);
    while (Date.now() < endTime) {
      const ep = endpoints[idx % endpoints.length];
      idx += 1;
      const headers = ep.auth && session.cookie ? { Cookie: session.cookie } : {};
      const res = await httpRequest(ep.url, { method: 'GET', headers, agent });

      const elapsedSec = Math.floor((Date.now() - startTime) / 10000) * 10;
      const bucketKey = `${elapsedSec}s - ${elapsedSec + 10}s`;
      if (!buckets.has(bucketKey)) {
        buckets.set(bucketKey, { requests: 0, errors: 0, sumMs: 0 });
      }
      const b = buckets.get(bucketKey);
      b.requests += 1;
      b.sumMs += res.ms;

      allLatencies.push(res.ms);
      const epStat = perEndpoint.get(ep.name);
      epStat.latencies.push(res.ms);

      if (res.ok) {
        successCount += 1;
        epStat.ok += 1;
      } else {
        failCount += 1;
        epStat.fail += 1;
        if (res.status === 429) {
          rateLimitedCount += 1;
          epStat.rateLimited += 1;
        }
        b.errors += 1;
      }

      if (THINK_TIME_MS > 0 && Date.now() < endTime) {
        await sleep(THINK_TIME_MS);
      }
    }
  }

  try {
    await Promise.all(Array.from({ length: VUS }, (_, i) => virtualUserWorker(i)));
  } finally {
    agent.destroy();
    await session.cleanup();
  }

  const actualDurationSec = Math.max(1, (Date.now() - startTime) / 1000);
  const totalRequests = successCount + failCount;
  const rps = Number((totalRequests / actualDurationSec).toFixed(2));
  const errorRatePct = totalRequests > 0 ? Number(((failCount / totalRequests) * 100).toFixed(2)) : 0;
  const latencies = summarizeLatencies(allLatencies);

  const endpointRows = [];
  for (const [name, stat] of perEndpoint.entries()) {
    const l = summarizeLatencies(stat.latencies);
    const total = stat.ok + stat.fail;
    endpointRows.push({
      endpoint: name,
      total,
      success: stat.ok,
      fail: stat.fail,
      rps: Number((total / actualDurationSec).toFixed(2)),
      min: l.min,
      avg: l.avg,
      p95: l.p95,
      max: l.max,
    });
  }

  const bucketRows = Array.from(buckets.entries()).map(([win, b]) => ({
    window: win,
    requests: b.requests,
    rps: Number((b.requests / 10).toFixed(2)),
    avgMs: b.requests > 0 ? Number((b.sumMs / b.requests).toFixed(2)) : 0,
    errors: b.errors,
  }));

  await generateLoadExcelReport({
    summary: {
      baseUrl: API_BASE_URL,
      vus: VUS,
      durationSec: Number(actualDurationSec.toFixed(2)),
      totalRequests,
      successCount,
      failCount,
      errorRatePct,
      rps,
      latencies,
    },
    endpointRows,
    bucketRows,
    outputPath: REPORT_PATH,
  });

  console.log(`Load Test Complete:`);
  console.log(`  Total Requests : ${totalRequests}`);
  console.log(`  Throughput     : ${rps} req/sec`);
  console.log(`  Response Time  : Min=${latencies.min}ms | Avg=${latencies.avg}ms | P95=${latencies.p95}ms | Max=${latencies.max}ms`);
  console.log(`  Error Rate     : ${errorRatePct}% (${failCount} non-2xx, of which ${rateLimitedCount} were HTTP 429 rate-limit responses)`);
  console.log(`  Excel Report   : ${REPORT_PATH}\n`);
}

main().catch((err) => {
  console.error('[MindEase Load Test Fatal Error]', err);
  process.exit(1);
});

