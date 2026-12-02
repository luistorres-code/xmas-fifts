import { confetti, originOf } from "./confetti.js";
import { $, el, emit, listen, loadSvg, readStorage, reduceMotion, sleep, writeStorage } from "./utils.js";

const CAT_SVG_URL = "./img/cat.svg";
const FOUND_KEY = "xmasGifts.catFound";
const PEEK = { first: 12000, min: 25000, max: 45000, show: 3000 };
const NAP_MS = 210000;
const MEOWS = ["¡Miau!", "¡Miau, miau!", "Prrr…", "¿Miau?"];

export const isCatFound = () => readStorage(FOUND_KEY, false) === true;

export async function initCat() {
	const hero = $(".hero");
	const moon = $("#moon");
	if (!hero) return;

	let svg;
	try {
		svg = await loadSvg(CAT_SVG_URL);
	} catch (err) {
		console.warn(err);
		return;
	}
	svg.setAttribute("aria-hidden", "true");

	const cat = el("button", "cat");
	cat.type = "button";
	cat.setAttribute("aria-label", "Gatito");
	const bubble = el("span", "cat__bubble");
	cat.append(svg, bubble);
	hero.append(cat);

	if (moon) {
		const napper = el("span", "moon__cat");
		napper.setAttribute("aria-hidden", "true");
		napper.append(svg.cloneNode(true));
		moon.append(napper);
	}

	let found = isCatFound();
	let heroVisible = true;
	new IntersectionObserver(([entry]) => (heroVisible = entry.isIntersecting)).observe(hero);

	let talkTimer;
	const say = (text) => {
		bubble.textContent = text;
		cat.classList.add("is-talking");
		clearTimeout(talkTimer);
		talkTimer = setTimeout(() => cat.classList.remove("is-talking"), 1600);
	};

	const heart = window.confetti?.shapeFromPath?.({
		path: "M167 72c19,-38 37,-56 75,-56 42,0 76,33 76,75 0,76 -76,151 -151,227 -76,-76 -151,-151 -151,-227 0,-42 33,-75 75,-75 38,0 57,18 76,56z",
	});
	const hearts = () =>
		confetti({
			particleCount: 10,
			spread: 55,
			startVelocity: 14,
			gravity: 0.5,
			scalar: 1.1,
			ticks: 110,
			origin: originOf(cat.getBoundingClientRect(), 0.1),
			colors: ["#ff6b8b", "#ff9eb5", "#e63946"],
			shapes: heart ? [heart] : ["circle"],
		});

	// Salto en arco desde un punto de la pantalla hasta donde quedó el gato.
	const jumpFrom = ({ x, y }) => {
		if (reduceMotion.matches) return Promise.resolve();
		const end = cat.getBoundingClientRect();
		const dx = x - (end.left + end.width / 2);
		const dy = y - (end.top + end.height / 2);
		return cat.animate(
			[
				{ transform: `translate(${dx}px, ${dy}px) scale(0.8)` },
				{ transform: `translate(${dx / 2}px, ${Math.min(dy, 0) - 70}px) scale(1.05)`, offset: 0.5 },
				{ transform: "translate(0px, 0px) scale(1.15, 0.85)", offset: 0.88 },
				{ transform: "none" },
			],
			{ duration: 900, easing: "ease-in-out" },
		).finished;
	};

	const goNap = async () => {
		if (!moon) return;
		if (!reduceMotion.matches) {
			const m = moon.getBoundingClientRect();
			const c = cat.getBoundingClientRect();
			const dx = m.left + m.width * 0.3 - (c.left + c.width / 2);
			const dy = m.top - (c.top + c.height * 0.8);
			await cat.animate(
				[
					{ transform: "none" },
					{ transform: `translate(${dx * 0.45}px, ${dy - 90}px) rotate(-25deg)`, offset: 0.5 },
					{ transform: `translate(${dx}px, ${dy}px) rotate(-360deg) scale(0.6)` },
				],
				{ duration: 1500, easing: "ease-in-out" },
			).finished;
		}
		cat.classList.add("is-away");
		moon.classList.add("has-cat");
	};

	const settle = async (from) => {
		found = true;
		writeStorage(FOUND_KEY, true);
		emit("cat:found");
		cat.classList.remove("is-peeking");
		cat.classList.add("is-out");
		await jumpFrom(from);
		cat.classList.add("is-stretching");
		setTimeout(() => cat.classList.remove("is-stretching"), 800);
		say("¡Miau!");
		hearts();
		setTimeout(goNap, NAP_MS);
	};

	cat.addEventListener("click", () => {
		const r = cat.getBoundingClientRect();
		if (cat.classList.contains("is-peeking")) settle({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
		else if (cat.classList.contains("is-out")) {
			say(MEOWS[Math.floor(Math.random() * MEOWS.length)]);
			hearts();
		}
	});

	listen("cat:jump", (from) => {
		if (!found) settle(from);
	});

	if (found) {
		cat.classList.add("is-out");
		setTimeout(goNap, NAP_MS);
		return;
	}

	await sleep(PEEK.first);
	while (!found) {
		if (heroVisible && !document.hidden) {
			cat.classList.add("is-peeking");
			await sleep(PEEK.show);
			if (!found) cat.classList.remove("is-peeking");
		}
		await sleep(PEEK.min + Math.random() * (PEEK.max - PEEK.min));
	}
}
