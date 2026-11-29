import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { BOARD_CONFIG_VERSION, mountBoard, normalizeBoardConfig, validateBoardConfig } from '../js/index.js';

describe('public API', () => {
	it('exports the documented entry points', () => {
		assert.equal(typeof mountBoard, 'function');
		assert.equal(typeof normalizeBoardConfig, 'function');
		assert.equal(typeof validateBoardConfig, 'function');
		assert.equal(BOARD_CONFIG_VERSION, 3);
	});

	it('normalizes incomplete config', () => {
		assert.deepEqual(normalizeBoardConfig({ columns: [], rows: null, ui: null }), {
			schema_version: 3,
			columns: [],
			presets: {},
			rows: [],
			ui: {}
		});
	});
});

describe('validateBoardConfig', () => {
	it('accepts a valid config', () => {
		assert.deepEqual(validateBoardConfig({
			schema_version: 3,
			columns: [
				{ key: 'time', kind: 'time', sourceField: 'depart_time' },
				{ key: 'dest', kind: 'word', sourceField: 'destination', presetKey: 'dests' }
			],
			rows: [],
			presets: { dests: [{ main: 'TOKYO' }] },
			ui: { rows: 4, window: { strategy: 'static' }, hiddenColumns: ['time'] }
		}), { valid: true, errors: [] });
	});

	it('rejects invalid columns and ui settings', () => {
		assert.equal(validateBoardConfig({ columns: [{ key: 'x', kind: 'bad', sourceField: '' }], ui: { rows: 0 } }).valid, false);
	});

	it('reports column errors only once', () => {
		const errors = validateBoardConfig({
			columns: [{ key: 'x', kind: 'bad', sourceField: '' }]
		}).errors;
		assert.deepEqual(errors, [
			'columns[0].kind must be chars, time, or word',
			'columns[0].sourceField must be a non-empty string'
		]);
	});

	it('requires charset and unitCount for chars columns', () => {
		const errors = validateBoardConfig({
			columns: [{ key: 'no', kind: 'chars', sourceField: 'train_no' }]
		}).errors;
		assert.deepEqual(errors, [
			'columns[0].unitCount must be a positive integer',
			'columns[0].charset must be a non-empty string'
		]);
		assert.deepEqual(validateBoardConfig({
			columns: [{ key: 'no', kind: 'chars', sourceField: 'train_no', unitCount: 5, charset: ' 0123456789' }]
		}), { valid: true, errors: [] });
	});

	it('reports preset shapes and cross-field references', () => {
		const errors = validateBoardConfig({
			columns: [{ key: 'x', kind: 'word', sourceField: 'dest', presetKey: 'missing' }],
			presets: { badPreset: 'not-array', invalidList: [null] },
			ui: { rows: 0, hiddenColumns: ['unknown'] }
		}).errors;

		assert.ok(errors.some(e => e.includes('presetKey "missing" references non-existent preset')));
		assert.ok(errors.some(e => e.includes('presets.badPreset must be an array')));
		assert.ok(errors.some(e => e.includes('presets.invalidList[0] must be an object')));
		assert.ok(errors.some(e => e.includes('ui.hiddenColumns contains unknown key "unknown"')));
	});
});
