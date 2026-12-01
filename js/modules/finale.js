import { CONFETTI_COLORS, GOLD_COLORS, confetti } from "./confetti.js";
import { requestSantaPass } from "./santa.js";
import { emit, reduceMotion, sleep } from "./utils.js";

const FINALE_MESSAGE = "¡Abriste todos los regalos! ¡Feliz Navidad! 🎉";

function confettiRain(duration) {
	const base = { ticks: 320 };
	const colors = [...GOLD_COLORS, ...CONFETTI_COLORS];

	confetti({ ...base, particleCount: 90, angle: 60, spread: 70, startVelocity: 62, origin: { x: 0, y: 0.85 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });
	confetti({ ...base, particleCount: 90, angle: 120, spread: 70, startVelocity: 62, origin: { x: 1, y: 0.85 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });

	const end = Date.now() + duration;
	const timer = setInterval(() => {
		if (Date.now() > end) return clearInterval(timer);
		confetti({ ...base, particleCount: 12, startVelocity: 15, spread: 150, gravity: 0.8, origin: { x: Math.random(), y: -0.05 }, colors, shapes: ["star", "circle", "square"], scalar: 1.15 });
	}, 170);
}

export async function runFinale() {
	window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
	await sleep(700);

	const root = document.documentElement;
	root.classList.add("lights-party");
	emit("finale", true);
	confettiRain(4000);

	await (requestSantaPass(FINALE_MESSAGE, 5200) ?? sleep(4500));

	root.classList.remove("lights-party");
	emit("finale", false);
}
