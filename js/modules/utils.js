export const $ = (selector, root = document) => root.querySelector(selector);

export function el(tag, className, text) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text != null) node.textContent = text;
	return node;
}

export const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

export async function loadSvg(url) {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${url}`);
	const svg = new DOMParser().parseFromString(await res.text(), "image/svg+xml").documentElement;
	if (svg.nodeName !== "svg") throw new Error(`${url} no es un SVG válido`);
	return document.importNode(svg, true);
}

export const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
export const listen = (name, handler) => document.addEventListener(name, (e) => handler(e.detail));

export function readStorage(key, fallback) {
	try {
		const raw = localStorage.getItem(key);
		return raw === null ? fallback : JSON.parse(raw);
	} catch {
		return fallback;
	}
}

export function writeStorage(key, value) {
	try {
		localStorage.setItem(key, JSON.stringify(value));
	} catch {}
}
