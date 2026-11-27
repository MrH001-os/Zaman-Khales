/* صفحه‌ی گوشی: تایمر + انتخابِ گروه (پاپ‌آپ) + دو ساعتِ AM/PM + خلاصه‌ی روز + جورنال + هشدارها.
   رابط شبیه صفحه‌ی اصلیِ دسکتاپ است؛ ساعت‌ها و آمار در remote-day.js ساخته می‌شوند. بقیه‌ی برنامه از اینجا در دسترس نیست. */
(function () {
  var R = window.ZKR, $ = function (id) { return document.getElementById(id); };
  var TK = "zk_phone_token", TH = "zk_phone_theme", tok = "", st = null, off = 0, armT = null, poll = null, tab = "timer", ctlSig = null;
  try { tok = localStorage.getItem(TK) || ""; } catch (e) {}
  var esc = R.esc;

  function api(path, body) {
    var h = { "X-Phone": "1", "X-Phone-Token": tok };
    var o = body ? { method: "POST", headers: h, body: JSON.stringify(body) } : { headers: h };
    return fetch(path, o).then(function (r) { return r.json().then(function (j) { return { code: r.status, j: j }; }); });
  }
  function now() { return Date.now() + off; }

  /* ── تم: همان تمِ انتخاب‌شده روی کامپیوتر ── */
  var KEYS = ["bg", "panel", "ink", "muted", "border", "track", "study", "brk", "prj", "sec"];
  function lum(h) { var n = parseInt(h.slice(1), 16); return (0.2126 * (n >> 16 & 255) + 0.7152 * (n >> 8 & 255) + 0.0722 * (n & 255)) / 255; }
  function applyTheme(th) {
    var v = th && th.v, arr = window.ZK_THEMES && (ZK_THEMES[th && th.id] || ZK_THEMES.forest);
    if (!v && arr) { v = {}; KEYS.forEach(function (k, i) { v[k] = arr[i]; }); }
    if (!v) return;
    var s = document.documentElement.style;
    KEYS.forEach(function (k) { s.setProperty("--" + k, v[k]); });
    ["study", "brk"].forEach(function (k) { s.setProperty("--" + k + "-soft", "color-mix(in srgb,var(--" + k + ") 16%,var(--panel))"); });
    s.setProperty("--idle", "color-mix(in srgb,var(--muted) 70%,var(--bg))");
    s.setProperty("--on", lum(v.study) > 0.55 ? v.bg : "#fff");
    s.colorScheme = lum(v.bg) < 0.5 ? "dark" : "light";
    var m = document.querySelector('meta[name="theme-color"]'); if (m) m.setAttribute("content", v.bg);
    try { localStorage.setItem(TH, JSON.stringify(th)); } catch (e) {}
  }
  try { applyTheme(JSON.parse(localStorage.getItem(TH))); } catch (e) {}      // بدونِ پرش در بارِ اول

  /* ── نمایش/پنهان ── */
  var J = { day: "", today: "", loaded: false, dirty: false, mood: null, saveT: null, seq: 0 };
  function show(paired) { $("pair").hidden = paired; $("tabs").hidden = !paired; if (!paired) { $("app").hidden = true; $("jr").hidden = true; $("set").hidden = true; } else setTab(tab); }
  function setTab(t) {
    tab = t; $("app").hidden = t !== "timer"; $("jr").hidden = t !== "journal"; $("set").hidden = t !== "set";
    if (t === "set") drawSet();
    document.querySelectorAll("#tabs button").forEach(function (b) { b.classList.toggle("on", b.dataset.tab === t); });
    if (t === "journal" && !J.loaded) jLoad(J.day);
    if (t === "journal") jActs();
    if (t === "timer") renderDay();
    window.scrollTo(0, 0);
  }
  function unpair() { tok = ""; try { localStorage.removeItem(TK); } catch (e) {} clearInterval(poll); closeSheet(); show(false); }

  /* ── وضعیت و تایمر ── */
  function gcol(n) {
    var g = st && st.groups.filter(function (x) { return x.n === n; })[0];
    return g ? g.c : "var(--muted)";
  }
  function apply(s) {
    var first = !st, newRev = !st || s.rev !== st.rev;
    st = s; off = s.now - Date.now(); $("net").hidden = true;
    if (JSON.stringify(s.theme) !== (apply.th || "")) { apply.th = JSON.stringify(s.theme); applyTheme(s.theme); }
    render(); alerts(s);
    if (first || newRev) { loadDay(); loadFull(); }
  }
  function tick() {
    if (!st) return;
    $("clock").textContent = st.cur ? R.fmt((now() - st.cur.a) / 1000) : "00:00";
    if (!$("app").hidden) R.tickHands($("dials"), now());
  }
  function render() {
    var c = st.cur, t = c ? c.t : "";
    $("pill").className = "pill " + (t === "w" ? "study" : t === "b" ? "brk" : "");
    $("pillText").textContent = t === "w" ? "در حال کار" + (c.sub ? " · " + c.sub : "") : t === "b" ? "در حال استراحت" : "آماده شروع";
    $("grpName").textContent = st.g; $("grpDot").style.background = gcol(st.g);
    var sig = t + (st.locked ? "L" : "");
    if (sig !== ctlSig) {                                     // دکمه‌ها فقط وقتی عوض می‌شوند که وضعیت عوض شده باشد
      ctlSig = sig;
      var end = st.locked ? "" : '<button class="b-end" data-a="x" type="button">پایان</button>';
      $("ctl").innerHTML = !t ? '<button class="b-start" data-a="w" type="button">شروع کار</button>'
        : t === "b" ? '<button class="b-start" data-a="w" type="button">ادامه کار</button>' + end
        : '<button class="b-brk" data-a="b" type="button">استراحت</button>' + end;
    }
    $("msg").textContent = st.locked && t ? "🔒 قفل روشن است؛ پایان فقط از کامپیوتر" : "";
    if (sheetOpen) renderSheet();
    renderName();
    tick();
    renderDay(true);
  }
  function send(path, body) {
    api(path, body).then(function (r) {
      if (r.code === 401) return unpair();
      if (navigator.vibrate) navigator.vibrate(30);
      if (r.code === 200) { $("msg").textContent = ""; apply(r.j); }
      else { $("msg").textContent = r.j.error || "ناموفق"; if (r.j.state) apply(r.j.state); }
    }, function () { $("net").hidden = false; });
  }
  $("ctl").addEventListener("click", function (e) {
    var b = e.target.closest("[data-a]");
    if (!b) return;
    if (b.dataset.a === "x" && !b.classList.contains("arm")) {          // پایان: لمسِ دوم لازم است
      b.classList.add("arm"); b.textContent = "مطمئنی؟ دوباره بزن";
      clearTimeout(armT); armT = setTimeout(function () { ctlSig = null; if (st) render(); }, 3000);
      return;
    }
    send("/api/p/act", { a: b.dataset.a });
  });

  /* ── پاپ‌آپ گروه‌ها ── */
  var sheetOpen = false, perG = {};
  function renderSheet() {
    var q = $("shQ").value.trim(), gs = st.groups;
    $("shQ").hidden = gs.length <= 8;
    perG = R.perGroup(D.day || R.key(now()), dayOpts());
    var list = gs.filter(function (g) { return !q || g.n.indexOf(q) >= 0; });
    var row = function (g) {
      var d = perG[g.n];
      return '<button class="row' + (g.n === st.g ? " on" : "") + '" data-g="' + esc(g.n) + '" type="button"><i style="background:' + esc(g.c) + '"></i><span class="nm">' + esc(g.n) +
        "</span>" + (d ? "<small>" + R.fmt(d / 1000) + "</small>" : "") + '<span class="ck">' + (g.n === st.g ? "✓" : "") + "</span></button>";
    };
    var fq = q ? [] : (st.freq || []).map(function (n) { return gs.filter(function (g) { return g.n === n; })[0]; }).filter(Boolean), h = "";
    if (q) h = list.map(row).join("");
    else {                                                    // بدون جستجو: گروه‌های بی‌سرگروه + پوشه‌ی هر سرگروه (جمع‌شده؛ پوشه‌ی گروهِ فعلی باز است)
      var seen = {};
      gs.forEach(function (g) {
        if (!g.p) { h += row(g); return; }
        if (seen[g.p]) return;
        seen[g.p] = 1;
        var kids = gs.filter(function (z) { return z.p === g.p; }), open = OPEN[g.p] || kids.some(function (z) { return z.n === st.g; }),
          tot = kids.reduce(function (a, z) { return a + (perG[z.n] || 0); }, 0);
        h += '<button class="row fold" data-fold="' + esc(g.p) + '" type="button"><span class="nm">📁 ' + esc(g.p) + " <small>(" + R.fa(kids.length) + ")</small></span>" +
          (tot ? "<small>" + R.fmt(tot / 1000) + "</small>" : "") + '<span class="ck">' + (open ? "▾" : "▸") + "</span></button>";
        if (open) h += '<div class="kids">' + kids.map(row).join("") + "</div>";
      });
    }
    $("shList").innerHTML = (fq.length && gs.length > 6 ? '<div class="sec">پرکاربرد</div>' + fq.map(row).join("") + '<div class="sec">همه‌ی گروه‌ها</div>' : "") + (h || '<div class="empty">گروهی پیدا نشد</div>');
  }
  var OPEN = {};
  try { OPEN = JSON.parse(localStorage.getItem("zk_phone_open")) || {}; } catch (e) {}
  function openSheet() {
    if (sheetOpen || !st) return;
    sheetOpen = true; $("shQ").value = ""; renderSheet();
    $("sheet").classList.add("open"); $("sheet").setAttribute("aria-hidden", "false");
    try { history.pushState({ sheet: 1 }, ""); } catch (e) {}          // دکمه‌ی برگشتِ گوشی پاپ‌آپ را می‌بندد
  }
  function closeSheet(fromPop) {
    if (!sheetOpen) return;
    sheetOpen = false; $("sheet").classList.remove("open"); $("sheet").setAttribute("aria-hidden", "true");
    if (!fromPop) { try { if (history.state && history.state.sheet) history.back(); } catch (e) {} }
  }
  window.addEventListener("popstate", function () { closeSheet(true); });
  $("grpBtn").onclick = openSheet;
  $("shBg").onclick = $("shX").onclick = function () { closeSheet(); };
  $("shQ").addEventListener("input", function () { if (st) renderSheet(); });
  $("shList").addEventListener("click", function (e) {
    var fb = e.target.closest("[data-fold]");
    if (fb) { OPEN[fb.dataset.fold] = !OPEN[fb.dataset.fold]; try { localStorage.setItem("zk_phone_open", JSON.stringify(OPEN)); } catch (e2) {} renderSheet(); return; }
    var b = e.target.closest("[data-g]");
    if (!b) return;
    closeSheet();
    if (b.dataset.g !== st.g) send("/api/p/group", { g: b.dataset.g });
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") closeSheet(); });

  /* ── دو ساعت و خلاصه‌ی روز ── */
  var D = { day: "", follow: true, segs: [], seq: 0, last: "" };
  function dayOpts() { return { segs: D.segs, cur: st && st.cur, groups: st ? st.groups : [], now: now() }; }
  function loadDay() {
    if (!st) return;
    var seq = ++D.seq, k = D.day || (D.day = R.key(now()));
    var a = R.dayStart(k), b = R.dayStart(R.addDays(k, 1));
    api("/api/p/day?from=" + a + "&to=" + b).then(function (r) {
      if (seq !== D.seq) return;
      if (r.code === 401) return unpair();
      if (r.code === 200) { D.segs = r.j.segs; D.last = ""; renderDay(); }
    }, function () { $("net").hidden = false; });
  }
  function renderDay(soft) {
    if (!st || $("app").hidden) return;
    var today = R.key(now());
    if (D.follow && D.day !== today) { D.day = today; D.segs = []; loadDay(); }
    var o = dayOpts(), k = D.day || today;
    $("dTitle").textContent = R.dayTitle(k) + (k === today ? " · امروز" : "");
    $("dNext").disabled = k >= today;
    // ساخت دوباره‌ی SVG فقط وقتی لازم است (داده عوض شده یا کارِ در حال اجرا رشد کرده)؛ عقربه‌ها جدا و سبک جابه‌جا می‌شوند
    var sig = [k, D.segs.length, st.cur ? st.cur.a + st.cur.t + Math.floor(o.now / 5000) : "-", st.groups.length].join("|");
    if (sig === D.last) return;
    D.last = sig;
    $("dials").innerHTML = R.dialsHtml(k, o);
    drawToday();
  }
  /* خلاصه‌ی امروز: کلِ وضعیتِ برنامه (فقط وقتی rev عوض شده) + ZK مشترک با دسکتاپ */
  var FULL = { s: null, rev: -1, seq: 0 };
  function loadFull() {
    if (!st || FULL.rev === st.rev) return;
    var seq = ++FULL.seq, rev = st.rev;
    api("/api/p/full").then(function (r) {
      if (seq !== FULL.seq || r.code !== 200) return;
      FULL.s = r.j; FULL.rev = rev; drawToday();
    }, function () {});
  }
  function drawToday() {
    if (!FULL.s || !st || $("app").hidden || typeof ZK === "undefined") return;
    var k = D.day || R.key(now()), S = FULL.s;
    S.cur = st.cur ? { t: st.cur.t, a: st.cur.a, g: st.cur.g, sub: st.cur.sub, fid: S.cur && S.cur.fid } : null;   // cur زنده از state (۲ ثانیه)
    $("tsTitle").textContent = k === R.key(now()) ? "خلاصه‌ی امروز" : "خلاصه‌ی روز";
    try { var h = R.todayHtml(S, k, now()); if ($("todaySum")._h !== h) { $("todaySum")._h = h; $("todaySum").innerHTML = h; } }
    catch (e) { console.error(e && e.stack); $("todaySum").textContent = "خلاصه‌ی امروز بارگذاری نشد"; }
  }
  function goDay(n) {
    var k = R.addDays(D.day || R.key(now()), n), today = R.key(now());
    if (k > today) return;
    D.day = k; D.follow = k === today; D.segs = []; D.last = ""; loadDay(); renderDay();
  }
  $("dPrev").onclick = function () { goDay(-1); };
  $("dNext").onclick = function () { goDay(1); };
  $("dTitle").onclick = function () { D.follow = true; D.day = ""; D.segs = []; D.last = ""; if (st) { D.day = R.key(now()); loadDay(); renderDay(); } };

  /* ── اتصال و poll ── */
  function refresh() {
    api("/api/p/state" + (lastFeed !== null ? "?since=" + lastFeed : "")).then(function (r) {
      if (r.code === 401) return unpair();
      apply(r.j);
    }, function () { $("net").hidden = false; });
  }
  function start() {
    show(true); refresh();
    clearInterval(poll);
    poll = setInterval(function () { if (!document.hidden) refresh(); }, 2000);
  }
  $("pairBtn").addEventListener("click", function () {
    $("pairErr").textContent = "";
    api("/api/p/pair", { pin: $("pin").value }).then(function (r) {
      if (r.code !== 200) { $("pairErr").textContent = r.j.error || "ناموفق"; return; }
      tok = r.j.token; try { localStorage.setItem(TK, tok); } catch (e) {}
      start();
    }, function () { $("pairErr").textContent = "به کامپیوتر وصل نشد"; });
  });
  document.addEventListener("visibilitychange", function () { if (!document.hidden && tok) { refresh(); tick(); } });

  /* ── تنظیمات صدا (فقط روی همین گوشی) ── */
  var APP = /ZKApp/.test(navigator.userAgent), SK = "zk_phone_set", LF = "zk_phone_lf";
  var S = { vol: 1, pat: "beep", vib: true };
  try { var sv = JSON.parse(localStorage.getItem(SK)); if (sv) { S.vol = +sv.vol >= 0 ? +sv.vol : 1; S.pat = sv.pat || "beep"; S.vib = sv.vib !== false; } } catch (e) {}
  function saveS() { try { localStorage.setItem(SK, JSON.stringify(S)); } catch (e) {} }
  var PATS = { beep: { f: [880], d: 0.2, g: 0.28 }, chime: { f: [660, 880, 1100], d: 0.35, g: 0.4 }, siren: { f: [700, 1000], d: 0.3, g: 0.3 } };

  /* ── هشدارها: صدا با WebAudio و لرزش؛ دکمه‌های اکشن روی هر هشدار (/api/p/do) ── */
  var lastFeed = null, dismissed = {}, ac = null, ringT = null, ringId = null, ringGen = null;
  try { var lf = localStorage.getItem(LF); if (lf !== null) lastFeed = +lf; } catch (e) {}
  function unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === "suspended") ac.resume(); } catch (e) {} }
  ["pointerdown", "keydown", "touchstart"].forEach(function (n) { window.addEventListener(n, unlock, { passive: true }); });
  function beep(n) {
    if (APP && window.ZKApp && ZKApp.play) { if (S.vol > 0) ZKApp.play(n * 450); return; }   // داخلِ اپ: استریمِ آلارم، نه مدیا
    if (!ac || S.vol <= 0) return;
    var P = PATS[S.pat] || PATS.beep;
    for (var i = 0; i < n; i++) {
      var o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * (P.d + 0.1), f = P.f[i % P.f.length];
      o.type = S.pat === "siren" ? "square" : "sine";
      o.frequency.value = f; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.001, Math.min(1, P.g * S.vol * 2.5)), t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + P.d);
      o.connect(g); g.connect(ac.destination); o.start(t); o.stop(t + P.d + 0.02);
    }
  }
  function buzz(p) { try { if (S.vib && navigator.vibrate) navigator.vibrate(p); } catch (e) {} }
  function actBtns(f) {
    return (f.actions || []).map(function (a) { return '<button class="ab" type="button" data-i="' + f.id + '" data-a="' + esc(a.id) + '">' + esc(a.label) + "</button>"; }).join("");
  }
  function doAct(item, action, done) {
    api("/api/p/do", { item: item, action: action }).then(function (r) {
      if (r.code === 401) return unpair();
      if (r.code === 200) apply(r.j);
      else if (r.code === 404) $("msg").textContent = "این هشدار منقضی شده";
      if (done) done();
    }, function () { $("net").hidden = false; });
  }
  function toast(f, quiet) {
    var d = document.createElement("div"); d.className = "toast"; d.dataset.i = f.id;
    d.innerHTML = "<b>" + esc(f.title) + "</b><span>" + esc(f.body) + '</span><div class="acts">' + actBtns(f) + "</div>";
    d.onclick = function (e) {
      var b = e.target.closest("[data-a]");
      if (b) doAct(+b.dataset.i, b.dataset.a, function () { d.remove(); });
      else d.remove();
    };
    $("toasts").appendChild(d); setTimeout(function () { d.remove(); }, 20000);
    if (!quiet) { beep(2); buzz([200, 100, 200]); }
  }
  function ringStop() { clearInterval(ringT); ringT = null; ringId = null; ringGen = null; $("ring").hidden = true; }
  function ringShow(title, body, item, gen) {
    $("ringT").textContent = "⏰ " + title; $("ringM").textContent = body;
    $("ringAct").innerHTML = item ? actBtns(item) : "";
    $("ring").hidden = false; ringId = item ? item.id : null; ringGen = gen;
    if (!ringT && !APP) { var go = function () { beep(3); buzz([400, 200, 400, 200, 400]); }; go(); ringT = setInterval(go, 2000); }
    else if (!ringT) ringT = setInterval(function () {}, 60000);   // داخلِ اپ صدا را خودِ اپ پخش می‌کند
  }
  function alerts(s) {
    var feed = s.feed || [], a = s.alarm, n = Date.now() + off, ringMs = ((s.cfg || {}).ring_sec || 45) * 1000, best = null, max = lastFeed || 0;
    feed.forEach(function (f) {
      if (f.crit && !f.done && !dismissed[f.id] && (f.gen != null ? (a && a.gen === f.gen) : n - f.t < ringMs)) best = f;
    });
    feed.forEach(function (f) {
      if (lastFeed !== null && f.id > lastFeed && !f.done && !(best && best.id === f.id) && n - f.t < 15 * 60000) toast(f);
      max = Math.max(max, f.id);
    });
    // اولین بار: قدیمی‌ها را نشان نده؛ بعد از آن آخرین id در حافظه می‌ماند تا هشدارِ از‌دست‌رفته بعد از بازشدن صفحه نشان داده شود
    if (lastFeed === null || max > lastFeed) { lastFeed = max; try { localStorage.setItem(LF, String(lastFeed)); } catch (e) {} }
    document.querySelectorAll("#toasts .toast").forEach(function (t) {
      var f = feed.filter(function (x) { return x.id === +t.dataset.i; })[0];
      if (f && f.done) t.remove();
    });
    if (best) ringShow(best.title, best.body, best, best.gen);
    else if (a && !dismissed["g" + a.gen] && !feed.some(function (f) { return f.gen === a.gen; })) ringShow(a.title, a.body, null, a.gen);
    else ringStop();
  }
  function dismissRing() {
    if (ringId !== null) dismissed[ringId] = 1;
    if (ringGen !== null) dismissed["g" + ringGen] = 1;
    var id = ringId; ringStop();
    if (id !== null) doAct(id, "dismiss");
    else api("/api/p/alarm/stop", {}).then(function (r) { if (r.code === 200) apply(r.j); });
  }
  $("ringStop").onclick = dismissRing;
  $("ringAct").addEventListener("click", function (e) {
    var b = e.target.closest("[data-a]");
    if (b) { dismissed[b.dataset.i] = 1; ringStop(); doAct(+b.dataset.i, b.dataset.a); }
  });

  /* ── کارتِ «این جلسه چی بود؟» ── */
  var skipName = {}, nameSig = "";
  function renderName() {
    var p = st && st.pending, c = $("nameCard");
    if (!p || skipName[p.id]) { c.hidden = true; nameSig = ""; return; }
    var sig = p.id + "|" + p.tags.join(",");
    c.hidden = false;
    if (sig === nameSig) return;
    nameSig = sig;
    $("nameQ").textContent = "این جلسه (" + R.fmt((p.b - p.a) / 1000) + (p.group ? " · " + p.group : "") + ") چی بود؟";
    $("nameTags").innerHTML = p.tags.map(function (t) { return '<button class="chip" type="button" data-t="' + esc(t) + '">' + esc(t) + "</button>"; }).join("");
    $("nameSub").value = p.sub || ""; $("nameNote").value = "";
  }
  $("nameTags").addEventListener("click", function (e) { var b = e.target.closest("[data-t]"); if (b) $("nameSub").value = b.dataset.t; });
  $("nameSave").onclick = function () {
    var p = st && st.pending; if (!p) return;
    send("/api/p/name", { id: p.id, sub: $("nameSub").value.trim(), note: $("nameNote").value.trim() });
  };
  $("nameSkip").onclick = function () { if (st && st.pending) { skipName[st.pending.id] = 1; renderName(); } };

  /* ── تنظیمات ── */
  function drawSet() {
    $("sVol").value = Math.round(S.vol * 100); $("sVolV").textContent = R.fa(Math.round(S.vol * 100)) + "٪";
    $("sPat").value = S.pat; $("sVib").checked = S.vib; $("sApp").hidden = !(APP && window.ZKApp && ZKApp.openSettings);
  }
  $("sVol").oninput = function () { S.vol = $("sVol").value / 100; $("sVolV").textContent = R.fa($("sVol").value) + "٪"; saveS(); };
  $("sPat").onchange = function () { S.pat = $("sPat").value; saveS(); };
  $("sVib").onchange = function () { S.vib = $("sVib").checked; saveS(); };
  $("sTest").onclick = function () { unlock(); beep(3); buzz([300, 150, 300]); };
  $("sAppBtn").onclick = function () { try { ZKApp.openSettings(); } catch (e) {} };

  /* ── جورنال: فعالیت‌های روز (چیپ ← یک خط «▪ بازه · گروه: » در متن) ── */
  var JA = { day: "", blocks: [], seq: 0 };
  function blocksOf(segs) {
    var out = [], last = null;
    segs.slice().sort(function (x, y) { return x.a - y.a; }).forEach(function (x) {
      if (x.t !== "w" || !x.g) return;
      if (last && last.g === x.g && last.sid === x.sid && x.a - last.b < 10 * 60000) { last.b = x.b; return; }
      last = { g: x.g, a: x.a, b: x.b, sid: x.sid }; out.push(last);
    });
    return out.filter(function (b) { return b.b - b.a >= 120000; });
  }
  function hmT(ms) { var d = new Date(ms); return R.fa(("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2)); }
  function actLine(b) { return "▪ " + hmT(b.a) + "–" + hmT(b.b) + " · " + b.g + ": "; }
  function drawActs() {
    var c = $("jActs");
    c.hidden = !JA.blocks.length;
    c.innerHTML = JA.blocks.length ? '<span class="sec">فعالیت‌های این روز (برای نوشتن لمس کن)</span>' + JA.blocks.map(function (b, i) {
      return '<button class="chip" type="button" data-b="' + i + '"><i style="background:' + esc(gcol(b.g)) + '"></i>' + hmT(b.a) + "–" + hmT(b.b) + " · " + esc(b.g) + "</button>";
    }).join("") : "";
  }
  function jActs() {
    if (!J.day || !st) return;
    var day = J.day, seq = ++JA.seq;
    api("/api/p/day?from=" + R.dayStart(day) + "&to=" + R.dayStart(R.addDays(day, 1))).then(function (r) {
      if (seq !== JA.seq || r.code !== 200) return;
      JA.day = day; JA.blocks = blocksOf(r.j.segs); drawActs();
    });
  }
  $("jActs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-b]"); if (!b) return;
    var blk = JA.blocks[+b.dataset.b], line = actLine(blk), ta = $("jText"), v = ta.value, i = v.indexOf(line.trim());
    if (i < 0) { v += (v && !/\n$/.test(v) ? "\n" : "") + line; ta.value = v; i = v.length - line.length; jChanged(); }
    var end = v.indexOf("\n", i); end = end < 0 ? v.length : end;
    ta.focus(); ta.setSelectionRange(end, end);
  });

  /* ── جورنال ── */
  var MOODS = ["😞", "😕", "😐", "🙂", "😄"];
  MOODS.forEach(function (m, i) { var b = document.createElement("button"); b.type = "button"; b.textContent = m; b.dataset.v = i + 1; $("jMood").appendChild(b); });
  function drawMood() { document.querySelectorAll("#jMood button").forEach(function (b) { b.setAttribute("aria-pressed", String(+b.dataset.v === J.mood)); }); }
  function jStatus(t) { $("jStatus").textContent = t; }
  function shift(d, n) { var x = new Date(d + "T12:00"); x.setDate(x.getDate() + n); return R.key(x.getTime()); }
  function jLoad(day) {
    var seq = ++J.seq;
    $("jText").disabled = true; jStatus("…"); $("jErr").textContent = "";
    api("/api/p/journal?day=" + encodeURIComponent(day || "")).then(function (r) {
      if (seq !== J.seq) return;
      if (r.code === 401) return unpair();
      var j = r.j; J.day = j.day; J.today = j.today; J.loaded = true; J.dirty = false;
      $("jText").value = j.text; J.mood = j.mood; drawMood();
      $("jText").disabled = false; $("jDate").textContent = R.dayTitle(j.day) + (j.day === j.today ? " (امروز)" : "");
      $("jNext").disabled = j.day >= j.today; jActs(); jStatus(j.streak ? "🔥 " + R.fa(j.streak) + " روز پیاپی" : "");
    }, function () { $("net").hidden = false; $("jText").disabled = false; jStatus("بارگذاری نشد"); });
  }
  function jSave(keep) {
    clearTimeout(J.saveT);
    if (!J.dirty || !J.loaded) return Promise.resolve();
    var day = J.day, text = $("jText").value, mood = J.mood;
    if (!text.trim() && mood === null) { J.dirty = false; return Promise.resolve(); }
    jStatus("در حال ذخیره…");
    return fetch("/api/p/journal", { method: "POST", keepalive: !!keep, headers: { "X-Phone": "1", "X-Phone-Token": tok }, body: JSON.stringify({ day: day, text: text, mood: mood }) })
      .then(function (r) { return r.json().then(function (j) { return { code: r.status, j: j }; }); })
      .then(function (r) {
        if (r.code === 401) return unpair();
        if (r.code !== 200) { $("jErr").textContent = r.j.error || "ذخیره نشد"; jStatus("⚠ ذخیره نشد"); return; }
        $("jErr").textContent = "";
        if (day === J.day && $("jText").value === text && J.mood === mood) J.dirty = false;
        jStatus("✓ ذخیره شد"); $("net").hidden = true;
      }, function () { jStatus("⚠ ذخیره نشد؛ ارتباط قطع است"); $("net").hidden = false; });
  }
  function jChanged() { J.dirty = true; jStatus("…"); clearTimeout(J.saveT); J.saveT = setTimeout(jSave, 1500); }
  $("jText").addEventListener("input", jChanged);
  $("jMood").addEventListener("click", function (e) { var b = e.target.closest("button"); if (!b) return; J.mood = J.mood === +b.dataset.v ? null : +b.dataset.v; drawMood(); jChanged(); });
  $("jSave").onclick = function () { jSave(); };
  $("jPrev").onclick = function () { jSave().then(function () { jLoad(shift(J.day, -1)); }); };
  $("jNext").onclick = function () { if (J.day < J.today) jSave().then(function () { jLoad(shift(J.day, 1)); }); };
  $("tabs").addEventListener("click", function (e) { var b = e.target.closest("[data-tab]"); if (b) { if (tab === "journal") jSave(); setTab(b.dataset.tab); } });
  document.addEventListener("visibilitychange", function () { if (document.hidden) jSave(true); });
  window.addEventListener("pagehide", function () { jSave(true); });

  setInterval(tick, 1000);
  setInterval(function () { if (st && !document.hidden && st.cur) renderDay(); }, 5000);   // بازه‌ی در حال اجرا روی ساعت رشد کند
  if (tok) start(); else show(false);
})();
