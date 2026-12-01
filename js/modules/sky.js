import { $, el, reduceMotion } from "./utils.js";

export function initSky() {
	const hero = $(".hero");
	const canvas = el("canvas", "hero__sky");
	const ctx = canvas.getContext("2d");
	if (!hero || !ctx) return;
	canvas.setAttribute("aria-hidden", "true");
	hero.prepend(canvas);

	let width = 0;
	let height = 0;
	let stars = [];
	let flakes = [];
	let running = false;
	let visible = true;

	const makeStar = () => ({
		x: Math.random() * width,
		y: Math.random() * height * 0.7,
		r: 0.6 + Math.random() * 1.3,
		phase: Math.random() * Math.PI * 2,
		speed: 0.01 + Math.random() * 0.03,
		base: 0.35 + Math.random() * 0.4,
	});

	const makeFlake = (anywhere) => ({
		x: Math.random() * width,
		y: anywhere ? Math.random() * height : -8,
		r: 1 + Math.random() * 2.8,
		vy: 0.35 + Math.random() * 1.1,
		phase: Math.random() * Math.PI * 2,
		sway: 0.006 + Math.random() * 0.016,
		alpha: 0.45 + Math.random() * 0.55,
	});

	const dot = (x, y, r, alpha) => {
		ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
		ctx.beginPath();
		ctx.arc(x, y, r, 0, Math.PI * 2);
		ctx.fill();
	};

	const draw = () => {
		ctx.clearRect(0, 0, width, height);
		ctx.fillStyle = "#ffffff";
		for (const s of stars) dot(s.x, s.y, s.r, s.base + Math.sin(s.phase) * 0.35);
		for (const f of flakes) dot(f.x + Math.sin(f.phase) * 10, f.y, f.r, f.alpha);
	};

	const frame = () => {
		if (!visible || reduceMotion.matches) {
			running = false;
			return;
		}
		for (const s of stars) s.phase += s.speed;
		for (const f of flakes) {
			f.y += f.vy;
			f.phase += f.sway;
			if (f.y > height + 8) Object.assign(f, makeFlake(false));
		}
		draw();
		requestAnimationFrame(frame);
	};

	const start = () => {
		if (running || reduceMotion.matches) return;
		running = true;
		requestAnimationFrame(frame);
	};

	const resize = () => {
		const dpr = Math.min(window.devicePixelRatio || 1, 2);
		const w = canvas.clientWidth;
		const h = canvas.clientHeight;
		// En móvil la barra de direcciones cambia el alto: sólo se regenera si cambia el ancho.
		const widthChanged = Math.abs(w - width) > 1;
		width = w;
		height = h;
		canvas.width = Math.round(w * dpr);
		canvas.height = Math.round(h * dpr);
		ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
		if (widthChanged) {
			const area = w * h;
			stars = Array.from({ length: Math.round(Math.min(90, area / 7000)) }, makeStar);
			flakes = Array.from({ length: Math.round(Math.min(150, area / 8000)) }, () => makeFlake(true));
		}
		draw();
	};

	new ResizeObserver(resize).observe(canvas);
	new IntersectionObserver(([entry]) => {
		visible = entry.isIntersecting;
		if (visible) start();
	}).observe(canvas);
	reduceMotion.addEventListener?.("change", start);
}
