import { buildBox, giftImage } from "./box.js";
import { CONFETTI_COLORS, GOLD_COLORS, confetti, originOf } from "./confetti.js";
import { $, el, emit, sleep } from "./utils.js";

// Duraciones (ms) de las fases de apertura: deben coincidir con styles.css.
const T = { fly: 450, shake: 600, untie: 420, pop: 260, reveal: 750, admire: 800, out: 320 };

const THEME_VARS = ["--box", "--ribbon", "--pattern", "--pattern-size", "--pattern-pos"];
const SPARKLE_COUNT = 6;

let stage = null;

function getStage() {
	if (!stage) {
		stage = el("div", "stage");
		stage.hidden = true;
		document.body.append(stage);
	}
	return stage;
}

function copyTheme(from, to) {
	const styles = getComputedStyle(from);
	for (const name of THEME_VARS) to.style.setProperty(name, styles.getPropertyValue(name));
}

function buildStageItem(gift) {
	const item = el("span", "stage__item");
	const card = el("span", "stage__card");
	card.append(giftImage(gift, "", { lazy: false }), el("span", "stage__name", gift.name));
	if (gift.priority) card.append(el("span", "badge stage__badge", "⭐ ¡Me encantaría!"));
	item.append(card);
	return item;
}

function fireConfetti(gift, anchor) {
	const base = { origin: originOf(anchor.getBoundingClientRect(), 0.4), ticks: 240 };

	confetti({ ...base, particleCount: 110, spread: 100, startVelocity: 48, colors: CONFETTI_COLORS, shapes: ["square", "circle"], scalar: 1.05 });
	confetti({ ...base, particleCount: 35, spread: 70, startVelocity: 40, colors: GOLD_COLORS, shapes: ["star"], scalar: 1.4 });

	if (gift.priority) {
		setTimeout(() => {
			confetti({ ...base, particleCount: 140, spread: 170, startVelocity: 58, colors: GOLD_COLORS, shapes: ["star"], scalar: 1.6 });
			confetti({ ...base, particleCount: 60, angle: 60, spread: 60, startVelocity: 65, origin: { x: 0, y: 0.9 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });
			confetti({ ...base, particleCount: 60, angle: 120, spread: 60, startVelocity: 65, origin: { x: 1, y: 0.9 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });
		}, 280);
	}
}

export async function playOpenAnimation(tile, gift) {
	const stage = getStage();

	copyTheme(tile, stage);
	stage.classList.toggle("is-priority", gift.priority);

	const stageBox = el("div", "stage__box");
	const rays = el("span", "stage__rays");
	rays.append(el("span"));
	const sparkles = el("span", "sparkles");
	sparkles.append(...Array.from({ length: SPARKLE_COUNT }, () => el("span", "sparkle")));
	stageBox.append(rays, buildBox(el("span", "box__glow"), buildStageItem(gift)), sparkles);
	stage.replaceChildren(stageBox, el("p", "stage__hint", "Toca en cualquier lugar para saltar"));

	const SKIP = Symbol("skip");
	let skip;
	const skipped = new Promise((_, reject) => (skip = () => reject(SKIP)));
	skipped.catch(() => {});
	const onKey = (e) => {
		if (e.key === "Escape") {
			e.preventDefault();
			skip();
		}
	};
	stage.addEventListener("click", skip);
	document.addEventListener("keydown", onKey);
	const wait = (ms) => Promise.race([sleep(ms), skipped]);
	const phase = (name) => stage.classList.add(name);

	document.documentElement.classList.add("no-scroll");
	stage.hidden = false;
	tile.classList.add("is-flying");

	try {
		const target = stageBox.getBoundingClientRect();
		const source = tile.querySelector(".box")?.getBoundingClientRect();
		const inView = source && source.width > 0 && source.bottom > 0 && source.top < window.innerHeight;
		const from = inView
			? {
					x: source.left + source.width / 2 - (target.left + target.width / 2),
					y: source.top + source.height / 2 - (target.top + target.height / 2),
					s: source.width / target.width,
			  }
			: { x: 0, y: window.innerHeight * 0.6, s: 0.3 };
		stageBox.animate([{ transform: `translate(${from.x}px, ${from.y}px) scale(${from.s})` }, { transform: "none" }], {
			duration: T.fly,
			easing: "cubic-bezier(.34,1.3,.64,1)",
		});
		await wait(T.fly);

		phase("p-shake");
		await wait(T.shake);

		phase("p-untie");
		await wait(T.untie);

		phase("p-pop");
		fireConfetti(gift, stageBox);
		await wait(T.pop);

		phase("p-reveal");
		emit("gift:revealed");
		await wait(T.reveal + T.admire);

		phase("p-out");
		requestAnimationFrame(() => $(".stage__item", stage)?.classList.add("is-leaving"));
		await wait(T.out);
	} catch (err) {
		if (err !== SKIP) throw err;
	} finally {
		stage.removeEventListener("click", skip);
		document.removeEventListener("keydown", onKey);
		stage.hidden = true;
		stage.className = "stage";
		stage.replaceChildren();
		tile.classList.remove("is-flying");
		document.documentElement.classList.remove("no-scroll");
	}
}
