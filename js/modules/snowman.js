import { $, el, listen, loadSvg, reduceMotion } from "./utils.js";

const SNOWMAN_SVG_URL = "./img/snowman.svg";
const CAMEO_MS = 2200;

export async function initSnowman() {
	const hero = $(".hero");
	if (!hero) return;

	let svg;
	try {
		svg = await loadSvg(SNOWMAN_SVG_URL);
	} catch (err) {
		console.warn(err);
		return;
	}

	const hill = el("div", "snowman");
	hill.setAttribute("aria-hidden", "true");
	hill.append(svg);
	hero.append(hill);

	const cameo = el("div", "snowman snowman--cameo");
	cameo.setAttribute("aria-hidden", "true");
	cameo.append(svg.cloneNode(true));
	document.body.append(cameo);

	listen("santa:wave", (waving) => hill.classList.toggle("is-waving", waving));
	listen("finale", (active) => hill.classList.toggle("is-celebrating", active));

	let cameoTimer;
	listen("gift:revealed", () => {
		if (reduceMotion.matches) return;
		cameo.classList.add("is-visible", "is-celebrating");
		clearTimeout(cameoTimer);
		cameoTimer = setTimeout(() => cameo.classList.remove("is-visible", "is-celebrating"), CAMEO_MS);
	});
}
