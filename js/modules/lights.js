import { $, el, readStorage, writeStorage } from "./utils.js";

const LIGHTS_KEY = "xmasGifts.lightsOn";

export function initLights() {
	const hero = $(".hero");
	if (!hero) return;
	const strand = el("div", "lights");
	strand.setAttribute("aria-hidden", "true");
	hero.prepend(strand);

	const render = () => {
		const spacing = parseFloat(getComputedStyle(strand).getPropertyValue("--spacing")) || 64;
		const count = Math.ceil(strand.clientWidth / spacing);
		if (strand.childElementCount === count) return;
		strand.replaceChildren(
			...Array.from({ length: count }, (_, i) => {
				const bulb = el("span", "bulb");
				bulb.style.setProperty("--n", String(i));
				return bulb;
			}),
		);
	};
	new ResizeObserver(render).observe(strand);
}

export function initLightsToggle() {
	const button = $("#lightsToggle");
	if (!button) return;

	let on = readStorage(LIGHTS_KEY, true) !== false;
	const apply = () => {
		document.documentElement.classList.toggle("lights-off", !on);
		button.setAttribute("aria-pressed", String(on));
	};
	apply();

	button.addEventListener("click", () => {
		on = !on;
		apply();
		writeStorage(LIGHTS_KEY, on);
	});
}
