import { CONFIG } from '../data/config.js';
import { COPY } from '../data/copy.js';
import { ACHIEVEMENTS } from '../data/achievements.js';
import { $, clamp, dateKey, dayDiff, esc, parseKey } from '../core/utils.js';
import {
  bumpStat, currentSpecies, exportText, loadSave, newSave,
  persist, realSeason, SAVE_KEY, seasonKey, store
} from '../core/state.js';
import { smartReply } from '../core/ai.js';
import {
  fetchRandomBottle, formatTimeAgo, isOnlineBottlesEnabled,
  reportBottle, sendBottleOnline, warmBottle
} from '../core/bottlesApi.js';
import { castBottle, checkAchievements, giveLetter, matchVisitorRecipes, pendingEcho, pickEvent, pickWeather, recordVisitor, rollDay, setWeather, submitWish, summonByRecipe, weatherSlotKey } from '../core/game.js';
import { Sound } from '../audio/sound.js';
import { canvasState } from '../render/layout.js';
import { buildTree, drawTreeShape, stageIndex, treePal, treeScale } from '../render/tree.js';
import { burst, syncMotes } from '../render/effects.js';
import { refreshHud, toast, updateButtons } from './hud.js';
import { closeSheet, openSheet } from './modal.js';
import { drawShareCard } from './shareCard.js';
import { hapticLight, hapticSuccess, shareOrSaveCard } from '../mobile/native.js';

/* ============================ 面板：写盼头 / 埋胶囊 ============================ */
export function showReply(text) {
  openSheet('树洞收下了', '',
    '<div class="reply"><span class="quoted">「' + esc(text) + '」</span>' + esc(smartReply(text)) + '</div>' +
    '<div class="hr"></div>' +
    '<div style="display:flex;gap:9px"><button class="mini-btn plain" data-close style="flex:1">去树下待一会儿</button></div>' +
    '<p class="tip" style="text-align:center;margin-top:14px">微光 +' + CONFIG.glimmer.wish + ' · 成长 +' + CONFIG.gain.wish + '</p>');
}

export function panelWish(tab) {
  const S = store.S, cur = tab || 'wish', today = dateKey(new Date());
  const tabsHtml = '<div class="tabs">' +
    '<button class="tab' + (cur === 'wish' ? ' on' : '') + '" data-wtab="wish">明天的盼头</button>' +
    '<button class="tab' + (cur === 'todo' ? ' on' : '') + '" data-wtab="todo">今日轻待办</button>' +
    '<button class="tab' + (cur === 'capsule' ? ' on' : '') + '" data-wtab="capsule">埋时间胶囊</button></div>';

  if (cur === 'todo') {
    const todayTodos = (S.todos || []).filter((t) => t.d === today);
    const listHtml = todayTodos.length
      ? todayTodos.map((t) =>
        '<div class="visitor-card' + (t.done ? ' seen' : '') + '" data-td="' + t.id + '" style="cursor:pointer;padding:10px 12px">' +
        '<div class="ic" style="flex:0 0 26px;height:26px;font-size:12px">' + (t.done ? '✓' : '·') + '</div>' +
        '<div class="info"><div class="nm" style="' + (t.done ? 'text-decoration:line-through;opacity:.5' : '') + '">' + esc(t.t) + '</div>' +
        '<div class="ds">' + (t.done ? '做完了' : '点一下划掉') + '</div></div></div>'
      ).join('')
      : '<div class="empty" style="padding:14px 0">今天还没写小事。记一两件做得到的就行。</div>';

    const canAdd = todayTodos.length < 3;
    const addBox = canAdd
      ? '<div style="display:flex;gap:8px;margin-top:10px">' +
        '<input id="todoIn" maxlength="26" placeholder="比如：早点洗漱 / 读十页书" style="flex:1;padding:9px 12px;border-radius:6px;background:rgba(255,252,245,.66);border:1px solid rgba(72,56,40,.18);color:#2e241b;font-family:var(--serif);font-size:13.5px;outline:none">' +
        '<button class="mini-btn" id="btnAddTodo" style="padding:8px 14px">记下</button></div>'
      : '<p class="tip" style="text-align:center;margin-top:10px">三件够了。</p>';

    openSheet('今日小事', '每天最多记三件，做完就划掉。', tabsHtml + listHtml + addBox);
    document.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => panelWish(b.dataset.wtab)));
    document.querySelectorAll('[data-td]').forEach((node) => {
      node.addEventListener('click', () => {
        const item = S.todos.find((x) => x.id === node.dataset.td);
        if (!item || item.done) return;
        item.done = true;
        S.glimmers += 4;
        S.growth = Math.min(CONFIG.maxGrowth, S.growth + 5);
        S.wishes.unshift({ d: today, t: item.t, echo: 'done' });
        bumpStat('todosDone');
        store.dirty.tree = true; persist(); refreshHud(); syncMotes();
        Sound.playGlowNote(4);
        hapticSuccess();
        burst(16, canvasState.L.treeBase.x, canvasState.L.treeBase.y - treeScale() * 0.55, 1.1);
        toast('划掉了「' + item.t + '」。', true);
        panelWish('todo');
      });
    });
    const addBtn = $('#btnAddTodo');
    if (addBtn) {
      const inp = $('#todoIn');
      const go = () => {
        const v = inp.value.trim();
        if (!v) return;
        S.todos.unshift({ id: 'td' + Date.now(), d: today, t: v.slice(0, 26), done: false });
        if (S.todos.length > 40) S.todos.pop();
        persist(); Sound.chime(); panelWish('todo');
      };
      addBtn.addEventListener('click', go);
      inp.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
      inp.focus();
    }
    return;
  }

  if (cur === 'capsule') {
    openSheet('时间胶囊', '写给几天后的自己。埋进花盆土里，到期会自动发芽。',
      tabsHtml +
      '<div class="moods" id="capDays">' +
      '<span class="mood on" data-cd="3">3 天后</span>' +
      '<span class="mood" data-cd="7">7 天后</span>' +
      '<span class="mood" data-cd="30">30 天后</span></div>' +
      '<textarea id="wishInput" maxlength="100" placeholder="写一句给未来的自己……"></textarea>' +
      '<div class="wish-foot"><span class="counter"><b id="wishCount">0</b>/100</span>' +
      '<button class="mini-btn" id="capSubmit">埋进土里</button></div>');
    let days = 3;
    const input = $('#wishInput'), counter = $('#wishCount');
    input.addEventListener('input', () => { counter.textContent = input.value.length; });
    document.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => panelWish(b.dataset.wtab)));
    document.querySelectorAll('[data-cd]').forEach((b) => b.addEventListener('click', () => {
      days = Number(b.dataset.cd);
      document.querySelectorAll('[data-cd]').forEach((x) => x.classList.toggle('on', x === b));
    }));
    $('#capSubmit').addEventListener('click', () => {
      const v = input.value.trim();
      if (!v) { toast('写一句话再埋吧。'); input.focus(); return; }
      const d = parseKey(today); d.setDate(d.getDate() + days);
      S.capsules.unshift({ id: 'c' + Date.now(), d: today, due: dateKey(d), t: v.slice(0, 100), opened: false });
      persist(); Sound.chime();
      burst(10, canvasState.L.pot.cx, canvasState.L.pot.topY, 0.7);
      closeSheet();
      toast('胶囊埋进土里了，' + days + ' 天后会破土而出。', true);
    });
    input.focus();
    return;
  }

  if (S.wishedOn === today) {
    const w = S.wishes[0];
    openSheet('今天写过了', '明天来了再写一句，也可以埋一颗给未来的时间胶囊。',
      tabsHtml + '<div class="reply"><span class="quoted">' + (w ? esc(w.t) : '') + '</span>树把它挂在枝上了。<br>今晚先睡。</div>');
    document.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => panelWish(b.dataset.wtab)));
    return;
  }

  const moodsHtml = COPY.moods.map((m) =>
    '<span class="mood' + (S.mood === m.id ? ' on' : '') + '" data-mood="' + m.id + '">' + m.label + '</span>'
  ).join('');
  const prompts = COPY.prompts.slice(0, 4).map((p) => '<span data-prompt="' + esc(p) + '">' + esc(p) + '</span>').join('');
  openSheet('明天想要什么', '记一件明天想做的小事。',
    tabsHtml + '<div class="moods">' + moodsHtml + '</div>' +
    '<textarea id="wishInput" maxlength="' + CONFIG.maxWishLength + '" placeholder="比如：明天想吃一顿热的"></textarea>' +
    '<div class="wish-foot"><span class="counter"><b id="wishCount">0</b>/' + CONFIG.maxWishLength + '</span>' +
    '<button class="mini-btn" id="wishSubmit">种进树洞</button></div>' +
    '<div class="prompts">' + prompts + '</div>');

  const input = $('#wishInput'), counter = $('#wishCount');
  input.addEventListener('input', () => { counter.textContent = input.value.length; });
  input.focus();
  document.querySelectorAll('[data-wtab]').forEach((b) => b.addEventListener('click', () => panelWish(b.dataset.wtab)));
  document.querySelectorAll('[data-mood]').forEach((b) => {
    b.addEventListener('click', () => {
      S.mood = b.dataset.mood; persist(); Sound.applyMixer();
      document.querySelectorAll('[data-mood]').forEach((x) => x.classList.toggle('on', x === b));
    });
  });
  document.querySelectorAll('[data-prompt]').forEach((b) => {
    b.addEventListener('click', () => { input.value = b.dataset.prompt; counter.textContent = input.value.length; input.focus(); });
  });
  $('#wishSubmit').addEventListener('click', () => {
    const v = input.value.trim();
    if (!v) { toast('写一句吧，哪怕三个字。'); input.focus(); return; }
    submitWish(v, showReply);
  });
}

