import { CONFIG, STAGE_UP_TEXT } from '../data/config.js';
import { COPY } from '../data/copy.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { dateKey, dayDiff, hashStr, pick } from './utils.js';
import { bumpStat, newSave, persist, seasonKey, store, triggerGrowAnim } from './state.js';
import { Sound } from '../audio/sound.js';
import { canvasState } from '../render/layout.js';
import { spawnRustleLeaves, stageIndex, treeScale } from '../render/tree.js';
import { makeWeatherParticles } from '../render/environment.js';
import { burst, startWaterFx, syncMotes } from '../render/effects.js';
import { refreshHud, showCoach, toast, updateButtons } from '../ui/hud.js';
import { hapticLight, hapticMedium, hapticSuccess } from '../mobile/native.js';

export function weatherSlotKey(d) {
  const dt = d || new Date();
  return dateKey(dt) + ':' + Math.floor(dt.getHours() / 3);
}

export function pickWeather(key, sea) {
  const h = hashStr('w:' + key) % 100;
  const s = sea || seasonKey();
  if (s === 'spring') {
    if (h < 42) return 'petal';
    if (h < 68) return 'sunbeam';
    if (h < 86) return 'mist';
    return 'rain';
  }
  if (s === 'summer') {
    if (h < 42) return 'sunbeam';
    if (h < 72) return 'fireflies';
    if (h < 90) return 'storm';
    return 'stars';
  }
  if (s === 'autumn') {
    if (h < 46) return 'leaves';
    if (h < 76) return 'clear';
    if (h < 90) return 'sunbeam';
    return 'rain';
  }
  // winter
  if (h < 48) return 'snow';
  if (h < 76) return 'clear';
  if (h < 92) return 'stars';
  return 'mist';
}

export function setWeather(w, lock) {
  const S = store.S;
  if (!S) return;
  S.weather = w;
  S.weatherLock = lock ? w : null;
  S.weatherSlot = weatherSlotKey();
  store.dirty.sky = true;
  makeWeatherParticles();
  Sound.applyMixer();
  persist();
  refreshHud();
}

export function pickEvent(key, weather) {
  const S = store.S;
  const h = hashStr('e:' + key) % 100;
  const props = (S && S.propsEquipped) || [];
  const eq = (S && S.equipped) || [];
  const w = weather || (S && S.weather) || 'rain';
  if (h < 12) return 'letter';
  if (h < 20) return 'stars';
  if (h < 27 && w === 'rain') return 'rainbow';

  const pool = [];
  if (w === 'rain' || w === 'mist' || props.indexOf('milk') >= 0) pool.push('cat', 'cat');
  if (w === 'rain' || w === 'mist' || w === 'storm') pool.push('sparrow', 'sparrow');
  if (w === 'clear' || w === 'stars' || w === 'leaves') pool.push('owl', 'owl');
  if (w === 'fireflies' || w === 'stars' || eq.indexOf('bell') >= 0 || eq.indexOf('chime') >= 0) pool.push('firefly', 'firefly');
  if (props.indexOf('vinyl') >= 0 || w === 'petal' || h % 2 === 0) pool.push('plane');
  if (w === 'snow') pool.push('snowman', 'snowman', 'snowman');
  if (!pool.length) pool.push('cat', 'sparrow', 'owl', 'plane');
  if (h < 82) return pool[hashStr('v:' + key) % pool.length];
  return 'none';
}

export function giveLetter() {
  const S = store.S;
  const pool = COPY.letters.filter((l) => S.letters.indexOf(l.id) < 0);
  if (!pool.length) return null;
  const rare = pool.filter((l) => l.rare);
  const common = pool.filter((l) => !l.rare);
  let l = null;
  if (rare.length && Math.random() < 0.18) l = rare[Math.floor(Math.random() * rare.length)];
  else if (common.length) l = common[Math.floor(Math.random() * common.length)];
  else l = pool[Math.floor(Math.random() * pool.length)];
  S.letters.push(l.id);
  persist();
  return l;
}

export function dailyExtras(today) {
  const S = store.S;
  if (!S.stats) S.stats = newSave().stats;
  if (!S.stats.days) S.stats.days = [];
  if (S.stats.days.indexOf(today) < 0) S.stats.days.push(today);
  if (S.stats.days.length > 400) S.stats.days = S.stats.days.slice(-400);

  const targetSerials = Math.min(COPY.serials.length, Math.floor((S.day + 1) / 2));
  for (let i = 0; i < targetSerials; i++) {
    if (S.serials.indexOf(COPY.serials[i].id) < 0) S.serials.push(COPY.serials[i].id);
  }

  const y = dateKey(new Date(Date.now() - 86400000));
  let helped = false;
  COPY.neighbors.forEach((n) => {
    const st = S.neighbors[n.id] || (S.neighbors[n.id] = {});
    if (st.w === y) { st.w = null; helped = true; }
  });
  if (helped && hashStr('gift:' + today) % 100 < 60) {
    S.glimmers += CONFIG.glimmer.gift;
    S.gift = COPY.gifts[hashStr('giftT:' + today) % COPY.gifts.length];
  }

  if ((!S.bottleIn || S.bottleIn.d !== today) && hashStr('bottle:' + today) % 100 < 33) {
    const i = hashStr('bt:' + today) % COPY.bottles.length;
    const froms = ['从楼上传下来的', '从很远的河边漂来的', '不知道谁放在窗台上的'];
    S.bottleIn = { d: today, from: froms[i % froms.length], text: COPY.bottles[i] };
  }
}

