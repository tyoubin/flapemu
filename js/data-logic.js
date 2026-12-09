import { makeBlankData, DEFAULT_BLANK_COLOR, DEFAULT_BLANK_TEXT_COLOR } from './config.js';

/**
 * Identity of a physical card. Cards sharing the same main text but
 * differing in alt text or colors (see column colorFields) are distinct
 * cards, so per-row colors are preserved instead of first-wins dedup.
 */
export function physicalCardKey(item) {
	return JSON.stringify([item?.main ?? '', item?.alt ?? '', item?.color ?? '', item?.textColor ?? '']);
}

function normalizeCard(item, BLANK) {
	return {
		main: item.main,
		alt: item.alt,
		color: item.color || BLANK.color,
		textColor: item.textColor || BLANK.textColor
	};
}

function isCardItem(item) {
	return item && typeof item.main === 'string' && item.main.trim() !== '';
}

/**
 * Create Physical List
 * Merges Presets + Actual Schedule Items + Blanks
 * Ensures uniqueness and maintains order (Presets first, then new schedule items)
 */
export function createPhysicalList(presetList, actualList, capacity, blankData) {
	const BLANK = blankData || makeBlankData(DEFAULT_BLANK_COLOR, DEFAULT_BLANK_TEXT_COLOR);
	const seenKeys = new Set([physicalCardKey(BLANK)]); // Index 0 is always blank
	let list = [{ ...BLANK }];

	// Helper to process and append items
	const processItems = (sourceArray) => {
		if (!Array.isArray(sourceArray)) return;
		sourceArray.forEach(item => {
			if (!isCardItem(item)) return;
			const card = normalizeCard(item, BLANK);
			const key = physicalCardKey(card);
			if (!seenKeys.has(key)) {
				seenKeys.add(key);
				list.push(card);
			}
		});
	};

	// 1. Load Presets
	processItems(presetList);

	// 2. Load Actuals
	processItems(actualList);

	// 3. Fill remaining capacity with blank cards
	while (list.length < capacity) {
		list.push({ ...BLANK });
	}

	return list.slice(0, capacity);
}

/**
 * Merge Into Physical List
 * Updates an existing list with new items, using available blank slots
 */
export function mergeIntoPhysicalList(currentList, presetList, actualList, capacity, blankData, protectedIndices = new Set()) {
	const BLANK = blankData || makeBlankData(DEFAULT_BLANK_COLOR, DEFAULT_BLANK_TEXT_COLOR);
	const existingKeys = new Set(currentList.map(i => physicalCardKey(i)));
	// Cards in the incoming data are never eviction candidates; when the
	// spool is full a new card replaces the last stale card instead of
	// being silently dropped (which would strand long-running boards on
	// blank for newly appearing destinations).
	const incomingKeys = new Set();
	[presetList, actualList].forEach((source) => {
		if (!Array.isArray(source)) return;
		source.forEach((item) => {
			if (isCardItem(item)) incomingKeys.add(physicalCardKey(normalizeCard(item, BLANK)));
		});
	});

	const tryAddItem = (item) => {
		if (!isCardItem(item)) return;
		const card = normalizeCard(item, BLANK);
		const key = physicalCardKey(card);
		if (existingKeys.has(key)) return;
		// Index 0 is the permanent blank home and must never be replaced.
		let slotIndex = currentList.findIndex((i, idx) => idx > 0 && i.main === BLANK.main);

		if (slotIndex !== -1) {
			currentList[slotIndex] = card;
			existingKeys.add(key);
		} else if (currentList.length < capacity) {
			currentList.push(card);
			existingKeys.add(key);
		} else {
			for (let idx = currentList.length - 1; idx > 0; idx--) {
				if (protectedIndices.has(idx)) continue;
				const oldKey = physicalCardKey(currentList[idx]);
				if (incomingKeys.has(oldKey)) continue;
				existingKeys.delete(oldKey);
				currentList[idx] = card;
				existingKeys.add(key);
				break;
			}
		}
	};

	if (presetList) presetList.forEach(tryAddItem);
	if (actualList) actualList.forEach(tryAddItem);

	while (currentList.length < capacity) {
		currentList.push({ ...BLANK });
	}
}
