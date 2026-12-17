import './styles/main.css';
import { CONFIG } from './data/config.js';
import { COPY } from './data/copy.js';
import { detectFestival } from './data/festivals.js';
import { $, clamp, dateKey, esc } from './core/utils.js';
import { exportText, loadSave, nudgeTree, persist, seasonKey, store } from './core/state.js';
import { initAI } from './core/ai.js';
import {
  catchGlowNote, checkCapsules, doWater, giveLetter, pendingEcho,
  recordVisitor, rollDay, submitWish, tickCatPet
} from './core/game.js';
import { Sound } from './audio/sound.js';
import { canvasState, clearLayers, computeLayout, initCanvas } from './render/layout.js';
import { initArtAssets } from './render/artLoader.js';
import { getTree, spawnRustleLeaves, treeScale } from './render/tree.js';
import { buildCity, fogStrokes, makeWeatherParticles } from './render/environment.js';
import { catHitPos, eventLetterPos, ornamentAnchors, propPositions, visitorPos, wishFruitCoords } from './render/entities.js';
import { burst, drawScene, hitGlowNote, motes, spawnMote, syncMotes } from './render/effects.js';
import { el, initDomRefs, refreshHud, showCoach, toast, updateButtons } from './ui/hud.js';
import { closeSheet, initModal, openSheet } from './ui/modal.js';
import {
  isFocusRunning, panelCat, panelFocus, panelHole, panelLetters, panelMenu, panelOutside,
  panelPrivacy, panelSave, panelShare, panelStats, panelWish, panelWorkshop,
  showReply, startTimelapse, stopFocus, stopTimelapse
} from './ui/panels.js';
import { initMobileNative } from './mobile/native.js';

// roundRect 兜底（旧版 Safari）
if (!CanvasRenderingContext2D.prototype.roundRect) {
  CanvasRenderingContext2D.prototype.roundRect = function (x, y, w, h, r) {
    const rr = Math.min(typeof r === 'number' ? r : 0, w / 2, h / 2);
    this.moveTo(x + rr, y);
    this.arcTo(x + w, y, x + w, y + h, rr);
    this.arcTo(x + w, y + h, x, y + h, rr);
    this.arcTo(x, y + h, x, y, rr);
    this.arcTo(x, y, x + w, y, rr);
    this.closePath();
    return this;
  };
}

function resize() {
  const stage = $('#stage');
  const rect = stage.getBoundingClientRect();
  canvasState.W = Math.max(240, Math.round(rect.width));
  canvasState.H = Math.max(360, Math.round(rect.height));
  canvasState.DPR = Math.min(2, window.devicePixelRatio || 1);

  canvasState.cv.width = Math.round(canvasState.W * canvasState.DPR);
  canvasState.cv.height = Math.round(canvasState.H * canvasState.DPR);
  canvasState.cv.style.width = canvasState.W + 'px';
  canvasState.cv.style.height = canvasState.H + 'px';

  computeLayout();
  buildCity();
  makeWeatherParticles();
  clearLayers();
}

