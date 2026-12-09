import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { selectDisplayRows } from '../js/board-pipeline.js';

describe('selectDisplayRows', () => {
	it('is exported as a function', () => {
		assert.equal(typeof selectDisplayRows, 'function');
	});

	it('returns an empty list for empty, null, or non-positive row counts', () => {
		assert.deepEqual(selectDisplayRows([], 5, { timeField: 'depart_time' }, new Date()), []);
		assert.deepEqual(selectDisplayRows(null, 5, { timeField: 'depart_time' }, new Date()), []);
		assert.deepEqual(selectDisplayRows([{ depart_time: '10:00' }], 0, { timeField: 'depart_time' }, new Date()), []);
	});

	it('selects rows after the current time', () => {
		const data = [
			{ depart_time: '09:00' },
			{ depart_time: '10:00' },
			{ depart_time: '11:00' },
			{ depart_time: '12:00' },
		];
		const result = selectDisplayRows(data, 2, { strategy: 'nextByTime', timeField: 'depart_time' }, new Date('2025-01-01T10:30:00'));
		assert.equal(result.length, 2);
		assert.equal(result[0].depart_time, '11:00');
		assert.equal(result[1].depart_time, '12:00');
	});

	it('wraps around when the end is reached without repeating rows', () => {
		const data = [{ depart_time: '09:00' }, { depart_time: '10:00' }];
		const result = selectDisplayRows(data, 3, { strategy: 'nextByTime', timeField: 'depart_time' }, new Date('2025-01-01T11:00:00'));
		assert.deepEqual(result.map(r => r.depart_time), ['09:00', '10:00']);
	});

	it('starts with the first entry when none match', () => {
		const data = [{ depart_time: '09:00' }, { depart_time: '10:00' }];
		const result = selectDisplayRows(data, 1, { strategy: 'nextByTime', timeField: 'depart_time' }, new Date('2025-01-01T23:00:00'));
		assert.equal(result.length, 1);
		assert.equal(result[0].depart_time, '09:00');
	});

	it('takes leading rows in static mode', () => {
		const data = [{ depart_time: '09:00' }, { depart_time: '10:00' }, { depart_time: '11:00' }];
		const result = selectDisplayRows(data, 2, { strategy: 'static' }, new Date('2025-01-01T23:00:00'));
		assert.deepEqual(result.map(r => r.depart_time), ['09:00', '10:00']);
	});

	it('defaults to the depart_time field', () => {
		const data = [{ depart_time: '09:00' }, { depart_time: '11:00' }];
		const result = selectDisplayRows(data, 1, {}, new Date('2025-01-01T10:00:00'));
		assert.equal(result[0].depart_time, '11:00');
	});
});