/* ============================ 面板：树洞（含真实玩家漂流瓶） ============================ */
let currentBottle = null;
export function panelHole() {
  const S = store.S, today = dateKey(new Date());
  const echo = pendingEcho();
  const echoHtml = echo
    ? '<div class="echo-card"><div class="tag">盼头回响 · ' + echo.d.slice(5).replace('-', '.') + '</div>' +
      '<div class="txt">「' + esc(echo.t) + '」<br><span style="font-size:12px;color:#7e6e5c">后来怎么样了？</span></div>' +
      '<div class="acts"><button class="mini-btn" id="btnEchoDone">做到了 · 结颗果子</button>' +
      '<button class="mini-btn plain" id="btnEchoTry">还在路上</button></div></div>'
    : '';

  const capPending = (S.capsules || []).filter((c) => !c.opened);
  const capHtml = capPending.length
    ? '<div class="sec-title">土里的时间胶囊（' + capPending.length + '）</div>' +
      capPending.slice(0, 3).map((c) => {
        const left = Math.max(0, dayDiff(today, c.due));
        return '<div class="wish-row"><span class="d">' + (left ? left + '天后' : '今日') + '</span>' +
          '<span class="t" style="opacity:.6">一封埋在土里的信（' + c.due.slice(5).replace('-', '.') + ' 破土）</span></div>';
      }).join('')
    : '';

  const rows = S.wishes.length
    ? S.wishes.slice(0, 40).map((w) => {
      const badge = w.echo === 'done' ? '<span class="badge">实现了</span>' : (w.echo === 'try' ? '<span class="badge" style="opacity:.6">在路上</span>' : '');
      return '<div class="wish-row"><span class="d">' + w.d.slice(5).replace('-', '.') + '</span>' +
        '<span class="t">' + esc(w.t) + badge + '</span></div>';
    }).join('')
    : '<div class="empty">树洞还是空的。</div>';

  const inbox = (S.bottleIn && S.bottleIn.d === today)
    ? '<div class="bottle" style="margin-top:0;margin-bottom:14px"><div class="from">' + esc(S.bottleIn.from) + '</div>' +
      '<div class="line">' + esc(S.bottleIn.text) + '</div></div>'
    : '';

  const onlineTag = isOnlineBottlesEnabled() ? '真实玩家漂流海 · 已连通' : '树洞漂流 · 离线兼容模式';
  const curFrom = currentBottle
    ? esc(currentBottle.from + (currentBottle.createdAt ? ' · ' + formatTimeAgo(currentBottle.createdAt) : ''))
    : onlineTag;
  const curText = currentBottle ? esc(currentBottle.text) : '有些话是另一个房间的人放进水里的。你不认识他，但你们有点像。';

  openSheet('树洞', '你说过的话都在这里。实现了的盼头会在枝头结出微光果。',
    echoHtml + inbox + capHtml + '<div class="wish-list">' + rows + '</div>' +
    '<div class="bottle"><div class="from" id="bottleFrom">' + curFrom + '</div>' +
    '<div class="line" id="bottleLine">' + curText + '</div>' +
    '<div id="bottleExtra" style="display:' + (currentBottle ? 'flex' : 'none') + ';justify-content:space-between;align-items:center;margin-top:10px;gap:8px">' +
    '<button class="mini-btn plain" id="btnWarmBottle" style="padding:5px 11px;font-size:11px">♡ 送一点暖光' + (currentBottle && currentBottle.warms ? ' (' + currentBottle.warms + ')' : '') + '</button>' +
    '<button class="mini-btn plain" id="btnReportBottle" style="padding:5px 10px;font-size:11px;opacity:.55">举报不适</button></div>' +
    '<div style="margin-top:12px;display:flex;gap:9px">' +
    '<button class="mini-btn plain" id="btnBottle" style="flex:1;white-space:nowrap">捡一个瓶子</button>' +
    '<button class="mini-btn plain" id="btnCast" style="flex:1;white-space:nowrap">丢一个下去</button></div></div>');

  if (echo) {
    $('#btnEchoDone').addEventListener('click', () => {
      echo.echo = 'done';
      S.glimmers += CONFIG.glimmer.echoDone;
      S.growth = Math.min(CONFIG.maxGrowth, S.growth + CONFIG.gain.echo);
      bumpStat('echoes');
      store.dirty.tree = true; persist(); refreshHud(); syncMotes();
      Sound.chime(); hapticSuccess();
      burst(16, canvasState.L.treeBase.x, canvasState.L.treeBase.y - treeScale() * 0.55, 1.1);
      toast('枝头多了一颗发光的盼头果。微光 +' + CONFIG.glimmer.echoDone, true);
      panelHole();
    });
    $('#btnEchoTry').addEventListener('click', () => {
      echo.echo = 'try'; S.glimmers += CONFIG.glimmer.echoTry;
      persist(); refreshHud(); Sound.chime();
      toast('还在路上也很好，慢慢来。微光 +' + CONFIG.glimmer.echoTry, true);
      panelHole();
    });
  }

  $('#btnBottle').addEventListener('click', async () => {
    const btn = $('#btnBottle');
    btn.disabled = true; btn.textContent = '打捞中…';
    const b = await fetchRandomBottle();
    currentBottle = b;
    btn.disabled = false; btn.textContent = '捡一个瓶子';
    $('#bottleFrom').textContent = b.from + (b.createdAt ? ' · ' + formatTimeAgo(b.createdAt) : (b.local ? ' · 本地' : ''));
    $('#bottleLine').textContent = b.text;
    $('#bottleExtra').style.display = 'flex';
    const wBtn = $('#btnWarmBottle');
    wBtn.disabled = false;
    wBtn.textContent = '♡ 送一点暖光' + (b.warms ? ' (' + b.warms + ')' : '');
    Sound.chime(); hapticLight();
    if (S.pickOn !== today) {
      S.pickOn = today; S.glimmers += 2; persist(); refreshHud();
      toast('瓶子底下压着 2 颗微光。', true);
    }
  });

  $('#btnWarmBottle').addEventListener('click', async () => {
    if (!currentBottle) return;
    const wBtn = $('#btnWarmBottle');
    wBtn.disabled = true;
    const res = await warmBottle(currentBottle.id);
    currentBottle.warms = (res && res.warms) ? res.warms : ((currentBottle.warms || 0) + 1);
    wBtn.textContent = '♥ 已送出暖光 (' + currentBottle.warms + ')';
    Sound.chime(); hapticLight();
    toast('给这封匿名漂流瓶送去了一点暖光。', true);
  });

  $('#btnReportBottle').addEventListener('click', async () => {
    if (!currentBottle) return;
    await reportBottle(currentBottle.id);
    currentBottle = null;
    toast('已屏蔽并反馈这条漂流瓶。');
    panelHole();
  });

  $('#btnCast').addEventListener('click', () => {
    openSheet('丢一个瓶子', '写一句话（3–40 字），它会匿名漂向另一位玩家的窗外。请不要留联系方式。',
      '<textarea class="code-box" id="castBox" maxlength="40" spellcheck="false" style="height:74px;font-family:inherit;font-size:13px;color:#2e241b" placeholder="给不认识的人留一句温柔的话"></textarea>' +
      '<div style="margin-top:12px"><button class="mini-btn" id="btnCastGo" style="width:100%">放进水里</button></div>');
    $('#castBox').focus();
    $('#btnCastGo').addEventListener('click', async () => {
      const v = $('#castBox').value.trim();
      const goBtn = $('#btnCastGo');
      goBtn.disabled = true; goBtn.textContent = '放进水里…';
      const res = await sendBottleOnline(v);
      if (!res.ok) {
        goBtn.disabled = false; goBtn.textContent = '放进水里';
        toast(res.error || '发送失败，请换一句话试试。');
        return;
      }
      castBottle(v); Sound.chime(); hapticLight();
      toast(res.msg, true);
      panelHole();
    });
  });
}

