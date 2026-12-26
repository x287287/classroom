/* 六年級「安全路線指揮官」：規劃路線、停車場出入口、沒有號誌的斑馬線、陪阿嬤過馬路、遇到事故、打 119 */
window.TS_SIM[6] = {
  title: "安全路線指揮官", topic: "路線規劃與事故應變", intro: "你是上學隊的隊長：規劃路線、判斷看不見的危險、照顧走得慢的人，還要冷靜處理一場交通事故。",
  kid: {}, teach: "<h3>統整的內容</h3><ul><li>對應六年級教材〈安全路線與事故應變〉：路權、看見危險、上學路線、事故應變與通報。</li><li>課程架構第三學習階段：D-III-1 通行路權與道路交通規則；A-III-3 弱勢用路人的行為特性；D-III-3 規劃安全的上放學路線與方式；E-III-1 發生交通事故的處理方法與通報協助方式。</li><li><b>情境 3</b> 是常見的危險：近的車停下來讓你，另一個車道的車卻沒看到你。行人有路權，也要每一個車道都確認。</li><li><b>情境 6</b> 只在遊戲裡練習對話，不會真的撥電話。請提醒學生：真的有人受傷才打 119，不可以打來玩。</li><li>路線、店名、路名都是虛構的。延伸討論：你家到學校的路上，哪裡有「看不見的危險」？（請學生不要標出住家位置。）建議 20 分鐘。</li></ul>",
  src: ["六年級教材〈安全路線與事故應變〉頁尾資料來源（道路交通安全規則第 103、133、134 條；事故處理與 119 通報）。"],
  steps: [
    { name: "規劃上學路線", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      function line(p, c) { var r = W.ribbon(c, 1.1); for (var i = 1; i < p.length; i++) { var a = p[i - 1], b = p[i], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1])); for (var k = 0; k <= n; k++) r.add(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n); } }
      await S.task({ q: "三條上學路線，哪一條最安全？", text: "從空中看地圖：藍點是出發點，學校在右下角。紅線 A 最近，綠線 B 最遠，橘線 C 經過工地。", ask: "選哪一條路線？", right: 1, tip: "先看有沒有人行道和斑馬線，再看會不會經過大車進出的地方。安全比快重要。",
        setup: function () {
          S.fresh(-40, -5.7, [1, 0]); W.scene.fog.near = 120; W.scene.fog.far = 260; line([[-40, -5.4], [-27, -4.6], [-20, 5.6], [-3, 5.4], [4, 5.4], [21, 5.4], [21, 9]], "#d63a30"); line([[-40, -6.6], [-7, -6.6], [-7, 6.8], [21.8, 6.8], [21.8, 9]], "#1f9d57"); line([[-40, -8.6], [-9, -7.7], [16, -7], [23, -5], [23, 9]], "#ee8b1c");
          W.vehicle("truck", { col: "#c9862b" }).at(15, -3.4, [-.9, .5]); for (var i = 0; i < 6; i++) W.cone(11 + i * 1.6, -5.2); [-28.5, -22.8].forEach(function (x) { W.vehicle("car").at(x, -3, [-1, 0]); }); W.signalPlan({ from: "main" });
          W.add(W.batch().cyl(1.3, 1.3, .3, 0, 0, 0, "#1D5FB8", 24).mesh(), -40, .5, -6.4); S.cam([-8.5, 58, 36], [-8.5, 0, 1.6], 0); S.bub(W.V(-40, 0, -6.4), 2.6, "出發"); S.bub(W.V(21, 0, 9), 2.6, "學校");
        },
        opts: [
          { t: "紅線：直接穿過馬路，最近", at: [-23.4, 1, .6], act: async function () { S.unbub(); return { bad: 1, say: "這條路要穿過雙黃線，路邊還停滿了車，司機看不到你。附近就有斑馬線，不可以直接穿越。", show: async function () { S.K.at(-25.6, -4.4, [.4, 1]); await S.cam([-33, 6, 4], [-24, .4, -1.4], 1.6); await S.hold(700); } }; } },
          { t: "綠線：走騎樓和斑馬線", at: [-7, 1, 6], act: async function () { S.unbub(); S.K.at(-9, -5.8, [1, .4]); await S.cam([-15, 6.4, 8.4], [-6.4, .4, -1], 1.6); S.K.walk([[-7, -5]], 1.7); await S.wait(1.4); return { ok: 1, say: "全程走騎樓、人行道，在有號誌的斑馬線過馬路。多走幾分鐘，但是每一段都安全。" }; } },
          { t: "橘線：經過工地，再穿越馬路", at: [9, 1, -7.4], act: async function () { S.unbub(); return { bad: 1, say: "工地有大車進出，司機的死角很大；校門口那一段也沒有斑馬線可以走。", show: async function () { S.K.at(19.5, -6, [-1, .2]); await S.cam([24, 6, 5], [15.6, .5, -4.4], 1.6); await S.hold(700); } }; } }
        ] });
    } },
    { name: "停車場的出口", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, st, t, all;
      await S.task({ q: "經過停車場出口，有車倒出來，怎麼辦？", text: "人行道旁邊是停車場的出口。嗶、嗶……", ask: "看清楚，再決定什麼時候走。", keep: true, fixed: true, r: "停下來，等車子離開人行道再走", tip: "經過停車場、加油站的出入口，先停下來看有沒有車。",
        setup: function () { S.fresh(-13.4, -5.8, [1, 0]); st = 0; t = 0; C = W.vehicle("car", { col: "#8a8f95" }).at(-9.6, -13.2, [0, -1]); C.blink = "H"; var bd = W.board("停車場出口", 1.9, .5, { bg: "#1D5FB8", edge: "#fff", two: 1 }); bd.position.set(-7.2, 2.5, -9.4); W.dyn.add(bd); W.add(W.batch().cyl(.05, .05, 2.7, 0, 1.35, 0, "#8b9499", 8).mesh(), -7.2, .1, -9.5); S.tick = function (dt) { t += dt; if (t > .8 && st < 2) { t = 0; S.sfx.beep(); } }; W.traffic({ E: 2 }); S.wait(S.rnd(1.2, 2.6)).then(function () { st = 1; return C.back(10.6, 1.7); }).then(function () { C.blink = "L"; return S.wait(.4); }).then(function () { S.wait(1.5).then(function () { st = 2; C.blink = null; }); return C.go([[-10.4, -3.1], [-14, -2.2], [-75, -2]], 5); }); S.cam([-15.4, 4.3, 1.6], [-10.4, .5, -7.4], 0); },
        next: function () { return st === 2 ? 0 : -1; },
        opts: [
          { t: "走過去", em: "🚶", act: async function () { if (st === 2) { await S.K.walk([[-6.4, -5.7]], 1.9); return { ok: 1, say: "你等車子完全離開才走。出入口沒有紅綠燈，要自己停下來看。" }; } await S.K.walk([[-11.2, -5.8]], 1.9); C.rev = null; var p = C.g.position; if (p.z < -9.4) C.at(p.x, -9.4, [0, -1]); if (p.z > -8.4) C.at(p.x, -8.6, [0, -1]); C.brake(true); return { bad: 1, w: "車子還在倒車就走過去", say: "倒車的時候，司機很難看到後面和旁邊的人。你走過去，他可能完全不知道！", show: async function () { await S.cam([-14.6, 3, -1.6], [-10, .8, -7], .9); await S.hold(800); C.g.visible = true; var e = C.eye(); if (C.bust) C.bust.visible = false; C.g.visible = false; S._dr = C; await S.cam([e.x, e.y, e.z], [-10.4, .8, -4], 1); S.view("司機回頭看到的畫面", 1); await S.hold(500); } }; } },
          { t: "停下來看", em: "✋", act: async function () { await S.wait(1.6, function () { return st === 2; }); return { more: 1, say: st === 2 ? "車子開走了，出口也沒有其他車。" : "有車子正在倒出來，等它離開人行道。" }; } }
        ] });
    } },
    { name: "沒有紅綠燈的斑馬線", run: async function (S) {
      var X = TSX.use(S), W = S.W, n;
      await S.task({ q: "近的車停了，另一個車道的車還在開，可以走嗎？", text: "這條斑馬線沒有紅綠燈。行人可以先走，但是要確定每一台車都看到你。", ask: "怎麼過馬路？", keep: true, fixed: true, r: "兩個方向的車都停下來，再走", tip: "有路權也要確認。每一個車道的車都停下來，才走。",
        setup: function () { S.fresh(-26, -4.9, [0, 1]); W.signalSet({ off: 1 }); X.zebra(-26); n = 0; W.traffic({ E: 5, W: 5 }); S.cam([-32, 4.4, 4.4], [-25.4, .6, -2.4], 0); },
        next: function () { return n < 2 ? 0 : 1; },
        opts: [
          { t: "舉手，看著司機", em: "🙋", act: async function () { S.K.once("Waving"); if (n === 0) { await S.glance(1, 900); W.lanes.W.hold = 23.4; await S.wait(5, function () { return !W.laneBusy("W", 25, 22); }); n = 1; return { more: 1, say: "左邊過來的車停下來了。馬路上還有另一個車道……" }; } if (n === 1) { await S.glance(-1, 900); W.lanes.E.hold = -28.6; await S.wait(6, function () { return !W.laneBusy("E", -26, 24); }); n = 2; return { more: 1, say: "右邊過來的車也停下來了。" }; } return { more: 1, say: "兩邊的車都停好了。" }; } },
          { t: "走過去", em: "🚶", act: async function () { if (n === 2) { await S.cam([-32, 3.9, 8], [-25.8, .6, 1.6], 1); await S.K.walk([[-26, 5.6]], 2); return { ok: 1, say: "兩個方向的車都停好、司機也看到你了，這時候才走。記得向司機點頭道謝。" }; } await S.K.walk([[-26, n ? .5 : -3]], 2.2); var C = n ? X.threat("car", -31.4, 2, [1, 0]) : X.threat("car", -20.6, -2, [-1, 0]); return { bad: 1, w: n ? "只有一邊的車停下來就走" : "車子還沒停就走", say: n ? "近的車停了，可是另一個車道的司機沒有看到你！每一個車道都要確認。" : "車子都還在開。先舉手，讓司機看到你。", show: X.show(C, n ? [-20.5, 3.6, -3.4] : [-31, 3.4, 1.8]) }; } }
        ] });
    } },
    { name: "走得比較慢的阿嬤", run: async function (S) {
      var X = TSX.use(S), W = S.W, G;
      await S.task({ q: "綠燈快結束了，阿嬤才要過馬路，怎麼辦？", text: "小綠人只剩幾秒，一位阿嬤拿著東西，正要走上斑馬線。", ask: "你要怎麼做？", right: 2, tip: "長輩走得慢。秒數不夠時，陪他等下一次綠燈。",
        setup: function () { S.fresh(-7.8, -5.2, [.3, 1]); G = W.person({ cfg: Object.assign({}, W.CFG.gma, { back: "箭袋" }), h: 1.52, x: -6.3, z: -5, face: [0, 1] }); W.signalSet({ main: "r", side: "g", pm: "g", npm: 13 }); S.tick = function () { if (W.sig.pm === "g" && W.sig.npm < 6) W.sig.pm = "f"; if (W.sig.pm === "f" && W.sig.npm < 4) W.sig.npm = 4; }; W.traffic({ E: 3, W: 3 }); S.hud("pm"); X.behind(); },
        opts: [
          { t: "催阿嬤快一點，一起衝過去", em: "🏃", act: async function () { G.walk([[-6.3, -1.6]], 1.6); await S.K.walk([[-7.6, -1.2]], 1.9); var C = X.threat("car", -1, -2, [-1, 0]); return { bad: 1, say: "阿嬤走不快，走到一半就變紅燈了，還可能跌倒。", show: X.show(C, [-12.4, 3.8, -5.6]) }; } },
          { t: "自己先跑過去", em: "💨", act: async function () { G.walk([[-6.3, -2.4]], .9); await S.K.walk([[-7.6, 2.4]], 3.6, 1); var C = X.threat("car", -1.2, -2, [-1, 0]); return { bad: 1, say: "你過去了，可是阿嬤還在馬路上，秒數不夠了！", show: X.show(C, [-12.4, 3.8, -5.6], [-6.4, .8, -2], null, G) }; } },
          { t: "請她一起等下一次綠燈", em: "🤝", act: async function () { S.K.look(G); G.look(S.K); S.bub(S.K, 1.6, "阿嬤，我陪您等下一次"); await S.wait(2.4); S.unbub(); S.tick = null; W.signalPlan({ from: "main", main: 2.5, ped: 26 }); S.K.face([0, 1]); G.face([0, 1]); await S.until(function () { return W.sig.pm === "g" && !W.laneBusy("W", 2, 14); }, 14); X.ahead(); S.K.walk([[-7.8, 5.4]], 1.25); G.walk([[-6.3, 5.4]], 1.2); await S.wait(4.5); return { ok: 1, say: "新的綠燈秒數夠，你陪她慢慢走。照顧走得慢的人，是真正的隊長！" }; } }
        ] });
    } },
    { name: "發生事故了", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      window.TS_G6_ACC = function () {
        S.fresh(-20.4, -5.4, [-1, .8]); var M = W.vehicle("scooter", { empty: 1 }); M.at(-25.6, -1.7, [-1, .3]); M.g.rotation.z = 1.35; M.g.position.y = .24; var H = W.person({ cfg: W.CFG.hurt, h: 1.68, x: -23.9, z: -1.9, face: [.7, -.6] }); H.act("Sit_Floor_Idle"); var C = W.vehicle("car", { col: "#e4e6e2" }).at(-17.6, -2, [-1, 0]); C.blink = "H"; var D = W.person({ cfg: W.CFG.dad, h: 1.7, x: -28.4, z: -6.4, face: [1, .6] }); W.traffic({ E: 3 });
        var s = W.board("幸福路 25 號", 1.5, .42, { bg: "#1f6b4a", edge: "#fff", two: 1 }); s.position.set(-21.6, 2.5, -4.5); W.dyn.add(s); W.add(W.batch().cyl(.05, .05, 2.7, 0, 1.35, 0, "#8b9499", 8).mesh(), -21.6, .1, -4.56); return { H: H, D: D };
      };
      var A;
      await S.task({ q: "看到機車跌倒、有人受傷，第一步做什麼？", text: "一台機車在你前面滑倒，騎士坐在馬路上，腳受傷了。", ask: "你第一步要做什麼？", right: 1, tip: "先保護自己，站在安全的地方，再找大人幫忙。",
        setup: function () { A = TS_G6_ACC(); S.cam([-17, 4.6, 3.6], [-23.6, .7, -3.4], 0); },
        opts: [
          { t: "跑到馬路上扶他起來", em: "🏃", act: async function () { await S.K.walk([[-22.8, -3.6], [-23, -2.6]], 3.4, 1); var C = X.threat("scooter", -17.2, -.4, [-1, 0]); return { bad: 1, say: "馬路上還有車子，你衝出去也會受傷。而且隨便移動受傷的人，可能讓他傷得更重。", show: X.show(C, [-28, 3.2, 1.6]) }; } },
          { t: "站在人行道，大聲請大人幫忙", em: "📣", act: async function () { S.K.face([-1, -.1]); S.bub(S.K, 1.7, "有人受傷了，請幫忙！"); S.K.once("Waving"); await S.wait(1.4); await A.D.walk([[-23.6, -5.4]], 3.2, 1); A.D.face([0, 1]); await S.wait(.6); return { ok: 1, say: "先讓自己安全，再找大人一起處理。附近的叔叔過來幫忙了，請你打電話。" }; } },
          { t: "拿手機錄影，傳給同學看", em: "📱", act: async function () { return { bad: 1, h: "再想一想", say: "錄影上傳幫不了他，也不尊重受傷的人。現在最重要的是找人幫忙。" }; } }
        ] });
    } },
    { name: "打 119", n: 3, run: async function (S) {
      var W = S.W, log = [["them", "119，您好，請問發生什麼事？"]];
      function ph() { return '<div class="phone"><div class="no119">119</div>' + log.slice(-2).map(function (l) { return '<p class="' + l[0] + '">' + l[1] + "</p>"; }).join("") + "</div>"; }
      function setup() { var A = TS_G6_ACC(); A.D.at(-23.4, -5.2, [-.1, 1]); S.K.at(-20.6, -5.6, [-.8, 1]); S.cam([-20.5, 3.6, 5.4], [-23.2, 2.1, -6], 0); }
      function good(t, say) { return async function () { log.push(["me", t]); document.getElementById("extra").innerHTML = ph(); return { ok: 1, say: say }; }; }
      function no(say) { return async function () { return { bad: 1, h: "再想一想", say: say }; }; }
      await S.task({ q: "打 119：發生什麼事？", ask: "你要怎麼回答？", extra: ph(), setup: setup, right: 0, tip: "先說發生什麼事、有沒有人受傷。", opts: [
        { t: "有人騎機車跌倒，腳受傷了，需要救護車。", act: good("有人騎機車跌倒，腳受傷了，需要救護車。", "一句話就說清楚：發生什麼事、誰受傷、需要什麼。") },
        { t: "快點來！快點來！", act: no("對方不知道發生什麼事，也不知道要派什麼車來。先深呼吸，說清楚。") },
        { t: "你們猜猜看！", act: no("119 是救命的電話，不可以開玩笑。會讓真正需要的人等更久。") }] });
      log.push(["them", "請問地點在哪裡？附近有什麼明顯的東西？"]);
      await S.task({ q: "打 119：地點在哪裡？", text: "看看 3D 畫面裡的路牌和招牌。", ask: "你要怎麼說地點？", extra: ph(), setup: setup, right: 1, tip: "說出路名、門牌和旁邊的店家，救護車才找得到。", opts: [
        { t: "在我每天上學會經過的地方。", act: no("對方不知道你每天走哪裡。要找路牌、門牌、店家招牌。") },
        { t: "幸福路 25 號，小樹書局前面。", act: good("幸福路 25 號，小樹書局前面。", "路名、門牌加上店家，救護車馬上知道要去哪裡。") },
        { t: "在馬路上，旁邊有很多車。", act: no("到處都有馬路和車子，這樣找不到。要說路名和明顯的地標。") }] });
      log.push(["them", "收到，救護車出發了。請不要移動傷者，也先不要掛電話。"]);
      await S.task({ q: "打 119：等救護車的時候要做什麼？", ask: "接下來要怎麼做？", extra: ph(), setup: setup, right: 2, tip: "不移動傷者，站在安全的地方等，對方說可以掛再掛電話。", opts: [
        { t: "先掛掉，趕快去上學。", act: no("對方可能還要問你問題，或教你怎麼幫忙。等他說可以掛再掛。") },
        { t: "把傷者拉到旁邊的椅子上。", act: no("移動傷者可能讓他傷得更重。除非現場還有立即的危險，否則交給救護人員。") },
        { t: "好，我和大人站在人行道上等，不會移動他。", act: good("好，我和大人站在人行道上等，不會移動他。", "先保護自己、找大人、說清楚、安全等待。你是最可靠的安全隊長！") }] });
    } }
  ]
};
