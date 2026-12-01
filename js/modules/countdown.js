import { $ } from "./utils.js";

export function startCountdown(spec = "12-24") {
	const [m, d] = String(spec).split("-").map(Number);
	const month = (m || 12) - 1;
	const day = d || 24;

	const nums = {};
	document.querySelectorAll("[data-unit]").forEach((node) => (nums[node.dataset.unit] = node));
	const countdown = $("#countdown");
	const caption = $("#countdownCaption");
	const party = $("#countdownParty");
	const kicker = $("#kicker");
	const pad = (n) => String(n).padStart(2, "0");

	const tick = () => {
		const now = new Date();
		let target = new Date(now.getFullYear(), month, day);
		const partyEnd = new Date(now.getFullYear(), month, day + 2);
		if (now >= partyEnd) target = new Date(now.getFullYear() + 1, month, day);

		kicker.textContent = `🎄 Navidad ${target.getFullYear()} 🎄`;

		const diff = target - now;
		const isParty = diff <= 0;
		countdown.hidden = isParty;
		caption.hidden = isParty;
		party.hidden = !isParty;
		if (isParty) return;

		const s = Math.floor(diff / 1000);
		nums.days.textContent = Math.floor(s / 86400);
		nums.hours.textContent = pad(Math.floor((s % 86400) / 3600));
		nums.minutes.textContent = pad(Math.floor((s % 3600) / 60));
		nums.seconds.textContent = pad(s % 60);
	};

	tick();
	setInterval(tick, 1000);
}