/* ============================ 面板：布置工坊 ============================ */
function ornSvg(id) {
  if (id === 'star') return '<svg viewBox="0 0 24 24"><path d="m12 3 2.6 5.4 5.9.8-4.3 4.1 1 5.8-5.2-2.8-5.2 2.8 1-5.8L3.5 9.2l5.9-.8z" fill="#c79546" stroke="#7d5924" stroke-width=".8"/></svg>';
  if (id === 'bell') return '<svg viewBox="0 0 24 24"><path d="M12 3c3 0 4.6 2.2 4.6 5.2 0 3.6 1.4 5 1.4 5H6s1.4-1.4 1.4-5C7.4 5.2 9 3 12 3z" fill="#b47e34"/><circle cx="12" cy="15.6" r="1.4" fill="#7d5320"/></svg>';
  if (id === 'crane') return '<svg viewBox="0 0 24 24"><path d="M12 4 21 12 12 20 3 12z" fill="#fbf6eb" stroke="#857360" stroke-width="1.1"/><path d="M12 4 21 12 12 12z" fill="#e5d9c3"/></svg>';
  if (id === 'dream') return '<svg viewBox="0 0 24 24"><circle cx="12" cy="10" r="6.2" fill="none" stroke="#8f6434" stroke-width="1.5"/><path d="M8 16v4M12 16v5M16 16v4" stroke="#8f6434" stroke-width="1.2"/></svg>';
  if (id === 'chime') return '<svg viewBox="0 0 24 24"><path d="M7 11a5 5 0 0 1 10 0v2H7z" fill="rgba(116,158,190,.42)" stroke="#5c829e" stroke-width="1.2"/><rect x="11" y="14" width="2" height="6" fill="#9e533e"/></svg>';
  return '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="11.5" rx="6" ry="7.5" fill="#b24533"/><rect x="8" y="2.6" width="8" height="2.2" rx="1" fill="#7a522a"/><rect x="8" y="19.2" width="8" height="2.2" rx="1" fill="#7a522a"/></svg>';
}

