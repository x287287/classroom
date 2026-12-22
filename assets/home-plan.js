/* 我家的兩條路｜平面圖的資料、計算與畫圖（HOMEPLAN）
   學生排平面圖（home-plan-ui.js）和老師後台作品牆（teacher.js）共用。
   平面圖是 W×H 的格子；房間是長方形 {id,t,n,x,y,w,h}（t 見 TYPES）；門口記在格線上：
   'v,x,y' 是 (x-1,y) 和 (x,y) 中間的直線，'h,x,y' 是 (x,y-1) 和 (x,y) 中間的橫線。
   路線 routes.A／B 是走過的格子 {f,x,y}，f 是樓層（0＝1 樓）。
   繳交的作品放在 data.plan；後台讀取時一定要先用 clean() 過濾，因為那是學生端傳來的資料。 */
(function () {
if (window.HOMEPLAN) return;
const W = 14, H = 10, C = 40, M = 48;
const TYPES = {
  living: { n: '客廳', c: '#FBE4B4', w: 4, h: 4 },
  dining: { n: '飯廳', c: '#F8D6BC', w: 3, h: 3 },
  kitchen: { n: '廚房', c: '#F5C9C0', w: 3, h: 3 },
  bed: { n: '臥室', c: '#CDDFF4', w: 4, h: 3 },
  bath: { n: '浴廁', c: '#C9E9E7', w: 2, h: 2 },
  balcony: { n: '陽臺', c: '#D8EBC3', w: 4, h: 1 },
  hall: { n: '走廊', c: '#EEE8DC', w: 5, h: 1 },
  stairs: { n: '樓梯', c: '#DCD2EE', w: 2, h: 2 },
  other: { n: '其他', c: '#E6E6E2', w: 2, h: 2 }
};
const DOORS = {
  door: { n: '房門' }, open: { n: '沒有牆' },
  main: { n: '大門', exit: 1 }, back: { n: '後門', exit: 1 }, hatch: { n: '逃生口', exit: 1 }
};
const GEAR = { alarm: '住警器', ext: '滅火器', light: '緊急照明燈' };
const inside = (x, y) => x >= 0 && y >= 0 && x < W && y < H;
const blank = () => ({ v: 1, id: 1, floors: [[]], doors: [], me: null, routes: { A: [], B: [] }, onlyOne: false, gear: [], meet: '', remind: '' });
const clone = o => JSON.parse(JSON.stringify(o));

function free(st, f, r, skip) {
  if (r.x < 0 || r.y < 0 || r.x + r.w > W || r.y + r.h > H) return false;
  return !st.floors[f].some(o => o.id !== skip && r.x < o.x + o.w && o.x < r.x + r.w && r.y < o.y + o.h && o.y < r.y + r.h);
}
/* 把房間排進格子、找出哪些空格在屋外、哪些門口有效 */
function build(st) {
  const fl = st.floors.map(rooms => {
    const g = Array.from({ length: H }, () => Array(W).fill(null));
    rooms.forEach(r => { for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) g[y][x] = r; });
    const out = Array.from({ length: H }, () => Array(W).fill(false)), q = [];
    const go = (x, y) => { if (inside(x, y) && !g[y][x] && !out[y][x]) { out[y][x] = true; q.push([x, y]); } };
    for (let x = 0; x < W; x++) { go(x, 0); go(x, H - 1); }
    for (let y = 0; y < H; y++) { go(0, y); go(W - 1, y); }
    while (q.length) { const [x, y] = q.pop(); go(x + 1, y); go(x - 1, y); go(x, y + 1); go(x, y - 1); }
    let holes = 0; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (!g[y][x] && !out[y][x]) holes++;
    return { g, out, holes, at: (x, y) => inside(x, y) ? g[y][x] : null, isOut: (x, y) => !inside(x, y) || out[y][x], edge: {}, open: {} };
  });
  const m = { st, fl, doors: [] };
  st.doors.forEach(d => { if (!fl[d.f]) return; const s = side(m, d.f, d.k); if (!fits(s, d.t)) return;
    if (d.t === 'open') fl[d.f].open[pair(s.a, s.b)] = d; else fl[d.f].edge[d.k] = d;
    m.doors.push(d); });
  return m;
}
const pair = (a, b) => a.id < b.id ? a.id + '-' + b.id : b.id + '-' + a.id;
/* 一段格線兩邊各是什麼 */
function side(m, f, k) {
  const [d, sx, sy] = k.split(','), x = +sx, y = +sy, F = m.fl[f];
  const p = d === 'v' ? [x - 1, y] : [x, y - 1], q = [x, y], a = F.at(...p), b = F.at(...q);
  return { d, x, y, a, b, p, q, out: (!a && b && F.isOut(...p)) || (a && !b && F.isOut(...q)), inn: a && b && a !== b, cell: a ? p : q };
}
const fits = (s, t) => DOORS[t].exit ? !!s.out : !!s.inn;
const keyOf = (x1, y1, x2, y2) => x1 !== x2 ? `v,${Math.max(x1, x2)},${y1}` : `h,${x1},${Math.max(y1, y2)}`;
const isOpen = (F, a, b) => a === b || (a.t === 'hall' && b.t === 'hall') || !!F.open[pair(a, b)];
function pass(m, f, x1, y1, x2, y2) {
  const F = m.fl[f], a = F.at(x1, y1), b = F.at(x2, y2);
  return !!a && !!b && (isOpen(F, a, b) || !!F.edge[keyOf(x1, y1, x2, y2)]);
}
const exits = m => m.doors.filter(d => DOORS[d.t].exit).map(d => { const s = side(m, d.f, d.k); return { ...d, s, x: s.cell[0], y: s.cell[1], room: s.a || s.b }; });
const exitAt = (m, c) => c && exits(m).find(e => e.f === c.f && e.x === c.x && e.y === c.y);
const same = (a, b) => a.f === b.f && a.x === b.x && a.y === b.y;
function stairsNear(m, f, x, y) {
  let best = null; const F = m.fl[f]; if (!F) return null;
  m.st.floors[f].filter(r => r.t === 'stairs').forEach(r => { for (let j = r.y; j < r.y + r.h; j++) for (let i = r.x; i < r.x + r.w; i++) { const d = Math.abs(i - x) + Math.abs(j - y); if (!best || d < best.d) best = { d, f, x: i, y: j }; } });
  return best && { f: best.f, x: best.x, y: best.y };
}
/* 找路：ok(房間,樓層) 決定哪些房間可以走；少轉彎的優先；stairs 為真時可以上下樓 */
function find(m, from, goal, ok, stairs) {
  const D = [[1, 0], [0, 1], [-1, 0], [0, -1]], best = {}, q = [{ ...from, d: -1, c: 0, p: null }];
  while (q.length) {
    let i = 0; for (let j = 1; j < q.length; j++) if (q[j].c < q[i].c) i = j;
    const n = q.splice(i, 1)[0], id = [n.f, n.x, n.y, n.d].join(); if (best[id] != null) continue; best[id] = 1;
    if (same(n, goal)) { const r = []; for (let k = n; k; k = k.p) r.unshift({ f: k.f, x: k.x, y: k.y }); return r; }
    D.forEach(([dx, dy], d) => { const x = n.x + dx, y = n.y + dy; if (pass(m, n.f, n.x, n.y, x, y) && ok(m.fl[n.f].at(x, y), n.f)) q.push({ f: n.f, x, y, d, c: n.c + 10 + (d !== n.d ? 6 : 0), p: n }); });
    if (stairs && m.fl[n.f].at(n.x, n.y).t === 'stairs') [n.f - 1, n.f + 1].forEach(f => { const s = stairsNear(m, f, n.x, n.y); if (s && ok(m.fl[f].at(s.x, s.y), f)) q.push({ ...s, d: -1, c: n.c + 40, p: n }); });
  }
  return null;
}
/* 路線經過哪些房間（依順序） */
function roomsOf(m, path) { const r = []; path.forEach(c => { const o = m.fl[c.f] && m.fl[c.f].at(c.x, c.y); if (o && r[r.length - 1] !== o) r.push(o); }); return r; }
const okPath = (m, p) => p.every((c, i) => m.fl[c.f] && m.fl[c.f].at(c.x, c.y) && (!i || p[i - 1].f !== c.f || pass(m, c.f, p[i - 1].x, p[i - 1].y, c.x, c.y)));
/* 整理手畫的線：房間順序不變，房間裡走直一點 */
function tidy(m, p) {
  const out = []; let i = 0;
  while (i < p.length) { const r = m.fl[p[i].f].at(p[i].x, p[i].y); let j = i; while (j + 1 < p.length && p[j + 1].f === p[i].f && m.fl[p[j + 1].f].at(p[j + 1].x, p[j + 1].y) === r) j++;
    out.push(...find(m, p[i], p[j], o => o === r)); i = j + 1; }
  return out;
}
/* 還沒有門可以走到的房間 */
function lonely(m) {
  const all = []; m.st.floors.forEach((rs, f) => rs.forEach(r => all.push({ r, f }))); if (all.length < 2) return [];
  const link = {}; const add = (a, b) => { (link[a.id] = link[a.id] || new Set()).add(b.id); (link[b.id] = link[b.id] || new Set()).add(a.id); };
  m.fl.forEach((F, f) => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) [[x + 1, y], [x, y + 1]].forEach(([i, j]) => { if (pass(m, f, x, y, i, j) && F.at(x, y) !== F.at(i, j)) add(F.at(x, y), F.at(i, j)); });
    if (f) m.st.floors[f].filter(r => r.t === 'stairs').forEach(r => { const s = stairsNear(m, f - 1, r.x, r.y); if (s) add(r, m.fl[f - 1].at(s.x, s.y)); }); });
  const e = exits(m)[0], root = e ? e.room : all[0].r, seen = new Set([root.id]), q = [root.id];
  while (q.length) (link[q.pop()] || []).forEach(i => { if (!seen.has(i)) { seen.add(i); q.push(i); } });
  return all.filter(o => !seen.has(o.r.id)).map(o => o.r);
}
/* 兩條路線的狀態 */
function review(m) {
  const st = m.st, one = p => ({ p, rooms: roomsOf(m, p), exit: p.length ? exitAt(m, p[p.length - 1]) : null });
  const A = one(st.routes.A), B = one(st.routes.B), start = st.me && m.fl[st.me.f] && m.fl[st.me.f].at(st.me.x, st.me.y);
  const diff = !!(A.exit && B.exit && !(A.exit.f === B.exit.f && A.exit.k === B.exit.k));
  const shared = diff ? [...new Set(A.rooms.filter(r => r !== start && B.rooms.includes(r)))] : [];
  return { A, B, start, diff, shared, exits: exits(m) };
}
/* 某個房間失火時，兩條路還能不能走：clear 可以走、smoke 會經過隔壁、block 被擋住 */
function burn(m, room) {
  const v = review(m), near = new Set();
  m.fl.forEach(F => { for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) [[x + 1, y], [x, y + 1]].forEach(([i, j]) => { const a = F.at(x, y), b = F.at(i, j); if (a && b && a !== b) { if (a === room) near.add(b); if (b === room) near.add(a); } }); });
  const test = r => { if (!r.exit) return null; const rs = r.rooms.filter((o, i) => !(i === 0 && o === room)); return rs.includes(room) ? 'block' : rs.some((o, i) => i && near.has(o)) ? 'smoke' : 'clear'; };
  return { A: test(v.A), B: v.diff ? test(v.B) : null, mine: v.start === room };
}

