export const DEFAULT_BLANK_COLOR = "#202020";
export const DEFAULT_BLANK_TEXT_COLOR = "#f5f5f5";

export function makeBlankData(blankColor, blankTextColor) {
	return {
		main: " ",
		alt: " ",
		color: blankColor || DEFAULT_BLANK_COLOR,
		textColor: blankTextColor || DEFAULT_BLANK_TEXT_COLOR
	};
}

export const FLAP_ANIMATION_FALLBACK_MS = 1000;
export const DEFAULT_FLAP_ANIMATION_MS = 150;

/**
 * Safety net for `animationend`. It must outlast the slowest configured flap
 * speed, otherwise the fallback fires mid-animation and the card snaps.
 */
export function flapFallbackMs(animationMs) {
	const ms = Number(animationMs) || DEFAULT_FLAP_ANIMATION_MS;
	return Math.max(FLAP_ANIMATION_FALLBACK_MS, ms * 1.5);
}
// Pixel width per visual character at the default --local-font size
// (30px, see style.css :root). flapemu.js scales this when a host
// configures a different mainFontSize/charWidth via ui.
export const LAYOUT_WIDTH_MULTIPLIER = 32;
export const LAYOUT_BASE_FONT_PX = 30;
export const LAYOUT_WIDTH_PADDING = 20;

export const WORD_CAPACITY_CONFIG = {
	blankCards: 15,
	min: 40,
	max: 80
};