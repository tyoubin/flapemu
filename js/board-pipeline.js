import { normalizeBoardConfig } from './data-normalize.js';

function parseTimeMinutes(value) {
	if (typeof value !== 'string') return null;
	const match = value.match(/^(\d{1,2}):(\d{2})$/);
	if (!match) return null;

	const hours = Number(match[1]);
	const minutes = Number(match[2]);
	if (hours < 0 || hours > 23 || minutes < 0 || minutes > 59) return null;
	return (hours * 60) + minutes;
}

export function sortByField(rows, field) {
	if (!Array.isArray(rows)) return [];
	return [...rows].sort((a, b) => {
		const left = a?.[field] || '';
		const right = b?.[field] || '';
		return left.localeCompare(right);
	});
}

export function extractFieldWords(rows, field) {
	if (!Array.isArray(rows)) return [];
	return rows.map((item) => {
		if (item?.[field]?.main) return item[field];
		return { main: '' };
	});
}

/**
 * Select which rows fill the board.
 * @param {object} [windowOpts]
 * @param {'nextByTime'|'static'} [windowOpts.strategy='nextByTime']
 * @param {string} [windowOpts.timeField='depart_time']
 */
export function selectDisplayRows(rows, rowCount, windowOpts = {}, now = new Date()) {
	if (!Array.isArray(rows) || rows.length === 0 || rowCount <= 0) return [];

	const opts = windowOpts || {};
	const strategy = opts.strategy || 'nextByTime';
	const timeField = opts.timeField || 'depart_time';

	if (strategy === 'static') {
		return rows.slice(0, rowCount);
	}

	// nextByTime (default): sort by timeField first so unsorted input still
	// selects chronologically (stable; unparseable times sort last), then
	// start at the first row at/after now and wrap around the end. A row is
	// never shown twice to fill the board — remaining slots stay blank,
	// matching the static strategy.
	const sorted = [...rows].sort((a, b) => {
		const ta = parseTimeMinutes(a?.[timeField]);
		const tb = parseTimeMinutes(b?.[timeField]);
		if (ta === null && tb === null) return 0;
		if (ta === null) return 1;
		if (tb === null) return -1;
		return ta - tb;
	});
	const currentMinutes = (now.getHours() * 60) + now.getMinutes();
	let startIndex = sorted.findIndex((row) => {
		const departMinutes = parseTimeMinutes(row?.[timeField]);
		return departMinutes !== null && departMinutes >= currentMinutes;
	});

	if (startIndex === -1) startIndex = 0;

	const count = Math.min(rowCount, sorted.length);
	const displayRows = [];
	for (let i = 0; i < count; i++) {
		const dataIndex = (startIndex + i) % sorted.length;
		displayRows.push(sorted[dataIndex]);
	}
	return displayRows;
}

export function prepareBoardData(rawData) {
	const config = normalizeBoardConfig(rawData);
	return {
		presets: config.presets,
		rows: config.rows,
		columns: config.columns,
		ui: config.ui
	};
}

export { parseTimeMinutes };