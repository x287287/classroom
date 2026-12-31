/* 教室小書櫃｜離線用的 Service Worker
   第一次打開網站時，把首頁、所有教材、共用檔和字型存到這台電腦。
   之後有網路時一律先抓最新版（同時更新存檔），沒網路或網路太慢時改用存檔。
   新增檔案不用改這裡：教材清單會從 index.html 的 MATERIALS 自動讀取。 */
const CACHE = "classroom-v1";  /* 改這個名字會清掉舊存檔，重新存一次 */
const CORE = [
  "./", "index.html",
  "assets/fonts.css", "assets/kit.css", "assets/kit.js", "assets/scene.js", "assets/home-fab.js", "assets/class-tools.js", "assets/sync.js", "assets/submit.js", "assets/home-plan.js", "assets/home-plan-ui.js", "assets/home-plan.css", "assets/stats.js", "assets/live.js", "assets/seatlock.js", "lessons/view.html", "lessons/slides.html", "assets/fc.css", "assets/fc.js", "assets/feedback.js", "fb.html", "raid.html",
  "assets/vendor/qrcode.js", "join.html", "assets/avatar.js", "assets/raid3d.js", "assets/raid-host.js", "assets/raid-host.css", "assets/duel-host.js", "assets/duel.css", "assets/raid-student.js", "assets/raid-student.css", "assets/shelf.js", "assets/shelf.css", "assets/deck.js", "assets/deck.css", "assets/story-game.js", "assets/story-game.css", "assets/boss3d.js", "assets/ts-sim.js", "assets/ts-sim-world.js", "assets/ts-sim.css", "assets/avatar/parts.json", "assets/avatar/parts.glb",
  "assets/vendor/three/three.min.js", "assets/vendor/three/GLTFLoader.js", "assets/vendor/three/OrbitControls.js", "assets/vendor/three/SkeletonUtils.js",
  "lessons/data/u2-game-questions.js", "lessons/data/u3-game-questions.js", "lessons/data/u3-game-levels.js", "lessons/data/u2-story.js", "lessons/data/u3-story.js", "lessons/data/fc-low-story.js", "lessons/data/fc-mid-story.js", "lessons/data/fc-high-story.js", "lessons/data/ge-low-story.js", "lessons/data/ge-mid-story.js", "lessons/data/ge-high-story.js", "lessons/data/ts-sim-common.js", "lessons/data/ts-sim-g1.js", "lessons/data/ts-sim-g2.js", "lessons/data/ts-sim-g3.js", "lessons/data/ts-sim-g4.js", "lessons/data/ts-sim-g5.js", "lessons/data/ts-sim-g6.js"
];
const TIMEOUT = 4000;

