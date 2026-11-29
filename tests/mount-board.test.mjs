import assert from 'node:assert/strict';
import { mountBoard } from '../js/index.js';

class MockElement {
	constructor() {
		this.className = '';
		this.classList = {
			add: (c) => { this.className += ` ${c}`; },
			remove: (c) => { this.className = this.className.replace(c, ''); }
		};
		this.style = {
			setProperty: (k, v) => { this.style[k] = v; },
			removeProperty: (k) => { delete this.style[k]; }
		};
		this.children = [];
		this.innerHTML = '';
	}
	appendChild(child) {
		this.children.push(child);
		return child;
	}
	querySelector(selector) {
		return new MockElement();
	}
	querySelectorAll(selector) {
		return [];
	}
	addEventListener() {}
	removeEventListener() {}
}

global.document = {
	createElement: () => new MockElement()
};

global.requestAnimationFrame = (cb) => setTimeout(cb, 16);

function test_mountAndLifecycle() {
	const container = new MockElement();
	const config = {
		schema_version: 3,
		columns: [
			{ key: 'time', kind: 'time', sourceField: 'depart_time' },
			{ key: 'dest', kind: 'word', sourceField: 'destination', presetKey: 'dests', widthVar: '--col-dest-width' }
		],
		presets: {
			dests: [{ main: '東京', alt: 'TOKYO' }, { main: '大阪', alt: 'OSAKA' }]
		},
		rows: [
			{ depart_time: '09:00', destination: { main: '東京', alt: 'TOKYO' } }
		],
		ui: {
			rows: 2,
			mode: 'concourse',
			flapAnimationMs: 300
		}
	};

	const instance = mountBoard(container, config);
	assert.equal(typeof instance.updateBoard, 'function');
	assert.equal(typeof instance.destroyBoard, 'function');
	assert.ok(container.children.length > 0);

	// Test updateBoard
	instance.updateBoard({ dests: [{ main: '大阪', alt: 'OSAKA' }] }, [
		{ depart_time: '10:00', destination: { main: '大阪', alt: 'OSAKA' } }
	]);

	// Test destroyBoard
	instance.destroyBoard();
	assert.equal(container.innerHTML, '');

	console.log('mountBoard lifecycle tests passed');
}

function test_updateBoardRecomputesDynamicWidths() {
	const container = new MockElement();
	const config = {
		columns: [
			{ key: 'dest', kind: 'word', sourceField: 'destination', presetKey: 'dests', widthVar: '--col-dest-width', minChars: 4 }
		],
		presets: { dests: [{ main: '東京' }] },
		rows: [{ destination: { main: '東京' } }],
		ui: { rows: 1 }
	};

	const instance = mountBoard(container, config);
	const initialWidth = parseInt(container.style['--col-dest-width'], 10);
	instance.updateBoard(
		{ dests: [{ main: 'ローカル' }] },
		[{ destination: { main: 'Narita Airport Terminal 1' } }]
	);
	const updatedWidth = parseInt(container.style['--col-dest-width'], 10);
	assert.ok(updatedWidth > initialWidth, `expected wider column after update, got ${initialWidth} -> ${updatedWidth}`);
	instance.destroyBoard();
	assert.equal(container.style['--col-dest-width'], undefined);
	console.log('updateBoard recalculates dynamic column widths');
}

function test_errorGuards() {
	const container = new MockElement();
	const validConfig = { columns: [{ key: 't', kind: 'time', sourceField: 't' }], ui: { rows: 2 } };

	assert.throws(() => mountBoard(null, validConfig), /valid DOM container/);
	assert.throws(() => mountBoard(undefined, validConfig), /valid DOM container/);
	assert.throws(() => mountBoard(container, null), /board configuration object/);
	assert.throws(() => mountBoard(container, 'bad'), /board configuration object/);
	assert.throws(
		() => mountBoard(container, { columns: [{ key: 'x', kind: 'chars', sourceField: 'x' }] }),
		/positive integer unitCount/
	);
	assert.throws(
		() => mountBoard(container, { columns: [{ key: 'x', kind: 'chars', sourceField: 'x', unitCount: 3 }] }),
		/non-empty charset/
	);

	console.log('mountBoard error guards passed');
}

function test_cssCustomProperties() {
	const container = new MockElement();
	const config = {
		columns: [{ key: 't', kind: 'time', sourceField: 't' }],
		ui: {
			rows: 2,
			fontFamily: 'serif',
			borderRadius: '12px',
			borderColor: '#333',
			boardBg: '#000',
			headerFontFamily: 'sans-serif'
		}
	};

	const instance = mountBoard(container, config);
	assert.equal(container.style['--board-font-family'], 'serif');
	assert.equal(container.style['--board-radius'], '12px');
	assert.equal(container.style['--board-border-color'], '#333');
	assert.equal(container.style['--board-bg'], '#000');
	assert.equal(container.style['--board-header-font-family'], 'sans-serif');
	instance.destroyBoard();
	assert.equal(container.style['--board-font-family'], undefined);
	assert.equal(container.style['--board-radius'], undefined);
	assert.equal(container.style['--board-border-color'], undefined);
	assert.equal(container.style['--board-bg'], undefined);
	assert.equal(container.style['--board-header-font-family'], undefined);
	console.log('mountBoard CSS custom properties passed');
}

test_mountAndLifecycle();
test_updateBoardRecomputesDynamicWidths();
test_errorGuards();
test_cssCustomProperties();
