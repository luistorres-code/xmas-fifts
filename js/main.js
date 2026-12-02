import { startCountdown } from "./modules/countdown.js";
import { loadGiftData, normalizeGifts } from "./modules/data.js";
import { setCurrency } from "./modules/format.js";
import { initCat } from "./modules/cat.js";
import { initGarden } from "./modules/garden.js";
import { initGifts, showLoadError } from "./modules/gifts.js";
import { initLights, initLightsToggle } from "./modules/lights.js";
import { initMoon } from "./modules/moon.js";
import { initMusic } from "./modules/music.js";
import { initSanta } from "./modules/santa.js";
import { initSky } from "./modules/sky.js";
import { initSnowman } from "./modules/snowman.js";
import { $ } from "./modules/utils.js";

initSky();
initLights();
initLightsToggle();
initMusic();
initMoon();
initSanta();
initSnowman();
initGarden();
initCat();

const data = await loadGiftData();
const settings = data?.settings ?? {};

startCountdown(settings.countdownTo);
if (settings.title) $("#siteTitle").textContent = settings.title;
if (settings.currency) setCurrency(settings.currency);

if (data) initGifts(normalizeGifts(data.gifts));
else showLoadError();
