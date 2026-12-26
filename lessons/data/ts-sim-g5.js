/* 五年級「單車上路考驗」：檢查車子、安全帽、騎哪裡、路邊開車門、禮讓行人、大車右轉、兩段式左轉 */
(function () {
  var PARTS = {
    tire: { n: "輪胎", cam: [[1.5, .5, 1], [0, .3, .5]], ok: "捏一捏，硬硬的有氣，沒有裂開。", bad: "捏一捏，軟軟的，輪胎扁掉了。", fix: "輪胎沒氣，騎起來不穩，轉彎容易滑倒。要先打氣或補胎。" },
    brake: { n: "煞車", cam: [[-1.2, 1.35, 1.15], [-.12, .86, .28]], ok: "兩邊都握緊，車子推不動。", bad: "握左邊的把手，鬆鬆的，輪子還是會轉。", fix: "煞車壞了，遇到危險停不下來。一定要請大人修好。" },
    chain: { n: "鏈條", cam: [[-1.5, .5, -.5], [0, .3, -.28]], ok: "鏈條緊緊的，轉起來很順。", bad: "鏈條垂下來，還生鏽了。", fix: "鏈條鬆了會掉鏈，或是捲住褲管，讓你突然跌倒。" },
    rear: { n: "車尾的紅色反光片", cam: [[-.55, .85, -1.7], [0, .6, -.42]], ok: "紅色反光片乾淨完整。", bad: "反光片破掉，只剩下一小塊。", fix: "沒有反光片，晚上後面的車子看不見你。要換新的。" }
  };
  window.TS_SIM[5] = {
    title: "單車上路考驗", topic: "自行車安全", intro: "騎腳踏車上路前，先檢查車子和安全帽。上路以後要自己看時機煞車、選路線！",
    kid: { hat: null, hairacc: null }, teach: "<h3>統整的內容</h3><ul><li>對應五年級教材〈自行車安全騎〉：檢查車況、戴安全帽、騎車規則、危險預測，也連結三年級的內輪差和四年級的兩段式開門。</li><li>課程架構第三學習階段：Cc-III-1 自行車的基本檢查與保養；Cc-III-3 演練基本的安全騎乘行為；Cc-III-4 指出騎乘自行車常見的風險及其預防方法；D-III-1 通行路權與道路交通規則。</li><li><b>情境 1</b> 每次壞掉的地方不一樣（3 題）。<b>情境 5</b> 是即時操作，太晚按煞車會來不及停。</li><li>情境 7 的路口設有「兩段式左轉」標誌。學校附近的路口請依現場標誌、標線判斷。安全帽在法規上沒有強制一般腳踏車配戴，本教材仍要求學生戴。建議 20 分鐘。</li></ul>",
    src: ["五年級教材〈自行車安全騎〉頁尾資料來源（道路交通安全規則第 122、126 條、道路交通管理處罰條例慢車規定、兩段式左轉）。"],
    steps: [
      { name: "出發前檢查", n: 3, run: async function (S) {
        var W = S.W, ks = Object.keys(PARTS).sort(function () { return Math.random() - .5; }).slice(0, 3), nBad = Math.random() < .5 ? 1 : 2, bad = {}, i = 0; ks.slice(0, nBad).forEach(function (k) { bad[k] = 1; }); ks.sort(function () { return Math.random() - .5; });
        for (; i < 3; i++) await (async function (k) {
          var P = PARTS[k], b = !!bad[k], c = P.cam;
          await S.task({ q: "檢查腳踏車：" + P.n + (b ? "（壞的）" : "（正常）"), text: "檢查 " + (i + 1) + "／3：<b>" + P.n + "</b><br>" + (b ? P.bad : P.ok), ask: "可以騎上路嗎？", right: b ? 1 : 0, fixed: true, tip: b ? P.fix : P.n + "是正常的，可以騎。",
            setup: function () { S.fresh(-7.1, -9.1, [.3, -1]); S.K.at(-9.6, -10.9, [1, .6]); W.helmet(S.K, "ok"); W.bike({ bad: bad }).at(-7, -8.6, [0, 1]); S.cam([-7 + c[0][0], .15 + c[0][1], -8.6 + c[0][2]], [-7 + c[1][0], .15 + c[1][1], -8.6 + c[1][2]], i ? .9 : 0); },
            opts: [
              { t: "沒問題，可以騎", em: "👌", act: async function () { return b ? { bad: 1, say: P.fix } : { ok: 1, say: P.n + "沒問題！" }; } },
              { t: "有問題，要先修好", em: "🔧", act: async function () { return b ? { ok: 1, say: "你發現了！" + P.fix } : { bad: 1, h: "再檢查一次", say: P.ok + "這樣是正常的，可以騎。" }; } }
            ] });
        })(ks[i]);
      } },
      { name: "安全帽怎麼戴", run: async function (S) {
        var W = S.W;
        function zoom(x) { return async function () { await S.cam([x + .5, 1.6, -3.4], [x, 1.15, -5.6], .9); await S.hold(500); }; }
        await S.task({ q: "哪一位同學的安全帽戴對了？", text: "三位同學都戴好安全帽了，仔細看帽子的位置和帶子。", ask: "誰戴對了？", right: 1, tip: "平平的戴、蓋住額頭，帶子扣緊，大約可以放進一根手指。",
          setup: function () { S.wipe(); S.K = W.person({ cfg: S.kidCfg(), h: 1.36, x: -14, z: -5.6, face: [0, 1] }); W.helmet(S.K, "ok"); var a = W.person({ cfg: Object.assign({}, W.KIDS[1], { hat: null, hairacc: null }), h: 1.36, x: -15.5, z: -5.6, face: [0, 1] }), b = W.person({ cfg: Object.assign({}, W.KIDS[2], { hat: null }), h: 1.36, x: -12.5, z: -5.6, face: [0, 1] }); W.helmet(a, "back", "#2f7fb8"); W.helmet(b, "loose", "#e2a51c"); S.cam([-14, 1.75, -.9], [-14, .95, -5.6], 0); },
          opts: [
            { t: "左邊的同學", at: [-15.5, .15, -4.9], act: async function () { return { bad: 1, say: "帽子往後仰，額頭露出來了。往前跌倒時，額頭沒有保護。", show: zoom(-15.5) }; } },
            { t: "中間的同學", at: [-14, .15, -4.9], act: async function () { await zoom(-14)(); S.K.once("Cheer"); return { ok: 1, say: "帽子平平的蓋住額頭，下巴的帶子扣好了，搖頭也不會晃。" }; } },
            { t: "右邊的同學", at: [-12.5, .15, -4.9], act: async function () { return { bad: 1, say: "帶子沒有扣，跌倒的時候帽子會先飛走，等於沒有戴。", show: zoom(-12.5) }; } }
          ] });
      } },
      { name: "腳踏車騎哪裡", run: async function (S) {
        var X = TSX.use(S), W = S.W, B, G;
        await S.task({ q: "沒有自行車道，腳踏車要騎在哪裡？", text: "出發！這條路沒有自行車道。", ask: "要騎在哪裡？", right: 1, tip: "沒有自行車道時，靠右側路邊、順著車流騎。",
          setup: function () { S.fresh(-50, 3.2, [1, 0]); W.helmet(S.K, "ok"); B = W.bike().at(-50, 3.3, [1, 0]); B.ride(S.K); G = W.person({ cfg: W.CFG.gma, h: 1.52, x: -39.6, z: 5.6, face: [-1, 0] }); W.traffic({ W: 3 }); S.cam([-55.5, 4.4, 5.2], [-43, .4, 1.2], 0); },
          opts: [
            { t: "人行道", at: [-44, .9, 5.7], act: async function () { await B.go([[-48, 5.4], [-42, 5.6]], 4, { stop: 1 }); G.once("Hit_A"); return { bad: 1, say: "人行道是給行人走的，除非有標示可以騎車。阿嬤走得慢，來不及閃你。經過人行道要下車用牽的。", show: async function () { await S.cam([-37.4, 1.9, 7.2], [-41.6, 1, 5.5], 1); S.view("阿嬤看到的畫面"); await S.hold(500); } }; } },
            { t: "右邊路旁，順著車流", at: [-43.5, .8, 3.3], act: async function () { S.follow(B, [-6.5, 3.6, 3.4], [3.5, .5, -.6]); await B.go([[-32, 3.3]], 4.6); return { ok: 1, say: "靠右邊、和車子同一個方向，大家才知道你要往哪裡去。" }; } },
            { t: "左邊路旁，逆著車流", at: [-43.5, .8, -3], act: async function () { B.at(-46, -2.6, [1, 0]); await B.go([[-42, -2.6]], 4); var C = X.threat("car", -35.6, -2, [-1, 0]); return { bad: 1, say: "逆向騎車會和車子面對面，兩邊速度加起來更快，來不及閃！", show: X.show(C, [-47.5, 3.4, 2.4], [-40, .6, -2.4]) }; } }
          ] });
      } },
      { name: "路邊停的車", run: async function (S) {
        var X = TSX.use(S), W = S.W, B, C;
        await S.task({ q: "騎過路邊停的車，要怎麼騎？", text: "前面路邊停了車。第一台車裡有人，煞車燈亮著。", ask: "你要怎麼騎過去？", right: 2, tip: "車裡有人就可能突然開門。隔開一個車門以上的距離，慢慢騎。",
          setup: function () { S.fresh(-44, 1.9, [1, 0]); W.helmet(S.K, "ok"); B = W.bike().at(-43, 2.4, [1, 0]); B.ride(S.K); C = W.vehicle("car", { door: "L", doorZ: .48, col: "#5c7a4a" }).at(-32, 3.05, [1, 0]); C.brake(true); W.vehicle("car", { col: "#e4e6e2", empty: 1 }).at(-26, 3.05, [1, 0]); W.traffic({ W: 3 }); S.cam([-48.6, 3.7, 1.2], [-35, .3, 2.4], 0); },
          opts: [
            { t: "貼著車子旁邊騎", em: "📏", act: async function () { S.follow(B, [-5.4, 2.9, -2.6], [2.6, .6, .3]); B.go([[-39, 1.75], [-20, 1.75]], 4.6); await S.until(function () { return B.g.position.x > -34.6; }, 9); C.openDoor(1); await S.wait(.12); return { bad: 1, say: "車門突然打開！你離車子太近，沒有地方可以閃。", show: async function () { await S.cam([-27.6, 2.6, -1.4], [-32.2, .8, 2], 1); await S.hold(900); await X.rider(B, [-31, .9, 2]); await S.hold(500); } }; } },
            { t: "加快速度衝過去", em: "💨", act: async function () { S.follow(B, [-5.4, 2.9, -2.6], [2.6, .6, .3]); B.go([[-39, 1.6], [-20, 1.6]], 8); await S.until(function () { return B.g.position.x > -35; }, 9); C.openDoor(1); await S.wait(.1); return { bad: 1, say: "騎得越快，越來不及煞車。看到車裡有人，要先慢下來。", show: async function () { await S.cam([-27.6, 2.6, -1.4], [-32.4, .8, 2], 1); await S.hold(500); } }; } },
            { t: "放慢，隔開一個車門以上", em: "↔️", act: async function () { S.follow(B, [-6, 3.4, -3], [2.8, .5, .8]); B.go([[-38, .75], [-24, .75], [-17, 2.6]], 3.8); await S.until(function () { return B.g.position.x > -35.5; }, 9); C.openDoor(1); await S.until(function () { return B.g.position.x > -21; }, 9); return { ok: 1, say: "車門真的打開了！因為你隔得夠遠、騎得慢，平安通過。" }; } }
          ] });
      } },
      { name: "斑馬線有行人", run: async function (S) {
        var X = TSX.use(S), W = S.W, B, G, on;
        function late(w) { var p = B.g.position; return { bad: 1, w: w, say: "太晚了！行人在斑馬線上，車子要先停下來讓行人走。腳踏車也是車子，看到有人要過馬路就要提早煞車。", show: async function () { await S.cam([-20.5, 2.6, -1.6], [-27, .8, 3], 1); await S.hold(900); await X.rider(B, [p.x + 6, .8, 2.2]); await S.hold(400); } }; }
        await S.task({ q: "騎到斑馬線前，有行人要過馬路，怎麼辦？", text: "前面有一條沒有紅綠燈的斑馬線，阿嬤要過馬路。車子一直在前進！", ask: "看準時機，做出反應！", keep: true, fixed: true, r: "提早煞車，在停止線前停下來", tip: "腳踏車也是車子。看到斑馬線有行人，要在停止線前停下來讓行人先走。",
          setup: function () { S.fresh(-50, 3, [1, 0]); W.signalSet({ off: 1 }); X.zebra(-26); W.helmet(S.K, "ok"); on = 0; B = W.bike().at(-52, 3.1, [1, 0]); B.ride(S.K); G = W.person({ cfg: W.CFG.gma, h: 1.52, x: -26, z: 6, face: [0, -1] }); B.v = 3; B.go([[-10, 3.1]], 4.1); S.follow(B, [-5, 3.1, -2.2], [5, .5, 0]); S.tick = function () { if (!on && B.g.position.x > -42) { on = 1; G.walk([[-26, -5.4]], 1.1); } }; },
          next: function () { return B.g.position.x > -39 ? 0 : -1; },
          auto: function () { return B.g.position.x > -28.9 ? late("沒有煞車，騎過停止線") : null; },
          opts: [
            { t: "煞車！", em: "🛑", act: async function () { B.halt(); await S.until(function () { return !B.path; }, 4); if (B.g.position.x > -28.7) return late("太晚煞車"); S.K.ch.once("Idle"); S.bub(G, 1.7, "謝謝你！"); if (!on) { on = 1; G.walk([[-26, -5.4]], 1.4); } await S.until(function () { return G.root.position.z < .2; }, 12); return { ok: 1, say: "你提早煞車，在停止線前停好，讓阿嬤先走。這就是禮讓行人！" }; } },
            { t: "一直按車鈴，叫她快一點", em: "🔔", act: async function () { S.sfx.bell(); await S.wait(.5); return { more: 1, say: "叮鈴！阿嬤沒辦法走更快，車子還在前進！" }; } }
          ] });
      } },
      { name: "大車在旁邊等紅燈", run: async function (S) {
        var X = TSX.use(S), W = S.W, B, C;
        function turn() { var f = W.ribbon("#2C7FD0", .22), r = W.ribbon("#E0453A", .34); C.trail = function () { var a = C.wheel(1), b = C.wheel(1, 1); f.add(a.x, a.z); r.add(b.x, b.z); }; return C.go([[-8, 2], [-5, 1.95], [-2.7, 3.2], [-1.75, 6.4], [-1.75, 12], [-1.75, 34]], 4); }
        await S.task({ q: "大貨車等紅燈要右轉，你要停在哪裡？", text: "紅燈了。前面有一台大貨車，打著右轉方向燈。", ask: "你要停在哪裡？", right: 1, tip: "不要停在大車旁邊和前面。停在後面，離遠一點，讓它先轉。",
          setup: function () { S.fresh(-30, 3, [1, 0]); W.helmet(S.K, "ok"); W.signalSet({ main: "r", side: "g", pm: "g", npm: 20 }); C = W.vehicle("truck").at(-14.7, 1.9, [1, 0]); C.blink = "R"; C.brake(true); B = W.bike().at(-30, 3.2, [1, 0]); B.ride(S.K); S.cam([-24, 10.4, 13], [-15.6, 0, 1.4], 0); },
          opts: [
            { t: "鑽到大車右邊", at: [-13, .9, 3.6], act: async function () { B.at(-22, 3.55, [1, 0]); await B.go([[-12.6, 3.6]], 5, { stop: 1 }); W.signalSet({ main: "g", side: "r", pm: "r" }); turn(); await S.until(function () { return C.B.x > -11.6; }, 9); return { bad: 1, say: "右邊是大車最大的死角，司機看不到你。右轉時後輪（紅線）還會往你這邊切進來！", show: async function () { await S.cam([-15, 9.5, 7], [-9.4, 0, 2.4], 1.1); await S.hold(1100); await S.driver(C, { x: C.g.position.x + 3, y: 1.8, z: 8 }, 1.3); } }; } },
            { t: "停在大車後面，隔開距離", at: [-22.5, .9, 3], act: async function () { await B.go([[-23, 3.1]], 4, { stop: 1 }); W.signalSet({ main: "g", side: "r", pm: "r" }); S.cam([-15, 11, 11.5], [-8.6, 0, 2.6], 1.4); turn(); await S.until(function () { return C.g.position.z > 14; }, 14); return { ok: 1, say: "你留在後面，司機從後照鏡看得到你。等大車轉完，你再走。" }; } },
            { t: "停到大車最前面", at: [-9.2, .9, 2], act: async function () { B.at(-9.6, 1.6, [1, 0]); await S.hold(500); return { bad: 1, say: "車頭前面很近的地方也是死角。司機最多只看到一點點安全帽，很容易沒注意就開車了。", show: function () { return S.driver(C, { x: -5, y: 1.2, z: 1.4 }, 1.3); } }; } }
          ] });
      } },
      { name: "大路口要左轉", run: async function (S) {
        var X = TSX.use(S), W = S.W, B;
        await S.task({ q: "有「兩段式左轉」標誌的路口，怎麼左轉？", text: "你要左轉。路口立著「兩段式左轉」的牌子，現在是綠燈。", ask: "要怎麼騎？", right: 2, tip: "先直行到對面的待轉區，等另一邊的綠燈亮了，再往前騎。",
          setup: function () {
            S.fresh(-20, 3, [1, 0]); W.helmet(S.K, "ok"); W.signalSet({ main: "g", side: "r", pm: "r", ps: "g", nps: 30 }); B = W.bike().at(-13.4, 3.2, [1, 0]); B.ride(S.K); var s = W.board("機慢車\n兩段左轉", 1.5, 1.1, { bg: "#1D5FB8", edge: "#fff" }); s.rotation.y = -Math.PI / 2; s.position.set(-10.8, 2.7, 4.9); W.dyn.add(s); W.add(W.batch().cyl(.05, .05, 2.4, 0, 1.2, 0, "#8b9499", 8).mesh(), -10.7, .1, 4.9);
            var b = W.batch(); [[2.1, .1, 2.2, 4.15], [2.1, .1, 2.2, 5.3]].forEach(function (q) { b.box(q[0], .02, q[1], q[2], .03, q[3], "#f7f7f2"); }); b.box(.1, .02, 1.2, 1.15, .03, 4.72, "#f7f7f2"); b.box(.1, .02, 1.2, 3.25, .03, 4.72, "#f7f7f2"); W.add(b.mesh({ cast: false })); W.traffic({ E: 2, W: 3 }); W.lanes.E.cars.forEach(function (c, i) { c.s = 20 + i * 14; }); S.cam([-19.5, 7.6, 7.6], [-3.4, 0, .4], 0);
          },
          opts: [
            { t: "直接騎到路中間左轉", at: [-1.4, .9, -.6], act: async function () { S.follow(B, [-6, 4.4, 4], [3, .4, -1]); await B.go([[-6, 2.6], [-2.4, .1]], 4.4); var C = X.threat("car", 3.7, -2, [-1, 0]); return { bad: 1, say: "對面的車正在直直開過來，後面的車也很多。停在路口中間，兩邊都有危險。", show: X.show(C, [-8.4, 4, -5], [-1.4, .6, -.6]) }; } },
            { t: "沿著斑馬線騎到左邊", at: [-7, .9, -1], act: async function () { await B.go([[-8, 3], [-7, .6]], 3.6); var C = X.threat("car", -1, -2, [-1, 0]); return { bad: 1, say: "斑馬線的小紅人亮著，車子正在開。而且騎腳踏車不能騎在斑馬線上，要下車用牽的。", show: X.show(C, [-12.4, 3.8, 5], [-6.4, .6, -.6]) }; } },
            { t: "直行到對面的待轉區", at: [2.2, .9, 4.7], act: async function () { S.follow(B, [-6.5, 5, 6], [2.6, .3, -1]); await B.go([[-3, 3.2], [1.6, 3.5], [2.2, 4.75]], 4.2, { stop: 1 }); B.aimN = 1; await B.go([[2.25, 4.5]], .8, { stop: 1 }); W.signalSet({ main: "y", side: "r", pm: "r", ps: "r" }); S.bub(B, 1.7, "等號誌變綠燈"); await S.wait(1.6); W.signalSet({ main: "r", side: "g", pm: "g", ps: "r", npm: 20 }); S.unbub(); await S.wait(1.6); await B.go([[2.6, -4], [2.9, -13]], 4.6); return { ok: 1, say: "第一段直行、第二段等綠燈再騎，不用和車子搶路口。單車考驗通過！" }; } }
          ] });
      } }
    ]
  };
})();
