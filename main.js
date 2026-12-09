import { mountBoard, normalizeBoardConfig } from './js/index.js';

const DEFAULT_REFRESH_MS = 30000;
const MIN_REFRESH_MS = 5000;
const MAX_REFRESH_MS = 300000;
const FETCH_TIMEOUT_MS = 10000;

let boardInstance = null;
let isFetchRunning = false;
let refreshTimerId = null;
let storedStatus = null;
let refreshIntervalMs = DEFAULT_REFRESH_MS;

function clampRefreshMs(value) {
	const n = Number(value);
	if (!Number.isFinite(n)) return DEFAULT_REFRESH_MS;
	return Math.min(Math.max(n, MIN_REFRESH_MS), MAX_REFRESH_MS);
}

function getDataSource() {
	const t = new URLSearchParams(window.location.search).get('t');
	const name = !t ? 'demo' : /^[a-zA-Z0-9_-]+$/.test(t) ? t : null;
	return { dataSource: `./timetable/${name || 'demo'}.json`, invalidQuery: name === null };
}

async function fetchData() {
	try {
		const board = document.getElementById('board');
		const statusEl = document.getElementById('system-status');

		const urlParams = getDataSource();
		if (urlParams.invalidQuery) {
			throw new Error("Invalid timetable query parameter 't'.");
		}
		console.log(`[System] Fetching ${urlParams.dataSource}...`);
		const controller = new AbortController();
		const timeoutId = setTimeout(() => controller.abort(), FETCH_TIMEOUT_MS);
		let json;
		try {
			const response = await fetch(urlParams.dataSource, { cache: "no-store", signal: controller.signal });
			if (!response.ok) throw new Error("API Network response was not ok");
			json = await response.json();
		} finally {
			clearTimeout(timeoutId);
		}

		const config = normalizeBoardConfig(json);
		storedStatus = (config.ui && config.ui.errorMessage) || null;
		const previousRefreshMs = refreshIntervalMs;
		refreshIntervalMs = clampRefreshMs(config.ui && config.ui.refreshMs);

		if (!boardInstance) {
			console.log("[System] Initializing Board...");
			boardInstance = mountBoard(board, config);
		} else {
			boardInstance.updateBoard(config.presets, config.rows);
		}

		// Only clear the error state once fresh data is actually on screen,
		// so a slow failing refresh does not flicker the overlay away.
		if (board) board.classList.remove('board-error');
		if (statusEl) statusEl.replaceChildren();
		if (refreshIntervalMs !== previousRefreshMs && refreshTimerId !== null) {
			startAutoRefresh();
		}
	} catch (e) {
		console.error("Error fetching data:", e);
		const board = document.getElementById('board');
		const statusEl = document.getElementById('system-status');
		if (board) board.classList.add('board-error');
		const st = storedStatus;
		if (statusEl) {
			const statusText = document.createElement('div');
			statusText.className = 'status-text status-error';

			const main = document.createElement('div');
			main.className = 'status-main';
			main.textContent = (st && st.main) || 'ただいま調整中 / System Adjustment';

			const description = document.createElement('div');
			description.className = 'status-description';
			if (st && st.description) {
				description.textContent = st.description;
			} else {
				description.appendChild(document.createTextNode('表示の更新を停止しています。アナウンスにご注意ください。'));
				description.appendChild(document.createElement('br'));
				description.appendChild(document.createTextNode('Display update paused. Please refer to announcements.'));
			}

			statusText.appendChild(main);
			statusText.appendChild(description);
			statusEl.replaceChildren(statusText);
		}
	}
}

async function requestFetch(trigger = 'manual') {
	if (isFetchRunning) {
		console.log(`[Auto-Update] Skip (${trigger}) - previous fetch cycle is still running.`);
		return;
	}

	isFetchRunning = true;
	try {
		await fetchData();
	} finally {
		isFetchRunning = false;
	}
}

function stopAutoRefresh() {
	if (refreshTimerId !== null) {
		clearInterval(refreshTimerId);
		refreshTimerId = null;
	}
}

function startAutoRefresh() {
	stopAutoRefresh();

	if (document.visibilityState === 'hidden') {
		console.log('[Auto-Update] Polling paused (tab hidden).');
		return;
	}

	console.log(`[Auto-Update] Interval ${refreshIntervalMs}ms`);
	refreshTimerId = setInterval(() => {
		console.log('[Auto-Update] Fetching...');
		requestFetch('interval');
	}, refreshIntervalMs);
}

function handleVisibilityChange() {
	if (document.visibilityState === 'hidden') {
		stopAutoRefresh();
		return;
	}

	requestFetch('visibility-resume');
	startAutoRefresh();
}

window.addEventListener('load', () => {
	requestFetch('initial').then(() => {
		startAutoRefresh();
	});

	document.addEventListener('visibilitychange', handleVisibilityChange);
});