export function panelWorkshop(tab) {
  const S = store.S, cur = tab || 'orn';
  const tabsHtml = '<div class="tabs">' +
    [['orn', '挂饰'], ['view', '窗景'], ['sill', '窗台'], ['season', '季候'], ['forest', '温室']].map(([k, lb]) =>
      '<button class="tab' + (cur === k ? ' on' : '') + '" data-stab="' + k + '">' + lb + '</button>'
    ).join('') + '</div>';

  let body = '';
  if (cur === 'orn') {
    body = '<div class="grid2">' + COPY.ornaments.map((o) => {
      const owned = S.owned.indexOf(o.id) >= 0, eq = S.equipped.indexOf(o.id) >= 0;
      return '<div class="item ' + (owned ? 'owned ' : '') + (eq ? 'equipped' : '') + '" data-orn="' + o.id + '">' +
        '<div class="thumb">' + ornSvg(o.id) + '</div><div class="nm">' + o.name + '</div><div class="ds">' + o.desc + '</div>' +
        '<div class="price">' + (owned ? (eq ? '已挂在树上' : '点击挂上') : '<span class="spark" style="width:7px;height:7px"></span>' + o.price + ' 微光') + '</div></div>';
    }).join('') + '</div><p class="tip" style="margin-top:14px;text-align:center">树上最多同时挂 4 件，点击可随时取下更换。</p>';
  } else if (cur === 'view') {
    body = '<div class="grid2">' + COPY.views.map((v) => {
      const owned = S.viewsOwned.indexOf(v.id) >= 0, on = S.view === v.id;
      return '<div class="item ' + (owned ? 'owned ' : '') + (on ? 'equipped' : '') + '" data-view="' + v.id + '">' +
        '<div class="nm">' + v.name + '</div><div class="ds">' + v.desc + '</div>' +
        '<div class="price">' + (on ? '当前窗景' : owned ? '点击切换' : '<span class="spark" style="width:7px;height:7px"></span>' + v.price + ' 微光') + '</div></div>';
    }).join('') + '</div>';
  } else if (cur === 'sill') {
    const pots = COPY.pots.map((p) => {
      const owned = S.potsOwned.indexOf(p.id) >= 0, on = S.pot === p.id;
      return '<div class="item ' + (owned ? 'owned ' : '') + (on ? 'equipped' : '') + '" data-pot="' + p.id + '">' +
        '<div class="nm">' + p.name + '</div><div class="ds">' + p.desc + '</div>' +
        '<div class="price">' + (on ? '正在使用' : owned ? '点击换盆' : '<span class="spark" style="width:7px;height:7px"></span>' + p.price + ' 微光') + '</div></div>';
    }).join('');
    const props = COPY.props.map((p) => {
      const owned = S.propsOwned.indexOf(p.id) >= 0, eq = S.propsEquipped.indexOf(p.id) >= 0;
      return '<div class="item ' + (owned ? 'owned ' : '') + (eq ? 'equipped' : '') + '" data-prop="' + p.id + '">' +
        '<div class="nm">' + p.name + '</div><div class="ds">' + p.desc + '</div>' +
        '<div class="price">' + (owned ? (eq ? '已摆在窗台' : '点击摆上') : '<span class="spark" style="width:7px;height:7px"></span>' + p.price + ' 微光') + '</div></div>';
    }).join('');
    body = '<div class="sec-title" style="margin-top:0">花盆</div><div class="grid2">' + pots + '</div>' +
      '<div class="sec-title">窗台摆件（可点击互动，也会引来不同访客）</div><div class="grid2">' + props + '</div>';
  } else if (cur === 'season') {
    const wKeys = ['petal', 'mist', 'sunbeam', 'fireflies', 'storm', 'leaves', 'clear', 'snow', 'stars', 'rain'];
    const weatherRow = '<div class="sec-title" style="margin-top:0">窗外天色（每 3 小时随季轮换，也可随时切换）</div>' +
      '<div class="weather-grid">' + wKeys.map((wk) => {
        const w = COPY.weather[wk], on = S.weather === wk;
        return '<div class="season' + (on ? ' on' : '') + '" data-weather="' + wk + '">' +
          '<div class="nm">' + w.label + '</div><div class="lb">' + (on ? (S.weatherLock ? w.season + ' · 固定' : w.season + ' · 当前') : w.season) + '</div></div>';
      }).join('') + '</div>' +
      (S.weatherLock ? '<div style="margin-top:8px;text-align:right"><button class="mini-btn plain" id="btnWeatherAuto" style="padding:5px 11px;font-size:11.5px">恢复跟随自然天色</button></div>' : '');

    body = weatherRow +
      '<div class="sec-title">四季（树叶、花果与落雪随季变化）</div>' +
      '<div class="season-row">' + Object.keys(COPY.seasons).map((k) => {
        const s = COPY.seasons[k], on = seasonKey() === k;
        const unlocked = k === realSeason() || S.seasonOwned.indexOf(k) >= 0;
        return '<div class="season' + (on ? ' on' : '') + (unlocked ? '' : ' locked') + '" data-season="' + k + '">' +
          '<div class="nm">' + s.name + '</div><div class="lb">' + (on ? s.tag : unlocked ? s.tag : CONFIG.price.season + ' 微光') + '</div></div>';
      }).join('') + '</div><p class="tip" style="margin-top:14px">默认跟随真实月份，切换季节时窗外天色也会跟着呼应。</p>';
  } else if (cur === 'forest') {
    const canArchive = S.growth >= CONFIG.maxGrowth;
    const archiveBox = canArchive
      ? '<div class="echo-card"><div class="tag">已长成参天</div><div class="txt">这棵「' + currentSpecies().name + '」已经顶到窗框了。可以把它收进温室珍藏，换一粒新种子。</div>' +
        '<button class="mini-btn" id="btnArchiveTree" style="width:100%">收进温室并种新树</button></div>'
      : '<p class="tip" style="margin:0 0 14px">当前：<b>' + currentSpecies().name + '</b>（' + CONFIG.stages[stageIndex()].name + ' · ' + S.growth + '/' + CONFIG.maxGrowth + '）。参天后可收进温室珍藏。</p>';
    const spCards = COPY.species.map((sp) => {
      const owned = S.speciesOwned.indexOf(sp.id) >= 0, on = S.species === sp.id;
      return '<div class="item ' + (owned ? 'owned ' : '') + (on ? 'equipped' : '') + '" data-sp="' + sp.id + '">' +
        '<div class="nm">' + sp.name + '</div><div class="ds">' + sp.desc + '</div>' +
        '<div class="price">' + (on ? '正在培育' : owned ? '点击切换树种' : '<span class="spark" style="width:7px;height:7px"></span>' + sp.price + ' 微光') + '</div></div>';
    }).join('');
    const savedList = S.forest.length
      ? '<div class="sec-title">已珍藏的树（' + S.forest.length + '）</div>' +
        S.forest.map((f) => '<div class="stat-row"><span class="k">' + esc(f.name) + '</span><span class="v">' + f.days + ' 天 · ' + f.at + '</span></div>').join('')
      : '';
    body = archiveBox + '<div class="grid2">' + spCards + '</div>' + savedList;
  }

  openSheet('窗边布置', '用微光换点窗边小物。',
    tabsHtml + body + '<p class="tip" style="margin-top:18px;text-align:center">手里的微光：<b style="color:#9e533e">' + S.glimmers + '</b></p>');

  document.querySelectorAll('[data-stab]').forEach((b) => b.addEventListener('click', () => panelWorkshop(b.dataset.stab)));
  document.querySelectorAll('[data-orn]').forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.orn, o = COPY.ornaments.find((x) => x.id === id);
      if (S.owned.indexOf(id) < 0) {
        if (S.glimmers < o.price) { toast('还需要 ' + (o.price - S.glimmers) + ' 颗微光，浇水或专注一会儿就够了。'); return; }
        S.glimmers -= o.price; S.owned.push(id);
        if (S.equipped.length < 4) S.equipped.push(id);
        store.dirty.tree = true; persist(); refreshHud(); Sound.chime();
        toast('换好了「' + o.name + '」。', true);
      } else {
        const at = S.equipped.indexOf(id);
        if (at >= 0) { S.equipped.splice(at, 1); toast('取下来了。'); }
        else {
          if (S.equipped.length >= 4) { toast('树上最多挂四件，先取一件吧。'); return; }
          S.equipped.push(id); toast('挂上去了。', true); Sound.chime();
        }
        store.dirty.tree = true; persist();
      }
      panelWorkshop('orn');
    });
  });
  document.querySelectorAll('[data-view]').forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.view, v = COPY.views.find((x) => x.id === id);
      if (S.viewsOwned.indexOf(id) < 0) {
        if (S.glimmers < v.price) { toast('还需要 ' + (v.price - S.glimmers) + ' 颗微光。'); return; }
        S.glimmers -= v.price; S.viewsOwned.push(id);
      }
      S.view = id; store.dirty.bg = true; store.dirty.sky = true; store.dirty.tree = true; store.dirty.frame = true; persist(); refreshHud(); Sound.chime();
      toast('窗外换成了「' + v.name + '」。', true); panelWorkshop('view');
    });
  });
  document.querySelectorAll('[data-pot]').forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.pot, p = COPY.pots.find((x) => x.id === id);
      if (S.potsOwned.indexOf(id) < 0) {
        if (S.glimmers < p.price) { toast('还需要 ' + (p.price - S.glimmers) + ' 颗微光。'); return; }
        S.glimmers -= p.price; S.potsOwned.push(id);
      }
      S.pot = id; store.dirty.frame = true; persist(); refreshHud(); Sound.chime();
      toast('换上了「' + p.name + '」。', true); panelWorkshop('sill');
    });
  });
  document.querySelectorAll('[data-prop]').forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.prop, p = COPY.props.find((x) => x.id === id);
      if (S.propsOwned.indexOf(id) < 0) {
        if (S.glimmers < p.price) { toast('还需要 ' + (p.price - S.glimmers) + ' 颗微光。'); return; }
        S.glimmers -= p.price; S.propsOwned.push(id); S.propsEquipped.push(id);
        toast('把「' + p.name + '」摆上了窗台。', true); Sound.chime();
      } else {
        const at = S.propsEquipped.indexOf(id);
        if (at >= 0) { S.propsEquipped.splice(at, 1); toast('先收起来了。'); }
        else { S.propsEquipped.push(id); toast('摆上了窗台。', true); Sound.chime(); }
      }
      persist(); refreshHud(); panelWorkshop('sill');
    });
  });
  document.querySelectorAll('[data-weather]').forEach((node) => {
    node.addEventListener('click', () => {
      const wk = node.dataset.weather;
      setWeather(wk, true);
      toast('窗外换成了' + COPY.weather[wk].label + '。', true);
      Sound.chime();
      panelWorkshop('season');
    });
  });
  const autoW = $('#btnWeatherAuto');
  if (autoW) autoW.addEventListener('click', () => {
    const w = pickWeather(weatherSlotKey(), seasonKey());
    setWeather(w, false);
    toast('已恢复跟随自然天色。');
    Sound.chime();
    panelWorkshop('season');
  });
  document.querySelectorAll('[data-season]').forEach((node) => {
    node.addEventListener('click', () => {
      const k = node.dataset.season;
      if (seasonKey() === k) return;
      const free = k === realSeason() || S.seasonOwned.indexOf(k) >= 0;
      if (!free) {
        if (S.glimmers < CONFIG.price.season) { toast('这个季节要 ' + CONFIG.price.season + ' 颗微光，或者等它自己来。'); return; }
        S.glimmers -= CONFIG.price.season; S.seasonOwned.push(k);
      }
      S.seasonLock = k === realSeason() ? null : k;
      const seasonDefaultWeather = { spring: 'petal', summer: 'sunbeam', autumn: 'leaves', winter: 'snow' };
      if (!S.weatherLock) setWeather(seasonDefaultWeather[k] || 'clear', false);
      store.dirty.bg = true; store.dirty.tree = true; store.dirty.sky = true; store.dirty.frame = true; persist(); refreshHud();
      toast('窗外换成了' + COPY.seasons[k].name + '天的样子。', true); Sound.chime(); panelWorkshop('season');
    });
  });
  document.querySelectorAll('[data-sp]').forEach((node) => {
    node.addEventListener('click', () => {
      const id = node.dataset.sp, sp = COPY.species.find((x) => x.id === id);
      if (S.speciesOwned.indexOf(id) < 0) {
        if (S.glimmers < sp.price) { toast('还需要 ' + (sp.price - S.glimmers) + ' 颗微光。'); return; }
        S.glimmers -= sp.price; S.speciesOwned.push(id);
      }
      S.species = id; store.dirty.tree = true; persist(); refreshHud(); Sound.chime();
      toast('窗边换成了「' + sp.name + '」。', true); panelWorkshop('forest');
    });
  });
  const archBtn = $('#btnArchiveTree');
  if (archBtn) archBtn.addEventListener('click', () => {
    S.forest.unshift({ species: S.species, name: currentSpecies().name, days: S.day, at: dateKey(new Date()) });
    S.growth = 0;
    const next = COPY.species.find((sp) => S.speciesOwned.indexOf(sp.id) < 0);
    if (next) { S.speciesOwned.push(next.id); S.species = next.id; }
    store.dirty.tree = true; persist(); refreshHud(); Sound.chime();
    toast('已珍藏进温室，种下了新的一粒种子。', true); panelWorkshop('forest');
  });
}

