/* زمان خالص: تم‌ساز مشترک همه‌ی صفحه‌ها.
   - تم = ۱۰ رنگ + چند تنظیم سبک (گردی، درخشش، براکت، ذرات، حاشیه‌ی تیره، خط‌های پس‌زمینه، تصویر)
   - theme.live: حرکت تصویر، مه، رنگ‌بندی ساعت، و جلوه‌های درخشان ذهن‌خوان (ماه، شفق، برق کادرها، درخشش متن، نفسِ نور)
   - انتخاب و تم‌های ساخته‌شده در state.theme روی سرور ذخیره می‌شن؛ تصویر در پوشه‌ی bg کنار دیتابیس
   - تنظیم‌ها هر بار از نو «پاک‌سازی» می‌شن (clean)، پس فایل خراب یا دست‌کاری‌شده نمی‌تونه صفحه رو بهم بزنه */
(function () {
  var R = document.documentElement, LS = "zk.theme";
  var KEYS = [
    ["bg", "پس‌زمینه"], ["panel", "کارت‌ها"], ["ink", "متن"], ["muted", "متن کم‌رنگ"], ["border", "خط‌ها"],
    ["track", "مسیر نوارها"], ["study", "رنگ اصلی"], ["brk", "استراحت"], ["prj", "رنگ فرعی"], ["sec", "هشدار"],
  ];
  function mk(id, name, v, o) {
    var t = { id: id, name: name, v: v, r: 14, glow: 0, br: false, motes: false, vg: false, grid: false, img: "", dim: 55, blur: 0, tr: 0, fb: 0, fx: [], live: null };
    for (var k in o) t[k] = o[k];
    return t;
  }
  function pal(a) {
    var v = {};
    KEYS.forEach(function (k, i) { v[k[0]] = a[i]; });
    return v;
  }
  var PRESETS = [
    mk("forest", "جنگل شب", pal(["#101a15", "#172620", "#e4ebe5", "#8da396", "#26392f", "#1e2f27", "#8fc29b", "#d6b37a", "#a999d8", "#d97b73"])),
    mk("paper", "کاغذی گرم", pal(["#f2ede1", "#fffdf8", "#22262b", "#6b6f76", "#e2d8c4", "#ebe3d1", "#a8621f", "#2f6f68", "#7a5bd0", "#c94a4a"])),
    mk("dusk", "غروب بنفش", pal(["#17131f", "#211b2c", "#ece6f2", "#a094b3", "#342b45", "#2a2238", "#c8a2e0", "#e8a98f", "#8fb4e0", "#e07d8a"])),
    mk("charcoal", "زغال و کهربا", pal(["#151515", "#1e1e1e", "#ebe6dd", "#9a948a", "#2c2b29", "#262523", "#e0a64a", "#7fb7a8", "#a79bd6", "#d9786c"])),
    mk("gray", "خاکستری مینیمال", pal(["#ecedef", "#f9fafa", "#25282c", "#70767d", "#dcdfe3", "#e2e5e8", "#5f8079", "#a8865a", "#7d73a8", "#c25b55"]), { r: 10 }),
    mk("hud", "HUD آبی", pal(["#040d1a", "#071a30", "#eaf6ff", "#7fa6c9", "#2a4a6e", "#12304f", "#8fd0ff", "#6ee7d8", "#b79bff", "#ff8f8f"]),
      { r: 2, glow: 80, br: true, motes: true, vg: true, grid: true }),
  ];
  PRESETS[5].v.ln = "#cfeaff";
  /* تم‌های آرامش‌بخش (به ترتیب: روشن‌ها، بعد تیره‌ها). همه با گردی زیاد، درخشش کم و جلوه‌های خیلی آهسته */
  PRESETS.push(
    mk("mist", "مه صبحگاهی", pal(["#e9efec", "#f7faf8", "#26332e", "#6a7d75", "#d3ddd8", "#dde6e1", "#5f9a86", "#c9a46b", "#8a86c4", "#cf7a72"]), { r: 18 }),
    mk("ocean", "اقیانوس آرام", pal(["#e6f0f3", "#f6fafb", "#1f3239", "#62808a", "#cfe0e5", "#d8e7eb", "#3f8fa6", "#d1a76b", "#8d8fc9", "#d27b78"]), { r: 18 }),
    mk("lavender", "اسطوخودوس", pal(["#efecf5", "#faf8fd", "#2b2838", "#75708a", "#ddd8ea", "#e4e0ef", "#8672c4", "#d2a07a", "#5d97a8", "#d0727f"]), { r: 18 }),
    mk("blossom", "شکوفه‌ی هلو", pal(["#f6ece6", "#fffaf6", "#3a2a26", "#8a726a", "#ecdad1", "#f0e2da", "#d0806c", "#8aa88a", "#9a88b8", "#c9505a"]), { r: 20 }),
    mk("olive", "ماسه و زیتون", pal(["#eeeadb", "#fbf9f0", "#2f3326", "#787d68", "#dcd8c3", "#e4e0cd", "#7d9150", "#c49a5c", "#7e8fb5", "#c8695c"]), { r: 16 }),
    mk("starry", "شب پرستاره", pal(["#0b1220", "#121c2f", "#e6edf8", "#8b9bb8", "#1f2e47", "#172338", "#8fb4f0", "#e3c58f", "#b9a3e8", "#e58a8a"]),
      { r: 16, glow: 15, vg: true, fx: [{ k: "stars", n: 70, sz: 3, sp: 2, c: ["#ffffff", "#bcd4ff"] }, { k: "meteor", n: 2, sz: 3, sp: 3, c: ["#ffffff", "#9fc3ff"] }] }),
    mk("cabin", "کلبه‌ی چوبی", pal(["#1a1512", "#241d19", "#efe6dc", "#a39383", "#382d26", "#2e2520", "#d9a066", "#8fb59e", "#b39ddb", "#e0816f"]),
      { r: 16, glow: 10, vg: true, fx: [{ k: "fire", n: 40, sz: 3, sp: 2, c: ["#ffcf70", "#ffa24a"] }] }),
    mk("fogmount", "کوهستان مه‌آلود", pal(["#141a20", "#1c242c", "#e3eaf0", "#8fa0ae", "#2a3641", "#222c35", "#7fb5b0", "#d4b483", "#9aa5d8", "#dc8279"]),
      { r: 16, fx: [{ k: "stars", n: 40, sz: 2, sp: 1, c: ["#dff3ff", "#b8d8e8"] }],
        live: { mist: { on: true, n: 2, sz: 6, sp: 2, op: 30, c: "#c9d8e4", dir: "mix", pos: "low" } } }),
    mk("aurora", "شفق قطبی", pal(["#091418", "#0f1f26", "#e3f3f0", "#84a5a6", "#1a3238", "#142a30", "#6fd8b8", "#e0c98f", "#a591e6", "#e48a8a"]),
      { r: 16, glow: 25, vg: true, fx: [{ k: "stars", n: 50, sz: 3, sp: 2, c: ["#9ff5d6", "#b8a8ff"] }, { k: "meteor", n: 2, sz: 3, sp: 3, c: ["#9ff5d6", "#ffffff"] }] })
  );

  /* تم‌های ذهن‌خوان: شب با ماه و شفق و ستاره، و سپیده‌ی هلویی. همه‌ی جلوه‌های درخشان روشن‌اند و از پنل تم تک‌تک خاموش می‌شن */
  PRESETS.push(
    mk("zehn", "ذهن‌خوان (شب)", pal(["#0b1026", "#1a2050", "#ecebf8", "#a3a9d1", "#2c3468", "#151a3a", "#ffc15a", "#2fd6c6", "#a58bff", "#ff8f8f"]),
      { r: 18, glow: 28, vg: true, tr: 38, fb: 10,
        fx: [{ k: "stars", n: 120, sz: 3, sp: 2, c: ["#fff4d6", "#ffffff"] }, { k: "meteor", n: 2, sz: 3, sp: 3, c: ["#ffffff", "#9fc3ff"] }],
        live: { moon: { on: true }, aurora: { on: true, c0: "#5b4bd6", c1: "#1fa9a0" }, shine: { on: true }, glint: { on: true }, breath: { on: true } } }),
    mk("zehndawn", "ذهن‌خوان (سپیده)", pal(["#fdeedd", "#fffaf3", "#1d2b49", "#5f7090", "#e6d3c0", "#f3e3d2", "#e8643a", "#2f8f86", "#7a5bd0", "#c94a4a"]),
      { r: 18, glow: 12, tr: 30, fb: 8,
        live: { aurora: { on: true, op: 55, c0: "#ffb27a", c1: "#8ec0ff" }, shine: { on: true }, glint: { on: true }, breath: { on: true } } })
  );

  var HEX = /^#[0-9a-f]{6}$/i, IMG = /^[0-9a-f]{40}\.(jpg|png|webp)$/;
  function num(x, lo, hi, d) { x = +x; return isFinite(x) ? Math.min(hi, Math.max(lo, x)) : d; }
  function newId() { return "c" + Date.now().toString(36) + Math.floor(Math.random() * 1e3).toString(36); }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]; }); }
  var FXK = { fire: [30, 200], stars: [60, 200], meteor: [3, 10] };
  var FXN = { fire: "کرم شب‌تاب", stars: "ستاره‌های چشمک‌زن", meteor: "شهاب" };
  function hexOr(x, d) { return HEX.test(x) ? x.toLowerCase() : d; }
  /* جلوه‌ها: حداکثر ۴ لایه؛ هر ورودی فقط از این در رد می‌شه */
  function cleanFx(a) {
    return (Array.isArray(a) ? a : []).slice(0, 4).map(function (f) {
      if (!f || !FXK[f.k]) return null;
      var c = Array.isArray(f.c) ? f.c : [], c0 = hexOr(c[0], "#ffc857");
      return { k: f.k, n: num(f.n, 1, f.k === "meteor" ? 10 : 200, FXK[f.k][0]), sz: num(f.sz, 1, 10, 4), sp: num(f.sp, 1, 10, 4), c: [c0, hexOr(c[1], c[0] ? c0 : "#7fd0ff")] };
    }).filter(Boolean);
  }
  /* هر تمی که از بیرون میاد (state، فایل ورودی) فقط از این در رد می‌شه */
  function clean(o, id) {
    if (!o || typeof o !== "object") return null;
    var ov = o.v && typeof o.v === "object" ? o.v : {}, v = {};
    KEYS.forEach(function (k) { v[k[0]] = HEX.test(ov[k[0]]) ? ov[k[0]].toLowerCase() : PRESETS[0].v[k[0]]; });
    if (HEX.test(ov.ln)) v.ln = ov.ln.toLowerCase();
    var img = IMG.test(o.img) ? o.img : "";
    var cid = String(id || o.id || "").replace(/[^a-z0-9_-]/gi, "").slice(0, 24) || newId();
    return {
      id: cid,
      name: String(o.name || "تم").replace(/[\u0000-\u001f<>]/g, "").slice(0, 40) || "تم",
      v: v, r: num(o.r, 0, 28, 14), glow: num(o.glow, 0, 100, 0),
      br: o.br === true, motes: o.motes === true, vg: o.vg === true, grid: o.grid === true,
      img: img, dim: num(o.dim, 0, 90, 55), blur: num(o.blur, 0, 24, 0),
      tr: num(o.tr, 0, 85, img && o.tr === undefined ? 22 : 0), fb: num(o.fb, 0, 16, img && o.fb === undefined ? 8 : 0), fx: cleanFx(o.fx), live: cleanLive(o.live),
    };
  }

  /* ───── پس‌زمینه‌ی زنده: تنظیم‌های هر تم (theme.live) ─────
     drift = حرکت آهسته‌ی تصویر، mist = مه‌ی متحرک، tint = رنگ‌بندی بر اساس ساعت
     مثل بقیه‌ی تنظیم‌ها هر مقدار از cleanLive رد می‌شه و هر چیز نامعتبر به پیش‌فرض برمی‌گرده */
  var LV_MODE = ["zoom", "pan", "both"], LV_DIR = ["l", "r", "u", "d", "mix"], LV_POS = ["all", "low", "high", "mid"],
    LV_TM = ["auto", "dawn", "day", "dusk", "night"], LV_BM = ["normal", "soft-light", "overlay", "multiply", "screen"],
    LV_GR = ["flat", "top", "bottom"], LV_COL = ["#ff9e7a", "#bfe0ff", "#ff7a4d", "#1a2a6c"];
  function pickOf(x, list, d) { return list.indexOf(x) >= 0 ? x : d; }
  function cleanLive(o) {
    o = o && typeof o === "object" ? o : {};
    var G = function (k) { return o[k] && typeof o[k] === "object" ? o[k] : {}; }, mo = G("moon"), au = G("aurora"), sh = G("shine"), gl = G("glint"), br = G("breath");
    var d = o.drift && typeof o.drift === "object" ? o.drift : {}, m = o.mist && typeof o.mist === "object" ? o.mist : {},
      t = o.tint && typeof o.tint === "object" ? o.tint : {}, tc = Array.isArray(t.c) ? t.c : [];
    return {
      drift: { on: d.on === true, mode: pickOf(d.mode, LV_MODE, "zoom"), amt: num(d.amt, 1, 100, 30), sp: num(d.sp, 1, 10, 3) },
      mist: {
        on: m.on === true, n: Math.round(num(m.n, 1, 3, 2)), sz: num(m.sz, 1, 10, 5), sp: num(m.sp, 1, 10, 3), op: num(m.op, 0, 100, 35),
        c: hexOr(m.c, "#dfe9f2"), dir: pickOf(m.dir, LV_DIR, "mix"), pos: pickOf(m.pos, LV_POS, "all"), sd: Math.round(num(m.sd, 1, 99, 7)),
      },
      tint: {
        on: t.on === true, mode: pickOf(t.mode, LV_TM, "auto"), amt: num(t.amt, 0, 100, 22), rise: Math.round(num(t.rise, 4, 9, 6)),
        set: Math.round(num(t.set, 16, 21, 19)), bm: pickOf(t.bm, LV_BM, "normal"), gr: pickOf(t.gr, LV_GR, "flat"),
        c: LV_COL.map(function (d0, i) { return hexOr(tc[i], d0); }),
      },
      moon: { on: mo.on === true, sz: Math.round(num(mo.sz, 3, 20, 10)), op: Math.round(num(mo.op, 10, 100, 90)), mv: pickOf(mo.mv, ["clock", "fixed"], "clock"), ph: pickOf(mo.ph, ["auto", "full"], "auto") },
      aurora: { on: au.on === true, op: Math.round(num(au.op, 5, 90, 40)), sz: Math.round(num(au.sz, 1, 10, 4)), sp: Math.round(num(au.sp, 1, 10, 4)), c0: hexOr(au.c0, "#5b4bd6"), c1: hexOr(au.c1, "#1fa9a0") },
      shine: { on: sh.on === true, n: Math.round(num(sh.n, 1, 8, 4)), gap: Math.round(num(sh.gap, 15, 300, 90)) },
      glint: { on: gl.on === true, sp: Math.round(num(gl.sp, 1, 10, 5)) },
      breath: { on: br.on === true, amt: Math.round(num(br.amt, 1, 100, 40)), sp: Math.round(num(br.sp, 1, 10, 5)) },
    };
  }
  PRESETS.forEach(function (p) { p.live = cleanLive(p.live); });

  
