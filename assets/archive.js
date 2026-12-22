/* 老師後台「📦 學期末封存」：把作品、作答紀錄、課堂想法下載成一個 zip，確認後才清空網站上的資料。
   下載：分批讀完並和資料庫的總筆數核對，少一筆都算失敗，不會開放清空。
   清空：只刪「剛才下載到的那些」（用 id 一批一批刪；作品和 3D 角色再加上修改時間，下載後學生又改過的會留著）。
   不動：教材、題庫、班級名單、作業設定、課堂想法的題目（fb_boards）。 */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  if (!$("pArc") || !window.CLS) return;
  function esc(s) { return String(s == null ? "" : s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  function ok(r) { if (!r.ok) return r.text().then(function (t) { throw new Error(t || "HTTP " + r.status); }); return r; }

  /* 封存的四種內容 */
  var KINDS = [
    { k: "subs", t: "學生作品", unit: "件", table: "submissions", sel: "*,assignments(title)", cls: "class_name", order: "id.asc", page: 100, stamp: "updated_at" },
    { k: "games", t: "遊戲與測驗作答", unit: "筆", table: "game_results", sel: "*", cls: "class_name", order: "id.asc", page: 1000 },
    { k: "posts", t: "課堂想法", unit: "則", table: "fb_posts", sel: "*,fb_boards!inner(title,class_name)", cls: "fb_boards.class_name", order: "id.asc", page: 1000 },
    { k: "avatars", t: "3D 角色（換新學生時才需要）", short: "3D 角色", unit: "個", table: "avatars", sel: "*", cls: "class_name", order: "class_name.asc,seat.asc", page: 500, stamp: "updated_at", off: true }
  ];
  var S = { cls: "*", on: {}, classes: [], got: null, busy: false };
  KINDS.forEach(function (d) { S.on[d.k] = !d.off; });
  function picked() { return KINDS.filter(function (d) { return S.on[d.k]; }); }
  function clsQ(d) { return S.cls === "*" ? "" : "&" + d.cls + "=eq." + encodeURIComponent(S.cls); }

  /* 筆數：Content-Range 的「/總數」 */
  function total(r) { var m = /\/(\d+)$/.exec(r.headers.get("Content-Range") || ""); return m ? +m[1] : null; }
  function count(d) {
    return CLS.api("rest/v1/" + d.table + "?select=" + (d.k === "posts" ? "id,fb_boards!inner(class_name)" : d.stamp && d.k === "avatars" ? "seat" : "id") + clsQ(d) + "&limit=1", { headers: { Prefer: "count=exact" } }).then(ok).then(total);
  }
  function readAll(d) {
    var out = [], want = null;
    return (function next() {
      return CLS.api("rest/v1/" + d.table + "?select=" + d.sel + clsQ(d) + "&order=" + d.order + "&limit=" + d.page + "&offset=" + out.length, { headers: { Prefer: "count=exact" } }).then(ok).then(function (r) {
        want = total(r);
        return r.json();
      }).then(function (rows) {
        out = out.concat(rows);
        $("arMsg").textContent = "下載中…" + (d.short || d.t) + " " + out.length + (want != null ? " / " + want : "");
        if (rows.length && (want == null || out.length < want)) return next();
        if (want == null || out.length < want) throw new Error("short");
        return out;
      });
    })();
  }

  /* ---------- zip（不壓縮，只打包） ---------- */
  var CRC = (function () { var t = []; for (var n = 0; n < 256; n++) { var c = n; for (var k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc(u) { var c = 0xFFFFFFFF; for (var i = 0; i < u.length; i++) c = CRC[(c ^ u[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function zip(files) {
    var enc = new TextEncoder(), parts = [], dir = [], off = 0, d = new Date();
    var tm = d.getHours() << 11 | d.getMinutes() << 5 | d.getSeconds() >> 1, dt = d.getFullYear() - 1980 << 9 | d.getMonth() + 1 << 5 | d.getDate();
    files.forEach(function (f) {
      var name = enc.encode(f.name), body = enc.encode(f.text), c = crc(body);
      function head(central) {
        var b = new DataView(new ArrayBuffer(central ? 46 : 30)), p = central ? 2 : 0;
        b.setUint32(0, central ? 0x02014b50 : 0x04034b50, true);
        if (central) b.setUint16(4, 20, true);
        b.setUint16(4 + p, 20, true); b.setUint16(6 + p, 0x0800, true); /* 檔名是 UTF-8 */
        b.setUint16(10 + p, tm, true); b.setUint16(12 + p, dt, true);
        b.setUint32(14 + p, c, true); b.setUint32(18 + p, body.length, true); b.setUint32(22 + p, body.length, true);
        b.setUint16(26 + p, name.length, true);
        if (central) b.setUint32(42, off, true);
        return new Uint8Array(b.buffer);
      }
      dir.push(head(true), name); parts.push(head(false), name, body); off += 30 + name.length + body.length;
    });
    var size = dir.reduce(function (a, x) { return a + x.length; }, 0), end = new DataView(new ArrayBuffer(22));
    end.setUint32(0, 0x06054b50, true); end.setUint16(8, files.length, true); end.setUint16(10, files.length, true);
    end.setUint32(12, size, true); end.setUint32(16, off, true);
    return new Blob(parts.concat(dir, [new Uint8Array(end.buffer)]), { type: "application/zip" });
  }

  /* ---------- 檔案內容 ---------- */
  function csv(lines) {
    return "\ufeff" + lines.map(function (l) {
      return l.map(function (v) {
        v = String(v == null ? "" : v);
        if (/^[=+\-@\t\r]/.test(v)) v = "'" + v; /* 學生打的字不要被 Excel 當成公式 */
        return /[",\r\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
      }).join(",");
    }).join("\r\n");
  }
  function when(t) { return new Date(t).toLocaleString("zh-TW"); }
  function safe(s) { return String(s || "").replace(/[\\/:*?"<>|\r\n]+/g, "_").slice(0, 60) || "未命名"; }
  function wrongText(r) {
    return ((r.data || {}).items || []).filter(function (x) { return x && !x.ok; }).map(function (x) { return x.q + ((x.w || []).length ? "（選：" + x.w.join("、") + "）" : "") + (x.r ? "（正確：" + x.r + "）" : ""); }).join("｜");
  }
  function buildFiles(got) {
    var files = [], used = {}, day = new Date().toLocaleDateString("zh-TW"), html = [];
    var subs = (got.subs || []).slice().sort(function (a, b) { return (a.assignment_id + a.class_name).localeCompare(b.assignment_id + b.class_name) || a.seat - b.seat; });
    if (got.subs) {
      var L = [["作業", "班級", "座號", "精選", "交了幾次", "最後交的時間", "文字", "圖檔"]], sec = "", last = "";
      subs.forEach(function (s) {
        var d = s.data || {}, t = (s.assignments || {}).title || s.assignment_id, txt = (d.lines || []).concat(d.text ? [d.text] : []), name = "";
        if (d.svg) {
          name = "作品/" + safe(t) + "/" + safe(s.class_name) + "-" + ("0" + s.seat).slice(-2) + "號.svg";
          if (used[name]) name = name.replace(/\.svg$/, "-" + String(s.id).slice(0, 6) + ".svg");
          used[name] = 1; files.push({ name: name, text: d.svg });
        }
        L.push([t, s.class_name, s.seat, s.star ? "⭐" : "", s.times, when(s.updated_at), txt.join("／"), name]);
        var g = t + "　" + s.class_name; if (g !== last) { sec += (last ? "</div>" : "") + "<h3>" + esc(g) + '</h3><div class="g">'; last = g; }
        sec += "<figure>" + (name ? '<img loading="lazy" src="' + esc(name.split("/").map(encodeURIComponent).join("/")) + '" alt="">' : "") + "<figcaption><b>" + esc(s.seat) + " 號" + (s.star ? " ⭐" : "") + "</b>" + txt.map(function (x) { return "<br>" + esc(x); }).join("") + "</figcaption></figure>";
      });
      files.push({ name: "作品清單.csv", text: csv(L) });
      html.push("<h2>學生作品（" + subs.length + " 件）</h2>" + (sec ? sec + "</div>" : "<p>沒有作品</p>"));
    }
    if (got.posts) {
      var P = got.posts.slice().sort(function (a, b) { return (a.board_id + a.created_at).localeCompare(b.board_id + b.created_at); }), pl = [["題目", "班級", "座號", "想法", "時間", "已隱藏"]], ph = "", lb = "";
      P.forEach(function (p) {
        var b = p.fb_boards || {}; pl.push([b.title, b.class_name, p.seat, p.body, when(p.created_at), p.hidden ? "是" : ""]);
        if (p.board_id !== lb) { ph += (lb ? "</ul>" : "") + "<h3>" + esc(b.title) + "　" + esc(b.class_name) + "</h3><ul>"; lb = p.board_id; }
        ph += "<li><b>" + (p.seat ? esc(p.seat) + " 號" : "") + "</b> " + esc(p.body) + (p.hidden ? "（已隱藏）" : "") + "</li>";
      });
      files.push({ name: "課堂想法.csv", text: csv(pl) });
      html.push("<h2>課堂想法（" + P.length + " 則）</h2>" + (ph ? ph + "</ul>" : "<p>沒有想法</p>"));
    }
    if (got.games) {
      var gl = [["時間", "遊戲或教材", "班級", "座號", "答對", "作答", "答錯的題目"]], sum = {};
      got.games.forEach(function (r) {
        var d = r.data || {}; gl.push([when(r.created_at), r.title || r.game, r.class_name, r.seat || "大螢幕", d.right, d.total, wrongText(r)]);
        if (r.seat) { var k = (r.class_name || "未指定") + "#" + r.seat, o = sum[k] = sum[k] || { c: r.class_name || "未指定", s: r.seat, n: 0, r: 0, t: 0 }; o.n++; o.r += +d.right || 0; o.t += +d.total || 0; }
      });
      files.push({ name: "作答紀錄.csv", text: csv(gl) });
      var st = Object.keys(sum).map(function (k) { return sum[k]; }).sort(function (a, b) { return a.c.localeCompare(b.c) || a.s - b.s; });
      html.push("<h2>遊戲與測驗作答（" + got.games.length + " 筆）</h2><p>每一筆的內容在「作答紀錄.csv」。</p><table><tr><th>班級</th><th>座號</th><th>次數</th><th>答對／作答</th><th>比率</th></tr>" + st.map(function (o) { return "<tr><td>" + esc(o.c) + "</td><td>" + o.s + "</td><td>" + o.n + "</td><td>" + o.r + " / " + o.t + "</td><td>" + (o.t ? Math.round(o.r * 100 / o.t) + "%" : "") + "</td></tr>"; }).join("") + "</table>");
    }
    files.push({ name: "原始資料.json", text: JSON.stringify(got) });
    files.unshift({ name: "封存瀏覽.html", text: '<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>教室小書櫃封存 ' + esc(day) + "</title><style>body{font:17px/1.7 'Noto Sans TC','Microsoft JhengHei',sans-serif;max-width:1200px;margin:0 auto;padding:24px;color:#1E3A34}h2{border-bottom:3px solid #23784B;margin-top:2em}.g{display:grid;grid-template-columns:repeat(auto-fill,minmax(260px,1fr));gap:14px}figure{margin:0;border:1px solid #ccc;border-radius:12px;padding:10px;break-inside:avoid}img{width:100%;height:auto}table{border-collapse:collapse}td,th{border:1px solid #ccc;padding:4px 12px;text-align:left}</style><h1>教室小書櫃封存</h1><p>" + esc(day) + "・" + esc(S.cls === "*" ? "全部班級" : S.cls) + "。只有班級和座號，沒有姓名。請先把壓縮檔解開，再打開這個檔案，圖片才看得到。</p>" + html.join("") + "</html>" });
    return files;
  }

  /* ---------- 畫面 ---------- */
  function msg(id, t, kind) { $(id).className = "msg" + (kind ? " " + kind : ""); $(id).textContent = t || ""; }
  function lock() { /* 換了範圍或還沒下載：不能清空 */
    S.got = null; $("arSeen").checked = false; $("arSeen").disabled = true; disarm(); $("arClear").disabled = true; $("arStep3").setAttribute("aria-disabled", "true");
  }
  var armT = 0;
  function disarm() { clearTimeout(armT); var b = $("arClear"); b.classList.remove("armed"); b.textContent = "清空網站上的這些資料"; }
  function chips(box, list, on, click) {
    box.innerHTML = "";
    list.forEach(function (x) { var b = document.createElement("button"); b.type = "button"; b.className = "b sm"; b.textContent = x[1]; b.setAttribute("aria-pressed", String(on(x[0]))); b.disabled = S.busy; b.addEventListener("click", function () { click(x[0]); }); box.appendChild(b); });
  }
  var tick = 0;
  function draw() {
    chips($("arCls"), [["*", "全部班級"]].concat(S.classes.map(function (c) { return [c, c]; })), function (v) { return v === S.cls; }, function (v) { S.cls = v; change(); });
    chips($("arWhat"), KINDS.map(function (d) { return [d.k, (S.on[d.k] ? "☑ " : "☐ ") + d.t]; }), function (v) { return S.on[v]; }, function (v) { S.on[v] = !S.on[v]; change(); });
  }
  function change() { lock(); msg("arMsg"); msg("arMsg2"); draw(); recount(); }
  function recount() {
    var me = ++tick, ds = picked(); $("arCount").textContent = ds.length ? "計算中…" : "請至少選一種內容。"; $("arDown").disabled = true;
    if (!ds.length) return;
    Promise.all(ds.map(count)).then(function (ns) {
      if (me !== tick) return; var sum = ns.reduce(function (a, b) { return a + b; }, 0);
      $("arCount").textContent = "目前網站上有：" + ds.map(function (d, i) { return (d.short || d.t) + " " + ns[i] + " " + d.unit; }).join("、") + "。"; $("arDown").disabled = !sum || S.busy;
    }).catch(function () { if (me === tick) $("arCount").textContent = "讀取失敗，請確認網路後再按一次分頁。"; });
  }
  function busy(v) { S.busy = v; $("arDown").disabled = v; draw(); }

  $("arDown").addEventListener("click", function () {
    var ds = picked(), got = {}; lock(); busy(true); msg("arMsg2"); msg("arMsg", "下載中…");
    ds.reduce(function (p, d) { return p.then(function () { return readAll(d); }).then(function (r) { got[d.k] = r; }); }, Promise.resolve()).then(function () {
      var d = new Date(), name = "教室小書櫃封存-" + d.getFullYear() + ("0" + (d.getMonth() + 1)).slice(-2) + ("0" + d.getDate()).slice(-2) + (S.cls === "*" ? "" : "-" + safe(S.cls)) + ".zip";
      var blob = zip(buildFiles(got)), a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 60000);
      S.got = got; busy(false);
      msg("arMsg", "已經下載「" + name + "」（" + (blob.size / 1048576).toFixed(1) + " MB）：" + ds.map(function (x) { return (x.short || x.t) + " " + got[x.k].length + " " + x.unit; }).join("、") + "。請到「下載」資料夾解開來看一下。", "ok");
      $("arSeen").disabled = false; $("arStep3").removeAttribute("aria-disabled");
    }).catch(function () { busy(false); msg("arMsg", "下載沒有完成，網站上的資料都還在。請確認網路後再下載一次。", "err"); });
  });
  $("arSeen").addEventListener("change", function () { disarm(); $("arClear").disabled = !(this.checked && S.got); });

  /* 刪除一種內容，回傳實際刪掉幾筆 */
  function del(path) { return CLS.api("rest/v1/" + path, { method: "DELETE", headers: { Prefer: "return=minimal,count=exact" } }).then(ok).then(function (r) { return total(r) || 0; }); }
  function wipe(d, rows) {
    var n = 0, jobs = [];
    if (d.k === "avatars") jobs = rows.map(function (r) { return d.table + "?class_name=eq." + encodeURIComponent(r.class_name) + "&seat=eq." + r.seat + "&updated_at=eq." + encodeURIComponent(r.updated_at); });
    else {
      var max = d.stamp ? rows.reduce(function (m, r) { return Date.parse(r[d.stamp]) > Date.parse(m) ? r[d.stamp] : m; }, rows.length ? rows[0][d.stamp] : "") : "";
      for (var i = 0; i < rows.length; i += 80) jobs.push(d.table + "?id=in.(" + rows.slice(i, i + 80).map(function (r) { return r.id; }).join(",") + ")" + (max ? "&" + d.stamp + "=lte." + encodeURIComponent(max) : ""));
    }
    return jobs.reduce(function (p, q) { return p.then(function () { return del(q); }).then(function (k) { n += k; msg("arMsg2", "清空中…" + (d.short || d.t) + " " + n + " / " + rows.length); }); }, Promise.resolve()).then(function () { return n; });
  }
  $("arClear").addEventListener("click", function () {
    if (!S.got || !$("arSeen").checked) return;
    var got = S.got, ds = KINDS.filter(function (d) { return got[d.k] && got[d.k].length; }), b = $("arClear");
    if (!b.classList.contains("armed")) {
      b.classList.add("armed"); b.textContent = "確定永久刪除 " + ds.map(function (d) { return (d.short || d.t) + " " + got[d.k].length + " " + d.unit; }).join("、") + "？再按一次";
      armT = setTimeout(disarm, 8000); return;
    }
    lock(); busy(true); var done = [];
    ds.reduce(function (p, d) { return p.then(function () { return wipe(d, got[d.k]); }).then(function (n) { done.push((d.short || d.t) + " " + n + " " + d.unit); }); }, Promise.resolve()).then(function () {
      busy(false); msg("arMsg2", "已經清空：" + done.join("、") + "。", "ok"); recount();
    }).catch(function () { busy(false); msg("arMsg2", "清空到一半中斷了" + (done.length ? "（已清空：" + done.join("、") + "）" : "") + "。剩下的資料都還在，請確認網路後重新下載、再清空一次。", "err"); recount(); });
  });

  document.querySelector('.ptabs [data-p="pArc"]').addEventListener("click", function () {
    if (S.busy) return;
    CLS.api("rest/v1/class_list?select=name&order=sort.asc,name.asc").then(ok).then(function (r) { return r.json(); }).then(function (l) { S.classes = l.map(function (c) { return c.name; }); draw(); }).catch(function () {});
    draw(); recount();
  });
})();
