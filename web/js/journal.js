/* جورنال روزانه — صفحه‌ی /journal (و داخل پنجره‌ی صفحه‌ی اصلی با ?embed=1)
   برای هر روز یک متن و یک نمره‌ی حال و هوا (۱ تا ۵)؛ خودکار ذخیره می‌شود (مکثِ ۸۰۰ms، خروج از فیلد، بستن). متنِ خالی = حذفِ آن روز. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var fa = function (n) { return Number(n).toLocaleString("fa-IR"); };
  var EMBED = new URLSearchParams(location.search).get("embed") === "1";
  function iso(d) { return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0"); }
  function parse(s) { return new Date(s + "T00:00:00"); }
  function fmtDay(s, short) {
    return parse(s).toLocaleDateString("fa-IR", short ? { month: "long", day: "numeric" } : { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }
  function el(tag, props) {
    var e = document.createElement(tag);
    for (var k in (props || {})) e[k] = props[k];
    for (var i = 2; i < arguments.length; i++) e.append(arguments[i]);
    return e;
  }
  var MOODS = [[1, "😞", "خیلی بد"], [2, "😕", "بد"], [3, "😐", "معمولی"], [4, "🙂", "خوب"], [5, "😄", "عالی"]];
  var state = { day: iso(new Date()), entries: [], stats: null, query: "", dirty: false, seq: 0, mood: null };
  var box = $("#text"), timer = null, chain = Promise.resolve();

  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (opts.method && opts.method !== "GET") headers["X-ZK"] = "1";
    return fetch(path, { method: opts.method || "GET", headers: headers, body: opts.body, cache: "no-store", keepalive: !!opts.keepalive })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw new Error(j.error || (r.status === 403 ? "از این آدرس فقط می‌تونی بخونی، نه بنویسی" : "خطا"));
          return j;
        });
      });
  }
  function status(msg, err) { var s = $("#status"); s.textContent = msg; s.className = "jr-status" + (err ? " err" : ""); }
  function drawMood() {
    var g = $("#mood");
    g.querySelectorAll("button").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.v === state.mood)); });
  }
  MOODS.forEach(function (m) {
    var b = el("button", { type: "button", title: m[2] + " (دوباره بزن تا برداشته شود)" }, el("span", { textContent: m[1] }), fa(m[0]));
    b.dataset.v = m[0];
    b.onclick = function () { state.mood = state.mood === m[0] ? null : m[0]; drawMood(); changed(); };
    $("#mood").append(b);
  });
  function count() { var t = box.value.trim(); $("#count").textContent = t ? fa(t.split(/\s+/).length) + " کلمه" : ""; }

  /* ---------- ذخیره (صف‌شده تا ترتیب نوشتن‌ها به‌هم نخورد) ---------- */
  function flush(keepalive) {
    clearTimeout(timer);
    if (!state.dirty) return chain;
    var day = state.day, text = box.value, mood = state.mood;
    state.dirty = false;
    status("در حال ذخیره…");
    chain = chain.then(function () {
      return api("/api/journal/entries/" + day, { method: "PUT", body: JSON.stringify({ text: text, mood: mood }), keepalive: keepalive })
        .then(function () {
          if (day === state.day && !state.dirty) status("ذخیره شد");
          return refreshSide();
        })
        .catch(function (err) { state.dirty = true; status("ذخیره نشد: " + err.message, true); });
    });
    return chain;
  }
  function changed() {
    state.dirty = true; count(); status("");
    clearTimeout(timer); timer = setTimeout(function () { flush(); }, 800);
  }

  /* ---------- سایدبار ---------- */
  function refreshSide() {
    var qs = state.query ? "?q=" + encodeURIComponent(state.query) : "";
    return Promise.all([api("/api/journal/entries" + qs), api("/api/journal/stats")]).then(function (r) {
      state.entries = r[0]; state.stats = r[1];
      renderStreak(); renderHeat(); renderList();
    }).catch(function () {});
  }
  function renderStreak() {
    var s = state.stats;
    $("#streak").replaceChildren(
      el("span", {}, "پیاپی ", el("b", { textContent: fa(s.streak) }), " روز"),
      el("span", {}, "بهترین ", el("b", { textContent: fa(s.best_streak) })),
      el("span", {}, "مجموع ", el("b", { textContent: fa(s.total_days) }), " روز"),
      s.avg_mood ? el("span", {}, "میانگین حال ", el("b", { textContent: fa(s.avg_mood) }), " از ۵") : "");
  }
  function renderHeat() {
    var s = state.stats, grid = $("#heat"); grid.replaceChildren();
    var today = parse(s.today), start = new Date(today);
    start.setDate(start.getDate() - (today.getDay() + 1) % 7 - 28);        // ستون اول = شنبه
    for (var i = 0; i < 35; i++) {
      var d = new Date(start); d.setDate(start.getDate() + i);
      var k = iso(d), has = k in s.days, n = s.days[k] || 0, cell = el("i");
      if (has) cell.className = n > 600 ? "l3" : n > 150 ? "l2" : "l1";
      if (k === s.today) cell.classList.add("today");
      if (k === state.day) cell.classList.add("sel");
      if (d > today) cell.style.visibility = "hidden";
      cell.title = fmtDay(k, true) + (has ? " — ثبت شده" + (s.moods[k] ? " · حال " + fa(s.moods[k]) : "") : "");
      cell.onclick = (function (key) { return function () { go(key); }; })(k);
      grid.append(cell);
    }
  }
  function renderList() {
    var list = $("#list"); list.replaceChildren();
    if (!state.entries.length) {
      list.append(el("p", { className: "empty-note", textContent: state.query ? "نتیجه‌ای پیدا نشد." : "هنوز چیزی ننوشته‌ای." }));
      return;
    }
    state.entries.forEach(function (e) {
      list.append(el("button", { type: "button", className: "item" + (e.day === state.day ? " active" : ""), onclick: function () { go(e.day); } },
        el("span", { className: "d", textContent: fmtDay(e.day) + (e.mood ? " · " + MOODS[e.mood - 1][1] : "") }),
        el("span", { className: "t", textContent: e.text.split("\n")[0] || "(فقط نمره)" })));
    });
  }

  /* ---------- رفتن به یک روز ---------- */
  function load() {
    var day = state.day, seq = ++state.seq;
    $("#dayLabel").textContent = fmtDay(day) + (day === iso(new Date()) ? " (امروز)" : "");
    $("#next").disabled = day >= iso(new Date());
    box.value = ""; state.mood = null; drawMood(); box.disabled = true; status(""); count();
    return api("/api/journal/entries?q=").then(function (all) {
      if (seq !== state.seq) return;
      var e = all.find(function (x) { return x.day === day; });
      box.value = e ? e.text : ""; state.mood = e ? e.mood : null; state.dirty = false; drawMood();
    }).catch(function (err) {
      if (seq === state.seq) status("خواندن نشد: " + err.message, true);
    }).then(function () {
      if (seq !== state.seq) return;
      box.disabled = false; count(); renderHeat(); renderList();
      if (!EMBED || document.hasFocus()) box.focus();
    });
  }
  function go(day) {
    if (day === state.day) { box.focus(); return; }
    flush().then(function () { state.day = day; return load(); });
  }
  function shift(n) { var d = parse(state.day); d.setDate(d.getDate() + n); var k = iso(d); if (k <= iso(new Date())) go(k); }

  box.addEventListener("input", changed);
  box.addEventListener("blur", function () { flush(); });
  box.addEventListener("keydown", function (ev) { if ((ev.ctrlKey || ev.metaKey) && ev.key === "Enter") { ev.preventDefault(); flush(); } });
  $("#prev").onclick = function () { shift(-1); };
  $("#next").onclick = function () { shift(1); };
  $("#todayBtn").onclick = function () { go(iso(new Date())); };
  var tm;
  $("#search").oninput = function (ev) { clearTimeout(tm); tm = setTimeout(function () { state.query = ev.target.value.trim(); refreshSide(); }, 250); };
  document.addEventListener("visibilitychange", function () { if (document.hidden) flush(true); });
  window.addEventListener("pagehide", function () { flush(true); });

  if (EMBED) {                                      // داخل پنجره‌ی صفحه‌ی اصلی
    $("#homeLink").hidden = true;
    var cb = $("#closeBtn"); cb.hidden = false;
    function close() { flush().then(function () { parent.postMessage({ journal: "close" }, location.origin); }); }
    cb.onclick = close;
    document.addEventListener("keydown", function (ev) { if (ev.key === "Escape") close(); });   // Esc داخل iframe به والد نمی‌رسد
    window.addEventListener("message", function (ev) {
      if (ev.origin !== location.origin || !ev.data) return;
      if (ev.data.journal === "refresh") {          // هر بار که پنجره دوباره باز می‌شود: برگرد به «امروز»
        flush().then(function () { state.day = iso(new Date()); return Promise.all([refreshSide(), load()]); });
      }
      if (ev.data.journal === "flush") flush();
    });
  }
  refreshSide().then(load);
})();
