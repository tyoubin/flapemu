import { describe, it } from 'node:test';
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
	querySelector() {
		return new MockElement();
	}
	querySelectorAll() {
		return [];
	}
	addEventListener() {}
	removeEventListener() {}
}

global.document = {
	createElement: () => new MockElement()
};

global.requestAnimationFrame = (cb) => setTimeout(cb, 16);

describe('mountBoard', () => {
	it('mounts, updates, and destroys a board', () => {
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
			ui: { rows: 2, mode: 'concourse', flapAnimationMs: 300 }
		};

		const instance = mountBoard(container, config);
		assert.equal(typeof instance.updateBoard, 'function');
		assert.equal(typeof instance.destroyBoard, 'function');
		assert.ok(container.children.length > 0);

		instance.updateBoard({ dests: [{ main: '大阪', alt: 'OSAKA' }] }, [
			{ depart_time: '10:00', destination: { main: '大阪', alt: 'OSAKA' } }
		]);

		instance.destroyBoard();
		assert.equal(container.innerHTML, '');
	});

	it('rejects updates after destroy and tolerates double destroy', () => {
		const container = new MockElement();
		const instance = mountBoard(container, {
			columns: [{ key: 't', kind: 'time', sourceField: 't' }],
			ui: { rows: 1 }
		});
		instance.destroyBoard();
		assert.doesNotThrow(() => instance.destroyBoard());
		assert.throws(() => instance.updateBoard({}, []), /destroyed board/);
	});

	it('recomputes dynamic column widths on update', () => {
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
	});

	it('scales dynamic column widths with mainFontSize', () => {
		const make = (ui) => {
			const container = new MockElement();
			const instance = mountBoard(container, {
				columns: [{ key: 'dest', kind: 'word', sourceField: 'destination', presetKey: 'dests', widthVar: '--col-dest-width', minChars: 4 }],
				presets: { dests: [{ main: '東京' }] },
				rows: [{ destination: { main: '東京' } }],
				ui
			});
			const width = parseInt(container.style['--col-dest-width'], 10);
			instance.destroyBoard();
			return width;
		};
		const base = make({ rows: 1 });
		const doubled = make({ rows: 1, mainFontSize: '60px' });
		assert.equal(base, Math.ceil(4 * 32 + 20));
		assert.equal(doubled, Math.ceil(4 * 64 + 20));
	});

	it('throws early for invalid containers and configs', () => {
		const container = new MockElement();
		const validConfig = { columns: [{ key: 't', kind: 'time', sourceField: 't' }], ui: { rows: 2 } };

		assert.throws(() => mountBoard(null, validConfig), /valid DOM container/);
		assert.throws(() => mountBoard(undefined, validConfig), /valid DOM container/);
		assert.throws(() => mountBoard(container, null), /board configuration object/);
		assert.throws(() => mountBoard(container, 'bad'), /board configuration object/);
		assert.throws(
			() => mountBoard(container, { columns: [{ key: 'x', kind: 'chars', sourceField: 'x' }] }),
			/unitCount must be a positive integer/
		);
		assert.throws(
			() => mountBoard(container, { columns: [{ key: 'x', kind: 'chars', sourceField: 'x', unitCount: 3 }] }),
			/charset must be a non-empty string/
		);
		assert.throws(
			() => mountBoard(container, { columns: [null] }),
			/columns\[0\] must be an object/
		);
		assert.throws(
			() => mountBoard(container, { columns: [{ key: 'x', kind: 'mystery', sourceField: 'x' }] }),
			/kind must be chars, time, or word/
		);
		assert.throws(
			() => mountBoard(container, { columns: [{ key: 'x', kind: 'word', sourceField: 'd', presetKey: 'missing' }] }),
			/references non-existent preset/
		);
		assert.throws(
			() => mountBoard(container, { columns: [{ key: 'x', kind: 'time', sourceField: 't' }], ui: { rows: 0 } }),
			/ui\.rows must be a positive integer/
		);
	});

	it('sets and clears CSS custom properties', () => {
		const container = new MockElement();
		const config = {
			columns: [{ key: 't', kind: 'time', sourceField: 't' }],
			ui: {
				rows: 2,
				wordHeight: '72px',
				fontFamily: 'serif',
				borderRadius: '12px',
				borderColor: '#333',
				boardBg: '#000',
				headerFontFamily: 'sans-serif'
			}
		};

		const instance = mountBoard(container, config);
		assert.equal(container.style['--word-height'], '72px');
		assert.equal(container.style['--board-font-family'], 'serif');
		assert.equal(container.style['--board-radius'], '12px');
		assert.equal(container.style['--board-border-color'], '#333');
		assert.equal(container.style['--board-bg'], '#000');
		assert.equal(container.style['--board-header-font-family'], 'sans-serif');

		instance.destroyBoard();
		assert.equal(container.style['--word-height'], undefined);
		assert.equal(container.style['--board-font-family'], undefined);
		assert.equal(container.style['--board-radius'], undefined);
		assert.equal(container.style['--board-border-color'], undefined);
		assert.equal(container.style['--board-bg'], undefined);
		assert.equal(container.style['--board-header-font-family'], undefined);
	});
});
