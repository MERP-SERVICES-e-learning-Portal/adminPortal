import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { formatDuration, formatNGN, formatPercent, initials, relativeDays, splitDecimal } from '../format.ts';
import { filterByQuery, paginate, sortItems } from '../query.ts';
import { toCsv } from '../csv.ts';
import { configureTracker, createAuditRecord, trackEvent } from '../tracker.ts';

describe('format utilities', () => {
  it('formats Nigerian Naira without decimals', () => {
    assert.equal(formatNGN(65000), '₦65,000');
  });

  it('splits decimal strings cleanly', () => {
    assert.deepEqual(splitDecimal('₦45,000.50'), ['₦45,000', '.50']);
    assert.deepEqual(splitDecimal('₦45,000'), ['₦45,000', '']);
  });

  it('formats percentages and durations', () => {
    assert.equal(formatPercent(87.456, 1), '87.5%');
    assert.equal(formatDuration(45), '45 min');
    assert.equal(formatDuration(120), '2h');
    assert.equal(formatDuration(135), '2h 15m');
  });

  it('computes initials and relative days', () => {
    assert.equal(initials('Amaka Obi'), 'AO');
    const now = Date.UTC(2026, 0, 10, 12, 0, 0);
    assert.equal(relativeDays('2026-01-10T12:00:00.000Z', now), 'Today');
    assert.equal(relativeDays('2026-01-11T12:00:00.000Z', now), 'Tomorrow');
    assert.equal(relativeDays('2026-01-08T12:00:00.000Z', now), '2 days ago');
  });
});

describe('query utilities', () => {
  const rows = [
    { id: '1', name: 'Amaka Obi', score: 92 },
    { id: '2', name: 'Tunde Adeyemi', score: 78 },
    { id: '3', name: 'Zainab Musa', score: 85 },
  ];

  it('filters by multi-token query across fields', () => {
    assert.equal(filterByQuery(rows, 'amaka obi', (r) => [r.name]).length, 1);
    assert.equal(filterByQuery(rows, '   ', (r) => [r.name]).length, 3);
  });

  it('sorts ascending and descending', () => {
    const asc = sortItems(rows, (r) => r.score, 'asc').map((r) => r.id);
    const desc = sortItems(rows, (r) => r.score, 'desc').map((r) => r.id);
    assert.deepEqual(asc, ['2', '3', '1']);
    assert.deepEqual(desc, ['1', '3', '2']);
  });

  it('paginates safely within bounds', () => {
    const p1 = paginate(rows, 1, 2);
    assert.equal(p1.totalPages, 2);
    assert.deepEqual(p1.items.map((r) => r.id), ['1', '2']);

    const p2 = paginate(rows, 99, 2);
    assert.equal(p2.page, 2);
    assert.deepEqual(p2.items.map((r) => r.id), ['3']);
  });
});

describe('csv utilities', () => {
  it('escapes commas, quotes, and newlines properly', () => {
    const csv = toCsv(
      [
        { header: 'Name', value: (r: { name: string; note: string }) => r.name },
        { header: 'Note', value: (r: { name: string; note: string }) => r.note },
      ],
      [{ name: 'Obi, Amaka', note: 'Said "great"' }],
    );
    assert.equal(csv, 'Name,Note\r\n"Obi, Amaka","Said ""great"""');
  });
});

describe('tracker utilities', () => {
  it('creates normalized audit records and dispatches to sink', () => {
    const captured: string[] = [];
    configureTracker({
      onAudit: (entry) => captured.push(`${entry.actor}:${entry.action}`),
      onEvent: (ev) => captured.push(ev.name),
    });
    const rec = createAuditRecord({ action: 'course.created', target: 'UI/UX' }, '  Tunde  ');
    assert.equal(rec.actor, 'Tunde');
    assert.ok(rec.id.startsWith('au_'));
    const ev = trackEvent('admin.export', { rows: 10 }, 'Tunde');
    assert.equal(ev.name, 'admin.export');
    assert.deepEqual(captured, ['Tunde:course.created', 'admin.export']);
    configureTracker({});
  });
});
