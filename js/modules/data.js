const DATA_URL = "./data/gifts.json";

export async function loadGiftData() {
	try {
		const res = await fetch(DATA_URL, { cache: "no-cache" });
		if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${DATA_URL}`);
		return await res.json();
	} catch (err) {
		console.error(err);
		return null;
	}
}

export function normalizeGifts(list) {
	if (!Array.isArray(list)) return [];
	const seen = new Set();
	const gifts = [];
	list.forEach((raw, i) => {
		if (!raw || raw.id == null || raw.id === "" || !raw.name || !raw.image) {
			console.warn(`Regalo #${i + 1} ignorado: necesita "id", "name" e "image".`, raw);
			return;
		}
		const id = String(raw.id);
		if (seen.has(id)) {
			console.warn(`Regalo #${i + 1} ignorado: el id "${id}" está repetido.`);
			return;
		}
		seen.add(id);
		gifts.push({
			...raw,
			id,
			otherPlaces: Array.isArray(raw.otherPlaces) ? raw.otherPlaces.filter(Boolean) : [],
			priority: raw.priority === true,
		});
	});
	return gifts;
}