var st = { id: "forest", custom: [] }, cur = null, ed = null, isNew = false, view = "list", up = false;
  function all() { return PRESETS.concat(st.custom); }
  function find(id) { return all().filter(function (t) { return t.id === id; })[0] || PRESETS[0]; }
  function norm(th) {
    var r = { id: "forest", custom: [] };
    if (th && typeof th === "object") {
      r.custom = (Array.isArray(th.custom) ? th.custom : []).slice(0, 40).map(function (x) { return clean(x); }).filter(Boolean);
      r.id = String(th.id || "forest");
    }
    return r;
  }
  function cache() { try { localStorage.setItem(LS, JSON.stringify(st)); } catch (e) {} }

  /* ───── اعمال تم روی صفحه ───── */
  function lum(h) { var n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }
  function flag(a, on) { if (on) R.setAttribute(a, ""); else R.removeAttribute(a); }
  function apply(t) {
    cur = t;
    var s = R.style, v = t.v;
    KEYS.forEach(function (k) { s.setProperty("--" + k[0], v[k[0]]); });
    s.setProperty("--ln", v.ln || v.border);
    s.setProperty("--red", v.sec);
    s.setProperty("--mute", v.muted);
    s.setProperty("--dim", "color-mix(in srgb,var(--ink) 15%,transparent)");
    ["study", "brk", "prj"].forEach(function (k) { s.setProperty("--" + k + "-soft", "color-mix(in srgb,var(--" + k + ") 16%,var(--panel))"); });
    s.setProperty("--idle", "color-mix(in srgb,var(--muted) 70%,var(--bg))");
    s.setProperty("--r", t.r + "px");
    s.setProperty("--glow", t.glow / 100);
    s.setProperty("--gl", t.glow > 0 ? "color-mix(in srgb," + v.study + " " + Math.round(20 + t.glow * 0.4) + "%,transparent)" : "transparent");
    s.setProperty("--on", lum(v.study) > 0.55 ? v.bg : "#fff");
    s.colorScheme = lum(v.bg) < 0.5 ? "dark" : "light";
    flag("data-glow", t.glow > 0); flag("data-br", t.br); flag("data-vg", t.vg); flag("data-grid", t.grid);
    flag("data-sharp", t.r <= 4); flag("data-nomotes", !t.motes); flag("data-img", !!t.img);
    var tr = t.tr || 0, pa = 100 - tr;
    /* لایه‌های تو در تو روی هم جمع می‌شن (۷۸٪ روی ۷۸٪ ≈ ۹۵٪ مات)؛ پس هر سطح عمیق‌تر سهم کمتری می‌گیره:
       --pa کارت، --p2 باکس داخل کارت (تسک/هدف)، --p3 ردیف داخل باکس (زیرمتریک، چیپ، ورودی) */
    s.setProperty("--p2", Math.round(pa * 0.45) + "%"); s.setProperty("--p3", Math.round(pa * 0.3) + "%");
    s.setProperty("--pa", pa + "%"); s.setProperty("--pm", Math.max(pa, 92) + "%"); s.setProperty("--fb", (t.fb || 0) + "px");
    flag("data-tr", tr > 0); flag("data-fb", t.fb > 0);
    layer();
    fxSet();
    mistSet();
    tintSet();
    liveSet();
  }
  function layer() {
    if (!document.body || !cur) return;
    var d = document.getElementById("zkbg");
    if (!cur.img) { if (d) d.remove(); return; }
    if (!d) { d = document.createElement("div"); d.id = "zkbg"; mount(d); }
    var o = "color-mix(in srgb,var(--bg) " + cur.dim + "%,transparent)";
    d.style.backgroundImage = "linear-gradient(" + o + "," + o + "),url(/bg/" + cur.img + ")";
    d.style.filter = cur.blur ? "blur(" + cur.blur + "px)" : "";
    driftSet(d);
  }

  /* ───── جلوه‌های پس‌زمینه: یک canvas سبک روی تصویر و زیر کارت‌ها ─────
     برای سیستم ضعیف: ۳۰ فریم (حالت کم‌مصرف ۲۰)، بدون shadowBlur، هر نور یک اسپرایتِ از پیش‌ساخته،
     توقف در تب پنهان، احترام به «کاهش حرکت» و کم‌کردن خودکار تعداد اگه دستگاه عقب بیفته */
  /* ───── پس‌زمینه‌ی زنده: ساخت لایه‌ها ─────
     همه‌ی حرکت‌ها فقط با transform روی GPU انجام می‌شن و JS هیچ کاری توی فریم‌ها نداره:
     - drift: انیمیشن CSS روی خودِ #zkbg
     - mist: چند لایه‌ی ماسک‌شده با یک تکسچر نویز ۲۵۶×۲۵۶ که یک بار ساخته می‌شه (رنگ از CSS میاد، پس قابل تغییره)
     - tint: یک لایه‌ی رنگی که فقط هر دقیقه عوض می‌شه
     ترتیب لایه‌ها: تصویر ← رنگ‌بندی ← مه ← canvasِ ذرات */
  var ORD = ["zkbg", "zktint", "zkaurora", "zkmist", "zkmoon", "zkfx"];
  function mount(el) {
    var i = ORD.indexOf(el.id), j, o;
    for (j = i + 1; j < ORD.length; j++) if ((o = document.getElementById(ORD[j]))) return document.body.insertBefore(el, o);
    for (j = i - 1; j >= 0; j--) if ((o = document.getElementById(ORD[j]))) return document.body.insertBefore(el, o.nextSibling);
    document.body.insertBefore(el, document.body.firstChild);
  }

  /* حرکت آهسته‌ی تصویر. scale پایه طوری انتخاب می‌شه که موقع جابه‌جایی لبه‌ی تصویر هیچ‌وقت دیده نشه */
  function driftSet(d) {
    var f = cur.live && cur.live.drift, s = d.style;
    if (!f || !f.on) {
      d.classList.remove("dr");
      ["--dd", "--ds0", "--ds1", "--dx", "--dy"].forEach(function (k) { s.removeProperty(k); });
      return;
    }
    var z = f.mode === "pan" ? 0 : f.amt * 0.0012, tx = f.mode === "zoom" ? 0 : f.amt * 0.04, s0 = 1 + tx / 50;
    s.setProperty("--ds0", s0.toFixed(4)); s.setProperty("--ds1", (s0 + z).toFixed(4));
    s.setProperty("--dx", tx.toFixed(3) + "%"); s.setProperty("--dy", (tx * 0.6).toFixed(3) + "%");
    s.setProperty("--dd", Math.round(130 - f.sp * 11) + "s");
    d.classList.add("dr");
  }

  /* نویز مقدارِ تکرارپذیر (periodic value noise)، چند اکتاو؛ خروجی فقط آلفاست و لبه‌هاش به هم می‌چسبن */
  function mistPixels(N, seed) {
    var rnd0 = (function (a) { return function () { var t = (a += 0x6D2B79F5); t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })(seed * 7919 + 13);
    var OCT = [[4, 1], [8, 0.45], [16, 0.12]], tot = 1.57, out = new Uint8ClampedArray(N * N), x, y, k;
    var G = OCT.map(function (o) { var g = [], i; for (i = 0; i < o[0] * o[0]; i++) g.push(rnd0()); return g; });
    function fd(t) { return t * t * t * (t * (t * 6 - 15) + 10); }   // quintic: بدون بلوکی‌شدنِ نویز مقداری
    for (y = 0; y < N; y++) for (x = 0; x < N; x++) {
      var v = 0;
      for (k = 0; k < OCT.length; k++) {
        var c = OCT[k][0], g = G[k], u = x / N * c, w = y / N * c, x0 = Math.floor(u), y0 = Math.floor(w), tx = fd(u - x0), ty = fd(w - y0), x1 = (x0 + 1) % c, y1 = (y0 + 1) % c;
        x0 %= c; y0 %= c;
        v += OCT[k][1] * ((g[y0 * c + x0] * (1 - tx) + g[y0 * c + x1] * tx) * (1 - ty) + (g[y1 * c + x0] * (1 - tx) + g[y1 * c + x1] * tx) * ty);
      }
      v = Math.min(1, Math.max(0, (v / tot - 0.40) / 0.46));
      out[y * N + x] = Math.round(Math.pow(v, 1.7) * 235);
    }
    return out;
  }
  var mistCache = { sd: 0, url: "" };
  function mistUrl(sd) {
    if (mistCache.url && mistCache.sd === sd) return mistCache.url;
    var N = 160, k = document.createElement("canvas");   // کوچیک نگه داشته شده: مه نرمه و تولیدش لحظه‌ایه
    k.width = k.height = N;
    var x = k.getContext("2d"), im = x.createImageData(N, N), a = mistPixels(N, sd), i;
    for (i = 0; i < a.length; i++) { im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = 255; im.data[i * 4 + 3] = a[i]; }
    x.putImageData(im, 0, 0);
    mistCache = { sd: sd, url: k.toDataURL("image/png") };
    return mistCache.url;
  }
  var MIST_POS = {
    all: "",
    low: "linear-gradient(to top,#000 0%,#000 22%,transparent 80%)",
    high: "linear-gradient(to bottom,#000 0%,#000 22%,transparent 80%)",
    mid: "linear-gradient(to bottom,transparent 5%,#000 35%,#000 65%,transparent 95%)",
  };
  var mst = { el: null, sig: "" };
  function mistSet() {
    if (!document.body || !cur) return;
    var m = cur.live && cur.live.mist;
    if (!m || !m.on) { if (mst.el) { mst.el.remove(); mst.el = null; } mst.sig = ""; return; }
    var n = lite() ? 1 : m.n, sig = JSON.stringify(m) + n;
    if (mst.el && mst.el.isConnected && sig === mst.sig) return;
    mst.sig = sig;
    var w = mst.el, i;
    if (!w || !w.isConnected) {
      w = mst.el = document.createElement("div"); w.id = "zkmist"; w.setAttribute("aria-hidden", "true"); mount(w);
    }
    w.style.setProperty("--mm", 'url("' + mistUrl(m.sd) + '")');
    w.style.webkitMaskImage = w.style.maskImage = MIST_POS[m.pos] || "";
    w.innerHTML = "";
    for (i = 0; i < n; i++) {
      var l = document.createElement("div"), d = m.dir === "mix" ? (i % 2 ? "l" : "r") : m.dir, ax = d === "l" || d === "r" ? "x" : "y",
        T = Math.min(1600, Math.round((240 + m.sz * 120) * (1 + 0.45 * i))), v = m.sp * 2.5 * (1 + 0.35 * i), dur = T / v, ls = l.style;
      l.className = "zkm-l " + ax + (d === "r" || d === "d" ? " rv" : "");
      ls.setProperty("--mt", T + "px"); ls.setProperty("--md", dur.toFixed(1) + "s"); ls.setProperty("--mc", m.c);
      ls.setProperty("--mo", ((m.op / 100) * (1 - 0.2 * i)).toFixed(3));
      ls.setProperty("--mp", Math.round(i * 97 % T) + "px " + Math.round(i * 53 % T) + "px");
      ls.animationDelay = "-" + (dur * i / 3).toFixed(1) + "s";
      w.appendChild(l);
    }
  }

  /* رنگ‌بندی ساعت: نقطه‌های کلیدی روز (شب ← سپیده‌دم ← روز ← غروب ← شب) و ترکیب خطی بین‌شون */
  function hexRgb(c) { var n = parseInt(c.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function mixHex(a, b, t) {
    var x = hexRgb(a), y = hexRgb(b);
    return "rgb(" + x.map(function (v, i) { return Math.round(v + (y[i] - v) * t); }).join(",") + ")";
  }
  function tintAt(L, h) {
    var r = L.rise, s = L.set, c = L.c, K = [[0, 3], [r - 1.5, 3], [r, 0], [r + 2.5, 1], [s - 2.5, 1], [s, 2], [s + 1.5, 3], [24, 3]], i, a, b;
    for (i = 0; i < K.length - 1; i++) if (h <= K[i + 1][0]) {
      a = K[i][0]; b = K[i + 1][0];
      return mixHex(c[K[i][1]], c[K[i + 1][1]], b > a ? (h - a) / (b - a) : 0);
    }
    return c[3];
  }
  var TINT_GR = { flat: "", top: "linear-gradient(to bottom,#000,transparent 85%)", bottom: "linear-gradient(to top,#000,transparent 85%)" };
  var tn = { el: null, tm: 0 };
  function tintPaint() {
    var L = cur && cur.live && cur.live.tint, d = tn.el;
    if (!L || !L.on || !d) return;
    var now = new Date(), h = now.getHours() + now.getMinutes() / 60;
    d.style.backgroundColor = L.mode === "auto" ? tintAt(L, h) : L.c[LV_TM.indexOf(L.mode) - 1];
  }
  function tintSet() {
    if (!document.body || !cur) return;
    var L = cur.live && cur.live.tint;
    clearInterval(tn.tm); tn.tm = 0;
    if (!L || !L.on) { if (tn.el) { tn.el.remove(); tn.el = null; } return; }
    var d = tn.el;
    if (!d || !d.isConnected) {
      d = tn.el = document.createElement("div"); d.id = "zktint"; d.setAttribute("aria-hidden", "true"); mount(d);
    }
    d.style.opacity = L.amt / 100; d.style.mixBlendMode = L.bm;
    d.style.webkitMaskImage = d.style.maskImage = TINT_GR[L.gr] || "";
    tintPaint();
    if (L.mode === "auto") tn.tm = setInterval(tintPaint, 60000);
  }

  
var LITE = "zk.fxlite";
  var fx = { cv: null, cx: null, raf: 0, items: [], sig: "", W: 0, H: 0, sc: 1, q: 1, last: 0, t: 0, spr: {}, acc: 0, dts: 0, n: 0, rt: 0 };
  function lite() { try { return localStorage.getItem(LITE) === "1"; } catch (e) { return false; } }
  function still() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function rnd(a, b) { return a + Math.random() * (b - a); }
  function rgbOf(c) { var n = parseInt(c.slice(1), 16); return (n >> 16 & 255) + "," + (n >> 8 & 255) + "," + (n & 255); }
  function sprite(c) {
    if (fx.spr[c]) return fx.spr[c];
    if (Object.keys(fx.spr).length > 24) fx.spr = {};
    var k = document.createElement("canvas"); k.width = k.height = 32;
    var x = k.getContext("2d"), g = x.createRadialGradient(16, 16, 0, 16, 16, 16), n = parseInt(c.slice(1), 16);
    var w = [n >> 16 & 255, n >> 8 & 255, n & 255].map(function (v) { return Math.round((v + 255) / 2); }).join(",");
    g.addColorStop(0, "rgba(" + w + ",1)"); g.addColorStop(0.22, "rgba(" + rgbOf(c) + ",.85)");
    g.addColorStop(0.55, "rgba(" + rgbOf(c) + ",.18)"); g.addColorStop(1, "rgba(" + rgbOf(c) + ",0)");
    x.fillStyle = g; x.fillRect(0, 0, 32, 32);
    return (fx.spr[c] = k);
  }
  function pick(f) { return f.c[Math.random() < 0.5 ? 0 : 1]; }
  function fxSize() {
    fx.sc = lite() ? 0.5 : 1; fx.W = window.innerWidth; fx.H = window.innerHeight;
    fx.cv.width = Math.max(1, Math.round(fx.W * fx.sc)); fx.cv.height = Math.max(1, Math.round(fx.H * fx.sc));
    fx.cx = fx.cv.getContext("2d"); fx.cx.setTransform(fx.sc, 0, 0, fx.sc, 0, 0);
  }
  function fxBuild() {
    var W = fx.W, H = fx.H, area = Math.min(1.5, Math.max(0.4, W * H / (1280 * 720)));
    var k = (lite() ? 0.5 : 1) * fx.q * area, budget = 450;
    fx.t = performance.now() / 1000;
    fx.items = (cur && cur.fx || []).map(function (f) {
      var it = { f: f, ps: [], ms: [], next: rnd(0.5, 3) }, cnt = f.k === "meteor" ? 0 : Math.min(budget, Math.max(1, Math.round(f.n * k))), i;
      budget -= cnt;
      for (i = 0; i < cnt; i++) {
        var c = pick(f), p = { x: rnd(0, W), y: rnd(0, H), s: sprite(c), c: c };
        if (f.k === "fire") {
          p.vx = rnd(-1, 1) * f.sp * 3; p.vy = rnd(-1, 0.5) * f.sp * 3; p.w = f.sp * 2.5;
          p.ph = rnd(0, 6.28); p.o = rnd(0, 6.28); p.fr = rnd(0.5, 1.3) * (0.5 + f.sp * 0.15); p.d = f.sz * 5 * rnd(0.7, 1.3);
        } else {
          p.a = rnd(0.25, 0.6); p.d = f.sz * 2.2 * rnd(0.7, 1.2); p.du = rnd(0.5, 1.2);
          p.tf = fx.t + rnd(0, 9) / (0.3 + f.sp * 0.2);
        }
        it.ps.push(p);
      }
      return it;
    });
  }
  function fxDraw(dt, t) {
    var c = fx.cx, W = fx.W, H = fx.H, lt = lite(), calm = still();
    c.clearRect(0, 0, W, H);
    fx.items.forEach(function (it) {
      var f = it.f, ps = it.ps, i, p, e, d;
      if (f.k === "fire") {
        for (i = 0; i < ps.length; i++) {
          p = ps[i]; p.ph += p.fr * dt;
          p.x += (p.vx + Math.sin(p.ph * 0.6 + p.o) * p.w) * dt; p.y += (p.vy + Math.cos(p.ph * 0.5 + p.o) * p.w) * dt;
          if (p.x < -20) p.x = W + 20; else if (p.x > W + 20) p.x = -20;
          if (p.y < -20) p.y = H + 20; else if (p.y > H + 20) p.y = -20;
          e = Math.sin(p.ph); if (e <= 0) continue;
          c.globalAlpha = e * e * 0.95; c.drawImage(p.s, p.x - p.d / 2, p.y - p.d / 2, p.d, p.d);
        }
      } else if (f.k === "stars") {
        for (i = 0; i < ps.length; i++) {
          p = ps[i];
          if (t > p.tf + p.du) { p.tf = t + rnd(1.5, 9) / (0.3 + f.sp * 0.2); p.du = rnd(0.5, 1.2); }
          e = t > p.tf ? Math.sin(Math.PI * (t - p.tf) / p.du) : 0;
          d = p.d * (1 + e * 1.1);
          c.globalAlpha = Math.min(1, p.a + (1 - p.a) * e); c.drawImage(p.s, p.x - d / 2, p.y - d / 2, d, d);
          if (e > 0.5 && !lt) { c.globalAlpha = e * 0.7; c.fillStyle = p.c; c.fillRect(p.x - d * 1.3, p.y - 0.5, d * 2.6, 1); c.fillRect(p.x - 0.5, p.y - d * 1.3, 1, d * 2.6); }
        }
      } else if (!calm) {
        it.next -= dt;
        if (it.next <= 0 && it.ms.length < 5) {
          var dir = Math.random() < 0.7 ? -1 : 1, a = rnd(18, 40) * Math.PI / 180, v = (450 + f.sp * 80) * rnd(0.8, 1.25), cc = pick(f);
          it.ms.push({ x: dir < 0 ? rnd(0.3, 1.1) * W : rnd(-0.1, 0.7) * W, y: rnd(-0.05, 0.35) * H, ux: dir * Math.cos(a), uy: Math.sin(a), v: v, len: 50 + f.sz * 16, rgb: rgbOf(cc), s: sprite(cc) });
          it.next = rnd(0.5, 1.5) * 14 / f.n;
        }
        for (i = it.ms.length - 1; i >= 0; i--) {
          p = it.ms[i]; p.x += p.ux * p.v * dt; p.y += p.uy * p.v * dt;
          if (p.x < -p.len || p.x > W + p.len || p.y > H + p.len) { it.ms.splice(i, 1); continue; }
          var tx = p.x - p.ux * p.len, ty = p.y - p.uy * p.len, g = c.createLinearGradient(p.x, p.y, tx, ty), lw = Math.max(1, f.sz * 0.45);
          g.addColorStop(0, "rgba(" + p.rgb + ",.9)"); g.addColorStop(1, "rgba(" + p.rgb + ",0)");
          c.globalAlpha = 1; c.strokeStyle = g; c.lineWidth = lw; c.lineCap = "round";
          c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(tx, ty); c.stroke();
          if (!lt) { c.globalAlpha = 0.9; c.drawImage(p.s, p.x - lw * 3.5, p.y - lw * 3.5, lw * 7, lw * 7); }
        }
      }
    });
    c.globalAlpha = 1;
  }
  function fxFrame(ts) {
    fx.raf = requestAnimationFrame(fxFrame);
    var iv = lite() ? 50 : 33;
    if (!fx.last) fx.last = ts - iv;
    if (ts - fx.last < iv - 4) return;
    var dt = Math.min(0.1, (ts - fx.last) / 1000), t0 = performance.now();
    fx.last = ts; fx.t = ts / 1000;
    fxDraw(dt, fx.t);
    fx.acc += performance.now() - t0; fx.dts += dt * 1000;
    if (++fx.n >= 60) {   // دستگاه عقب می‌افته؟ تعداد ذرات رو کم کن
      if ((fx.acc / fx.n > 5 || fx.dts / fx.n > iv * 1.8) && fx.q > 0.3) { fx.q *= 0.7; fxBuild(); }
      fx.acc = fx.dts = fx.n = 0;
    }
  }
  function fxHalt() { if (fx.raf) cancelAnimationFrame(fx.raf); fx.raf = 0; fx.last = 0; }
  function fxRun() {
    if (fx.raf || document.hidden || !fx.items.length) return;
    if (still()) { fx.t = performance.now() / 1000; fxDraw(0, fx.t); return; }
    fx.raf = requestAnimationFrame(fxFrame);
  }
  function fxSet(force) {
    if (!document.body || !cur) return;
    var list = cur.fx || [], sig = JSON.stringify(list) + (lite() ? "L" : "");
    if (!list.length) {
      fxHalt(); fx.items = []; fx.sig = "";
      if (fx.cv) { fx.cv.remove(); fx.cv = fx.cx = null; }
      return;
    }
    if (!force && sig === fx.sig && fx.cv && fx.cv.isConnected) return;
    fx.sig = sig;
    if (!fx.cv || !fx.cv.isConnected) {
      fx.cv = document.createElement("canvas"); fx.cv.id = "zkfx"; fx.cv.setAttribute("aria-hidden", "true");
      mount(fx.cv);
    }
    fxHalt(); fxSize(); fxBuild(); fxRun();
  }
  window.addEventListener("resize", function () {
    clearTimeout(fx.rt);
    fx.rt = setTimeout(function () { if (fx.cv) { fxHalt(); fxSize(); fxBuild(); fxRun(); } }, 200);
  });
  document.addEventListener("visibilitychange", function () {
    flag("data-idle", document.hidden);
    if (document.hidden) fxHalt(); else { fxRun(); tintPaint(); }
  });
  /* ───── جلوه‌های درخشان (از ذهن‌خوان): ماه، شفق، برق کادرها، درخشش متن، نفسِ نور ─────
     همه در theme.live هستن (moon، aurora، shine، glint، breath) و مثل بقیه از cleanLive رد می‌شن.
     ماه و شفق لایه‌ی ثابت زیر کارت‌ان؛ برق و درخشش با تایمرِ کم‌هزینه اجرا می‌شن و در تب پنهان، حالت «کاهش حرکت» و پنجره‌ی باز نمی‌چرخن */
  var lx = { moon: null, au: null, mt: 0, st: 0, gt: 0, ssig: "", gsig: "" };
  function moonSvg() {
    var mares = [[38, 32, 15, 11], [28, 50, 12, 19], [37, 56, 11, 11], [56, 38, 9, 8], [61, 53, 11, 9], [78, 37, 5.5, 5], [43, 73, 10, 7], [24, 35, 7, 8]],
      cr = [[20, 62, 5], [67, 25, 4.2], [71, 67, 6], [34, 82, 4], [52, 17, 3.2], [83, 55, 3.4], [15, 46, 3.2], [61, 81, 4.2], [47, 48, 3]];
    var h = '<svg viewBox="0 0 100 100" width="100%" height="100%"><defs>' +
      '<radialGradient id="zmB" cx=".38" cy=".34" r=".8"><stop offset="0" stop-color="#fffaea"/><stop offset=".6" stop-color="#f0e8cf"/><stop offset="1" stop-color="#d9d0b2"/></radialGradient>' +
      '<radialGradient id="zmM"><stop offset="0" stop-color="#a9a18a" stop-opacity=".55"/><stop offset=".65" stop-color="#b3ab94" stop-opacity=".38"/><stop offset="1" stop-color="#b3ab94" stop-opacity="0"/></radialGradient>' +
      '<radialGradient id="zmC"><stop offset="0" stop-color="#c9c1a6" stop-opacity=".45"/><stop offset="1" stop-color="#c9c1a6" stop-opacity=".08"/></radialGradient>' +
      '<mask id="zmL"><rect width="100" height="100" fill="#000"/><g id="zmP"><path d="M50 0A50 50 0 0 1 50 100Z" fill="#fff"/><ellipse id="zmT" cx="50" cy="50" rx="50" ry="50" fill="#000"/></g></mask></defs>' +
      '<g mask="url(#zmL)"><circle cx="50" cy="50" r="50" fill="url(#zmB)"/>';
    mares.forEach(function (m) { h += '<ellipse cx="' + m[0] + '" cy="' + m[1] + '" rx="' + m[2] + '" ry="' + m[3] + '" fill="url(#zmM)"/>'; });
    cr.forEach(function (c) {
      var x = c[0], y = c[1], r = c[2];
      h += '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="url(#zmC)" stroke="#b8af95" stroke-opacity=".55" stroke-width=".5"/>' +
        '<path d="M' + (x - r * 0.7).toFixed(1) + " " + (y - r * 0.7).toFixed(1) + "A" + r + " " + r + " 0 0 1 " + (x + r * 0.41).toFixed(1) + " " + (y - r * 0.91).toFixed(1) +
        '" fill="none" stroke="#fffdf0" stroke-opacity=".9" stroke-width=".7" stroke-linecap="round"/>';
    });
    return h + '<circle cx="50" cy="50" r="49.2" fill="none" stroke="#e9cf85" stroke-opacity=".7" stroke-width="1.1"/><circle cx="50" cy="50" r="46.6" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width=".35"/></g></svg>';
  }
  /* فاز و جای ماه از روی ساعت واقعی: چرخه‌ی فاز ۱۲ ساعت، عبور افقی ~۷ ساعت، عمودی ~۴.۵ ساعت؛ بدون انیمیشن پیوسته (هزینه‌ی تقریباً صفر) */
  function moonTick() {
    var m = lx.moon, L = cur && cur.live && cur.live.moon;
    if (!m || !L || document.hidden) return;
    var now = Date.now() / 1000, p = L.ph === "full" ? 0.5 : (now / 43200) % 1, c = Math.cos(p * 6.2832), S = L.sz * 10, W = innerWidth, H = innerHeight, x, y;
    var term = m.querySelector("#zmT"), ph = m.querySelector("#zmP");
    term.setAttribute("rx", Math.max(50 * Math.abs(c), 0.3).toFixed(1));
    term.setAttribute("fill", c > 0 ? "#000" : "#fff");
    ph.setAttribute("transform", p > 0.5 ? "translate(100 0) scale(-1 1)" : "");
    if (L.mv === "fixed") { x = W - S - Math.round(W * 0.06); y = Math.round(H * 0.1); }
    else {
      var fx0 = 0.5 - 0.5 * Math.cos(now / 50400 * 6.2832), fy0 = 0.5 - 0.5 * Math.cos(now / 32400 * 6.2832 + 1.3);
      x = Math.round(W * 0.03 + fx0 * (W * 0.94 - S)); y = Math.round(H * 0.1 + fy0 * (H * 0.78 - S));
    }
    m.style.transform = "translate(" + x + "px," + y + "px)";
  }
  function moonSet() {
    var L = cur && cur.live && cur.live.moon;
    clearInterval(lx.mt); lx.mt = 0;
    if (!document.body || !L || !L.on) { if (lx.moon) { lx.moon.remove(); lx.moon = null; } return; }
    var m = lx.moon;
    if (!m || !m.isConnected) { m = lx.moon = document.createElement("div"); m.id = "zkmoon"; m.setAttribute("aria-hidden", "true"); m.innerHTML = moonSvg(); mount(m); }
    m.style.width = m.style.height = L.sz * 10 + "px"; m.style.opacity = L.op / 100;
    moonTick(); lx.mt = setInterval(moonTick, 60000);
  }
  window.addEventListener("resize", function () { moonTick(); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) moonTick(); });

  /* شفق: دو لکه‌ی نوریِ تار که خیلی آهسته در صفحه می‌چرخن (رنگ‌ها از خود تم) */
  function auroraSet() {
    var L = cur && cur.live && cur.live.aurora;
    if (!document.body || !L || !L.on) { if (lx.au) { lx.au.remove(); lx.au = null; } return; }
    var a = lx.au;
    if (!a || !a.isConnected) { a = lx.au = document.createElement("div"); a.id = "zkaurora"; a.setAttribute("aria-hidden", "true"); a.innerHTML = "<i></i><i></i>"; mount(a); }
    var s = a.style;
    s.setProperty("--ac0", L.c0); s.setProperty("--ac1", L.c1); s.setProperty("--ao", (L.op / 100).toFixed(2));
    s.setProperty("--az", (200 + L.sz * 40) + "px"); s.setProperty("--ad", Math.round(75 - L.sp * 6) + "s");
    a.classList.toggle("calm", lite());
  }

  /* نفسِ نور: درخششِ آهسته‌ی کادرها (فقط با CSS؛ در حالت کم‌مصرف خاموش) */
  function breathSet() {
    var L = cur && cur.live && cur.live.breath, on = !!(L && L.on) && !lite(), s = R.style;
    flag("data-breath", on);
    if (on) { s.setProperty("--bra", Math.round(8 + L.amt * 0.4) + "%"); s.setProperty("--brd", (13 - L.sp) + "s"); }
  }

  /* برق کادرها و درخشش متن */
  var SH_SEL = ".card,.ts-item,.ts-goal,.stat,.srow,.trowi,.zw", GL_SEL = "h1,h2,.clock,.now b,.stat b,.card b,.zw-t", SH_COL = ["study", "brk", "prj", "ink"];
  function seen(e) {
    var b = e.getBoundingClientRect();
    return b.width > 8 && b.height > 8 && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
  }
  function busy() { return document.hidden || still() || R.hasAttribute("data-idle") || !!document.querySelector(".modal.show"); }
  function pickN(list, n) {
    var a = list.slice(), o = [];
    while (a.length && o.length < n) o.push(a.splice(Math.floor(Math.random() * a.length), 1)[0]);
    return o;
  }
  function shineOne(e, col) {
    var b = e.getBoundingClientRect(), cs = getComputedStyle(e), sw = document.createElement("div"), i = document.createElement("i");
    sw.className = "zk-sw"; sw.setAttribute("aria-hidden", "true");
    sw.style.cssText = "left:" + b.left + "px;top:" + b.top + "px;width:" + b.width + "px;height:" + b.height + "px;border-radius:" + cs.borderRadius;
    sw.style.setProperty("--sw", col); sw.append(i); document.body.append(sw);
    e.style.setProperty("--sw", col); e.classList.add("zk-shine");
    setTimeout(function () { e.classList.remove("zk-shine"); e.style.removeProperty("--sw"); sw.remove(); }, 2700);
  }
  function shineGo(L) {
    var els = pickN([].slice.call(document.querySelectorAll(SH_SEL)).filter(seen), L.n);
    els.forEach(function (e, i) {
      var col = "color-mix(in srgb,var(--" + SH_COL[Math.floor(Math.random() * SH_COL.length)] + ") 55%,transparent)";
      setTimeout(function () { if (e.isConnected) shineOne(e, col); }, i * 450);
    });
  }
  function shineRun(first) {
    var L = cur && cur.live && cur.live.shine;
    clearTimeout(lx.st); lx.st = 0;
    if (!L || !L.on || still()) { lx.ssig = ""; return; }
    lx.st = setTimeout(function () {
      shineRun();
      if (!busy()) shineGo(L);
    }, first ? 2500 : rnd(0.6, 1.4) * L.gap * 1000);
  }
  function glintGo() {
    var els = [].slice.call(document.querySelectorAll(GL_SEL)).filter(function (e) { return e.textContent.trim() && seen(e); }), e = els[Math.floor(Math.random() * els.length)];
    if (!e) return;
    e.classList.add("zk-glint"); setTimeout(function () { e.classList.remove("zk-glint"); }, 1800);
    var b = e.getBoundingClientRect(), sp = document.createElement("span");
    sp.className = "zk-spark"; sp.textContent = "✦"; sp.setAttribute("aria-hidden", "true");
    sp.style.left = (b.left + rnd(0.15, 0.85) * b.width) + "px"; sp.style.top = (b.top + rnd(0, 0.6) * b.height) + "px";
    document.body.append(sp); setTimeout(function () { sp.remove(); }, 1500);
  }
  function glintRun(first) {
    var L = cur && cur.live && cur.live.glint;
    clearTimeout(lx.gt); lx.gt = 0;
    if (!L || !L.on || still()) { lx.gsig = ""; return; }
    lx.gt = setTimeout(function () {
      glintRun();
      if (!busy()) glintGo();
    }, first ? 1500 : rnd(2.5, 5.5) * (12 - L.sp) / 6 * 1000);
  }
  function pulseSet() {
    var L = cur && cur.live, a = JSON.stringify(L && L.shine), g = JSON.stringify(L && L.glint);
    if (a !== lx.ssig || !lx.st) { lx.ssig = a; shineRun(true); }
    if (g !== lx.gsig || !lx.gt) { lx.gsig = g; glintRun(true); }
  }
  function liveSet() { auroraSet(); moonSet(); breathSet(); pulseSet(); }

  function take(th) {
    if (ed) return;
    st = norm(th);
    apply(find(st.id));
    cache();
    if (view === "list") paint();
  }

  /* ───── ذخیره و همگام‌سازی ───── */
  var bc = window.BroadcastChannel ? new BroadcastChannel("zk-theme") : null;
  if (bc) bc.onmessage = function (e) { take(e.data); };
  function persist() {
    cache();
    if (bc) bc.postMessage(st);
    return fetch("/api/tasks", { method: "PUT", headers: { "X-ZK": "1", "Content-Type": "application/json" }, body: JSON.stringify({ theme: st }) })
      .then(function (r) { if (!r.ok) throw 0; })
      .catch(function () { say("ذخیره روی سرور نشد؛ سرویس در حال اجراست؟"); });
  }
  function pull() {
    fetch("/api/state", { cache: "no-store" }).then(function (r) { return r.json(); })
      .then(function (s) { if (s && s.theme) take(s.theme); }).catch(function () {});
  }

  /* ───── تصویر: کوچک‌کردن در مرورگر، آپلود به سرور ───── */
  function prep(file) {
    return new Promise(function (res, rej) {
      if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return rej(new Error("فقط jpg، png یا webp"));
      var u = URL.createObjectURL(file), im = new Image();
      im.onload = function () {
        URL.revokeObjectURL(u);
        var k = Math.min(1, 2560 / Math.max(im.width, im.height)), c = document.createElement("canvas");
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        c.getContext("2d").drawImage(im, 0, 0, c.width, c.height);
        c.toBlob(function (b) {
          if (b && b.size <= 8e6 && /^image\/(webp|png|jpeg)$/.test(b.type)) res(b);
          else if (file.size <= 8e6) res(file);
          else rej(new Error("حجم تصویر زیاده"));
        }, "image/webp", 0.86);
      };
      im.onerror = function () { URL.revokeObjectURL(u); rej(new Error("تصویر خونده نشد")); };
      im.src = u;
    });
  }
  function upload(blob) {
    return fetch("/api/bg", { method: "POST", headers: { "X-ZK": "1", "Content-Type": blob.type || "application/octet-stream" }, body: blob })
      .then(function (r) { if (!r.ok) throw new Error("آپلود نشد (" + r.status + ")"); return r.json(); })
      .then(function (j) { if (!IMG.test(j.name)) throw new Error("پاسخ نامعتبر"); return j.name; });
  }
  function dataBlob(d) {
    var m = /^data:(image\/(?:jpeg|png|webp));base64,/.exec(d);
    if (!m) return null;
    var b = atob(d.slice(m[0].length)), a = new Uint8Array(b.length);
    for (var i = 0; i < b.length; i++) a[i] = b.charCodeAt(i);
    return new Blob([a], { type: m[1] });
  }

  /* ───── فایل تم: .zktheme.json ───── */
  function exportTheme(t) {
    var o = { zktheme: 1, name: t.name, v: t.v, r: t.r, glow: t.glow, br: t.br, motes: t.motes, vg: t.vg, grid: t.grid, dim: t.dim, blur: t.blur, tr: t.tr, fb: t.fb, fx: t.fx, live: t.live };
    function done() {
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([JSON.stringify(o, null, 1)], { type: "application/json" }));
      a.download = (t.name.replace(/[^\w\u0600-\u06FF -]/g, "").trim() || "theme") + ".zktheme.json";
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 2000);
    }
    if (!t.img) return done();
    fetch("/bg/" + t.img).then(function (r) { return r.blob(); }).then(function (b) {
      return new Promise(function (res) { var f = new FileReader(); f.onload = function () { res(f.result); }; f.readAsDataURL(b); });
    }).then(function (d) { o.image = d; done(); }, done);
  }
  function importTheme(file) {
    if (file.size > 12e6) return say("فایل خیلی بزرگه");
    var f = new FileReader();
    f.onload = function () {
      var o;
      try { o = JSON.parse(f.result); } catch (e) { return say("فایل JSON معتبر نیست"); }
      if (!o || o.zktheme !== 1) return say("این فایل تمِ زمان خالص نیست");
      var t = clean(o, newId());
      t.img = "";
      function fin() {
        st.custom.push(t); st.id = t.id; apply(t); persist(); paint();
        say("«" + t.name + "» اضافه شد");
      }
      var b = typeof o.image === "string" && o.image.length < 11e6 ? dataBlob(o.image) : null;
      if (!b) return fin();
      upload(b).then(function (n) { t.img = n; fin(); }, function () { fin(); say("تم اضافه شد، ولی تصویرش وارد نشد"); });
    };
    f.readAsText(file);
  }

  /* ───── CSS: فقط قاعده‌هایی که به متغیرهای تم وصلن ───── */
  var CSS =
    "html .card,html .mbox,html .box,html .hud{border-radius:calc(var(--r)*1.4)}" +
    "html .stat,html .srow,html .trowi,html .ts-item,html .ts-goal,html .ts-focus{border-radius:var(--r)}" +
    "html[data-sharp] button,html[data-sharp] .b-mini,html[data-sharp] .pill{border-radius:var(--r)}" +
    "html .card,html .hud{border-color:var(--ln)}" +
    "html .b-start,html .ts-item .fx.pri{color:var(--on)}" +
    "html[data-glow] h1,html[data-glow] h2{text-shadow:0 0 calc(var(--glow)*10px) var(--gl)}" +
    "html[data-glow] .clock,html[data-glow] .now b,html[data-glow] .stat b,html[data-glow] .ts-goal .gh b{text-shadow:0 0 calc(var(--glow)*14px) var(--gl)}" +
    "html[data-glow] .card,html[data-glow] .mbox{box-shadow:0 0 calc(var(--glow)*14px) var(--gl)}" +
    "html[data-glow] .b-start,html[data-glow] .ts-bar,html[data-glow] .ts-bar i{box-shadow:0 0 calc(var(--glow)*10px) var(--gl)}" +
    "html[data-glow] button:hover:not(:disabled),html[data-glow] a.b-mini:hover{border-color:var(--ln);box-shadow:0 0 calc(var(--glow)*12px) var(--gl)}" +
    "html[data-glow] .dial path.s,html[data-glow] .dial path.b,html[data-glow] .dial .hands{filter:drop-shadow(0 0 calc(var(--glow)*4px) var(--gl))}" +
    "html[data-br] .card{position:relative}" +
    "html[data-br] .card::before,html[data-br] .card::after{content:'';position:absolute;width:12px;height:12px;border:2px solid var(--ln);pointer-events:none;z-index:2}" +
    "html[data-br] .card::before{top:5px;left:5px;border-right:0;border-bottom:0}" +
    "html[data-br] .card::after{bottom:5px;right:5px;border-left:0;border-top:0}" +
    "html:not([data-br]) .hud::before,html:not([data-br]) .hud::after{display:none}" +
    "html[data-vg] body::after{content:'';position:fixed;inset:0;pointer-events:none;z-index:0;background:radial-gradient(ellipse at center,transparent 55%,rgba(0,0,0,.45))}" +
    "html[data-grid] body{background-image:radial-gradient(1100px 600px at 70% -10%,color-mix(in srgb,var(--study) 14%,transparent),transparent 70%),repeating-linear-gradient(135deg,color-mix(in srgb,var(--study) 6%,transparent) 0 1px,transparent 1px 46px);background-attachment:fixed}" +
    "html[data-grid] .glow,html[data-grid] .glow2,html[data-img] .glow,html[data-img] .glow2{display:none}" +
    "html[data-nomotes] .mote{display:none}" +
    "#zkbg{position:fixed;inset:-30px;z-index:-1;background-size:cover;background-position:center;pointer-events:none}" +
    "html[data-img] body{background-image:none!important}" +
    "#zkfx{position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}" +
    "html[data-tr] .card,html[data-tr] .hud{background:color-mix(in srgb,var(--panel) var(--pa),transparent)!important}" +
    "html[data-tr] .mbox,html[data-tr] .box{background:color-mix(in srgb,var(--panel) var(--pm),transparent)!important}" +
    "html[data-tr] .stat,html[data-tr] .srow,html[data-tr] .trowi,html[data-tr] .ts-item:not(.live),html[data-tr] .ts-goal,html[data-tr] .ts-focus{background:color-mix(in srgb,var(--bg) var(--p2),transparent)}" +
    "html[data-tr] .gm .gm-row:not(.log){background:color-mix(in srgb,var(--panel) var(--p3),transparent)}" +
    "html[data-tr] .ts-item .chip,html[data-tr] .ts-goal .gh span,html[data-tr] .ts-chip,html[data-tr] .gm-act input,html[data-tr] .ctr-act input{background:color-mix(in srgb,var(--bg) var(--p3),transparent)}" +
    "html[data-fb] .card,html[data-fb] .hud{-webkit-backdrop-filter:blur(var(--fb));backdrop-filter:blur(var(--fb))}" +
    /* ویرایشگر */
    "#zkbg.dr{will-change:transform;animation:zkdrift var(--dd,90s) ease-in-out infinite alternate}" +
    "@keyframes zkdrift{from{transform:scale(var(--ds0,1)) translate(calc(var(--dx,0%) * -1),calc(var(--dy,0%) * -1))}to{transform:scale(var(--ds1,1)) translate(var(--dx,0%),var(--dy,0%))}}" +
    "#zktint{position:fixed;inset:0;z-index:-1;pointer-events:none;transition:background-color 1.5s linear,opacity .3s}" +
    "#zkmist{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}" +
    "#zkaurora{position:fixed;inset:0;z-index:-1;overflow:hidden;pointer-events:none}" +
    "#zkaurora i{position:absolute;width:var(--az,360px);height:var(--az,360px);border-radius:50%;filter:blur(70px);opacity:var(--ao,.4);will-change:transform}" +
    "#zkaurora i:nth-child(1){background:var(--ac0);top:-12%;left:-8%;animation:zkau1 var(--ad,45s) ease-in-out infinite alternate}" +
    "#zkaurora i:nth-child(2){background:var(--ac1);bottom:-14%;right:-8%;animation:zkau2 var(--ad,45s) ease-in-out infinite alternate}" +
    "@keyframes zkau1{to{transform:translate(45vw,38vh) scale(1.25)}}@keyframes zkau2{to{transform:translate(-45vw,-36vh) scale(1.15)}}" +
    "#zkaurora.calm i,html[data-idle] #zkaurora i{animation:none}" +
    "#zkmoon{position:fixed;left:0;top:0;z-index:-1;pointer-events:none;filter:drop-shadow(0 0 18px rgba(255,248,220,.35))}" +
    "html[data-breath] .card{animation:zkbreath var(--brd,8s) ease-in-out infinite}html[data-breath] .card:nth-of-type(2n){animation-delay:-3.5s}" +
    "@keyframes zkbreath{50%{box-shadow:0 0 0 1px color-mix(in srgb,var(--study) var(--bra,24%),transparent),0 12px 44px -10px color-mix(in srgb,var(--study) var(--bra,24%),transparent)}}" +
    "html[data-idle] .card{animation-play-state:paused}" +
    ".zk-shine{animation:zkshine 2.6s ease-in-out!important}" +
    "@keyframes zkshine{35%,65%{box-shadow:0 0 0 1px var(--sw),0 0 26px 2px var(--sw)}}" +
    ".zk-sw{position:fixed;z-index:5;overflow:hidden;pointer-events:none}" +
    ".zk-sw i{position:absolute;inset:0;background:linear-gradient(110deg,transparent 35%,var(--sw) 50%,transparent 65%);transform:translateX(-100%);animation:zksweep 2.4s ease-in-out forwards}" +
    "@keyframes zksweep{to{transform:translateX(100%)}}" +
    ".zk-glint{animation:zkglint 1.8s ease-in-out}" +
    "@keyframes zkglint{50%{text-shadow:0 0 14px var(--study),0 0 28px color-mix(in srgb,var(--study) 60%,transparent);filter:brightness(1.35)}}" +
    ".zk-spark{position:fixed;z-index:70;pointer-events:none;color:var(--study);font-size:14px;line-height:1;animation:zkspark 1.5s ease-out forwards}" +
    "@keyframes zkspark{0%{opacity:0;transform:scale(.3) rotate(0)}30%{opacity:1;transform:scale(1.2) rotate(40deg)}100%{opacity:0;transform:scale(.6) translateY(-14px) rotate(90deg)}}" +
    "@media (prefers-reduced-motion:reduce){#zkaurora i,html[data-breath] .card{animation:none}}" +
    ".zkm-l{position:absolute;will-change:transform;background-color:var(--mc);opacity:var(--mo);-webkit-mask-image:var(--mm);mask-image:var(--mm);-webkit-mask-size:var(--mt) var(--mt);mask-size:var(--mt) var(--mt);-webkit-mask-repeat:repeat;mask-repeat:repeat;-webkit-mask-position:var(--mp,0 0);mask-position:var(--mp,0 0);animation-duration:var(--md,100s);animation-timing-function:linear;animation-iteration-count:infinite}" +
    ".zkm-l.x{top:0;bottom:0;left:0;width:calc(100% + var(--mt));animation-name:zkmx}" +
    ".zkm-l.y{left:0;right:0;top:0;height:calc(100% + var(--mt));animation-name:zkmy}" +
    ".zkm-l.rv{animation-direction:reverse}" +
    "@keyframes zkmx{to{transform:translate3d(calc(var(--mt) * -1),0,0)}}" +
    "@keyframes zkmy{to{transform:translate3d(0,calc(var(--mt) * -1),0)}}" +
    "html[data-idle] #zkbg.dr,html[data-idle] .zkm-l{animation-play-state:paused}" +
    "@media (prefers-reduced-motion:reduce){#zkbg.dr,.zkm-l{animation:none!important}}" +
    "#zkt-btn{position:fixed;left:14px;bottom:14px;z-index:60;width:38px;height:38px;border-radius:50%;padding:0;font-size:17px;line-height:1;cursor:pointer;background:var(--panel);color:var(--ink);border:1px solid var(--border);opacity:.7;transition:opacity .2s}" +
    "#zkt-btn:hover,#zkt-btn:focus-visible{opacity:1}" +
    "#zkt{position:fixed;left:14px;bottom:60px;z-index:61;width:330px;max-height:min(80vh,640px);overflow:auto;direction:rtl;font:13px/1.7 Vazirmatn,Tahoma,sans-serif;padding:14px;border-radius:14px;background:var(--panel);color:var(--ink);border:1px solid var(--border);box-shadow:0 10px 36px rgba(0,0,0,.35)}" +
    "#zkt[hidden]{display:none}" +
    "#zkt button{font:inherit;font-size:12.5px;color:var(--ink);background:transparent;border:1px solid var(--border);border-radius:10px;padding:5px 11px;cursor:pointer}" +
    "#zkt button:hover{border-color:var(--study)}#zkt button.pri{background:var(--study);border-color:var(--study);color:var(--bg);font-weight:700}" +
    "#zkt :focus-visible{outline:2px solid var(--study);outline-offset:2px}" +
    ".zt-h{display:flex;justify-content:space-between;align-items:center;margin-bottom:10px}.zt-h b{font-size:14px}" +
    ".zt-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-bottom:12px}" +
    ".zt-c{display:flex;border:1px solid var(--border);border-radius:10px;overflow:hidden}.zt-c.on{border-color:var(--study);box-shadow:0 0 0 1px var(--study)}" +
    "#zkt .zt-c button{border:0;border-radius:0;flex:1;text-align:start;display:grid;gap:5px;padding:8px 9px}#zkt .zt-c button.zt-e{flex:none;padding:0 8px;color:var(--muted)}" +
    ".zt-d{display:flex}.zt-d i{width:16px;height:16px;border-radius:50%;margin-inline-end:-4px;border:2px solid var(--panel)}" +
    ".zt-row{display:flex;flex-wrap:wrap;gap:6px;margin-top:8px}" +
    "#zt-name{width:100%;font:inherit;padding:6px 9px;border-radius:9px;border:1px solid var(--border);background:var(--bg);color:var(--ink);margin-bottom:10px}" +
    ".zt-cols{display:grid;grid-template-columns:1fr 1fr;gap:6px 10px;margin-bottom:10px}.zt-cols label{display:flex;align-items:center;gap:7px;color:var(--muted);font-size:12px}" +
    ".zt-cols input{width:28px;height:24px;padding:0;border:0;background:none;cursor:pointer}" +
    ".zt-sl{display:grid;grid-template-columns:96px 1fr 30px;gap:8px;align-items:center;color:var(--muted);font-size:12px}.zt-sl output{color:var(--ink);text-align:end}" +
    ".zt-ck{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:12px}" +
    ".zt-fx{margin-top:12px;padding-top:10px;border-top:1px solid var(--border)}.zt-fxr{border:1px solid var(--border);border-radius:10px;padding:8px;margin:8px 0;display:grid;gap:4px}" +
    ".zt-fxh{display:flex;justify-content:space-between;align-items:center}.zt-fxc{display:flex;gap:14px;margin-top:2px}.zt-fxc label{display:flex;align-items:center;gap:6px;color:var(--muted);font-size:12px}" +
    ".zt-fxc input{width:28px;height:24px;padding:0;border:0;background:none;cursor:pointer}" +
    ".zt-flags{display:grid;grid-template-columns:1fr 1fr;gap:4px 10px;margin:8px 0}" +
    "#zt-msg{margin:8px 0 0;min-height:18px;font-size:12px;color:var(--muted)}" +
        ".zt-grp{border:1px solid var(--border);border-radius:10px;padding:8px;margin:8px 0;display:grid;gap:5px}" +
    ".zt-lh{margin:0 0 2px}.zt-lh b{color:var(--ink);font-size:13px}" +
    ".zt-sel{display:grid;grid-template-columns:96px 1fr;gap:8px;align-items:center;color:var(--muted);font-size:12px}" +
    "#zkt .zt-sel select{font:inherit;font-size:12px;padding:4px 6px;border-radius:8px;border:1px solid var(--border);background:var(--bg);color:var(--ink);min-width:0}" +
    ".zt-hint{margin:2px 0 0;font-size:11.5px;color:var(--muted);line-height:1.6}" +
    ".zt-live .zt-fxc{flex-wrap:wrap}" +
    "@media (max-width:640px){#zkt{left:8px;right:8px;width:auto;bottom:58px}}" +
    /* دکمه‌ی تم دیده نمی‌شود (از منوی ☰ با کلیکِ برنامه‌ای باز می‌شود)؛ پنل زیر منو باز می‌شود */
    "body[data-dock] #zkt-btn{display:none}body[data-dock] #zkt{top:60px;bottom:auto;max-height:calc(100vh - 76px)}@media (max-width:640px){body[data-dock] #zkt{top:60px;bottom:auto}}";

  /* ───── رابط ویرایشگر ───── */
  var P, B;
  function say(t) { var m = document.getElementById("zt-msg"); if (m) m.textContent = t; }
  function dots(t) { return '<span class="zt-d">' + ["bg", "panel", "study", "brk", "prj"].map(function (k) { return '<i style="background:' + t.v[k] + '"></i>'; }).join("") + "</span>"; }
  function paint() {
    if (!P) return;
    if (view === "edit") return paintEdit();
    P.innerHTML =
      '<div class="zt-h"><b>ظاهر و تم</b><button data-a="close" aria-label="بستن">✕</button></div><div class="zt-grid">' +
      all().map(function (t) {
        var custom = PRESETS.indexOf(t) < 0;
        return '<div class="zt-c' + (t.id === st.id ? " on" : "") + '"><button data-a="pick" data-id="' + esc(t.id) + '">' + dots(t) + "<span>" + esc(t.name) + "</span></button>" +
          (custom ? '<button class="zt-e" data-a="edit" data-id="' + esc(t.id) + '" aria-label="ویرایش ' + esc(t.name) + '">✎</button>' : "") + "</div>";
      }).join("") +
      '</div><div class="zt-row"><button class="pri" data-a="new">＋ تم تازه (کپی از انتخاب‌شده)</button></div>' +
      '<div class="zt-row"><button data-a="imp">وارد کردن از فایل</button><button data-a="exp">خروجی فایل</button></div>' +
      '<label class="zt-ck" style="margin-top:10px"><input type="checkbox" id="zt-lite"' + (lite() ? " checked" : "") + '>حالت کم‌مصرف برای جلوه‌ها (فقط روی همین دستگاه)</label>' +
      '<p id="zt-msg"></p><input type="file" id="zt-imp" accept=".json,application/json" hidden>';
  }
  function slider(k, label, lo, hi) {
    return '<label class="zt-sl">' + label + '<input type="range" data-n="' + k + '" min="' + lo + '" max="' + hi + '" value="' + ed[k] + '"><output>' + ed[k] + "</output></label>";
  }
  function fxSl(i, k, label, lo, hi, v) {
    return '<label class="zt-sl">' + label + '<input type="range" data-fi="' + i + '" data-fk="' + k + '" min="' + lo + '" max="' + hi + '" value="' + v + '"><output>' + v + "</output></label>";
  }
  function fxBox() {
    var h = '<div class="zt-fx"><b>جلوه‌های روی تصویر</b>';
    ed.fx.forEach(function (f, i) {
      var m = f.k === "meteor";
      h += '<div class="zt-fxr"><div class="zt-fxh"><b>' + FXN[f.k] + '</b><button data-a="fxdel" data-i="' + i + '" aria-label="حذف جلوه">✕</button></div>' +
        fxSl(i, "n", m ? "تکرار" : "تعداد", 1, m ? 10 : 200, f.n) + fxSl(i, "sz", "اندازه", 1, 10, f.sz) + fxSl(i, "sp", "سرعت", 1, 10, f.sp) +
        '<div class="zt-fxc"><label><input type="color" data-fi="' + i + '" data-fk="c0" value="' + f.c[0] + '">رنگ ۱</label><label><input type="color" data-fi="' + i + '" data-fk="c1" value="' + f.c[1] + '">رنگ ۲</label></div></div>';
    });
    var full = ed.fx.length >= 4 ? " disabled" : "";
    return h + '<div class="zt-row">' + Object.keys(FXN).map(function (k) { return '<button data-a="fxadd" data-k="' + k + '"' + full + ">＋ " + FXN[k] + "</button>"; }).join("") + "</div></div>";
  }
  var LBL = {
    mode: { zoom: "فقط زوم", pan: "فقط جابه‌جایی", both: "زوم و جابه‌جایی" },
    dir: { mix: "ترکیبی (رفت‌وبرگشت)", l: "به چپ", r: "به راست", u: "به بالا", d: "به پایین" },
    pos: { all: "کل صفحه", low: "پایین صفحه", high: "بالای صفحه", mid: "وسط صفحه" },
    tm: { auto: "خودکار (طبق ساعت)", dawn: "ثابت: سپیده‌دم", day: "ثابت: روز", dusk: "ثابت: غروب", night: "ثابت: شب" },
    bm: { normal: "عادی", "soft-light": "نور نرم", overlay: "اورلی", multiply: "ضرب (تیره‌تر)", screen: "صفحه (روشن‌تر)" },
    gr: { flat: "یکنواخت", top: "قوی‌تر از بالا", bottom: "قوی‌تر از پایین" },
    mv: { clock: "حرکت آهسته در آسمان (طبق ساعت)", fixed: "ثابت (بالا راست)" },
    ph: { auto: "فاز واقعی (چرخه‌ی ۱۲ ساعته)", full: "همیشه کامل" },
  };
  function lvOn(g, title) {
    return '<label class="zt-ck zt-lh"><input type="checkbox" data-lg="' + g + '" data-lk="on"' + (ed.live[g].on ? " checked" : "") + "><b>" + title + "</b></label>";
  }
  function lvSl(g, k, label, lo, hi) {
    var v = ed.live[g][k];
    return '<label class="zt-sl">' + label + '<input type="range" data-lg="' + g + '" data-lk="' + k + '" min="' + lo + '" max="' + hi + '" value="' + v + '"><output>' + v + "</output></label>";
  }
  function lvSel(g, k, label, map) {
    var v0 = ed.live[g][k];
    return '<label class="zt-sel">' + label + '<select data-lg="' + g + '" data-lk="' + k + '">' +
      Object.keys(map).map(function (o) { return '<option value="' + o + '"' + (o === v0 ? " selected" : "") + ">" + map[o] + "</option>"; }).join("") + "</select></label>";
  }
  function lvCol(g, k, label, v) {
    return '<label><input type="color" data-lg="' + g + '" data-lk="' + k + '" value="' + v + '">' + label + "</label>";
  }
  function liveBox() {
    var L = ed.live, h = '<div class="zt-fx zt-live"><b>پس‌زمینه‌ی زنده</b>';
    h += '<div class="zt-grp">' + lvOn("drift", "حرکت آهسته‌ی تصویر");
    if (L.drift.on)
      h += lvSel("drift", "mode", "نوع حرکت", LBL.mode) + lvSl("drift", "amt", "میزان حرکت", 1, 100) + lvSl("drift", "sp", "سرعت", 1, 10) +
        (ed.img ? "" : '<p class="zt-hint">این جلوه فقط وقتی تصویر زمینه داری دیده می‌شه.</p>');
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("mist", "مه‌ی متحرک");
    if (L.mist.on)
      h += lvSl("mist", "n", "تعداد لایه", 1, 3) + lvSl("mist", "sz", "اندازه‌ی ابرها", 1, 10) + lvSl("mist", "sp", "سرعت", 1, 10) +
        lvSl("mist", "op", "غلظت", 0, 100) + lvSl("mist", "sd", "شکل (الگو)", 1, 99) +
        lvSel("mist", "dir", "جهت", LBL.dir) + lvSel("mist", "pos", "محل مه", LBL.pos) +
        '<div class="zt-fxc">' + lvCol("mist", "c", "رنگ مه", L.mist.c) + "</div>";
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("tint", "رنگ‌بندی بر اساس ساعت");
    if (L.tint.on) {
      h += lvSel("tint", "mode", "حالت", LBL.tm) + lvSl("tint", "amt", "شدت", 0, 100) + lvSel("tint", "bm", "ترکیب با تصویر", LBL.bm) + lvSel("tint", "gr", "پخش رنگ", LBL.gr);
      if (L.tint.mode === "auto") h += lvSl("tint", "rise", "ساعت طلوع", 4, 9) + lvSl("tint", "set", "ساعت غروب", 16, 21);
      h += '<div class="zt-fxc">' + lvCol("tint", "c0", "سپیده‌دم", L.tint.c[0]) + lvCol("tint", "c1", "روز", L.tint.c[1]) +
        lvCol("tint", "c2", "غروب", L.tint.c[2]) + lvCol("tint", "c3", "شب", L.tint.c[3]) + "</div>";
    }
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("moon", "ماه 🌙");
    if (L.moon.on) h += lvSel("moon", "mv", "حرکت", LBL.mv) + lvSel("moon", "ph", "فاز", LBL.ph) + lvSl("moon", "sz", "اندازه", 3, 20) + lvSl("moon", "op", "روشنی", 10, 100);
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("aurora", "شفق (لکه‌های نور متحرک)");
    if (L.aurora.on) h += lvSl("aurora", "op", "شدت", 5, 90) + lvSl("aurora", "sz", "اندازه", 1, 10) + lvSl("aurora", "sp", "سرعت", 1, 10) + '<div class="zt-fxc">' + lvCol("aurora", "c0", "رنگ ۱", L.aurora.c0) + lvCol("aurora", "c1", "رنگ ۲", L.aurora.c1) + "</div>";
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("shine", "برق زدن کادرها ✨");
    if (L.shine.on) h += lvSl("shine", "n", "چند کادر هم‌زمان", 1, 8) + lvSl("shine", "gap", "فاصله‌ی تقریبی (ثانیه)", 15, 300);
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("glint", "درخشش گاه‌به‌گاه متن‌ها ✦");
    if (L.glint.on) h += lvSl("glint", "sp", "تکرار", 1, 10);
    h += "</div>";
    h += '<div class="zt-grp">' + lvOn("breath", "نفس‌کشیدنِ نورِ کادرها");
    if (L.breath.on) h += lvSl("breath", "amt", "شدت", 1, 100) + lvSl("breath", "sp", "سرعت", 1, 10);
    h += "</div>";
    return h + '<p class="zt-hint">حرکت‌ها با «کاهش حرکت» سیستم و حالت کم‌مصرف (فقط یک لایه‌ی مه) هماهنگ می‌شن و توی تب پنهان می‌ایستن.</p></div>';
  }
  
  function paintEdit() {
    var sy = P.scrollTop, flags = [["br", "براکت گوشه"], ["motes", "ذرات شناور"], ["vg", "حاشیه‌ی تیره"], ["grid", "خط‌های مورب و تابش"]];
    P.innerHTML =
      '<div class="zt-h"><b>' + (isNew ? "تم تازه" : "ویرایش تم") + '</b></div><input id="zt-name" maxlength="40" value="' + esc(ed.name) + '" aria-label="نام تم">' +
      '<div class="zt-cols">' + KEYS.map(function (k) { return '<label><input type="color" data-k="' + k[0] + '" value="' + ed.v[k[0]] + '">' + k[1] + "</label>"; }).join("") + "</div>" +
      slider("r", "گردی گوشه‌ها", 0, 28) + slider("glow", "شدت درخشش", 0, 100) +
      slider("tr", "شفافیت باکس‌ها", 0, 85) + slider("fb", "تاری پشت باکس", 0, 16) +
      '<div class="zt-flags">' + flags.map(function (f) { return '<label class="zt-ck"><input type="checkbox" data-b="' + f[0] + '"' + (ed[f[0]] ? " checked" : "") + ">" + f[1] + "</label>"; }).join("") + "</div>" +
      '<div class="zt-row"><button data-a="pic">تصویر زمینه…</button><button data-a="nopic"' + (ed.img ? "" : " disabled") + '>حذف تصویر</button></div>' +
      slider("dim", "تیرگی روی تصویر", 0, 90) + slider("blur", "محوشدگی تصویر", 0, 24) + fxBox() + liveBox() +
      '<div class="zt-row"><button class="pri" data-a="save">ذخیره</button><button data-a="cancel">انصراف</button>' +
      (isNew ? "" : '<button data-a="del">حذف تم</button>') + '</div><p id="zt-msg"></p><input type="file" id="zt-pic" accept="image/jpeg,image/png,image/webp" hidden>';
    P.scrollTop = sy;
  }
  function startEdit(t, fresh) {
    ed = JSON.parse(JSON.stringify(t)); ed.live = cleanLive(ed.live);
    if (fresh) { ed.id = newId(); ed.name = t.name + " (کپی)"; }
    isNew = fresh; view = "edit"; paint();
  }
  function leaveEdit() {
    ed = null; view = "list"; up = false;
    apply(find(st.id));
    paint();
  }
  function onClick(e) {
    var b = e.target.closest("[data-a]");
    if (!b) return;
    var a = b.getAttribute("data-a"), id = b.getAttribute("data-id");
    if (a === "close") return closePanel();
    if (a === "pick") { st.id = id; apply(find(id)); persist(); return paint(); }
    if (a === "new") return startEdit(find(st.id), true);
    if (a === "edit") return startEdit(find(id), false);
    if (a === "imp") return document.getElementById("zt-imp").click();
    if (a === "exp") return exportTheme(find(st.id));
    if (a === "pic") return document.getElementById("zt-pic").click();
    if (a === "nopic") { ed.img = ""; apply(ed); return paint(); }
    if (a === "fxadd") {
      var k = b.getAttribute("data-k");
      if (FXK[k] && ed.fx.length < 4) { ed.fx.push({ k: k, n: FXK[k][0], sz: 4, sp: 4, c: ["#ffc857", "#7fd0ff"] }); apply(ed); paint(); }
      return;
    }
    if (a === "fxdel") { ed.fx.splice(+b.getAttribute("data-i"), 1); apply(ed); return paint(); }
    if (a === "cancel") return leaveEdit();
    if (a === "save") {
      if (up) return say("صبر کن تا تصویر آماده بشه…");
      ed = clean(ed, ed.id);
      if (isNew) st.custom.push(ed);
      else st.custom = st.custom.map(function (t) { return t.id === ed.id ? ed : t; });
      st.id = ed.id; persist(); return leaveEdit();
    }
    if (a === "del") {
      if (!confirm("این تم حذف بشه؟")) return;
      st.custom = st.custom.filter(function (t) { return t.id !== ed.id; });
      if (st.id === ed.id) st.id = "forest";
      persist(); return leaveEdit();
    }
  }
  function onInput(e) {
    var t = e.target;
    if (!ed) return;
    if (t.id === "zt-name") { ed.name = t.value; return; }
    if (t.hasAttribute("data-lg")) {
      var lg = t.getAttribute("data-lg"), lk = t.getAttribute("data-lk"), LV = ed.live && ed.live[lg];
      if (!LV) return;
      if (lk === "on") { LV.on = t.checked; apply(ed); return paintEdit(); }
      if (lg === "tint" && /^c[0-3]$/.test(lk)) LV.c[+lk[1]] = t.value;
      else if (t.type === "range") { LV[lk] = +t.value; if (t.nextElementSibling) t.nextElementSibling.textContent = t.value; }
      else LV[lk] = t.value;
      if (lk === "mode" && lg === "tint") { apply(ed); return paintEdit(); }
      apply(ed); return;
    }

    if (t.hasAttribute("data-fi")) {
      var f = ed.fx[+t.getAttribute("data-fi")], fk = t.getAttribute("data-fk");
      if (!f) return;
      if (fk === "c0" || fk === "c1") f.c[+fk[1]] = t.value;
      else { f[fk] = +t.value; t.nextElementSibling.textContent = t.value; }
      apply(ed); return;
    }
    if (t.hasAttribute("data-k")) ed.v[t.getAttribute("data-k")] = t.value;
    else if (t.hasAttribute("data-n")) { ed[t.getAttribute("data-n")] = +t.value; t.nextElementSibling.textContent = t.value; }
    else if (t.hasAttribute("data-b")) ed[t.getAttribute("data-b")] = t.checked;
    else return;
    apply(ed);
  }
  function onChange(e) {
    var t = e.target, f = t.files && t.files[0];
    if (t.id === "zt-lite") { try { localStorage.setItem(LITE, t.checked ? "1" : "0"); } catch (er) {} fxSet(true); mistSet(); auroraSet(); breathSet(); return; }
    if (!f) return;
    if (t.id === "zt-imp") importTheme(f);
    else if (t.id === "zt-pic") {
      say("در حال آماده‌سازی تصویر…"); up = true;
      var mine = ed;
      prep(f).then(upload).then(function (n) { up = false; if (ed !== mine) return; ed.img = n; if (!ed.tr) ed.tr = 22; apply(ed); paint(); say("تصویر گذاشته شد؛ شفافیت باکس‌ها رو می‌تونی از همین پنل تنظیم کنی"); })
        .catch(function (er) { up = false; say(er.message || "تصویر وارد نشد"); });
    }
    t.value = "";
  }
  function closePanel() { if (ed) leaveEdit(); P.hidden = true; B.setAttribute("aria-expanded", "false"); document.getElementById("dockBtn").focus(); }
  function build() {
    var s = document.createElement("style");
    s.id = "zk-theme-css"; s.textContent = CSS; document.head.appendChild(s);
    layer(); fxSet(); mistSet(); tintSet(); liveSet();
    // پنل تم فقط از منوی ☰ صفحه‌ی اصلی (body[data-dock]) باز می‌شود؛ بقیه‌ی صفحه‌ها فقط تم ذخیره‌شده را اعمال می‌کنند
    if (!document.body.hasAttribute("data-dock")) return;
    B = document.createElement("button");
    B.id = "zkt-btn"; B.type = "button"; B.title = "ظاهر و تم"; B.setAttribute("aria-label", "ظاهر و تم"); B.setAttribute("aria-expanded", "false"); B.textContent = "🎨";
    P = document.createElement("div");
    P.id = "zkt"; P.hidden = true; P.setAttribute("role", "dialog"); P.setAttribute("aria-label", "ظاهر و تم");
    B.addEventListener("click", function () { P.hidden = !P.hidden; B.setAttribute("aria-expanded", String(!P.hidden)); if (!P.hidden) { view = "list"; paint(); } });
    P.addEventListener("click", onClick); P.addEventListener("input", onInput); P.addEventListener("change", onChange);
    document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !P.hidden) closePanel(); });
    document.body.appendChild(B); document.body.appendChild(P);
  }

  /* ───── شروع: اول از کش مرورگر (بدون پرش رنگ)، بعد از state سرور ───── */
  try { st = norm(JSON.parse(localStorage.getItem(LS))); } catch (e) {}
  apply(find(st.id));
  function ready() { build(); }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", ready); else ready();
  window.addEventListener("load", function () { var z = window.__ZK; if (z) take(z.theme || null); });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) pull(); });
  window.ZKTheme = { clean: clean, presets: PRESETS, use: function (id) { apply(find(id)); } };
})();
