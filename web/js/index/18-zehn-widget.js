/* ── ذهن‌خوان کنار تایمر ──
   اهداف (محور، امروز، هفته، ماه‌ها) و افکارِ باز را از /api/zehn می‌خواند و یکی‌یکی نشان می‌دهد.
   فقط صفحه‌ی عریض دیده می‌شود (CSS). با کلیک روی متن، پنجره‌ی ذهن‌خوان باز می‌شود؛ «⋯» انتخاب می‌کند چه چیزی بچرخد. */
function initZehnWidget() {
  var box = $("zw");
  if (!box) return;
  var KINDS = [
      ["focus", "محور اصلی", "--study"],
      ["today", "هدف امروز", "--brk"],
      ["week", "هدف این هفته", "--prj"],
      ["months", "چند ماه آینده", "--idle"],
    ],
    PREF_KEY = "zk2zw",
    ROTATE_MS = 9000,
    MAX_THOUGHTS = 6,
    MAX_CHARS = 400,
    EMPTY = { k: "ذهن‌خوان", c: "--idle", t: "هنوز هدف یا فکری ننوشتی؛ برای نوشتن کلیک کن.", full: "" },
    reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches,
    prefs = loadPrefs(),
    Z = null,
    items = [],
    pos = 0,
    paused = false,
    cfgOpen = false,
    swapT = 0,
    loadT = 0;

  function loadPrefs() {
    var d = { focus: true, today: true, week: true, months: true, star: true, open: true };
    try {
      var v = JSON.parse(localStorage.getItem(PREF_KEY) || "null");
      if (v && typeof v === "object") Object.keys(d).forEach(function (k) { if (typeof v[k] === "boolean") d[k] = v[k]; });
    } catch (e) {}
    return d;
  }
  function savePrefs() {
    try { localStorage.setItem(PREF_KEY, JSON.stringify(prefs)); } catch (e) {}
  }
  function clip(t) {
    t = String(t).replace(/\s+/g, " ").trim();
    return t.length > MAX_CHARS ? t.slice(0, MAX_CHARS - 1) + "…" : t;
  }

  /* فهرست چیزهایی که می‌چرخند: اهداف پُر، بعد افکار باز (ستاره‌دارها اول، بقیه تازه‌ترین‌ها) */
  function build() {
    var out = [];
    if (Z) {
      KINDS.forEach(function (k) {
        var v = String((Z.goals || {})[k[0]] || "").trim();
        if (v && prefs[k[0]]) out.push({ k: k[1], c: k[2], t: clip(v), full: v });
      });
      var th = (Z.thoughts || []).filter(function (t) { return t && !t.done && String(t.text || "").trim(); });
      function byNew(a, b) { return (b.ts || 0) - (a.ts || 0); }
      var star = th.filter(function (t) { return t.star; }).sort(byNew),
        rest = th.filter(function (t) { return !t.star; }).sort(byNew);
      if (prefs.star) star.slice(0, MAX_THOUGHTS).forEach(function (t) { out.push({ k: "فکر مهم", c: "--study", t: "★ " + clip(t.text), full: t.text }); });
      if (prefs.open) rest.slice(0, MAX_THOUGHTS).forEach(function (t) { out.push({ k: "فکر باز", c: "--muted", t: clip(t.text), full: t.text }); });
    }
    return out;
  }

  function paint() {
    var it = items[pos] || EMPTY;
    box.style.setProperty("--zc", "var(" + it.c + ")");
    $("zwK").textContent = it.k;
    $("zwT").textContent = it.t;
    $("zwB").title = it.full ? it.full : "باز کردن ذهن‌خوان";
    var d = $("zwD");
    d.textContent = "";
    if (items.length > 9) {
      d.textContent = ZK.fa(pos + 1) + "/" + ZK.fa(items.length);
    } else if (items.length > 1) {
      items.forEach(function (_, i) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "zw-dot" + (i === pos ? " on" : "");
        b.setAttribute("data-i", i);
        b.setAttribute("aria-label", "مورد " + ZK.fa(i + 1) + " از " + ZK.fa(items.length));
        d.append(b);
      });
    }
    $("zwB").classList.remove("out");
  }
  function show(i, instant) {
    pos = items.length ? ((i % items.length) + items.length) % items.length : 0;
    clearTimeout(swapT);
    if (instant || reduce) return paint();
    $("zwB").classList.add("out");
    swapT = setTimeout(paint, 180);
  }
  function rebuild() {
    var cur = items[pos],
      was = cur ? cur.k + "|" + cur.t : "";
    items = build();
    var i = was ? items.findIndex(function (x) { return x.k + "|" + x.t === was; }) : -1;
    show(i >= 0 ? i : 0, true);
    drawMenu();
  }

  /* ───── تنظیم: چه چیزی نشان داده شود ───── */
  var LABELS = KINDS.map(function (k) { return [k[0], k[1]]; }).concat([["star", "افکار ستاره‌دار"], ["open", "بقیه‌ی افکار باز"]]);
  function drawMenu() {
    var m = $("zwM");
    if (m._built) return;
    m._built = true;
    LABELS.forEach(function (l) {
      var lab = document.createElement("label"),
        c = document.createElement("input");
      c.type = "checkbox";
      c.setAttribute("data-p", l[0]);
      c.checked = !!prefs[l[0]];
      lab.append(c, document.createTextNode(l[1]));
      m.append(lab);
    });
  }
  function setCfg(on) {
    cfgOpen = on;
    box.classList.toggle("cfg", on);
    $("zwC").setAttribute("aria-expanded", on ? "true" : "false");
  }
  $("zwC").addEventListener("click", function () { setCfg(!cfgOpen); });
  $("zwM").addEventListener("change", function (e) {
    var p = e.target.getAttribute && e.target.getAttribute("data-p");
    if (!p) return;
    prefs[p] = e.target.checked;
    savePrefs();
    rebuild();
  });
  box.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && cfgOpen) { e.stopPropagation(); setCfg(false); $("zwC").focus(); }
  });

  /* ───── تعامل ───── */
  $("zwB").addEventListener("click", function () { if (window.ZKDock) ZKDock.open("zehn"); });
  $("zwD").addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-i]");
    if (b) show(+b.getAttribute("data-i"));
  });
  box.addEventListener("mouseenter", function () { paused = true; });
  box.addEventListener("mouseleave", function () { paused = false; });
  box.addEventListener("focusin", function () { paused = true; });
  box.addEventListener("focusout", function () { paused = false; });
  setInterval(function () {
    if (paused || cfgOpen || document.hidden || items.length < 2 || !box.offsetParent) return;
    show(pos + 1);
  }, ROTATE_MS);

  /* ───── داده: از سرور، با به‌روزرسانی سبک ───── */
  function load() {
    if (document.hidden || !box.offsetParent) return;
    fetch("/api/zehn")
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (s) { if (s && typeof s === "object") { Z = s; rebuild(); } })
      .catch(function () {});
  }
  function soon() {
    clearTimeout(loadT);
    loadT = setTimeout(load, 250);
  }
  /* پنجره‌ی ذهن‌خوان بعد از هر ذخیره/بستن خبر می‌دهد (zehn.js) */
  window.addEventListener("message", function (e) {
    if (e.origin === location.origin && e.data && (e.data.zehn === "saved" || e.data.zehn === "close")) soon();
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden) soon(); });
  window.addEventListener("focus", soon);
  if (window.matchMedia) matchMedia("(min-width: 1000px)").addEventListener("change", soon); /* عریض‌شدنِ پنجره: داده تازه بخوان */
  setInterval(load, 60000);
  rebuild();
  load();
}
initZehnWidget();
