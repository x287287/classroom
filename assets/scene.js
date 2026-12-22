/* 教室小書櫃｜教材動畫共用繪圖元件（第三單元第三課先使用，2026-12-22）
   場景用程式畫 SVG：每一格由 draw() 回傳 SVG 字串。人物是事先算好的連續動作圖（assets/figures/，由 tools/figure 的程式產生）。
   SCENE.stage(svg, draw)      draw(amb, dt)：amb＝背景動作用的秒數（煙、火飄動），dt＝離上一格幾秒。
                               只有看得到的時候才會動；系統設定「減少動態效果」時 amb 停住，按鈕觸發的動作照常。
                               第三個參數可以指定畫在 svg 裡的哪個 <g>（例如上面還要放可以點的區域）。
   SCENE.puppet('room')        回傳 act(動作, dt, {x,y,k,flip,cut})。(x,y) 是腳底、k 是大小（身高約 100×k）、flip 朝左、cut 是被遮住的高度（例如窗臺）。
                               動作可以是一串，例如 ['kneel','push']：前一個播完接下一個。換動作時會短暫淡入，不會跳格。
                               走路、跑步要給 ph（步伐的相位），用 SCENE.cadence(速度, 動作) 累加，腳才不會打滑。
                               act() 的結果要放在 draw() 字串的最外層，不能包在 G()、O()、clip() 裡面。
   SCENE.fire / smokeTop / puff / bub / exit   火、天花板煙層、煙團（柔邊）、對話框、出口標示
   煙的相位一定要用「累加」的，不能寫成 時間×會變的速度，否則速度一變，煙就會劇烈抖動。
   火場裡的人物不要用微笑的表情。 */
