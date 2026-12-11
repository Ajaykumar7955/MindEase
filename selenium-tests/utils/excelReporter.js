const path = require('path');
const fs = require('fs');
const ExcelJS = require('exceljs');

const COLORS = {
  royalHeader: '4C1D95',
  royalSub: '6D28D9',
  lavenderRow: 'F5F3FF',
  white: 'FFFFFF',
  border: 'DDD6FE',
  passBg: 'DCFCE7',
  passText: '166534',
  failBg: 'FEE2E2',
  failText: '991B1B',
  skipBg: 'FEF3C7',
  skipText: '92400E',
  slateText: '1E293B',
  mutedText: '64748B',
};

function styleHeaderRow(row, bgHex = COLORS.royalHeader) {
  row.height = 26;
  row.eachCell((cell) => {
    cell.font = { name: 'Calibri', size: 11, bold: true, color: { argb: COLORS.white } };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
    cell.alignment = { vertical: 'middle', horizontal: 'center', wrapText: true };
    cell.border = {
      top: { style: 'thin', color: { argb: COLORS.border } },
      left: { style: 'thin', color: { argb: COLORS.border } },
      bottom: { style: 'thin', color: { argb: COLORS.border } },
      right: { style: 'thin', color: { argb: COLORS.border } },
    };
  });
}

function applyCellBorder(cell) {
  cell.border = {
    top: { style: 'thin', color: { argb: COLORS.border } },
    left: { style: 'thin', color: { argb: COLORS.border } },
    bottom: { style: 'thin', color: { argb: COLORS.border } },
    right: { style: 'thin', color: { argb: COLORS.border } },
  };
}

