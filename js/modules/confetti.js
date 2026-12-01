export const CONFETTI_COLORS = ["#e63946", "#2a9d8f", "#ffd166", "#ffffff", "#3a86ff", "#06d6a0"];
export const GOLD_COLORS = ["#ffd166", "#ffb703", "#fff3b0"];

export function confetti(options) {
	if (typeof window.confetti !== "function") return;
	window.confetti({ zIndex: 1000, disableForReducedMotion: true, ...options });
}

export const originOf = (rect, fy = 0.5) => ({
	x: (rect.left + rect.width / 2) / window.innerWidth,
	y: (rect.top + rect.height * fy) / window.innerHeight,
});
