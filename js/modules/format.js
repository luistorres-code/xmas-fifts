let money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });

export function setCurrency(code) {
	try {
		money = new Intl.NumberFormat("es-MX", { style: "currency", currency: code });
	} catch {}
}

export function formatPrice(price) {
	if (typeof price !== "number" || !Number.isFinite(price)) return null;
	return money.format(price);
}