export function rollDay() {
  const S = store.S;
  const today = dateKey(new Date());
  const days = dayDiff(S.born, today) + 1;
  if (days > S.day) S.day = days;

  const slot = weatherSlotKey();
  if (S.weatherDate !== today) {
    S.weatherDate = today;
    S.weatherSlot = slot;
    if (!S.weatherLock) S.weather = pickWeather(slot, seasonKey());
    S.event = pickEvent(today, S.weather);
    if (S.event === 'rainbow' && !S.weatherLock) S.weather = 'rain';
    S.eventDone = false;
    store.dirty.sky = true;
    makeWeatherParticles();
  } else if (!S.weatherLock && S.weatherSlot !== slot) {
    S.weatherSlot = slot;
    S.weather = pickWeather(slot, seasonKey());
    store.dirty.sky = true;
    makeWeatherParticles();
  }
  Sound.applyMixer();

  let newLetter = false;
  if (S.openedOn !== today) {
    const gap = S.lastSeen ? dayDiff(S.lastSeen, today) : 0;
    S.streak = (gap === 1) ? S.streak + 1 : 1;
    if (gap > 1) S.sleepy = true;
    S.lastSeen = today;
    S.openedOn = today;
    S.glimmers += CONFIG.glimmer.open;
    bumpStat('opens');
    if (S.streak > 1 && S.streak % 3 === 0) {
      S.glimmers += 5;
      S.bonus = true;
    }
    if (S.day % 3 === 0) newLetter = !!giveLetter();
    persist();
  }
  dailyExtras(today);
  persist();
  checkAchievements(true);
  return { newLetter };
}

export function checkAchievements(silent) {
  const S = store.S;
  if (!S) return;
  if (!Array.isArray(S.achievements)) S.achievements = [];
  let unlocked = 0;
  ACHIEVEMENTS.forEach((a) => {
    if (S.achievements.indexOf(a.id) >= 0) return;
    if (a.check(S)) {
      S.achievements.push(a.id);
      S.glimmers += a.reward;
      unlocked++;
      if (!silent) {
        hapticSuccess();
        setTimeout(() => toast('剪贴簿多了一枚章：' + a.name, true), 650);
      }
    }
  });
  if (unlocked) { persist(); refreshHud(); syncMotes(); }
}

export function recordVisitor(id) {
  const S = store.S;
  const v = COPY.visitors.find((x) => x.id === id);
  if (!v) return;
  const rec = S.visitors[id] || (S.visitors[id] = { count: 0, keepsake: false });
  rec.count++;
  if (rec.count >= 2 && !rec.keepsake) {
    rec.keepsake = true;
    S.glimmers += 5;
    toast(v.name + ' 留下了一件纪念物：' + v.keepsake + '（微光 +5）', true);
  } else {
    toast(v.line, true);
  }
  persist();
  refreshHud();
  checkAchievements();
}

export function checkCapsules(today) {
  const S = store.S;
  if (!S.capsules || !S.capsules.length) return null;
  const due = S.capsules.find((c) => !c.opened && c.due <= today);
  if (!due) return null;
  due.opened = true;
  S.glimmers += CONFIG.glimmer.capsule;
  persist();
  refreshHud();
  return due;
}

export function pendingEcho() {
  const today = dateKey(new Date());
  return store.S.wishes.find((w) => w.d < today && !w.echo);
}

export function castBottle(text) {
  const S = store.S;
  if (!S.bottles) S.bottles = [];
  S.bottles.unshift({ d: dateKey(new Date()), t: text.slice(0, 40) });
  if (S.bottles.length > 30) S.bottles.pop();
  persist();
}

export function doWater(silent) {
  const S = store.S;
  const today = dateKey(new Date());
  if (S.wateredOn === today) {
    toast(pick(COPY.waterCold, Math.floor(store.time / 3)), false);
    Sound.chime();
    return;
  }
  const before = stageIndex(S.growth);
  S.growth = Math.min(CONFIG.maxGrowth, S.growth + CONFIG.gain.water);
  const after = stageIndex(S.growth);
  S.glimmers += CONFIG.glimmer.water;
  S.totalWater++;
  S.wateredOn = today;
  bumpStat('waters');
  triggerGrowAnim(S.growth, { delay: 0.42, isStageUp: after > before });
  persist();
  refreshHud();
  updateButtons();
  syncMotes();
  startWaterFx();
  hapticMedium();
  if (!silent) Sound.pour();
  setTimeout(() => showCoach(true), 1600);
  checkAchievements();

  const L = canvasState.L;
  setTimeout(() => {
    spawnRustleLeaves(after > before ? 11 : 4);
    burst(after > before ? 16 : 6, L.treeBase.x, L.treeBase.y - treeScale() * 0.55, after > before ? 1.05 : 0.6);
  }, 620);

  if (after > before) {
    setTimeout(() => {
      toast(STAGE_UP_TEXT[CONFIG.stages[after].name] || '它长大了一点。', true);
      hapticSuccess();
      Sound.chime();
    }, 950);
  } else {
    setTimeout(() => toast('微光 +' + CONFIG.glimmer.water, true), 520);
  }
}

