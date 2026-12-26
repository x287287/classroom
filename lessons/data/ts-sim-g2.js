/* 二年級「路口通關任務」：看標誌選路、停看聽過馬路、小綠人閃爍、轉彎車、走到一半閃了、雙黃線 */
window.TS_SIM[2] = {
  title: "路口通關任務", topic: "號誌、標誌與標線", intro: "你是路口通關員！看懂牌子、看懂小綠人，自己決定什麼時候可以走，通過 6 個情境。",
  teach: "<h3>統整的內容</h3><ul><li>對應二年級教材〈紅綠燈與斑馬線〉：標誌形狀、小綠人號誌、標線、過馬路五步驟。</li><li>課程架構第一學習階段：D-I-2 認識常見的交通標誌、標線與號誌；Ca-I-1 使用行人設施安全通行；B-I-1 遵守交通規則。</li><li><b>小綠人閃爍：</b>依 2026 年 3 月修正的號誌設置規則第 207 條，閃爍時還沒走上斑馬線的人避免跨入，等下一次綠燈；已經在路上的人儘速通過。情境 3 和情境 5 就是這兩種狀況的對照。</li><li>情境 2～4 的號誌和車子是真的在動，每次時間不一樣，學生要自己看時機，不能背答案。建議 15～20 分鐘。</li></ul>",
  src: ["二年級教材〈紅綠燈與斑馬線〉頁尾資料來源（道路交通標誌標線號誌設置規則第 11、12、207 條；道路交通安全規則第 134 條）。"],
  steps: [
    { name: "看牌子選路", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      function near(x, z) { return async function () { await S.cam([x + 1.2, 2.5, z - 3.4], [x, 1.9, z], 1); await S.hold(500); }; }
      await S.task({ q: "三條路都有牌子，要走哪一條？", text: "穿過公園有三條路，每條路口都有一個牌子。", ask: "哪一條路可以給行人走？", right: 1, tip: "藍色圓牌的小人表示「行人專用」；紅圈加斜線是「禁止」；紅邊三角形是「小心」。",
        setup: function () {
          S.fresh(-23, 11.4, [0, 1]); var b = W.batch(); b.box(3.6, .05, 15, -16.3, .17, 20, "#5c6268", .12); b.box(3, .05, 13, -28.6, .17, 21, "#b89f74", -.35); W.add(b.mesh({ cast: false }));
          W.add(W.sign("warn"), -26.2, .15, 16.4, Math.PI); W.add(W.sign("ped"), -24.6, .15, 17.4, Math.PI); W.add(W.sign("ban"), -18.6, .15, 16, Math.PI); [[-28.6, 18.4], [-27.6, 18.6], [-26.8, 18.8]].forEach(function (c) { W.cone(c[0], c[1]); }); W.vehicle("truck", { col: "#c9862b", empty: 1 }).at(-15.6, 25, [.1, -1]); S.cam([-22.6, 3.6, 4.4], [-22.6, 1.1, 17], 0);
        },
        opts: [
          { t: "紅邊三角形的路", at: [-26.3, 1, 15.2], act: async function () { await S.K.walk([[-25.6, 14.6]], 2); return { bad: 1, say: "紅邊三角形是「小心！」前面在施工，不要走進去。", show: near(-26.2, 16.4) }; } },
          { t: "藍色圓牌的路", at: [-22.6, 1, 16.6], act: async function () { S.follow(S.K, [1, 3, -6], [0, .8, 3]); await S.K.walk([[-23, 22]], 2.4); return { ok: 1, say: "藍色圓牌、裡面有小人，是「行人專用」，就是給走路的人走的。" }; } },
          { t: "紅圈加斜線的路", at: [-19.6, 1, 14.8], act: async function () { await S.K.walk([[-19.6, 13.8]], 2.2); return { bad: 1, say: "紅圈加斜線是「禁止」。這條路有大車，禁止行人走。", show: near(-18.6, 16) }; } }
        ] });
    } },
    { name: "停、看、確認、走", run: async function (S) {
      var X = TSX.use(S), W = S.W, L, R;
      await S.task({ q: "怎麼看號誌、看左右，再過馬路？", text: "你走到斑馬線前，先停在路邊。看小綠人，也要看左邊、右邊。", ask: "按按鈕，自己決定順序和時機。", keep: true, fixed: true, r: "綠燈亮，左右都看過，再走", tip: "停下來、看號誌、看左看右、確認車子停好，再走。",
        setup: function () { S.fresh(-7, -5, [0, 1]); L = R = 0; W.signalPlan({ from: "main", main: S.rnd(6, 10), ped: 18 }); W.traffic({ E: 4, W: 4, N: 1 }); S.hud("pm"); X.behind(); },
        next: function () { return !L ? 0 : !R ? 1 : W.sig.pm === "g" && W.sig.npm > 11 ? 2 : -1; },
        opts: [
          { t: "看左邊", em: "👈", act: async function () { await S.glance(1); L = 1; return { more: 1, say: R ? "左右都看過了。看看小綠人，可以走了嗎？" : "左邊看過了，還有右邊。" }; } },
          { t: "看右邊", em: "👉", act: async function () { await S.glance(-1); R = 1; return { more: 1, say: L ? "左右都看過了。看看小綠人，可以走了嗎？" : "右邊看過了，還有左邊。" }; } },
          { t: "走過去", em: "🚶", act: async function () {
            var g = W.sig.pm; if (g === "g" && L && R && W.sig.npm > 8.5) { await X.ahead(); await X.cross(S.K); return { ok: 1, say: "小綠人亮著、左右都看過、車子停好了。過馬路五步驟，你全部做到了！" }; }
            await S.K.walk([[-7, -3.2]], 1.8); var no = g !== "g", C = X.threat(no ? "car" : "scooter", no ? -1.9 : -3.6, -2, [-1, 0]);
            return { bad: 1, w: g === "r" ? "紅燈就走" : g === "f" ? "閃爍才走" : L && R ? "剩下的秒數不夠" : "沒有看左右就走", say: g === "r" ? "小紅人亮著，車子還在開！要停在路邊等。" : g === "f" || (L && R) ? "時間快到了，走不完。等下一次小綠人亮。" : "小綠人亮了，還是要先看左邊、右邊。有些車子沒有停好！", show: X.show(C) };
          } }
        ] });
    } },
    { name: "小綠人開始閃了", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      await S.task({ q: "小綠人在閃，我還站在路邊，怎麼辦？", text: "你走到路口，小綠人正在閃！學校快要打鐘了。", ask: "你要怎麼做？", keep: true, fixed: true, r: "停在路邊，等下一次綠燈", tip: "小綠人閃了、還沒走上斑馬線，就等下一次。",
        setup: function () { S.fresh(-7, -5, [0, 1]); W.signalPlan({ from: "flash", skip: 1, main: 5, ped: 18 }); W.traffic({ E: 4, W: 4 }); S.hud("pm"); X.behind(); },
        next: function () { return W.sig.pm === "g" && W.sig.npm > 11 ? 0 : -1; },
        opts: [
          { t: "走過去", em: "🏃", act: async function () {
            var g = W.sig.pm; if (g === "g" && W.sig.npm > 8.5) { await X.ahead(); await X.cross(S.K); return { ok: 1, say: "你等到新的小綠人，慢慢走過去。遲到一點點沒關係，平安最重要！" }; }
            await S.K.walk([[-7, -2.9]], 3, 1); var C = X.threat("car", -1.6, -2, [-1, 0]); return { bad: 1, w: g === "f" ? "閃爍時衝過去" : "紅燈走過去", say: g === "r" ? "小紅人亮著，不可以走。" : "小綠人閃了，表示時間快到了。走到一半就變紅燈，車子要開了！", show: X.show(C) }; } },
          { t: "停在路邊等", em: "✋", act: async function () { await S.wait(2); var g = W.sig.pm; return { more: 1, say: g === "g" ? "新的小綠人亮了！現在可以走嗎？" : g === "f" ? "好，先不要走。" : "變成小紅人了。還好你沒有衝！繼續等。" }; } }
        ] });
    } },
    { name: "綠燈，可是有車要轉彎", run: async function (S) {
      var X = TSX.use(S), W = S.W, A, B, st;
      await S.task({ q: "小綠人亮了，可是有車子正在轉彎，怎麼辦？", text: "小綠人亮了！可是旁邊有車子要轉彎，會經過斑馬線。", ask: "什麼時候可以走？", keep: true, fixed: true, r: "等轉彎的車停下來、司機請你先走，再走", tip: "綠燈也要看轉彎的車。等車子停下來，和司機互相看到，再走。",
        setup: function () {
          S.fresh(-7, -5, [0, 1]); st = 0; W.signalSet({ main: "r", side: "g", pm: "g", ps: "r", npm: 40 }); W.traffic({ E: 2, W: 1 }); S.hud("pm"); S.cam([-10.6, 4.8, -11.4], [-4.9, .3, -2.6], 0);
          A = W.vehicle("car", { col: "#e4e6e2" }).at(-1.75, -13, [0, 1]); A.blink = "R"; B = W.vehicle("taxi").at(-1.75, -21, [0, 1]); B.blink = "R";
          A.go([[-1.75, -7], [-2.5, -4.2], [-5, -2.3], [-10, -2], [-60, -2]], 5.4);
          S.wait(1.6).then(function () { return B.go([[-1.75, -8], [-1.95, -4.6], [-2.7, -3.1]], 5, { stop: 1 }); }).then(function () { return S.wait(.7); }).then(function () { st = 1; S.bub(B, 1.9, "司機揮手：請先走"); });
        },
        next: function () { return st ? 0 : -1; },
        opts: [
          { t: "走過去", em: "🚶", act: async function () {
            if (st) { S.K.once("Waving"); await S.wait(.9); S.unbub(); await X.ahead(); await X.cross(S.K); return { ok: 1, say: "車子停好，司機也看到你了，這時候才走。記得揮揮手！" }; }
            await S.K.walk([[-7, -3]], 1.8); var C = X.threat("car", -2.4, -2.5, [-1, .1], { col: "#e4e6e2" }); A.g.visible = B.g.visible = false; C.blink = "R"; return { bad: 1, w: "車子還在轉彎就走了", say: "綠燈的時候，轉彎的車也會開過來。車子還沒停，不要走！", show: X.show(C) }; } },
          { t: "先等車子", em: "✋", act: async function () { await S.wait(1.5, function () { return st; }); return { more: 1, say: st ? "車子停下來了，司機在揮手。" : "好，看著轉彎的車，等它停下來。" }; } }
        ] });
    } },
    { name: "走到一半，小綠人閃了", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      function bad(z, say, w) { return async function () { if (z != null) await S.K.walk([[-7, z]], 2.6, 1); var C = X.threat("car", z == null ? -12.4 : -1.7, z == null ? 2 : -2, [z == null ? 1 : -1, 0]); return { bad: 1, say: say, show: X.show(C, [-12, 4, -6.5], [-6.6, .6, z || 0]) }; }; }
      await S.task({ q: "走到一半，小綠人開始閃，怎麼辦？", text: "你已經走到斑馬線中間了，小綠人開始閃。", ask: "你要怎麼做？", right: 0, tip: "已經走在路上，就快快走到對面，不停、不回頭。",
        setup: function () { S.fresh(-7, .4, [0, 1]); W.signalSet({ main: "r", side: "g", pm: "f", npm: 9 }); S.tick = function () { if (W.sig.npm < 5) W.sig.npm = 5; }; W.traffic({ E: 3, W: 3 }); S.hud("pm"); S.cam([-12.4, 3.7, -5.6], [-6.2, .6, 1.4], 0); },
        intro: async function () { S.K.at(-7, -3, [0, 1]); W.signalSet({ main: "r", side: "g", pm: "g", npm: 10.6 }); await S.K.walk([[-7, .4]], 1.8); W.sig.pm = "f"; W.sig.npm = 6; },
        opts: [
          { t: "繼續走到對面", em: "🚶", act: async function () { await S.K.walk([[-7, 5.6]], 2.3); return { ok: 1, say: "已經走一半了，就看著前面，快快走到對面。" }; } },
          { t: "趕快跑回去", em: "↩️", act: bad(-2.3, "跑回去要再走一次，會在馬路上待更久，車子快要開了。") },
          { t: "站在中間不動", em: "🧍", act: bad(null, "停在馬路中間，兩邊的車子等一下都會開過來。") }
        ] });
    } },
    { name: "同學在對面叫我", run: async function (S) {
      var X = TSX.use(S), W = S.W, f;
      await S.task({ q: "同學在馬路對面叫你，要從哪裡過去？", text: "同學在對面揮手：「快過來！」中間是畫了雙黃線的馬路。", ask: "要從哪裡過去？", right: 2, tip: "畫了雙黃線的地方不可以穿越馬路，要走到斑馬線。",
        setup: function () { S.fresh(-24, -5.2, [0, 1]); f = W.person({ cfg: W.KIDS[1], h: 1.23, x: -24, z: 5.6, face: [0, -1] }); f.act("Waving"); S.bub(f, 1.6, "快過來！"); W.signalPlan({ from: "main", main: 30 }); W.traffic({ E: 4, W: 4 }); S.cam([-34, 9.4, -5], [-17.5, 0, .2], 0); },
        opts: [
          { t: "直接穿過雙黃線", at: [-24, .8, 0], act: async function () { await S.K.walk([[-24, -3]], 2.2); var C = X.threat("car", -18.6, -2, [-1, 0]); return { bad: 1, say: "雙黃線的馬路車子多、開得快，司機想不到有人會走出來。不可以從這裡過！", show: X.show(C, [-29, 3.6, 2.4]) }; } },
          { t: "從等紅燈的車子中間", at: [-12.5, .8, 0], act: async function () { await S.K.walk([[-14, -5.2], [-12.6, -3]], 3.4, 1); var C = X.threat("scooter", -8.6, -2.6, [-1, 0]); return { bad: 1, say: "車子中間會有機車鑽出來，而且車子隨時會開動。", show: X.show(C, [-18, 3.6, 2.4]) }; } },
          { t: "走到斑馬線", at: [-7, .9, -3.6], act: async function () { S.unbub(); S.follow(S.K, [-6, 3.8, 6.5], [2.5, .5, 0]); await S.K.walk([[-8, -5.3], [-7, -5]], 4.8, 1); S.K.face([0, 1]); return { ok: 1, say: "請同學等一下，走到斑馬線、看號誌再過去。你通關了！" }; } }
        ] });
    } }
  ]
};
