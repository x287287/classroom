/* 交通安全情境模擬遊戲：各年級共用的說明、資料來源與場景小工具 X（2026-12-26）
   情境檔格式見 assets/ts-sim.js 檔頭；座標（1 單位＝1 公尺）見 assets/ts-sim-world.js 檔頭。 */
window.TS_SIM = {};
window.TS_SIM_HOW = "<ul><li><b>玩法：</b>學生操作自己的角色，在 3D 街道上遇到真實情境，自己決定走哪裡、什麼時候走。做錯會先暫停，換到司機的位置看原因，再「倒帶」重來，不會出現撞到人的畫面。</li><li><b>平板個人玩：</b>學生用 QR 掃描、選座號後，結果會傳到老師後台「🎮 遊戲與測驗」（第一次就做對的題數、每一題選錯了什麼）。</li><li><b>大螢幕全班玩：</b>可以抽座號請同學上來操作，操作前先請全班說說看「你看到什麼危險」。老師自己從書櫃打開時不記錄。</li><li>同一個情境連錯兩次，正確的做法會亮黃框提示；全部做完都會過關，星星看的是第一次就做對的比例。</li></ul>";
window.TS_SIM_SRC = ["交通部、靖娟兒童安全文教基金會《國民小學交通安全教育課程架構》。https://www.lsps.hc.edu.tw/uploads/1769996354967cZzLnpqD.pdf", "道路交通安全規則第 103、112、122、126、133、134 條（與各年級交通安全教材相同，條文出處見教材頁尾）。", "角色模型：KayKit Character Pack（Kay Lousberg，CC0）；街道、車輛與號誌為本站自製，車輛大小與死角為示意。"];
(function () {
  var S = null;
  window.TSX = {
    use: function (s) { S = s; return this; },
    /* 站在西側斑馬線北邊，從主角背後看馬路（左邊是東邊來車） */
    behind: function (d) { return S.cam([-5.9, 3.5, -10.8], [-7.1, .6, .5], d || 0); },
    /* 走到對面時，從對面看主角走過來 */
    ahead: function () { return S.cam([-5.4, 3.3, 11], [-7.1, .8, 2.4], 1.1); },
    /* 騎腳踏車時，從主角的眼睛看出去 */
    rider: function (B, to) { var p = B.g.position; S.K.root.visible = false; return S.cam([p.x + .1, 1.5, p.z], to, .9).then(function () { S.view("你看到的畫面"); }); },
    cross: function (P, sp) { return P.walk([[-7, -3.4], [-7, 4.6], [-7, 5.8]], sp || 1.9); },
    /* 一台來不及的車：停在 (x,z)、車頭朝 f；附近原本的車先移開 */
    threat: function (kind, x, z, f, o) {
      Object.keys(S.W.lanes).forEach(function (k) { S.W.lanes[k].cars.forEach(function (C) { if (Math.hypot(C.g.position.x - x, C.g.position.z - z) < 9) { C.s = 45 + Math.random() * 10; C.g.visible = false; } }); });
      var C = S.W.vehicle(kind, o || { col: "#C2554A" }); C.at(x, z, f); C.brake(true); return C;
    },
    /* 標準的「換司機看看」：先看現場，再坐進駕駛座；who：看向哪個人（預設主角） */
    show: function (C, side, look, label, who) {
      return async function () {
        var p = (who || S.K).root.getWorldPosition(new S.W.T.Vector3()); await S.cam(side || [p.x - 5, 3.4, p.z - 6], look || [p.x + 1, .7, p.z], .9); await S.hold(900);
        await S.driver(C, { x: p.x, y: p.y + S.K.h * .6, z: p.z }, 1.1, label);
      };
    },
    zebra: function (x) { var b = S.W.batch(); for (var i = 0; i < 8; i++) b.box(3, .02, .5, x, .03, -3.5 + i, "#f7f7f2"); b.box(.4, .02, 3.4, x + 2.6, .03, -2, "#f4f4ee"); b.box(.4, .02, 3.4, x - 2.6, .03, 2, "#f4f4ee"); S.W.add(b.mesh({ cast: false })); },
    /* 坐在車裡 */
    sit: function (P, C, x, y, z) { P.stop(); P.act("Sit_Chair_Idle"); C.g.add(P.root); P.root.position.set(x, y - P.h * .19, z); P.root.rotation.y = 0; P.aim = null; P.fixY = true; P.seatIn = C; },
    leave: function (P, x, z, f) { P.wear("belt", null); S.W.dyn.add(P.root); P.act("Idle"); P.at(x, z, f); }
  };
})();
