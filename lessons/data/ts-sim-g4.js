/* 四年級「小小乘客出任務」：坐哪裡、安全帶、車窗、從哪邊下車、兩段式開門、等公車、站穩 */
window.TS_SIM[4] = {
  title: "小小乘客出任務", topic: "安全乘車", intro: "先坐媽媽的車到學校，再搭公車去校外教學。從上車到下車，7 個情境都要自己決定！",
  teach: "<h3>統整的內容</h3><ul><li>對應四年級教材〈安全乘車小高手〉：坐後座、安全帶位置、車上好習慣、兩段式開車門、搭公車。</li><li>課程架構第二學習階段：Cb-II-1 了解公共交通工具的特性與安全搭乘方法；B-II-2 了解乘客的責任；A-II-2 了解使用交通工具的潛在危險。</li><li><b>情境 5 兩段式開門</b>是即時操作：後面的機車真的會騎過來，每次時間不同。完整流程是「回頭看 → 開一點點 → 再看一次 → 打開下車」。做完可以用教室的門和椅子實際演練一次。</li><li>開車門依道路交通安全規則第 112 條：停妥後才開門，注意行人和其他車輛，確認安全再打開。</li><li>各家的交通方式不同，請不要調查誰家有車。重點是「坐任何人的車都要做到」。建議 20 分鐘。</li></ul>",
  src: ["四年級教材〈安全乘車小高手〉頁尾資料來源（小型車附載幼童安全乘坐實施及宣導辦法、道路交通安全規則第 112 條）。"],
  steps: [
    { name: "我要坐哪裡", run: async function (S) {
      var X = TSX.use(S), W = S.W, C;
      function L(x, z) { var o = { g: null }; return [-20 - z, 1.25, -2.7 + x]; }
      await S.task({ q: "坐媽媽的車，要坐哪個位置？", text: "媽媽開車載你去學校。（為了看清楚車內，車頂先拿掉了。）", ask: "你要坐哪裡？", right: 1, tip: "12 歲以下的小朋友坐後座，一人一個位子。",
        setup: function () { S.fresh(-18.4, -5, [-.4, 1], { back: null }); C = W.vehicle("car", { open: 1, col: "#3E7CB1" }).at(-20, -2.7, [-1, 0]); W.traffic({ E: 2 }); S.cam([-15.6, 5, .3], [-19.7, .6, -3], 0); },
        opts: [
          { t: "副駕駛座（前座）", at: L(-.4, .05), act: async function () { X.sit(S.K, C, -.4, .8, 0); await S.hold(900); return { bad: 1, say: "前座的安全氣囊是照大人的身體設計的，撞車時彈出來可能會打傷小朋友的頭和脖子。", show: async function () { await S.cam([-23.4, 2, -4.4], [-20.2, 1.1, -2.9], 1); await S.hold(500); } }; } },
          { t: "後座的位子", at: L(-.4, -1.15), act: async function () { X.sit(S.K, C, -.4, .8, -1.05); await S.hold(900); return { ok: 1, say: "後座離前面的撞擊比較遠，比較安全。" }; } },
          { t: "站在前座後面跟媽媽聊天", at: L(.05, -.62), act: async function () { C.g.add(S.K.root); S.K.root.position.set(0, .5, -.62); S.K.aim = null; S.K.root.rotation.y = 0; S.K.fixY = 1; await S.hold(900); return { bad: 1, say: "站著沒有東西保護你。媽媽一煞車，你就會往前飛出去。", show: async function () { await S.cam([-23.4, 2.4, -.4], [-20.2, 1.1, -2.7], 1); await S.hold(500); } }; } }
        ] });
    } },
    { name: "安全帶繫對了嗎", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, P = "../assets/figures/still/belt";
      await S.task({ q: "哪一種安全帶繫法才對？", text: "坐好了，拉出安全帶扣好。仔細看圖，兩條帶子經過哪裡？", ask: "哪一種繫法才對？", right: 2, tip: "肩帶過肩膀中間和胸口，腰帶放在大腿上。勒到脖子要請家人加增高座墊。",
        setup: function () { S.fresh(-18, -5, [0, 1], { back: null }); C = W.vehicle("car", { open: 1, col: "#3E7CB1" }).at(-20, -2.7, [-1, 0]); X.sit(S.K, C, -.4, .8, -1.05); S.cam([-21.3, 3, -4.7], [-19.1, 1.05, -3.05], 0); },
        opts: [
          { t: "上面勒到脖子，下面壓住肚子", img: P + "11.webp", act: async function () { return { bad: 1, say: "撞車時，帶子會勒傷脖子和肚子。如果安全帶勒到脖子，請家人幫你加增高座墊。" }; } },
          { t: "上面夾在手臂下面", img: P + "32.webp", act: async function () { return { bad: 1, say: "夾在手臂下，撞車時肩膀沒有被拉住，上半身會往前撞。" }; } },
          { t: "上面過肩膀中間，下面在大腿上", img: P + "22.webp", act: async function () { W.belt(S.K); await S.hold(900); return { ok: 1, say: "肩帶過肩膀中間和胸口，腰帶低低的放在大腿上，才保護得到你。" }; } }
        ] });
    } },
    { name: "路上看到同學", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, pal;
      await S.task({ q: "車子開動了，看到同學在路邊，怎麼打招呼？", text: "車子開在路上，你看到同學走在人行道上。", ask: "你要怎麼做？", right: 1, tip: "車子開動時，坐好、繫好安全帶，頭和手不伸出窗外。",
        setup: function () { S.fresh(0, 0, [0, 1], { back: null }); C = W.vehicle("car", { open: 1, col: "#3E7CB1" }).at(-11, -2, [-1, 0]); X.sit(S.K, C, -.4, .8, -1.05); W.belt(S.K); [-21, -33, -45].forEach(function (x, i) { pal = W.person({ cfg: W.KIDS[i + 1], h: 1.3, x: x, z: -5.3, face: [.7, 1] }); pal.act("Waving"); }); S.follow(C, [5.4, 3.7, 2.6], [-2.6, .8, -.9]); C.v = 5; S.tick = function () { if (!C.run) C.go([[C.F.x - 34, -2]], 5); if (C.g.position.x < -48) { C.run = null; C.at(-11, -2, [-1, 0]); } }; W.traffic({ E: 3 }); },
        opts: [
          { t: "解開安全帶，把頭和手伸出去", em: "🙋", act: async function () { S.K.wear("belt", null); S.K.root.position.x = -.78; S.K.root.position.y += .22; S.K.root.rotation.y = -1; S.K.act("Waving"); await S.wait(.7); var p = C.g.position, T = X.threat("scooter", p.x + 4.2, -3.35, [-1, 0]); return { bad: 1, say: "旁邊的機車、路樹、電線桿都可能打到伸出去的頭和手。解開安全帶更危險！", show: async function () { await S.cam([p.x - 4, 2.4, -6], [p.x + .8, 1, -3], .9); await S.hold(900); await S.driver(T, { x: p.x, y: 1.3, z: -3.1 }, 1, "後面騎士看到的畫面"); } }; } },
          { t: "坐好，在車裡揮揮手", em: "👋", act: async function () { S.bub(S.K, 1.2, "學校見！"); await S.wait(2.2); return { ok: 1, say: "坐好、不解開安全帶，一樣可以打招呼。到學校再聊天！" }; } },
          { t: "大叫：「媽媽快停車！」", em: "📢", act: async function () { C.brake(true); S.bub(C, 1.9, "啊！嚇我一跳！"); var p = C.g.position, T = X.threat("car", p.x + 6.2, -2, [-1, 0]); return { bad: 1, say: "突然大叫會讓開車的人分心，緊急煞車時後面的車可能撞上來。", show: X.show(T, [p.x - 5, 3.4, 2.6], [p.x + 2, .8, -2]) }; } }
        ] });
    } },
    { name: "從哪一邊下車", run: async function (S) {
      var X = TSX.use(S), W = S.W, C;
      await S.task({ q: "到學校了，要從車子的哪一邊下車？", text: "車子靠路邊停好了。一邊是車道，一邊是人行道。", ask: "要從哪一邊的車門下車？", right: 1, tip: "從靠人行道的那一邊下車。",
        setup: function () { S.fresh(0, 0, [0, 1], { back: null }); C = W.vehicle("car", { open: 1, col: "#3E7CB1" }).at(17, 3.0, [1, 0]); X.sit(S.K, C, 0, .8, -1.05); W.belt(S.K); W.traffic({ E: 2, W: 3 }); W.lanes.E.cars.forEach(function (c) { c.s = -40; }); W.lanes.E.hold = 5; S.cam([11.4, 5.2, 3.4], [16.6, .5, 3.1], 0); },
        opts: [
          { t: "靠車道的左邊", at: [15.6, 1, 1.4], act: async function () { X.leave(S.K, 16, 1.65, [0, -1]); await S.hold(400); var T = X.threat("scooter", 10.6, 1.5, [1, 0]); return { bad: 1, say: "左邊是車道，後面的車子一直開過來。一開門、一下車就很危險！", show: X.show(T, [21, 3.2, -1.4], [15.4, .8, 1.8], "後面騎士看到的畫面") }; } },
          { t: "靠人行道的右邊", at: [15.6, 1, 4.8], act: async function () { X.leave(S.K, 16, 4.5, [0, 1]); await S.K.walk([[16, 5.6]], 1.7); return { ok: 1, say: "右邊就是人行道，下車馬上就安全了。不過，開門前還有一件事要做……" }; } }
        ] });
    } },
    { name: "兩段式開車門", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, riders, looked, crack, t0;
      function near() { return riders.some(function (r) { return r.g.position.x > -4 && r.g.position.x < 18.5; }); }
      function rider(x) { var r = W.vehicle("scooter", { helm: "#f2c230" }).at(x, 3.62, [1, 0]); r.v = 5.5; r.go([[70, 3.62]], 5.5, { from: 5.5 }); riders.push(r); }
      function oops(w, say) { return async function () { return null; }, (function () { C.openDoor(1); var T = X.threat("scooter", 12, 3.62, [1, 0], { helm: "#f2c230" }); riders.forEach(function (r) { r.g.visible = Math.abs(r.g.position.x - 12) > 4; }); return { bad: 1, w: w, say: say, show: async function () { await S.hold(400); await S.cam([20.6, 2.6, 7], [15.4, .8, 3.4], .9); await S.hold(800); await S.driver(T, { x: 16.6, y: .9, z: 3.6 }, 1, "騎士看到的畫面：車門突然打開！"); } }; })(); }
      await S.task({ q: "怎麼打開車門下車才安全？", text: "你坐在後座，要從右邊下車。後面會有機車騎過來喔！", ask: "用「兩段式開門」下車。", keep: true, fixed: true, r: "回頭看 → 開一點點 → 再看一次 → 打開下車", tip: "回頭看、開一點點、再看一次、確定沒有車才打開。",
        setup: function () { S.fresh(0, 0, [0, 1], { back: null }); riders = []; looked = crack = 0; C = W.vehicle("car", { open: 1, door: "R", col: "#3E7CB1" }).at(17, 2.15, [1, 0]); X.sit(S.K, C, -.4, .8, -1.05); W.belt(S.K); W.traffic({ W: 3 }); rider(-8 - S.rnd(0, 6)); S.cam([22.6, 4.3, 7.4], [14.6, .5, 3.2], 0); },
        next: function () { return near() ? -1 : looked ? (crack ? 2 : 1) : 0; },
        opts: [
          { t: "回頭看後面", em: "👀", act: async function () { var p = W.cam.position.toArray(), l = W.look().toArray(); await S.cam([16.2, 1.75, 3.25], [2, .9, 3.5], .5); S.view("回頭看後面"); await S.hold(1300); S.view(null); var n = near(); await S.cam(p, l, .5); n = n || near(); looked = n ? 0 : 1; return { more: 1, say: n ? "有機車騎過來！先不要開門，等它過去，再看一次。" : crack ? "後面沒有車了，可以打開下車。" : "後面沒有車，可以先開一點點。" }; } },
          { t: "門開一點點", em: "🚪", act: async function () { if (near()) return oops("後面有車還開門", "後面有機車正在靠近，門一打開，騎士會撞上來！"); if (!looked) return oops("沒有回頭看就開門", "還沒回頭看就開門，你不知道後面有沒有車！"); if (!crack) { crack = 1; looked = 0; C.openDoor(.22); rider(-9 - S.rnd(0, 3)); await S.wait(1); } return { more: 1, say: "門開一點點，先停一下。後面的人看到門動了，會小心。再回頭看一次！" }; } },
          { t: "打開車門，下車", em: "🚶", act: async function () { if (near()) return oops("後面有車就打開車門", "後面有機車正在靠近，門一打開，騎士會撞上來！"); if (!crack) return oops("沒有先開一點點", "一次就把門全部打開，後面的人來不及閃。要先開一點點！"); if (!looked) return oops("第二次沒有回頭看", "開一點點以後，還要再回頭看一次，才能全部打開。"); C.openDoor(1); await S.wait(.8); X.leave(S.K, 16.2, 3.9, [0, 1]); await S.K.walk([[16, 5.8]], 2); C.openDoor(0); await S.wait(.8); return { ok: 1, say: "回頭看、開一點點、再看一次、打開下車、關好門。這就是兩段式開門！" }; } }
        ] });
    } },
    { name: "等公車", run: async function (S) {
      var X = TSX.use(S), W = S.W, B, post;
      function stop() { var g = new W.T.Group(), b = W.batch(); b.cyl(.05, .05, 2.4, 0, 1.2, 0, "#8b9499", 8); g.add(b.mesh()); var s = W.board("公車站", 1, .5, { bg: "#2f7f5f", two: 1 }); s.position.y = 2.4; g.add(s); W.add(g, -30, .15, -4.7, .5); }
      await S.task({ q: "等公車要站在哪裡？", text: "校外教學要搭公車。公車快要來了。", ask: "要站在哪裡等？", right: 1, tip: "在站牌旁邊、人行道裡面排隊，車停穩了再上車。",
        setup: function () { S.fresh(-25, -6.4, [-1, .4]); stop(); W.person({ cfg: W.KIDS[1], h: 1.3, x: -29.2, z: -6.1, face: [.3, 1] }); W.person({ cfg: W.KIDS[2], h: 1.34, x: -28.3, z: -6.1, face: [.3, 1] }); W.person({ cfg: W.CFG.gma, h: 1.52, x: -30.2, z: -6.2, face: [.3, 1] }); W.traffic({ E: 2 }); S.cam([-35.4, 4.4, 2.6], [-27.6, .7, -4.9], 0); },
        opts: [
          { t: "站到馬路上看車來了沒", at: [-26, .9, -3], act: async function () { await S.K.walk([[-26, -3]], 2); S.K.face([1, 0]); B = X.threat("bus", -15.6, -2.4, [-1, 0], { }); return { bad: 1, say: "公車會靠路邊開過來，站在馬路上會被擦撞。站在人行道上也看得到公車。", show: X.show(B, [-32, 3.6, 1.6], [-24, 1, -3], "公車司機看到的畫面") }; } },
          { t: "排在隊伍後面", at: [-27.2, .9, -6.1], act: async function () { await S.K.walk([[-27.4, -6.1]], 1.7); S.K.face([.3, 1]); B = W.vehicle("bus").at(4, -2.6, [-1, 0]); B.v = 7; await B.go([[-10, -2.6], [-26.4, -2.7]], 7, { stop: 1, from: 7 }); await S.wait(.6); return { ok: 1, say: "站在人行道裡面排隊，等公車完全停好，再一個一個上車。" }; } },
          { t: "在路邊跟同學追來追去", at: [-31.6, .9, -4.3], act: async function () { await S.K.walk([[-27.4, -5], [-31.4, -4.3]], 3.4, 1); B = X.threat("bus", -23, -2.6, [-1, 0], {}); return { bad: 1, say: "在路邊追來追去，一不小心就會跌到馬路上，公車正好開過來。", show: X.show(B, [-37, 3.6, 1.4], [-29.5, 1, -3.6], "公車司機看到的畫面") }; } }
        ] });
    } },
    { name: "公車開動了", run: async function (S) {
      var X = TSX.use(S), W = S.W, B;
      function stand(x, z, f, a) { S.K.root.position.set(x, 1.35, z); S.K.root.rotation.y = f; S.K.aim = null; S.K.fixY = 1; if (a) S.K.act(a); }
      function fall(x, z, f, say) { return async function () { stand(x, z, f, f > 1 ? "Idle" : "Walking_A"); await S.wait(1.3); S.K.act("Idle"); B.brake(true); if (B.run) B.run.sp = 0; S.K.root.rotation.x = .5; S.K.root.position.z += .35; await S.wait(.18); return { bad: 1, say: say, show: async function () { var p = B.g.position; await S.cam([p.x - 4.4, 3.9, 2.6], [p.x - .4, 1.9, -2.3], .9); await S.hold(600); } }; }; }
      await S.task({ q: "公車開動了，沒有座位，怎麼站？", text: "公車開動了，沒有空位子。前面好像要紅燈了……", ask: "你要怎麼做？", right: 0, tip: "沒有座位時，抓好扶手，兩腳打開站穩，不靠車門。",
        setup: function () {
          S.fresh(0, 0, [0, 1], { back: null }); B = W.vehicle("bus", { open: 1 }).at(50, -2.2, [-1, 0]); B.v = 5; B.g.add(S.K.root); stand(-.2, 1.5, -.9, "Idle"); [[.65, -2.5], [.65, -4], [-.82, -2.5], [.65, -1], [-.82, -4]].forEach(function (p, i) { var n = W.person({ cfg: [W.CFG.gma, W.CFG.dad, W.KIDS[1], W.KIDS[2], W.CFG.mom][i], h: [1.5, 1.68, 1.3, 1.34, 1.6][i] }); X.sit(n, B, p[0], 1.85, p[1] + .1); });
          S.tick = function () { if (!B.run) B.go([[B.F.x - 62, -2.2]], 5, { from: 5 }); if (B.g.position.x < -2) { B.run = null; B.at(50, -2.2, [-1, 0]); } }; W.traffic({ E: 3 }); S.follow(B, [-5.4, 4.7, 3.6], [-.4, 1.8, 0]);
        },
        opts: [
          { t: "抓好扶手，兩腳站穩", em: "✊", act: async function () { stand(-.12, .82, -.2, "Holding_A"); await S.wait(1.4); B.brake(true); await S.wait(.9); return { ok: 1, say: "公車隨時會煞車或轉彎，抓好扶手才不會跌倒。任務完成！" }; } },
          { t: "靠在車門上發呆", em: "🚪", act: fall(-.92, -.7, 1.4, "車門會打開，靠著很危險；沒有抓扶手，一煞車就會往前跌。") },
          { t: "在走道走來走去找同學", em: "🚶", act: fall(-.1, 1.6, 0, "公車一煞車，走動的人最容易跌倒，還會撞到別人。") }
        ] });
    } }
  ]
};
