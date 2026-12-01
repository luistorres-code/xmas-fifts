import { el } from "./utils.js";

/** Caja de regalo hecha con CSS; `inside` se coloca detrás del cuerpo (lo usa la animación de apertura). */
export function buildBox(...inside) {
	const box = el("span", "box");
	box.setAttribute("aria-hidden", "true");

	const body = el("span", "box__body");
	const face = el("span", "box__face");
	face.append(el("span", "box__eye"), el("span", "box__eye box__eye--r"), el("span", "box__mouth"));
	body.append(el("span", "box__ribbon box__ribbon--body"), face);

	const lid = el("span", "box__lid");
	lid.append(el("span", "box__ribbon box__ribbon--lid"));

	const bow = el("span", "box__bow");
	bow.append(el("span", "bow-loop bow-loop--l"), el("span", "bow-loop bow-loop--r"), el("span", "bow-knot"));

	box.append(...inside, body, lid, bow);
	return box;
}

export function giftImage(gift, className, { lazy = true } = {}) {
	const img = el("img", className);
	img.alt = gift.name;
	img.decoding = "async";
	img.referrerPolicy = "no-referrer";
	if (lazy) img.loading = "lazy";
	img.addEventListener(
		"error",
		() => {
			const fallback = el("span", `img-fallback ${className || ""}`, "🎁");
			fallback.setAttribute("role", "img");
			fallback.setAttribute("aria-label", gift.name);
			img.replaceWith(fallback);
		},
		{ once: true },
	);
	img.src = gift.image;
	return img;
}
