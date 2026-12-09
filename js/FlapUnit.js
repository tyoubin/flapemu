import { DEFAULT_BLANK_COLOR, DEFAULT_FLAP_ANIMATION_MS, FLAP_ANIMATION_FALLBACK_MS } from './config.js';
import { createPhysicalList, mergeIntoPhysicalList, physicalCardKey } from './data-logic.js';

const BLANK_MAIN = " ";

export class FlapUnit {
	constructor(parentElement, cssClass, type, fallbackMs = FLAP_ANIMATION_FALLBACK_MS, animationMs = DEFAULT_FLAP_ANIMATION_MS, unitIndex = 0) {
		this.element = document.createElement('div');
		this.element.className = `flap-unit ${cssClass}`;
		this.unitIndex = unitIndex;
		this.element.style.setProperty('--unit-index', String(unitIndex));
		this.fallbackMs = fallbackMs;
		this.animationMs = animationMs;
		this.type = type;
		this.pointer = 0;
		this.targetPointer = 0;
		this.isAnimating = false;
		this.physicalList = [];
		this.wordIndexMap = null;
		this.wordMainIndexMap = null;
		this._disposed = false;
		this._fallbackTimeout = null;
		this._finishHandler = null;
		this.reducedMotion = typeof window !== 'undefined' && typeof window.matchMedia === 'function'
			? window.matchMedia('(prefers-reduced-motion: reduce)').matches
			: false;

		this.element.innerHTML = `
            <div class="top"><div class="card-content"></div></div><div class="bottom"><div class="card-content"></div></div>
            <div class="flap front"><div class="card-content"></div></div><div class="flap back"><div class="card-content"></div></div>
        `;
		this.topContent = this.element.querySelector('.top .card-content');
		this.bottomContent = this.element.querySelector('.bottom .card-content');
		this.frontContent = this.element.querySelector('.flap.front .card-content');
		this.backContent = this.element.querySelector('.flap.back .card-content');
		this.backFlap = this.element.querySelector('.flap.back');
		parentElement.appendChild(this.element);
	}

	blankCardColor() {
		return (this.blankData && this.blankData.color) || DEFAULT_BLANK_COLOR;
	}

	renderTo(container, data) {
		const blankColor = this.blankCardColor();
		if (data.color && data.color !== blankColor) {
			container.style.backgroundColor = data.color;
		} else {
			container.style.backgroundColor = "";
		}

		if (data.textColor) {
			container.style.color = data.textColor;
			if (data.textColor === "#000000" || data.textColor === "#000") {
				container.style.textShadow = "none";
			} else {
				container.style.textShadow = "";
			}
		} else {
			container.style.color = "";
			container.style.textShadow = "";
		}

		if (this.type === 'char') {
			container.innerHTML = '';
			container.textContent = data;
		} else {
			// Reuse the persistent main/alt nodes instead of rebuilding them
			// on every animation step (four containers per step per unit).
			let mainDiv = container.querySelector('.main-text');
			let altDiv = container.querySelector('.alt-text');
			if (!mainDiv || !altDiv) {
				container.innerHTML = '';
				mainDiv = document.createElement('div');
				mainDiv.className = 'main-text';
				altDiv = document.createElement('div');
				altDiv.className = 'alt-text';
				container.appendChild(mainDiv);
				container.appendChild(altDiv);
			}
			mainDiv.textContent = data.main ?? '';
			altDiv.textContent = data.alt ?? '';

			if (data.textColor) {
				altDiv.style.color = data.textColor;
				altDiv.style.opacity = (data.textColor === "#000000" || data.textColor === "#000") ? "0.7" : "";
			} else {
				altDiv.style.color = "";
				altDiv.style.opacity = "";
			}

			const leftAligned = this.type === 'word' && this.textAlign === 'left';
			mainDiv.style.justifyContent = leftAligned ? 'flex-start' : '';
			mainDiv.style.paddingLeft = leftAligned ? '15px' : '';
			altDiv.style.justifyContent = leftAligned ? 'flex-start' : '';
			altDiv.style.paddingLeft = leftAligned ? '15px' : '';
		}
	}

	rebuildWordIndexMap() {
		if (this.type !== 'word') return;

		this.wordIndexMap = new Map();
		this.wordMainIndexMap = new Map();
		this.physicalList.forEach((item, idx) => {
			const main = (item && item.main) ? item.main : BLANK_MAIN;
			const key = physicalCardKey(item);
			if (!this.wordIndexMap.has(key)) {
				this.wordIndexMap.set(key, idx);
			}
			if (!this.wordMainIndexMap.has(main)) {
				this.wordMainIndexMap.set(main, idx);
			}
		});
	}

