/* 我家的兩條路｜學生排平面圖、畫逃生路線的操作畫面（HOMEAPP）
   用法：HOMEAPP.mount(元素, {onChange})；先載入 home-plan.js。
   HOMEAPP.state() 目前的平面圖、.missing() 還沒完成的步驟 [[步驟,文字]]、.go(步驟)、.set({meet,remind})。
   草稿存在這台平板的 localStorage「homePlan:<班級>:<座號>」，換座號就換一份草稿；不會自動上傳。 */
(function () {
if (window.HOMEAPP) return;
const $ = i => document.getElementById(i);
let root;
const { W, H, C, M, VW, VH, TYPES, DOORS, GEAR, SAMPLES, RC, blank, clone, clean, build, free, side, fits, pair, exitAt, okPath, same, stairsNear, find, tidy, lonely, review, burn, linesOf, esc, px, py, icon, gearIcon, flame, handles, crop, drawFloor, drawSheet } = window.HOMEPLAN;
const STEPS = ['排房間', '開門口', '畫路線', '放設備'];
const NAMES = { bed: ['我的臥室', '爸媽臥室', '哥哥姊姊臥室', '弟弟妹妹臥室', '爺爺奶奶臥室', '全家的臥室'], other: ['書房', '儲藏室', '神明廳', '車庫', '洗衣間', '店面'], bath: ['浴廁', '廁所', '浴室'], balcony: ['陽臺', '前陽臺', '後陽臺'] };
let S = blank(), step = 0, floor = 0, sel = null, undo = [], drag = null, msg = null, armed = false, m;
let tool = { 1: 'door', 2: 'A', 3: 'alarm' }, has = true, fireId = null, KEY = '', onChange = () => {};

/* ---------- 存檔與復原 ---------- */
function keep() { try { localStorage.setItem(KEY, JSON.stringify({ S, step })); } catch (e) {} onChange(); }
function mut(fn) { undo.push(JSON.stringify(S)); if (undo.length > 60) undo.shift(); fn(); armed = false; draw(); keep(); }
const say = (t, c) => { msg = [t, c]; };
const room = id => { for (const rs of S.floors) { const r = rs.find(o => o.id === id); if (r) return r; } return null; };
/* 房間或門改了以後，走不通的路線要清掉 */
function repair() {
  m = build(S); let lost = 0;
  if (S.me && !(m.fl[S.me.f] && m.fl[S.me.f].at(S.me.x, S.me.y))) S.me = null;
  for (const k of ['A', 'B']) if (S.routes[k].length && (!S.me || !okPath(m, S.routes[k]) || !same(S.routes[k][0], S.me))) { S.routes[k] = []; lost++; }
  S.gear = S.gear.filter(g => m.fl[g.f] && m.fl[g.f].at(g.x, g.y));
  return lost;
}
function setMe() { if (S.me) return; for (const want of [r => /我/.test(r.n), r => r.t === 'bed', r => r.t !== 'stairs']) for (let f = 0; f < S.floors.length; f++) { const r = S.floors[f].find(want); if (r) { S.me = { f, x: r.x + (r.w >> 1), y: r.y + (r.h > 2 ? r.h - 1 : 0) }; return; } } }
function go(n) {
  if (n > 0 && !S.floors.some(f => f.length)) { say('先放幾個房間，再到下一步。', 'bad'); draw(); return; }
  if (step === 0 && n > 0) { const c = build(S).doors.length, gone = S.doors.length - c; if (gone) { S.doors = build(S).doors.map(({ f, k, t }) => ({ f, k, t })); say(`房間移動過，有 ${gone} 個門口不在牆上了，要重新開門。`, 'bad'); } else msg = null; } else msg = null;
  sel = null; fireId = null; step = n;
  if (n >= 2) { const l = repair(); setMe(); if (l) say('房間或門改過了，路線要重新畫。', 'bad'); if (S.me && n === 2) floor = S.me.f; }
  draw(); keep(); const top = root.getBoundingClientRect().top; if (top < 0) window.scrollTo(0, window.scrollY + top - 70);
}

/* ---------- 檢查清單 ---------- */
const li = (ok, t, w) => `<li class="${ok ? 'y' : w ? 'w' : ''}"><span>${t}</span></li>`;
function done(i) {
  const v = review(m), any = S.floors.some(f => f.length);
  return [S.floors[0].length >= 3, any && v.exits.length > 0 && !lonely(m).length, !!v.A.exit && (v.diff || S.onlyOne), S.gear.length > 0][i];
}
const roomNames = r => { const o = []; let p = null; r.forEach(x => { const f = S.floors.findIndex(q => q.includes(x)), n = S.floors.length > 1 ? `${f + 1} 樓${x.n}` : x.n; if (n !== p) o.push(n); p = n; }); return o; };

/* ---------- 右邊的面板 ---------- */
const nav2 = () => `<div class="nav2">${step ? `<button class="b" data-go="${step - 1}">上一步</button>` : ''}${step < 3 ? `<button class="b fill" data-go="${step + 1}">下一步：${STEPS[step + 1]}</button>` : missing().length ? '' : '<a class="b fill" href="#send">做好了，去繳交</a>'}</div>${step === 3 && missing().length ? `<b class="hi">繳交前還要完成：</b><ul class="todo">${missing().map(([i, t]) => `<li><span>${t}</span><button class="b" type="button" data-go="${i}">去完成</button></li>`).join('')}</ul>` : ''}`;
const mini = (k, exit) => k === 'open' ? '<svg viewBox="0 0 40 40"><path d="M20 2v7M20 31v7" stroke="currentColor" stroke-width="4"/><path d="M20 12v17" stroke="currentColor" stroke-width="2" stroke-dasharray="2 5"/></svg>'
  : `<svg viewBox="0 0 40 40"><path d="M9 2v5M9 35v4" stroke="currentColor" stroke-width="5"/><path d="M9 8h26A26 26 0 0 1 9 34" fill="none" stroke="currentColor" stroke-width="2"/>${exit ? '<circle cx="19" cy="20" r="17" fill="none" stroke="#D6222A" stroke-width="3"/>' : ''}</svg>`;
const toolB = (k, on, pic, t, d) => `<button class="tool" type="button" data-tool="${k}" aria-pressed="${on}">${pic}<span><b>${t}</b>${d ? `<small>${d}</small>` : ''}</span></button>`;
function sideHtml() {
  const v = review(m), rooms = S.floors.flat();
  if (step === 0) {
    const r = sel && room(sel);
    if (r) return `<div class="sel"><b>這個房間是「${esc(r.n)}」</b>
      ${NAMES[r.t] ? `<div class="row">${NAMES[r.t].map(n => `<button class="b" type="button" data-name="${n}" aria-pressed="${n === r.n}">${n}</button>`).join('')}</div>` : ''}
      <label class="f">自己取名字<input class="t" id="hp-rname" maxlength="7" value="${esc(r.n)}"></label>
      <div class="row"><button class="b" type="button" data-act="turn">轉方向</button><button class="b del" type="button" data-act="del">刪除</button><button class="b fill" type="button" data-act="ok">好了</button></div></div>
      <p>按住房間可以<b>搬動</b>，拉藍色圓點可以<b>變大變小</b>。</p>${nav2()}`;
    const holes = m.fl.reduce((a, f) => a + f.holes, 0);
    return `<h2>用方塊排出我家</h2><p>點一下或拖進格子裡。不用很準，房間的<b>相對位置</b>對就好。</p>
      <div class="pal">${Object.entries(TYPES).map(([k, t]) => `<button type="button" data-add="${k}" style="background:${t.c}"><svg viewBox="-24 -20 48 40">${icon(k)}</svg>${t.n}</button>`).join('')}</div>
      ${rooms.length ? `<ul class="todo">${li(rooms.length >= 3, `已經放了 ${rooms.length} 個房間`)}${rooms.length > 2 && !rooms.some(x => x.t === 'hall') ? li(0, '你家有走廊嗎？有的話也要放進來') : ''}${holes ? li(0, `房子中間有 ${holes} 格空白，那裡是走廊嗎？`, 1) : ''}${S.floors.length > 1 && !S.floors.every(f => f.some(x => x.t === 'stairs')) ? li(0, '每一層樓都要有樓梯', 1) : ''}</ul>`
      : `<div class="smp"><b>不知道怎麼開始？先放一個範例再改：</b>${Object.entries(SAMPLES).map(([k, s]) => `<button class="tool" type="button" data-sample="${k}"><span><b>${s.n}</b><small>${s.d}</small></span></button>`).join('')}</div>`}${nav2()}`;
  }
  if (step === 1) { const lone = lonely(m), t = tool[1];
    return `<h2>門開在哪裡？</h2><p>選一種門，再點平面圖上<b>發亮的牆</b>。點錯了，再點一次門就會拿掉。</p>
      <b>房間和房間中間</b><div class="tools">${toolB('door', t === 'door', mini('door'), '房門')}${toolB('open', t === 'open', mini('open'), '沒有牆', '兩邊直接相通')}</div>
      <b>可以逃到外面的出口</b><div class="tools">${toolB('main', t === 'main', mini('x', 1), '大門')}${toolB('back', t === 'back', mini('x', 1), '後門')}${toolB('hatch', t === 'hatch', mini('x', 1), '逃生口', '陽臺、鐵窗')}</div>
      <ul class="todo">${li(!lone.length, lone.length ? `還沒有門可以走到：${lone.map(r => esc(r.n)).join('、')}` : '每個房間都走得到')}${li(v.exits.length > 0, '標出大門')}${li(v.exits.length > 1, v.exits.length > 1 ? `找到 ${v.exits.length} 個出口` : '找找看，還有第二個出口嗎？')}</ul>
      <p class="muted">住在高樓層時，陽臺和窗戶不能往下跳。要有逃生設備，或是能通到安全的地方，才算逃生口。</p>${nav2()}`; }
  if (step === 2) { const t = tool[2], line = k => `<span class="ln" style="background:${RC[k]}"></span>`, fr = fireId && room(fireId);
    return `<h2>畫出兩條逃生路線</h2><p>從黃色的「我」開始，用手指<b>拖著走</b>，經過門，一直走到出口。</p>
      <div class="tools">${toolB('A', t === 'A', line('A'), '路線 1', v.A.exit ? '到' + DOORS[v.A.exit.t].n + '，完成' : '')}${toolB('B', t === 'B', line('B'), '路線 2', v.diff ? '到' + DOORS[v.B.exit.t].n + '，完成' : '')}${toolB('me', t === 'me', '<svg viewBox="0 0 40 40"><circle cx="20" cy="20" r="15" fill="#FFD54F" stroke="#3B332B" stroke-width="2.5"/><text x="20" y="26" text-anchor="middle" font-size="16" fill="#3B332B">我</text></svg>', '移動「我」')}${toolB('fire', t === 'fire', `<svg viewBox="-26 -34 52 64">${flame(0, 0, .95)}</svg>`, '失火考驗', '點起火的房間')}</div>
      ${S.routes[t] && S.routes[t].length ? `<button class="b" type="button" data-act="clear">重畫路線 ${t === 'A' ? 1 : 2}</button>` : ''}
      <ul class="todo">${li(!!v.A.exit, '路線 1 走到出口')}${li(v.diff, v.A.exit && v.B.exit && !v.diff ? '兩條路走到同一個出口了，路線 2 換一個出口' : '路線 2 走到<b>另一個</b>出口', v.A.exit && v.B.exit && !v.diff)}${v.shared.length ? li(0, `兩條路都會經過${v.shared.map(r => '「' + esc(r.n) + '」').join('')}，那裡失火怎麼辦？`, 1) : ''}</ul>
      ${v.diff ? '' : `<label class="ck"><input type="checkbox" id="hp-only" ${S.onlyOne ? 'checked' : ''}>我家找不到第二個出口，我要和家人討論</label>`}${nav2()}`; }
  const g = tool[3], need = S.floors.flat().filter(r => ['bed', 'kitchen', 'hall', 'stairs'].includes(r.t) && !S.gear.some(x => x.k === 'alarm' && m.fl[x.f].at(x.x, x.y) === r));
  return `<h2>標出防火設備</h2><p>選一種設備，點平面圖放上去。再點一次可以拿掉。</p>
    <div class="tools">${Object.entries(GEAR).map(([k, n]) => toolB(k, g === k, `<svg viewBox="-20 -20 40 40">${gearIcon(k, 1)}</svg>`, n)).join('')}</div>
    <div class="tools"><button class="b" type="button" data-has="1" aria-pressed="${has}">家裡已經有</button><button class="b" type="button" data-has="0" aria-pressed="${!has}">還沒有，想加裝</button></div>
    <ul class="todo">${li(!need.length, need.length ? '課本說這些地方要裝住警器，還沒標：' + roomNames(need).map(esc).join('、') : '臥室、廚房、走廊和樓梯都標了住警器')}${li(S.gear.some(x => x.k === 'ext'), '滅火器放在廚房或大門口，方便拿')}</ul>
    <p class="muted">不確定家裡有沒有？先選「想加裝」，回家再檢查。</p>${nav2()}`;
}

/* ---------- 畫面 ---------- */
function drawBoard() {
  const r = sel && room(sel), fr = fireId && room(fireId);
  const K = step ? crop(S) : { x: 0, y: 0, w: VW, h: VH }; $('hp-board').setAttribute('viewBox', `${K.x} ${K.y} ${K.w} ${K.h}`);
  $('hp-board').innerHTML = drawFloor(m, floor, { grid: 1, sel: step === 0 && r && S.floors[floor].includes(r) ? r : null, ghost: drag && drag.ghost, walls: step === 1 ? (DOORS[tool[1]].exit ? 'out' : 'inn') : '', noRoute: step < 2, noGear: step !== 3, fire: step === 2 ? fr : null, burn: step === 2 && fr ? burn(m, fr) : null });
  if (step === 0 && !S.floors[floor].length) $('hp-board').innerHTML += `<text x="328" y="240" font-size="22" text-anchor="middle" fill="#6B6157">${floor ? '這一層樓還沒有房間' : '從右邊選房間，放到這裡'}</text>`;
}
const HINT = ['按住房間可以搬動，點一下可以改名字和大小。', '選一種門，再點發亮的牆。', '從「我」開始，拖到有紅圈的出口。', '選一種設備，再點平面圖。'];
function drawSay() { const e = $('hp-say'), t = msg || [HINT[step], '']; e.className = 'say ' + (t[1] || ''); e.innerHTML = t[0]; }
function drawBar() {
  const n = S.floors.length; let h = '';
  if (n > 1 || step === 0) h += S.floors.map((_, i) => `<button class="b" type="button" data-floor="${i}" aria-pressed="${i === floor}">${i + 1} 樓</button>`).join('');
  if (step === 0 && n < 4 && S.floors[0].length) h += '<button class="b" type="button" data-act="addf">＋ 加一層樓</button>';
  if (step === 0 && n > 1 && floor === n - 1) h += `<button class="b del" type="button" data-act="delf">拿掉 ${n} 樓</button>`;
  if (step === 2) { const p = S.routes[tool[2]], e = p && p[p.length - 1]; if (e && !exitAt(m, e) && m.fl[e.f].at(e.x, e.y).t === 'stairs') [[e.f - 1, '下樓到'], [e.f + 1, '上樓到']].forEach(([f, t]) => { if (stairsNear(m, f, e.x, e.y) && !p.some(c => c.f === f)) h += `<button class="b fill" type="button" data-stair="${f}">${t} ${f + 1} 樓</button>`; }); }
  h += `<span class="sp"></span><button class="b" type="button" data-act="undo" ${undo.length ? '' : 'disabled'}>復原</button>`;
  if (step === 0 && S.floors.flat().length) h += `<button class="b del" type="button" data-act="reset">${armed ? '確定全部清掉？' : '全部重來'}</button>`;
  $('hp-bar').innerHTML = h;
}
function draw() {
  m = build(S); if (floor >= S.floors.length) floor = 0;
  $('hp-steps').innerHTML = STEPS.map((t, i) => `<button type="button" data-go="${i}" class="${done(i) ? 'ok' : ''}" ${i === step ? 'aria-current="step"' : ''}><i>${done(i) ? '✓' : i + 1}</i>${t}</button>`).join('');
  drawBar(); drawBoard(); drawSay(); $('hp-side').innerHTML = sideHtml();
}
function missing() {
  const v = review(m), a = [];
  if (S.floors.flat().length < 3) a.push([0, '至少排出 3 個房間']);
  if (!v.exits.length) a.push([1, '標出大門']);
  if (!v.A.exit) a.push([2, '把路線 1 畫到出口']);
  if (!v.diff && !S.onlyOne) a.push([2, '把路線 2 畫到另一個出口，或勾「找不到第二個出口」']);
  return a;
}

function mount(box, o) {
root = box; onChange = (o && o.onChange) || onChange; box.classList.add('hp');
box.innerHTML = `<nav class="steps" id="hp-steps" aria-label="作業步驟"></nav>
  <div class="work"><div class="boardcol"><div class="bar" id="hp-bar"></div><div class="say" id="hp-say" aria-live="polite"></div>
  <svg id="hp-board" viewBox="0 0 ${VW} ${VH}" tabindex="0" role="application" aria-label="我家的平面圖。選了房間以後，可以用方向鍵移動，按 Delete 刪除"></svg></div>
  <aside class="side" id="hp-side"></aside></div>`;

/* ---------- 平面圖上的手指 ---------- */
const bd = $('hp-board');
function pt(e) { const c = bd.getScreenCTM(); return { x: (e.clientX - c.e) / c.a, y: (e.clientY - c.f) / c.d }; }
const cellOf = p => ({ x: Math.floor((p.x - M) / C), y: Math.floor((p.y - M) / C) });
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
function nearWall(p, exit) {
  let best = null; const c = cellOf(p);
  for (let y = c.y - 1; y <= c.y + 2; y++) for (let x = c.x - 1; x <= c.x + 2; x++) for (const d of ['v', 'h']) {
    if (x < 0 || y < 0 || x > W || y > H || (d === 'v' ? y >= H : x >= W)) continue; const k = `${d},${x},${y}`, s = side(m, floor, k), has = m.fl[floor].edge[k];
    if (!has && !(exit ? s.out : s.inn)) continue;
    const x1 = px(x), y1 = py(y), x2 = d === 'h' ? x1 + C : x1, y2 = d === 'v' ? y1 + C : y1, q = Math.hypot(p.x - clamp(p.x, x1, x2), p.y - clamp(p.y, y1, y2)) - (has ? 6 : 0);
    if (q < 26 && (!best || q < best.q)) best = { q, k, s, has };
  }
  return best;
}
function tapWall(p) {
  const t = tool[1], w = nearWall(p, DOORS[t].exit);
  if (!w) { say(DOORS[t].exit ? `「${DOORS[t].n}」要開在最外面的牆上（紅色發亮的地方）。` : '點在兩個房間中間的牆上（藍色發亮的地方）。', 'bad'); draw(); return; }
  mut(() => {
    msg = null;
    if (w.has) { S.doors = S.doors.filter(d => !(d.f === floor && d.k === w.k)); if (w.has.t === t) return; if (!fits(w.s, t)) return; }
    if (w.s.inn) { const o = m.fl[floor].open[pair(w.s.a, w.s.b)]; if (o) { S.doors = S.doors.filter(d => !(d.f === o.f && d.k === o.k)); if (t === 'open') return; } }
    if (t === 'open') S.doors = S.doors.filter(d => { if (d.f !== floor) return true; const s = side(m, floor, d.k); return !(s.inn && pair(s.a, s.b) === pair(w.s.a, w.s.b)); });
    S.doors.push({ f: floor, k: w.k, t });
  });
}
function walk(c) {
  const k = tool[2], p = S.routes[k], end = p[p.length - 1], F = m.fl[floor], r = F.at(c.x, c.y);
  if (!r || (end.f === floor && end.x === c.x && end.y === c.y)) return false;
  const i = p.findIndex(q => q.f === floor && q.x === c.x && q.y === c.y);
  if (i >= 0) { p.length = i + 1; return true; }
  if (end.f !== floor) { say(`路線現在走到 ${end.f + 1} 樓，請先切換到 ${end.f + 1} 樓。`, 'bad'); return false; }
  const er = F.at(end.x, end.y), w = find(m, end, { f: floor, ...c }, o => o === er || o === r);
  if (!w) { say(`從「${esc(er.n)}」不能直接走到「${esc(r.n)}」。找到門，一個房間一個房間走。`, 'bad'); return false; }
  w.slice(1).forEach(q => { const j = p.findIndex(o => same(o, q)); if (j >= 0) p.length = j + 1; else p.push(q); }); msg = null; return true;
}
function routeSay() {
  const k = tool[2], p = S.routes[k], e = p[p.length - 1]; if (!e) return; const x = exitAt(m, e), v = review(m), n = k === 'A' ? 1 : 2;
  if (x) { if (v.A.exit && v.B.exit && !v.diff) say('兩條路走到同一個出口了。換一個<b>不同方向</b>的出口試試看。', 'bad');
    else if (v.diff) say('兩條路都完成了！按「失火考驗」，看看哪裡失火時還逃得出去。', 'good'); else say(`路線 ${n} 走到${DOORS[x.t].n}了！接著畫另一條路。`, 'good'); }
  else if (msg && msg[1] === 'bad') return; else if (m.fl[e.f].at(e.x, e.y).t === 'stairs' && S.floors.length > 1) say('走到樓梯了。按上面的「下樓」按鈕，繼續往下走。');
  else say(`走到「${esc(m.fl[e.f].at(e.x, e.y).n)}」了，繼續走到有紅圈的出口。`);
}
bd.addEventListener('pointerdown', e => {
  if (drag) return; e.preventDefault(); bd.focus({ preventScroll: true }); if (document.activeElement && document.activeElement.id === 'hp-rname') document.activeElement.blur();
  const p = pt(e), c = cellOf(p), F = m.fl[floor], r = F.at(c.x, c.y); try { bd.setPointerCapture(e.pointerId); } catch (_) {}
  if (step === 0) {
    const s = sel && room(sel);
    if (s && S.floors[floor].includes(s)) { const i = handles(s).findIndex(([x, y]) => Math.hypot(p.x - x, p.y - y) < 20); if (i >= 0) { drag = { k: 'size', i, r: s, o: { ...s }, snap: JSON.stringify(S) }; return; } }
    sel = r ? r.id : null; msg = null; if (r) drag = { k: 'move', r, dx: p.x - px(r.x), dy: p.y - py(r.y), snap: JSON.stringify(S) }; draw(); return;
  }
  if (step === 1) { tapWall(p); return; }
  if (step === 2) {
    const t = tool[2]; if (!r) return;
    if (t === 'me') { if (r.t === 'stairs') return; mut(() => { S.me = { f: floor, ...c }; S.routes = { A: [], B: [] }; say('從這裡開始畫路線。可以選你晚上睡覺的地方。'); tool[2] = 'A'; }); return; }
    if (t === 'fire') { fireId = fireId === r.id ? null : r.id; fireSay(); draw(); return; }
    if (!S.me) { say('先用「移動我」放好自己的位置。', 'bad'); draw(); return; }
    fireId = null; const snap = JSON.stringify(S); if (!S.routes[t].length) S.routes[t] = [{ ...S.me }];
    drag = { k: 'walk', snap, last: c }; msg = null; walk(c); drawBoard(); drawSay(); return;
  }
  if (step === 3) { if (!r) return; const g = tool[3]; mut(() => { const i = S.gear.findIndex(o => o.f === floor && o.x === c.x && o.y === c.y); const old = i >= 0 ? S.gear.splice(i, 1)[0] : null; if (!old || old.k !== g || old.has !== has) S.gear.push({ f: floor, ...c, k: g, has }); msg = null; }); }
});
bd.addEventListener('pointermove', e => {
  if (!drag) return; const p = pt(e);
  if (drag.k === 'walk') { const ev = e.getCoalescedEvents ? e.getCoalescedEvents() : []; let ch = false; (ev.length ? ev : [e]).forEach(q => { const c = cellOf(pt(q)); if (c.x === drag.last.x && c.y === drag.last.y) return; drag.last = c; walk(c); ch = true; }); if (ch) { drawBoard(); drawSay(); } return; }
  const r = drag.r; let n;
  if (drag.k === 'move') n = { x: clamp(Math.round((p.x - drag.dx - M) / C), 0, W - r.w), y: clamp(Math.round((p.y - drag.dy - M) / C), 0, H - r.h), w: r.w, h: r.h };
  else { const o = drag.o, gx = Math.round((p.x - M) / C), gy = Math.round((p.y - M) / C); if (drag.i) n = { x: o.x, y: o.y, w: clamp(gx, o.x + 1, W) - o.x, h: clamp(gy, o.y + 1, H) - o.y }; else { const x = clamp(gx, 0, o.x + o.w - 1), y = clamp(gy, 0, o.y + o.h - 1); n = { x, y, w: o.x + o.w - x, h: o.y + o.h - y }; } }
  if (free(S, floor, n, r.id)) { drag.ghost = null; Object.assign(r, n); } else drag.ghost = n;
  m = build(S); drawBoard();
});
function up() {
  if (!drag) return; const d = drag; drag = null;
  if (d.ghost) say('那裡已經有房間了，房間不能疊在一起。', 'bad');
  if (d.k === 'walk') { const t = tool[2]; if (S.routes[t].length) S.routes[t] = tidy(m, S.routes[t]); routeSay(); }
  if (JSON.stringify(S) !== d.snap) { undo.push(d.snap); if (undo.length > 60) undo.shift(); armed = false; } draw(); keep();
}
bd.addEventListener('pointerup', up); bd.addEventListener('pointercancel', up);
bd.addEventListener('keydown', e => {
  if (/^(Arrow|Page|Delete|Backspace)/.test(e.key)) e.stopPropagation(); /* 不要觸發換站 */
  const r = sel && room(sel), v = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (step || !r) return;
  if (v) { e.preventDefault(); const n = { ...r, x: r.x + v[0], y: r.y + v[1] }; if (free(S, floor, n, r.id)) mut(() => Object.assign(r, { x: n.x, y: n.y })); }
  if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); act('del'); }
});
const RES = { clear: ['c', '可以走'], smoke: ['s', '會經過起火房間的隔壁，可能有煙。煙很濃就不要硬闖，改走別條路或關門等待救援'], block: ['k', '被火擋住了'] };
function fireSay() {
  const r = fireId && room(fireId); if (!r) { msg = null; return; } const b = burn(m, r), t = [];
  if (!b.A && !b.B) { say('先把路線畫到出口，再來考驗。', 'bad'); return; }
  if (b.mine) t.push('火就在你的房間！馬上離開，隨手把門關上。');
  if (b.A) t.push('路線 1：' + RES[b.A][1]); if (b.B) t.push('路線 2：' + RES[b.B][1]);
  const alive = [b.A, b.B].some(x => x && x !== 'block'); if (!alive) t.push('走不出去時不要硬闖：找一間沒有火、有窗戶的房間，關門、塞住門縫，打 119 等待救援。');
  say(`<b>${esc(r.n)}失火了！</b><br>` + t.join('<br>'), alive ? 'good' : 'bad');
}

/* ---------- 加房間：點一下，或拖進格子 ---------- */
function place(t, at) {
  const T0 = TYPES[t], rs = S.floors[floor], sizes = [[T0.w, T0.h], [T0.h, T0.w], [Math.min(T0.w, 2), Math.min(T0.h, 2)], [2, 1], [1, 1]];
  const cx = at ? at.x : rs.length ? rs.reduce((a, r) => a + r.x + r.w / 2, 0) / rs.length : W / 2, cy = at ? at.y : rs.length ? rs.reduce((a, r) => a + r.y + r.h / 2, 0) / rs.length : H / 2;
  for (const [w, h] of sizes) { let b = null; for (let y = 0; y + h <= H; y++) for (let x = 0; x + w <= W; x++) if (free(S, floor, { x, y, w, h })) { const d = Math.hypot(x + w / 2 - cx, y + h / 2 - cy); if (!b || d < b.d) b = { d, x, y, w, h }; }
    if (b) { mut(() => { const mine = t === 'bed' && !S.floors.flat().some(r => r.n === '我的臥室'), r = { id: S.id++, t, n: mine ? '我的臥室' : T0.n, x: b.x, y: b.y, w: b.w, h: b.h }; rs.push(r); sel = null; say(`放好「${r.n}」了。按住它可以搬動，點一下可以改大小和名字。`); }); return; } }
  say('格子放滿了。先把別的房間縮小一點。', 'bad'); draw();
}
let pal = null;
$('hp-side').addEventListener('pointerdown', e => { const b = e.target.closest('[data-add]'); if (!b || pal) return; pal = { t: b.dataset.add, x: e.clientX, y: e.clientY, id: e.pointerId, el: null }; });
addEventListener('pointermove', e => {
  if (!pal || e.pointerId !== pal.id) return; if (!pal.el && Math.hypot(e.clientX - pal.x, e.clientY - pal.y) < 9) return;
  if (!pal.el) { const t = TYPES[pal.t], k = bd.getScreenCTM().a * C, d = document.createElement('div'); d.className = 'fly'; d.style.cssText = `width:${t.w * k}px;height:${t.h * k}px;background:${t.c}`; d.textContent = t.n; document.body.append(d); pal.el = d; }
  pal.el.style.left = e.clientX + 'px'; pal.el.style.top = e.clientY + 'px';
});
let flew = 0;
const palEnd = e => { if (!pal || e.pointerId !== pal.id) return; const q = pal; pal = null; if (!q.el) return; q.el.remove(); flew = Date.now(); if (e.type === 'pointercancel') return; const p = pt(e); if (p.x > 0 && p.y > 0 && p.x < VW && p.y < VH) place(q.t, { x: (p.x - M) / C, y: (p.y - M) / C }); };
addEventListener('pointerup', palEnd); addEventListener('pointercancel', palEnd);

/* ---------- 按鈕 ---------- */
function act(a) {
  const r = sel && room(sel);
  if (a === 'undo' && undo.length) { S = JSON.parse(undo.pop()); sel = null; fireId = null; msg = null; draw(); keep(); }
  if (a === 'reset') { if (!armed) { armed = true; draw(); return; } mut(() => { S = blank(); sel = null; floor = 0; msg = null; }); }
  if (a === 'ok') { sel = null; msg = null; draw(); }
  if (a === 'del' && r) mut(() => { S.floors = S.floors.map(f => f.filter(o => o !== r)); sel = null; });
  if (a === 'turn' && r) { const n = { x: clamp(r.x, 0, W - r.h), y: clamp(r.y, 0, H - r.w), w: r.h, h: r.w }; if (n.x >= 0 && n.y >= 0 && free(S, floor, n, r.id)) mut(() => Object.assign(r, n)); else { say('這裡轉不過來，先搬到空一點的地方再轉。', 'bad'); draw(); } }
  if (a === 'addf') mut(() => { const s = S.floors[S.floors.length - 1].filter(o => o.t === 'stairs').map(o => ({ ...o, id: S.id++ })); S.floors.push(s); floor = S.floors.length - 1; sel = null; say(s.length ? '樓梯已經放在和樓下一樣的位置。' : `${S.floors.length} 樓也要放樓梯，才能走到樓下。`); });
  if (a === 'delf') mut(() => { const f = S.floors.length - 1; S.floors.pop(); S.doors = S.doors.filter(d => d.f !== f); floor = 0; sel = null; repair(); });
  if (a === 'clear') mut(() => { S.routes[tool[2]] = []; msg = null; });
}
root.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.go != null) go(+d.go); else if (d.act) act(d.act);
  else if (d.add) { if (Date.now() - flew > 400) place(d.add); }
  else if (d.sample) mut(() => { S = SAMPLES[d.sample].make(); S.me = null; floor = 0; say('這是範例。把房間搬一搬、改大小，改成你家的樣子。'); });
  else if (d.floor) { floor = +d.floor; sel = null; draw(); }
  else if (d.name) mut(() => { room(sel).n = d.name; });
  else if (d.tool) { tool[step] = d.tool; fireId = null; msg = d.tool === 'fire' ? ['點一個房間，假裝那裡失火了。', ''] : null; if (step === 2 && 'AB'.includes(d.tool)) { const p = S.routes[d.tool], c = p[p.length - 1] || S.me; if (c) floor = c.f; } draw(); }
  else if (d.has) { has = d.has === '1'; draw(); }
  else if (d.stair) mut(() => { const p = S.routes[tool[2]], c = p[p.length - 1]; p.push(stairsNear(m, +d.stair, c.x, c.y)); floor = +d.stair; say(`到 ${floor + 1} 樓了，從樓梯繼續走。`); });
});
root.addEventListener('change', e => { if (e.target.id === 'hp-only') mut(() => { S.onlyOne = e.target.checked; }); if (e.target.id === 'hp-rname' && sel && room(sel)) { const v = e.target.value.trim(); if (v) mut(() => { room(sel).n = v; }); } });

/* ---------- 開始：依座號讀草稿 ---------- */
function load() {
  const w = window.CLS_STU || {}, k = 'homePlan:' + (w.cls || '') + ':' + (w.seat || ''); if (k === KEY) return; KEY = k;
  let d = null; try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) {}
  S = (d && clean(d.S)) || blank(); step = d && d.step >= 0 && d.step < 4 ? d.step : 0; floor = 0; sel = null; undo = []; fireId = null; msg = null;
  m = build(S); repair(); draw(); onChange();
}
load(); window.addEventListener('cls-seat', load);
/* home-fab.js 比較晚載入，座號可能那時才知道 */
if (document.readyState === 'complete') load(); else window.addEventListener('load', load);
}
window.HOMEAPP = { mount, state: () => S, model: () => m, missing: () => missing(), go: n => go(n), set: o => { Object.assign(S, o); try { localStorage.setItem(KEY, JSON.stringify({ S, step })); } catch (e) {} } };
})();