/* ============================ 面板：窗外（访客图鉴 + 邻居） ============================ */
const NBR_TREES = {};
function drawNbrThumb(canvas, n) {
  const g = canvas.getContext('2d');
  const w = 66, h = 84, dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, 'rgba(20,28,42,.55)'); bg.addColorStop(1, 'rgba(8,11,18,.55)');
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  if (!NBR_TREES[n.id]) NBR_TREES[n.id] = buildTree(6, n.seed);
  const grown = clamp(Math.round(n.g0 + dayDiff(store.S.born, dateKey(new Date())) * 2.4), 0, CONFIG.maxGrowth);
  const t = Math.pow(clamp(grown / CONFIG.maxGrowth, 0, 1), 0.4);
  const tree = NBR_TREES[n.id], baseY = h - 10;
  drawTreeShape(g, {
    ox: w / 2, oy: baseY, k: Math.max(5, (t * (h - 14)) / tree.extent),
    t, alpha: 1, pal: treePal(), sway: 0, tree, stage: stageIndex(grown), speciesId: 'hope'
  });
  g.fillStyle = 'rgba(160,120,94,.85)';
  g.beginPath(); g.moveTo(w / 2 - 11, baseY - 1); g.lineTo(w / 2 + 11, baseY - 1);
  g.lineTo(w / 2 + 8, baseY + 7); g.lineTo(w / 2 - 8, baseY + 7); g.closePath(); g.fill();
}

function visitorSvg(id) {
  if (id === 'cat') return '<svg viewBox="0 0 24 24"><path d="M5 18c0-4 2.5-7 7-7s7 3 7 7H5z"/><path d="M6.5 11.5 5 6l4 2.5M17.5 11.5 19 6l-4 2.5"/><path d="M9.5 14.5c.6.5 1.4.5 2 0M12.5 14.5c.6.5 1.4.5 2 0"/></svg>';
  if (id === 'sparrow') return '<svg viewBox="0 0 24 24"><path d="M4 16c3.5 1 7.5.5 10.5-2.5 2-2 2.5-5 1.5-7-2.5 0-4.5 1.2-5.5 3-2.5 0-5 2-6.5 6.5z"/><path d="M16 7.5 20 8.5 16.5 10"/><path d="M10 16.5v3M13 16v3.5"/></svg>';
  if (id === 'owl') return '<svg viewBox="0 0 24 24"><ellipse cx="12" cy="13.5" rx="6.5" ry="7.5"/><path d="M7 7.5 5.5 4l3.5 2M17 7.5 18.5 4l-3.5 2"/><circle cx="9.5" cy="11.5" r="1.4"/><circle cx="14.5" cy="11.5" r="1.4"/><path d="m12 13-1 1.6h2z"/></svg>';
  if (id === 'firefly') return '<svg viewBox="0 0 24 24"><path d="M12 4v3M12 17v3M4 12h3M17 12h3M6.5 6.5l2 2M15.5 15.5l2 2M17.5 6.5l-2 2M8.5 15.5l-2 2"/><circle cx="12" cy="12" r="2.6" fill="currentColor"/></svg>';
  if (id === 'plane') return '<svg viewBox="0 0 24 24"><path d="M3 11.5 21 4l-6 16-3.5-5.5L3 11.5z"/><path d="M21 4 11.5 14.5"/></svg>';
  return '<svg viewBox="0 0 24 24"><circle cx="12" cy="8.5" r="3.2"/><circle cx="12" cy="16" r="4.8"/><path d="M8.8 11.8h6.4"/><path d="M7.2 14.5 4.5 12.5M16.8 14.5l2.7-2"/></svg>';
}

export function panelOutside(tab) {
  const S = store.S, cur = tab || 'visitors';
  const tabsHtml = '<div class="tabs">' +
    '<button class="tab' + (cur === 'visitors' ? ' on' : '') + '" data-otab="visitors">窗边访客图鉴</button>' +
    '<button class="tab' + (cur === 'neighbors' ? ' on' : '') + '" data-otab="neighbors">三扇邻居的窗</button></div>';

  if (cur === 'visitors') {
    const seenCount = COPY.visitors.filter((v) => S.visitors[v.id] && S.visitors[v.id].count > 0).length;
    const matched = matchVisitorRecipes();
    const cards = COPY.visitors.map((v) => {
      const rec = S.visitors[v.id] || { count: 0, keepsake: false };
      return '<div class="visitor-card' + (rec.count ? ' seen' : '') + '">' +
        '<div class="ic">' + (rec.count ? visitorSvg(v.id) : '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="1.5" fill="currentColor"/></svg>') + '</div>' +
        '<div class="info"><div class="nm">' + (rec.count ? v.name : '未谋面的访客') +
        (rec.count ? '<span class="badge">来过 ' + rec.count + ' 次</span>' : '') + '</div>' +
        '<div class="ds">' + v.hint + '</div>' +
        (rec.keepsake ? '<div class="ks">纪念物：' + v.keepsake + '</div>' : (rec.count ? '<div class="ds">再来一次就会留下纪念物</div>' : '')) + '</div></div>';
    }).join('');
    const summonBox = '<div class="echo-card" style="margin-bottom:12px">' +
      '<div class="tag">窗外动静</div>' +
      '<div class="txt" style="font-size:13px;margin-bottom:10px">' +
      (matched.length ? '窗台现在的样子，好像引来了谁。' : '换换蜡烛、摆件或声音，等一会儿看看。') + '</div>' +
      '<button class="mini-btn" id="btnSummon" style="width:100%">往窗外看一眼</button></div>';
    openSheet('窗外', '见过 ' + seenCount + ' / ' + COPY.visitors.length + ' 位访客。', tabsHtml + summonBox + cards);
    document.querySelectorAll('[data-otab]').forEach((b) => b.addEventListener('click', () => panelOutside(b.dataset.otab)));
    $('#btnSummon').addEventListener('click', () => {
      const v = summonByRecipe();
      if (!v) { toast('外面静悄悄的，还没谁来。'); return; }
      Sound.chime(); closeSheet();
      toast(v.name + '来到窗边了。', true);
    });
    return;
  }

  const today = dateKey(new Date());
  S.peerSeen = true; persist();
  const chatDone = S.chatOn === today;
  const dlg = COPY.dialogues[(S.chatIdx || 0) % COPY.dialogues.length];
  const chatBox = !chatDone
    ? '<div class="echo-card"><div class="tag">深夜敲窗 · ' + dlg.who + '</div>' +
      '<div class="txt" style="font-size:14px">' + esc(dlg.line) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:7px">' +
      dlg.choices.map((c, idx) => '<button class="mini-btn plain" data-dch="' + idx + '" style="text-align:left;font-size:12.5px;padding:9px 12px">' + esc(c.text) + '</button>').join('') +
      '</div></div>'
    : '<p class="tip" style="margin:0 0 12px">今晚已经和邻居聊过几句了，明天夜里再敲窗。</p>';

  const cards = COPY.neighbors.map((n, i) => {
    const st = S.neighbors[n.id] || {}, done = st.w === today;
    return '<div class="nbr"><canvas data-nb="' + i + '"></canvas><div class="info"><div class="nm">' + n.name + '</div>' +
      '<div class="ln">' + n.line + '</div><div class="act"><button data-nbw="' + n.id + '"' + (done ? ' disabled' : '') + '>' +
      (done ? '今天浇过了' : '帮它浇水 · 微光 +' + CONFIG.glimmer.nbr) + '</button></div></div></div>';
  }).join('');

  openSheet('窗外', '同一栋楼里还有三扇窗亮着。每天可以帮它们浇水，偶尔聊聊。',
    tabsHtml + chatBox + cards + '<p class="tip" style="margin-top:6px;text-align:center">帮过忙的第二天，门口常常会多一点东西。</p>');

  document.querySelectorAll('[data-otab]').forEach((b) => b.addEventListener('click', () => panelOutside(b.dataset.otab)));
  document.querySelectorAll('[data-dch]').forEach((b) => {
    b.addEventListener('click', () => {
      const ch = dlg.choices[Number(b.dataset.dch)];
      S.chatOn = today;
      S.chatIdx = ((S.chatIdx || 0) + 1) % COPY.dialogues.length;
      S.glimmers += ch.glimmers;
      persist(); refreshHud(); Sound.chime();
      openSheet(dlg.who + ' 回你', '',
        '<div class="reply"><span class="quoted">你：「' + esc(ch.text) + '」</span>' + esc(ch.reply) + '</div>' +
        '<div class="hr"></div><button class="mini-btn" data-close style="width:100%">收下 · 微光 +' + ch.glimmers + '</button>');
    });
  });
  document.querySelectorAll('[data-nb]').forEach((cv2) => drawNbrThumb(cv2, COPY.neighbors[+cv2.dataset.nb]));
  document.querySelectorAll('[data-nbw]').forEach((b) => {
    b.addEventListener('click', () => {
      const id = b.dataset.nbw, n = COPY.neighbors.find((x) => x.id === id);
      const st = S.neighbors[id] || (S.neighbors[id] = {});
      if (st.w === today) return;
      st.w = today; S.glimmers += CONFIG.glimmer.nbr; bumpStat('nbrWaters');
      persist(); refreshHud(); Sound.pour();
      toast('你给' + n.name + '的树浇了水。它不在家。', true);
      panelOutside('neighbors');
    });
  });
}

