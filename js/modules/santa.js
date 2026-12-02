import { isCatFound } from "./cat.js";
import { $, el, emit, listen, loadSvg, reduceMotion, sleep } from "./utils.js";

const SANTA_SVG_URL = "./img/santa.svg";
const MESSAGES = ["¡Jo, jo, jo!", "¡Feliz Navidad!", "¿Ya abriste uno?", "¡Pórtate bien!"];
const TIMING = { firstDelay: 2500, enter: 3000, wave: 3800, exit: 3200, rest: 15000 };
const CLOSE_UP = 1.3;
const STOWAWAY_CHANCE = 1 / 3;

let enqueuePass = null;

/** Pide una pasada de Santa con un mensaje; devuelve null si Santa no está disponible. */
export const requestSantaPass = (message, waveMs) => (enqueuePass ? enqueuePass(message, waveMs) : null);

export async function initSanta() {
	const hero = $(".hero");
	if (!hero || reduceMotion.matches) return;

	const sprite = el("span", "santa__sprite");
	try {
		sprite.append(await loadSvg(SANTA_SVG_URL));
	} catch (err) {
		console.warn(err);
		return;
	}
	const bubble = el("span", "santa__bubble");
	const santa = el("div", "santa");
	santa.setAttribute("aria-hidden", "true");
	santa.append(sprite, bubble);
	hero.append(santa);

	let still = false;
	let lastDrop = 0;
	sprite.addEventListener("click", () => {
		if (Date.now() - lastDrop < 500) return;
		lastDrop = Date.now();
		const r = sprite.getBoundingClientRect();
		if (santa.classList.contains("has-cat")) {
			santa.classList.remove("has-cat");
			emit("cat:jump", { x: r.left + r.width * 0.13, y: r.top + r.height * 0.25 });
		} else {
			// El costal está en el 13% / 45% del dibujo. Volando, el regalo sale con su impulso;
			// detenido, cae detrás del trineo para que no quede tapado.
			emit("santa:drop", { x: r.left + r.width * 0.13, y: r.top + r.height * 0.45, vx: still ? -r.width * 0.22 : r.width * 0.6 });
		}
		santa.classList.remove("is-bumped");
		void santa.offsetWidth;
		santa.classList.add("is-bumped");
	});
	santa.addEventListener("animationend", (e) => e.animationName === "santa-bump" && santa.classList.remove("is-bumped"));
	listen("cat:found", () => santa.classList.remove("has-cat"));

	let heroVisible = true;
	new IntersectionObserver(([entry]) => (heroVisible = entry.isIntersecting)).observe(hero);

	let current = null;
	const move = (keyframes, duration, easing) => {
		const anim = santa.animate(keyframes, { duration, easing, fill: "forwards" });
		current?.cancel();
		current = anim;
		return anim.finished;
	};
	const at = (x, y, deg = 0, scale = 1) => ({
		transform: `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${deg}deg) scale(${scale})`,
	});

	const stopPoint = () => {
		const heroBox = hero.getBoundingClientRect();
		const caption = [$("#countdownCaption"), $("#countdownParty")].find((node) => node && !node.hidden);
		const captionBottom = caption ? caption.getBoundingClientRect().bottom - heroBox.top : heroBox.height * 0.6;
		const width = santa.offsetWidth;
		const height = santa.offsetHeight;
		const grow = height * 0.6 * (CLOSE_UP - 1);
		const bubbleAbove = Math.max(0, bubble.offsetHeight - height * 0.24) * CLOSE_UP;
		return {
			x: (heroBox.width - width) / 2,
			y: captionBottom + 14 + grow + bubbleAbove,
			width,
			heroWidth: heroBox.width,
			heroHeight: heroBox.height,
		};
	};

	const flyBy = async (message, waveMs = TIMING.wave) => {
		santa.classList.toggle("has-cat", !isCatFound() && Math.random() < STOWAWAY_CHANCE);
		bubble.textContent = message; // antes de medir: el alto del globo define dónde se detiene
		const p = stopPoint();

		await move(
			[at(-p.width - 40, p.y - 50, -6), { ...at(p.x + 12, p.y, 4), offset: 0.75 }, { ...at(p.x, p.y, 0), offset: 0.85 }, at(p.x, p.y, 0, CLOSE_UP)],
			TIMING.enter,
			"cubic-bezier(.2,.65,.3,1)",
		);

		santa.classList.add("is-waving");
		still = true;
		emit("santa:wave", true);
		await sleep(waveMs);
		santa.classList.remove("is-waving");
		still = false;
		emit("santa:wave", false);
		await sleep(400);

		await move(
			[
				at(p.x, p.y, 0, CLOSE_UP),
				{ ...at(p.x - 14, p.y + 6, 3), offset: 0.15 },
				{ ...at(p.heroWidth * 0.78, p.y - p.heroHeight * 0.12, -10), offset: 0.55 },
				at(p.heroWidth + 40, -p.width * 0.5, -16),
			],
			TIMING.exit,
			"ease-in",
		);
	};

	// En fila: el gran final espera a que termine la pasada en curso.
	let queue = Promise.resolve();
	enqueuePass = (message, waveMs) => (queue = queue.then(() => flyBy(message, waveMs)).catch(console.error));

	await sleep(TIMING.firstDelay);
	for (let pass = 0; ; pass++) {
		if (heroVisible && !document.hidden) await requestSantaPass(MESSAGES[pass % MESSAGES.length]);
		await sleep(TIMING.rest);
	}
}