function tapScene(px, py) {
  const S = store.S, L = canvasState.L;
  // 0. 接光成曲（点击漂浮的发光微光球，随时即兴弹琴 + 掉微光）
  if (hitGlowNote(px, py)) {
    catchGlowNote();
    return;
  }
  // 0.5. 常驻活体橘猫（在家时可撸猫/喂小鱼干/收探险礼物）
  if (S.catPet && S.catPet.home) {
    const cp = catHitPos();
    if (Math.hypot(px - cp.x, py - cp.y) < cp.r) {
      panelCat();
      return;
    }
  }
  const cd = L.candle;
  if (Math.hypot(px - cd.x, py - (cd.y - 12)) < 24) {
    S.candleOn = S.candleOn === false ? true : false;
    persist(); Sound.chime();
    toast(S.candleOn ? '蜡烛重新点亮了。' : '吹灭了蜡烛，窗外月光更清楚。');
    return;
  }
  if (S.propsEquipped && S.propsEquipped.length) {
    const pos = propPositions(), today = dateKey(new Date());
    if (S.propsEquipped.indexOf('tea') >= 0 && Math.hypot(px - pos.tea.x, py - (pos.tea.y - 7)) < 22) {
      Sound.chime(); burst(6, pos.tea.x, pos.tea.y - 16, 0.5);
      if (S.teaOn !== today) { S.teaOn = today; S.glimmers += 1; persist(); refreshHud(); toast('喝了一口热茶，手心暖了。微光 +1', true); }
      else toast('茶还温着。');
      return;
    }
    if (S.propsEquipped.indexOf('vinyl') >= 0 && Math.hypot(px - pos.vinyl.x, py - (pos.vinyl.y - 6)) < 22) {
      Sound.chime(); toast('唱片轻轻转着，沙沙的底噪很好听。'); return;
    }
    if (S.propsEquipped.indexOf('milk') >= 0 && Math.hypot(px - pos.milk.x, py - pos.milk.y) < 20) {
      Sound.chime(); toast('温牛奶放在这儿，猫路过时会停下来。'); return;
    }
  }
  if (!S.eventDone && COPY.visitors.some((v) => v.id === S.event)) {
    const vp = visitorPos(S.event);
    if (vp && Math.hypot(px - vp.x, py - vp.y) < vp.r) {
      if (S.event === 'cat') Sound.meow(); else Sound.chime();
      burst(8, px, py, 0.7);
      recordVisitor(S.event);
      if (S.event !== 'cat') { S.eventDone = true; persist(); }
      return;
    }
  }
  const fruits = wishFruitCoords();
  for (let i = 0; i < fruits.length; i++) {
    if (Math.hypot(px - fruits[i].x, py - fruits[i].y) < 18) {
      Sound.chime(); burst(8, fruits[i].x, fruits[i].y, 0.6);
      toast(fruits[i].w.d.slice(5).replace('-', '.') + ' 实现的盼头：「' + fruits[i].w.t + '」', true);
      return;
    }
  }
  if (S.event === 'letter' && !S.eventDone) {
    const p = eventLetterPos();
    if (Math.hypot(px - p.x, py - p.y) < p.r * 2.1) {
      S.eventDone = true;
      S.glimmers += CONFIG.glimmer.letter;
      S.growth = Math.min(CONFIG.maxGrowth, S.growth + CONFIG.gain.letter);
      const l = giveLetter();
      store.dirty.tree = true; persist(); refreshHud(); syncMotes();
      Sound.chime(); burst(14, p.x, p.y, 1);
      if (l) {
        setTimeout(() => {
          openSheet('捡到一封小信', '',
            '<div class="letter-card"><div class="big">' + esc(l.text) + '</div>' +
            (l.rare ? '<div class="rare">少见的一封</div>' : '') + '</div>' +
            '<div class="hr"></div><button class="mini-btn" data-close style="width:100%">收进信匣</button>');
        }, 320);
      } else toast('信纸是空的，但摸起来是暖的。');
      return;
    }
  }
  if (S.event === 'stars' && !S.eventDone) {
    const anchors = ornamentAnchors(), k = treeScale();
    for (let i = 0; i < anchors.length; i++) {
      const ax = L.treeBase.x + anchors[i].x * k, ay = L.treeBase.y + anchors[i].y * k;
      if (Math.hypot(px - ax, py - ay) < 26) {
        S.eventDone = true; S.glimmers += 2; persist(); refreshHud();
        Sound.chime(); burst(18, ax, ay, 1.2);
        toast('你碰到一颗星星，它就亮了一下。', true);
        return;
      }
    }
  }
  if (S.event === 'rainbow' && !S.eventDone) {
    S.eventDone = true; S.glimmers += 2; persist(); refreshHud();
    toast('雨停了，天边有一道很淡的彩虹。', true);
    return;
  }
  // 轻点树冠：微晃沙沙摇曳并抖落 2–3 片小叶/花瓣
  const k = treeScale();
  const canopyX = L.treeBase.x;
  const canopyY = L.treeBase.y - Math.max(36, k * 0.56);
  const canopyR = Math.max(42, k * 0.46);
  if (Math.hypot(px - canopyX, py - canopyY) < canopyR) {
    nudgeTree(px >= canopyX ? -1 : 1, 0.16);
    spawnRustleLeaves(3, px, py);
    burst(4, px, py, 0.42);
    Sound.chime();
    return;
  }
  if (py < L.sillY) {
    burst(4, px, py, 0.4); Sound.chime();
  } else if (px > L.pot.cx - L.pot.w / 2 && px < L.pot.cx + L.pot.w / 2 && py > L.pot.topY && py < L.pot.baseY) {
    S.glimmers += 1; persist(); refreshHud();
    toast('土是湿的。微光 +1', true);
  }
}

