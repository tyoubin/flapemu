import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getColumnTarget, buildActualWordMap } from '../js/record-transform.js';
import { selectDisplayRows, extractFieldWords } from '../js/board-pipeline.js';
import { flapFallbackMs } from '../js/config.js';
import { createPhysicalList, mergeIntoPhysicalList } from '../js/data-logic.js';
import { getCap } from '../js/utils.js';

describe('getColumnTarget', () => {
	it('pads and defaults chars targets', () => {
		assert.equal(getColumnTarget({ kind: 'chars', sourceField: 'code', padEnd: 4 }, { code: 'AB' }), 'AB  ');
		assert.equal(getColumnTarget({ kind: 'chars', sourceField: 'code' }, { code: 'XYZ' }), 'XYZ');
	});

	it('replaces or preserves the time separator', () => {
		assert.equal(getColumnTarget({ kind: 'time', sourceField: 'depart_time', timeSeparator: '.' }, { depart_time: '09:30' }), '09.30');
		assert.equal(getColumnTarget({ kind: 'time', sourceField: 'depart_time' }, { depart_time: '14:15' }), '14:15');
	});

	it('zero-pads single-digit hours and blanks missing times', () => {
		assert.equal(getColumnTarget({ kind: 'time', sourceField: 'depart_time' }, { depart_time: '9:05' }), '09:05');
		assert.equal(getColumnTarget({ kind: 'time', sourceField: 'depart_time', timeSeparator: '.' }, {}), '  .  ');
		assert.equal(getColumnTarget({ kind: 'time', sourceField: 'depart_time' }, {}), '  :  ');
	});

	it('returns word field values and handles missing values', () => {
		const val = { main: '東京', alt: 'TOKYO' };
		assert.equal(getColumnTarget({ kind: 'word', sourceField: 'dest' }, { dest: val }), val);
		assert.equal(getColumnTarget({ kind: 'word', sourceField: 'dest' }, {}), null);
	});

	it('applies colorFields and tolerates missing colors', () => {
		const col = { kind: 'word', sourceField: 'dest', colorFields: { background: 'bg', text: 'tc' } };
		assert.deepEqual(getColumnTarget(col, {
			dest: { main: '快速', alt: 'RAPID' }, bg: '#ff0000', tc: '#ffffff'
		}), { main: '快速', alt: 'RAPID', color: '#ff0000', textColor: '#ffffff' });
		assert.deepEqual(getColumnTarget(col, {
			dest: { main: '各停', alt: 'LOCAL' }, tc: '#000'
		}), { main: '各停', alt: 'LOCAL', textColor: '#000' });
	});

	it('returns null for unknown kinds', () => {
		assert.equal(getColumnTarget({ kind: 'unknown', sourceField: 'x' }, { x: 'val' }), null);
	});
});

describe('flapFallbackMs', () => {
	it('keeps the default safety net for normal speeds', () => {
		assert.equal(flapFallbackMs(150), 1000);
		assert.equal(flapFallbackMs(undefined), 1000);
	});

	it('grows with a slower configured flap animation', () => {
		assert.equal(flapFallbackMs(1200), 1800);
	});
});

