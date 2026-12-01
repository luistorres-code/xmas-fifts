const DATA_URL = "./data/gifts.json";
const STORAGE_KEY = "xmasGifts.opened";
const LIGHTS_KEY = "xmasGifts.lights";

// Duraciones (ms) de las fases de apertura: deben coincidir con styles.css.
const T = { fly: 450, shake: 600, untie: 420, pop: 260, reveal: 750, admire: 800, out: 320 };

const THEME_VARS = ["--box", "--ribbon", "--pattern", "--pattern-size", "--pattern-pos"];
const SPARKLE_COUNT = 6;
const TEASERS = ["¡Ábreme!", "¿Qué será?", "Sacúdeme", "No espíes 👀", "¡Psst!", "Sorpresa", "Tócame", "¿Adivinas?"];
const CONFETTI_COLORS = ["#e63946", "#2a9d8f", "#ffd166", "#ffffff", "#3a86ff", "#06d6a0"];
const GOLD_COLORS = ["#ffd166", "#ffb703", "#fff3b0"];

const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");

const state = {
	settings: {},
	gifts: [],
	byId: new Map(),
	opened: new Set(),
	money: null,
	playing: false,
	finalePending: false,
};

const $ = (selector, root = document) => root.querySelector(selector);

function el(tag, className, text) {
	const node = document.createElement(tag);
	if (className) node.className = className;
	if (text != null) node.textContent = text;
	return node;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function loadSvg(url) {
	const res = await fetch(url);
	if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${url}`);
	const svg = new DOMParser().parseFromString(await res.text(), "image/svg+xml").documentElement;
	if (svg.nodeName !== "svg") throw new Error(`${url} no es un SVG válido`);
	return document.importNode(svg, true);
}

const emit = (name, detail) => document.dispatchEvent(new CustomEvent(name, { detail }));
const listen = (name, handler) => document.addEventListener(name, (e) => handler(e.detail));

function formatPrice(price) {
	if (typeof price !== "number" || !Number.isFinite(price)) return null;
	return state.money.format(price);
}

function loadOpened() {
	try {
		const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
		return new Set(Array.isArray(parsed) ? parsed.map(String) : []);
	} catch {
		return new Set();
	}
}

function saveOpened() {
	try {
		localStorage.setItem(STORAGE_KEY, JSON.stringify([...state.opened]));
	} catch {}
}

function normalizeGifts(list) {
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

function startCountdown(spec = "12-24") {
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
		// Se celebra el día objetivo y el siguiente; después cuenta para el próximo año.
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

function initSky() {
	const canvas = $("#sky");
	const ctx = canvas?.getContext("2d");
	if (!ctx) return;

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

function initLights() {
	const strand = $("#lights");
	if (!strand) return;
	const render = () => {
		const spacing = parseFloat(getComputedStyle(strand).getPropertyValue("--spacing")) || 64;
		const count = Math.ceil(strand.clientWidth / spacing);
		if (strand.childElementCount === count) return;
		strand.replaceChildren(
			...Array.from({ length: count }, (_, i) => {
				const bulb = el("span", "bulb");
				bulb.style.setProperty("--n", String(i));
				return bulb;
			}),
		);
	};
	new ResizeObserver(render).observe(strand);
}

const SANTA_SVG_URL = "./img/santa.svg";
const SANTA_MESSAGES = ["¡Jo, jo, jo!", "¡Feliz Navidad!", "¿Ya abriste uno?", "¡Pórtate bien!"];
const SANTA = { firstDelay: 2500, enter: 3000, wave: 3800, exit: 3200, rest: 15000, closeUp: 1.3 };

let santaPass = null;

async function initSanta() {
	const santa = $("#santa");
	const hero = $(".hero");
	if (!santa || !hero || reduceMotion.matches) return;

	const sprite = el("span", "santa__sprite");
	try {
		sprite.append(await loadSvg(SANTA_SVG_URL));
	} catch (err) {
		console.warn(err);
		return;
	}
	santa.append(sprite);

	let still = false;
	let lastDrop = 0;
	sprite.addEventListener("click", () => {
		if (Date.now() - lastDrop < 500) return;
		lastDrop = Date.now();
		const r = sprite.getBoundingClientRect();
		// El costal está en el 13% / 45% del dibujo. Volando, el regalo sale con su impulso;
		// detenido, cae detrás del trineo para que no quede tapado.
		emit("santa:drop", { x: r.left + r.width * 0.13, y: r.top + r.height * 0.45, vx: still ? -r.width * 0.22 : r.width * 0.6 });
		santa.classList.remove("is-bumped");
		void santa.offsetWidth;
		santa.classList.add("is-bumped");
	});
	santa.addEventListener("animationend", (e) => e.animationName === "santa-bump" && santa.classList.remove("is-bumped"));
	const bubble = el("span", "santa__bubble");
	santa.append(bubble);

	let heroVisible = true;
	new IntersectionObserver(([entry]) => (heroVisible = entry.isIntersecting)).observe(hero);

	let current = null;
	const move = (keyframes, duration, easing) => {
		const anim = santa.animate(keyframes, { duration, easing, fill: "forwards" });
		current?.cancel();
		current = anim;
		return anim.finished;
	};
	const at = (x, y, deg = 0, scale = 1) => ({
		transform: `translate(${Math.round(x)}px, ${Math.round(y)}px) rotate(${deg}deg) scale(${scale})`,
	});

	const stopPoint = () => {
		const heroBox = hero.getBoundingClientRect();
		const caption = [$("#countdownCaption"), $("#countdownParty")].find((node) => node && !node.hidden);
		const captionBottom = caption ? caption.getBoundingClientRect().bottom - heroBox.top : heroBox.height * 0.6;
		const width = santa.offsetWidth;
		const height = santa.offsetHeight;
		const s = SANTA.closeUp;

		const grow = height * 0.6 * (s - 1);
		const bubbleAbove = Math.max(0, bubble.offsetHeight - height * 0.24) * s;
		return {
			x: (heroBox.width - width) / 2,
			y: captionBottom + 14 + grow + bubbleAbove,
			width,
			heroWidth: heroBox.width,
			heroHeight: heroBox.height,
		};
	};

	const flyBy = async (message, waveMs = SANTA.wave) => {
		bubble.textContent = message; // antes de medir: el alto del globo define dónde se detiene
		const p = stopPoint();

		const s = SANTA.closeUp;

		await move(
			[at(-p.width - 40, p.y - 50, -6), { ...at(p.x + 12, p.y, 4), offset: 0.75 }, { ...at(p.x, p.y, 0), offset: 0.85 }, at(p.x, p.y, 0, s)],
			SANTA.enter,
			"cubic-bezier(.2,.65,.3,1)",
		);

		santa.classList.add("is-waving");
		still = true;
		emit("santa:wave", true);
		await sleep(waveMs);
		santa.classList.remove("is-waving");
		still = false;
		emit("santa:wave", false);
		await sleep(400);

		await move(
			[
				at(p.x, p.y, 0, s),
				{ ...at(p.x - 14, p.y + 6, 3), offset: 0.15 },
				{ ...at(p.heroWidth * 0.78, p.y - p.heroHeight * 0.12, -10), offset: 0.55 },
				at(p.heroWidth + 40, -p.width * 0.5, -16),
			],
			SANTA.exit,
			"ease-in",
		);
	};

	// En fila: el gran final espera a que termine la pasada en curso.
	let queue = Promise.resolve();
	santaPass = (message, waveMs) => (queue = queue.then(() => flyBy(message, waveMs)).catch(console.error));

	await sleep(SANTA.firstDelay);
	for (let pass = 0; ; pass++) {
		if (heroVisible && !document.hidden) await santaPass(SANTA_MESSAGES[pass % SANTA_MESSAGES.length]);
		await sleep(SANTA.rest);
	}
}

function initMoon() {
	const moon = $("#moon");
	if (!moon) return;

	const face = el("span", "moon__face");
	const zzz = el("span", "moon__zzz");
	zzz.append(el("span", "", "z"), el("span", "", "z"), el("span", "", "z"));
	face.append(el("span", "moon__eye"), el("span", "moon__eye moon__eye--r"), el("span", "moon__mouth"), zzz);
	face.setAttribute("aria-hidden", "true");
	moon.append(face);

	let blushTimer;
	moon.addEventListener("click", () => {
		moon.classList.add("is-blushing");
		clearTimeout(blushTimer);
		blushTimer = setTimeout(() => moon.classList.remove("is-blushing"), 1800);
	});

	const awake = { santa: false, finale: false, music: false };
	const update = () => moon.classList.toggle("is-awake", awake.santa || awake.finale || awake.music);
	listen("santa:wave", (waving) => ((awake.santa = waving), update()));
	listen("finale", (active) => ((awake.finale = active), update()));
	listen("music", (playing) => ((awake.music = playing), update()));
}

const SNOWMAN_SVG_URL = "./img/snowman.svg";
const SNOWMAN_CAMEO_MS = 2200;

async function initSnowman() {
	const hill = $("#snowman");
	if (!hill) return;

	let svg;
	try {
		svg = await loadSvg(SNOWMAN_SVG_URL);
	} catch (err) {
		console.warn(err);
		return;
	}
	svg.setAttribute("aria-hidden", "true");
	hill.append(svg);

	const cameo = el("div", "snowman snowman--cameo");
	cameo.setAttribute("aria-hidden", "true");
	cameo.append(svg.cloneNode(true));
	document.body.append(cameo);

	listen("santa:wave", (waving) => hill.classList.toggle("is-waving", waving));
	listen("finale", (active) => hill.classList.toggle("is-celebrating", active));

	let cameoTimer;
	listen("gift:revealed", () => {
		if (reduceMotion.matches) return;
		cameo.classList.add("is-visible", "is-celebrating");
		clearTimeout(cameoTimer);
		cameoTimer = setTimeout(() => cameo.classList.remove("is-visible", "is-celebrating"), SNOWMAN_CAMEO_MS);
	});
}

const FINALE_MESSAGE = "¡Abriste todos los regalos! ¡Feliz Navidad! 🎉";

function confettiRain(duration) {
	const confetti = window.confetti;
	if (typeof confetti !== "function") return;
	const base = { zIndex: 1000, disableForReducedMotion: true, ticks: 320 };
	const colors = [...GOLD_COLORS, ...CONFETTI_COLORS];

	confetti({ ...base, particleCount: 90, angle: 60, spread: 70, startVelocity: 62, origin: { x: 0, y: 0.85 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });
	confetti({ ...base, particleCount: 90, angle: 120, spread: 70, startVelocity: 62, origin: { x: 1, y: 0.85 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });

	const end = Date.now() + duration;
	const timer = setInterval(() => {
		if (Date.now() > end) return clearInterval(timer);
		confetti({ ...base, particleCount: 12, startVelocity: 15, spread: 150, gravity: 0.8, origin: { x: Math.random(), y: -0.05 }, colors, shapes: ["star", "circle", "square"], scalar: 1.15 });
	}, 170);
}

async function runFinale() {
	window.scrollTo({ top: 0, behavior: reduceMotion.matches ? "auto" : "smooth" });
	await sleep(700);

	const root = document.documentElement;
	root.classList.add("lights-party");
	emit("finale", true);
	confettiRain(4000);

	if (santaPass) await santaPass(FINALE_MESSAGE, 5200);
	else await sleep(4500);

	root.classList.remove("lights-party");
	emit("finale", false);
}

const GARDEN_KEY = "xmasGifts.garden";
const GARDEN_MAX = 14;
const PLANTS = ["heart", "tree"];
const KINDS = ["gift", ...PLANTS];

function initGarden() {
	const garden = $("#garden");
	if (!garden) return;

	let items = [];
	try {
		const saved = JSON.parse(localStorage.getItem(GARDEN_KEY) || "[]");
		if (Array.isArray(saved)) {
			items = saved.filter((i) => i && Number.isFinite(i.x) && Number.isFinite(i.b) && KINDS.includes(i.kind)).slice(-GARDEN_MAX);
		}
	} catch {}
	const save = () => {
		try {
			localStorage.setItem(GARDEN_KEY, JSON.stringify(items));
		} catch {}
	};

	const nodes = new Map();

	const place = (node, item) => {
		node.style.left = `${item.x}%`;
		node.style.bottom = `${item.b}%`;
		node.style.zIndex = String(100 - Math.round(item.b));
		nodes.set(item, node);
		return node;
	};

	const plantNode = (item, isNew) => {
		const node = el("span", `garden-item garden-${item.kind}${isNew ? " is-new" : ""}`);
		node.setAttribute("aria-hidden", "true");
		return place(node, item);
	};

	const burst = (node, kind) => {
		const confetti = window.confetti;
		if (typeof confetti !== "function") return;
		const r = node.getBoundingClientRect();
		confetti({
			particleCount: 28,
			spread: 70,
			startVelocity: 18,
			scalar: 0.7,
			ticks: 120,
			zIndex: 1000,
			disableForReducedMotion: true,
			origin: { x: (r.left + r.width / 2) / window.innerWidth, y: r.top / window.innerHeight },
			colors: kind === "heart" ? ["#ff6b8b", "#ffd1dc", "#e63946"] : ["#1f7a4d", "#2a9d8f", "#ffd166"],
		});
	};

	const openDropped = async (item) => {
		const button = nodes.get(item);
		if (!button || button.classList.contains("is-opening")) return;
		button.classList.add("is-opening");
		item.kind = PLANTS[Math.floor(Math.random() * PLANTS.length)];
		save();
		burst(button, item.kind);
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

	garden.append(...items.map(render));

	listen("santa:drop", ({ x, y, vx }) => {
		const area = garden.getBoundingClientRect();
		const percent = ((x + vx - area.left) / area.width) * 100;
		const item = { kind: "gift", x: Math.min(96, Math.max(4, percent)), b: 4 + Math.random() * 10 };

		items.push(item);
		while (items.length > GARDEN_MAX) nodes.get(items.shift())?.remove();
		save();

		const node = render(item);
		garden.append(node);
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

function initLightsToggle() {
	const button = $("#lightsToggle");
	if (!button) return;

	const apply = (on) => {
		document.documentElement.classList.toggle("lights-off", !on);
		button.setAttribute("aria-pressed", String(on));
	};

	let on = true;
	try {
		on = localStorage.getItem(LIGHTS_KEY) !== "off";
	} catch {}
	apply(on);

	button.addEventListener("click", () => {
		on = !on;
		apply(on);
		try {
			localStorage.setItem(LIGHTS_KEY, on ? "on" : "off");
		} catch {}
	});
}

const VOLUME_KEY = "xmasGifts.volume";
const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
const FADE_SECONDS = 0.8;

function initMusic() {
	const wrap = $("#music");
	const button = $("#musicToggle");
	const slider = $("#musicVolume");
	const audio = $("#song");
	const strand = $("#lights");
	if (!wrap || !button || !audio) return;

	const notes = el("span", "music__notes");
	notes.setAttribute("aria-hidden", "true");
	notes.append(el("span", "", "♪"), el("span", "", "♫"), el("span", "", "♪"));
	button.append(notes);

	let volume = 0.6;
	try {
		const saved = parseFloat(localStorage.getItem(VOLUME_KEY));
		if (saved >= 0 && saved <= 1) volume = saved;
	} catch {}
	slider.value = String(volume);

	let ctx = null;
	let gain = null;
	let analyser = null;
	let bins = null;
	let playing = false;
	let frame = 0;

	// Web Audio da fades (audio.volume no funciona en iOS) y el análisis para que bailen las luces.
	const setupGraph = () => {
		const AudioCtx = window.AudioContext || window.webkitAudioContext;
		if (!AudioCtx) return;
		// En iPhone, Web Audio se silencia con el modo silencio. "playback" (Safari 16.4+) lo trata como música;
		// sin esa API, mejor <audio> directo: suena, aunque las luces no sigan el ritmo.
		if (navigator.audioSession) {
			try {
				navigator.audioSession.type = "playback";
			} catch {}
		} else if (isIOS()) {
			return;
		}
		try {
			ctx = new AudioCtx();
			const source = ctx.createMediaElementSource(audio);
			gain = ctx.createGain();
			gain.gain.value = 0;
			analyser = ctx.createAnalyser();
			analyser.fftSize = 256;
			analyser.smoothingTimeConstant = 0.7;
			bins = new Uint8Array(analyser.frequencyBinCount);
			source.connect(analyser);
			source.connect(gain).connect(ctx.destination);
		} catch (err) {
			console.warn(err);
			ctx = gain = analyser = null;
		}
	};

	const fadeTo = (target) => {
		if (!gain) {
			audio.volume = target;
			return;
		}
		const now = ctx.currentTime;
		gain.gain.cancelScheduledValues(now);
		gain.gain.setValueAtTime(gain.gain.value, now);
		gain.gain.linearRampToValueAtTime(target, now + FADE_SECONDS);
	};

	// Cada banda se compara con su promedio reciente: los focos laten con los golpes, no con el volumen.
	const averages = [0, 0, 0];
	const band = (index, from, to) => {
		let sum = 0;
		for (let i = from; i < to; i++) sum += bins[i];
		const level = sum / ((to - from) * 255);
		averages[index] = averages[index] * 0.95 + level * 0.05;
		const beat = 0.35 + (level / (averages[index] + 0.02) - 1) * 1.2;
		return Math.min(1, Math.max(0, beat)).toFixed(2);
	};

	const dance = () => {
		analyser.getByteFrequencyData(bins);
		strand.style.setProperty("--beat-low", band(0, 1, 6));
		strand.style.setProperty("--beat-mid", band(1, 6, 24));
		strand.style.setProperty("--beat-high", band(2, 24, 64));
		frame = requestAnimationFrame(dance);
	};

	const render = () => {
		wrap.classList.toggle("is-playing", playing);
		button.setAttribute("aria-pressed", String(playing));
		const root = document.documentElement;
		root.classList.toggle("music-on", playing && !reduceMotion.matches);
		root.classList.toggle("beat-on", playing && !!analyser && !reduceMotion.matches);
		emit("music", playing);
	};

	const play = async () => {
		if (!ctx) setupGraph();
		if (ctx?.state === "suspended") await ctx.resume();
		wrap.classList.add("is-loading");
		try {
			await audio.play();
		} catch (err) {
			console.warn(err);
			return;
		} finally {
			wrap.classList.remove("is-loading");
		}
		playing = true;
		fadeTo(volume);
		render();
		if (analyser && strand && !reduceMotion.matches) {
			cancelAnimationFrame(frame);
			dance();
		}
	};

	const pause = async () => {
		playing = false;
		cancelAnimationFrame(frame);
		render();
		fadeTo(0);
		await sleep(FADE_SECONDS * 1000);
		if (!playing) audio.pause();
	};

	button.addEventListener("click", () => (playing ? pause() : play()));
	slider.addEventListener("input", () => {
		volume = Number(slider.value);
		if (playing) {
			if (gain) gain.gain.setTargetAtTime(volume, ctx.currentTime, 0.05);
			else audio.volume = volume;
		}
		try {
			localStorage.setItem(VOLUME_KEY, String(volume));
		} catch {}
	});
}

function buildBox({ withStageParts = false, gift = null } = {}) {
	const box = el("span", "box");
	box.setAttribute("aria-hidden", "true");

	if (withStageParts) {
		box.append(el("span", "box__glow"), buildStageItem(gift));
	}

	const body = el("span", "box__body");
	const face = el("span", "box__face");
	face.append(el("span", "box__eye"), el("span", "box__eye box__eye--r"), el("span", "box__mouth"));
	body.append(el("span", "box__ribbon box__ribbon--body"), face);

	const lid = el("span", "box__lid");
	lid.append(el("span", "box__ribbon box__ribbon--lid"));

	const bow = el("span", "box__bow");
	bow.append(el("span", "bow-loop bow-loop--l"), el("span", "bow-loop bow-loop--r"), el("span", "bow-knot"));

	box.append(body, lid, bow);
	return box;
}

function giftImage(gift, className, { lazy = true } = {}) {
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

function copyTheme(from, to) {
	const styles = getComputedStyle(from);
	for (const name of THEME_VARS) to.style.setProperty(name, styles.getPropertyValue(name));
}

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

const tileFor = (id) => document.querySelector(`.gift[data-gift-id="${CSS.escape(id)}"]`);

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
	$("#progressFill").style.width = total ? `${(opened / total) * 100}%` : "0%";
	const bar = $("#progressBar");
	bar.setAttribute("aria-valuemax", String(total));
	bar.setAttribute("aria-valuenow", String(opened));
	$("#rewrapBtn").hidden = opened === 0;
}

function rewrapAll() {
	state.opened.clear();
	saveOpened();
	renderGifts();
	$("#gifts").scrollIntoView({ behavior: reduceMotion.matches ? "auto" : "smooth", block: "start" });
}

function buildStageItem(gift) {
	const item = el("span", "stage__item");
	const card = el("span", "stage__card");
	card.append(giftImage(gift, "", { lazy: false }), el("span", "stage__name", gift.name));
	if (gift.priority) card.append(el("span", "badge stage__badge", "⭐ ¡Me encantaría!"));
	item.append(card);
	return item;
}

function fireConfetti(gift, anchor) {
	const confetti = window.confetti;
	if (typeof confetti !== "function") return;

	const r = anchor.getBoundingClientRect();
	const origin = {
		x: (r.left + r.width / 2) / window.innerWidth,
		y: (r.top + r.height * 0.4) / window.innerHeight,
	};
	const base = { origin, zIndex: 1000, disableForReducedMotion: true, ticks: 240 };

	confetti({ ...base, particleCount: 110, spread: 100, startVelocity: 48, colors: CONFETTI_COLORS, shapes: ["square", "circle"], scalar: 1.05 });
	confetti({ ...base, particleCount: 35, spread: 70, startVelocity: 40, colors: GOLD_COLORS, shapes: ["star"], scalar: 1.4 });

	if (gift.priority) {
		setTimeout(() => {
			confetti({ ...base, particleCount: 140, spread: 170, startVelocity: 58, colors: GOLD_COLORS, shapes: ["star"], scalar: 1.6 });
			confetti({ ...base, particleCount: 60, angle: 60, spread: 60, startVelocity: 65, origin: { x: 0, y: 0.9 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });
			confetti({ ...base, particleCount: 60, angle: 120, spread: 60, startVelocity: 65, origin: { x: 1, y: 0.9 }, colors: GOLD_COLORS, shapes: ["star", "circle"] });
		}, 280);
	}
}

async function playOpenAnimation(tile, gift) {
	const stage = $("#stage");

	copyTheme(tile, stage);
	stage.classList.toggle("is-priority", gift.priority);

	const stageBox = el("div", "stage__box");
	const rays = el("span", "stage__rays");
	rays.append(el("span"));
	const sparkles = el("span", "sparkles");
	sparkles.append(...Array.from({ length: SPARKLE_COUNT }, () => el("span", "sparkle")));
	stageBox.append(rays, buildBox({ withStageParts: true, gift }), sparkles);
	stage.replaceChildren(stageBox, el("p", "stage__hint", "Toca en cualquier lugar para saltar"));

	const SKIP = Symbol("skip");
	let skip;
	const skipped = new Promise((_, reject) => (skip = () => reject(SKIP)));
	skipped.catch(() => {});
	const onKey = (e) => {
		if (e.key === "Escape") {
			e.preventDefault();
			skip();
		}
	};
	stage.addEventListener("click", skip);
	document.addEventListener("keydown", onKey);
	const wait = (ms) => Promise.race([sleep(ms), skipped]);
	const phase = (name) => stage.classList.add(name);

	document.documentElement.classList.add("no-scroll");
	stage.hidden = false;
	tile.classList.add("is-flying");

	try {

		const target = stageBox.getBoundingClientRect();
		const source = tile.querySelector(".box")?.getBoundingClientRect();
		const inView = source && source.width > 0 && source.bottom > 0 && source.top < window.innerHeight;
		const from = inView
			? {
					x: source.left + source.width / 2 - (target.left + target.width / 2),
					y: source.top + source.height / 2 - (target.top + target.height / 2),
					s: source.width / target.width,
			  }
			: { x: 0, y: window.innerHeight * 0.6, s: 0.3 };
		stageBox.animate([{ transform: `translate(${from.x}px, ${from.y}px) scale(${from.s})` }, { transform: "none" }], {
			duration: T.fly,
			easing: "cubic-bezier(.34,1.3,.64,1)",
		});
		await wait(T.fly);

		phase("p-shake");
		await wait(T.shake);

		phase("p-untie");
		await wait(T.untie);

		phase("p-pop");
		fireConfetti(gift, stageBox);
		await wait(T.pop);

		phase("p-reveal");
		emit("gift:revealed");
		await wait(T.reveal + T.admire);

		phase("p-out");
		requestAnimationFrame(() => $(".stage__item", stage)?.classList.add("is-leaving"));
		await wait(T.out);
	} catch (err) {
		if (err !== SKIP) throw err;
	} finally {
		stage.removeEventListener("click", skip);
		document.removeEventListener("keydown", onKey);
		stage.hidden = true;
		stage.className = "stage";
		stage.replaceChildren();
		tile.classList.remove("is-flying");
		document.documentElement.classList.remove("no-scroll");
	}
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

function showDetail(gift) {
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

	const list = $("#dPlacesList");
	list.replaceChildren(...gift.otherPlaces.map((place) => el("li", "", place)));
	$("#dPlaces").hidden = gift.otherPlaces.length === 0;

	history.replaceState(null, "", `#regalo=${encodeURIComponent(gift.id)}`);
	document.documentElement.classList.add("no-scroll");
	if (!dialog.open) dialog.showModal();
	$(".dialog__card", dialog).scrollTop = 0;
}

function setupDialog() {
	const dialog = $("#giftDialog");
	$("#dClose").addEventListener("click", () => dialog.close());

	dialog.addEventListener("click", (e) => {
		if (e.target === dialog) dialog.close();
	});
	dialog.addEventListener("close", () => {
		document.documentElement.classList.remove("no-scroll");
		history.replaceState(null, "", window.location.pathname + window.location.search);
		if (state.finalePending) {
			state.finalePending = false;
			runFinale();
		}
	});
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
	const dialog = $("#giftDialog");
	if (dialog.open) dialog.close();
	openGift(id);
}

function showLoadError() {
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

async function init() {
	initSky();
	initLights();
	initLightsToggle();
	initMusic();
	initSanta();
	initMoon();
	initSnowman();
	initGarden();
	setupDialog();
	$("#rewrapBtn").addEventListener("click", rewrapAll);

	let data = null;
	try {
		const res = await fetch(DATA_URL, { cache: "no-cache" });
		if (!res.ok) throw new Error(`HTTP ${res.status} al cargar ${DATA_URL}`);
		data = await res.json();
	} catch (err) {
		console.error(err);
	}

	state.settings = data?.settings || {};
	startCountdown(state.settings.countdownTo);
	if (!data) {
		showLoadError();
		return;
	}

	try {
		state.money = new Intl.NumberFormat("es-MX", { style: "currency", currency: state.settings.currency || "MXN" });
	} catch {
		state.money = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" });
	}

	if (state.settings.title) {
		$("#siteTitle").textContent = state.settings.title;
	}

	state.gifts = normalizeGifts(data.gifts);
	state.byId = new Map(state.gifts.map((g) => [g.id, g]));
	state.opened = new Set([...loadOpened()].filter((id) => state.byId.has(id)));

	renderGifts();
	window.addEventListener("hashchange", handleHash);
	handleHash();
}

init();