/* ---------- 範例的家 ---------- */
function make(floors, doors, me) {
  const st = blank();
  st.floors = floors.map(rs => rs.map(([t, x, y, w, h, n]) => ({ id: st.id++, t, n: n || TYPES[t].n, x, y, w, h })));
  st.doors = doors.map(([f, t, k]) => ({ f, t, k })); st.me = { f: me[0], x: me[1], y: me[2] }; return st;
}
const SAMPLES = {
  flat: { n: '公寓（像課本）', d: '一層樓，客廳和飯廳相連', make: () => make([[['bed', 1, 1, 3, 4, '我的臥室'], ['bath', 4, 1, 3, 3], ['bed', 7, 1, 4, 4, '爸媽臥室'], ['balcony', 11, 1, 1, 8], ['hall', 4, 4, 3, 1], ['living', 1, 5, 4, 4], ['dining', 5, 5, 2, 4], ['kitchen', 7, 5, 4, 4]]],
    [[0, 'door', 'v,4,4'], [0, 'door', 'h,5,4'], [0, 'door', 'v,7,4'], [0, 'open', 'h,5,5'], [0, 'open', 'v,5,6'], [0, 'door', 'v,7,6'], [0, 'door', 'v,11,6'], [0, 'main', 'h,1,9'], [0, 'hatch', 'v,12,1']], [0, 2, 2]) },
  hall: { n: '有長走廊的家', d: '走廊兩邊都是房間', make: () => make([[['balcony', 2, 1, 4, 1], ['living', 2, 2, 4, 4], ['bed', 6, 1, 4, 3, '爸媽臥室'], ['bath', 10, 1, 2, 3], ['hall', 6, 4, 6, 1], ['kitchen', 6, 5, 3, 3], ['bed', 9, 5, 3, 3, '我的臥室']]],
    [[0, 'open', 'v,6,4'], [0, 'door', 'h,7,4'], [0, 'door', 'h,10,4'], [0, 'door', 'h,7,5'], [0, 'door', 'h,9,5'], [0, 'door', 'h,3,2'], [0, 'main', 'v,2,5'], [0, 'hatch', 'h,3,1']], [0, 10, 6]) },
  house: { n: '透天厝', d: '兩層樓，用樓梯連起來', make: () => make([[['living', 2, 2, 4, 5], ['stairs', 6, 2, 2, 2], ['hall', 6, 4, 2, 1], ['bath', 6, 5, 2, 2], ['kitchen', 8, 2, 4, 5]],
    [['bed', 2, 2, 4, 5, '我的臥室'], ['stairs', 6, 2, 2, 2], ['hall', 6, 4, 2, 1], ['bath', 6, 5, 2, 2], ['bed', 8, 2, 4, 5, '爸媽臥室'], ['balcony', 1, 2, 1, 5]]],
    [[0, 'open', 'v,6,4'], [0, 'open', 'h,6,4'], [0, 'door', 'h,6,5'], [0, 'door', 'v,8,4'], [0, 'main', 'v,2,4'], [0, 'back', 'v,12,4'],
     [1, 'door', 'v,6,4'], [1, 'open', 'h,6,4'], [1, 'door', 'h,6,5'], [1, 'door', 'v,8,4'], [1, 'door', 'v,2,3'], [1, 'hatch', 'v,1,4']], [1, 3, 5]) }
};

