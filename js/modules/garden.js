import { buildBox } from "./box.js";
import { confetti, originOf } from "./confetti.js";
import { $, el, listen, readStorage, reduceMotion, sleep, writeStorage } from "./utils.js";

const GARDEN_KEY = "xmasGifts.garden";
const GARDEN_MAX = 14;
const PLANTS = ["heart", "tree"];
const KINDS = ["gift", ...PLANTS];

export function initGarden() {
	const hero = $(".hero");
	if (!hero) return;

	const saved = readStorage(GARDEN_KEY, []);
	const items = (Array.isArray(saved) ? saved : [])
		.filter((i) => i && Number.isFinite(i.x) && Number.isFinite(i.b) && KINDS.includes(i.kind))
		.slice(-GARDEN_MAX);
	const save = () => writeStorage(GARDEN_KEY, items);
	const nodes = new Map();

	// x: % del ancho; b: % de la altura del suelo (--ground)
	const place = (node, item) => {
		node.style.left = `${item.x}%`;
		node.style.bottom = `calc(var(--ground) * ${(item.b / 100).toFixed(3)})`;
		nodes.set(item, node);
		return node;
	};

	const plantNode = (item, isNew) => {
		const node = el("span", `garden-item garden-${item.kind}${isNew ? " is-new" : ""}`);
		node.setAttribute("aria-hidden", "true");
		return place(node, item);
	};

	const openDropped = async (item) => {
		const button = nodes.get(item);
		if (!button || button.classList.contains("is-opening")) return;
		button.classList.add("is-opening");
		item.kind = PLANTS[Math.floor(Math.random() * PLANTS.length)];
		save();
		confetti({
			particleCount: 28,
			spread: 70,
			startVelocity: 18,
			scalar: 0.7,
			ticks: 120,
			origin: originOf(button.getBoundingClientRect(), 0),
			colors: item.kind === "heart" ? ["#ff6b8b", "#ffd1dc", "#e63946"] : ["#1f7a4d", "#2a9d8f", "#ffd166"],
		});
		await sleep(reduceMotion.matches ? 0 : 380);
		button.replaceWith(plantNode(item, true));
	};

	const giftNode = (item) => {
		const button = el("button", "garden-item garden-gift");
		button.type = "button";
		button.setAttribute("aria-label", "Regalo que se le cayó a Santa. Ábrelo");
		button.append(buildBox());
		button.addEventListener("click", () => openDropped(item));
		return place(button, item);
	};

	const render = (item) => (item.kind === "gift" ? giftNode(item) : plantNode(item, false));

	hero.append(...items.map(render));

	listen("santa:drop", ({ x, y, vx }) => {
		const area = hero.getBoundingClientRect();
		const percent = ((x + vx - area.left) / area.width) * 100;
		const item = { kind: "gift", x: Math.min(96, Math.max(4, percent)), b: 4 + Math.random() * 10 };

		items.push(item);
		while (items.length > GARDEN_MAX) nodes.get(items.shift())?.remove();
		save();

		const node = render(item);
		hero.append(node);
		if (reduceMotion.matches) return;

		const end = node.getBoundingClientRect();
		const dx = x - (end.left + end.width / 2);
		const dy = y - (end.top + end.height / 2);
		const spin = Math.random() < 0.5 ? -360 : 360;
		node.animate(
			[
				{ transform: `translate(${dx}px, ${dy}px) rotate(0deg) scale(0.7)`, easing: "cubic-bezier(.45,0,.85,.55)" },
				{ transform: `translate(0px, 0px) rotate(${spin}deg) scale(1, 1)`, offset: 0.8 },
				{ transform: `translate(0px, 0px) rotate(${spin}deg) scale(1.25, 0.75)`, offset: 0.88 },
				{ transform: `translate(0px, -18%) rotate(${spin}deg) scale(0.95, 1.05)`, offset: 0.95 },
				{ transform: `translate(0px, 0px) rotate(${spin}deg) scale(1, 1)` },
			],
			{ duration: Math.min(1500, Math.max(700, Math.abs(dy) * 2.2)) },
		);
	});
}