	setTarget(val) {
		let nextIndex = 0;

		if (this.type === 'char') {
			val = val.toString();
			nextIndex = this.physicalList.indexOf(val);
			if (nextIndex === -1) nextIndex = 0;
		} else {
			const targetMain = (val && val.main) ? val.main : BLANK_MAIN;

			if (targetMain === BLANK_MAIN || targetMain === "") {
				nextIndex = 0;
			} else {
				const blank = this.blankData || {};
				const exactKey = physicalCardKey({
					main: targetMain,
					alt: val?.alt ?? '',
					color: val?.color || blank.color || '',
					textColor: val?.textColor || blank.textColor || ''
				});
				if (this.wordIndexMap && this.wordIndexMap.has(exactKey)) {
					nextIndex = this.wordIndexMap.get(exactKey);
				} else if (this.wordMainIndexMap && this.wordMainIndexMap.has(targetMain)) {
					// Fall back to the first card with this main text (e.g. a
					// target without colorFields matching a colored preset).
					nextIndex = this.wordMainIndexMap.get(targetMain);
				} else {
					nextIndex = this.physicalList.findIndex(item => item.main === targetMain);
				}
				if (nextIndex === -1) {
					console.warn(`[FlapUnit] Target '${targetMain}' not found in physical list. Defaulting to blank.`);
					nextIndex = 0;
				}
			}
		}

		this.targetPointer = nextIndex;
		if (this.pointer !== this.targetPointer && !this.isAnimating) {
			// One short, one-time offset when this unit starts a new traverse.
			// Re-applying a delay on every step would make long flips much slower.
			if (this.unitIndex) {
				this.element.style.setProperty('--flip-delay', `${this.unitIndex * 6}ms`);
			}
			this.step();
		}
	}

	dispose() {
		this._disposed = true;
		if (this._fallbackTimeout !== null) {
			clearTimeout(this._fallbackTimeout);
			this._fallbackTimeout = null;
		}
		if (this._finishHandler && this.backFlap) {
			this.backFlap.removeEventListener('animationend', this._finishHandler);
		}
		this._finishHandler = null;
		this.isAnimating = false;
		this.element.classList.remove('flipping');
	}

	step() {
		if (this._disposed) return;
		if (this.pointer === this.targetPointer) {
			this.isAnimating = false;
			return;
		}

		let currentData = this.physicalList[this.pointer];
		this.pointer = (this.pointer + 1) % this.physicalList.length;
		let nextData = this.physicalList[this.pointer];

		// Long traversals ratchet quickly, then slow down near the target.
		// The board still rotates in one direction only, like real hardware.
		const remaining = (this.targetPointer - this.pointer + this.physicalList.length) % this.physicalList.length;
		if (remaining > 8 && !this.reducedMotion) {
			const fastMs = Math.max(40, this.animationMs * 0.35);
			this.element.style.setProperty('--flap-speed', `${fastMs / 1000}s`);
		}

		this.element.classList.remove('flipping');
		void this.element.offsetWidth;

		this.isAnimating = true;

		this.renderTo(this.topContent, nextData);
		this.renderTo(this.bottomContent, currentData);
		this.renderTo(this.frontContent, currentData);
		this.renderTo(this.backContent, nextData);

		this.element.classList.add('flipping');

		let finished = false;

		const onAnimationFinish = (e) => {
			if (finished || this._disposed) return;
			if (e && e.animationName && e.animationName !== 'flip-down-back') return;

			finished = true;
			this._finishHandler = null;
			if (this.backFlap) this.backFlap.removeEventListener('animationend', onAnimationFinish);
			if (this._fallbackTimeout !== null) {
				clearTimeout(this._fallbackTimeout);
				this._fallbackTimeout = null;
			}
			this.element.style.removeProperty('--flap-speed');
			this.element.style.removeProperty('--flip-delay');

			this.element.classList.remove('flipping');
			this.renderTo(this.frontContent, nextData);
			this.renderTo(this.bottomContent, nextData);

			if (this.pointer !== this.targetPointer) {
				requestAnimationFrame(() => { if (!this._disposed) this.step(); });
			} else {
				this.isAnimating = false;
			}
		};
		this._finishHandler = onAnimationFinish;

		if (this.backFlap) {
			this.backFlap.addEventListener('animationend', onAnimationFinish);
		} else {
			onAnimationFinish();
			return;
		}

		this._fallbackTimeout = setTimeout(onAnimationFinish, this.fallbackMs);
	}
}

export class CharFlap extends FlapUnit {
	constructor(parent, chars, capacity, fallbackMs, animationMs, unitIndex) {
		super(parent, 'flap-char', 'char', fallbackMs, animationMs, unitIndex);
		// Spread iterates code points, so surrogate-pair characters in a
		// charset stay intact instead of splitting into lone surrogates.
		let list = [...(chars || '')];
		if (!list.includes(" ")) list.unshift(" ");
		while (list.length < capacity) list.push(" ");
		this.physicalList = list;
		this.renderTo(this.topContent, this.physicalList[0]);
		this.renderTo(this.bottomContent, this.physicalList[0]);
	}
}

export class WordFlap extends FlapUnit {
	constructor(parent, presetList, actualList, capacity, blankData, textAlign, fallbackMs, animationMs, unitIndex) {
		super(parent, 'flap-word', 'word', fallbackMs, animationMs, unitIndex);
		this.blankData = blankData;
		this.textAlign = textAlign || 'center';
		this.physicalList = createPhysicalList(presetList, actualList, capacity, blankData);
		this.rebuildWordIndexMap();
		this.renderTo(this.topContent, this.physicalList[0]);
		this.renderTo(this.bottomContent, this.physicalList[0]);
	}

	updateList(presetList, actualList, capacity) {
		const protectedIndices = new Set([this.pointer, this.targetPointer]);
		mergeIntoPhysicalList(this.physicalList, presetList, actualList, capacity, this.blankData, protectedIndices);
		this.rebuildWordIndexMap();
	}
}
