import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { normalizeBoardConfig } from '../js/data-normalize.js';

describe('normalizeBoardConfig', () => {
	it('passes through a v3 config', () => {
		const input = {
			schema_version: 3,
			columns: [{ key: 'time', header: { main: '時刻', alt: 'Time' }, kind: 'time', sourceField: 'depart_time' }],
			presets: { types: [{ main: '快速', alt: 'Rapid' }] },
			rows: [{ depart_time: '10:00' }],
			ui: { rows: 6, mode: 'departures' }
		};
		const output = normalizeBoardConfig(input);
		assert.equal(output.schema_version, 3);
		assert.equal(output.columns.length, 1);
		assert.equal(output.columns[0].key, 'time');
		assert.equal(output.rows.length, 1);
		assert.equal(output.rows[0].depart_time, '10:00');
		assert.equal(output.ui.mode, 'departures');
		assert.equal(output.ui.rows, 6);
	});

	it('returns an empty config for null input', () => {
		const output = normalizeBoardConfig(null);
		assert.equal(output.schema_version, 3);
		assert.deepEqual(output.columns, []);
		assert.deepEqual(output.presets, {});
		assert.deepEqual(output.rows, []);
		assert.deepEqual(output.ui, {});
	});

	it('returns an empty config for non-object input', () => {
		assert.deepEqual(normalizeBoardConfig('bad').columns, []);
		assert.deepEqual(normalizeBoardConfig(42).columns, []);
		assert.deepEqual(normalizeBoardConfig(undefined).columns, []);
		assert.deepEqual(normalizeBoardConfig([]).columns, []);
	});

	it('fills missing top-level fields', () => {
		const output = normalizeBoardConfig({ schema_version: 3, columns: [], rows: [] });
		assert.deepEqual(output.presets, {});
		assert.deepEqual(output.ui, {});
		assert.deepEqual(normalizeBoardConfig({ schema_version: 3, columns: [], presets: null, rows: [] }).presets, {});
	});

	it('treats array presets/ui as missing instead of passing them through', () => {
		const output = normalizeBoardConfig({ schema_version: 3, columns: [], presets: [], rows: [], ui: [] });
		assert.deepEqual(output.presets, {});
		assert.deepEqual(output.ui, {});
	});

	it('preserves ui values as-is', () => {
		const r = normalizeBoardConfig({ schema_version: 3, columns: [], rows: [], ui: { mode: 'gate', rows: 4, cascadeMs: 500 } });
		assert.equal(r.ui.mode, 'gate');
		assert.equal(r.ui.rows, 4);
		assert.equal(r.ui.cascadeMs, 500);
	});
});