function bindEvents() {
  const cv = canvasState.cv;
  el.water.addEventListener('click', () => { Sound.init(); doWater(); });
  el.wish.addEventListener('click', () => panelWish());
  $('#btnFocus').addEventListener('click', () => { Sound.init(); panelFocus(); Sound.chime(); });
  $('#btnFocusStop').addEventListener('click', () => { stopFocus(); toast('先收起来了。随时可以再来。'); });
  $('#btnTlClose').addEventListener('click', () => stopTimelapse());
  el.sound.addEventListener('click', () => {
    store.S.sound = !store.S.sound;
    Sound.setEnabled(store.S.sound);
    if (store.S.sound) Sound.init();
    persist(); refreshHud();
  });
  el.menu.addEventListener('click', () => panelMenu());
  const weatherEl = document.querySelector('.weather-line');
  if (weatherEl) weatherEl.addEventListener('click', () => { panelWorkshop('season'); Sound.chime(); });

  document.querySelectorAll('[data-panel]').forEach((b) => {
    b.addEventListener('click', () => {
      const p = b.dataset.panel;
      if (p === 'hole') panelHole();
      else if (p === 'outside') panelOutside();
      else if (p === 'workshop') { store.S.shopSeen = true; panelWorkshop(); }
      else if (p === 'letters') panelLetters();
      else if (p === 'share') panelShare();
      Sound.chime();
    });
  });

  let dragStroke = null, downPt = null, moved = false, lastBrushAt = 0;
  cv.addEventListener('pointerdown', (e) => {
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    downPt = { x: px, y: py }; moved = false;
    const gl = canvasState.L.glass;
    if (px >= gl.x && px <= gl.x + gl.w && py >= gl.y && py <= gl.y + gl.h) {
      dragStroke = { pts: [{ x: px, y: py }], age: 0 };
    } else dragStroke = null;
  });
  cv.addEventListener('pointermove', (e) => {
    const r = cv.getBoundingClientRect();
    const px = e.clientX - r.left, py = e.clientY - r.top;
    const prevX = store.pointer.x;
    store.pointer.x = px; store.pointer.y = py; store.pointer.active = true;
    // 轻拂树冠时让枝叶随指尖微晃并飘落一两片叶子
    const L = canvasState.L;
    if (dragStroke && store.time - lastBrushAt > 0.42 && L.treeBase) {
      const k = treeScale();
      const cy = L.treeBase.y - Math.max(36, k * 0.56);
      if (Math.hypot(px - L.treeBase.x, py - cy) < Math.max(44, k * 0.46)) {
        lastBrushAt = store.time;
        nudgeTree(px >= prevX ? 1 : -1, 0.11);
        spawnRustleLeaves(2, px, py);
      }
    }
    if (!dragStroke) return;
    if (Math.hypot(px - downPt.x, py - downPt.y) > 8) {
      if (!moved) { fogStrokes.push(dragStroke); moved = true; }
      dragStroke.pts.push({ x: px, y: py });
      if (fogStrokes.length > 24) fogStrokes.shift();
    }
  });
  cv.addEventListener('pointerleave', () => { store.pointer.active = false; });
  cv.addEventListener('pointerup', () => {
    if (downPt && !moved) tapScene(downPt.x, downPt.y);
    dragStroke = null; downPt = null; moved = false;
  });
  cv.addEventListener('pointercancel', () => { dragStroke = null; downPt = null; moved = false; });

  const introBtn = $('#btnStart');
  if (introBtn) introBtn.addEventListener('click', () => {
    const enter = () => {
      store.S.seenIntro = true; persist();
      el.intro.classList.add('gone');
      Sound.init();
      setTimeout(() => showCoach(true), 900);
    };
    if (!store.S.privacyAccepted) panelPrivacy(enter);
    else enter();
  });

  const unlockAudio = () => {
    if (store.S && store.S.sound !== false) {
      Sound.init();
      Sound.resume();
    }
  };
  document.addEventListener('pointerdown', unlockAudio, { once: true });
  document.addEventListener('touchend', unlockAudio, { once: true, passive: true });
  document.addEventListener('visibilitychange', () => {
    if (!store.S || !store.S.sound) return;
    if (document.visibilityState === 'visible') {
      Sound.setEnabled(true);
      Sound.resume();
    } else if (!isFocusRunning()) {
      Sound.setEnabled(false);
    }
  });
  window.addEventListener('pageshow', () => {
    if (store.S && store.S.sound) Sound.resume();
  });

  // iOS 软键盘弹起时把弹窗平滑顶到可视区上方，避免输入框被键盘遮挡
  if (window.visualViewport) {
    const syncKb = () => {
      const kbOpen = window.innerHeight - window.visualViewport.height > 120;
      el.modal.classList.toggle('kb-up', kbOpen);
    };
    window.visualViewport.addEventListener('resize', syncKb);
  }

  let rt = null;
  const onResize = () => { clearTimeout(rt); rt = setTimeout(resize, 120); };
  window.addEventListener('resize', onResize);
  if (window.ResizeObserver) new ResizeObserver(onResize).observe($('#stage'));
}

