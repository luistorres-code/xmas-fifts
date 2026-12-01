import { giftImage } from "./box.js";
import { formatPrice } from "./format.js";
import { $, el } from "./utils.js";

export function initDetail({ onClose }) {
	const dialog = $("#giftDialog");
	$("#dClose").addEventListener("click", () => dialog.close());
	dialog.addEventListener("click", (e) => {
		if (e.target === dialog) dialog.close();
	});
	dialog.addEventListener("close", () => {
		document.documentElement.classList.remove("no-scroll");
		history.replaceState(null, "", window.location.pathname + window.location.search);
		onClose?.();
	});
}

export function closeDetail() {
	const dialog = $("#giftDialog");
	if (dialog.open) dialog.close();
}

export function showDetail(gift) {
	const dialog = $("#giftDialog");

	const media = $("#dMedia");
	media.querySelector("img, .img-fallback")?.remove();
	media.append(giftImage(gift, "", { lazy: false }));
	$("#dBadge").hidden = !gift.priority;

	const price = formatPrice(gift.price);
	$("#dPrice").textContent = price || "";
	$("#dPrice").hidden = !price;
	$("#dName").textContent = gift.name;
	$("#dDesc").textContent = gift.description || "";
	$("#dDesc").hidden = !gift.description;

	const link = $("#dLink");
	link.hidden = !gift.link;
	if (gift.link) link.href = gift.link;

	$("#dPlacesList").replaceChildren(...gift.otherPlaces.map((place) => el("li", "", place)));
	$("#dPlaces").hidden = gift.otherPlaces.length === 0;

	history.replaceState(null, "", `#regalo=${encodeURIComponent(gift.id)}`);
	document.documentElement.classList.add("no-scroll");
	if (!dialog.open) dialog.showModal();
	$(".dialog__card", dialog).scrollTop = 0;
}
