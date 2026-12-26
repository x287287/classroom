/* 交通安全情境模擬遊戲：遊戲流程與畫面（2026-12-26）
   頁面 lessons/ts-game-sim.html?g=1～6；3D 街道在 assets/ts-sim-world.js（TSW）；各年級情境在 lessons/data/ts-sim-g<年級>.js。

   情境檔格式：window.TS_SIM[年級] = {
     title, topic, intro, kid:{…}（可選，覆蓋角色外觀）, teach（老師說明 HTML）, src:[資料來源],
     steps:[{ name:'情境名稱', run: async function(S){ await S.task({…}); } }, …] }

   S.task({ q:'題目（統計和複習用）', text:'情境說明', ask:'你要怎麼做？', tip:'複習時顯示的重點',
     setup: function(){…}          擺好人、車、相機；做錯以後「倒帶」會重做一次
     opts:[{ t:'選項文字', em:'圖示', img:'圖片網址', at:[x,y,z]（3D 畫面上的 A、B、C 記號）, act: async function(){ return 結果 } }],
     next: function(){ 現在建議按第幾個，還要等就回 -1 }   自動測試與「提示」用；固定答案的題目寫 right:編號 就好
     auto: function(){ 每一格檢查，回傳結果就直接結束（例如沒煞車、騎過停止線） }
     keep:true  做錯以後選項不停用（要看時機的題目） })
   結果：{ok:1,say} 做對；{bad:1,say,show:async,h:標題} 危險（show 換鏡頭說明原因）；{more:1,say} 還沒做完，繼續選。
   每個 task 是一題：第一次就做對算對，做錯可以倒帶重來，全部做完才結束。
   統計代號 ts-g<年級>-sim（assets/stats.js）。角色：學生有自己的角色（後台有勾「建立人物」的班級）就用自己的，沒有就用內建的四位小朋友。 */
