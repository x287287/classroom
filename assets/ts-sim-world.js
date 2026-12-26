/* 交通安全情境模擬遊戲：3D 街道（2026-12-26）
   lessons/ts-game-sim.html 用；遊戲流程與畫面在 assets/ts-sim.js，各年級的情境在 lessons/data/ts-sim-g1.js～g6.js。
   人物用 assets/avatar.js 的角色零件（KayKit，CC0），街道、車輛、號誌全部是這裡用基本形狀組的。

   座標：1 單位＝1 公尺，y 往上。主要道路沿 x 軸（路面 z −4～4），橫的路沿 z 軸（路面 x −3.5～3.5），路口在原點。
     西北角：騎樓街屋（學生的家）；東北角：街屋；東南角：學校；西南角：公園。
     台灣靠右行駛：往東的車在 z=2，往西的車在 z=−2，往北在 x=1.75，往南在 x=−1.75；駕駛座在車子左邊。
     斑馬線四條：西（x −8.5～−5.5）、東（5.5～8.5）過主要道路；北、南過橫的路。車子的停止線在 ±10。
   人物、車輛的正面都是自己的 +z；face 用「朝向哪個方向」的 [x,z]。
   window.TSW = { init(canvas), frame(dt), clear(), … }，情境腳本透過 ts-sim.js 的 S 使用。 */