export function submitWish(text, onReply) {
  const S = store.S;
  const today = dateKey(new Date());
  if (S.wishedOn === today) { toast('今天已经写过了。明天再来写一句。'); return; }
  const before = stageIndex(S.growth);
  S.wishes.unshift({ d: today, t: text.slice(0, CONFIG.maxWishLength) });
  S.growth = Math.min(CONFIG.maxGrowth, S.growth + CONFIG.gain.wish);
  const after = stageIndex(S.growth);
  S.glimmers += CONFIG.glimmer.wish;
  S.wishedOn = today;
  bumpStat('wishes');
  triggerGrowAnim(S.growth, { delay: 0.25, isStageUp: after > before });
  persist();
  refreshHud();
  updateButtons();
  const L = canvasState.L;
  burst(10, L.treeBase.x, L.treeBase.y - treeScale() * 0.45, 0.8);
  spawnRustleLeaves(after > before ? 10 : 3);
  Sound.chime();
  if (onReply) onReply(text);
  checkAchievements();
  setTimeout(() => showCoach(true), 2400);
}

/* ============================ 接光成曲 ============================ */
let noteCombo = 0;
export function catchGlowNote() {
  const S = store.S, today = dateKey(new Date());
  if (S.catchDay !== today) { S.catchDay = today; S.catchCount = 0; }
  Sound.init();
  Sound.playGlowNote(noteCombo++);
  hapticLight();
  bumpStat('notesCaught');
  if (S.catchCount < 15) {
    S.catchCount++;
    S.glimmers += 1;
    persist(); refreshHud(); syncMotes();
    if (S.catchCount === 1 || S.catchCount % 5 === 0) {
      toast('接住了一点光（' + S.catchCount + '/15）', true);
    }
  } else {
    persist();
  }
  checkAchievements();
}

/* ============================ 配方引客（轻探索发现） ============================ */
export function matchVisitorRecipes() {
  const S = store.S;
  const props = S.propsEquipped || [], eq = S.equipped || [], m = S.mixer || {};
  const matched = [];
  if (S.candleOn !== false && props.indexOf('milk') >= 0) matched.push('cat');
  if ((S.weather === 'rain' || S.weather === 'mist' || S.weather === 'storm') && S.candleOn === false) matched.push('sparrow');
  if (S.view === 'forest' || ((S.weather === 'stars' || S.weather === 'clear' || S.weather === 'leaves') && S.candleOn === false)) matched.push('owl');
  if (S.weather === 'fireflies' || ((eq.indexOf('bell') >= 0 || eq.indexOf('chime') >= 0) && (m.night || 0) >= 0.2)) matched.push('firefly');
  if (props.indexOf('vinyl') >= 0 && (S.musicStyle === 'guitar' || S.musicStyle === 'radio')) matched.push('plane');
  if (S.weather === 'snow' || (seasonKey() === 'winter' && S.candleOn !== false)) matched.push('snowman');
  return matched;
}

export function summonByRecipe() {
  const S = store.S;
  const matched = matchVisitorRecipes();
  if (!matched.length) return null;
  // 优先挑还没见过或纪念物未齐的访客
  const unseen = matched.filter((id) => !S.visitors[id] || !S.visitors[id].keepsake);
  const pickId = unseen.length ? unseen[0] : matched[Math.floor(Math.random() * matched.length)];
  if (pickId === 'cat') {
    S.catPet.home = true; S.catPet.outUntil = 0;
    recordVisitor('cat');
    return COPY.visitors.find((v) => v.id === 'cat');
  }
  S.event = pickId;
  S.eventDone = false;
  persist();
  return COPY.visitors.find((v) => v.id === pickId);
}

/* ============================ 活体小猫探险状态检查 ============================ */
export function tickCatPet() {
  const pet = store.S && store.S.catPet;
  if (!pet || pet.home || !pet.outUntil) return;
  if (Date.now() >= pet.outUntil) {
    pet.home = true;
    pet.outUntil = 0;
    const find = COPY.catFinds[Math.floor(Math.random() * COPY.catFinds.length)];
    pet.pendingGift = find;
    persist();
    Sound.meow();
    toast('小猫溜达回来了，嘴里好像叼着东西（点它看看）。', true);
  }
}