(function () {
  var W = window.TSW, $ = function (i) { return document.getElementById(i); };
  var stage = $("stage"), body = $("bd"), G = null, gNo = 0, run = 0, frozen = false, items = [], total = 0, marks = [], bubs = [], cur = null, autoFn = null, hud = null, kidN = 0, ownCfg = null, ready = false, playing = false;
  function lget(k, d) { try { var v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
  function lset(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function esc(t) { return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function el(tag, cls, html) { var e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
  var set = Object.assign({ snd: true, tts: null }, lget("tsSimSet", {}));

  /* ================= 聲音 ================= */
  var ac = null;
  function tone(f, t0, d, type, vol, f2) { if (!set.snd) return; try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + t0; o.type = type || "sine"; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d); g.gain.setValueAtTime(vol || .12, t); g.gain.exponentialRampToValueAtTime(.0008, t + d); o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + d); } catch (e) {} }
  var SFX = { tap: function () { tone(520, 0, .07, "triangle", .08); }, good: function () { [523, 659, 784, 1047].forEach(function (f, i) { tone(f, i * .09, .28, "triangle", .13); }); }, bad: function () { tone(880, 0, .35, "sawtooth", .05, 420); tone(196, .1, .4, "sine", .16); }, whistle: function () { tone(2300, 0, .16, "square", .03); tone(2400, .2, .42, "square", .03); }, beep: function () { tone(1000, 0, .3, "square", .025); }, bell: function () { tone(1900, 0, .5, "sine", .09); tone(1900, .16, .6, "sine", .09); }, win: function () { [523, 659, 784, 1047, 784, 1047, 1319].forEach(function (f, i) { tone(f, i * .12, .35, "triangle", .13); }); } };
  function speak(t) {
    if (!window.speechSynthesis) return; try { speechSynthesis.cancel(); } catch (e) {}
    if (!ttsOn() || !t) return; var u = new SpeechSynthesisUtterance(t); u.lang = "zh-TW"; u.rate = .92; try { speechSynthesis.speak(u); } catch (e) {}
  }
  /* 一、二年級識字量少，預設自動唸 */
  function ttsOn() { return set.tts == null ? gNo <= 2 : set.tts; }
  var lastRead = "";
  function readNow(parts) { lastRead = parts.join("。").replace(/<[^>]+>/g, ""); speak(lastRead); }

  /* ================= 每一格 ================= */
  var lastT = 0, slow = 0, frames = 0;
  function loop(t) {
    requestAnimationFrame(loop); if (!ready || document.hidden) { lastT = t; return; }
    var real = Math.min(.05, (t - lastT) / 1000 || .016); lastT = t; step(real);
    /* 平板跑不動時自動降低解析度、關掉陰影 */
    frames++; slow = slow * .97 + real * .03; if (frames > 90 && slow > .036) { frames = 0; if (W.pr > 1) { W.pr = Math.max(1, W.pr - .35); W.R.setPixelRatio(W.pr); W.size(); } else if (W.R.shadowMap.enabled) { W.R.shadowMap.enabled = false; W.scene.traverse(function (o) { if (o.material) o.material.needsUpdate = true; }); } }
  }
  var waits = [];
  function step(real) {
    var dt = frozen ? 0 : real * API.speed; for (var n = Math.max(1, Math.ceil(dt / .05)), i = 0; i < n; i++) { tickS(dt / n); stepWorld(dt / n, real / n, i === n - 1); }
    drawMarks(); drawHud(); if (autoFn && !frozen) { var r = autoFn(); if (r) { var f = autoFn; autoFn = null; if (cur) cur.force(r); else autoFn = f; } }
  }
  function stepWorld(dt, real, draw) { W.draw = draw; W.frame(dt, real); }
  function tickS(dt) { waits.slice().forEach(function (w) { w.t -= dt; if (w.until ? w.until() || w.t <= 0 : w.t <= 0) { waits.splice(waits.indexOf(w), 1); w.res(); } }); if (S.tick) S.tick(dt); }

  /* ================= 3D 上的記號、對話框、號誌 ================= */
  function drawMarks() {
    marks.forEach(function (m) { place(m.e, m.p); }); bubs.forEach(function (b) { var o = b.o.root ? b.o.root.position.clone() : b.o.clone(); o.y += b.y; place(b.e, o, 1); });
  }
  function place(e, p, bub) { var s = W.project(p); e.style.visibility = s.on ? "visible" : "hidden"; if (!s.on) return; var x = s.x, y = s.y; if (bub) { var w = e.offsetWidth / 2; x = Math.max(w + 6, Math.min(W.w - w - 6, x)); y = Math.max(e.offsetHeight + 16, y); e.style.transform = "translate(" + x + "px," + y + "px) translate(-50%,-118%)"; } else { x = Math.max(34, Math.min(W.w - 34, x)); y = Math.max(34, Math.min(W.h - 34, y)); e.style.transform = "translate(" + x + "px," + y + "px)"; } }
  var RED = '<svg viewBox="0 0 60 80"><g fill="#FF4D4D"><circle cx="30" cy="10" r="8"/><rect x="21" y="20" width="18" height="30" rx="5"/><rect x="11" y="22" width="8" height="24" rx="4"/><rect x="41" y="22" width="8" height="24" rx="4"/><rect x="22" y="48" width="7" height="28" rx="3.5"/><rect x="31" y="48" width="7" height="28" rx="3.5"/></g></svg>', GRN = '<svg viewBox="0 0 60 80"><g fill="#3BE27A"><circle cx="33" cy="9" r="8"/><path d="M26 19h12l4 22-6 2-3-12-3 16 9 30-8 2-8-26-6 26-8-2 7-32 3-18-6 9-7-3z"/></g></svg>';
  function drawHud() {
    if (!hud) return; var s = W.sig[hud.k], n = s === "g" || s === "f" ? Math.max(0, Math.ceil(W.sig["n" + hud.k])) : "", key = s + n; if (key === hud.last) return; hud.last = key;
    hud.r.className = s === "r" ? "on" : ""; hud.g.className = s === "g" ? "on" : s === "f" ? "on blk" : ""; hud.n.textContent = n;
  }

  /* ================= 給情境腳本用的 S ================= */
  var S = window.TSS = {
    W: W, V: W.V, rnd: W.rnd, sfx: SFX, sig: W.sig,
    kidCfg: function (o) { var c = Object.assign({}, ownCfg || W.KIDS[kidN]); c.right = c.left = null; if (G && G.kid) c = Object.assign(c, G.kid); return Object.assign(c, o || {}); },
    /* 清空並放好主角 */
    fresh: function (x, z, face, cfg) { S.wipe(); S.K = W.person({ cfg: S.kidCfg(cfg), h: S.kidH(), x: x, z: z, face: face }); return S.K; },
    kidH: function () { return 1.14 + gNo * .045; },
    wipe: function () { W.clear(); waits.length = 0; S.tick = null; S.unbub(); S.hud(null); S.view(null); frozen = false; $("freeze").className = "freeze"; },
    wait: function (t, until) { return new Promise(function (res) { waits.push({ t: t, res: res, until: until }); }); },
    /* 等到條件成立（最多 max 秒） */
    until: function (f, max) { return S.wait(max || 30, f); },
    cam: function (p, l, d) { return new Promise(function (res) { W.camTo(p, l, d || 0, res); if (!d) res(); }); },
    /* 鏡頭停一下（真正的時間，暫停時也會走） */
    hold: function (ms) { return new Promise(function (r) { setTimeout(r, ms / Math.min(API.speed, 20)); }); },
    follow: W.camFollow,
    hud: function (k) { $("sigw").hidden = !k; hud = k ? { k: k, r: $("sigR"), g: $("sigG"), n: $("sigN"), last: "" } : null; },
    bub: function (o, y, t) { var e = el("div", "bub", esc(t)); stage.appendChild(e); var b = { e: e, o: o, y: y }; bubs.push(b); return b; },
    unbub: function () { bubs.forEach(function (b) { b.e.remove(); }); bubs = []; },
    text: function (t) { $("tx").innerHTML = t; },
    freeze: function (on) { frozen = on; $("freeze").className = "freeze" + (on ? " on" : ""); },
    /* 坐進駕駛座：toward＝看向哪裡；大車直接從車裡看（真的會被車門擋住），小車加上車窗框 */
    driver: async function (C, toward, d, label) {
      var e = C.eye(); if (C.bust) C.bust.visible = false; if (!C.two) C.g.visible = false; S._dr = C;
      W.fov(C.two ? 58 : 40); await S.cam([e.x, e.y, e.z], [toward.x, toward.y, toward.z], d == null ? 1.1 : d); S.view(label || (C.kind === "scooter" ? "騎士看到的畫面" : "司機看到的畫面"), !C.two && C.kind !== "scooter");
    },
    undrive: function () { var C = S._dr; if (C) { C.g.visible = true; if (C.bust) C.bust.visible = true; S._dr = null; } W.fov(45); S.view(null); },
    view: function (t, dash) { $("view").hidden = !t; $("view").textContent = t || ""; $("dash").hidden = !dash; },
    /* 主角的眼睛看左、看右（side: 1 左、-1 右）：看完鏡頭回來 */
    glance: async function (side, sec) {
      var K = S.K, e = K.eye(), a = K.root.rotation.y + side * 1.35, p = W.cam.position.toArray(), l = W.look().toArray(); K.root.visible = false;
      await S.cam([e.x, e.y + .25, e.z], [e.x + Math.sin(a) * 9, e.y - .5, e.z + Math.cos(a) * 9], .55); S.view(side > 0 ? "看左邊" : "看右邊"); await S.hold(sec || 1100); S.view(null); await S.cam(p, l, .5); K.root.visible = true;
    },
    task: task
  };

  function pushMark(p, label, i, cb) { var e = el("button", "mk", label); e.type = "button"; e.setAttribute("aria-label", "記號 " + label); stage.appendChild(e); var m = { e: e, p: p, i: i }; e.onclick = function () { cb(i); }; marks.push(m); return m; }
  function clearMarks() { marks.forEach(function (m) { m.e.remove(); }); marks = []; }
  S.mark = pushMark; S.clearMarks = clearMarks;

  /* ================= 一題 ================= */
  function task(o) {
    var my = run, tries = 0, wrong = [], AB = "ABCDEF", resolveClick = null, busy = false, hintT = 0;
    if (o.setup) o.setup();
    $("tx").innerHTML = o.text || ""; $("ask").innerHTML = o.ask || ""; $("ask").hidden = !o.ask; $("msg").hidden = true; $("go").hidden = true; $("extra").innerHTML = o.extra || "";
    var ops = $("ops"); ops.innerHTML = ""; clearMarks();
    var idx = o.opts.map(function (_, i) { return i; }); if (!o.fixed && !o.opts[0].at) idx = idx.sort(function () { return Math.random() - .5; });
    var btn = [], letters = [];
    idx.forEach(function (i, n) {
      var q = o.opts[i], b = el("button", "op", q.img ? '<img src="' + q.img + '" alt="">' : ""), L = q.at ? AB[n] : null; b.type = "button"; if (L || q.em) b.appendChild(el("span", "k" + (L ? "" : " em"), L || q.em)); b.appendChild(el("span", "", esc(q.t))); b.onclick = function () { click(i); }; ops.appendChild(b); btn[i] = b; letters[i] = L; b.disabled = true;
      if (q.at) { var m = pushMark(W.V(q.at[0], q.at[1], q.at[2]), L, i, click); m.e.disabled = true; }
    });
    body.scrollTop = 0;
    function lock(v) { busy = v; btn.forEach(function (b) { b.disabled = v || b.dataset.x === "1"; }); marks.forEach(function (m) { if (m.i != null && btn[m.i]) m.e.disabled = v || btn[m.i].dataset.x === "1"; }); }
    function click(i) { if (busy || my !== run || (btn[i] && btn[i].disabled) || !resolveClick) return; SFX.tap(); lock(true); var f = resolveClick; resolveClick = null; f(i); }
    function msg(cls, t, say) { var m = $("msg"); m.className = "msg " + cls; m.innerHTML = (t ? '<b class="t">' + t + "</b>" : "") + (say || ""); m.hidden = false; if (say) readNow([t || "", say]); m.scrollIntoView({ block: "nearest" }); }
    function hintOn() { btn.forEach(function (b) { b.classList.remove("hint"); }); if (tries >= 2) { var n = nextOf(); if (n >= 0) btn[n].classList.add("hint"); } }
    function nextOf() { return o.next ? o.next() : o.right; }
    return new Promise(function (done) {
      cur = { next: function () { return busy || !resolveClick ? -2 : nextOf(); }, click: click, n: o.opts.length, right: o.right, force: function (r) { lock(true); resolveClick = null; settle(r, null); }, q: o.q };
      readNow([o.text || "", o.ask || ""]);
      function ask() { if (my !== run) return; lock(false); autoFn = o.auto || null; hintOn(); clearInterval(hintT); if (o.next) hintT = setInterval(function () { if (my !== run || busy) return; hintOn(); }, 400); resolveClick = async function (i) { autoFn = null; $("msg").hidden = true; var r = await o.opts[i].act(); if (my !== run) return; settle(r || { ok: 1 }, i); }; }
      async function settle(r, i) {
        autoFn = null;
        if (r.more) { if (r.say) msg("", r.t || "", r.say); ask(); return; }
        if (r.ok) {
          clearInterval(hintT); clearMarks(); btn.forEach(function (b) { b.classList.remove("hint"); }); if (o.after) await o.after(); if (my !== run) return;
          items.push({ q: o.q, ok: tries === 0, tries: tries + 1, w: wrong.slice(0, 5), r: o.r || (o.right != null ? o.opts[o.right].t : ""), tip: o.tip || r.say }); dots(); SFX.good(); msg("good", tries ? "這次做對了！" : "做得好！", r.say); $("ops").innerHTML = "";
          $("go").className = "go"; $("go").textContent = "繼續 ▶"; $("go").hidden = false; $("go").scrollIntoView({ block: "nearest" }); $("go").onclick = function () { if (my !== run) return; $("go").hidden = true; $("go").onclick = null; cur = null; SFX.tap(); S.unbub(); done(); };
          cur.go = $("go").onclick; return;
        }
        /* 危險：先暫停，換鏡頭看原因，再倒帶 */
        tries++; wrong.push(r.w || (i != null ? o.opts[i].t : "沒有及時反應")); S.freeze(true); SFX.bad(); msg("bad", "危險！先暫停", ""); clearMarks();
        await S.hold(650); if (my !== run) return; if (r.show) await r.show(); if (my !== run) return; msg("bad", r.h || "為什麼危險？", r.say);
        $("go").className = "go re"; $("go").textContent = "↺ 倒帶，再試一次"; $("go").hidden = false; $("go").scrollIntoView({ block: "nearest" });
        $("go").onclick = cur.go = async function () {
          if (my !== run) return; $("go").onclick = null; cur.go = null; $("go").hidden = true; SFX.tap(); var f = el("div", "rew", "◀◀ 倒帶"); stage.appendChild(f); setTimeout(function () { f.remove(); }, 600); await S.hold(180); if (my !== run) return;
          S.undrive(); S.freeze(false); $("msg").hidden = true; $("tx").innerHTML = o.text || ""; if (i != null && !o.keep) { btn[i].dataset.x = "1"; btn[i].classList.add("no"); }
          if (o.setup) o.setup(); idx.forEach(function (j) { var q = o.opts[j]; if (q.at) { var m = pushMark(W.V(q.at[0], q.at[1], q.at[2]), letters[j], j, click); if (btn[j].dataset.x === "1") { m.e.classList.add("no"); m.e.disabled = true; } } }); ask();
        };
      }
      if (o.intro) { Promise.resolve(o.intro()).then(ask); } else ask();
    });
  }
  function dots() { $("dots").innerHTML = Array.apply(null, Array(total)).map(function (_, i) { var x = items[i]; return "<i class='" + (x ? (x.ok ? "good" : "re") : i === items.length ? "now" : "") + "'>" + (x ? (x.ok ? "✓" : "↺") : "") + "</i>"; }).join(""); $("dots").setAttribute("aria-label", "第 " + Math.min(items.length + 1, total) + " 題，共 " + total + " 題"); }

  /* ================= 開始畫面、流程、結果 ================= */
  function screen(id) { $("scStart").hidden = id !== "start"; $("scPlay").hidden = id !== "play"; $("scEnd").hidden = id !== "end"; }
  function menu(g) {
    run++; playing = false; cur = null; autoFn = null; clearMarks(); gNo = g; G = window.TS_SIM[g]; lset("tsSimG", g); $("h1").textContent = G.title; document.title = G.title + "｜交通安全情境模擬"; $("dots").innerHTML = "<span style='color:var(--sub);font-size:1rem'>交通安全｜" + "一二三四五六"[g - 1] + "年級・" + G.topic + "</span>";
    [].forEach.call($("gr").children, function (b) { b.setAttribute("aria-pressed", String(+b.dataset.g === g)); });
    $("intro").textContent = G.intro; $("meet").innerHTML = G.steps.map(function (s, i) { return "<li><b>" + (i + 1) + "</b>" + esc(s.name) + "</li>"; }).join(""); $("tts").setAttribute("aria-pressed", String(ttsOn())); $("bKid").hidden = !!ownCfg; screen("start"); body.scrollTop = 0; try { speechSynthesis.cancel(); } catch (e) {}
    if (ready) lobby();
  }
  function lobby() { S.fresh(-7, -5.2, [.2, 1]); S.K.act("Idle"); S.K.once("Waving"); W.signalPlan({ from: "main", main: 10, ped: 10 }); W.traffic({ E: 3, W: 3, N: 2, S: 2 }); W.camTo([-4.6, 2.2, .6], [-7.5, 1, -5.4], 0); }
  async function start() {
    var my = ++run; playing = true; items = []; total = G.steps.reduce(function (a, s) { return a + (s.n || 1); }, 0); dots(); screen("play"); lastRead = "";
    for (var i = 0; i < G.steps.length; i++) { $("nm").textContent = "情境 " + (i + 1) + "　" + G.steps[i].name; S.wipe(); await G.steps[i].run(S); if (my !== run) return; }
    finish();
  }
  function finish() {
    playing = false; var ok = items.filter(function (x) { return x.ok; }).length, p = ok / items.length, st = p >= .8 ? 3 : p >= .5 ? 2 : 1, miss = items.filter(function (x) { return !x.ok; });
    S.fresh(21, 5.4, [-.3, -1]); S.K.act("Cheer"); W.camTo([19.2, 2, .2], [21.2, 1.35, 6], 0); W.traffic({ E: 2, W: 2 }); S.tick = (function () { var t = 0; return function (dt) { t += dt; if (t > 2.4) { t = 0; S.K.once("Cheer"); } }; })();
    $("resT").textContent = ["再練習一次會更好", "平安完成任務！", "交通安全小達人！"][st - 1]; $("resS").textContent = "★★★".slice(0, st) + "☆☆☆".slice(0, 3 - st); $("resP").textContent = items.length + " 個情境，第一次就做對 " + ok + " 個。";
    $("resL").innerHTML = miss.map(function (x) { return "<li><b>" + esc(x.q) + "</b>" + esc(String(x.tip).replace(/<[^>]+>/g, "")) + "</li>"; }).join(""); $("resH").hidden = !miss.length; $("resAll").hidden = !!miss.length; screen("end"); body.scrollTop = 0; SFX.win(); readNow([$("resT").textContent, $("resP").textContent]); cur = null;
    if (window.STATS) STATS.send("ts-g" + gNo + "-sim", { title: G.title, data: { right: ok, total: items.length, stars: st, win: true, items: items.map(function (x) { var y = { q: x.q, ok: x.ok, tries: x.tries }; if (!x.ok) { y.w = x.w; y.r = x.r; } return y; }) } });
  }

  function dlg(html) { $("dlgB").innerHTML = html; $("dlg").hidden = false; $("dlgX").focus(); }
  $("dlgX").onclick = function () { $("dlg").hidden = true; };
  $("dlg").onclick = function (e) { if (e.target === $("dlg")) $("dlg").hidden = true; };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") $("dlg").hidden = true; });
  $("bTeach").onclick = function () { dlg("<h2>老師說明：" + esc(G.title) + "</h2>" + window.TS_SIM_HOW + G.teach + "<h3>資料來源</h3><ol>" + G.src.concat(window.TS_SIM_SRC).map(function (s) { return "<li>" + esc(s) + "</li>"; }).join("") + "</ol>"); };
  $("bGo").onclick = function () { if (ready) { SFX.tap(); start(); } };
  $("bAgain").onclick = function () { start(); }; $("bMenu").onclick = function () { menu(gNo); };
  $("bKid").onclick = function () { kidN = (kidN + 1) % W.KIDS.length; lset("tsSimKid", kidN); if (ready) lobby(); };
  $("tts").onclick = function () { set.tts = !ttsOn(); lset("tsSimSet", set); $("tts").setAttribute("aria-pressed", String(set.tts)); if (set.tts) speak(lastRead); else try { speechSynthesis.cancel(); } catch (e) {} };
  $("snd").onclick = function () { set.snd = !set.snd; lset("tsSimSet", set); $("snd").setAttribute("aria-pressed", String(set.snd)); };
  $("snd").setAttribute("aria-pressed", String(set.snd));
  for (var i = 1; i <= 6; i++) (function (i) { var b = el("button", "pill", "一二三四五六"[i - 1] + "年"); b.type = "button"; b.dataset.g = i; b.setAttribute("aria-label", "一二三四五六"[i - 1] + "年級"); b.onclick = function () { SFX.tap(); menu(i); }; $("gr").appendChild(b); })(i);

  var API = window.TSSIM = { speed: 1, get cur() { return cur; }, get playing() { return playing; }, get items() { return items; }, get frozen() { return frozen; }, step: step, menu: menu, start: start };
  var qg = +(new URLSearchParams(location.search).get("g") || (location.hash.match(/^#g([1-6])$/) || [])[1] || 0); kidN = (+lget("tsSimKid", 0) || 0) % 4;
  menu(qg >= 1 && qg <= 6 ? qg : 1);
  function boot() {
    /* 學生模式：由老師決定年級，不顯示年級選單 */
    var stu = window.CLS_STU || { on: false }; if (stu.on && qg) $("gr").hidden = true;
    function own() { stu = window.CLS_STU || stu; if (!stu.on || !stu.seat || !window.AVATAR) return; AVATAR.enabled(stu.cls).then(function (on) { return on ? AVATAR.get(stu.cls, stu.seat) : null; }).then(function (c) { if (c) { ownCfg = c; $("bKid").hidden = true; if (ready && !playing) lobby(); } }).catch(function () {}); }
    own(); window.addEventListener("cls-seat", own);
    W.init($("cv"), function (p) { $("ldB").style.width = Math.round(p * 100) + "%"; }).then(function () { return document.fonts && document.fonts.ready; }).then(function () { ready = true; $("load").hidden = true; $("bGo").disabled = false; $("bGo").textContent = "開始任務 ▶"; new ResizeObserver(function () { W.size(); }).observe(stage); lobby(); })
      .catch(function (e) { $("load").innerHTML = "<div>3D 畫面載入失敗<br><small>請確認網路後重新整理。如果還是不行，這台裝置可能不支援 3D。<br>" + esc(String(e && e.message || e).slice(0, 120)) + "</small></div>"; });
    requestAnimationFrame(loop);
  }
  setTimeout(boot, 0);
})();
