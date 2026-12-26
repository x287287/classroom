/* 三年級「大車來了」：視野死角、內輪差、保持 3 公尺、下公車、倒車的垃圾車 */
window.TS_SIM[3] = {
  title: "大車來了！", topic: "大型車的危險", intro: "今天路上有好多大車。坐進司機的位置看看他看不到哪裡，再決定要站在哪裡才安全。",
  teach: "<h3>統整的內容</h3><ul><li>對應三年級教材〈遠離大型車〉：視野死角、內輪差、離大車 3 公尺、下公車後過馬路。</li><li>課程架構第二學習階段：A-II-2 了解使用交通工具的潛在危險；A-II-3 辨識各類道路環境的常見危險；Ca-II-1 學習並演練安全穿越路口的方法。</li><li><b>情境 1</b> 的「司機看到的畫面」是從 3D 駕駛座的位置算出來的：小朋友真的會被車頭和車門擋住，不是畫好的圖。可以讓學生四個位置都試一次。實際死角範圍依車型和後照鏡而不同。</li><li><b>情境 2</b> 的紅線是後輪、藍線是前輪，兩條線的距離就是內輪差，也是照車子長度算出來的。</li><li>情境 3 可以接著在教室用捲尺量出 3 公尺。建議 15 分鐘。</li></ul>",
  src: ["三年級教材〈遠離大型車〉頁尾資料來源（視野死角、內輪差、兩側保持 3 公尺以上）。"],
  steps: [
    { name: "司機看得到我嗎", run: async function (S) {
      var X = TSX.use(S), W = S.W, C;
      function spot(x, z, f, say, look) { return async function () { S.K.at(x, z, f); await S.cam([x - 4, 3, z + (z > -3 ? 5 : 6.5)], [x + .6, .9, z], .9); await S.hold(700); return { bad: 1, say: say, show: function () { return S.driver(C, look, 1.4, "司機看到的畫面：小朋友在哪裡？"); } }; }; }
      await S.task({ q: "站在大貨車旁邊的哪裡，司機看得到你？", text: "一台大貨車停在路邊，司機坐在左前方。四個位置，只有一個司機看得到。", ask: "站在哪裡，司機看得到你？", right: 3, tip: "車頭前面、右邊、後面都是死角。看不到司機，司機就看不到你。",
        setup: function () { S.fresh(-33.5, -6.6, [1, .3]); C = W.vehicle("truck").at(-20, -2.2, [-1, 0]); S.cam([-27.5, 12.4, 10], [-22.6, 0, -3.2], 0); },
        opts: [
          { t: "右邊車門旁", at: [-23.2, .9, -4.6], act: spot(-23.2, -4.5, [-1, 0], "右邊車門旁邊是最大的死角。司機坐在左邊，你比車窗矮，他只看到窗外的房子。", { x: -23.3, y: 1.7, z: -7 }) },
          { t: "車頭正前方", at: [-25, .9, -2], act: spot(-24.95, -1.9, [-1, 0], "司機坐得很高，車頭前面很近的地方，他看不到。他可能會直接開車！", { x: -29, y: 1.3, z: -1.7 }) },
          { t: "車子正後方", at: [-14.6, .9, -2.2], act: spot(-14.6, -2.2, [-1, 0], "後面被車斗擋住，完全看不到。大車倒車的時候最危險。", { x: -14, y: 2.3, z: -1.9 }) },
          { t: "前面遠一點的人行道", at: [-31, .9, -5.3], act: async function () {
            S.K.at(-31, -5.3, [1, .35]); await S.hold(400); await S.driver(C, { x: -31, y: 1.1, z: -4.4 }, 1.4, "司機看到的畫面：看到你了！"); S.K.once("Waving"); await S.hold(2200); S.undrive();
            W.zone([[-24.2, -3.4], [-15.6, -3.4], [-15.6, -7.6], [-25.4, -7.6]], "#e0453a"); W.zone([[-24.2, -3.6], [-26.6, -3.8], [-26.6, -.6], [-24.2, -.8]], "#e0453a"); W.zone([[-15.7, -3.4], [-9.5, -3.6], [-9.5, -.8], [-15.7, -1]], "#e0453a"); W.zone([[-22, -1], [-15.6, -1], [-15.6, 1], [-21, .4]], "#e0453a"); await S.cam([-27.5, 12.6, 9.6], [-22.2, 0, -3.2], 1.1);
            return { ok: 1, say: "離大車遠一點，司機才看得到你。紅色的地方都是死角，不要站在裡面。" }; } }
        ] });
    } },
    { name: "大車要右轉了", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, f, r;
      function turn(sp) { f = W.ribbon("#2C7FD0", .22); r = W.ribbon("#E0453A", .34); C.trail = function () { var a = C.wheel(1), b = C.wheel(1, 1); if (a.z > -12) f.add(a.x, a.z); if (b.z > -12) r.add(b.x, b.z); }; return C.go([[-1.75, -8], [-1.85, -4.9], [-3.1, -2.5], [-6.2, -1.7], [-12, -1.9], [-34, -2]], sp); }
      await S.task({ q: "大車在路口右轉，要站在哪裡等？", text: "你在路口等紅綠燈。一台大車打了右轉方向燈，要轉過來了。", ask: "要站在哪裡等？", right: 1, tip: "大車轉彎時後輪會往內切。往人行道裡面退，離大車 3 公尺。",
        setup: function () { S.fresh(-6, -7.4, [1, .6]); C = W.vehicle("truck").at(-1.75, -15.2, [0, 1]); C.blink = "R"; W.signalSet({ main: "g", side: "r", pm: "r", ps: "g", nps: 30 }); W.traffic({ E: 2 }); S.cam([-13, 8.6, 5.6], [-4.4, 0, -6], 0); },
        opts: [
          { t: "轉角最邊邊", at: [-4, .9, -4.7], act: async function () { await S.K.walk([[-4.15, -4.75]], 2); W.signalSet({ main: "r", side: "g", pm: "r", ps: "r" }); turn(4); await S.until(function () { return C.B.z > -8.4; }, 12); return { bad: 1, say: "車頭過去了，可是後輪會往內切（紅線）！站在轉角邊邊，就在後輪要經過的地方。", show: async function () { await S.cam([-9.5, 9.5, 0], [-3.6, 0, -5.4], 1.2); W.zone([[-3.3, -12], [-3.3, -8], [-3.7, -5.2], [-6, -3.6], [-10, -3.1], [-10, -5.6], [-6.4, -6.2], [-5.2, -8], [-5, -12]], "#e0453a", .45); await S.hold(1200); } }; } },
          { t: "人行道裡面", at: [-7.6, .9, -8], act: async function () { await S.K.walk([[-7.6, -8]], 1.9); S.K.face([1, .7]); W.signalSet({ main: "r", side: "g", pm: "r", ps: "r" }); S.cam([-10.5, 10.5, 2.6], [-4.8, 0, -4.6], 1.4); turn(4); await S.until(function () { return C.g.position.x < -15; }, 16); return { ok: 1, say: "看地上的線：藍線是前輪，紅線是後輪。後輪比較靠裡面，這就是「內輪差」。你退到裡面，很安全。" }; } },
          { t: "大車前面的斑馬線", at: [-1.9, .9, -8.6], act: async function () { await S.K.walk([[-4, -9.8], [-1.7, -9.7]], 2.4); return { bad: 1, say: "車頭正前方是死角，司機坐得高，看不到你。", show: function () { return S.driver(C, { x: -1.6, y: 1.5, z: -5 }, 1.3); } }; } }
        ] });
    } },
    { name: "3 公尺有多遠", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, d;
      function tape() { var z = -3.45 - d, b = W.batch(); b.box(.12, .04, d, -18.6, .24, -3.45 - d / 2, "#f2c230"); for (var i = 0; i <= d; i++) b.box(.36, .05, .06, -18.6, .25, -3.45 - i, "#222"); W.add(b.mesh({ cast: false })); S.bub(W.V(-18.6, .2, z + d / 2), .5, d.toFixed(1) + " 公尺"); }
      await S.task({ q: "要離大車多遠才安全？", text: "你走在人行道，旁邊有一台大車。跟大車要保持 3 公尺以上。", ask: "往後退，退到你覺得有 3 公尺。", keep: true, fixed: true, r: "退到 3 公尺以上", tip: "3 公尺大約是 5、6 個小朋友手拉手那麼長。",
        setup: function () { S.fresh(-18, -4.2, [0, 1]); d = .75; C = W.vehicle("truck").at(-19.4, -2.2, [-1, 0]); W.traffic({ E: 2 }); S.cam([-11.6, 3.1, -6.4], [-18.6, .8, -4.6], 0); },
        next: function () { return d < 3 ? 0 : 1; },
        opts: [
          { t: "往後退一步", em: "👣", act: async function () { if (d > 5) return { more: 1, say: "已經退很遠了，量量看吧！" }; d += .76; var z = -3.45 - d; S.K.ch.loop("Walking_Backwards"); var t = 0, a = S.K.root.position.z; await S.wait(9, function () { t = Math.min(1, t + .05); S.K.root.position.z = a + (z - a) * t; return t >= 1; }); S.K.act("Idle"); return { more: 1 }; } },
          { t: "這樣夠遠了，量量看", em: "📏", act: async function () { tape(); await S.hold(900); return d >= 3 ? { ok: 1, say: "量出來是 " + d.toFixed(1) + " 公尺，有 3 公尺以上，夠遠了！" } : { bad: 1, w: "只退了 " + d.toFixed(1) + " 公尺", say: "量出來只有 " + d.toFixed(1) + " 公尺，還不到 3 公尺。大車一轉彎或倒車就會碰到你。", show: async function () { await S.cam([-15, 6.4, -6.6], [-18.8, 0, -4.4], .9); } }; } }
        ] });
    } },
    { name: "下公車以後", run: async function (S) {
      var X = TSX.use(S), W = S.W, C;
      await S.task({ q: "下公車以後，要怎麼到對面？", text: "你下了公車，家在馬路對面。公車還停在這裡。", ask: "要怎麼做？", right: 1, tip: "公車會擋住你。等公車開走，再走到斑馬線過馬路。",
        setup: function () { S.fresh(-28, -5, [0, -1]); C = W.vehicle("bus").at(-24, -2.6, [-1, 0]); W.traffic({ E: 2 }); W.signalPlan({ from: "main", main: 30 }); S.cam([-35, 7.2, 4.6], [-25.5, .4, -3.6], 0); },
        opts: [
          { t: "從公車前面走過去", at: [-30.8, .9, -2.2], act: async function () { await S.K.walk([[-30.6, -4.8], [-30.6, -1.9]], 2.6); var T = X.threat("scooter", -24.6, -.55, [-1, 0]); return { bad: 1, say: "公車好大一台，擋住了你。從旁邊超車的機車，看不到你走出來。", show: async function () { await S.cam([-36, 3.6, 2.6], [-29, .7, -1.2], .9); await S.hold(700); await S.driver(T, { x: -30.6, y: 1, z: -.6 }, 1, "騎士看到的畫面：只有公車"); await S.hold(1700); S.K.at(-30.6, -.7, [0, 1]); S.view("突然有小朋友！", 1); await S.hold(800); } }; } },
          { t: "退到人行道，等公車開走", at: [-26, .9, -6.6], act: async function () { await S.K.walk([[-27, -6.6]], 1.9); S.K.face([0, 1]); C.go([[-36, -2.1], [-75, -2]], 7); await S.wait(3.2); S.follow(S.K, [-6, 4, 7], [2, .5, 0]); await S.K.walk([[-25, -5.7], [-14, -5.7]], 4.8, 1); return { ok: 1, say: "公車開走，路上看得清楚了，再走到斑馬線過馬路。" }; } },
          { t: "從公車後面鑽過去", at: [-17.6, .9, -2.2], act: async function () { S.K.at(-19, -4.8, [1, 0]); await S.K.walk([[-17.9, -4.4], [-17.9, -1.9]], 2.4); var T = X.threat("car", -24.6, 1.9, [1, 0]); return { bad: 1, say: "公車後面也是死角，公車可能會倒退，對面來的車也看不到你。", show: X.show(T, [-12.5, 3.4, 1.6], [-18.5, .7, -1.5]) }; } }
        ] });
    } },
    { name: "倒車的垃圾車", run: async function (S) {
      var X = TSX.use(S), W = S.W, C, t;
      await S.task({ q: "垃圾車正在倒車，你要怎麼做？", text: "嗶、嗶、嗶！垃圾車正在倒車，你要從這裡走過去。", ask: "你要怎麼做？", right: 0, tip: "聽到倒車的嗶嗶聲，停下來，站到人行道裡面等。",
        setup: function () { S.fresh(-12, -5.2, [-1, 0]); C = W.vehicle("garbage").at(-26, -2.4, [-1, 0]); C.blink = "H"; C.back(4.5, .7); t = 0; S.tick = function (dt) { t += dt; if (t > .85) { t = 0; S.sfx.beep(); } }; W.traffic({ E: 2 }); S.cam([-8.8, 6.6, 6.4], [-16.4, .5, -4], 0); },
        opts: [
          { t: "停下來，站到人行道裡面等", em: "✋", act: async function () { await S.K.walk([[-12.6, -7]], 1.8); S.K.face([-1, .6]); await S.wait(1.2); C.rev = null; S.tick = null; C.blink = null; C.go([[-34, -2.1], [-75, -2]], 6); await S.wait(3); return { ok: 1, say: "聽到嗶嗶聲就停下來，等大車離開再走。司機看不到車子後面！" }; } },
          { t: "趕快從車子後面跑過去", em: "🏃", act: async function () { await S.K.walk([[-14.4, -4.6], [-15.6, -2.8]], 3.4, 1); return { bad: 1, say: "車子後面是死角。司機在倒車，完全看不到你！", show: async function () { await S.cam([-10.4, 3, 1.4], [-17, .9, -2.6], .9); await S.hold(900); await S.driver(C, { x: -16, y: 2.4, z: -2.1 }, 1.2, "司機回頭看：什麼都看不到"); } }; } },
          { t: "貼著車子旁邊走過去", em: "🚶", act: async function () { S.K.at(-19.5, -4.4, [-1, 0]); await S.K.walk([[-21.5, -4.3]], 1.8); return { bad: 1, say: "車子旁邊也是死角。大車一轉方向，就會往你這邊靠過來。", show: async function () { await S.cam([-16, 3.4, -7], [-22, .9, -3.6], .9); await S.hold(900); await S.driver(C, { x: C.g.position.x - 3, y: 1.8, z: -7 }, 1.2); } }; } }
        ] });
    } }
  ]
};