/* ---------- 過濾：只留下格式正確的資料（後台顯示學生作品前用；格式不對回傳 null） ---------- */
function clean(p) {
  try {
    const int = (v, a, b) => { if (!Number.isInteger(v) || v < a || v > b) throw 0; return v; }, arr = (v, n) => { if (!Array.isArray(v) || v.length > n) throw 0; return v; };
    const own = (o, k) => { if (typeof k !== 'string' || !Object.prototype.hasOwnProperty.call(o, k)) throw 0; return k; }, str = (v, n) => typeof v === 'string' ? v.slice(0, n) : '';
    const st = blank(), nf = arr(p.floors, 4).length, ids = {}; if (!nf) return null; st.floors = [];
    const cell = c => ({ f: int(c.f, 0, nf - 1), x: int(c.x, 0, W - 1), y: int(c.y, 0, H - 1) });
    p.floors.forEach((rs, f) => { st.floors.push([]); arr(rs, W * H).forEach(r => { const id = int(r.id, 1, 1e6), t = own(TYPES, r.t), o = { id, t, n: str(r.n, 12) || TYPES[t].n, x: int(r.x, 0, W - 1), y: int(r.y, 0, H - 1), w: int(r.w, 1, W), h: int(r.h, 1, H) }; if (ids[id] || !free(st, f, o)) throw 0; ids[id] = 1; st.floors[f].push(o); }); });
    st.id = Math.max(0, ...Object.keys(ids).map(Number)) + 1;
    st.doors = arr(p.doors, 400).map(q => { if (!/^[vh],\d{1,2},\d{1,2}$/.test(q.k)) throw 0; return { f: int(q.f, 0, nf - 1), k: q.k, t: own(DOORS, q.t) }; });
    st.me = p.me ? cell(p.me) : null; ['A', 'B'].forEach(k => { st.routes[k] = arr(p.routes[k], 600).map(cell); });
    st.gear = arr(p.gear, 600).map(g => ({ ...cell(g), k: own(GEAR, g.k), has: !!g.has }));
    st.onlyOne = !!p.onlyOne; st.meet = str(p.meet, 20); st.remind = str(p.remind, 30); return st;
  } catch (e) { return null; }
}