async function generateExcelReport({ results, metadata, outputPath }) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MindEase Selenium E2E Suite';
  workbook.created = new Date();

  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'SKIP').length;
  const passRate = total > 0 ? ((passed / total) * 100).toFixed(2) : '0.00';

  // =========================================================================
  // SHEET 1: EXECUTIVE SUMMARY
  // =========================================================================
  const summarySheet = workbook.addWorksheet('Executive Summary', {
    views: [{ showGridLines: true }],
  });

  summarySheet.columns = [
    { width: 34 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 18 },
  ];

  // Title Banner
  summarySheet.mergeCells('A1:G1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'MindEase — Selenium WebDriver E2E Test Execution Summary';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: COLORS.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.royalHeader } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(1).height = 36;

  summarySheet.mergeCells('A2:G2');
  const subTitleCell = summarySheet.getCell('A2');
  subTitleCell.value = `Target: ${metadata.baseUrl}  |  Browser: ${metadata.browser}  |  Executed: ${metadata.executedAt}  |  Total Duration: ${metadata.totalDurationSec}s`;
  subTitleCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.slateText } };
  subTitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.lavenderRow } };
  subTitleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(2).height = 22;

  // Overall Metrics Table
  summarySheet.addRow([]);
  const kpiHeader = summarySheet.addRow([
    'Metric',
    'Value',
    'Description',
    '',
    '',
    '',
    '',
  ]);
  summarySheet.mergeCells(`C${kpiHeader.number}:G${kpiHeader.number}`);
  styleHeaderRow(kpiHeader, COLORS.royalSub);

  const kpis = [
    ['Total Test Cases Executed', total, 'Minimum requirement: 300 end-to-end & functional test cases'],
    ['Passed', passed, 'Assertions verified in live browser DOM / routing / interaction'],
    ['Failed', failed, 'Test cases that did not match expected DOM or behavioral result'],
    ['Skipped', skipped, 'Test cases skipped due to environment preconditions'],
    ['Overall Pass Rate (%)', `${passRate}%`, 'Percentage of executed test cases passing'],
  ];

  for (const [metric, val, desc] of kpis) {
    const r = summarySheet.addRow([metric, val, desc, '', '', '', '']);
    summarySheet.mergeCells(`C${r.number}:G${r.number}`);
    r.height = 22;
    r.getCell(1).font = { bold: true, color: { argb: COLORS.slateText } };
    r.getCell(2).font = {
      bold: true,
      color: {
        argb:
          metric === 'Passed'
            ? COLORS.passText
            : metric === 'Failed' && failed > 0
            ? COLORS.failText
            : COLORS.slateText,
      },
    };
    r.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
    r.eachCell((c) => applyCellBorder(c));
  }

  // Module-Wise Breakdown
  summarySheet.addRow([]);
  const modTitle = summarySheet.addRow(['Module / Suite Breakdown']);
  summarySheet.mergeCells(`A${modTitle.number}:G${modTitle.number}`);
  modTitle.getCell(1).font = { size: 12, bold: true, color: { argb: COLORS.royalHeader } };
  modTitle.height = 24;

  const modHeader = summarySheet.addRow([
    'Module / Test Suite',
    'Total Cases',
    'Passed',
    'Failed',
    'Skipped',
    'Pass Rate (%)',
    'Suite Status',
  ]);
  styleHeaderRow(modHeader);

  const suiteMap = new Map();
  for (const r of results) {
    if (!suiteMap.has(r.suite)) {
      suiteMap.set(r.suite, { total: 0, pass: 0, fail: 0, skip: 0 });
    }
    const bucket = suiteMap.get(r.suite);
    bucket.total += 1;
    if (r.status === 'PASS') bucket.pass += 1;
    else if (r.status === 'FAIL') bucket.fail += 1;
    else bucket.skip += 1;
  }

  let idx = 0;
  for (const [suite, stats] of suiteMap.entries()) {
    const rate = stats.total > 0 ? ((stats.pass / stats.total) * 100).toFixed(1) : '0.0';
    const suiteStatus = stats.fail === 0 ? 'PASSED' : 'HAS FAILURES';
    const row = summarySheet.addRow([
      suite,
      stats.total,
      stats.pass,
      stats.fail,
      stats.skip,
      `${rate}%`,
      suiteStatus,
    ]);
    row.height = 21;
    const zebra = idx % 2 === 1 ? COLORS.lavenderRow : COLORS.white;
    row.eachCell((c, colNum) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
      c.alignment = {
        vertical: 'middle',
        horizontal: colNum === 1 ? 'left' : 'center',
      };
      applyCellBorder(c);
    });
    const statusCell = row.getCell(7);
    statusCell.font = {
      bold: true,
      color: { argb: stats.fail === 0 ? COLORS.passText : COLORS.failText },
    };
    statusCell.fill = {
      type: 'pattern',
      pattern: 'solid',
      fgColor: { argb: stats.fail === 0 ? COLORS.passBg : COLORS.failBg },
    };
    idx += 1;
  }

  // Category Breakdown
  summarySheet.addRow([]);
  const catTitle = summarySheet.addRow(['Test Category Breakdown']);
  summarySheet.mergeCells(`A${catTitle.number}:G${catTitle.number}`);
  catTitle.getCell(1).font = { size: 12, bold: true, color: { argb: COLORS.royalHeader } };
  catTitle.height = 24;

  const catHeader = summarySheet.addRow([
    'Category',
    'Total Cases',
    'Passed',
    'Failed',
    'Skipped',
    'Pass Rate (%)',
    'Status',
  ]);
  styleHeaderRow(catHeader, COLORS.royalSub);

  const catMap = new Map();
  for (const r of results) {
    if (!catMap.has(r.category)) {
      catMap.set(r.category, { total: 0, pass: 0, fail: 0, skip: 0 });
    }
    const b = catMap.get(r.category);
    b.total += 1;
    if (r.status === 'PASS') b.pass += 1;
    else if (r.status === 'FAIL') b.fail += 1;
    else b.skip += 1;
  }

  for (const [cat, stats] of catMap.entries()) {
    const rate = stats.total > 0 ? ((stats.pass / stats.total) * 100).toFixed(1) : '0.0';
    const row = summarySheet.addRow([
      cat,
      stats.total,
      stats.pass,
      stats.fail,
      stats.skip,
      `${rate}%`,
      stats.fail === 0 ? 'PASSED' : 'CHECK',
    ]);
    row.height = 20;
    row.eachCell((c, colNum) => {
      c.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
      applyCellBorder(c);
    });
  }

  // =========================================================================
  // SHEET 2: DETAILED TEST CASES
  // =========================================================================
  const detailSheet = workbook.addWorksheet('Detailed Test Cases', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  detailSheet.columns = [
    { header: 'Test ID', key: 'id', width: 11 },
    { header: 'Module / Suite', key: 'suite', width: 28 },
    { header: 'Test Case Title', key: 'title', width: 38 },
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Priority', key: 'priority', width: 11 },
    { header: 'Preconditions', key: 'precondition', width: 28 },
    { header: 'Test Steps', key: 'steps', width: 42 },
    { header: 'Expected Result', key: 'expected', width: 36 },
    { header: 'Actual Result', key: 'actual', width: 36 },
    { header: 'Status', key: 'status', width: 11 },
    { header: 'Duration (ms)', key: 'durationMs', width: 14 },
    { header: 'Route / URL', key: 'route', width: 22 },
    { header: 'Error Details', key: 'error', width: 32 },
  ];

  styleHeaderRow(detailSheet.getRow(1));
  detailSheet.autoFilter = 'A1:M1';

  results.forEach((r, i) => {
    const row = detailSheet.addRow({
      id: r.id,
      suite: r.suite,
      title: r.title,
      category: r.category,
      priority: r.priority,
      precondition: r.precondition,
      steps: r.steps,
      expected: r.expected,
      actual: r.actual,
      status: r.status,
      durationMs: r.durationMs,
      route: r.route,
      error: r.error || 'None',
    });

    const bg = i % 2 === 1 ? COLORS.lavenderRow : COLORS.white;
    row.eachCell((c, colNum) => {
      c.font = { name: 'Calibri', size: 10, color: { argb: COLORS.slateText } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      c.alignment = {
        vertical: 'top',
        horizontal: colNum === 1 || colNum === 5 || colNum === 10 || colNum === 11 ? 'center' : 'left',
        wrapText: true,
      };
      applyCellBorder(c);
    });

    const statusCell = row.getCell('status');
    if (r.status === 'PASS') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.passBg } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.passText } };
    } else if (r.status === 'FAIL') {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.failBg } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.failText } };
    } else {
      statusCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.skipBg } };
      statusCell.font = { name: 'Calibri', size: 10, bold: true, color: { argb: COLORS.skipText } };
    }
  });

  await workbook.xlsx.writeFile(outputPath);
  return { total, passed, failed, skipped, passRate, outputPath };
}

module.exports = { generateExcelReport };