/* ============================ 面板：小信 ============================ */
function readLetter(i) {
  const l = COPY.letters[i];
  openSheet('第 ' + (i + 1) + ' 封小信', '',
    '<div class="letter-card"><div class="big">' + esc(l.text) + '</div>' + (l.rare ? '<div class="rare">少见的一封</div>' : '') + '</div>' +
    '<div class="hr"></div><div style="display:flex;gap:9px">' +
    '<button class="mini-btn plain" id="btnCopy" style="flex:1">抄下来</button>' +
    '<button class="mini-btn plain" data-back="letters" style="flex:1">回到信匣</button></div>');
  $('#btnCopy').addEventListener('click', () => {
    const txt = l.text.replace(/\n/g, '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(txt).then(() => toast('抄好了。', true), () => toast('复制不了，那就多看两眼。'));
    } else toast('复制不了，那就多看两眼。');
  });
  document.querySelectorAll('[data-back]').forEach((b) => b.addEventListener('click', () => panelLetters()));
}

export function panelLetters(tab) {
  const S = store.S, cur = tab || 'short';
  const tabsHtml = '<div class="tabs">' +
    '<button class="tab' + (cur === 'short' ? ' on' : '') + '" data-ltab="short">短句（' + S.letters.length + '/' + COPY.letters.length + '）</button>' +
    '<button class="tab' + (cur === 'serial' ? ' on' : '') + '" data-ltab="serial">连载故事（' + S.serials.length + '/' + COPY.serials.length + '）</button></div>';

  if (cur === 'serial') {
    const cards = COPY.serials.map((l, i) => {
      const has = S.serials.indexOf(l.id) >= 0;
      return '<div class="visitor-card' + (has ? ' seen' : '') + '" data-serial="' + i + '" style="cursor:pointer">' +
        '<div class="ic">' + (has ? '✉' : '·') + '</div>' +
        '<div class="info"><div class="nm">' + (has ? l.series + ' · 第 ' + l.part + ' 封' : '未寄到的连载信') + '</div>' +
        '<div class="ds">' + (has ? esc(l.text.split('\n')[0].slice(0, 26)) + '…' : '随着开窗天数推移会慢慢寄到。') + '</div></div></div>';
    }).join('');
    openSheet('小信', '有些故事不是一天写完的，隔几天会寄来下一封。', tabsHtml + cards);
    document.querySelectorAll('[data-ltab]').forEach((b) => b.addEventListener('click', () => panelLetters(b.dataset.ltab)));
    document.querySelectorAll('[data-serial]').forEach((node) => {
      node.addEventListener('click', () => {
        const l = COPY.serials[Number(node.dataset.serial)];
        if (S.serials.indexOf(l.id) < 0) { toast('这封还在路上。'); return; }
        openSheet(l.series + ' · 第 ' + l.part + ' 封', '',
          '<div class="letter-card"><div class="big" style="text-align:left;font-size:15.5px">' + esc(l.text) + '</div></div>' +
          '<div class="hr"></div><button class="mini-btn plain" id="btnBackSerial" style="width:100%">回到连载信</button>');
        $('#btnBackSerial').addEventListener('click', () => panelLetters('serial'));
      });
    });
    return;
  }

  const cards = COPY.letters.map((l, i) => {
    const has = S.letters.indexOf(l.id) >= 0;
    return '<div class="letter ' + (has ? 'has' : 'locked') + '" data-letter="' + i + '">' +
      '<span class="sym">' + (has ? '✉' : '·') + '</span><span class="num">' + (has ? (i + 1 < 10 ? '0' : '') + (i + 1) : '未收到') + '</span></div>';
  }).join('');
  openSheet('小信', '一共 ' + COPY.letters.length + ' 封短句、' + COPY.serials.length + ' 封连载故事。',
    tabsHtml + '<div class="grid3">' + cards + '</div><p class="tip" style="margin-top:16px">浇水、专注陪伴、点窗口里飘落的信封，都会慢慢收齐。</p>');
  document.querySelectorAll('[data-ltab]').forEach((b) => b.addEventListener('click', () => panelLetters(b.dataset.ltab)));
  document.querySelectorAll('[data-letter]').forEach((node) => {
    node.addEventListener('click', () => {
      const i = Number(node.dataset.letter);
      if (S.letters.indexOf(COPY.letters[i].id) < 0) { toast('这封还没到。'); return; }
      readLetter(i);
    });
  });
}

/* ============================ 面板：纪念 & 延时回放 ============================ */
let tlTimer = null;
export function startTimelapse() {
  const S = store.S, target = Math.max(S.growth, 40);
  const box = $('#timelapse'), stEl = $('#tlStage'), wEl = $('#tlWish');
  const wishes = S.wishes.slice().reverse();
  box.classList.add('on');
  let prog = 0;
  store.tlGrowth = 0; store.dirty.tree = true;
  clearInterval(tlTimer);
  tlTimer = setInterval(() => {
    prog = Math.min(1, prog + 0.016);
    store.tlGrowth = Math.round(target * prog);
    store.dirty.tree = true;
    stEl.textContent = currentSpecies().name + ' · ' + CONFIG.stages[stageIndex(store.tlGrowth)].name;
    if (wishes.length) {
      const wi = Math.min(wishes.length - 1, Math.floor(prog * wishes.length));
      wEl.textContent = '「' + wishes[wi].t + '」';
    } else wEl.textContent = '它一直在窗边慢慢长。';
    if (prog >= 1) clearInterval(tlTimer);
  }, 85);
}

export function stopTimelapse() {
  clearInterval(tlTimer);
  store.tlGrowth = null;
  store.dirty.tree = true;
  $('#timelapse').classList.remove('on');
}

export function panelShare(tab) {
  const S = store.S, cur = tab || 'card';
  S.shareSeen = true; persist();
  const tabsHtml = '<div class="tabs">' +
    '<button class="tab' + (cur === 'card' ? ' on' : '') + '" data-mtab="card">纪念卡片</button>' +
    '<button class="tab' + (cur === 'scrapbook' ? ' on' : '') + '" data-mtab="scrapbook">窗边剪贴簿</button></div>';

  if (cur === 'scrapbook') {
    checkAchievements(true);
    const keepsakes = COPY.visitors.filter((v) => S.visitors[v.id] && S.visitors[v.id].keepsake);
    const ksHtml = keepsakes.length
      ? keepsakes.map((v) => '<div class="stat-row"><span class="k">' + v.name + ' 留下的</span><span class="v" style="color:#9e533e">' + v.keepsake + '</span></div>').join('')
      : '<p class="tip" style="margin:0 0 10px">还没有收到访客纪念物。同一位访客来访 2 次就会留下一件小物。</p>';

    const got = S.achievements || [];
    const stamps = ACHIEVEMENTS.map((a) => {
      const on = got.indexOf(a.id) >= 0;
      return '<div class="stamp' + (on ? ' on' : '') + '">' +
        '<div class="nm">' + a.name + '</div>' +
        '<div class="ds">' + a.desc + '</div>' +
        '<div class="rw">' + (on ? '已记下' : '—') + '</div></div>';
    }).join('');

    openSheet('窗边剪贴簿', '已点亮 ' + got.length + ' / ' + ACHIEVEMENTS.length + ' 枚成长印章，收齐 ' + keepsakes.length + ' / ' + COPY.visitors.length + ' 件访客纪念物。',
      tabsHtml +
      '<div class="sec-title" style="margin-top:0">纪念物陈列架</div>' + ksHtml +
      '<div class="sec-title">成长印章</div><div class="stamp-grid">' + stamps + '</div>');
    document.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => panelShare(b.dataset.mtab)));
    return;
  }

  openSheet('今天的树', '保存或分享纪念卡片，或者回放它从种子长到今天的样子。',
    tabsHtml +
    '<canvas id="cardCv" class="card-preview"></canvas>' +
    '<div class="share-actions"><button class="mini-btn" id="btnSave">保存 / 分享图片</button>' +
    '<button class="mini-btn plain" id="btnTimelapse">成长延时回放</button></div>');

  document.querySelectorAll('[data-mtab]').forEach((b) => b.addEventListener('click', () => panelShare(b.dataset.mtab)));
  const cv2 = $('#cardCv');
  const draw = () => { drawShareCard(cv2); cv2.style.aspectRatio = '900 / 1200'; };
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(draw); else draw();

  $('#btnSave').addEventListener('click', async () => {
    drawShareCard(cv2); bumpStat('shares'); persist();
    const ok = await shareOrSaveCard(cv2, '希望小树-第' + store.S.day + '天.png', '希望小树 · 第 ' + store.S.day + ' 天');
    toast(ok ? '卡片准备好了。' : '存不下来，截个图吧。', ok);
  });
  $('#btnTimelapse').addEventListener('click', () => { closeSheet(); startTimelapse(); });
}