/* ---------- 作品的文字說明 ---------- */
function linesOf(st) {
  const mm = build(st), v = review(mm), nm = r => r.map(x => st.floors.length > 1 ? `${st.floors.findIndex(q => q.includes(x)) + 1} 樓${x.n}` : x.n).join(' → '), L = [];
  L.push('路線 1：' + (v.A.exit ? nm(v.A.rooms) + ' → ' + DOORS[v.A.exit.t].n : '還沒畫完'));
  L.push('路線 2：' + (v.diff ? nm(v.B.rooms) + ' → ' + DOORS[v.B.exit.t].n : st.onlyOne ? '找不到第二個出口，要和家人討論' : '還沒畫完'));
  if (v.shared.length) L.push('兩條路都會經過：' + v.shared.map(r => r.n).join('、'));
  const g = Object.keys(GEAR).map(k => { const a = st.gear.filter(x => x.k === k), y = a.filter(x => x.has).length, n = a.length - y; return a.length ? GEAR[k] + (y ? `已有 ${y} 個` : '') + (y && n ? '、' : '') + (n ? `想加裝 ${n} 個` : '') : ''; }).filter(Boolean);
  if (g.length) L.push('設備：' + g.join('；'));
  L.push('集合點：' + (st.meet || '還沒寫')); if (st.remind) L.push('提醒家人：' + st.remind);
  return L;
}