async function precache() {
  const cache = await caches.open(CACHE);
  let lessons = [];
  try {
    const html = await (await fetch("index.html", { cache: "no-cache" })).text();
    lessons = [...html.matchAll(/url:\s*"(lessons\/[^"]+)"/g)].map(m => m[1]);
    /* 網站裡的 PDF（view.html?src=files/…）也一起存 */
    lessons = lessons.concat([...html.matchAll(/src=(files\/[^&"]+\.pdf)/g)].map(m => m[1]));
    /* 簡報播放器（slides.html?d=…&n=張數）：每張投影片和縮圖都先存好 */
    for (const m of html.matchAll(/slides\.html\?d=([\w-]+\/[\w-]+)&n=(\d+)/g)) {
      for (let i = 1; i <= +m[2]; i++) { const p = String(i).padStart(2, "0"); lessons.push(`files/${m[1]}/${p}.webp`, `files/${m[1]}/t${p}.webp`); }
    }
    /* 交通安全教材的情境插圖（Canva 生成） */
    lessons = lessons.concat(["g1-arcade", "g1-between", "g1-guard", "g1-raincoat", "g2-cross", "g2-stop", "g3-blind", "g3-busstop", "g3-turn", "g4-belt", "g4-bus", "g5-check", "g5-helmet", "g5-night", "g6-accident", "g6-jaywalk", "g6-rain", "g6-wave"].map(n => `files/traffic/${n}.webp`));
    /* 健康課第二、三單元的情境插圖（Canva 生成，2026-12-02） */
    lessons = lessons.concat(["u2-1b-match", "u2-1b-co", "u2-1b-nic", "u2-1c-free", "u2-1c-money", "u2-1c-help", "u2-1d-place", "u2-1d-ecig", "u2-1d-tell", "u2-2a-brake", "u2-2a-key", "u2-2a-taxi", "al-flush", "al-drunk", "al-addict", "bt-chew", "bt-tree", "bt-slope", "oc-mirror", "oc-check", "ds-think", "rf-park", "rf-pose", "hp-sign", "hp-home", "br-rehab", "br-garment", "br-friend", "bd-skin", "bh-pack", "bh-little", "fa-cool", "fa-myth", "fa-send", "ps-over", "ps-tied", "ps-good", "ft-camp", "ft-lid", "ft-away", "fe-alarm", "fe-ext", "ep-draw", "ep-meet", "ps-exit", "ps-look", "ps-block", "c119-call", "sr-stair", "er-touch", "er-close", "dc-drill", "sd-roll", "sd-low"].map(n => `files/health/${n}.webp`));
    /* 第三單元第三課動畫的人物圖（tools/figure 產生） */
    lessons = lessons.concat(["stairs", "room", "roll", "low", "desc"].flatMap(n => [`assets/figures/${n}.js`, `assets/figures/${n}.webp`]));
    /* 其他教材的靜態人物圖（tools/figure/stills.py 產生） */
    lessons = lessons.concat("baby bed belt00 belt11 belt12 belt21 belt22 belt32 chase1 chase2 coughkid cross dart diag front gma gpa guard heal hurt kidwalk kidx manA0 manA1 manA2 manA3 manB0 manB1 manB2 manB3 me0 me1 me2 mom move mumwalk no00 no01 no10 no11 pal1 pal2 phone rider scar suit suithi todd umb you".split(" ").map(n => `assets/figures/still/${n}.webp`));
    /* 友善校園、性別平等自製教材的情境插圖（Canva 生成，2026-12-02） */
    lessons = lessons.concat(["bs-bubble", "bs-tell", "bs-trust", "os-chat", "os-stop", "os-help", "sn-joke", "sn-no", "sn-ask", "sn-help", "om-rate", "om-real", "om-think", "gc-color", "gc-toys", "gc-jobs", "gh-all", "gh-tired", "gh-me", "mw-hurt", "mw-kind", "mw-stand", "md-watch", "md-remake", "md-princess", "pb-change", "pb-respect", "pb-ask", "hr-react", "hr-help"].map(n => `files/scenes/${n}.webp`));
  } catch (e) {}
  /* 情境挑戰的故事插圖：有 pics:true 的故事，每一關、每個結局各一張 files/story/<故事 id>/<關卡或結局 id>.webp */
  try {
    const w = {};
    for (const u of CORE.filter(u => /-story\.js$/.test(u))) new Function("window", await (await fetch(u, { cache: "no-cache" })).text())(w);
    for (const g of Object.values(w.FC_STORY || {})) for (const s of g.list) if (s.pics)
      lessons = lessons.concat([...Object.keys(s.nodes), ...Object.keys(s.ends)].map(k => `files/story/${s.id}/${k}.webp`));
  } catch (e) {}
  try {
    const fcss = await (await fetch("assets/fonts.css", { cache: "no-cache" })).text();
    lessons = lessons.concat([...fcss.matchAll(/url\('(fonts\/[^']+-site\.woff2[^']*)'\)/g)].map(m => "assets/" + m[1]));
  } catch (e) {}
  await Promise.all([...CORE, ...lessons].map(u =>
    fetch(u, { cache: "no-cache" }).then(r => { if (r.ok) return cache.put(u, r); }).catch(() => {})
  ));
}

self.addEventListener("install", e => { e.waitUntil(precache().then(() => self.skipWaiting())); });

self.addEventListener("activate", e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("message", e => { if (e.data === "precache") e.waitUntil(precache()); });

self.addEventListener("fetch", e => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET") return;

  /* 老師上傳的 PDF／圖片（Supabase 公開檔案）：先抓最新版，沒網路時用存檔 */
  if (url.origin !== location.origin) {
    if (/\.supabase\.co$/.test(url.hostname) && url.pathname.indexOf("/storage/v1/object/public/") === 0) {
      e.respondWith(fetch(req).then(r => {
        if (r.ok) { const c = r.clone(); caches.open(CACHE).then(cache => cache.put(req.url, c)); }
        return r;
      }).catch(() => caches.match(req.url).then(hit => hit || Promise.reject(new Error("offline")))));
    }
    return;
  }

  /* 字型網址帶有版本號（?v=…），同一個網址內容不會變：先用存檔 */
  if (url.pathname.endsWith(".woff2")) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => {
      if (r.ok) { const c = r.clone(); caches.open(CACHE).then(cache => cache.put(req, c)); }
      return r;
    })));
    return;
  }

  /* 其他檔案：先抓最新版，抓不到或太慢就用存檔 */
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    /* no-cache：每次都向 GitHub 確認有沒有新版（瀏覽器自己的暫存最多會留 10 分鐘舊版） */
    const net = fetch(req.url, { cache: "no-cache" }).then(r => {
      if (r.ok) cache.put(req, r.clone());
      return r;
    });
    net.catch(() => {});
    const timeout = new Promise(res => setTimeout(() => res(null), TIMEOUT));
    try {
      const r = await Promise.race([net, timeout]);
      if (r) return r;
    } catch (err) {}
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    if (req.mode === "navigate") {
      const home = await cache.match("index.html");
      if (home) return home;
    }
    return net;
  })());
});
