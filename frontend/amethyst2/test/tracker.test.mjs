import test from 'node:test';
import assert from 'node:assert/strict';
import ExcelJS from 'exceljs';
import { readTracker, extras } from '../src/lib/tracker.js';

test('maps task columns below a title, retains details, and organizes clear project matches', () => {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('AVP Governance');
  sheet.addRow(['Governance tracker']);
  sheet.addRow([]);
  sheet.addRow(['Tasks', 'Owner', 'Notes', 'SOW (Statement of Work column)', 'Compliance Use Case#', 'Date Completed']);
  sheet.addRow(['Review Sailpoint access', 'Alex', 'Keep original detail', '', 'UC-123', new Date('2026-12-07T00:00:00Z')]);
  sheet.addRow(['Review agreement', 'Sam', '', 'Draft agreement']);
  sheet.addRow(['Coordinate Compass and CCAI', 'Lee']);
  sheet.addRow(['Uncategorized task', 'Jo']);
  const result = readTracker(sheet);
  const value = (row, label) => row.cells[result.columns.find(col => col.label === label).key];
  assert.equal(result.rows.length, 4);
  for (const label of extras) assert.ok(result.columns.some(col => col.label === label));
  assert.equal(result.columns.filter(col => col.label === 'SOW').length, 1);
  assert.equal(result.rows[0].project, 'Sailpoint');
  assert.equal(value(result.rows[0], 'Sailpoint'), 'Review Sailpoint access');
  assert.equal(value(result.rows[0], 'Action'), 'Review Sailpoint access');
  assert.equal(value(result.rows[0], 'Notes'), 'Keep original detail');
  assert.equal(value(result.rows[0], 'Compliance Use Case#'), 'UC-123');
  assert.equal(value(result.rows[0], 'Date Completed'), '2026-12-07');
  assert.equal(result.rows[1].project, 'SOW');
  assert.equal(value(result.rows[1], 'SOW'), 'Draft agreement');
  assert.equal(result.rows[2].project, '');
  assert.equal(result.rows[3].project, '');
});

test('explicit project assignments take precedence over task mentions', () => {
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet('AVP Governance');
  sheet.addRow(['Action', 'Project type']);
  sheet.addRow(['Compare Compass and CCAI', 'Statement of Work']);
  assert.equal(readTracker(sheet).rows[0].project, 'SOW');
});