describe('physical card identity', () => {
	it('keeps same-main cards with different colors as distinct cards', () => {
		const list = createPhysicalList(
			[{ main: '快速', alt: 'RAPID', color: '#111111' }],
			[
				{ main: '快速', alt: 'RAPID', color: '#ff0000' },
				{ main: '快速', alt: 'RAPID', color: '#111111' }
			],
			40
		);
		assert.equal(list[0].main, ' ');
		assert.equal(list[1].color, '#111111');
		assert.equal(list[2].color, '#ff0000');
		assert.equal(list.filter(c => c.main === '快速').length, 2);
	});

	it('merges a new color variant into a blank slot', () => {
		const list = createPhysicalList([{ main: '快速', color: '#111111' }], [], 40);
		mergeIntoPhysicalList(list, [], [{ main: '快速', color: '#ff0000' }], 40);
		const variants = list.filter(c => c.main === '快速');
		assert.equal(variants.length, 2);
		assert.ok(variants.some(c => c.color === '#ff0000'));
	});

	it('evicts stale cards when full, respecting protected indices', () => {
		const full = () => createPhysicalList([{ main: 'A' }, { main: 'B' }], [], 3);
		const list1 = full();
		mergeIntoPhysicalList(list1, [{ main: 'C' }], [], 3);
		assert.deepEqual(list1.map(c => c.main), [' ', 'A', 'C']);

		const list2 = full();
		mergeIntoPhysicalList(list2, [{ main: 'C' }], [], 3, undefined, new Set([2]));
		assert.deepEqual(list2.map(c => c.main), [' ', 'C', 'B']);
	});

	it('counts color variants in capacity and tolerates malformed items', () => {
		const cap = getCap([{ main: 'A', color: '#111' }, null, { main: 1 }], [{ main: 'A', color: '#222' }]);
		// 2 unique cards + 15 blank buffer, clamped to minimum 40.
		assert.equal(cap, 40);
		assert.equal(getCap([{ main: 'A' }], [{ main: 'A' }]), 40);
	});
});

describe('buildActualWordMap', () => {
	it('filters empty entries', () => {
		const cols = [
			{ kind: 'word', sourceField: 'dest', key: 'dest' },
			{ kind: 'time', sourceField: 'time', key: 'time' },
		];
		const data = [
			{ dest: { main: '東京', alt: 'TOKYO' }, time: '09:00' },
			{ dest: null, time: '10:00' },
		];
		const map = buildActualWordMap(cols, data);
		assert.equal(map.dest.length, 1);
		assert.equal(map.dest[0].main, '東京');
	});
});

describe('selectDisplayRows (unit)', () => {
	it('returns an empty list for static mode with no data', () => {
		assert.deepEqual(selectDisplayRows([], 5, { strategy: 'static' }), []);
	});

	it('clamps static mode to available rows', () => {
		const result = selectDisplayRows([{ x: 'a' }, { x: 'b' }], 10, { strategy: 'static' });
		assert.equal(result.length, 2);
	});

	it('wraps when all times are before now', () => {
		const data = [{ t: '09:00' }, { t: '10:00' }];
		const result = selectDisplayRows(data, 2, { strategy: 'nextByTime', timeField: 't' }, new Date('2025-01-01T23:00:00'));
		assert.deepEqual(result.map(r => r.t), ['09:00', '10:00']);
	});

	it('wraps around the end of the list without repeating rows', () => {
		const data = [{ t: '09:00' }, { t: '10:00' }];
		const result = selectDisplayRows(data, 3, { strategy: 'nextByTime', timeField: 't' }, new Date('2025-01-01T11:00:00'));
		assert.deepEqual(result.map(r => r.t), ['09:00', '10:00']);
	});

	it('sorts unsorted input before selecting', () => {
		const data = [{ t: '12:00' }, { t: '09:00' }, { t: '10:00' }];
		const result = selectDisplayRows(data, 2, { strategy: 'nextByTime', timeField: 't' }, new Date('2025-01-01T08:00:00'));
		assert.deepEqual(result.map(r => r.t), ['09:00', '10:00']);
	});

	it('never repeats a single row to fill the board', () => {
		const result = selectDisplayRows([{ t: '09:00' }], 3, { strategy: 'nextByTime', timeField: 't' }, new Date('2025-01-01T08:00:00'));
		assert.equal(result.length, 1);
	});

	it('skips invalid time values', () => {
		const data = [{ t: 'invalid' }, { t: '10:00' }];
		const result = selectDisplayRows(data, 2, { strategy: 'nextByTime', timeField: 't' }, new Date('2025-01-01T09:00:00'));
		assert.equal(result.length, 2);
	});

	it('extractFieldWords tolerates null rows', () => {
		assert.deepEqual(extractFieldWords([null, { dest: { main: '東京' } }], 'dest'), [{ main: '' }, { main: '東京' }]);
	});
});
