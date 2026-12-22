/* 教室小書櫃｜補充教材共用互動元件
   KIT.quiz(el, [{q, o:[...], a:index, e:"說明"}])
   KIT.ox(el, [{s:"敘述", a:true/false, e:"說明"}])
   KIT.order(el, {steps:[{t:"名稱", d:"說明"}], done:"完成訊息"})
   KIT.sort(el, {bins:[{id, t, d}], items:[{t, bin, e}]})
   KIT.stepper(el, steps, render(i, step))   -> {go(i)}
   KIT.shuffle(arr)
   KIT.track(el, 種類, 題數)  作答紀錄：上面幾種互動都已經內建，教材自己寫的互動也可以用（說明在 track 上面） */
(function () {
  function h(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  }
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; }
    return a;
  }
  function scoreBar(el, total, onReset) {
    var bar = h("div", "k-score");
    var s = h("span", "", "答對 0 / " + total);
    var b = h("button", "btn", "全部重來"); b.type = "button";
    b.addEventListener("click", onReset);
    bar.appendChild(s); bar.appendChild(b); el.appendChild(bar);
    return function (r, n) { s.textContent = (n === total ? "全部完成！" : "") + "答對 " + r + " / " + total; };
  }

  /* ---------- 作答紀錄 ----------
     學生模式（掃 QR Code、選好座號）時，把這個互動每一題的作答傳回老師後台（assets/stats.js 的 STATS.send）。
     老師自己打開不會記錄。每次「全部重來／再玩一次」算新的一次，後台用第一次和最近一次做前後比較。
       var tk = KIT.track(el, "小測驗", 總題數);
       tk.hit(題號, 題目, 是否答對, 學生選的, 正確答案, 這一題是否結束)
     全部做完時傳送一次；還沒做完就換站或離開頁面時，先傳目前做到的部分（data.part=true），
     之後做完會用同一個 session 再傳一次，後台只看最後那一筆。 */
  var tracks = [];
  function plain(t) { var d = document.createElement("div"); d.innerHTML = t == null ? "" : String(t); return d.textContent.replace(/\s+/g, " ").trim(); }
  function track(el, kind, total) {
    var items = {}, sent = "", sid = "k" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    var tk = {
      el: el,
      hit: function (i, q, ok, pick, ans, end) {
        var it = items[i] = items[i] || { q: plain(q), ok: true, tries: 0, r: plain(ans) };
        if (it.done) return;
        it.tries++;
        if (!ok) { it.ok = false; (it.w = it.w || []).push(plain(pick)); }
        if (end) it.done = ok;
        if (end) it.end = true;
        var n = 0; for (var k in items) if (items[k].end) n++;
        if (n >= total) tk.send(false);
      },
      send: function (part) {
        if (!window.CLS_STU || !window.CLS_STU.on || !window.CLS_STU.seat || !window.STATS) return;
        var list = Object.keys(items).map(function (k) { return items[k]; }), key = JSON.stringify(list);
        if (!list.length || key === sent) return;
        var file = location.pathname.split("/").pop().replace(/\.html$/, "");
        var sec = el.closest(".k-sec, main section, body > section"), h1 = document.querySelector("h1");
        var lesson = plain((h1 || {}).innerHTML || document.title), st = sec ? plain((sec.querySelector("h2") || {}).innerHTML) : "";
        sent = key;
        window.STATS.send(("q-" + file).toLowerCase().replace(/[^a-z0-9-]/g, "-").slice(0, 40), {
          title: lesson + "・" + (st || kind), session: sid, quiet: part,
          data: {
            right: list.filter(function (x) { return x.ok; }).length, total: list.length, all: total, part: part || undefined,
            kind: kind, act: el.id || kind, lesson: lesson, station: st,
            items: list.map(function (x) { return { q: x.q, ok: x.ok, tries: x.tries, w: x.w, r: x.r, done: x.done }; })
          }
        });
      }
    };
    /* 重來時換成新的一次；舊的那一次沒做完也先傳 */
    tracks = tracks.filter(function (t) { if (t.el !== el) return true; t.send(true); return false; });
    tracks.push(tk);
    return tk;
  }
  function sendParts() { tracks.forEach(function (t) { t.send(true); }); }
  window.addEventListener("kit-page", sendParts);
  document.addEventListener("visibilitychange", function () { if (document.hidden) sendParts(); });

  function quiz(el, qs) {
    function build() {
      var tk = track(el, "小測驗", qs.length);
      el.innerHTML = "";
      var grid = h("div", "k-quiz"); el.appendChild(grid);
      var res = {}, upd;
      qs.forEach(function (x, i) {
        var d = h("div", "k-q");
        d.appendChild(h("p", "qt", (i + 1) + ". " + x.q));
        var opts = h("div", "opts"); d.appendChild(opts);
        var fb = h("p", "fb"); fb.setAttribute("aria-live", "polite"); d.appendChild(fb);
        x.o.forEach(function (t, k) {
          var b = h("button", "", t); b.type = "button";
          b.addEventListener("click", function () {
            if (i in res) return;
            var ok = k === x.a; res[i] = ok;
            opts.querySelectorAll("button").forEach(function (z, zi) {
              if (zi === x.a) z.classList.add("right"); else if (z === b) z.classList.add("wrong");
            });
            d.classList.add(ok ? "done-r" : "done-w");
            fb.className = "fb " + (ok ? "ok" : "no");
            fb.textContent = (ok ? "答對了！" : "再想想！正確答案是「" + x.o[x.a] + "」。") + (x.e || "");
            var r = 0, n = 0; for (var key in res) { n++; if (res[key]) r++; }
            upd(r, n);
            tk.hit(i, x.q, ok, t, x.o[x.a], true);
          });
          opts.appendChild(b);
        });
        grid.appendChild(d);
      });
      upd = scoreBar(el, qs.length, build);
    }
    build();
  }

  function ox(el, items) {
    function build() {
      var tk = track(el, "是非題", items.length);
      el.innerHTML = "";
      var grid = h("div", "k-quiz"); el.appendChild(grid);
      var res = {}, upd;
      items.forEach(function (x, i) {
        var d = h("div", "k-q");
        d.appendChild(h("p", "qt", (i + 1) + ". " + x.s));
        var row = h("div", "k-ox"); d.appendChild(row);
        var fb = h("p", "fb"); fb.setAttribute("aria-live", "polite"); d.appendChild(fb);
        [["O", true], ["X", false]].forEach(function (p) {
          var b = h("button", "", p[0]); b.type = "button"; b.setAttribute("aria-label", p[1] ? "對" : "錯");
          b.addEventListener("click", function () {
            if (i in res) return;
            var ok = p[1] === x.a; res[i] = ok;
            row.querySelectorAll("button").forEach(function (z) {
              var isAns = (z.textContent === "O") === x.a;
              if (isAns) z.classList.add("right"); else if (z === b) z.classList.add("wrong");
            });
            d.classList.add(ok ? "done-r" : "done-w");
            fb.className = "fb " + (ok ? "ok" : "no");
            fb.textContent = (ok ? "答對了！" : "再想想！") + "正確答案是 " + (x.a ? "O" : "X") + "。" + (x.e || "");
            var r = 0, n = 0; for (var key in res) { n++; if (res[key]) r++; }
            upd(r, n);
            tk.hit(i, x.s, ok, p[0], x.a ? "O" : "X", true);
          });
          row.appendChild(b);
        });
        grid.appendChild(d);
      });
      upd = scoreBar(el, items.length, build);
    }
    build();
  }

  function order(el, cfg) {
    var steps = cfg.steps;
    function build() {
      var tk = track(el, "排順序", steps.length), names = steps.map(function (s) { return plain(s.t); });
      function ask(i) { var h2 = (el.closest("section") || document).querySelector("h2"); return i ? "「" + names[i - 1] + "」的下一步是？" : "第一步要做什麼？" + (h2 ? "（" + plain(h2.innerHTML) + "）" : ""); }
      el.innerHTML = "";
      var wrap = h("div", "k-order"); el.appendChild(wrap);
      var slots = h("div", "slots"); wrap.appendChild(slots);
      var slotEls = steps.map(function (_, i) {
        var s = h("div", "slot", '<span class="n">第 ' + (i + 1) + ' 步</span><b>？</b>');
        slots.appendChild(s); return s;
      });
      wrap.appendChild(h("p", "muted", cfg.hint || "依照正確順序，點下面的卡片。"));
      var pool = h("div", "pool"); wrap.appendChild(pool);
      var msg = h("div", "say"); msg.setAttribute("aria-live", "polite");
      msg.innerHTML = '<div class="t">提示</div><p>' + (cfg.start || "想一想，第一步要做什麼？") + "</p>";
      wrap.appendChild(msg);
      var next = 0;
      shuffle(steps.map(function (s, i) { return { s: s, i: i }; })).forEach(function (o) {
        var b = h("button", "", o.s.t); b.type = "button";
        b.addEventListener("click", function () {
          tk.hit(next, ask(next), o.i === next, o.s.t, names[next], o.i === next);
          if (o.i === next) {
            var sl = slotEls[next];
            sl.classList.remove("wrongpos"); sl.classList.add("filled", "pop-in");
            sl.querySelector("b").textContent = o.s.t;
            b.disabled = true;
            msg.className = "say good";
            msg.innerHTML = '<div class="t">第 ' + (next + 1) + " 步：" + o.s.t + "</div><p>" + (o.s.d || "") + "</p>";
            next++;
            if (next === steps.length) {
              var again = h("button", "btn fill", "再玩一次"); again.type = "button";
              again.addEventListener("click", build);
              msg.innerHTML += '<p style="margin-top:.5rem"><b>' + (cfg.done || "全部排對了！") + "</b></p>";
              msg.appendChild(again);
            }
          } else {
            var cur = slotEls[next]; cur.classList.add("wrongpos");
            setTimeout(function () { cur.classList.remove("wrongpos"); }, 600);
            msg.className = "say bad";
            msg.innerHTML = '<div class="t">還不是這一步</div><p>「' + o.s.t + "」" + (o.s.why || "不是現在要做的事，再想想。") + "</p>";
          }
        });
        pool.appendChild(b);
      });
    }
    build();
  }

  function sort(el, cfg) {
    function build() {
      var tk = track(el, "分類", cfg.items.length);
      el.innerHTML = "";
      var wrap = h("div", "k-sort"); el.appendChild(wrap);
      wrap.appendChild(h("p", "muted", cfg.hint || "先點一張卡片，再點它屬於的格子。"));
      var items = h("div", "items"); wrap.appendChild(items);
      var bins = h("div", "bins"); wrap.appendChild(bins);
      var msg = h("div", "say msg"); msg.setAttribute("aria-live", "polite");
      msg.innerHTML = '<div class="t">提示</div><p>' + (cfg.start || "選一張卡片開始。") + "</p>";
      wrap.appendChild(msg);
      var picked = null, left = cfg.items.length, right = 0;
      var binEls = {};
      cfg.bins.forEach(function (b) {
        var be = h("button", "bin", "<h4>" + b.t + "</h4>" + (b.d ? '<span class="muted" style="font-size:.85rem">' + b.d + "</span>" : "") + '<div class="got"></div>');
        be.type = "button";
        be.addEventListener("click", function () {
          if (!picked) { msg.className = "say msg"; msg.innerHTML = '<div class="t">提示</div><p>先點上面的一張卡片喔！</p>'; return; }
          var it = picked.it, want = cfg.bins.filter(function (z) { return z.id === it.bin; })[0];
          tk.hit(cfg.items.indexOf(it), "「" + plain(it.t) + "」是哪一類？", it.bin === b.id, b.t, want && want.t, it.bin === b.id);
          if (it.bin === b.id) {
            be.querySelector(".got").appendChild(h("span", "pop-in", it.t));
            picked.btn.remove(); left--; right++;
            msg.className = "say msg good";
            msg.innerHTML = '<div class="t">答對了</div><p>' + (it.e || "") + "</p>";
          } else {
            picked.btn.setAttribute("aria-pressed", "false");
            msg.className = "say msg bad";
            msg.innerHTML = '<div class="t">再想想</div><p>「' + it.t + "」不屬於「" + b.t + "」。" + (it.hint || "") + "</p>";
          }
          picked = null;
          Object.keys(binEls).forEach(function (k) { binEls[k].classList.remove("ready"); });
          if (!left) {
            var again = h("button", "btn fill", "再玩一次"); again.type = "button";
            again.addEventListener("click", build);
            msg.innerHTML += '<p style="margin-top:.5rem"><b>' + (cfg.done || "全部分類完成！") + "</b></p>";
            msg.appendChild(again);
          }
        });
        binEls[b.id] = be; bins.appendChild(be);
      });
      shuffle(cfg.items).forEach(function (it) {
        var btn = h("button", "", it.t); btn.type = "button"; btn.setAttribute("aria-pressed", "false");
        btn.addEventListener("click", function () {
          items.querySelectorAll("button").forEach(function (z) { z.setAttribute("aria-pressed", "false"); });
          btn.setAttribute("aria-pressed", "true"); picked = { it: it, btn: btn };
          Object.keys(binEls).forEach(function (k) { binEls[k].classList.add("ready"); });
        });
        items.appendChild(btn);
      });
    }
    build();
  }

  function stepper(el, steps, render) {
    var cur = 0;
    el.classList.add("k-step");
    var dots = h("div", "dots"); el.appendChild(dots);
    var body = h("div", ""); body.setAttribute("aria-live", "polite"); el.appendChild(body);
    var row = h("div", "btnrow"); el.appendChild(row);
    var prev = h("button", "btn", "← 上一步"); prev.type = "button";
    var next = h("button", "btn fill", "下一步 →"); next.type = "button";
    row.appendChild(prev); row.appendChild(next);
    var ds = steps.map(function (_, i) {
      var d = h("button", ""); d.type = "button"; d.setAttribute("aria-label", "第 " + (i + 1) + " 步");
      d.addEventListener("click", function () { go(i); }); dots.appendChild(d); return d;
    });
    function go(i) {
      cur = Math.max(0, Math.min(steps.length - 1, i));
      ds.forEach(function (d, k) { d.classList.toggle("on", k <= cur); });
      prev.disabled = cur === 0; next.disabled = cur === steps.length - 1;
      render(cur, steps[cur], body);
    }
    prev.addEventListener("click", function () { go(cur - 1); });
    next.addEventListener("click", function () { go(cur + 1); });
    go(0);
    return { go: go };
  }

  window.KIT = { quiz: quiz, ox: ox, order: order, sort: sort, stepper: stepper, shuffle: shuffle, h: h, track: track };

  /* ---------- 分站換頁 ----------
     有 .k-nav 的教材會自動變成「一站一頁」：
     封面＝標題和各站卡片；點某一站後，標題區縮成最上面的一排頁籤（點頁籤換站），
     畫面左右兩邊有上一站／下一站的大按鈕，簡報筆（PageUp／PageDown）和鍵盤左右鍵也能換站。
     每個 section.k-sec 是一頁（沒列在目錄裡的，例如「挑戰」，也會自動加進目錄）；資料來源（.k-foot）放在最後一頁。
     網址 #id 會記住目前在哪一站；換站時發出 window 事件 "kit-page"（detail.id），上課工具的畫筆會依站分開保存。
     不想分頁的教材：<body data-paged="off">。
     太長的站可以再分段：在 .wrap 底下的元素加 data-part="段名"，從它開始到下一個 data-part 之前是一段，
     第一個 data-part 之前的（標題、引言）每一段都看得到。一次顯示一段，上一站／下一站和簡報筆會先走完各段。 */
  function parts(sec) {
    var wrap = sec.querySelector(".wrap"), list = [], cur = 0;
    if (!wrap) return null;
    [].forEach.call(wrap.children, function (e) {
      if (e.hasAttribute("data-part")) list.push({ t: e.getAttribute("data-part"), els: [] });
      if (list.length) list[list.length - 1].els.push(e);
    });
    if (list.length < 2) return null;
    var bar = h("div", "k-parts"); bar.setAttribute("role", "group"); bar.setAttribute("aria-label", "這一站的各段");
    var bs = list.map(function (p, i) {
      var b = h("button", ""); b.type = "button"; b.innerHTML = "<span>" + (i + 1) + "</span>"; b.appendChild(document.createTextNode(p.t));
      b.addEventListener("click", function () { P.go(i); window.scrollTo(0, 0); }); bar.appendChild(b); return b;
    });
    wrap.insertBefore(bar, list[0].els[0]);
    var P = {
      n: list.length, at: function () { return cur; },
      find: function (el) { var k = -1; list.forEach(function (p, i) { p.els.forEach(function (e) { if (e.contains(el)) k = i; }); }); return k; },
      go: function (i) {
        cur = Math.max(0, Math.min(list.length - 1, i));
        list.forEach(function (p, k) { p.els.forEach(function (e) { e.classList.toggle("k-off", k !== cur); }); });
        bs.forEach(function (b, k) { if (k === cur) b.setAttribute("aria-current", "step"); else b.removeAttribute("aria-current"); });
        if (P.on) P.on();
        /* 原本隱藏時量不到大小的圖表，切換後重新排版 */
        setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 0);
      }
    };
    return P;
  }
  function paged() {
    var head = document.querySelector(".k-head"), nav = document.querySelector(".k-nav");
    var secs = [].slice.call(document.querySelectorAll("section.k-sec"));
    if (!head || !nav || secs.length < 2 || document.body.getAttribute("data-paged") === "off") return;
    var foot = document.querySelector(".k-foot");
    var title = (head.querySelector("h1") || {}).textContent || document.title;

    /* 每一站的名稱：目錄卡片上的「第 N 站」＋粗體名稱；沒在目錄裡的從段落標題取 */
    var pages = secs.map(function (sec, i) {
      if (!sec.id) sec.id = "page" + (i + 1);
      var a = nav.querySelector('a[href="#' + sec.id + '"]'), no, name;
      if (a) { no = (a.querySelector(".no") || {}).textContent || ""; name = (a.querySelector("b") || {}).textContent || ""; }
      else {
        no = (sec.querySelector(".k-sec-head .no") || {}).textContent || "";
        name = (sec.querySelector("h2") || {}).textContent || "";
        if (name.length > 10) name = name.slice(0, 10) + "…";
        var c = h("a", "", '<span class="no"></span><b></b><span></span>');
        c.href = "#" + sec.id; c.querySelector(".no").textContent = no; c.querySelector("b").textContent = name;
        var full = (sec.querySelector("h2") || {}).textContent || "";
        c.querySelector("span:last-child").textContent = full !== name ? full : "";
        nav.appendChild(c);
      }
      return { id: sec.id, sec: sec, no: no.trim(), name: name.trim(), parts: parts(sec) };
    });

    document.documentElement.classList.add("k-paged");
    /* 大螢幕把情境插圖放到右邊（kit.css 的 .k-wide）。第三單元第三課的 5 份動畫還在重做，先不套用 */
    if (!/\/u3-3[a-e]-/.test(location.pathname)) {
      document.documentElement.classList.add("k-wide");
      /* 只有 1～2 張插圖的才移到旁邊；更多張的是互相比較用，維持原本一排 */
      [].forEach.call(document.querySelectorAll(".k-pics"), function (g) { if (g.children.length < 3) g.classList.add("few"); });
    }
    /* 封面上「從第 1 站開始」 */
    var start = h("div", "k-start"); var sb = h("button", "btn fill", "從" + (pages[0].no || "第一站") + "開始 →"); sb.type = "button";
    start.appendChild(sb); nav.parentNode.insertBefore(start, nav.nextSibling);

    /* 最上面的頁籤列 */
    var bar = h("nav", "k-tabs"); bar.setAttribute("aria-label", "各站");
    var home = h("button", "k-tab k-home", "☰ 目錄"); home.type = "button"; bar.appendChild(home);
    var tl = h("span", "k-tt"); tl.textContent = title; bar.appendChild(tl);
    var list = h("div", "k-tablist"); bar.appendChild(list);
    var tabs = pages.map(function (p, i) {
      var b = h("button", "k-tab"); b.type = "button";
      b.innerHTML = '<span class="no"></span><b></b>';
      b.querySelector(".no").textContent = p.no || ("第 " + (i + 1) + " 頁");
      b.querySelector("b").textContent = p.name;
      b.addEventListener("click", function () { go(i); });
      list.appendChild(b); return b;
    });
    document.body.insertBefore(bar, document.body.firstChild);

    /* 左右兩邊的上一站／下一站 */
    var prev = h("button", "k-side k-prev", "<span aria-hidden=\"true\">‹</span><small></small>"); prev.type = "button";
    var next = h("button", "k-side k-next", "<span aria-hidden=\"true\">›</span><small></small>"); next.type = "button";
    document.body.appendChild(prev); document.body.appendChild(next);

    var cur = -1;
    /* 老師上到哪一站：書櫃首頁的「接著上」會用（學生模式不記） */
    function saveAt(i) {
      if (window.CLS_STU && window.CLS_STU.on) return;
      try {
        var m = JSON.parse(localStorage.getItem("shelfAt") || "{}") || {}, u = "lessons/" + location.pathname.split("/").pop();
        m[u] = { id: pages[i].id, no: pages[i].no, name: pages[i].name, i: i + 1, n: pages.length, t: Date.now() };
        var ks = Object.keys(m).sort(function (a, b) { return m[b].t - m[a].t; }); ks.slice(30).forEach(function (k) { delete m[k]; });
        localStorage.setItem("shelfAt", JSON.stringify(m));
      } catch (e) {}
    }
    function fire(id) { try { window.dispatchEvent(new CustomEvent("kit-page", { detail: { id: id, part: cur >= 0 && pages[cur].parts ? pages[cur].parts.at() : 0 } })); } catch (e) {} }
    function cover() {
      cur = -1;
      document.documentElement.classList.remove("k-in");
      head.hidden = false; secs.forEach(function (s) { s.hidden = true; }); if (foot) foot.hidden = true;
      bar.hidden = true; prev.hidden = next.hidden = true;
      try { history.replaceState(null, "", location.pathname + location.search); } catch (e) {}
      window.scrollTo(0, 0); fire("");
      setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 0);
    }
    /* 左右按鈕：站裡還有下一段就先換段 */
    function sides() {
      var p = pages[cur], P = p && p.parts, pp = pages[cur - 1], np = pages[cur + 1];
      var pPart = P && P.at() > 0, nPart = P && P.at() < P.n - 1;
      prev.hidden = !pp && !pPart; next.hidden = !np && !nPart;
      prev.querySelector("small").textContent = pPart ? "上一段" : pp ? pp.no || "上一頁" : "";
      prev.setAttribute("aria-label", pPart ? "上一段" : pp ? "上一站：" + pp.name : "");
      next.querySelector("small").textContent = nPart ? "下一段" : np ? np.no || "下一頁" : "";
      next.setAttribute("aria-label", nPart ? "下一段" : np ? "下一站：" + np.name : "");
    }
    /* 換段時發出 kit-part（detail.id、detail.part），畫筆筆跡依段分開 */
    function onPart() {
      if (cur < 0) return; sides();
      try { window.dispatchEvent(new CustomEvent("kit-part", { detail: { id: pages[cur].id, part: pages[cur].parts ? pages[cur].parts.at() : 0 } })); } catch (e) {}
    }
    pages.forEach(function (p) { if (p.parts) { p.parts.on = onPart; p.parts.go(0); } });
    function step(d) {
      var P = pages[cur].parts;
      if (P && P.at() + d >= 0 && P.at() + d < P.n) { P.go(P.at() + d); window.scrollTo(0, 0); return; }
      if (cur + d < 0 || cur + d >= pages.length) return;
      go(cur + d);
      /* 往回走時停在前一站的最後一段 */
      P = pages[cur].parts; if (P) P.go(d < 0 ? P.n - 1 : 0);
    }
    function go(i, keepScroll) {
      i = Math.max(0, Math.min(pages.length - 1, i));
      var changed = i !== cur; cur = i;
      document.documentElement.classList.add("k-in");
      head.hidden = true; bar.hidden = false;
      secs.forEach(function (s, k) { s.hidden = k !== i; });
      if (foot) foot.hidden = i !== pages.length - 1;
      tabs.forEach(function (t, k) { if (k === i) t.setAttribute("aria-current", "page"); else t.removeAttribute("aria-current"); });
      sides(); saveAt(i);
      try { history.replaceState(null, "", "#" + pages[i].id); } catch (e) {}
      if (!keepScroll) window.scrollTo(0, 0);
      tabs[i].scrollIntoView({ block: "nearest", inline: "center" });
      if (changed) fire(pages[i].id);
      /* 原本隱藏時量不到大小的圖表、畫布，切換後重新排版 */
      setTimeout(function () { window.dispatchEvent(new Event("resize")); }, 0);
    }
    home.addEventListener("click", cover);
    sb.addEventListener("click", function () { go(0); });
    prev.addEventListener("click", function () { step(-1); });
    next.addEventListener("click", function () { step(1); });

    /* 頁面裡的 #連結：跳到那一站（站內的位置也會捲過去） */
    document.addEventListener("click", function (e) {
      var a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a) return;
      var id = decodeURIComponent(a.getAttribute("href").slice(1)); if (!id) return;
      var t = document.getElementById(id); if (!t) return;
      var k = -1; pages.forEach(function (p, i) { if (p.sec === t || p.sec.contains(t)) k = i; });
      if (k < 0) return;
      e.preventDefault(); go(k, t !== pages[k].sec);
      var P = pages[k].parts, at = P ? P.find(t) : -1; if (at >= 0) P.go(at);
      if (t !== pages[k].sec) setTimeout(function () { t.scrollIntoView({ block: "start" }); }, 30);
    });

    /* 簡報筆與鍵盤：在輸入框、滑桿等元件裡按方向鍵時不換站 */
    document.addEventListener("keydown", function (e) {
      if (cur < 0 || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey) return;
      var t = e.target;
      if (t.closest && t.closest("input,textarea,select,[contenteditable],[role=slider],.ct-panel,.ct-big,.ct-wb,.ct-pen,dialog,.srcdlg")) return;
      if (e.key === "PageDown" || e.key === "ArrowRight") { if (!next.hidden) { e.preventDefault(); step(1); } }
      else if (e.key === "PageUp" || e.key === "ArrowLeft") { if (!prev.hidden) { e.preventDefault(); step(-1); } }
    });

    /* 網址的 #站 改變（例如按瀏覽器的上一頁）時，跟著換站 */
    window.addEventListener("hashchange", function () {
      var id = decodeURIComponent(location.hash.slice(1)), k = -1;
      pages.forEach(function (p, i) { if (p.id === id) k = i; });
      if (k >= 0 && k !== cur) go(k); else if (!id && cur >= 0) cover();
    });
    var hid = decodeURIComponent(location.hash.slice(1)), at = -1;
    pages.forEach(function (p, i) { if (p.id === hid) at = i; });
    if (at >= 0) {
      /* 直接用 #站 打開時，瀏覽器會自己捲到那一段；改回從頁面最上面開始 */
      try { history.scrollRestoration = "manual"; } catch (e) {}
      go(at);
      window.addEventListener("load", function () { window.scrollTo(0, 0); });
      setTimeout(function () { window.scrollTo(0, 0); }, 50);
    } else cover();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", paged);
  else setTimeout(paged, 0);
})();
