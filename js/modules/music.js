import { $, el, emit, readStorage, reduceMotion, sleep, writeStorage } from "./utils.js";

const VOLUME_KEY = "xmasGifts.volume";
const FADE_SECONDS = 0.8;

const isIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export function initMusic() {
	const wrap = $("#music");
	const button = $("#musicToggle");
	const slider = $("#musicVolume");
	const audio = $("#song");
	if (!wrap || !button || !audio) return;

	const notes = el("span", "music__notes");
	notes.setAttribute("aria-hidden", "true");
	notes.append(el("span", "", "♪"), el("span", "", "♫"), el("span", "", "♪"));
	button.append(notes);

	const saved = readStorage(VOLUME_KEY, 0.6);
	let volume = saved >= 0 && saved <= 1 ? saved : 0.6;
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

	const dance = (strand) => {
		analyser.getByteFrequencyData(bins);
		strand.style.setProperty("--beat-low", band(0, 1, 6));
		strand.style.setProperty("--beat-mid", band(1, 6, 24));
		strand.style.setProperty("--beat-high", band(2, 24, 64));
		frame = requestAnimationFrame(() => dance(strand));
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
		const strand = $(".lights");
		if (analyser && strand && !reduceMotion.matches) {
			cancelAnimationFrame(frame);
			dance(strand);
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
		writeStorage(VOLUME_KEY, volume);
	});
}
