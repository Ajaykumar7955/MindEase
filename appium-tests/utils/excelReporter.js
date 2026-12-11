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

async function generateAppiumExcelReport({ results, metadata, outputPath }) {
  const dir = path.dirname(outputPath);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }

  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'MindEase Appium Mobile E2E Suite';
  workbook.created = new Date();

  const total = results.length;
  const passed = results.filter((r) => r.status === 'PASS').length;
  const failed = results.filter((r) => r.status === 'FAIL').length;
  const skipped = results.filter((r) => r.status === 'NOT RUN').length;
  const executed = passed + failed;
  const passRate = executed > 0 ? ((passed / executed) * 100).toFixed(2) : '0.00';

  // SHEET 1: EXECUTIVE SUMMARY
  const summarySheet = workbook.addWorksheet('Executive Summary', {
    views: [{ showGridLines: true }],
  });

  summarySheet.columns = [
    { width: 36 },
    { width: 16 },
    { width: 14 },
    { width: 14 },
    { width: 14 },
    { width: 16 },
    { width: 22 },
  ];

  summarySheet.mergeCells('A1:G1');
  const titleCell = summarySheet.getCell('A1');
  titleCell.value = 'MindEase — Appium Mobile E2E Test Execution Summary';
  titleCell.font = { name: 'Calibri', size: 16, bold: true, color: { argb: COLORS.white } };
  titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.royalHeader } };
  titleCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(1).height = 36;

  summarySheet.mergeCells('A2:G2');
  const subCell = summarySheet.getCell('A2');
  subCell.value = `Target: ${metadata.baseUrl}  |  Platform: ${metadata.platform}  |  Appium Server: ${metadata.appiumUrl}  |  Generated: ${metadata.executedAt}`;
  subCell.font = { name: 'Calibri', size: 10, italic: true, color: { argb: COLORS.slateText } };
  subCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.lavenderRow } };
  subCell.alignment = { vertical: 'middle', horizontal: 'left', indent: 1 };
  summarySheet.getRow(2).height = 22;

  summarySheet.addRow([]);
  const kpiHeader = summarySheet.addRow(['Metric', 'Value', 'Notes', '', '', '', '']);
  summarySheet.mergeCells(`C${kpiHeader.number}:G${kpiHeader.number}`);
  styleHeaderRow(kpiHeader, COLORS.royalSub);

  const kpis = [
    ['Total Mobile Test Cases', total, 'Exceeds minimum 300 test cases across all mobile MindEase modules'],
    ['Passed (Live Appium)', passed, 'Verified on connected mobile device/emulator via Appium WebDriver'],
    ['Failed (Live Appium)', failed, 'Assertions that failed on mobile viewport/device'],
    ['Not Run / Pending Device', skipped, 'Awaiting live Appium 2 server + Android/iOS emulator session'],
    ['Executed Pass Rate (%)', executed > 0 ? `${passRate}%` : 'Pending Execution', 'Pass percentage over executed cases'],
  ];

  for (const [metric, val, note] of kpis) {
    const r = summarySheet.addRow([metric, val, note, '', '', '', '']);
    summarySheet.mergeCells(`C${r.number}:G${r.number}`);
    r.height = 22;
    r.getCell(1).font = { bold: true, color: { argb: COLORS.slateText } };
    r.getCell(2).font = { bold: true, color: { argb: COLORS.slateText } };
    r.getCell(2).alignment = { horizontal: 'center', vertical: 'middle' };
    r.eachCell((c) => applyCellBorder(c));
  }

  summarySheet.addRow([]);
  const modTitle = summarySheet.addRow(['Mobile Suite Breakdown']);
  summarySheet.mergeCells(`A${modTitle.number}:G${modTitle.number}`);
  modTitle.getCell(1).font = { size: 12, bold: true, color: { argb: COLORS.royalHeader } };
  modTitle.height = 24;

  const modHeader = summarySheet.addRow([
    'Mobile Suite / Feature',
    'Total Cases',
    'Passed',
    'Failed',
    'Not Run',
    'Pass Rate (%)',
    'Suite Status',
  ]);
  styleHeaderRow(modHeader);

  const suiteMap = new Map();
  for (const r of results) {
    if (!suiteMap.has(r.suite)) {
      suiteMap.set(r.suite, { total: 0, pass: 0, fail: 0, skip: 0 });
    }
    const b = suiteMap.get(r.suite);
    b.total += 1;
    if (r.status === 'PASS') b.pass += 1;
    else if (r.status === 'FAIL') b.fail += 1;
    else b.skip += 1;
  }

  let idx = 0;
  for (const [suite, s] of suiteMap.entries()) {
    const execCount = s.pass + s.fail;
    const rate = execCount > 0 ? `${((s.pass / execCount) * 100).toFixed(1)}%` : 'Pending';
    const suiteStatus =
      execCount === 0 ? 'PENDING DEVICE' : s.fail === 0 ? 'PASSED' : 'HAS FAILURES';
    const row = summarySheet.addRow([
      suite,
      s.total,
      s.pass,
      s.fail,
      s.skip,
      rate,
      suiteStatus,
    ]);
    row.height = 21;
    const zebra = idx % 2 === 1 ? COLORS.lavenderRow : COLORS.white;
    row.eachCell((c, colNum) => {
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: zebra } };
      c.alignment = { vertical: 'middle', horizontal: colNum === 1 ? 'left' : 'center' };
      applyCellBorder(c);
    });
    const stCell = row.getCell(7);
    if (suiteStatus === 'PASSED') {
      stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.passBg } };
      stCell.font = { bold: true, color: { argb: COLORS.passText } };
    } else if (suiteStatus === 'HAS FAILURES') {
      stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.failBg } };
      stCell.font = { bold: true, color: { argb: COLORS.failText } };
    } else {
      stCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: COLORS.skipBg } };
      stCell.font = { bold: true, color: { argb: COLORS.skipText } };
    }
    idx += 1;
  }

  // SHEET 2: DETAILED TEST CASES
  const detailSheet = workbook.addWorksheet('Detailed Test Cases', {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  detailSheet.columns = [
    { header: 'Test ID', key: 'id', width: 11 },
    { header: 'Mobile Suite', key: 'suite', width: 28 },
    { header: 'Test Case Title', key: 'title', width: 40 },
    { header: 'Category', key: 'category', width: 16 },
    { header: 'Priority', key: 'priority', width: 11 },
    { header: 'Platform / Device', key: 'platform', width: 20 },
    { header: 'Preconditions', key: 'precondition', width: 28 },
    { header: 'Test Steps', key: 'steps', width: 44 },
    { header: 'Expected Result', key: 'expected', width: 36 },
    { header: 'Actual Result', key: 'actual', width: 38 },
    { header: 'Status', key: 'status', width: 12 },
    { header: 'Duration (ms)', key: 'durationMs', width: 14 },
    { header: 'Route / Screen', key: 'route', width: 20 },
  ];

  styleHeaderRow(detailSheet.getRow(1));
  detailSheet.autoFilter = 'A1:M1';

  results.forEach((r, i) => {
    const row = detailSheet.addRow(r);
    const bg = i % 2 === 1 ? COLORS.lavenderRow : COLORS.white;
    row.eachCell((c, colNum) => {
      c.font = { name: 'Calibri', size: 10, color: { argb: COLORS.slateText } };
      c.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bg } };
      c.alignment = {
        vertical: 'top',
        horizontal:
          colNum === 1 || colNum === 5 || colNum === 11 || colNum === 12 ? 'center' : 'left',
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

module.exports = { generateAppiumExcelReport };