/* ---------- 畫圖 ---------- */
const esc = t => String(t == null ? '' : t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const INK = '#3B332B', RC = { A: '#1D5FBF', B: '#C2410C' }, VW = W * C + M * 2, VH = H * C + M * 2;
const px = x => M + x * C, py = y => M + y * C;
const ICON = {
  living: '<path d="M-17 2v-9q0-4 4-4h26q4 0 4 4v9M-21 -1q0-4 4-4t4 4v5h26v-5q0-4 4-4t4 4v12h-42z"/>',
  dining: '<circle r="9"/><path d="M-17 -6v12M17 -6v12M-6 -16h12M-6 16h12"/>',
  kitchen: '<rect x="-17" y="-12" width="34" height="24" rx="3"/><circle cx="-7" r="5.5"/><circle cx="8" r="5.5"/>',
  bed: '<rect x="-18" y="-12" width="36" height="24" rx="3"/><path d="M-6 -12v24"/><rect x="-15" y="-7" width="6" height="14" rx="2"/>',
  bath: '<path d="M-17 -3h34v5q0 9-9 9h-16q-9 0-9-9zM-12 -3v-7q0-4 4-4t4 4"/>',
  balcony: '<path d="M0 12v-14M0 0q-11 0-11-10 11 0 11 10M0 -4q0-9 10-9 0 9-10 9M-7 12h14"/>',
  hall: '<path d="M-14 0h26M5 -6l7 6-7 6"/>',
  stairs: '<path d="M-16 11h8v-6h8v-6h8v-6h8"/>',
  other: '<rect x="-12" y="-10" width="24" height="20" rx="3"/><path d="M-12 -2h24"/>'
};
const icon = (t, s) => `<g fill="none" stroke="${INK}" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" opacity=".62"${s ? ` transform="${s}"` : ''}>${ICON[t]}</g>`;
const GEARI = {
  alarm: '<ellipse rx="13" ry="7" cy="2" fill="#3E9B3A" stroke="#1F5E1D" stroke-width="1.5"/><ellipse rx="13" ry="6" cy="-1" fill="#6CC644" stroke="#1F5E1D" stroke-width="1.5"/>',
  ext: '<path d="M-6 -6q0-5 6-5t6 5v18h-12z" fill="#D6222A" stroke="#7E1015" stroke-width="1.5"/><path d="M-4 -12h9M2 -11v-3M6 -8q5 3 4 11" fill="none" stroke="#3B332B" stroke-width="2.4"/>',
  light: '<rect x="-8" y="-11" width="16" height="22" rx="2.5" fill="#FFF1DE" stroke="#D9601A" stroke-width="2.4"/><path d="M-4 -5h8M-4 0h8M-4 5h8" stroke="#D9601A" stroke-width="2.4" stroke-dasharray="2 1"/>'
};
const gearIcon = (k, has, s) => `<g transform="${s || ''}"><g${has ? '' : ' opacity=".55"'}>${GEARI[k]}</g>${has ? '' : `<circle r="17" fill="none" stroke="${INK}" stroke-width="1.8" stroke-dasharray="4 3"/>`}</g>`;
const flame = (x, y, s) => `<g transform="translate(${x},${y}) scale(${s || 1})"><path d="M0 -30c12 14 21 22 21 36a21 21 0 0 1-42 0c0-10 6-15 9-23 4 7 7 6 8 2 2-5 3-9 4-15z" fill="#F0502A" stroke="#fff" stroke-width="2.5"/><path d="M0 -4c6 7 10 11 10 17a10 10 0 0 1-20 0c0-6 4-8 5-12 2 3 4 1 5-5z" fill="#FFC928"/></g>`;
const text = (x, y, s, t, o) => `<text x="${x}" y="${y}" font-size="${s}" text-anchor="middle" fill="${INK}" ${o || ''}>${esc(t)}</text>`;
const halo = 'stroke="#fff" stroke-width="4" paint-order="stroke" stroke-linejoin="round"';

/* o: {grid, sel, ghost, walls:'inn'|'out', fire:房間, dim:路線代號, title} */
function drawFloor(m, f, o) {
  o = o || {}; const st = m.st, F = m.fl[f]; let s = `<rect width="${VW}" height="${VH}" fill="#FFFDF6"/>`;
  if (o.grid) { let d = ''; for (let i = 0; i <= W; i++) d += `M${px(i)} ${M}V${VH - M}`; for (let j = 0; j <= H; j++) d += `M${M} ${py(j)}H${VW - M}`; s += `<path d="${d}" stroke="#DCE6EC" stroke-width="1.2"/>`; }
  st.floors[f].forEach(r => { s += `<rect x="${px(r.x)}" y="${py(r.y)}" width="${r.w * C}" height="${r.h * C}" fill="${o.fire === r ? '#F7A08C' : TYPES[r.t].c}"/>`; });
  /* 房名與圖示（房名最後才畫，才不會被門和路線蓋住） */
  let names = '';
  st.floors[f].forEach(r => {
    const cx = px(r.x + r.w / 2), cy = py(r.y + r.h / 2), n = Array.from(r.n), vert = r.w === 1 && r.h > 1;
    if (vert) { const z = Math.min(17, r.h * C / n.length - 2); n.forEach((ch, i) => { names += text(cx, cy + (i - (n.length - 1) / 2) * (z + 2) + z * .36, z, ch, halo); }); return; }
    const z = Math.min(18, (r.w * C - 6) / n.length), pic = r.h > 1 && r.w > 1 && o.fire !== r;
    if (pic) s += icon(r.t, `translate(${cx},${cy - 13})`);
    names += text(cx, cy + (pic ? 24 : z * .36), z, r.n, halo);
  });
  /* 牆和門 */
  let inn = '', out = '', hint = '', doors = '', ex = '';
  const seg = (e, a, b) => e.d === 'v' ? `M${px(e.x)} ${py(e.y) + a}V${py(e.y) + b}` : `M${px(e.x) + a} ${py(e.y)}H${px(e.x) + b}`;
  for (let y = 0; y <= H; y++) for (let x = 0; x <= W; x++) for (const d of ['v', 'h']) {
    if (d === 'v' ? y === H : x === W) continue;
    const k = `${d},${x},${y}`, e = side(m, f, k); if ((!e.a && !e.b) || e.a === e.b) continue;
    const door = F.edge[k], w = !(e.a && e.b);
    if (!w && isOpen(F, e.a, e.b)) { if (o.walls) s += `<path d="${seg(e, 2, 38)}" stroke="${INK}" stroke-width="1.5" stroke-dasharray="3 6" opacity=".5"/>`; continue; }
    if (door) {
      if (w) out += seg(e, 0, 4) + seg(e, 36, 40); else inn += seg(e, 0, 4) + seg(e, 36, 40);
      /* 門往比較大的房間裡開；出口往外開 */
      const t = !w ? (e.b.w * e.b.h > e.a.w * e.a.h ? 1 : -1) : e.a ? 1 : -1, X = px(x), Y = py(y);
      doors += d === 'v' ? `<path d="M${X} ${Y + 4}h${32 * t}A32 32 0 0 ${t > 0 ? 1 : 0} ${X} ${Y + 36}z" fill="#fff" fill-opacity=".75" stroke="${INK}" stroke-width="2"/>` : `<path d="M${X + 4} ${Y}v${32 * t}A32 32 0 0 ${t > 0 ? 0 : 1} ${X + 36} ${Y}z" fill="#fff" fill-opacity=".75" stroke="${INK}" stroke-width="2"/>`;
      if (w) { const ox = d === 'v' ? t : 0, oy = d === 'h' ? t : 0, mx = d === 'v' ? X : X + 20, my = d === 'h' ? Y : Y + 20, n = DOORS[door.t].n;
        ex += `<ellipse cx="${mx + ox * 8}" cy="${my + oy * 8}" rx="${d === 'v' ? 32 : 28}" ry="${d === 'v' ? 28 : 32}" fill="none" stroke="#D6222A" stroke-width="3.5"/>`;
        ex += `<text x="${mx + ox * 16}" y="${my + (d === 'h' ? oy * 32 + (oy > 0 ? 12 : -4) : -31)}" font-size="16" font-weight="700" text-anchor="middle" fill="#B3161D" ${halo}>${n}</text>`; }
      continue;
    }
    if (w) out += seg(e, 0, 40); else inn += seg(e, 0, 40);
    if (o.walls && (o.walls === 'out' ? e.out : e.inn)) hint += seg(e, 5, 35);
  }
  s += `<path d="${inn}" stroke="${INK}" stroke-width="3.5" stroke-linecap="square" fill="none"/><path d="${out}" stroke="${INK}" stroke-width="6.5" stroke-linecap="square" fill="none"/>`;
  if (hint) s += `<path d="${hint}" stroke="${o.walls === 'out' ? '#E23B43' : '#2F86D6'}" stroke-width="7" stroke-linecap="round" fill="none" opacity=".75" class="glow"/>`;
  s += doors;
  if (!o.noGear) st.gear.filter(g => g.f === f && F.at(g.x, g.y)).forEach(g => { s += gearIcon(g.k, g.has, `translate(${px(g.x) + 20},${py(g.y) + 20})`); });
  /* 路線 */
  if (!o.noRoute) ['B', 'A'].forEach(k => {
    const p = st.routes[k]; if (!p.length || !okPath(m, p)) return; const off = k === 'A' ? -5 : 5, col = RC[k], bad = o.burn && o.burn[k] === 'block';
    let run = []; const flush = (next) => {
      if (!run.length) return; const pts = run.map(c => [px(c.x) + 20 + off, py(c.y) + 20 + off]), last = run[run.length - 1], e = !next && exitAt(m, last);
      if (e) { const v = e.s, t = v.a ? 1 : -1; pts.push(v.d === 'v' ? [px(v.x) + 22 * t, pts[pts.length - 1][1]] : [pts[pts.length - 1][0], py(v.y) + 22 * t]); }
      s += `<g opacity="${bad ? .35 : .92}"><path d="M${pts.map(q => q.join(' ')).join('L')}" fill="none" stroke="#fff" stroke-width="11" stroke-linejoin="round" stroke-linecap="round"/><path d="M${pts.map(q => q.join(' ')).join('L')}" fill="none" stroke="${col}" stroke-width="6.5" stroke-linejoin="round" stroke-linecap="round"${bad ? ' stroke-dasharray="4 11"' : ''}/>`;
      const [ax, ay] = pts[pts.length - 1];
      if (pts.length > 1 && !next) { const [bx, by] = pts[pts.length - 2], a = Math.atan2(ay - by, ax - bx) * 180 / Math.PI; s += `<path d="M13 0L-7 -11L-7 11z" transform="translate(${ax},${ay}) rotate(${a})" fill="${col}" stroke="#fff" stroke-width="2"/>`; }
      if (next) s += `<circle cx="${ax}" cy="${ay}" r="12" fill="${col}" stroke="#fff" stroke-width="2"/><path d="M${ax} ${ay + (next.f < last.f ? -6 : 6)}v${next.f < last.f ? 12 : -12}m-5 ${next.f < last.f ? -5 : 5}l5 ${next.f < last.f ? 5 : -5}l5 ${next.f < last.f ? -5 : 5}" stroke="#fff" stroke-width="2.6" fill="none"/>`;
      s += '</g>'; run = []; };
    p.forEach(c => { if (run.length && run[run.length - 1].f !== c.f) { if (run[0].f === f) flush(c); run = []; } run.push(c); }); if (run.length && run[0].f === f) flush(null);
  });
  s += names + ex;
  if (o.fire && st.floors[f].includes(o.fire)) { const r = o.fire; s += flame(px(r.x + r.w / 2), py(r.y + r.h / 2) - (r.h > 1 ? 14 : 0), r.h > 1 && r.w > 1 ? 1.1 : .7); }
  if (!o.noRoute && st.me && st.me.f === f && F.at(st.me.x, st.me.y)) { const x = px(st.me.x) + 20, y = py(st.me.y) + 20; s += `<circle cx="${x}" cy="${y}" r="16" fill="#FFD54F" stroke="${INK}" stroke-width="2.5"/>` + text(x, y + 6, 17, '我', 'font-weight="700"'); }
  /* 編輯用：選取框與放不下的位置 */
  if (o.sel) { const r = o.sel, x = px(r.x), y = py(r.y), w = r.w * C, h = r.h * C; s += `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="none" stroke="#1769C2" stroke-width="4"/>`; handles(r).forEach(([hx, hy], i) => { s += `<circle cx="${hx}" cy="${hy}" r="13" fill="#1769C2" stroke="#fff" stroke-width="3"/><path d="M${hx - 5} ${hy - 5}L${hx + 5} ${hy + 5}" stroke="#fff" stroke-width="3" stroke-linecap="round"/>`; }); }
  if (o.ghost) { const r = o.ghost; s += `<rect x="${px(r.x)}" y="${py(r.y)}" width="${r.w * C}" height="${r.h * C}" fill="#E23B43" fill-opacity=".16" stroke="#E23B43" stroke-width="3" stroke-dasharray="8 6"/>`; }
  return s;
}
const handles = r => [[px(r.x) - 5, py(r.y) - 5], [px(r.x + r.w) + 5, py(r.y + r.h) + 5]];
/* 有房間的範圍，四周留空；畫面只顯示這一塊，格子才會大 */
function crop(st) {
  const rs = st.floors.flat(); if (!rs.length) return { x: 0, y: 0, w: VW, h: VH };
  const span = (a, b, min, max) => { while (b - a < min) { if (a > 0) a--; if (b - a < min && b < max) b++; } return [a, b]; };
  const [x1, x2] = span(Math.min(...rs.map(r => r.x)), Math.max(...rs.map(r => r.x + r.w)), 8, W), [y1, y2] = span(Math.min(...rs.map(r => r.y)), Math.max(...rs.map(r => r.y + r.h)), 6, H);
  return { x: x1 * C, y: y1 * C, w: (x2 - x1) * C + M * 2, h: (y2 - y1) * C + M * 2 };
}
/* 房子比較寬的時候，樓層上下排；不然左右排 */
const colsOf = (st, K) => st.floors.length > 1 && K.w / K.h < 1.25 ? 2 : 1;
/* 整份作品：所有樓層排在一起，下面是圖例 */
function drawSheet(m, o) {
  o = o || {}; const n = m.st.floors.length, K = crop(m.st), top = n > 1 ? 34 : 0, foot = o.bare ? 0 : 84, cols = colsOf(m.st, K), rows = Math.ceil(n / cols), w = K.w * cols, h = (K.h + top) * rows + foot; let s = '';
  m.st.floors.forEach((_, f) => { const x = (f % cols) * K.w, y = Math.floor(f / cols) * (K.h + top); s += `<svg x="${x}" y="${y + top}" width="${K.w}" height="${K.h}" viewBox="${K.x} ${K.y} ${K.w} ${K.h}">${drawFloor(m, f, o)}</svg>`; if (n > 1) s += `<text x="${x + K.w / 2}" y="${y + 28}" font-size="26" font-weight="700" text-anchor="middle" fill="${INK}">${f + 1} 樓</text>`; });
  if (foot) { const y = h - foot; s += `<path d="M24 ${y + 16}h26" stroke="${RC.A}" stroke-width="7"/><text x="58" y="${y + 23}" font-size="20" fill="${INK}">路線 1</text><path d="M140 ${y + 16}h26" stroke="${RC.B}" stroke-width="7"/><text x="174" y="${y + 23}" font-size="20" fill="${INK}">路線 2</text>`;
    s += `<text x="24" y="${y + 60}" font-size="22" fill="${INK}">集合點：${esc(m.st.meet || '（還沒寫）')}</text>`; if (o.by) s += `<text x="${w - 24}" y="${y + 23}" font-size="20" text-anchor="end" fill="#5A5148">${esc(o.by)}</text>`; }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="Huninn,'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif" role="img" aria-label="${esc(o.alt || '家庭逃生平面圖')}"><rect width="${w}" height="${h}" fill="#FFFDF6"/>${s}</svg>`;
}

window.HOMEPLAN = { W, H, C, M, VW, VH, TYPES, DOORS, GEAR, SAMPLES, RC, blank, clone, clean, build, free, side, fits, pair, exitAt, okPath, same, stairsNear, find, tidy, lonely, roomsOf, review, burn, linesOf, esc, px, py, icon, gearIcon, flame, halo, handles, crop, colsOf, drawFloor, drawSheet };
})();