(function () {
  if (window.TSW) return;
  var T = null, W = window.TSW = {};
  var MAT, MAT2, GLASS, kidH0 = 2.2;

  /* ================= 小工具 ================= */
  function V(x, y, z) { return new T.Vector3(x || 0, y || 0, z || 0); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function ease(k) { return k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }
  W.V = V; W.rnd = rnd;
  /* 很多小零件合成一個網格（一次繪製），平板才跑得動 */
  function Batch() { this.p = []; this.n = []; this.c = []; }
  Batch.prototype = {
    add: function (g, m, col) {
      if (g.index) g = g.toNonIndexed(); g.applyMatrix4(m);
      var a = g.attributes.position.array, b = g.attributes.normal.array, c = new T.Color(col), i;
      for (i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(b[i]); }
      for (i = 0; i < a.length / 3; i++) this.c.push(c.r, c.g, c.b);
      return this;
    },
    m: function (x, y, z, rx, ry, rz, sx, sy, sz) { return new T.Matrix4().compose(V(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx || 0, ry || 0, rz || 0, "YXZ")), V(sx || 1, sy || 1, sz || 1)); },
    box: function (w, h, d, x, y, z, col, ry, rx, rz) { return this.add(new T.BoxGeometry(w, h, d), this.m(x, y, z, rx, ry, rz), col); },
    cyl: function (r1, r2, h, x, y, z, col, seg, rx, ry, rz) { return this.add(new T.CylinderGeometry(r1, r2, h, seg || 12), this.m(x, y, z, rx, ry, rz), col); },
    sph: function (r, x, y, z, col, sx, sy, sz) { return this.add(new T.SphereGeometry(r, 14, 10), this.m(x, y, z, 0, 0, 0, sx, sy, sz), col); },
    tor: function (r, t, x, y, z, col, ry) { return this.add(new T.TorusGeometry(r, t, 8, 24), this.m(x, y, z, 0, ry, 0), col); },
    /* 兩點之間的圓管 */
    rod: function (a, b, r, col) { var A = V(a[0], a[1], a[2]), B = V(b[0], b[1], b[2]), d = B.clone().sub(A), m = new T.Matrix4().compose(A.clone().add(B).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d.clone().normalize()), V(1, 1, 1)); return this.add(new T.CylinderGeometry(r, r, d.length(), 8), m, col); },
    /* 側面輪廓（z,y）擠出成有圓角的車身，w＝寬度 */
    prof: function (pts, w, x, y, z, col, bev) {
      var s = new T.Shape(); pts.forEach(function (p, i) { i ? s.lineTo(p[0], p[1]) : s.moveTo(p[0], p[1]); }); bev = bev == null ? .07 : bev;
      var g = new T.ExtrudeGeometry(s, { depth: w - bev * 2, bevelEnabled: bev > 0, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 2, curveSegments: 6 });
      g.translate(0, 0, -(w - bev * 2) / 2); g.rotateY(-Math.PI / 2); return this.add(g, this.m(x, y, z), col);
    },
    mesh: function (o) {
      o = o || {}; var g = new T.BufferGeometry();
      g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(this.n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
      var m = new T.Mesh(g, o.mat || MAT); m.castShadow = o.cast !== false; m.receiveShadow = o.recv !== false; return m;
    }
  };
  W.batch = function () { return new Batch(); };
  function canvasTex(w, h, draw) { var c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h); var t = new T.CanvasTexture(c); t.anisotropy = 4; return t; }
  /* 有字的牌子（平面） */
  W.board = function (text, w, h, o) {
    o = o || {}; var px = 128;
    var t = canvasTex(Math.round(w * px), Math.round(h * px), function (x, W0, H) {
      x.fillStyle = o.bg || "#1B6A85"; x.fillRect(0, 0, W0, H); if (o.edge) { x.strokeStyle = o.edge; x.lineWidth = H * .06; x.strokeRect(H * .06, H * .06, W0 - H * .12, H - H * .12); }
      var L = text.split("\n"), fs = H / L.length * .66; x.font = "700 " + fs + "px 'Huninn','Noto Sans TC','Microsoft JhengHei',sans-serif";
      while (Math.max.apply(null, L.map(function (l) { return x.measureText(l).width; })) > W0 * .9) { fs *= .94; x.font = "700 " + fs + "px 'Huninn','Noto Sans TC','Microsoft JhengHei',sans-serif"; }
      x.fillStyle = o.fg || "#fff"; x.textAlign = "center"; x.textBaseline = "middle"; L.forEach(function (l, i) { x.fillText(l, W0 / 2, H * (i + .52) / L.length); });
    });
    return new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: t, side: o.two ? T.DoubleSide : T.FrontSide }));
  };
  /* 交通標誌：warn 紅邊三角、ban 禁止行人、stop 停車再開、ped 藍色行人專用、cross 行人穿越道（藍底方牌） */
  function man(x, s, ox, oy) { x.save(); x.translate(ox, oy); x.scale(s, s); x.lineCap = "round"; x.lineJoin = "round"; x.lineWidth = 6; x.beginPath(); x.arc(2, -23, 5.6, 0, 7); x.fill();
    x.beginPath(); x.moveTo(1, -13); x.lineTo(-1, 4); x.lineTo(9, 14); x.lineTo(12, 26); x.moveTo(-1, 4); x.lineTo(-5, 15); x.lineTo(-14, 24); x.moveTo(1, -12); x.lineTo(-9, -4); x.lineTo(-12, 4); x.moveTo(1, -12); x.lineTo(9, -4); x.lineTo(15, 0); x.stroke(); x.restore(); }
  W.sign = function (kind) {
    var tex = canvasTex(128, 128, function (x) {
      x.lineJoin = "round";
      if (kind === "warn") { x.beginPath(); x.moveTo(64, 10); x.lineTo(122, 114); x.lineTo(6, 114); x.closePath(); x.fillStyle = "#fff"; x.fill(); x.strokeStyle = "#D0202E"; x.lineWidth = 12; x.stroke(); x.fillStyle = "#111"; x.fillRect(58, 48, 12, 34); x.beginPath(); x.arc(64, 96, 7, 0, 7); x.fill(); }
      else if (kind === "ban") { x.beginPath(); x.arc(64, 64, 56, 0, 7); x.fillStyle = "#fff"; x.fill(); x.strokeStyle = x.fillStyle = "#111"; man(x, 1.45, 64, 64); x.beginPath(); x.arc(64, 64, 54, 0, 7); x.strokeStyle = "#D0202E"; x.lineWidth = 14; x.stroke(); x.beginPath(); x.moveTo(27, 27); x.lineTo(101, 101); x.lineWidth = 11; x.stroke(); }
      else if (kind === "stop") { x.beginPath(); for (var i = 0; i < 8; i++) { var a = Math.PI / 8 + i * Math.PI / 4; x.lineTo(64 + 60 * Math.cos(a), 64 + 60 * Math.sin(a)); } x.closePath(); x.fillStyle = "#D0202E"; x.fill(); x.fillStyle = "#fff"; x.font = "700 64px 'Noto Sans TC',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("停", 64, 68); }
      else if (kind === "ped") { x.beginPath(); x.arc(64, 64, 60, 0, 7); x.fillStyle = "#1D5FB8"; x.fill(); x.fillStyle = x.strokeStyle = "#fff"; man(x, 1.6, 64, 64); }
      else { x.fillStyle = "#1D5FB8"; x.fillRect(4, 4, 120, 120); x.beginPath(); x.moveTo(64, 14); x.lineTo(114, 108); x.lineTo(14, 108); x.closePath(); x.fillStyle = "#fff"; x.fill(); x.fillStyle = x.strokeStyle = "#111"; man(x, 1.05, 64, 74); }
    });
    var g = new T.Group(), b = new Batch().cyl(.04, .04, 2.3, 0, 1.15, 0, "#8b9499", 8).mesh(); g.add(b);
    var p = new T.Mesh(new T.PlaneGeometry(.95, .95), new T.MeshBasicMaterial({ map: tex, transparent: true, side: T.DoubleSide, alphaTest: .3 })); p.position.set(0, 2.35, .06); g.add(p); return g;
  };

  /* ================= 建好的街道（只建一次） ================= */
  function groundY(x, z) { return (Math.abs(z) < 4 || Math.abs(x) < 3.5) ? 0 : .15; }
  W.groundY = groundY;
  var WALLS = ["#e9d9bd", "#d9c3a5", "#cfd8d6", "#e3c8b4", "#c9d3c0", "#e8dccb", "#d5cadb"], SHUT = ["#8a5a3c", "#5d7f8a", "#7a8f5a", "#a36b52", "#6b6f86"];
  var SHOPS = [["向陽早餐店", "#C8452E"], ["小樹書局", "#2E6E4E"], ["阿福水果行", "#B8741A"], ["平安藥局", "#1F7A6B"], ["好用五金行", "#355C8C"]];
  function buildTown() {
    var b = new Batch(), g = new T.Group(), i, s;
    /* 地面、路面、人行道 */
    b.box(200, .1, 200, 0, -.13, 0, "#8fbf74"); b.box(140, .1, 8, 0, -.05, 0, "#5c6268"); b.box(7, .1, 130, 0, -.049, 0, "#5c6268");
    [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(function (q) {
      var sx = q[0], sz = q[1];
      b.box(66.5, .2, 3.4, sx * (3.5 + 33.25), .05, sz * 5.7, "#cfc9bd"); b.box(3.4, .2, 55, sx * 5.2, .05, sz * (4 + 27.5), "#cfc9bd");
      b.box(66.5, .22, .16, sx * 36.75, .05, sz * 4.06, "#a7a295"); b.box(.16, .22, 56, sx * 3.56, .05, sz * 32, "#a7a295");
      b.box(63, .19, 52, sx * 38.4, .05, sz * 33.4, sz < 0 ? "#d8d2c6" : sx > 0 ? "#d9cdb2" : "#86bb68");
    });
    /* 雙黃線、車道、停止線、斑馬線 */
    [-1, 1].forEach(function (d) {
      b.box(56, .02, .12, d * 38, .012, -.14, "#f2c230"); b.box(56, .02, .12, d * 38, .012, .14, "#f2c230");
      b.box(.12, .02, 50, -.14, .012, d * 35, "#f2c230"); b.box(.12, .02, 50, .14, .012, d * 35, "#f2c230");
      b.box(.4, .02, 3.6, d * 10, .012, -d * 2.05, "#f4f4ee"); b.box(3.1, .02, .4, d * 1.75, .012, d * 10, "#f4f4ee");
      for (i = 0; i < 8; i++) { b.box(3, .02, .5, d * 7, .014, -3.5 + i, "#f7f7f2"); } for (i = 0; i < 7; i++) b.box(.5, .02, 3, -3 + i, .014, d * 7, "#f7f7f2");
    });
    /* 街屋（騎樓）：一樓往內縮，二樓以上蓋到人行道邊 */
    function house(x0, w, h, n, wall, shut, sgn) {
      var x = x0 + w / 2;
      b.box(w - .1, h - 3.3, 10, x, 3.3 + (h - 3.3) / 2, -12.6, wall); b.box(w - .1, 3.3, 7, x, 1.65, -14.1, "#efe7d8"); b.box(w - .1, .5, .3, x, 3.35, -7.55, shut);
      b.box(.5, 3.2, .5, x0 + .3, 1.6, -7.9, wall); b.box(w, .06, 3.1, x, .17, -9.1, "#c4a98c");
      b.box(w * .5, 2.3, .1, x - w * .14, 1.4, -10.55, "#7fa3b0"); b.box(w * .22, 2.4, .1, x + w * .3, 1.35, -10.55, shut);
      for (var f = 0; f < Math.floor((h - 3.6) / 3); f++) for (var k = 0; k < 3; k++) { b.box(w * .22, 1.4, .1, x0 + w * (.2 + k * .3), 5.2 + f * 3, -7.57, "#8fb4c4"); b.box(w * .25, .12, .35, x0 + w * (.2 + k * .3), 4.4 + f * 3, -7.45, "#ffffff"); }
      b.box(w * .92, .16, .16, x, h + .5, -7.8, shut); b.cyl(.7, .7, 1.3, x + w * .2, h + .7, -12, "#b9c4cb", 12);
      var bd = W.board(n[0], w * .7, .95, { bg: n[1] }); bd.position.set(x, 3.95, -7.38); g.add(bd);
    }
    for (i = 0; i < 5; i++) house(-11.2 - 8.8 * (i + 1), 8.6, [9.6, 12.4, 9.4, 13, 10][i], SHOPS[i], WALLS[i], SHUT[i]);
    [["晨光文具", "#6B4E8A"], ["美味麵店", "#A33B2E"], ["綠點乾洗", "#2F7F86"], ["圓圓眼鏡", "#4B5C2E"]].forEach(function (n, i) { house(11.2 + 8.8 * i, 8.6, [12.6, 9.6, 12, 9.4][i], n, WALLS[(i + 3) % 7], SHUT[(i + 2) % 5]); });
    /* 遠處的房子 */
    for (i = 0; i < 8; i++) { s = i % 2 ? 1 : -1; b.box(8, 7 + i % 3 * 2.5, 8, s * 12.5, 4 + i % 3 * 1.2, -24 - (i >> 1) * 9.5, WALLS[i % 7]); b.box(8.6, .5, 8.6, s * 12.5, 7.8 + i % 3 * 2.4, -24 - (i >> 1) * 9.5, SHUT[i % 5]); }
    /* 學校（東南角） */
    for (i = 0; i < 15; i++) if (i < 3 || i > 5) { b.box(2.7, .5, .3, 9.5 + i * 3, .4, 8.4, "#c98f6b"); b.box(.35, 1.5, .4, 8 + i * 3, .9, 8.4, "#e8dcc8"); for (s = 0; s < 5; s++) b.cyl(.03, .03, .9, 8.6 + i * 3 + s * .5, 1.05, 8.4, "#ffffff", 6); }
    b.box(1, 2.6, 1, 17.2, 1.4, 8.4, "#b5573c"); b.box(1, 2.6, 1, 24.8, 1.4, 8.4, "#b5573c");
    b.box(34, 9, 8, 27, 4.6, 32, "#f1e4cc"); b.box(35, .6, 9, 27, 9.3, 32, "#b5573c"); b.box(6, 10.6, 9, 21, 5.4, 31.6, "#e9c9a4"); b.box(6.6, .6, 9.6, 21, 10.9, 31.6, "#b5573c");
    for (i = 0; i < 3; i++) for (s = 0; s < 9; s++) if (s !== 2 && s !== 3) b.box(2.4, 1.5, .1, 12.5 + s * 3.6, 2 + i * 2.7, 27.96, "#8fb4c4");
    b.box(3, 2.6, .1, 21, 1.5, 27.05, "#7a5a3c"); b.cyl(.9, .9, .12, 21, 8.8, 27.02, "#ffffff", 24, Math.PI / 2); b.box(.08, .6, .05, 21, 9.05, 26.93, "#333"); b.box(.45, .08, .05, 21.2, 8.8, 26.93, "#333");
    b.box(4.4, .04, 18, 21, .16, 17.5, "#cbb894"); b.cyl(.06, .08, 9, 29, 4.6, 14, "#dcdcdc", 8);
    s = W.board("平安國小", 3.6, .9, { bg: "#7a2f1f", fg: "#ffe9b8" }); s.position.set(21, 3.35, 8.3); s.rotation.y = Math.PI; g.add(s); b.box(8.6, 1, .5, 21, 3.35, 8.6, "#b5573c");
    /* 公園（西南角） */
    for (i = 0; i < 16; i++) if (i !== 4 && i !== 5) b.box(2.9, .8, .7, -9.5 - i * 3, .5, 8.3, "#5e9a4c");
    b.box(4.6, .04, 26, -23, .165, 21, "#d9c9a4"); b.cyl(4.5, 4.5, .06, -32, .17, 20, "#e8d6a8", 24);
    b.box(.9, .12, 3.4, -33, 1.2, 20.6, "#e25c4a", 0, .6); b.box(.12, 2, .12, -33.4, 1.1, 19, "#3f79b5"); b.box(.12, 2, .12, -32.6, 1.1, 19, "#3f79b5"); b.box(1, .1, 1, -33, 2.1, 18.9, "#f2c230");
    /* 樹、路燈 */
    function tree(x, z, k) { b.cyl(.16, .22, 1.9 * k, x, .95 * k + .1, z, "#8a623f", 8); b.sph(1.25 * k, x, 2.7 * k, z, "#4f9a4b"); b.sph(.95 * k, x + .65 * k, 2.3 * k, z + .3 * k, "#5fae54"); b.sph(.9 * k, x - .6 * k, 3.1 * k, z - .2 * k, "#66b65a"); }
    [[-14, 12], [-19, 26], [-35.5, 12.6], [-40, 12], [-40, 26], [-11, 22], [-47, 16], [10, 14], [36, 13], [44, 12], [12, 22], [48, 24], [-54, 10], [-10, -22], [8.8, -10.6], [-8.6, -17]].forEach(function (t, i) { tree(t[0], t[1], .9 + i % 3 * .18); });
    [[-15, 7.2], [-35, 7.2], [30, 7.2], [47, 7.2], [-55, -7], [52, -7]].forEach(function (p) { var q = p[1] > 0 ? -1 : 1; b.cyl(.07, .1, 5.6, p[0], 2.9, p[1], "#6b757b", 8); b.box(.1, .1, 2, p[0], 5.7, p[1] + q * .9, "#6b757b"); b.box(.3, .12, .8, p[0], 5.65, p[1] + q * 1.8, "#fff3c4"); });
    g.add(b.mesh({ cast: true })); return g;
  }

  /* ================= 號誌 ================= */
  var sig = W.sig = { main: "g", side: "r", pm: "r", ps: "g", n: null, plan: null, t: 0, off: false }, lamps = [], heads = [];
  function buildSignals(g) {
    var b = new Batch();
    function lamp(x, y, z, group, k, col) { var m = new T.Mesh(new T.SphereGeometry(.15, 12, 8), new T.MeshBasicMaterial({ color: "#222" })); m.position.set(x, y, z); g.add(m); lamps.push({ m: m, g: group, k: k, col: col }); }
    /* 車輛號誌：架在對面的路口 */
    [["main", 1, 4.6, 4.7, -Math.PI / 2, 2.4], ["main", -1, -4.6, -4.7, Math.PI / 2, -2.4], ["side", -1, 4.6, -4.7, 0, 0], ["side", 1, -4.6, 4.7, 0, 0]].forEach(function (q, i) {
      var main = q[0] === "main", px = q[2], pz = q[3]; b.cyl(.08, .11, 5.6, px, 2.9, pz, "#59646a", 8);
      if (main) { var sg = q[1], hz = sg * 2.6; b.box(.1, .1, 2.8, px, 5.5, pz - sg * 1.3, "#59646a"); b.box(.3, .5, 1.7, px, 5.5, hz, "#20262a"); ["r", "y", "g"].forEach(function (k, j) { lamp(px - sg * .16, 5.5, hz + (j - 1) * -sg * .5, "main", k, { r: "#ff4338", y: "#ffc62e", g: "#36e36f" }[k]); }); }
      else { var s2 = q[1], hx = px - Math.sign(px) * 2.4; b.box(2.8, .1, .1, px - Math.sign(px) * 1.3, 5.5, pz, "#59646a"); b.box(1.7, .5, .3, hx, 5.5, pz, "#20262a"); ["r", "y", "g"].forEach(function (k, j) { lamp(hx + (j - 1) * .5, 5.5, pz - s2 * -.16, "side", k, { r: "#ff4338", y: "#ffc62e", g: "#36e36f" }[k]); }); }
    });
    /* 行人號誌：小紅人在上、小綠人在下，同時只亮一個 */
    [["pm", -9, 4.6, Math.PI], ["pm", -9, -4.6, 0], ["pm", 9, 4.6, Math.PI], ["pm", 9, -4.6, 0], ["ps", 4.3, -9, -Math.PI / 2], ["ps", -4.3, -9, Math.PI / 2], ["ps", 4.3, 9, -Math.PI / 2], ["ps", -4.3, 9, Math.PI / 2]].forEach(function (q) {
      var c = document.createElement("canvas"); c.width = 64; c.height = 128; var tx = new T.CanvasTexture(c), p = new T.Mesh(new T.PlaneGeometry(.62, 1.24), new T.MeshBasicMaterial({ map: tx })), h = new T.Group();
      b.cyl(.06, .07, 2.9, q[1], 1.55, q[2], "#59646a", 8); p.position.z = .13; h.add(p); h.add(new Batch().box(.72, 1.34, .22, 0, 0, 0, "#20262a").mesh()); h.position.set(q[1], 2.6, q[2]); h.scale.setScalar(.72); h.rotation.y = q[3]; g.add(h); heads.push({ x: c.getContext("2d"), t: tx, g: q[0], last: "" });
    });
    g.add(b.mesh());
  }
  function drawSignals() {
    var on = Math.floor(W.time * 2.5) % 2 === 0;
    lamps.forEach(function (l) { l.m.material.color.set(sig.off ? (l.k === "y" && on ? l.col : "#24282b") : sig[l.g] === l.k ? l.col : "#24282b"); });
    heads.forEach(function (h) {
      var s = sig.off ? "x" : sig[h.g], n = s === "g" || s === "f" ? Math.ceil(sig["n" + h.g] || 0) : "", key = s + n + (s === "f" ? on : ""); if (key === h.last) return; h.last = key;
      var x = h.x; x.fillStyle = "#0d1113"; x.fillRect(0, 0, 64, 128);
      if (s === "r") { x.fillStyle = "#ff4d43"; x.beginPath(); x.arc(32, 14, 7, 0, 7); x.fill(); x.fillRect(24, 23, 16, 19); x.fillRect(17, 24, 5, 17); x.fillRect(42, 24, 5, 17); x.fillRect(25, 42, 6, 17); x.fillRect(33, 42, 6, 17); }
      if (s === "g" || (s === "f" && on)) { x.fillStyle = x.strokeStyle = "#3be27a"; man(x, .9, 32, 96); }
      if (n !== "" && n > 0) { x.fillStyle = "#7cf29a"; x.font = "700 34px sans-serif"; x.textAlign = "center"; x.fillText(n, 32, 48); }
      h.t.needsUpdate = true;
    });
  }
  /* 自動循環：每段 {main, side, pm, ps, d 秒}；pm 的綠燈和閃爍會顯示剩幾秒 */
  W.signalPlan = function (o) {
    o = o || {}; var a = o.main || 8, b = o.ped || 14, f = 6;
    var P = [{ main: "g", side: "r", pm: "r", ps: "g", d: a }, { main: "y", side: "r", pm: "r", ps: "r", d: 2.4 }, { main: "r", side: "r", pm: "r", ps: "r", d: 1.2 }, { main: "r", side: "g", pm: "g", ps: "r", d: b }, { main: "r", side: "g", pm: "f", ps: "r", d: f }, { main: "r", side: "y", pm: "r", ps: "r", d: 2.4 }, { main: "r", side: "r", pm: "r", ps: "r", d: 1.2 }];
    sig.off = false; sig.plan = P; sig.i = { main: 0, ped: 3, flash: 4 }[o.from || "main"]; sig.t = o.skip || 0; sig.f = f; sig.b = b; applyPlan();
  };
  function applyPlan() { var p = sig.plan[sig.i]; sig.main = p.main; sig.side = p.side; sig.pm = p.pm; sig.ps = p.ps; sig.npm = p.pm === "g" ? p.d - sig.t + sig.f : p.pm === "f" ? p.d - sig.t : 0; sig.nps = p.ps === "g" ? p.d - sig.t : 0; }
  W.signalSet = function (o) { sig.plan = null; sig.off = !!o.off; ["main", "side", "pm", "ps"].forEach(function (k) { if (o[k]) sig[k] = o[k]; }); sig.npm = o.npm || 0; sig.nps = o.nps || 0; };

  /* ================= 人物 ================= */
  var people = [];
  W.KIDS = [
    { eyes: "圓圓眼", brows: "細眉", nose: "小圓鼻", mouth: "淺笑", hair: "刺刺短髮", color: "#262326", body: "學生制服", legs: "制服短褲", back: "書包", hat: "小黃帽" },
    { eyes: "閃亮大眼", brows: "細眉", nose: "小圓鼻", mouth: "淺笑", hair: "中分長髮", hairacc: "雙辮子", color: "#5a3418", body: "學生制服", legs: "制服短褲", back: "書包", hat: "小黃帽" },
    { eyes: "圓圓眼", brows: "細眉", nose: "小圓鼻", mouth: "淺笑", hair: "側分長髮", color: "#262326", glasses: "圓框眼鏡", body: "學生制服", legs: "制服短褲", back: "書包", hat: "小黃帽", skin: "#d79a6c" },
    { eyes: "瞇瞇眼", brows: "挑眉", nose: "小圓鼻", mouth: "淺笑", hair: "中分長髮", hairacc: "馬尾", color: "#4a3020", body: "學生制服", legs: "制服短褲", back: "書包", hat: "小黃帽", skin: "#fbd7bd" }];
  W.CFG = {
    guard: { eyes: "圓圓眼", brows: "粗眉", nose: "大蒜鼻", mouth: "淺笑", hair: "側分長髮", color: "#c9c6c2", hat: "小黃帽", body: "弓箭手皮衣", legs: "西裝長褲" },
    mom: { eyes: "睫毛眼", brows: "細眉", nose: "尖鼻子", mouth: "淺笑", hair: "中分長髮", hairacc: "包包頭", color: "#5a3418", body: "吟遊詩人短衣", legs: "西裝長褲" },
    dad: { eyes: "圓圓眼", brows: "粗眉", nose: "大蒜鼻", mouth: "抿嘴", hair: "刺刺短髮", color: "#262326", body: "老師外套", legs: "西裝長褲" },
    gma: { eyes: "瞇瞇眼", brows: "細眉", nose: "小圓鼻", mouth: "淺笑", hair: "中分長髮", hairacc: "包包頭", color: "#c9c6c2", glasses: "圓框眼鏡", body: "盜賊短衣", legs: "西裝長褲" },
    hurt: { eyes: "圓圓眼", brows: "粗眉", nose: "大蒜鼻", mouth: "抿嘴", hair: "側分長髮", color: "#262326", body: "弓箭手皮衣", legs: "西裝長褲" }
  };
  /* o = {cfg, h 身高, x, z, face:[x,z]} */
  W.person = function (o) {
    var ch = AVATAR.make(o.cfg, { shadow: true, prune: true }), P = { ch: ch, root: ch.root, h: o.h || 1.32, path: null, extra: {} }; ch.root.scale.setScalar(P.h / kidH0);
    P.at = function (x, z, face, y) { P.root.position.set(x, y == null ? groundY(x, z) : y, z); P.fixY = y != null; if (face) P.face(face, 1); return P; };
    P.face = function (f, now) { P.aim = Math.atan2(f[0], f[1]); if (now) P.root.rotation.y = P.aim; return P; };
    P.look = function (t) { var p = t.position || (t.root && t.root.position) || V(t[0], 0, t[1]); return P.face([p.x - P.root.position.x, p.z - P.root.position.z]); };
    P.act = function (n) { P.idle = n; ch.loop(n); return P; };
    P.once = function (n) { ch.once(n); return P; };
    P.stop = function () { if (P.path) { P.path = null; ch.loop(P.idle || "Idle"); } return P; };
    P.walk = function (pts, sp, run) { sp = sp || 1.7; P.fixY = false; return new Promise(function (res) { P.path = { pts: pts.slice(), sp: sp, res: res }; ch.loop(run ? "Running_A" : "Walking_A"); ch.acts[run ? "Running_A" : "Walking_A"].timeScale = run ? 1 : Math.max(.8, sp / 1.7); }); };
    P.eye = function () { return V(P.root.position.x, P.root.position.y + P.h * .8, P.root.position.z); };
    P.bone = function (n) { return P.root.getObjectByName(n.replace(".", "")) || P.root.getObjectByName(n); };
    P.wear = function (k, obj, bone) { if (P.extra[k] && P.extra[k].parent) P.extra[k].parent.remove(P.extra[k]); P.extra[k] = obj; if (obj) (bone ? P.bone(bone) : P.root).add(obj); return P; };
    people.push(P); W.dyn.add(ch.root); P.at(o.x || 0, o.z || 0, o.face || [0, 1]); return P;
  };
  function tickPeople(dt) {
    people.forEach(function (P) {
      var r = P.root;
      if (P.path) {
        var t = P.path.pts[0], dx = t[0] - r.position.x, dz = t[1] - r.position.z, d = Math.hypot(dx, dz), st = P.path.sp * dt;
        if (d > .02) P.aim = Math.atan2(dx, dz);
        if (d <= st) { r.position.x = t[0]; r.position.z = t[1]; P.path.pts.shift(); if (!P.path.pts.length) { var f = P.path.res; P.path = null; P.ch.loop(P.idle || "Idle"); f(); } }
        else { r.position.x += dx / d * st; r.position.z += dz / d * st; }
        if (!P.fixY) r.position.y += (groundY(r.position.x, r.position.z) - r.position.y) * Math.min(1, dt * 14);
      }
      if (P.aim != null) { var a = P.aim - r.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); r.rotation.y += a * Math.min(1, dt * 9); }
      P.ch.update(dt); if (P.pose) P.pose(dt);
    });
  }
  /* 雨衣、雨傘、安全帽、停止牌（座標是角色原始大小，身高約 2.2） */
  W.poncho = function (P, col, strip) {
    var g = new T.Group(), m = new T.MeshLambertMaterial({ color: col, side: T.DoubleSide }), c = new T.Mesh(new T.CylinderGeometry(.3, .72, .88, 20, 1, true), m); c.position.y = .83; c.castShadow = true; g.add(c);
    var h = new T.Mesh(new T.SphereGeometry(.68, 20, 14, 0, Math.PI * 2, 0, 1.75), m); h.scale.set(1, 1, 1.02); h.position.set(0, 1.66, -.12); h.rotation.x = -.5; g.add(h);
    if (strip) [[.6, .52], [.49, .78]].forEach(function (q) { var s = new T.Mesh(new T.CylinderGeometry(q[0] + .02, q[0] + .07, .09, 20, 1, true), new T.MeshBasicMaterial({ color: "#fbffe0", side: T.DoubleSide })); s.position.y = q[1] + .02; g.add(s); });
    P.wear("coat", g);
  };
  W.umbrella = function (P, col, low) {
    var g = new T.Group(), c = new T.Mesh(new T.ConeGeometry(1.15, .55, 8, 1, true), new T.MeshLambertMaterial({ color: col, side: T.DoubleSide })); c.position.y = .62; c.castShadow = true; g.add(c); g.add(new Batch().cyl(.03, .03, 1.5, 0, 0, 0, "#777", 8).mesh());
    g.position.set(.25, low ? 1.45 : 2.2, .45); if (low) g.rotation.x = .75; P.wear("umb", g);
  };
  /* mode：ok 戴好、back 往後仰、loose 沒扣帶子 */
  W.helmet = function (P, mode, col) {
    var g = new T.Group(), m = new T.MeshLambertMaterial({ color: col || "#d8432f" }), s = new T.Mesh(new T.SphereGeometry(.62, 24, 14, 0, Math.PI * 2, 0, 1.62), m); s.scale.set(.98, .82, 1.1); s.castShadow = true; g.add(s);
    var v = new Batch(); [-.24, 0, .24].forEach(function (x) { v.box(.09, .05, .62, x, .47 - Math.abs(x) * .3, .02, "#3a1712"); }); v.box(1, .09, .1, 0, .0, .66, "#8f2a1c"); g.add(v.mesh());
    var sk = "#20262a", b = new Batch();
    if (mode === "loose") { b.rod([.56, -.05, .08], [.62, -.72, .22], .03, sk); b.rod([-.56, -.05, .08], [-.62, -.72, .22], .03, sk); b.box(.12, .1, .08, .62, -.76, .22, "#f2c230"); b.box(.12, .1, .08, -.62, -.76, .22, "#f2c230"); }
    else { b.rod([.57, -.05, .06], [.36, -.62, .28], .03, sk); b.rod([-.57, -.05, .06], [-.36, -.62, .28], .03, sk); b.rod([.36, -.62, .28], [-.36, -.62, .28], .035, sk); b.box(.16, .1, .08, 0, -.62, .31, "#f2c230"); }
    g.add(b.mesh()); g.position.set(0, .68, mode === "back" ? -.2 : .02); if (mode === "back") g.rotation.x = -.62; P.wear("helm", g, "head");
  };
  /* 安全帶（坐著的時候用）：肩帶從右肩到左腰、腰帶在大腿上 */
  W.belt = function (P) {
    var m = new T.MeshLambertMaterial({ color: "#2b3138", side: T.DoubleSide }), g = new T.Group();
    function strap(pts, w) { var c = new T.CatmullRomCurve3(pts.map(function (p) { return V(p[0], p[1], p[2]); })), n = 24, pos = [], idx = []; for (var i = 0; i <= n; i++) { var p = c.getPoint(i / n), t = c.getTangent(i / n), o = V(p.x, 0, p.z).normalize(), s = t.clone().cross(o).normalize().multiplyScalar(w / 2); pos.push(p.x + s.x, p.y + s.y, p.z + s.z, p.x - s.x, p.y - s.y, p.z - s.z); if (i < n) idx.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } var q = new T.BufferGeometry(); q.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); q.setIndex(idx); q.computeVertexNormals(); g.add(new T.Mesh(q, m)); }
    strap([[-.26, 1.2, -.12], [-.25, 1.17, .2], [-.12, 1.0, .43], [.1, .78, .5], [.36, .58, .32], [.46, .5, .0]], .12); strap([[-.48, .46, -.05], [-.42, .56, .34], [0, .6, .5], [.42, .56, .34], [.48, .46, -.05]], .12); P.wear("belt", g);
  };
  W.paddle = function (P) {
    var g = new T.Group(); g.add(new Batch().cyl(.03, .03, .9, 0, .3, 0, "#c9a77a", 8).mesh()); var t = canvasTex(128, 128, function (x) { x.beginPath(); x.arc(64, 64, 62, 0, 7); x.fillStyle = "#fff"; x.fill(); x.beginPath(); x.arc(64, 64, 54, 0, 7); x.fillStyle = "#D0202E"; x.fill(); x.fillStyle = "#fff"; x.font = "700 70px 'Noto Sans TC',sans-serif"; x.textAlign = "center"; x.textBaseline = "middle"; x.fillText("停", 64, 70); });
    var d = new T.Mesh(new T.CircleGeometry(.4, 28), new T.MeshBasicMaterial({ map: t })); d.position.y = 1.05; g.add(d); var d2 = d.clone(); d2.rotation.y = Math.PI; d2.position.z = -.02; g.add(d2); g.position.set(-.62, .95, .32); P.wear("pad", g);
    var vest = new T.Mesh(new T.CylinderGeometry(.37, .47, .46, 18, 1, true), new T.MeshLambertMaterial({ color: "#f08a24", side: T.DoubleSide })); vest.position.y = .98; vest.scale.z = .95; var st = new T.Mesh(new T.CylinderGeometry(.44, .455, .07, 18, 1, true), new T.MeshBasicMaterial({ color: "#f7ffd0", side: T.DoubleSide })); st.position.y = -.06; vest.add(st); P.wear("vest", vest);
  };

  /* ================= 車輛 ================= */
  var cars = [];
  function driverBust(db, x, y, z, col) { db.sph(.17, x, y + .33, z, "#eab08a"); db.sph(.18, x, y + .38, z - .03, "#2c2426", 1, .85, 1); db.cyl(.15, .23, .42, x, y, z, col || "#4d6f94", 10); }
  function wheels(b, r, w, xs, zs) { xs.forEach(function (x) { zs.forEach(function (z) { b.cyl(r, r, w, x, r, z, "#23272a", 18, 0, 0, Math.PI / 2); b.cyl(r * .52, r * .52, w + .02, x, r, z, "#b9c0c4", 12, 0, 0, Math.PI / 2); }); }); }
  /* kind: car、taxi、truck、garbage、bus、scooter；o.open 拿掉車頂看車內 */
  W.vehicle = function (kind, o) {
    o = o || {}; var b = new Batch(), g = new T.Group(), G = [], C = { kind: kind, g: g, L: 2.6, len: 4.2, w: 1.8, v: 0, eyeL: [.38, 1.18, .05] }, col = o.col || pick(["#3E7CB1", "#C2554A", "#e4e6e2", "#5c7a4a", "#8a8f95", "#d8b04a"]);
    var hl = [], tl = [], bl = [], db = new Batch(); /* db：司機，坐進駕駛座看的時候要藏起來 */
    function glass(w, h, d, x, y, z, rx) { G.push([w, h, d, x, y, z, rx || 0]); }
    if (kind === "car" || kind === "taxi") {
      if (kind === "taxi") col = "#f2b91f";
      b.prof([[-2.1, .32], [2.05, .32], [2.1, .62], [1.95, .78], [.95, .9], [-1.95, .92], [-2.1, .7]], 1.8, 0, 0, 0, col, .08);
      if (!o.open) { b.prof([[-1.35, 1.38], [.05, 1.38], [-.05, 1.47], [-1.25, 1.47]], 1.42, 0, 0, 0, col, .04); [-1, 1].forEach(function (s) { b.rod([s * .72, .9, .85], [s * .66, 1.4, .05], .04, col); b.rod([s * .72, .9, -1.85], [s * .66, 1.4, -1.3], .05, col); b.rod([s * .73, .9, -.5], [s * .68, 1.4, -.55], .04, col); }); glass(1.4, .5, .02, 0, 1.15, .47, -1.02); glass(1.34, .5, .02, 0, 1.15, -1.55, 1.0); glass(.02, .44, 1.9, .72, 1.13, -.55); glass(.02, .44, 1.9, -.72, 1.13, -.55); if (kind === "taxi") b.box(.5, .16, .2, 0, 1.55, -.5, "#fff3c4"); }
      else { b.box(1.5, .12, 3, 0, .5, -.55, "#4a4541"); [[.4, -.05], [-.4, -.05]].forEach(function (s) { b.box(.62, .2, .6, s[0], .68, s[1], "#6d5b4d"); b.box(.62, .72, .16, s[0], 1.05, s[1] - .34, "#6d5b4d", 0, -.12); }); b.box(1.44, .2, .6, 0, .68, -1.15, "#6d5b4d"); b.box(1.44, .72, .16, 0, 1.05, -1.5, "#6d5b4d", 0, -.12); b.box(1.5, .3, .3, 0, .9, .72, "#3a3735"); }
      b.tor(.17, .025, .4, 1.0, .42, "#222", 0); if (!o.empty) driverBust(db, .4, o.open ? .95 : .82, o.open ? -.1 : -.12); wheels(b, .32, .22, [.8, -.8], [1.3, -1.3]);
      hl = [[.6, .68, 2.08], [-.6, .68, 2.08]]; tl = [[.65, .74, -2.1], [-.65, .74, -2.1]]; bl = [.86, .72, 1.95, -2.05];
      if (o.door) { var dp = new T.Group(), dm = new Batch().box(.07, .58, 1, 0, 0, -.5, col).box(.05, .1, .16, -.05, .1, -.85, "#ddd").mesh(); dp.add(dm); if (!o.open) { dm = new T.Mesh(new T.BoxGeometry(.03, .42, .95), GLASS); dm.position.set(.05, .5, -.5); dp.add(dm); } dp.position.set(o.door === "L" ? .92 : -.92, .64, o.doorZ == null ? -.52 : o.doorZ); g.add(dp); C.door = dp; C.openDoor = function (k) { C.doorTo = (o.door === "L" ? -1 : 1) * k * 1.15; }; }
    } else if (kind === "truck" || kind === "garbage") {
      col = kind === "garbage" ? "#f0c020" : (o.col || "#2f6fa8"); C.L = 5; C.len = 8.4; C.w = 2.4; C.eyeL = [.68, 2.62, 3.3]; C.two = 1;
      b.box(2.36, .5, 8, 0, .75, -.1, "#3a4146");
      /* 車頭：下半是實心、上半是玻璃，坐進駕駛座就看得到真正的死角 */
      b.box(2.4, 1.05, .12, 0, 1.52, 4.14, col); b.box(.1, 1.05, 1.9, 1.15, 1.52, 3.2, col); b.box(.1, 1.05, 1.9, -1.15, 1.52, 3.2, col); b.box(2.4, .12, 2, 0, 3.15, 3.2, col); b.box(2.4, 2.2, .1, 0, 2.1, 2.24, col); b.box(2.2, .1, .45, 0, 2.02, 3.9, "#2a2d30");
      [[1.13, 4.1], [-1.13, 4.1]].forEach(function (p) { b.box(.1, 1.1, .1, p[0], 2.6, p[1], col); b.box(.12, .55, .3, p[0] * 1.2, 2.5, 4.15, "#22272a"); });
      glass(2.2, 1.05, .02, 0, 2.6, 4.14); glass(.02, 1.05, 1.8, 1.15, 2.6, 3.2); glass(.02, 1.05, 1.8, -1.15, 2.6, 3.2);
      if (kind === "truck") { b.box(2.4, 1.5, 5.8, 0, 1.85, -1.15, "#98a4ab"); for (var i = 0; i < 6; i++) b.box(2.46, 1.5, .1, 0, 1.86, 1.4 - i, "#7c888f"); b.box(2.2, .3, 5.5, 0, 2.6, -1.15, "#b59a74"); }
      else { b.box(2.4, 2.1, 5, 0, 2.05, -.4, "#f0c020"); b.prof([[-1.6, 0], [0, 0], [0, 2.3], [-.5, 2.3], [-1.6, 1.2]], 2.36, 0, .95, -2.9, "#d9a90f", .06); b.box(2, .9, .1, 0, 1.7, -4.42, "#4b4436"); }
      b.tor(.24, .03, .68, 2.12, 3.78, "#111", 0); driverBust(db, .68, 2.15, 3.2, "#6b7d3c"); wheels(b, .5, .32, [1.0, -1.0], [2.7, -2.3]); if (kind === "truck") wheels(b, .5, .32, [1.0, -1.0], [-3.4]);
      hl = [[.85, 1.15, 4.2], [-.85, 1.15, 4.2]]; tl = [[.95, .95, kind === "truck" ? -4.12 : -4.5], [-.95, .95, kind === "truck" ? -4.12 : -4.5]]; bl = [1.18, 1.35, 4.1, -4.1];
    } else if (kind === "bus") {
      col = o.col || "#2f9e7a"; C.L = 5.6; C.len = 10.6; C.w = 2.5; C.eyeL = [.7, 2.1, 4.6]; C.two = 1;
      b.box(2.5, .8, 10.6, 0, .85, 0, col); b.box(2.5, .28, 10.6, 0, 1.36, 0, "#f3f1e8");
      if (!o.open) { b.box(2.5, .45, 10.6, 0, 2.95, 0, col); for (var k = 0; k < 8; k++) [-1, 1].forEach(function (s) { b.box(.08, 1.3, .12, s * 1.2, 2.1, -5.2 + k * 1.48, "#f3f1e8"); }); glass(.02, 1.25, 10.4, 1.2, 2.12, 0); glass(.02, 1.25, 10.4, -1.2, 2.12, 0); glass(2.35, 1.3, .02, 0, 2.1, 5.26); glass(2.35, 1.2, .02, 0, 2.12, -5.26); }
      else { b.box(2.3, .1, 10.4, 0, 1.3, 0, "#8d9499"); for (var q = 0; q < 3; q++) { b.box(.95, .15, .5, .65, 1.75, -4 + q * 1.5, "#4672a3"); b.box(.95, .7, .12, .65, 2.1, -4.3 + q * 1.5, "#4672a3"); if (q !== 2) { b.box(.6, .15, .5, -.82, 1.75, -4 + q * 1.5, "#4672a3"); b.box(.6, .7, .12, -.82, 2.1, -4.3 + q * 1.5, "#4672a3"); } } [[-.35, -1.2], [-.35, .5], [-.35, 2.4]].forEach(function (p) { b.cyl(.035, .035, 1.9, p[0], 2.25, p[1], "#f2c230", 8); }); b.rod([-.35, 3.2, -1.2], [-.35, 3.2, 2.4], .03, "#f2c230"); }
      if (!o.open) b.box(.06, 2.1, 1.2, -1.24, 1.75, 4.2, "#35505a"); b.box(.06, 2.1, 1.2, -1.24, 1.55, -.7, o.open ? col : "#35505a"); driverBust(db, .7, 1.75, 4.4, "#365d8c"); wheels(b, .5, .3, [1.06, -1.06], [3, -2.7]);
      hl = [[.95, .8, 5.32], [-.95, .8, 5.32]]; tl = [[1.05, 1.1, -5.32], [-1.05, 1.1, -5.32]]; bl = [1.24, 1.1, 5.2, -5.2];
      if (!o.open) { var bd = W.board("公車　平安國小", 1.9, .36, { bg: "#14201c", fg: "#ffc83d" }); bd.position.set(0, 2.95, 5.32); g.add(bd); }
    } else { /* 機車＋戴安全帽的騎士 */
      C.L = 1.25; C.len = 1.9; C.w = .7; C.eyeL = [0, 1.45, 0]; C.two = 0;
      wheels(b, .25, .12, [0], [.66, -.6]); b.prof([[-.95, .62], [-.8, .4], [.15, .28], [.4, .3], [.62, .92], [.5, .95], [.28, .45], [-.05, .42], [-.15, .74], [-.9, .78]], .34, 0, 0, 0, col, .05); b.box(.62, .05, .06, 0, 1.02, .5, "#333");
if (!o.empty) { b.box(.34, .55, .26, 0, 1.06, -.22, "#5a6e8c", 0, .08); b.rod([.19, 1.22, -.2], [.28, 1.05, .42], .06, "#5a6e8c"); b.rod([-.19, 1.22, -.2], [-.28, 1.05, .42], .06, "#5a6e8c"); b.rod([.12, .8, -.2], [.14, .72, .22], .08, "#39424c"); b.rod([-.12, .8, -.2], [-.14, .72, .22], .08, "#39424c"); b.rod([.14, .72, .22], [.12, .36, .16], .065, "#39424c"); b.rod([-.14, .72, .22], [-.12, .36, .16], .065, "#39424c");
      b.sph(.16, 0, 1.5, -.17, "#eab08a"); b.sph(.2, 0, 1.55, -.2, o.helm || "#f3f3ef"); b.box(.26, .1, .1, 0, 1.52, -.02, "#22303a"); }
      hl = [[0, .9, .66]]; tl = [[0, .68, -.98]]; bl = [.22, .7, .5, -.9];
    }
    var body = b.mesh({ mat: C.two ? MAT2 : MAT }); g.add(body); C.body = body; if (db.p.length) { C.bust = db.mesh(); g.add(C.bust); }
    if (G.length) { var gb = new Batch(); G.forEach(function (q) { gb.box(q[0], q[1], q[2], q[3], q[4], q[5], "#ffffff", 0, q[6]); }); var gm = gb.mesh({ mat: GLASS, cast: false, recv: false }); g.add(gm); }
    function lights(list, c, r) { var lb = new Batch(); list.forEach(function (p) { lb.box(r, r * .7, .08, p[0], p[1], p[2], "#fff"); }); var m = lb.mesh({ mat: new T.MeshBasicMaterial({ color: c }), cast: false }); g.add(m); return m; }
    lights(hl, "#fff6cf", kind === "scooter" ? .16 : .3); C.tail = lights(tl, "#8e1f1c", kind === "scooter" ? .16 : .28);
    function blinker(s) { return lights([[s * bl[0], bl[1], bl[2]], [s * bl[0], bl[1], bl[3]]], "#ff9d1c", .24); }
    C.bR = blinker(-1); C.bL = blinker(1); C.bR.visible = C.bL.visible = false; C.blink = null;
    C.brake = function (on) { C.tail.material.color.set(on ? "#ff3b30" : "#8e1f1c"); };
    /* 擺好位置：x,z 是車身中心，f 是車頭方向 */
    C.at = function (x, z, f) { var d = V(f[0], 0, f[1]).normalize(); C.F = V(x, 0, z).addScaledVector(d, C.L / 2); C.B = V(x, 0, z).addScaledVector(d, -C.L / 2); place(C); return C; };
    /* 沿著路線開：前輪走在線上、後輪被拖著走，所以大車轉彎會有真正的內輪差 */
    C.go = function (pts, sp, op) { op = op || {}; var cv = new T.CatmullRomCurve3([C.F.clone()].concat(pts.map(function (p) { return V(p[0], 0, p[1]); })), false, "centripetal"); C.v = op.from == null ? C.v : op.from; return new Promise(function (res) { C.run = { cv: cv, len: cv.getLength(), s: 0, sp: sp, res: res, stop: op.stop, acc: op.acc || 4 }; }); };
    C.back = function (dist, sp) { return new Promise(function (res) { C.rev = { d: dist, sp: sp, res: res }; }); };
    C.wheel = function (side, rear) { var d = V().subVectors(C.F, C.B).normalize(), r = V(-d.z, 0, d.x); return (rear ? C.B : C.F).clone().addScaledVector(r, side * (C.w / 2 - .15)); };
    C.local = function (x, y, z) { g.updateMatrixWorld(); return V(x, y, z).applyMatrix4(g.matrixWorld); };
    C.eye = function () { return C.local(C.eyeL[0], C.eyeL[1], C.eyeL[2]); };
    C.root = g; cars.push(C); W.dyn.add(g); return C;
  };
  function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
  function place(C) { C.g.position.set((C.F.x + C.B.x) / 2, 0, (C.F.z + C.B.z) / 2); C.g.rotation.y = Math.atan2(C.F.x - C.B.x, C.F.z - C.B.z); }
  function tickCars(dt) {
    var on = Math.floor(W.time * 2.6) % 2 === 0;
    cars.forEach(function (C) {
      if (C.blink) { C.bR.visible = on && (C.blink === "R" || C.blink === "H"); C.bL.visible = on && (C.blink === "L" || C.blink === "H"); } else C.bR.visible = C.bL.visible = false;
      if (C.door && C.doorTo != null) C.door.rotation.y += (C.doorTo - C.door.rotation.y) * Math.min(1, dt * 5);
      if (C.run) {
        var r = C.run, want = r.sp, left = (r.hold != null ? r.hold : r.len) - r.s; if (r.hold != null || r.stop) want = Math.min(want, Math.max(0, left * 1.4)); var brake = want < C.v - .05; C.v += Math.max(-9 * dt, Math.min(r.acc * dt, want - C.v)); C.brake(brake || C.v < .1);
        r.s += C.v * dt; var k = Math.min(1, r.s / r.len); C.F.copy(r.cv.getPointAt(k)); var d = V().subVectors(C.F, C.B).normalize(); C.B.copy(C.F).addScaledVector(d, -C.L); place(C); if (C.trail) C.trail();
        if (k >= 1 || (r.stop && left < .06)) { C.run = null; if (!r.stop) C.v = 0; r.res(); }
      } else if (C.rev) { var st = Math.min(C.rev.d, C.rev.sp * dt), e = V().subVectors(C.F, C.B).normalize().multiplyScalar(-st); C.F.add(e); C.B.add(e); C.rev.d -= st; place(C); if (C.rev.d <= 0) { var f = C.rev.res; C.rev = null; f(); } }
    });
    tickLanes(dt);
  }
  /* 來來往往的車：依號誌停車、保持車距。lanes: {E,W,N,S} 各幾台 */
  var LANE = { E: { p: function (s) { return [s, 2]; }, f: [1, 0], g: "main" }, W: { p: function (s) { return [-s, -2]; }, f: [-1, 0], g: "main" }, N: { p: function (s) { return [1.75, -s]; }, f: [0, -1], g: "side" }, S: { p: function (s) { return [-1.75, s]; }, f: [0, 1], g: "side" } }, lanes = {};
  W.lanes = lanes;
  W.traffic = function (o) {
    Object.keys(o).forEach(function (k) {
      var n = o[k], L = lanes[k] = lanes[k] || { cars: [], hold: null, sp: 8 };
      for (var i = 0; i < n; i++) { var C = W.vehicle(pick(["car", "car", "scooter", "scooter", "taxi"])); C.s = -58 + i * (116 / Math.max(n, 1)) + rnd(0, 6); C.v = 7; L.cars.push(C); }
      /* 一開始不要有車停在路口或斑馬線上 */
      L.cars.forEach(function (C) { if (sig[LANE[k].g] !== "g" && C.s > -12 - C.len && C.s < 14) C.s = 20 + rnd(0, 12); });
    });
    tickLanes(0);
  };
  function tickLanes(dt) {
    Object.keys(lanes).forEach(function (k) {
      var D = LANE[k], L = lanes[k], A = L.cars.sort(function (a, b) { return b.s - a.s; }), light = sig.off ? "g" : sig[D.g];
      A.forEach(function (C, i) {
        var want = L.sp, front = C.s + C.len / 2, d;
        if (i) { d = A[i - 1].s - A[i - 1].len / 2 - front - 1.6; want = Math.min(want, Math.max(0, d * 1.1)); }
        d = -10.3 - front; if (light !== "g" && d > -.6 && d < 30 && !(light === "y" && d < C.v * .7)) want = Math.min(want, Math.max(0, d * 1.1));
        if (L.hold != null) { d = L.hold - front; if (d > -.6 && d < 30) want = Math.min(want, Math.max(0, d * 1.1)); }
        C.brake(want < C.v - .15 || C.v < .2); C.v += Math.max(-10 * dt, Math.min(4 * dt, want - C.v)); C.s += C.v * dt;
        if (C.s > 60) { var tail = A[A.length - 1]; C.s = Math.min(-60, (tail === C ? 0 : tail.s) - 9 - rnd(0, 8)); }
        var p = D.p(C.s); C.at(p[0], p[1], D.f);
      });
    });
  }
  /* 這個車道離 s 位置 r 公尺內有沒有還在動的車 */
  W.laneBusy = function (k, s0, r) { var L = lanes[k]; return !!L && L.cars.some(function (C) { return C.v > .6 && C.s < s0 + 3 && C.s > s0 - r; }); };

  /* ================= 腳踏車 ================= */
  var BK = .74;
  W.bike = function (o) {
    o = o || {}; var g = new T.Group(), b = new Batch(), col = o.col || "#e2572f", D = "#2a2f33";
    var flat = o.bad && o.bad.tire, C = { g: g, root: g, len: 1.5, parts: {} };
    b.tor(.29, .035, 0, .325, -.5, D, Math.PI / 2); for (var i = 0; i < 6; i++) { var a = i * Math.PI / 6; b.rod([0, .325 + Math.sin(a) * .28, -.5 + Math.cos(a) * .28], [0, .325 - Math.sin(a) * .28, -.5 - Math.cos(a) * .28], .005, "#c9ced1"); if (!flat) b.rod([0, .325 + Math.sin(a) * .28, .5 + Math.cos(a) * .28], [0, .325 - Math.sin(a) * .28, .5 - Math.cos(a) * .28], .005, "#c9ced1"); }
    if (flat) { b.add(new T.TorusGeometry(.27, .03, 8, 24), b.m(0, .29, .5, 0, Math.PI / 2, 0, 1.08, .92, 1), "#8c9296"); b.box(.13, .07, .34, 0, .04, .5, D); b.add(new T.TorusGeometry(.28, .03, 8, 24, Math.PI), b.m(0, .29, .5, 0, Math.PI / 2, 0), D); } else b.tor(.29, .035, 0, .325, .5, D, Math.PI / 2);
    if (!o.bad) { /* 騎在路上的腳踏車：照角色的身材做（腿短），座墊低、把手往後，踏板會轉 */
      b.rod([0, .72, .4], [0, .325, .5], .025, col); b.rod([0, .66, .41], [0, .3, -.02], .03, col); b.rod([0, .3, -.02], [0, .47, -.2], .026, col); b.rod([0, .3, -.02], [0, .325, -.5], .02, col); b.rod([0, .44, -.17], [0, .325, -.5], .018, col); b.box(.16, .06, .26, 0, .49, -.2, "#1c1f22");
      b.rod([0, .72, .4], [0, .86, .37], .02, D); b.rod([.24, .87, .32], [-.24, .87, .32], .018, D); b.rod([.24, .87, .32], [.25, .85, .12], .022, "#111"); b.rod([-.24, .87, .32], [-.25, .85, .12], .022, "#111"); b.box(.09, .08, .07, 0, .74, .47, "#444"); b.box(.09, .07, .03, 0, .5, -.43, "#e0342a"); b.rod([0, .5, -.42], [0, .4, -.36], .01, "#444"); g.add(b.mesh());
      C.crank = new T.Group(); C.crank.position.set(0, .3, -.02); var ck = new Batch().cyl(.08, .08, .02, -.05, 0, 0, "#9aa3a8", 16, 0, 0, Math.PI / 2); ck.rod([.07, 0, 0], [.07, .08, 0], .014, "#9aa3a8"); ck.rod([-.07, 0, 0], [-.07, -.08, 0], .014, "#9aa3a8"); C.crank.add(ck.mesh()); C.pd = [1, -1].map(function (q) { var m = new Batch().box(.12, .025, .1, q * .14, 0, 0, "#f2a51c").mesh(); g.add(m); return m; }); g.add(C.crank); g.scale.setScalar(BK);
    } else {
    b.rod([0, .72, .36], [0, .325, .5], .025, col); b.rod([0, .7, .36], [0, .3, -.06], .03, col); b.rod([0, .62, .37], [0, .6, -.18], .026, col); b.rod([0, .3, -.06], [0, .74, -.24], .026, col); b.rod([0, .3, -.06], [0, .325, -.5], .02, col); b.rod([0, .62, -.2], [0, .325, -.5], .018, col);
    b.rod([0, .72, .36], [0, .92, .32], .02, D); b.rod([.24, .93, .26], [-.24, .93, .26], .018, D); b.rod([.24, .93, .26], [.27, .93, .13], .024, "#111"); b.rod([-.24, .93, .26], [-.27, .93, .13], .024, "#111"); b.box(.16, .07, .28, 0, .79, -.26, "#1c1f22");
    b.cyl(.09, .09, .02, -.05, .3, -.06, "#9aa3a8", 16, 0, 0, Math.PI / 2); var sag = o.bad && o.bad.chain; b.rod([-.05, .385, -.06], [-.05, .36, -.5], .008, "#555"); if (sag) { b.rod([-.05, .215, -.06], [-.05, .1, -.28], .009, "#a35a2a"); b.rod([-.05, .1, -.28], [-.05, .28, -.5], .009, "#a35a2a"); } else b.rod([-.05, .215, -.06], [-.05, .29, -.5], .008, "#555");
    b.rod([.06, .3, -.06], [.06, .16, 0], .014, "#9aa3a8"); b.rod([-.07, .3, -.06], [-.07, .44, -.12], .014, "#9aa3a8"); b.box(.1, .03, .08, .12, .16, 0, "#f2a51c"); b.box(.1, .03, .08, -.13, .44, -.12, "#f2a51c");
    b.rod([.2, .92, .27], [.2, .89, .16], .009, "#c9ced1"); if (!(o.bad && o.bad.brake)) b.rod([-.2, .92, .27], [-.2, .89, .16], .009, "#c9ced1"); else b.rod([-.2, .92, .27], [-.16, .72, .3], .009, "#c9ced1");
    b.box(.09, .08, .07, 0, .8, .43, "#444"); g.add(b.mesh());
    var L = new T.Mesh(new T.CylinderGeometry(.04, .04, .02, 14), new T.MeshBasicMaterial({ color: "#fff7c9" })); L.rotation.x = Math.PI / 2; L.position.set(0, .8, .475); g.add(L);
    var rb = new Batch().box(.09, .07, .02, 0, .66, -.42, "#444"); rb.rod([0, .66, -.41], [0, .66, -.24], .01, "#444"); g.add(rb.mesh());
    if (!(o.bad && o.bad.rear)) { var rr = new T.Mesh(new T.BoxGeometry(.08, .06, .02), new T.MeshBasicMaterial({ color: "#ff3b30" })); rr.position.set(0, .66, -.435); g.add(rr); } else { var br = new Batch().box(.05, .02, .025, -.015, .645, -.435, "#77211c", 0, 0, .5); g.add(br.mesh()); }
    }
    C.at = function (x, z, f) { g.position.set(x, groundY(x, z), z); g.rotation.y = Math.atan2(f[0], f[1]); return C; };
    /* 騎士：坐在座墊上，兩腳跟著踏板轉 */
    C.ride = function (P) {
      C.P = P; P.stop(); P.act("Sit_Chair_Idle"); P.path = null; P.aim = null; g.add(P.root); var sc = P.h / kidH0 / BK; P.root.scale.setScalar(sc); P.root.position.set(0, .5 - .41 * sc, -.08); P.root.rotation.y = 0; P.fixY = true; C.ph = 0;
      var B = {}; ["upperleg", "lowerleg", "foot", "upperarm", "lowerarm", "hand"].forEach(function (n) { ["l", "r"].forEach(function (k) { B[n + k] = P.bone(n + k); }); });
      var q = new T.Quaternion(), UP = V(0, 1, 0);
      function pos(o) { return g.worldToLocal(o.getWorldPosition(new T.Vector3())); }
      function aim(o, d) { var pq = o.parent.getWorldQuaternion(new T.Quaternion()), wq = g.getWorldQuaternion(new T.Quaternion()); q.setFromUnitVectors(UP, d.clone().normalize().applyQuaternion(wq).applyQuaternion(pq.invert())); o.quaternion.copy(q); o.updateWorldMatrix(false, true); }
      /* 兩節骨頭伸到目標點（膝蓋、手肘往 pole 的方向彎） */
      function reach(u, l, e, to, pole) { P.root.updateWorldMatrix(true, true); var A = pos(B[u]), M = pos(B[l]), E = pos(B[e]), a = A.distanceTo(M), b2 = M.distanceTo(E), D2 = to.clone().sub(A), d = Math.min(D2.length(), (a + b2) * .995), n = D2.normalize(), x = (a * a - b2 * b2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, a * a - x * x)), pp = pole.clone().addScaledVector(n, -pole.dot(n)).normalize(), mid = A.clone().addScaledVector(n, x).addScaledVector(pp, h), end = A.clone().addScaledVector(n, d); aim(B[u], mid.clone().sub(A)); aim(B[l], end.sub(mid)); }
      P.pose = function (dt) {
        C.ph += dt * (C.v || 0) * 2.4; C.crank.rotation.x = C.ph;
        [["l", 1, 0], ["r", -1, Math.PI]].forEach(function (s, i) {
          var a = C.ph + s[2], py = .3 + Math.cos(a) * .08, pz = -.02 + Math.sin(a) * .08; C.pd[i].position.set(0, py, pz);
          reach("upperleg" + s[0], "lowerleg" + s[0], "foot" + s[0], V(s[1] * .14, py + .1, pz - .03), V(s[1] * .25, .5, 1)); aim(B["foot" + s[0]], V(0, -.35, 1));
          reach("upperarm" + s[0], "lowerarm" + s[0], "hand" + s[0], V(s[1] * .25, .89, .2), V(s[1] * 1, -.8, -.2));
        });
      };
    };
    C.off = function (x, z, f) { var P = C.P; P.pose = null; P.root.scale.setScalar(P.h / kidH0); W.dyn.add(P.root); P.act("Idle"); P.at(x, z, f); C.P = null; };
    C.v = 0; C.go = function (pts, sp, op) { op = op || {}; C.path = { pts: pts.slice(), sp: sp, stop: op.stop }; return new Promise(function (r) { C.path.res = r; }); };
    C.halt = function () { if (C.path) C.path.braking = true; };
    bikes.push(C); W.dyn.add(g); return C;
  };
  var bikes = [];
  function tickBikes(dt) {
    bikes.forEach(function (C) {
      var p = C.path; if (!p) { return; } var t = p.pts[0], dx = t[0] - C.g.position.x, dz = t[1] - C.g.position.z, d = Math.hypot(dx, dz);
      var want = p.braking ? 0 : p.sp; if (p.stop && p.pts.length === 1) want = Math.min(want, Math.max(.25, d * 1.6)); C.v += Math.max(-4.2 * dt, Math.min(3 * dt, want - C.v));
      if (p.braking && C.v < .08) { C.v = 0; C.path = null; p.res("braked"); return; }
      var st = C.v * dt, a = Math.atan2(dx, dz) - C.g.rotation.y; a = Math.atan2(Math.sin(a), Math.cos(a)); C.g.rotation.y += a * Math.min(1, dt * 6);
      if (d <= st + .01) { C.g.position.x = t[0]; C.g.position.z = t[1]; p.pts.shift(); if (!p.pts.length) { if (p.stop) C.v = 0; C.path = null; p.res("done"); } } else { C.g.position.x += dx / d * st; C.g.position.z += dz / d * st; }
      C.g.position.y = groundY(C.g.position.x, C.g.position.z);
    });
  }

  /* ================= 地上的標示 ================= */
  W.zone = function (pts, col, op) { var s = new T.Shape(); pts.forEach(function (p, i) { i ? s.lineTo(p[0], -p[1]) : s.moveTo(p[0], -p[1]); }); var m = new T.Mesh(new T.ShapeGeometry(s), new T.MeshBasicMaterial({ color: col, transparent: true, opacity: op || .4, depthWrite: false, side: T.DoubleSide })); m.rotation.x = -Math.PI / 2; m.position.y = .2; m.renderOrder = 2; W.dyn.add(m); return m; };
  /* 路線帶子（可以一點一點加長） */
  W.ribbon = function (col, w) {
    var pts = [], m = new T.Mesh(new T.BufferGeometry(), new T.MeshBasicMaterial({ color: col, side: T.DoubleSide, transparent: true, opacity: .85, depthWrite: false })); m.position.y = .22; m.frustumCulled = false; m.renderOrder = 3; W.dyn.add(m); w = (w || .3) / 2;
    return { m: m, add: function (x, z) { var l = pts[pts.length - 1]; if (l && Math.hypot(l[0] - x, l[1] - z) < .12) return; pts.push([x, z]); if (pts.length < 2) return; var a = []; for (var i = 1; i < pts.length; i++) { var p = pts[i - 1], q = pts[i], d = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, nx = -(q[1] - p[1]) / d * w, nz = (q[0] - p[0]) / d * w; a.push(p[0] + nx, 0, p[1] + nz, p[0] - nx, 0, p[1] - nz, q[0] + nx, 0, q[1] + nz, q[0] + nx, 0, q[1] + nz, p[0] - nx, 0, p[1] - nz, q[0] - nx, 0, q[1] - nz); } m.geometry.dispose(); m.geometry = new T.BufferGeometry(); m.geometry.setAttribute("position", new T.Float32BufferAttribute(a, 3)); } };
  };
  W.add = function (o, x, y, z, ry) { o.position.set(x || 0, y || 0, z || 0); if (ry != null) o.rotation.y = ry; W.dyn.add(o); return o; };
  W.ball = function () { var g = new Batch().sph(.16, 0, 0, 0, "#f4f4f0").box(.12, .12, .3, 0, 0, 0, "#d8432f").mesh(); return W.add(g, 0, .3, 0); };
  W.cone = function (x, z) { return W.add(new Batch().cyl(.03, .2, .7, 0, .38, 0, "#f0641e", 12).cyl(.1, .14, .16, 0, .42, 0, "#fff", 12).box(.46, .05, .46, 0, .03, 0, "#d9480f").mesh(), x, groundY(x, z), z); };

  /* ================= 天氣與光線 ================= */
  W.env = function (k, rain) {
    var E = { day: ["#a9d9ef", .62, .66, "#fff4e0"], dim: ["#8395a3", .5, .26, "#dfe8f2"], night: ["#1c2740", .3, .1, "#a9bbe6"] }[k || "day"];
    W.scene.background.set(E[0]); W.scene.fog.color.set(E[0]); W.scene.fog.near = k === "night" ? 22 : 55; W.scene.fog.far = k === "night" ? 75 : 130; W.hemi.intensity = E[1]; W.sun.intensity = E[2]; W.sun.color.set(E[3]); W.rain.visible = !!rain;
  };
  function buildRain() { var a = [], n = 420; for (var i = 0; i < n; i++) { var x = rnd(-13, 13), y = rnd(0, 11), z = rnd(-13, 13); a.push(x, y, z, x + .05, y - .45, z); } var g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(a, 3)); var m = new T.LineSegments(g, new T.LineBasicMaterial({ color: "#dfeaf2", transparent: true, opacity: .5 })); m.frustumCulled = false; m.visible = false; return m; }
  function tickRain(dt) { if (!W.rain.visible) return; W.rain.position.set(W.cam.position.x, 0, W.cam.position.z - 0); var a = W.rain.geometry.attributes.position, p = a.array; for (var i = 0; i < p.length; i += 6) { var d = 11 * dt; p[i + 1] -= d; p[i + 4] -= d; if (p[i + 4] < 0) { p[i + 1] += 11; p[i + 4] += 11; } } a.needsUpdate = true; }

  /* ================= 相機 ================= */
  var camS = { p: null, l: null, from: null, k: 1, d: 1, fol: null };
  W.camTo = function (p, l, d, res) { camS.fol = null; camS.from = { p: W.cam.position.clone(), l: camS.l.clone() }; camS.p = V(p[0], p[1], p[2]); camS.to = V(l[0], l[1], l[2]); camS.k = d ? 0 : 1; camS.d = d || 1; camS.res = res; if (!d) { W.cam.position.copy(camS.p); camS.l.copy(camS.to); } };
  /* 跟著人或車走：off 相機的位移、look 看的位移（世界方向；local:true 時跟著轉） */
  W.camFollow = function (obj, off, look, local) { camS.fol = { o: obj.root || obj, off: V(off[0], off[1], off[2]), look: V(look[0], look[1], look[2]), local: local, first: 1 }; camS.k = 1; };
  function tickCam(dt) {
    if (camS.k < 1) { camS.k = Math.min(1, camS.k + dt / camS.d); var e = ease(camS.k); W.cam.position.lerpVectors(camS.from.p, camS.p, e); camS.l.lerpVectors(camS.from.l, camS.to, e); if (camS.k >= 1 && camS.res) { var f = camS.res; camS.res = null; f(); } }
    var F = camS.fol; if (F) { var q = F.o.position, a = F.local ? F.o.rotation.y : 0, w = function (v) { return v.clone().applyAxisAngle(V(0, 1, 0), a); }, tp = w(F.off).add(q), tl = w(F.look).add(q), s = 1 - Math.pow(.02, dt); W.cam.position.lerp(tp, s); camS.l.lerp(tl, s); }
    W.cam.lookAt(camS.l);
    /* 陰影只算鏡頭附近，畫面才清楚 */
    var c = camS.l; W.sun.position.set(c.x + 14, 26, c.z + 13); W.sun.target.position.set(c.x, 0, c.z); W.sun.target.updateMatrixWorld();
  }
  W.look = function () { return camS.l; };

  /* ================= 開始與更新 ================= */
  W.init = function (canvas, onProgress) {
    return AVATAR.lib(onProgress).then(function () {
      T = window.THREE; W.T = T; MAT = new T.MeshLambertMaterial({ vertexColors: true }); MAT2 = new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }); GLASS = new T.MeshLambertMaterial({ color: "#a9d3e2", transparent: true, opacity: .3, depthWrite: false, side: T.DoubleSide });
      var R = W.R = new T.WebGLRenderer({ canvas: canvas, antialias: true, powerPreference: "high-performance" }); W.pr = Math.min(window.devicePixelRatio || 1, 1.75); R.setPixelRatio(W.pr); R.shadowMap.enabled = true; R.shadowMap.type = T.PCFSoftShadowMap;
      var s = W.scene = new T.Scene(); s.background = new T.Color("#a9d9ef"); s.fog = new T.Fog("#a9d9ef", 55, 130); W.cam = new T.PerspectiveCamera(45, 1, .12, 180); camS.l = V(0, 1, 0);
      W.hemi = new T.HemisphereLight(0xffffff, 0xb7c9a0, .62); s.add(W.hemi); var L = W.sun = new T.DirectionalLight(0xfff4e0, .66); L.castShadow = true; L.shadow.mapSize.set(1024, 1024); Object.assign(L.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70 }); L.shadow.bias = -.0008; L.shadow.normalBias = .04; s.add(L); s.add(L.target);
      W.dyn = new T.Group(); s.add(W.dyn); W.time = 0; W.town = buildTown(); buildSignals(W.town); s.add(W.town); W.rain = buildRain(); s.add(W.rain); W.size();
    });
  };
  W.size = function () { var c = W.R.domElement, w = c.parentNode.clientWidth, h = c.parentNode.clientHeight; if (!w || !h) return; W.R.setSize(w, h, false); W.cam.aspect = w / h; W.baseFov = 45; W.fov(45); W.w = w; W.h = h; };
  W.fov = function (f) { W.baseFov = f; var a = W.cam.aspect; W.cam.fov = a >= 1.25 ? f : Math.min(78, 2 * Math.atan(Math.tan(f * Math.PI / 360) * 1.25 / a) * 180 / Math.PI); W.cam.updateProjectionMatrix(); };
  /* 清掉這個情境的人、車、標示 */
  W.clear = function () {
    var mats = [MAT, MAT2, GLASS]; people.forEach(function (P) { P.ch.mixer.stopAllAction(); if (P.root.parent) P.root.parent.remove(P.root); });
    W.dyn.traverse(function (o) { if (o.geometry) o.geometry.dispose(); if (o.material && mats.indexOf(o.material) < 0) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); } });
    while (W.dyn.children.length) W.dyn.remove(W.dyn.children[0]); people.length = cars.length = bikes.length = 0; Object.keys(lanes).forEach(function (k) { delete lanes[k]; }); camS.fol = null; W.signalSet({ main: "g", side: "r", pm: "r", ps: "g", nps: 20 }); W.env("day"); W.fov(45);
  };
  /* dt：遊戲時間（暫停時 0）；real：真正經過的時間（相機用） */
  W.frame = function (dt, real) {
    W.time += dt;
    if (sig.plan && dt) { sig.t += dt; if (sig.t >= sig.plan[sig.i].d) { sig.t = 0; sig.i = (sig.i + 1) % sig.plan.length; } applyPlan(); } else if (dt) { if (sig.npm > 0) sig.npm -= dt; if (sig.nps > 0) sig.nps = Math.max(1, sig.nps - dt); }
    tickCars(dt); tickBikes(dt); tickPeople(dt); tickRain(dt); tickCam(real); if (W.draw === false) return; drawSignals(); W.R.render(W.scene, W.cam);
  };
  W.project = function (p) { var v = p.clone().project(W.cam); return { x: (v.x + 1) / 2 * W.w, y: (1 - v.y) / 2 * W.h, on: v.z < 1 && v.x > -1.02 && v.x < 1.02 && v.y > -1.02 && v.y < 1.02 }; };
})();