export function panelPrivacy(onAccept) {
  openSheet('隐私与漂流瓶说明', '存档与联网说明',
    '<div style="font-size:13px;line-height:1.95;color:#4a3e33">' +
    '1. 你的小树、盼头日记、轻待办和存档均<b>仅保存在你自己的设备本地</b>，无需账号登录。<br>' +
    '2. 只有当你主动在「树洞」使用<b>匿名漂流瓶</b>功能时，才会发送你写下的那句匿名短句（不含任何个人身份信息），如遇不适内容可随时一键举报屏蔽。<br>' +
    '3. 无广告追踪、不收集手机号或通讯录；主动点“保存/分享图片”时才会调用系统分享导出卡片。<br>' +
    '4. 卸载应用会清空本地存档，换机前可在「设置 → 存档」中复制备份。</div>' +
    '<div class="hr"></div>' +
    '<button class="mini-btn" id="btnAgreePrivacy" style="width:100%">我知道了，进入窗边</button>');
  $('#btnAgreePrivacy').addEventListener('click', () => {
    store.S.privacyAccepted = true;
    persist();
    closeSheet();
    if (onAccept) onAccept();
  });
}

/* ============================ 面板：陪你一会儿 ============================ */
let focusTimer = null, focusLeft = 0, focusTotalMins = 0;
function fmtSec(sec) {
  return String(Math.floor(sec / 60)).padStart(2, '0') + ':' + String(sec % 60).padStart(2, '0');
}
export function isFocusRunning() {
  return $('#focusBar') && $('#focusBar').classList.contains('on');
}

export function stopFocus() {
  clearInterval(focusTimer);
  $('#focusBar').classList.remove('on');
  $('#bottomBar').classList.remove('dimmed');
}
function finishFocus() {
  const S = store.S;
  stopFocus();
  const reward = Math.max(3, Math.round(focusTotalMins / 5) * CONFIG.glimmer.focusPer5);
  S.glimmers += reward;
  S.growth = Math.min(CONFIG.maxGrowth, S.growth + reward);
  bumpStat('focusMins', focusTotalMins);
  if (S.event === 'none' || S.eventDone) {
    S.event = pickEvent('focus:' + Date.now(), S.weather);
    S.eventDone = false;
  }
  store.dirty.tree = true; persist(); refreshHud(); syncMotes();
  Sound.chime();
  burst(16, canvasState.L.treeBase.x, canvasState.L.treeBase.y - treeScale() * 0.5, 1);
  toast('陪你度过了 ' + focusTotalMins + ' 分钟。微光 +' + reward, true);
}
function startFocus(mins) {
  Sound.init(); closeSheet(); clearInterval(focusTimer);
  focusTotalMins = mins; focusLeft = mins * 60;
  $('#focusTime').textContent = fmtSec(focusLeft);
  $('#focusBar').classList.add('on');
  $('#bottomBar').classList.add('dimmed');
  toast('开始陪你 ' + mins + ' 分钟。不用看手机。', true);
  focusTimer = setInterval(() => {
    focusLeft--;
    $('#focusTime').textContent = fmtSec(Math.max(0, focusLeft));
    if (focusLeft <= 0) { clearInterval(focusTimer); finishFocus(); }
  }, 1000);
}

/* ============================ 面板：窗台活体小猫 ============================ */
export function panelCat() {
  const S = store.S, pet = S.catPet;
  if (pet.pendingGift) {
    const g = pet.pendingGift;
    pet.pendingGift = null;
    S.glimmers += g.glimmers;
    const gotL = g.letter ? giveLetter() : null;
    persist(); refreshHud(); syncMotes();
    Sound.meow(); Sound.chime();
    openSheet('小猫带回了东西', '它把叼来的小物件轻轻放在花盆边。',
      '<div class="letter-card"><div class="big" style="font-size:15.5px">' + esc(g.text) + '</div>' +
      (gotL ? '<div class="rare">顺便叼来一封新小信</div>' : '') + '</div>' +
      '<div class="hr"></div><button class="mini-btn" data-close style="width:100%">收下 · 微光 +' + g.glimmers + '</button>');
    return;
  }
  const rem = pet.home ? 0 : Math.max(0, Math.ceil((pet.outUntil - Date.now()) / 1000));
  openSheet('窗台橘猫', '亲密度 ' + (pet.affection || 0) + ' · 它平时就在窗台打盹，你靠近时会睁眼看你。',
    (pet.home
      ? '<div style="display:flex;flex-direction:column;gap:10px">' +
        '<button class="mini-btn" id="btnPetCat">轻轻摸摸它（听呼噜声）</button>' +
        '<button class="mini-btn plain" id="btnFeedCat">喂一条小鱼干（3 微光 · 吃完会出门溜达 2 分钟带回惊喜）</button></div>'
      : '<div class="reply">它刚吃饱小鱼干，顺着屋檐出去溜达了。<br>大约还有 ' + rem + ' 秒回来。</div>') +
    '<p class="tip" style="margin-top:14px">小提示：点击空中飘落的发光微光球，还可以即兴弹一段轻音乐。</p>');

  const bPet = $('#btnPetCat');
  if (bPet) bPet.addEventListener('click', () => {
    Sound.init(); Sound.purr(); hapticLight();
    pet.affection = (pet.affection || 0) + 1;
    recordVisitor('cat');
    burst(10, canvasState.L.cat.x, canvasState.L.cat.y - canvasState.L.cat.s * 0.4, 0.7);
    closeSheet();
  });
  const bFeed = $('#btnFeedCat');
  if (bFeed) bFeed.addEventListener('click', () => {
    if (S.glimmers < 3) { toast('还差一点微光，接几颗发光微光球就够了。'); return; }
    S.glimmers -= 3;
    pet.affection = (pet.affection || 0) + 2;
    pet.home = false;
    pet.outUntil = Date.now() + 120000; // 2 分钟后溜达回来带礼物
    persist(); refreshHud(); Sound.meow();
    closeSheet();
    toast('小猫吃掉小鱼干，跳出窗外溜达去了（2 分钟后带礼物回来）。', true);
  });
}