(function () {
const INK = '#4a2f28', EDGE = '#75513d', F = "Huninn,'Noto Sans TC','PingFang TC','Microsoft JhengHei',sans-serif";
const n1 = v => Math.round(v * 10) / 10;
const R = (x, y, w, h, f, r = 0, e = '') => `<rect x="${n1(x)}" y="${n1(y)}" width="${n1(Math.max(0, w))}" height="${n1(Math.max(0, h))}" rx="${r}" fill="${f}" ${e}/>`;
const P = (d, f, e = '') => `<path d="${d}" fill="${f}" ${e}/>`;
const L = (d, c, w = 3, e = '') => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${e}/>`;
const C = (x, y, r, f, e = '') => `<circle cx="${n1(x)}" cy="${n1(y)}" r="${n1(Math.max(0, r))}" fill="${f}" ${e}/>`;
const E = (x, y, a, b, f, e = '') => `<ellipse cx="${n1(x)}" cy="${n1(y)}" rx="${n1(a)}" ry="${n1(b)}" fill="${f}" ${e}/>`;
const T = (x, y, s, t, f = INK, a = 'middle', e = '') => `<text x="${n1(x)}" y="${n1(y)}" font-size="${s}" fill="${f}" text-anchor="${a}" style="font-family:${F}" ${e}>${t}</text>`;
const G = (t, s, e = '') => `<g transform="${t}" ${e}>${s}</g>`;
const O = (o, s) => o <= .01 ? '' : `<g opacity="${Math.round(o * 1000) / 1000}">${s}</g>`;
const line = w => `stroke="${EDGE}" stroke-width="${(w || 2.5) * .72}" stroke-linejoin="round"`;
const shade = (h, k) => '#' + [1, 3, 5].map(i => Math.min(255, Math.round(parseInt(h.substr(i, 2), 16) * k)).toString(16).padStart(2, '0')).join('');
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const mix = (a, b, k) => a + (b - a) * k;
const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
const span = (t, a, b) => ease((t - a) / (b - a));          // t 從 a 到 b 時，0 → 1
const near = (v, to, dt, sp = 6) => v + (to - v) * (1 - Math.exp(-dt * sp)); // 平順靠近目標

/* ---------- 人物 ---------- */
const sheets = {}; let figs = [];
/* assets/figures/*.js 會呼叫這裡，登記每一格在圖上的位置 */
function sheet(name, d) { d.src = document.currentScript.src.replace(/\.js(\?.*)?$/, '.webp$1'); sheets[name] = d; new Image().src = d.src; }
/* 放一格人物。f 是第幾格（可以有小數） */
function fig(name, clip, f, o) {
  const d = sheets[name], c = d.clips[clip], n = c.f.length, i = c.loop ? ((Math.floor(f) % n) + n) % n : clamp(Math.floor(f), 0, n - 1);
  if ((o.op == null ? 1 : o.op) <= .01) return ''; figs.push({ d, r: c.f[i], o }); return '\u0001' + (figs.length - 1) + ';';
}
const FADE = .05;
function puppet(name) {
  let cur = null, old = null, age = 9;
  const frame = (a, o) => { let t = a.t, i = 0; const cl = sheets[name].clips; while (i < a.q.length - 1 && t >= cl[a.q[i]].f.length / cl[a.q[i]].fps) { t -= cl[a.q[i]].f.length / cl[a.q[i]].fps; i++; }
    const c = cl[a.q[i]]; return [a.q[i], c.fps ? t * c.fps : (a.ph / (Math.PI * 2)) * c.f.length]; };
  const act = (q, dt, o) => {
    if (!Array.isArray(q)) q = [q]; const key = q.join() + (o.flip ? '<' : '>');
    if (!cur || cur.key !== key) { old = cur; cur = { key, q, t: 0, ph: 0, o }; age = 0; } else cur.t += dt;
    cur.o = o; if (o.ph != null) cur.ph = o.ph; age += dt; let s = '';
    if (old && age < FADE) { old.t += dt; s += fig(name, ...frame(old), { ...o, flip: old.o.flip }); }
    return s + fig(name, ...frame(cur), { ...o, op: (o.op == null ? 1 : o.op) * (old && age < FADE ? ease(age / FADE) : 1) });
  };
  act.reset = () => { cur = old = null; };
  return act;
}
/* 步伐快慢：v＝每秒前進多少（場景的距離 ÷ k） */
const STEP = { walk: [.6, 10.8], run: [.42, 16.5], stair: [.42, 12.5], crouch: [.6, 8.6], crawl: [1, 13] };
const cadence = (v, kind) => Math.PI * v * STEP[kind][0] / STEP[kind][1];

/* ---------- 火、煙 ---------- */
function flame(x, y, w, h, t, sd) {
  const tip = Math.sin(t * 7 + sd * 2.1) * w * .22, hh = h * (1 + Math.sin(t * 9 + sd * 3.7) * .1);
  const one = (k, c) => { const a = w * k / 2, b = hh * k, tx = tip * k; return P(`M${n1(x - a)} ${n1(y)}C${n1(x - a * 1.35)} ${n1(y - b * .42)} ${n1(x - a * .35 + tx * .4)} ${n1(y - b * .56)} ${n1(x + tx)} ${n1(y - b)}C${n1(x + a * .45 + tx * .4)} ${n1(y - b * .6)} ${n1(x + a * 1.35)} ${n1(y - b * .4)} ${n1(x + a)} ${n1(y)}Q${n1(x)} ${n1(y + a * .5)} ${n1(x - a)} ${n1(y)}Z`, c); };
  return one(1, '#ee5a2a') + one(.68, '#ff9f2e') + one(.38, '#ffe27a');
}
/* 一團火：x 中心、y 底部、w 寬、h 高 */
function fire(x, y, w, h, t) {
  if (h < 2) return ''; let s = '';
  for (const [d, k, sd] of [[-.34, .62, 1], [.36, .68, 2], [-.12, .9, 3], [.12, 1, 4]]) s += flame(x + d * w, y, w * .52, h * k, t, sd);
  return s;
}
/* 煙：用中間濃、邊緣淡的漸層圓疊起來。漸層由 stage 在每一格最後補上 */
let gid = 's0', grads = {};
const soft = (c, k = .62) => { const id = gid + c.slice(1) + Math.round(k * 1000); grads[id] = `<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${k}"/><stop offset=".45" stop-color="${c}" stop-opacity="${(k * .8).toFixed(3)}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`; return `url(#${id})`; };
/* 直的漸層，可以有很多段：[[位置 0～1, 濃度], ...]。整塊煙用同一個漸層，才不會有接縫 */
const band = (c, st) => { const id = gid + 'b' + c.slice(1) + st.map(v => v.map(a => Math.round(a * 999)).join('_')).join('-'); grads[id] = `<linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1">${st.map(v => `<stop offset="${v[0].toFixed(3)}" stop-color="${c}" stop-opacity="${v[1].toFixed(3)}"/>`).join('')}</linearGradient>`; return `url(#${id})`; };
function puff(x, y, r, t, sd = 0, c = '#59616a') {
  const f = soft(c), g = soft(shade(c, 1.25), .4); let s = '';
  for (const [dx, dy, k, p] of [[0, 0, 1.25, 0], [-.6, .12, .95, 2], [.62, .08, .98, 4], [-.1, -.55, .9, 5]]) s += C(x + dx * r + Math.sin(t * .9 + sd + p) * r * .16, y + dy * r + Math.cos(t * .8 + sd * 1.7 + p) * r * .13, r * k, f);
  return s + C(x - r * .3 + Math.sin(t * .7 + sd) * r * .1, y - r * .35, r * .75, g);
}
/* 天花板往下累積的煙：上面濃、下緣慢慢變淡並且翻動。x0～x1、天花板 y0、煙的下緣 y1 */
const SP = 34;                                                // 煙團的間距固定，煙變厚時才不會整排重新排列
function smokeTop(x0, x1, y0, y1, t, op = .9, c = '#4e565e', off = t * 14) {
  const h = y1 - y0; if (h < 1) return ''; const r = clamp(h * .42, 6, 46), a0 = Math.floor((x0 - 70 - off) / SP), a1 = Math.ceil((x1 + 70 - off) / SP); let a = '';
  for (let k = a0; k <= a1; k++) { const x = k * SP + off, w = Math.sin(k * 2.3) * r * .3 + Math.sin(t * .8 + k * 1.7) * r * .22; a += C(x, y1 - r * 1.05 + w, r * 1.45, soft(c, .62)) + (k % 2 ? C(x, y1 - r * 1.7 - w, r * 1.2, soft(shade(c, 1.3), .35)) : ''); }
  return O(op * clamp(h / 20), R(x0 - 60, y0, x1 - x0 + 120, h, band(c, [[0, 1], [Math.max(0, 1 - r * 1.6 / h), 1], [1, 0]])) + a);
}
let clipN = 0;
const clip = (x, y, w, h, s, r = 0) => { const id = 'scn' + (++clipN % 100000); return `<clipPath id="${id}">${R(x, y, w, h, '#000', r)}</clipPath><g clip-path="url(#${id})">${s}</g>`; };

/* ---------- 對話框、標示 ---------- */
function bub(x, y, w, ls, tx, ty, fs = 22, f = '#fff') {
  const h = ls.length * fs * 1.35 + 20, cx = clamp(tx, x + 34, x + w - 34), up = ty < y, by = up ? y + 2 : y + h - 2;
  return P(`M${n1(cx - 13)} ${n1(by)}L${n1(tx)} ${n1(ty)}L${n1(cx + 13)} ${n1(by)}`, f, line(3)) + R(x, y, w, h, f, 18, line(3)) + P(`M${n1(cx - 11)} ${n1(up ? y - .5 : y + h - 5)}h22v6h-22z`, f)
    + ls.map((t, i) => T(x + w / 2, y + 10 + fs * .98 + i * fs * 1.35, fs, t)).join('');
}
const tagT = (x, y, w, t, f = '#1f4b41', c = '#fff', fs = 20) => R(x - w / 2, y, w, fs * 1.65, f, fs * .82) + T(x, y + fs * 1.18, fs, t, c);
/* 出口標示燈 */
const exit = (x, y, s = 1, dir = 1) => G(`translate(${x},${y}) scale(${s})`, R(-46, -17, 92, 34, '#17a35d', 5, 'stroke="#fff" stroke-width="3"') + G(`scale(${dir},1)`, L('M10 0H34M26 -8L35 0L26 8', '#fff', 5) + C(-20, -9, 4, '#fff') + L('M-22 -3L-28 6M-22 -3L-14 2M-26 4L-34 9M-24 4L-17 11', '#fff', 4)));
const win = (x, y, w, h, night) => R(x - 8, y - 8, w + 16, h + 16, '#fff', 5, 'stroke="#c99b62" stroke-width="4"') + R(x, y, w, h, night ? '#33457c' : '#a9dcf3')
  + (night ? C(x + w * .72, y + h * .28, h * .11, '#ffeeb0') + C(x + w * .2, y + h * .25, 2, '#fff') + C(x + w * .4, y + h * .5, 2, '#fff') : E(x + w * .3, y + h * .3, w * .17, h * .08, '#fff')) + R(x + w / 2 - 3, y, 6, h, '#fff');

/* ---------- 播放 ---------- */
const still = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
const stages = [];
function stage(svg, draw, root = svg) {
  const me = 'g' + stages.length + '_', st = { amb: 1, on: false, last: 0, step(dt) { if (!still) st.amb += dt; gid = me; grads = {}; figs = []; const s = draw(st.amb, dt); if (typeof s === 'string') paint(s); } };
  /* 畫面分成好幾層：SVG 字串、人物、SVG 字串……。人物的圖一直留在頁面上，只換位置和格數，才不會閃 */
  const segs = [], pics = [], NS = 'http://www.w3.org/2000/svg', el = (n, p) => p.appendChild(document.createElementNS(NS, n));
  function paint(s) {
    const a = s.split(/\u0001(\d+);/), n = (a.length + 1) / 2;
    for (let i = 0; i < Math.max(n, segs.length); i++) {
      if (!segs[i]) { segs[i] = el('g', root); const g = el('g', root), v = el('svg', g), m = el('image', v); v.setAttribute('preserveAspectRatio', 'none'); pics[i] = { g, v, m }; }
      segs[i].innerHTML = i < n ? (i ? '' : '<defs>' + Object.values(grads).join('') + '</defs>') + a[i * 2] : '';
      const p = pics[i], f = i < n - 1 ? figs[+a[i * 2 + 1]] : null; p.g.style.display = f ? '' : 'none'; if (!f) continue;
      const { d, o } = f, k = o.k || 1, q = k / d.k; let r = f.r;
      if (o.cut != null) { r = r.slice(); r[3] = clamp((o.cut - o.y + r[5] * k) / q, .01, r[3]); }
      if (p.d !== d) { p.d = d; p.m.setAttribute('href', d.src); p.m.setAttribute('width', d.w); p.m.setAttribute('height', d.h); }
      p.g.setAttribute('transform', `translate(${(+o.x).toFixed(2)},${(+o.y).toFixed(2)}) scale(${o.flip ? -1 : 1},1)`); p.g.setAttribute('opacity', o.op == null ? 1 : o.op.toFixed(3));
      p.v.setAttribute('x', r[4] * k); p.v.setAttribute('y', -r[5] * k); p.v.setAttribute('width', r[2] * q); p.v.setAttribute('height', r[3] * q); p.v.setAttribute('viewBox', r.slice(0, 4).join(' '));
    }
  }
  function tick(now) {
    if (!st.on) return;
    const dt = (now - st.last) / 1000;
    if (dt >= .03) { st.last = now; st.step(Math.min(.1, dt)); }
    requestAnimationFrame(tick);
  }
  function set(v) { if (v === st.on) return; st.on = v; if (v) { st.last = performance.now(); requestAnimationFrame(tick); } }
  st.step(0);
  new IntersectionObserver(es => set(es[es.length - 1].isIntersecting)).observe(svg);
  stages.push(st);
  return st;
}
window.SCENE = { INK, R, P, L, C, E, T, G, O, line, shade, clamp, mix, ease, span, near, sheet, fig, puppet, cadence, soft, band, flame, fire, puff, smokeTop, clip, bub, tagT, exit, win, stage, stages, still };
})();
