import { buildBox, giftImage } from "./box.js";
import { closeDetail, initDetail, showDetail } from "./detail.js";
import { runFinale } from "./finale.js";
import { formatPrice } from "./format.js";
import { playOpenAnimation } from "./opening.js";
import { $, el, readStorage, reduceMotion, writeStorage } from "./utils.js";

const OPENED_KEY = "xmasGifts.opened";
const TEASERS = ["¡Ábreme!", "¿Qué será?", "Sacúdeme", "No espíes 👀", "¡Psst!", "Sorpresa", "Tócame", "¿Adivinas?"];

const state = {
	gifts: [],
	byId: new Map(),
	opened: new Set(),
	playing: false,
	finalePending: false,
};

const saveOpened = () => writeStorage(OPENED_KEY, [...state.opened]);
const tileFor = (id) => document.querySelector(`.gift[data-gift-id="${CSS.escape(id)}"]`);

function buildTile(gift, index) {
	const tile = el("button", "gift");
	tile.type = "button";
	tile.dataset.giftId = gift.id;
	tile.dataset.index = String(index);
	tile.style.setProperty("--i", String(index % 8));
	fillTile(tile, gift);
	tile.addEventListener("click", () => openGift(gift.id));
	return tile;
}

function fillTile(tile, gift) {
	const index = Number(tile.dataset.index);
	const isOpen = state.opened.has(gift.id);
	tile.classList.toggle("is-open", isOpen);
	tile.classList.toggle("is-priority", gift.priority);
	tile.replaceChildren();

	if (!isOpen) {
		const hint = gift.priority ? ", es de mis favoritos" : "";
		tile.setAttribute("aria-label", `Regalo sorpresa ${index + 1}${hint}. Ábrelo`);
		tile.append(buildBox(), el("span", "gift__teaser", TEASERS[index % TEASERS.length]));
		if (gift.priority) tile.append(el("span", "gift__star"));
		return;
	}

	tile.setAttribute("aria-label", `${gift.name}. Ver detalle`);
	const card = el("span", "card");
	const media = el("span", "card__media");
	media.append(giftImage(gift, "card__img"));
	card.append(media, el("span", "card__name", gift.name));
	const price = formatPrice(gift.price);
	if (price) card.append(el("span", "card__price", price));
	tile.append(card, el("span", "card__lid"));
	if (gift.priority) tile.append(el("span", "badge badge--card", "⭐ ¡Me encantaría!"));
}

function renderGifts() {
	const grid = $("#gifts");
	if (!state.gifts.length) {
		const msg = el("p", "gifts__status");
		msg.append(el("span", "gifts__status-icon", "🧦"), "Todavía no hay regalos en la lista.");
		grid.replaceChildren(msg);
	} else {
		grid.replaceChildren(...state.gifts.map(buildTile));
	}
	updateProgress();
}

function updateProgress() {
	const total = state.gifts.length;
	const opened = state.gifts.filter((g) => state.opened.has(g.id)).length;

	let text;
	if (total === 0) text = "¡Ups! La lista está vacía";
	else if (opened === 0) text = `Hay ${total} regalos esperándote. ¡Abre el que quieras!`;
	else if (opened === total) text = `¡Abriste los ${total} regalos! 🎉`;
	else text = `Has abierto ${opened} de ${total} regalos`;

	$("#progressText").textContent = text;
	const bar = $("#progressBar");
	bar.max = Math.max(total, 1);
	bar.value = opened;
	$("#rewrapBtn").hidden = opened === 0;
}

function rewrapAll() {
	state.opened.clear();
	saveOpened();
	renderGifts();
	$("#gifts").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
}

async function openGift(id) {
	const gift = state.byId.get(id);
	if (!gift || state.playing) return;

	if (!state.opened.has(id)) {
		state.playing = true;
		const tile = tileFor(id);
		try {
			if (tile && !reduceMotion.matches) {
				const rect = tile.getBoundingClientRect();
				if (rect.bottom < 0 || rect.top > window.innerHeight) tile.scrollIntoView({ block: "center" });
				await playOpenAnimation(tile, gift);
			}
		} catch (err) {
			console.error(err);
		} finally {
			state.playing = false;
		}

		state.opened.add(id);
		saveOpened();
		if (tile) {
			fillTile(tile, gift);
			tile.classList.add("just-opened");
			tile.addEventListener("animationend", () => tile.classList.remove("just-opened"), { once: true });
		}
		updateProgress();
		if (state.gifts.every((g) => state.opened.has(g.id))) state.finalePending = true;
	}

	showDetail(gift);
}

function giftIdFromHash() {
	const match = window.location.hash.match(/^#regalo=(.+)$/);
	if (!match) return null;
	try {
		return decodeURIComponent(match[1]);
	} catch {
		return null;
	}
}

function handleHash() {
	const id = giftIdFromHash();
	if (!id || !state.byId.has(id)) return;
	closeDetail();
	openGift(id);
}

export function showLoadError() {
	const msg = el("p", "gifts__status");
	msg.append(el("span", "gifts__status-icon", "😢"), "No pude cargar los regalos.");
	const hint =
		window.location.protocol === "file:"
			? "Abre la página con un servidor local (python3 -m http.server) en lugar de abrir el archivo directamente."
			: "Intenta recargar la página en un momento.";
	msg.append(el("small", "", hint));
	$("#gifts").replaceChildren(msg);
	$("#progressText").textContent = "Santa tuvo un problemita…";
}

export function initGifts(gifts) {
	state.gifts = gifts;
	state.byId = new Map(gifts.map((g) => [g.id, g]));
	const saved = readStorage(OPENED_KEY, []);
	state.opened = new Set((Array.isArray(saved) ? saved : []).map(String).filter((id) => state.byId.has(id)));

	initDetail({
		onClose: () => {
			if (!state.finalePending) return;
			state.finalePending = false;
			runFinale();
		},
	});
	$("#rewrapBtn").addEventListener("click", rewrapAll);

	renderGifts();
	window.addEventListener("hashchange", handleHash);
	handleHash();
}
