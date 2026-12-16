import { COPY } from '../data/copy.js';
import { dateKey } from './utils.js';

export const SAVE_KEY = 'hopeTree.save.v1';
export const SCHEMA_VERSION = 6;

export function newSave() {
  const today = dateKey(new Date());
  return {
    v: SCHEMA_VERSION,
    anonId: null,
    seenBottleIds: [],
    hiddenBottles: [],
    bottlesApi: '',
    born: today,
    day: 1,
    growth: 0,
    glimmers: 12,
    wateredOn: null,
    wishedOn: null,
    openedOn: null,
    lastSeen: null,
    streak: 0,
    totalWater: 0,
    weatherDate: null,
    weather: 'rain',
    eventDate: null,
    event: 'none',
    eventDone: false,
    wishes: [],
    todos: [],
    letters: [],
    serials: [],
    achievements: [],
    owned: [],
    equipped: [],
    sound: true,
    seenIntro: false,
    privacyAccepted: false,
    lowPower: false,
    festival: null,
    seasonLock: null,
    seasonOwned: [],
    view: 'city',
    viewsOwned: ['city'],
    pot: 'clay',
    potsOwned: ['clay'],
    propsOwned: [],
    propsEquipped: [],
    species: 'hope',
    speciesOwned: ['hope'],
    forest: [],
    candleOn: true,
    mood: 'calm',
    teaOn: null,
    capsules: [],
    visitors: {},
    musicStyle: 'piano',
    mixer: { rain: 0.65, piano: 0.75, fire: 0, wave: 0, night: 0 },
    catPet: { home: true, outUntil: 0, affection: 0, pendingGift: null },
    catchDay: null,
    catchCount: 0,
    chatOn: null,
    chatIdx: 0,
    neighbors: {},
    stats: { opens: 0, waters: 0, wishes: 0, shares: 0, nbrWaters: 0, focusMins: 0, echoes: 0, todosDone: 0, notesCaught: 0, days: [] },
    coach: 0,
    gift: null
  };
}

/**
 * 正式存档迁移器：保证 v0.1 / v1.0 / v2.0 存档平滑升级不丢树
 */
export function migrateSave(raw) {
  const base = newSave();
  if (!raw || typeof raw !== 'object') return base;
  const s = Object.assign(base, raw);
  s.v = SCHEMA_VERSION;

  if (!s.stats || typeof s.stats !== 'object') s.stats = base.stats;
  else {
    for (const k in base.stats) if (s.stats[k] == null) s.stats[k] = base.stats[k];
  }
  if (!s.mixer || typeof s.mixer !== 'object') s.mixer = base.mixer;
  else {
    for (const k in base.mixer) if (s.mixer[k] == null) s.mixer[k] = base.mixer[k];
  }
  if (!s.neighbors || typeof s.neighbors !== 'object') s.neighbors = {};
  if (!s.visitors || typeof s.visitors !== 'object') s.visitors = {};
  if (!s.catPet || typeof s.catPet !== 'object') s.catPet = base.catPet;
  if (!s.musicStyle) s.musicStyle = 'piano';

  const arrayFields = [
    'seasonOwned', 'owned', 'equipped', 'wishes', 'todos', 'letters', 'serials', 'achievements',
    'viewsOwned', 'potsOwned', 'propsOwned', 'propsEquipped',
    'speciesOwned', 'forest', 'capsules', 'seenBottleIds', 'hiddenBottles'
  ];
  arrayFields.forEach((k) => {
    if (!Array.isArray(s[k])) s[k] = base[k];
  });

  if (s.viewsOwned.indexOf('city') < 0) s.viewsOwned.unshift('city');
  if (s.potsOwned.indexOf('clay') < 0) s.potsOwned.unshift('clay');
  if (s.speciesOwned.indexOf('hope') < 0) s.speciesOwned.unshift('hope');
  delete s.card;
  delete s.adOn;
  delete s.freeOrnOn;
  return s;
}

export function loadSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return newSave();
    return migrateSave(JSON.parse(raw));
  } catch (e) {
    return newSave();
  }
}

export const store = {
  S: null,
  time: 0,
  tlGrowth: null,
  pointer: { x: 0, y: 0, active: false },
  dirty: { bg: true, sky: true, frame: true, tree: true }
};

export function persist() {
  try {
    localStorage.setItem(SAVE_KEY, JSON.stringify(store.S));
  } catch (e) {}
}

export function exportText() {
  return JSON.stringify({
    app: 'hopeTree',
    v: SCHEMA_VERSION,
    at: dateKey(new Date()),
    data: store.S
  });
}

export function bumpStat(k, n) {
  const S = store.S;
  if (!S.stats) S.stats = newSave().stats;
  S.stats[k] = (S.stats[k] || 0) + (n == null ? 1 : n);
}

export function realSeason() {
  const m = new Date().getMonth() + 1;
  if (m === 12 || m <= 2) return 'winter';
  if (m <= 5) return 'spring';
  if (m <= 8) return 'summer';
  return 'autumn';
}

export function seasonKey() {
  const S = store.S;
  return (S && S.seasonLock && COPY.seasons[S.seasonLock]) ? S.seasonLock : realSeason();
}

export function currentSpecies() {
  const id = (store.S && store.S.species) || 'hope';
  return COPY.species.find((x) => x.id === id) || COPY.species[0];
}

export function activeGrowth() {
  return store.tlGrowth != null ? store.tlGrowth : store.S.growth;
}
