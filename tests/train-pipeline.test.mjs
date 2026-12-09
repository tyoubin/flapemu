import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';

// train-pipeline.js was removed — its remaining functions have direct
// alternatives:
//
//   prepareTrainBoardData(raw, tracks)  →  normalizeBoardConfig(raw) (filter tracks consumer-side)
//   applyTrackFilter(data, tracks)      →  data.filter(r => tracks.includes(r.track_no))
//   selectDisplayTrains(data, n, now)   →  selectDisplayRows(data, n, { strategy: 'nextByTime', timeField: 'depart_time' }, now)
//   extractScheduleWords(rows, field)   →  extractFieldWords(rows, field)
//
// All generic functions are in board-pipeline.js. Consumers own domain logic before JSON creation.

describe('train-pipeline removal', () => {
	it('keeps the legacy module out of the tree', () => {
		assert.equal(existsSync(new URL('../js/train-pipeline.js', import.meta.url)), false);
	});
});