export function panelFocus() {
  const S = store.S, m = S.mixer;
  const styleCards = COPY.musicStyles.map((st) =>
    '<div class="season' + ((S.musicStyle || 'piano') === st.id ? ' on' : '') + '" data-ms="' + st.id + '">' +
    '<div class="nm" style="font-size:12.5px">' + st.name + '</div><div class="lb">' + st.desc.slice(0, 6) + '</div></div>'
  ).join('');
  const rows = [
    ['rain', '窗外雨声'], ['piano', '音乐音量'], ['fire', '壁炉柴火'], ['wave', '远处海浪'], ['night', '窗外晚风']
  ].map(([k, lb]) =>
    '<div class="mixer-row"><label>' + lb + '</label>' +
    '<input type="range" min="0" max="100" value="' + Math.round((m[k] || 0) * 100) + '" data-mix="' + k + '">' +
    '<span class="val" id="mv_' + k + '">' + Math.round((m[k] || 0) * 100) + '%</span></div>'
  ).join('');

  openSheet('陪你一会儿', '放点白噪音和轻音乐，定个时间。',
    '<div class="sec-title" style="margin-top:0">Lo-fi 音乐盒曲风</div><div class="season-row">' + styleCards + '</div>' +
    '<div class="sec-title">专注 / 助眠计时</div><div class="preset-row">' +
    [5, 15, 25, 45].map((n) => '<button class="season" data-fmin="' + n + '"><div class="nm">' + n + '</div><div class="lb">分钟</div></button>').join('') +
    '</div><div class="sec-title">五轨环境白噪音</div>' + rows +
    '<p class="tip" style="margin-top:14px">小提示：点空中发光球可即兴弹琴，在玻璃上拖动还能画画。</p>');

  document.querySelectorAll('[data-ms]').forEach((b) => {
    b.addEventListener('click', () => {
      Sound.init();
      S.musicStyle = b.dataset.ms;
      persist(); Sound.chime();
      toast('音乐盒换成了「' + COPY.musicStyles.find((x) => x.id === S.musicStyle).name + '」。', true);
      panelFocus();
    });
  });
  document.querySelectorAll('[data-fmin]').forEach((b) => b.addEventListener('click', () => startFocus(Number(b.dataset.fmin))));
  document.querySelectorAll('[data-mix]').forEach((inp) => {
    inp.addEventListener('input', () => {
      Sound.init();
      const k = inp.dataset.mix;
      S.mixer[k] = Number(inp.value) / 100;
      $('#mv_' + k).textContent = inp.value + '%';
      Sound.applyMixer(); persist();
    });
  });
}

/* ============================ 面板：统计 / 存档 / 设置 ============================ */
export function panelStats() {
  const S = store.S, st = S.stats || {}, days = st.days || [];
  const rows = [
    ['开窗天数', days.length + ' 天'], ['连续来了', S.streak + ' 天'],
    ['浇过水', (st.waters || 0) + ' 次'],
    ['写过盼头', S.wishes.length + ' 句（实现 ' + (st.echoes || 0) + ' 句）'],
    ['专注陪伴', (st.focusMins || 0) + ' 分钟'], ['帮邻居浇水', (st.nbrWaters || 0) + ' 次'],
    ['珍藏的树', S.forest.length + ' 棵'], ['存下的卡片', (st.shares || 0) + ' 张'],
    ['它现在', currentSpecies().name + ' · ' + CONFIG.stages[stageIndex()].name],
    ['手里的微光', S.glimmers], ['存档大小', Math.round(JSON.stringify(S).length / 102.4) / 10 + ' KB']
  ].map((r) => '<div class="stat-row"><span class="k">' + r[0] + '</span><span class="v">' + r[1] + '</span></div>').join('');

  const today = new Date();
  let week = '';
  for (let i = 6; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000), on = days.indexOf(dateKey(d)) >= 0;
    week += '<div class="season' + (on ? ' on' : '') + '"><div class="nm" style="font-size:12px">' +
      '日一二三四五六'[d.getDay()] + '</div><div class="lb">' + (on ? '来过' : '—') + '</div></div>';
  }
  openSheet('这棵树上的数字', '一路记下来的天数。',
    rows + '<div class="sec-title" style="margin-top:18px">最近七天</div><div class="season-row">' + week + '</div>');
}

export function panelSave() {
  openSheet('存档', '换设备时把这段字带走，粘到新的窗边就能接着养。',
    '<textarea class="code-box" id="saveBox" spellcheck="false">' + esc(exportText()) + '</textarea>' +
    '<div style="display:flex;gap:9px;margin-top:12px"><button class="mini-btn" id="btnCopy" style="flex:1">复制</button>' +
    '<button class="mini-btn plain" id="btnLoad" style="flex:1">从框里读入</button></div>' +
    '<div class="hr"></div><p class="tip">读入会覆盖现在这棵。想留个备份就先复制一份。</p>');
  const box = $('#saveBox');
  $('#btnCopy').addEventListener('click', () => {
    box.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch (e) {}
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(box.value).then(() => toast('复制好了。', true)).catch(() => toast(ok ? '复制好了。' : '复制不了，手动选一下吧。'));
    } else toast(ok ? '复制好了。' : '复制不了，手动选一下吧。');
  });
  $('#btnLoad').addEventListener('click', () => {
    try {
      const raw = JSON.parse(box.value), data = raw && raw.data ? raw.data : raw;
      if (!data || typeof data.growth !== 'number') throw new Error('bad');
      localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      store.S = loadSave();
      store.dirty.tree = true; store.dirty.sky = true; store.dirty.frame = true;
      persist(); refreshHud(); updateButtons(); syncMotes(); closeSheet();
      toast('接着养吧。第 ' + store.S.day + ' 天。', true);
    } catch (e) { toast('这段字不太对，再检查一下。'); }
  });
}

export function panelMenu() {
  const S = store.S;
  openSheet('这里', '',
    '<div style="display:flex;flex-direction:column;gap:10px">' +
    '<button class="mini-btn plain" id="mSound" style="text-align:left">声音：' + (S.sound ? '开' : '关') + '</button>' +
    '<button class="mini-btn plain" id="mLowPower" style="text-align:left">省电助眠模式（30fps）：' + (S.lowPower ? '开' : '关') + '</button>' +
    '<button class="mini-btn plain" id="mStats" style="text-align:left">这棵树上的数字</button>' +
    '<button class="mini-btn plain" id="mSave" style="text-align:left">存档 · 带走 / 读入</button>' +
    '<button class="mini-btn plain" id="mPrivacy" style="text-align:left">隐私政策与单机说明</button>' +
    '<button class="mini-btn plain" id="mSkip" style="text-align:left">假装过了一天（开发用）</button>' +
    '<button class="mini-btn plain" id="mReset" style="text-align:left;color:#a14232">重新种一棵（清空存档）</button></div>' +
    '<div class="hr"></div><p class="tip">希望小树 v2.6 · 手机正式版<br>' +
    '连续来了 ' + S.streak + ' 天，一共浇了 ' + S.totalWater + ' 次水。<br>断签不清零。树只是睡了一觉。<br>' +
    '现在是' + currentSpecies().name + ' · ' + COPY.seasons[seasonKey()].tag + ' · 第 ' + S.day + ' 天。</p>');

  $('#mStats').addEventListener('click', panelStats);
  $('#mSave').addEventListener('click', panelSave);
  $('#mPrivacy').addEventListener('click', () => panelPrivacy());
  $('#mLowPower').addEventListener('click', () => {
    S.lowPower = !S.lowPower; persist();
    $('#mLowPower').textContent = '省电模式（30fps）：' + (S.lowPower ? '开' : '关');
    toast(S.lowPower ? '切到省电模式了。' : '恢复流畅画面了。', true);
  });
  $('#mSound').addEventListener('click', () => {
    S.sound = !S.sound; Sound.setEnabled(S.sound); if (S.sound) Sound.init();
    persist(); refreshHud(); $('#mSound').textContent = '声音：' + (S.sound ? '开' : '关');
  });
  let armed = false;
  $('#mSkip').addEventListener('click', () => {
    const b = parseKey(S.born); b.setDate(b.getDate() - 1);
    S.born = dateKey(b); S.day = dayDiff(S.born, dateKey(new Date())) + 1;
    S.wateredOn = null; S.wishedOn = null; S.openedOn = null; S.weatherDate = null; S.weatherSlot = null;
    S.lastSeen = dateKey(new Date());
    const r = rollDay();
    refreshHud(); updateButtons(); syncMotes();
    store.dirty.sky = true; store.dirty.tree = true; persist(); closeSheet();
    toast('（开发）跳到第 ' + S.day + ' 天', true);
    if (r.newLetter) setTimeout(() => toast('树洞里多了一封小信。', true), 900);
  });
  $('#mReset').addEventListener('click', (e) => {
    if (!armed) { armed = true; e.target.textContent = '再点一次，就真的重来了'; return; }
    localStorage.removeItem(SAVE_KEY);
    store.S = newSave();
    store.dirty.tree = true; store.dirty.sky = true; store.dirty.frame = true;
    persist(); refreshHud(); updateButtons(); closeSheet();
    toast('土重新翻过了。', true);
  });
}
