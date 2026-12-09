import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

class MockStyle {
	constructor() { this._props = new Map(); }
	setProperty(k, v) { this._props.set(k, String(v)); }
	removeProperty(k) { this._props.delete(k); }
	getPropertyValue(k) { return this._props.get(k) ?? ''; }
}

class MockElement {
	constructor() {
		this.children = [];
		this.className = '';
		this.style = new MockStyle();
		this.offsetWidth = 0;
		this._text = '';
		this._innerHTML = '';
		this._qs = new Map();
		this._listeners = new Map();
		const classes = new Set();
		this.classList = {
			add: (...cs) => cs.forEach(c => classes.add(c)),
			remove: (...cs) => cs.forEach(c => classes.delete(c)),
			contains: (c) => classes.has(c)
		};
	}
	get innerHTML() { return this._innerHTML; }
	set innerHTML(v) {
		this._innerHTML = v;
		if (v === '') this.children = [];
	}
	get textContent() { return this._text; }
	set textContent(v) {
		this._text = v;
		if (v === '') this.children = [];
	}
	appendChild(child) { this.children.push(child); return child; }
	querySelector(sel) {
		if (!this._qs.has(sel)) this._qs.set(sel, new MockElement());
		return this._qs.get(sel);
	}
	querySelectorAll(sel) {
		const wanted = sel.split(',').map(s => s.trim().replace(/^\./, ''));
		return this.children.filter(c => c.className.split(/\s+/).some(cls => wanted.includes(cls)));
	}
	addEventListener(type, fn) {
		if (!this._listeners.has(type)) this._listeners.set(type, []);
		this._listeners.get(type).push(fn);
	}
	removeEventListener(type, fn) {
		const list = this._listeners.get(type) || [];
		this._listeners.set(type, list.filter(f => f !== fn));
	}
	dispatch(type, event) {
		for (const fn of [...(this._listeners.get(type) || [])]) fn(event);
	}
}

const rafQueue = [];
global.document = { createElement: () => new MockElement() };
global.requestAnimationFrame = (cb) => { rafQueue.push(cb); return rafQueue.length; };

function flushAnimationFrames() {
	while (rafQueue.length) rafQueue.shift()();
}

beforeEach(() => { rafQueue.length = 0; });

const { WordFlap, CharFlap } = await import('../js/FlapUnit.js');

describe('FlapUnit animation stepping', () => {
	it('keeps surrogate-pair charset characters intact', () => {
		const parent = new MockElement();
		const unit = new CharFlap(parent, ' 😀x', 10, 1000, 150, 0);
		assert.equal(unit.physicalList[1], '😀');
		assert.equal(unit.physicalList[2], 'x');
		unit.dispose();
	});
	it('advances one card per animationend until the target', () => {
		const parent = new MockElement();
		const unit = new CharFlap(parent, ' AB', 10, 1000, 150, 0);
		unit.setTarget('B');
		assert.equal(unit.pointer, 1);
		assert.equal(unit.isAnimating, true);

		unit.backFlap.dispatch('animationend', { animationName: 'flip-down-back' });
		flushAnimationFrames();
		assert.equal(unit.pointer, 2);
		assert.equal(unit.isAnimating, true);

		unit.backFlap.dispatch('animationend', { animationName: 'flip-down-back' });
		flushAnimationFrames();
		assert.equal(unit.pointer, 2);
		assert.equal(unit.isAnimating, false);
	});

	it('reuses main/alt nodes across steps and resets inline styles', () => {
		const parent = new MockElement();
		const unit = new WordFlap(
			parent,
			[{ main: 'A', alt: 'a', textColor: '#000000' }],
			[{ main: 'B', alt: 'b' }],
			40, undefined, 'center', 1000, 150, 0
		);
		const mainNode = unit.topContent.querySelector('.main-text');
		const altNode = unit.topContent.querySelector('.alt-text');

		unit.setTarget({ main: 'B', alt: 'b' });
		assert.equal(unit.topContent.querySelector('.main-text'), mainNode);
		assert.equal(mainNode.textContent, 'A');
		assert.equal(altNode.style.opacity, '0.7');

		unit.backFlap.dispatch('animationend', { animationName: 'flip-down-back' });
		flushAnimationFrames();
		assert.equal(mainNode.textContent, 'B');
		assert.equal(altNode.style.opacity, '');
		unit.dispose();
	});

	it('dispose() stops a mid-flight flap and ignores late events', () => {
		const parent = new MockElement();
		const unit = new WordFlap(
			parent,
			[{ main: 'A', alt: 'a' }],
			[{ main: 'B', alt: 'b' }],
			40, undefined, 'center', 1000, 150, 0
		);
		unit.setTarget({ main: 'B', alt: 'b' });
		assert.equal(unit.isAnimating, true);
		const pointerAfterStep = unit.pointer;

		unit.dispose();
		assert.equal(unit.isAnimating, false);
		assert.equal(unit.element.classList.contains('flipping'), false);

		unit.backFlap.dispatch('animationend', { animationName: 'flip-down-back' });
		flushAnimationFrames();
		assert.equal(unit.pointer, pointerAfterStep);

		unit.setTarget({ main: 'A', alt: 'a' });
		assert.equal(unit.pointer, pointerAfterStep);
	});
});
