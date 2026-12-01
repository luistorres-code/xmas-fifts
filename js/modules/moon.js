import { $, el, listen } from "./utils.js";

export function initMoon() {
	const moon = $("#moon");
	if (!moon) return;

	const face = el("span", "moon__face");
	const zzz = el("span", "moon__zzz");
	zzz.append(el("span", "", "z"), el("span", "", "z"), el("span", "", "z"));
	face.append(el("span", "moon__eye"), el("span", "moon__eye moon__eye--r"), el("span", "moon__mouth"), zzz);
	face.setAttribute("aria-hidden", "true");
	moon.append(face);

	let blushTimer;
	moon.addEventListener("click", () => {
		moon.classList.add("is-blushing");
		clearTimeout(blushTimer);
		blushTimer = setTimeout(() => moon.classList.remove("is-blushing"), 1800);
	});

	const awake = { santa: false, finale: false, music: false };
	const update = () => moon.classList.toggle("is-awake", awake.santa || awake.finale || awake.music);
	listen("santa:wave", (waving) => ((awake.santa = waving), update()));
	listen("finale", (active) => ((awake.finale = active), update()));
	listen("music", (playing) => ((awake.music = playing), update()));
}
