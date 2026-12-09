export const BOARD_CONFIG_VERSION = 3;

const COLUMN_KINDS = new Set(['chars', 'time', 'word']);
const WINDOW_STRATEGIES = new Set(['nextByTime', 'static']);

export function normalizeBoardConfig(raw) {
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
		return { schema_version: BOARD_CONFIG_VERSION, columns: [], presets: {}, rows: [], ui: {} };
	}
	return {
		schema_version: BOARD_CONFIG_VERSION,
		columns: Array.isArray(raw.columns) ? raw.columns : [],
		presets: (raw.presets && typeof raw.presets === 'object' && !Array.isArray(raw.presets)) ? raw.presets : {},
		rows: Array.isArray(raw.rows) ? raw.rows : [],
		ui: (raw.ui && typeof raw.ui === 'object' && !Array.isArray(raw.ui)) ? raw.ui : {}
	};
}

/**
 * Validate the public board configuration without changing or normalizing it.
 * The result is intentionally data-only so hosts can render errors themselves.
 */
export function validateBoardConfig(raw) {
	const errors = [];
	if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
		return { valid: false, errors: ['config must be an object'] };
	}

	if (raw.schema_version !== undefined && raw.schema_version !== BOARD_CONFIG_VERSION) {
		errors.push(`schema_version must be ${BOARD_CONFIG_VERSION}`);
	}
	if (!Array.isArray(raw.columns)) {
		errors.push('columns must be an array');
	}
	if (raw.presets !== undefined) {
		if (!raw.presets || typeof raw.presets !== 'object' || Array.isArray(raw.presets)) {
			errors.push('presets must be an object');
		} else {
			Object.entries(raw.presets).forEach(([presetKey, presetList]) => {
				if (!Array.isArray(presetList)) {
					errors.push(`presets.${presetKey} must be an array`);
				} else {
					presetList.forEach((item, index) => {
						if (!item || typeof item !== 'object' || Array.isArray(item)) {
							errors.push(`presets.${presetKey}[${index}] must be an object`);
							return;
						}
						if (item.main !== undefined && typeof item.main !== 'string') {
							errors.push(`presets.${presetKey}[${index}].main must be a string`);
						}
						if (item.alt !== undefined && typeof item.alt !== 'string') {
							errors.push(`presets.${presetKey}[${index}].alt must be a string`);
						}
						if (item.color !== undefined && typeof item.color !== 'string') {
							errors.push(`presets.${presetKey}[${index}].color must be a string`);
						}
						if (item.textColor !== undefined && typeof item.textColor !== 'string') {
							errors.push(`presets.${presetKey}[${index}].textColor must be a string`);
						}
					});
				}
			});
		}
	}
	if (raw.rows !== undefined && !Array.isArray(raw.rows)) errors.push('rows must be an array');
	if (Array.isArray(raw.rows)) {
		raw.rows.forEach((row, index) => {
			if (!row || typeof row !== 'object' || Array.isArray(row)) errors.push(`rows[${index}] must be an object`);
		});
	}
	const ui = raw.ui;
	if (ui !== undefined && (!ui || typeof ui !== 'object' || Array.isArray(ui))) errors.push('ui must be an object');
	
	const columnKeys = new Set();
	if (Array.isArray(raw.columns)) {
		raw.columns.forEach(col => {
			if (col && typeof col === 'object' && typeof col.key === 'string' && col.key) {
				columnKeys.add(col.key);
			}
		});
	}

	if (Array.isArray(raw.columns)) {
		const keys = new Set();
		raw.columns.forEach((column, index) => {
			const path = `columns[${index}]`;
			if (!column || typeof column !== 'object' || Array.isArray(column)) {
				errors.push(`${path} must be an object`);
				return;
			}
			if (typeof column.key !== 'string' || !column.key) errors.push(`${path}.key must be a non-empty string`);
			else if (keys.has(column.key)) errors.push(`${path}.key must be unique`);
			else keys.add(column.key);
			if (!COLUMN_KINDS.has(column.kind)) errors.push(`${path}.kind must be chars, time, or word`);
			if (typeof column.sourceField !== 'string' || !column.sourceField) errors.push(`${path}.sourceField must be a non-empty string`);
			if (column.kind === 'chars') {
				if (!Number.isInteger(column.unitCount) || column.unitCount < 1) errors.push(`${path}.unitCount must be a positive integer`);
				if (typeof column.charset !== 'string' || !column.charset) errors.push(`${path}.charset must be a non-empty string`);
			}
			if (column.presetKey !== undefined) {
				if (typeof column.presetKey !== 'string' || !column.presetKey) {
					errors.push(`${path}.presetKey must be a non-empty string`);
				} else {
					const presetsObj = (raw.presets && typeof raw.presets === 'object' && !Array.isArray(raw.presets)) ? raw.presets : null;
					if (!presetsObj || !Object.prototype.hasOwnProperty.call(presetsObj, column.presetKey)) {
						errors.push(`${path}.presetKey "${column.presetKey}" references non-existent preset`);
					}
				}
			}
			if (column.widthVar !== undefined && (typeof column.widthVar !== 'string' || !/^--[A-Za-z0-9-_]+$/.test(column.widthVar))) {
				errors.push(`${path}.widthVar must be a CSS custom property name`);
			}
			if (column.cssClass !== undefined && (typeof column.cssClass !== 'string' || (column.cssClass !== '' && !/^[A-Za-z0-9-_]+(\s+[A-Za-z0-9-_]+)*$/.test(column.cssClass)))) {
				errors.push(`${path}.cssClass must be a string of CSS class names`);
			}
			if (column.inlineStyle !== undefined && (typeof column.inlineStyle !== 'string' || /url\s*\(|expression\s*\(|javascript:|-moz-binding|behavior\s*:|<|>/i.test(column.inlineStyle))) {
				errors.push(`${path}.inlineStyle contains disallowed content`);
			}
		});
	}

	if (ui && typeof ui === 'object' && !Array.isArray(ui)) {
		if (ui.rows !== undefined && (!Number.isInteger(ui.rows) || ui.rows < 1)) errors.push('ui.rows must be a positive integer');
		if (ui.mode !== undefined && (typeof ui.mode !== 'string' || !ui.mode || /\s/.test(ui.mode))) errors.push('ui.mode must be a non-empty string without whitespace');
		if (ui.cascadeMs !== undefined && (!Number.isFinite(ui.cascadeMs) || ui.cascadeMs < 0)) errors.push('ui.cascadeMs must be a non-negative finite number');
		if (ui.flapAnimationMs !== undefined && (!Number.isFinite(ui.flapAnimationMs) || ui.flapAnimationMs <= 0)) errors.push('ui.flapAnimationMs must be a positive finite number');
		if (ui.refreshMs !== undefined && (!Number.isFinite(ui.refreshMs) || ui.refreshMs <= 0)) errors.push('ui.refreshMs must be a positive finite number');
		if (ui.hiddenColumns !== undefined) {
			if (!Array.isArray(ui.hiddenColumns) || ui.hiddenColumns.some(key => typeof key !== 'string')) {
				errors.push('ui.hiddenColumns must be an array of strings');
			} else {
				ui.hiddenColumns.forEach(hiddenKey => {
					if (!columnKeys.has(hiddenKey)) {
						errors.push(`ui.hiddenColumns contains unknown key "${hiddenKey}"`);
					}
				});
			}
		}
		if (ui.window !== undefined && (!ui.window || typeof ui.window !== 'object' || Array.isArray(ui.window))) errors.push('ui.window must be an object');
		if (ui.window?.strategy !== undefined && !WINDOW_STRATEGIES.has(ui.window.strategy)) errors.push('ui.window.strategy must be nextByTime or static');
		if (ui.window?.timeField !== undefined && (typeof ui.window.timeField !== 'string' || !ui.window.timeField)) errors.push('ui.window.timeField must be a non-empty string');
	}
	return { valid: errors.length === 0, errors };
}
