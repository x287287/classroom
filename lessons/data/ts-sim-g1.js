/* 一年級「平安走到學校」：看得見我、走哪裡、球滾走了、從哪裡過馬路、跟著導護志工 */
window.TS_SIM[1] = {
  title: "平安走到學校", topic: "步行安全", intro: "下雨的早上，你要從家裡走路去學校。路上會遇到 5 個情境，請你幫小朋友做決定！",
  teach: "<h3>統整的內容</h3><ul><li>對應一年級教材〈安全走路去上學〉：走騎樓與人行道、不從停著的車中間穿越、讓司機看見我、聽從導護志工。</li><li>課程架構第一學習階段：A-I-3 辨識社區道路環境的常見危險；Ca-I-1 使用行人設施安全通行；Ca-I-2 合宜的服裝、雨具與行人安全；D-I-1 遵守交通指揮人員的指揮。</li><li>建議 15 分鐘。題目預設不唸，需要時按「🔊 唸題目」；教室大螢幕可以由老師唸、全班一起比手勢選 A、B、C。</li><li>情境 4 做完可以請學生蹲下，體會停在路邊的車有多高。</li></ul>",
  src: ["一年級教材〈安全走路去上學〉頁尾資料來源（道路交通安全規則第 133、134 條）。"],
  steps: [
    { name: "讓司機看見我", run: async function (S) {
      var X = TSX.use(S), W = S.W, C;
      async function see() {
        W.env("night", 1); C = W.vehicle("car", { col: "#8a8f95" }).at(6, -2, [-1, 0]); var L = new W.T.SpotLight(0xfff0c8, 1.5, 40, .34, .6, 1); L.position.set(3.6, .9, -2); W.dyn.add(L); W.dyn.add(L.target); L.target.position.set(-7, .35, -4.6); await S.driver(C, { x: -7, y: .9, z: -4.7 }, .01, "又暗又下雨，司機看到的畫面"); await S.hold(2600);
      }
      await S.task({ q: "下雨天很暗，要穿什麼出門？", text: "早上下大雨，天空暗暗的。", ask: "要穿什麼，司機才看得見你？", right: 0, tip: "亮色雨衣加反光條，車燈一照就會發亮。",
        setup: function () { S.fresh(-7, -4.8, [.4, 1], { back: "書包" }); W.env("dim", 1); W.signalSet({ main: "g", pm: "r" }); S.cam([-4.6, 1.9, 0], [-7, .95, -4.9], 0); },
        opts: [
          { t: "黃色雨衣，貼上反光條", em: "💛", act: async function () { W.poncho(S.K, "#ffd21f", 1); await S.hold(1100); await see(); return { ok: 1, say: "黃色雨衣亮亮的，反光條被車燈照到會發光，司機遠遠就看到你了！" }; } },
          { t: "黑色雨衣", em: "🖤", act: async function () { W.poncho(S.K, "#171a22"); await S.hold(1100); return { bad: 1, say: "黑色雨衣和黑黑的天空混在一起，司機很難看見你。", show: see }; } },
          { t: "大黑傘，壓得低低的", em: "☂️", act: async function () { W.umbrella(S.K, "#1c222e", 1); await S.hold(1100); return { bad: 1, say: "黑傘擋住你的眼睛，你看不到車子，司機也看不清楚你。", show: see }; } }
        ] }); S.undrive();
    } },
    { name: "走哪裡最安全", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      function bad(x, z, say) { return async function () { await S.K.walk([[-41, z], [x, z]], 2.4); var C = X.threat("car", x + 5.4, -2, [-1, 0]); return { bad: 1, say: say, show: X.show(C, [x - 6, 3.6, 2.6]) }; }; }
      await S.task({ q: "走路上學，走哪裡最安全？", text: "雨停了，出發囉！前面的路有三種走法。", ask: "要走哪裡？", right: 1, tip: "有騎樓、人行道，就走在裡面。",
        setup: function () { S.fresh(-44, -5.7, [1, 0]); W.traffic({ E: 3, W: 0 }); S.cam([-51, 4.4, -.4], [-38, .6, -5.4], 0); },
        opts: [
          { t: "馬路旁邊", at: [-37.5, .8, -2.9], act: bad(-38.5, -2.9, "馬路是車子開的地方。司機要閃開你，很危險。") },
          { t: "騎樓、人行道", at: [-37.5, 1, -8.8], act: async function () { S.follow(S.K, [-7, 3.8, 7], [3, .8, 0]); await S.K.walk([[-42.5, -8.6], [-33, -8.8]], 2.3); return { ok: 1, say: "騎樓和人行道是給走路的人走的，車子不會開進來。" }; } },
          { t: "馬路中間的線上", at: [-37.5, .8, 0], act: bad(-38.5, -.6, "站在馬路中間，前面和後面都有車子，最危險！") }
        ] });
    } },
    { name: "球滾到馬路上", run: async function (S) {
      var X = TSX.use(S), W = S.W, mom, ball, k, pal;
      await S.task({ q: "球滾到馬路上，怎麼辦？", text: "你和同學在路邊，球掉下來，滾到馬路上了！", ask: "你要怎麼做？", right: 1, tip: "人比球重要！先停下來，請大人幫忙。",
        setup: function () { S.fresh(-28, -5.6, [.3, 1]); mom = W.person({ cfg: W.CFG.mom, h: 1.62, x: -31, z: -6.2, face: [1, .3] }); pal = W.person({ cfg: Object.assign({}, W.KIDS[1], { skin: "#eab08a" }), h: 1.17, x: -29.4, z: -5.4, face: [1, .5] }); ball = W.ball(); ball.position.set(-26.4, .16, -1.9); k = 1; W.traffic({ E: 2 }); S.cam([-21.5, 4.2, 3], [-28.2, .6, -4.6], 0); },
        intro: async function () { k = 0; ball.position.set(-27.6, .32, -5.2); S.tick = function (dt) { if (k < 1) { k = Math.min(1, k + dt * .55); ball.position.set(-27.6 + 1.2 * k, k < .3 ? .32 : .16, -5.2 + 3.3 * k); ball.rotation.x += dt * 8; } }; await S.wait(2.2); },
        opts: [
          { t: "趕快衝過去撿", em: "🏃", act: async function () { await S.K.walk([[-27, -3.6]], 3, 1); var C = X.threat("car", -21.4, -2, [-1, 0]); return { bad: 1, say: "你突然跑出來，司機來不及停車！人比球重要，不可以衝出去。", show: X.show(C, [-31.5, 3.2, 2]) }; } },
          { t: "停下來，請大人幫忙", em: "✋", act: async function () { S.K.look(mom); S.K.once("Waving"); mom.look(S.K); await S.wait(1.3); await mom.walk([[-27.2, -4.6]], 2.2); S.bub(mom, 1.9, "我先看清楚有沒有車"); await S.wait(1.6); await mom.walk([[-26.5, -2.3]], 2); S.W.dyn.remove(ball); await mom.walk([[-27.2, -5]], 2); S.unbub(); return { ok: 1, say: "停下來，請大人看清楚沒有車，再幫忙撿。" }; } },
          { t: "叫同學去撿", em: "👉", act: async function () { S.K.look(pal); await pal.walk([[-27, -3.6]], 3, 1); var C = X.threat("car", -21.4, -2, [-1, 0]); return { bad: 1, say: "同學跑到馬路上，也一樣危險。要請大人幫忙。", show: X.show(C, [-31.5, 3.2, 2], [-27, .7, -3.6]) }; } }
        ] });
    } },
    { name: "從哪裡過馬路", run: async function (S) {
      var X = TSX.use(S), W = S.W;
      await S.task({ q: "學校在對面，要從哪裡過馬路？", text: "學校在馬路的另一邊。路邊停了很多車。", ask: "要從哪裡過馬路？", right: 2, tip: "停著的車會擋住你。要走到斑馬線再過馬路。",
        setup: function () { S.fresh(-24.2, -5.4, [0, 1]); [["#e4e6e2", -26.9], ["#3E7CB1", -21.5], ["#5c7a4a", -15.6]].forEach(function (q) { W.vehicle("car", { col: q[0], empty: 1 }).at(q[1], -3.05, [-1, 0]); }); W.traffic({ E: 2 }); W.signalPlan({ from: "main", main: 20 }); S.cam([-17, 11.6, 14.5], [-15.8, 0, -2.6], 0); },
        opts: [
          { t: "停著的車子中間", at: [-24.2, 1.4, -3], act: async function () {
            await S.K.walk([[-24.2, -3.2]], 1.8); var C = X.threat("car", -17.2, -.9, [-1, 0]);
            return { bad: 1, say: "停著的車把你擋住了，司機看不到你。等他看到，已經來不及了！", show: async function () { await S.cam([-31, 4, 3.4], [-23, .7, -2.4], .9); await S.hold(700); await S.driver(C, { x: -24.2, y: .9, z: -2.6 }, 1, "司機：我只看到停著的車……"); await S.hold(1900); S.K.at(-24.2, -1.75, [0, 1]); S.view("啊！突然有小朋友！", 1); await S.hold(900); } }; } },
          { t: "斜斜的走過去", at: [-19, .8, 1.4], act: async function () { await S.K.walk([[-24.2, -3], [-22.6, -1.2]], 2.2); var C = X.threat("car", -28.6, 1.6, [1, 0]); return { bad: 1, say: "斜斜走，會在馬路上走更久，更危險。", show: X.show(C, [-19, 4.4, -1.4], [-24, .6, 0]) }; } },
          { t: "走到斑馬線", at: [-7, 1, -4.2], act: async function () { S.follow(S.K, [-5.5, 4.2, 9], [2.6, .6, 0]); await S.K.walk([[-23, -5.7], [-8, -5.7], [-7, -5]], 4.6, 1).then(null); S.K.face([0, 1]); return { ok: 1, say: "多走幾步路，走到斑馬線，司機才會注意有人要過馬路。" }; } }
        ] });
    } },
    { name: "跟著導護志工", run: async function (S) {
      var X = TSX.use(S), W = S.W, g, go, fr;
      await S.task({ q: "有導護志工的路口，什麼時候可以過馬路？", text: "斑馬線前面有導護志工。仔細看他的動作！", ask: "現在可以走嗎？", keep: true, fixed: true, r: "等志工舉起停的牌子、車子停下來，再跟著走", tip: "等志工舉起「停」的牌子、車子都停好，再跟著走。",
        setup: function () {
          S.fresh(-7.2, -5.2, [0, 1]); fr = [W.person({ cfg: W.KIDS[1], h: 1.17, x: -8.1, z: -5.6, face: [0, 1] }), W.person({ cfg: W.KIDS[2], h: 1.2, x: -6.5, z: -6.3, face: [0, 1] })]; g = W.person({ cfg: W.CFG.guard, h: 1.62, x: -5, z: -4.8, face: [0, 1] }); W.paddle(g); go = 0; W.signalPlan({ from: "main", main: S.rnd(5, 9), ped: 60 }); W.traffic({ E: 4, W: 4 }); S.hud("pm"); X.behind();
          S.tick = function () { if (!go && W.sig.pm === "g" && !W.laneBusy("W", 2, 16) && !W.laneBusy("E", -14, 16)) { go = 1; S.sfx.whistle(); g.walk([[-5, -1]], 1.8).then(function () { go = 2; g.face([-.2, 1]); S.bub(g, 2.2, "車子停好了，一起走！"); }); } };
        },
        next: function () { return go === 2 ? 0 : -1; },
        opts: [
          { t: "走！", em: "🚶", act: async function () {
            if (go === 2) { fr.forEach(function (p, i) { S.wait(.3 + i * .4).then(function () { p.walk([[p.root.position.x, 5.6]], 1.8); }); }); await X.ahead(); await X.cross(S.K); return { ok: 1, say: "志工舉起「停」的牌子，車子都停好了，大家一起走斑馬線。平安到學校！" }; }
            await S.K.walk([[-7.2, -3.3]], 1.8); var C = X.threat("car", -1.9, -2, [-1, 0]); return { bad: 1, w: "志工還沒請大家走，就先走了", say: go ? "志工才剛要走出去，還沒站好。等他舉牌、請你走，再出發。" : "志工還沒舉牌，車子還在開！要等志工請你走。", show: X.show(C) };
          } },
          { t: "先等一等", em: "✋", act: async function () { await S.wait(1.6, function () { return go === 2; }); return { more: 1, say: go === 2 ? "看！志工舉起牌子了。" : "好，站在路邊等。繼續看志工。" }; } }
        ] });
    } }
  ]
};