let lastTs = 0;
function loop(ts) {
  if (!lastTs) lastTs = ts;
  const elapsed = (ts - lastTs) / 1000;
  // 省电助眠模式限帧 ~30fps
  if (store.S && store.S.lowPower && elapsed < 0.032) {
    requestAnimationFrame(loop);
    return;
  }
  let dt = elapsed;
  lastTs = ts;
  if (dt > 0.06) dt = 0.06;
  store.time += dt;

  const maxMotes = (store.S && store.S.lowPower) ? 5 : clamp(3 + Math.floor(store.S.glimmers / 22), 3, 12);
  if (motes.length < maxMotes && Math.random() < 0.02) {
    motes.push(spawnMote(false));
  }
  if (Math.floor(store.time) !== Math.floor(store.time - dt)) tickCatPet();
  drawScene(dt);
  requestAnimationFrame(loop);
}

function boot() {
  store.S = loadSave();
  store.anim.visGrowth = store.S.growth;
  store.anim.growFrom = store.S.growth;
  store.anim.growTo = store.S.growth;
  Sound.enabled = store.S.sound !== false;
  initCanvas();
  initArtAssets();
  initDomRefs();
  initModal();
  initAI();

  resize();
  const r = rollDay();
  refreshHud();
  updateButtons();
  syncMotes();
  bindEvents();

  initMobileNative({
    onBackButton(mode) {
      if (mode === 'warnExit') {
        toast('再按一次返回键退出窗边');
        return true;
      }
      if ($('#timelapse').classList.contains('on')) { stopTimelapse(); return true; }
      if (el.modal.classList.contains('open')) { closeSheet(); return true; }
      return false;
    },
    onAppStateChange(isActive) {
      if (!store.S.sound) return;
      if (isActive) {
        Sound.setEnabled(true);
        Sound.resume();
      } else if (!isFocusRunning()) {
        // 非专注助眠模式下切后台自动静音，专注模式下继续后台陪伴
        Sound.setEnabled(false);
      }
    }
  });

  window.HopeTree = {
    get state() { return store.S; },
    set(patch) {
      Object.assign(store.S, patch || {});
      store.anim.visGrowth = store.S.growth;
      store.anim.growFrom = store.S.growth;
      store.anim.growTo = store.S.growth;
      store.anim.growT = 1;
      store.dirty.tree = true; store.dirty.sky = true; store.dirty.frame = true;
      persist(); refreshHud(); updateButtons(); syncMotes();
    },
    water: doWater,
    wish: (t) => submitWish(t, showReply),
    tree: getTree,
    season: seasonKey,
    setSeason(k) { store.S.seasonLock = k; store.dirty.bg = true; store.dirty.tree = true; store.dirty.sky = true; store.dirty.frame = true; persist(); },
    workshop: panelWorkshop,
    outside: panelOutside,
    focus: panelFocus,
    timelapse: startTimelapse,
    stats: panelStats,
    archive: panelSave,
    exportSave: exportText,
    coach: showCoach,
    save: persist
  };

  if (store.S.seenIntro) el.intro.classList.add('gone');
  requestAnimationFrame(loop);

  if (store.S.seenIntro) {
    setTimeout(() => {
      if (store.S.sleepy) { toast('小树睡了一觉。今天它醒着等你。', true); store.S.sleepy = false; persist(); }
      else if (store.S.bonus) { toast('连来了 ' + store.S.streak + ' 天。土里多了 5 颗微光。', true); store.S.bonus = false; persist(); }
      else if (r.newLetter) toast('树洞里多了一封小信。', true);
    }, 900);
  } else {
    setTimeout(() => { store.S.sleepy = false; store.S.bonus = false; }, 500);
  }

  const today = dateKey(new Date());
  const dueCap = checkCapsules(today);
  if (dueCap) {
    setTimeout(() => {
      openSheet('时间胶囊破土了', '你在 ' + dueCap.d + ' 埋给今天的自己：',
        '<div class="letter-card"><div class="big">「' + esc(dueCap.t) + '」</div></div>' +
        '<div class="hr"></div><button class="mini-btn" data-close style="width:100%">收好 · 微光 +' + CONFIG.glimmer.capsule + '</button>');
      Sound.chime();
    }, 1100);
  } else if (pendingEcho() && store.S.seenIntro) {
    setTimeout(() => toast('树洞里有一句之前的盼头在等你回响。', true), 1800);
  }
  if (store.S.gift) {
    setTimeout(() => { toast(store.S.gift, true); store.S.gift = null; persist(); }, 2400);
  }
  if (store.S.bottleIn && store.S.bottleIn.d === today) {
    setTimeout(() => toast('窗台上多了一个漂流瓶。', true), 3400);
  }
  const fest = detectFestival(store.S.festival);
  if (fest && store.S.seenIntro) {
    setTimeout(() => toast(fest.name + ' · ' + fest.line, true), 4200);
  }
  setTimeout(() => showCoach(false), 1400);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
