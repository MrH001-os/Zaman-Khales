/* ═══════ لایه‌ی آمار: مبنا «وقوع» است (یک بازه‌ی کاری، یک اجرای عادت، یک وقوع منعطف)، نه روز و تقویم.
   فقط حقیقت می‌سازه (مجموع، فاصله، انحراف، روند)؛ هیچ آستانه و قضاوتی نیست. XP بعداً از روی همین خروجی حساب می‌شه. ═══════ */
// ← لحظه‌ی شروعِ محاسبه (با ساعت). هر وقوعی قبل از این نادیده گرفته می‌شه. برای شروع دوباره عوضش کن.
var XP_START = "2026-10-21T00:00";

function XPStats(ZK, st, now, START) {
  var H = 36e5, D = 864e5, M = 6e4, t0 = new Date(START).getTime();
  if (!(t0 > 0)) return null;
  var out = { start: t0, now: now, groups: {}, habits: {}, flex: {}, goals: {} };
  if (now <= t0) return out;
  var ov = function (a, b, x, y) { return Math.max(0, Math.min(b, y) - Math.max(a, x)); };
  var avg = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : null; };
  var sd = function (a) { if (a.length < 2) return null; var m = avg(a); return Math.sqrt(a.reduce(function (s, x) { return s + (x - m) * (x - m); }, 0) / (a.length - 1)); };
  var tod = function (ms) { var d = new Date(ms); return d.getHours() * 60 + d.getMinutes(); };
  // میانگین و پراکندگیِ «دایره‌ای» ساعت شروع (دقیقه از نیمه‌شب): ۲۳:۳۰ و ۰۰:۱۰ نزدیک هم حساب می‌شن و مرز نیمه‌شب مشکل نمی‌سازه
  var circ = function (a) {
    if (!a.length) return null; var sx = 0, sy = 0;
    a.forEach(function (m) { var t = m / 1440 * 6.2832; sx += Math.cos(t); sy += Math.sin(t); });
    var R = Math.sqrt(sx * sx + sy * sy) / a.length;
    return { mean: (Math.atan2(sy, sx) / 6.2832 * 1440 + 1440) % 1440, spread: R > 1e-4 ? Math.sqrt(-2 * Math.log(Math.min(R, 0.9999999))) * 1440 / 6.2832 : 720 };
  };
  var cdiff = function (m, c) { return ((m - c + 720) % 1440 + 1440) % 1440 - 720; };
  var raw = (st.segs || []).filter(function (x) { return x.t === "w"; }).map(function (x) { return { g: x.g, a: x.a, b: x.b }; });
  if (st.cur && st.cur.t === "w") raw.push({ g: st.cur.g, a: st.cur.a, b: now, live: true });
  // پنجره‌ی ۲۴ساعته‌ی i-ام از «همین لحظه» به عقب (نه از نیمه‌شب)؛ قبل از شروع = null
  var roll = function (occ, i) {
    var y = now - i * D, x = Math.max(y - D, t0); if (y <= t0) return null;
    return occ.reduce(function (s, o) { return s + ov(o.a, o.b, x, y); }, 0) / M;
  };
  var names = (st.groups || []).map(function (g) { return g.n; });
  raw.forEach(function (x) { if (names.indexOf(x.g) < 0) names.push(x.g); });
  // خلوص: کارِ گروه داخل بازه‌های خودش ÷ طول بازه‌ها (استراحت و ثبت‌نشده کار حساب نمی‌شن؛ بازه‌ی آینده هنوز نه)
  var pw = {};
  (st.tasks || []).forEach(function (t) {
    if (!(ZK.isTask(t) || t.kind === "habit") || t.end <= t0 || t.start >= now) return;
    var g = ZK.tGroup(t), x = Math.max(t.start, t0), y = Math.min(t.end, now), got = 0;
    raw.forEach(function (s) { if (t.anyGroup || s.g === g) got += ov(s.a, s.b, x, y); });
    var w = pw[g] = pw[g] || { win: 0, got: 0 }; w.win += y - x; w.got += got;
  });
  names.forEach(function (g) {
    var gr = (st.groups || []).filter(function (z) { return z.n === g; })[0] || {};
    var occ = raw.filter(function (x) { return x.g === g && x.b > t0; }).map(function (x) { return { a: Math.max(x.a, t0), b: x.b, live: x.live }; })
      .filter(function (x) { return x.b > x.a; }).sort(function (p, q) { return p.a - q.a; });
    var n = occ.length, last = occ[n - 1], len = function (o) { return (o.b - o.a) / M; }, tot = occ.reduce(function (s, o) { return s + len(o); }, 0);
    var c = circ(occ.map(function (o) { return tod(o.a); })), curLen = Math.min(7 * D, now - t0), prevLen = Math.max(0, Math.min(7 * D, now - t0 - 7 * D));
    var sum = function (x, y) { return occ.reduce(function (s, o) { return s + ov(o.a, o.b, x, y); }, 0) / M; };
    var sk = 0; while (sk < 400 && roll(occ, sk) > 0) sk++;
    var P = pw[g], spark = []; for (var i = 13; i >= 0; i--) spark.push(roll(occ, i));
    out.groups[g] = { dir: ZK.gdir(st, g), cap: gr.cap > 0 ? gr.cap : null, color: gr.c || null, total: tot, count: n, avg: n ? tot / n : null,
      longest: n ? Math.max.apply(null, occ.map(len)) : null, live: !!(last && last.live), since: n ? (last.live ? 0 : (now - last.b) / M) : null,
      tod: c && n > 1 ? c : null, lastDev: c && n > 1 ? cdiff(tod(last.a), c.mean) : null,
      w: { cur: sum(Math.max(now - 7 * D, t0), now), curLen: curLen / M, prev: prevLen > 0 ? sum(Math.max(now - 14 * D, t0), now - 7 * D) : null, prevLen: prevLen / M },
      streak: sk, spark: spark, purity: P && P.win > 0 ? P.got / P.win : null, winMin: P ? P.win / M : 0 };
  });
  // عادت‌های ثابت: هر اجرا یک وقوع؛ انحراف واقعی شروع و پایان از برنامه (قضاوتِ تلورانس با توابع)
  (st.tasks || []).filter(function (t) { return t.kind === "habit" && !t.carriedFrom && t.end > t0 && t.start <= now; })
    .sort(function (p, q) { return p.start - q.start; }).forEach(function (t) {
      var g = ZK.tGroup(t), w0 = t.start - 3 * H, w1 = t.end + 6 * H, first = null, last = null, tot = 0;
      raw.forEach(function (x) {
        if (x.g !== g || x.b <= w0 || x.a >= w1) return;
        var a = Math.max(x.a, w0), b = Math.min(x.b, w1); tot += b - a;
        first = first === null ? a : Math.min(first, a); last = last === null ? b : Math.max(last, b);
      });
      (out.habits[t.label] = out.habits[t.label] || { runs: [] }).runs.push({ start: t.start, end: t.end, group: g, tolMin: t.tol == null ? 30 : t.tol,
        startDev: first === null ? null : (first - t.start) / M, endDev: last === null ? null : (last - t.end) / M, gotMin: tot / M, planMin: (t.end - t.start) / M,
        state: ZK.habit(st, t, now).state, moved: t.origStart != null, sleep: !!t.sleep });
    });
  Object.keys(out.habits).forEach(function (l) {
    var h = out.habits[l], R = h.runs, res = R.filter(function (r) { return r.state === "ok" || r.state === "fail"; }), j = res.length - 1, s = 0;
    while (j >= 0 && res[j].state === "ok") { s++; j--; }
    var dv = R.filter(function (r) { return r.startDev !== null; }).map(function (r) { return r.startDev; });
    h.ok = res.filter(function (r) { return r.state === "ok"; }).length; h.fail = res.length - h.ok; h.streak = s;
    h.meanDev = avg(dv); h.sdDev = sd(dv); h.avgGot = avg(res.map(function (r) { return r.gotMin; })); h.avgPlan = avg(res.map(function (r) { return r.planMin; }));
    h.last = R[R.length - 1]; h.dots = R.slice(-14).map(function (r) { return r.state === "ok" ? "ok" : r.state === "fail" ? "fail" : "open"; });
  });
  // بلوک و عادت منعطف: هسته این‌ها رو «روزانه» تعریف می‌کنه، پس وقوعشون ذاتاً روزیه (تنها بخش روزمحور)
  var k = ZK.key(new Date(t0)), kEnd = ZK.key(new Date(now)), guard = 0;
  while (k <= kEnd && guard++ < 800) {
    ZK.flexFor(st, k).forEach(function (f) {
      var o = out.flex[f.id] = out.flex[f.id] || { id: f.id, label: f.label, type: f.type, days: [] };
      o.label = f.label; o.days.push({ day: k, done: !!ZK.flexInfo(st, f, k, Math.min(now, new Date(k + "T00:00:00").getTime() + D)).done, open: k === kEnd });
    });
    k = ZK.key(ZK.add(new Date(k + "T12:00"), 1));
  }
  Object.keys(out.flex).forEach(function (id) {
    var f = out.flex[id], a = f.days, j = a.length - 1, s = 0;
    if (j >= 0 && a[j].open && !a[j].done) j--;
    while (j >= 0 && a[j].done) { s++; j--; }
    f.streak = s; f.done = a.filter(function (x) { return x.done; }).length; f.total = a.filter(function (x) { return x.done || !x.open; }).length;
    f.dots = a.slice(-14).map(function (x) { return x.done ? "ok" : x.open ? "open" : "fail"; });
  });
  (st.goals || []).filter(function (g) { return g.deadline; }).forEach(function (g) {
    try { var P = ZK.goalPlan(st, g, now); out.goals[g.id] = { id: g.id, name: g.name, color: g.color || null, deadline: g.deadline, done: P.done, target: P.target }; } catch (e) {}
  });
  return out;
}
if (typeof module !== "undefined") module.exports = XPStats;

(function () {
  var $ = function (i) { return document.getElementById(i); }, st = window.__ZK || {}, fa = ZK.fa, esc = ZK.esc;
  var S, edit = null, veil = $("veil");
  var DEF = function (x) { x = x && typeof x === "object" ? x : {}; x.v = 1; x.areas = x.areas || []; x.projects = x.projects || []; return x; };
  function say(t) { $("msg").textContent = t; clearTimeout(say.t); say.t = setTimeout(function () { $("msg").textContent = ""; }, 7000); }
  // ═══ توابعِ نمایش (موقت و قابل‌تغییر): از خروجی XPStats برای هر عضو یک عدد می‌سازن. بعداً با توابع XP جایگزین می‌شن. ═══
  // فعلاً عدد = استمرار (یا درصد پیشرفت برای هدف) و نوار تا سقف «max» پر می‌شه.
  var XPFN = {
    max: 30,
    group: function (G) { return G.streak; },
    habit: function (H) { return H.streak; },
    flex: function (F) { return F.streak; },
    goal: function (g) { return g.target ? Math.round(g.done / g.target * 100) : 0; }
  };
  var IC = {
    up: '<path d="M12 3l9 5-9 5-9-5 9-5z"/><path d="M3 12.5l9 5 9-5"/><path d="M3 17l9 5 9-5"/>', neutral: '<path d="M12 3l8 9-8 9-8-9 8-9z"/><path d="M12 8v8M8 12h8"/>', down: '<path d="M12 4v14M6 12l6 6 6-6"/>',
    heart: '<path d="M12 20s-7-4.4-7-10a4 4 0 017-2.4A4 4 0 0119 10c0 5.6-7 10-7 10z"/><path d="M8 11h2l1.5-2.5L13 13l1-2h2"/>', moon: '<path d="M20 14.5A8.5 8.5 0 119.5 4a7 7 0 0010.5 10.5z"/>',
    block: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12h8M12 8v8"/>', bolt: '<path d="M13 2L5 14h6l-1 8 8-12h-6l1-8z"/>',
    goal: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="0.8"/>', miss: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 114 2c-1 .8-1.5 1.2-1.5 2.5M12 17v.5"/>',
    ring: '<circle cx="12" cy="12" r="9" stroke-dasharray="3 2.2"/><circle cx="12" cy="12" r="4"/>'
  };
  var icon = function (k) { return '<svg class="ic" viewBox="0 0 24 24">' + IC[k] + "</svg>"; };
  function member(m) {
    if (m.type === "group") { var G = S.groups[m.name]; return G ? { n: m.name, ic: G.dir === "down" ? "down" : G.dir === "neutral" ? "neutral" : "up", v: XPFN.group(G), max: XPFN.max, off: !G.count } : { n: m.name, ic: "miss", v: 0, max: 1, off: 1 }; }
    if (m.type === "habit") { var H = S.habits[m.label]; return H ? { n: m.label, ic: H.last.sleep ? "moon" : "heart", v: XPFN.habit(H), max: XPFN.max } : { n: m.label, ic: "miss", v: 0, max: 1, off: 1 }; }
    if (m.type === "flex") { var F = S.flex[m.id]; return F ? { n: F.label, ic: F.type === "habit" ? "bolt" : "block", v: XPFN.flex(F), max: XPFN.max } : { n: "؟", ic: "miss", v: 0, max: 1, off: 1 }; }
    var g = S.goals[m.id]; return g ? { n: g.name, ic: "goal", v: XPFN.goal(g), max: 100 } : { n: "؟", ic: "miss", v: 0, max: 1, off: 1 };
  }
  var fill = function (m) { return Math.max(0, Math.min(1, m.max ? m.v / m.max : 0)); };
  function radar(ms) {
    var n = ms.length, cx = 170, cy = 140, R = 82, pt = function (i, f) { var a = -1.5708 + i * 6.2832 / n; return [cx + Math.cos(a) * R * f, cy + Math.sin(a) * R * f]; };
    var P = function (f) { return ms.map(function (_, i) { return pt(i, f).map(function (x) { return x.toFixed(1); }).join(","); }).join(" "); };
    var s = [0.25, 0.5, 0.75, 1].map(function (f) { return '<polygon class="rg" points="' + P(f) + '"/>'; }).join("");
    ms.forEach(function (_, i) { var p = pt(i, 1); s += '<line class="rg" x1="' + cx + '" y1="' + cy + '" x2="' + p[0].toFixed(1) + '" y2="' + p[1].toFixed(1) + '"/>'; });
    s += '<polygon class="rv" points="' + ms.map(function (m, i) { return pt(i, Math.max(0.03, fill(m))).map(function (x) { return x.toFixed(1); }).join(","); }).join(" ") + '"/>';
    ms.forEach(function (m, i) {
      var p = pt(i, Math.max(0.03, fill(m))), q = pt(i, 1.24), an = q[0] < cx - 12 ? "end" : q[0] > cx + 12 ? "start" : "middle";
      s += '<circle class="rp" cx="' + p[0].toFixed(1) + '" cy="' + p[1].toFixed(1) + '" r="2.6"/><text class="rl" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '" text-anchor="' + an + '">' + esc(m.n.length > 11 ? m.n.slice(0, 10) + "…" : m.n) + "</text>";
    });
    return '<svg class="rd" viewBox="0 0 340 280">' + s + "</svg>";
  }
  function render() {
    S = XPStats(ZK, st, Date.now(), XP_START);
    if (!S) { $("body").innerHTML = '<div class="empty">XP_START معتبر نیست (مثل 2026-10-21T00:00)</div>'; return; }
    var A = DEF(st.xp).areas, days = Math.max(0, Math.floor((S.now - S.start) / 864e5));
    if (!A.length) { $("body").innerHTML = '<div class="hud"><div class="empty">هنوز محوری نساخته‌ای.<br>«⚙ محورها» رو بزن و مثلاً «زیرساخت» رو با گروه‌های خواب و غذا و ورزش بساز.</div></div>'; return; }
    var rows = A.map(function (a) { var ms = (a.items || []).map(member), f = ms.length ? ms.reduce(function (s, m) { return s + fill(m); }, 0) / ms.length : 0; return { a: a, ms: ms, f: f }; });
    var top = '<div class="hud"><span class="tt">SYSTEM</span><div class="ov">' + rows.map(function (r) {
      var p = Math.round(r.f * 100);
      return '<div class="bi"><div class="bl">' + icon("ring") + "<b>" + esc(r.a.name) + '</b></div><div class="bw"><div class="pb"><i class="' + (p ? "" : "z") + '" style="width:' + p + '%"></i></div><div class="bv">' + p + "<small>/100</small></div></div></div>";
    }).join("") + '<div class="bi"><div class="day"><b>' + days + "</b><span>DAY</span></div></div></div></div>";
    $("body").innerHTML = top + rows.map(function (r) {
      var st2 = r.ms.map(function (m) { return '<div class="s' + (m.off ? " off" : "") + '">' + icon(m.ic) + "<span>" + esc(m.n) + ":</span><em>" + String(m.v) + "</em></div>"; }).join("");
      return '<div class="hud"><span class="tt">' + esc(r.a.name) + '</span><div class="row2"><div class="stats">' + (st2 || '<div class="empty">این محور عضوی ندارد.</div>') + "</div>" + (r.ms.length > 2 ? '<div class="rdw">' + radar(r.ms) + "</div>" : "") + "</div></div>";
    }).join("");
  }
  // ذخیره: تازه‌ترین state رو می‌خونه، فقط کلید xp رو عوض می‌کنه و با PUT /api/tasks می‌نویسه (بقیه‌ی کلیدها دست نمی‌خورن)
  function save(mut) {
    return fetch("/api/state", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
      var x = DEF(s.xp); mut(x); s.xp = x; st = s; return ZK.put("/api/tasks", { xp: x });
    }).then(render).catch(function () { say("ذخیره نشد؛ server.py باید با کلید xp (نسخه‌ی پچ‌شده) بالا اومده باشه."); });
  }
  var same = function (a, b) { return JSON.stringify(a) === JSON.stringify(b); };
  function catalog() {
    var hab = {}, fx = {};
    (st.tasks || []).forEach(function (t) { if (t.kind === "habit") hab[t.label] = 1; });
    (st.flex || []).forEach(function (f) { fx[f.id] = f; });
    return { groups: (st.groups || []).map(function (g) { return g.n; }), habits: Object.keys(hab),
      flex: Object.keys(fx).map(function (k) { return { id: fx[k].id, name: fx[k].label, type: fx[k].type }; }),
      goals: (st.goals || []).filter(function (g) { return g.deadline; }).map(function (g) { return { id: g.id, name: g.name }; }) };
  }
  function opts(title, list) {
    return "<div><h4>" + title + '</h4><div class="src">' + (list.length ? list.map(function (x) {
      return '<label><input type="checkbox" data-s=\'' + esc(JSON.stringify(x.s)) + "'" + (edit.items.some(function (s) { return same(s, x.s); }) ? " checked" : "") + ">" + esc(x.n) + "</label>";
    }).join("") : '<span class="note">موردی نیست</span>') + "</div></div>";
  }
  function box() {
    var C = catalog(), A = DEF(st.xp).areas;
    if (!edit) {
      $("mb").innerHTML = "<h2>محورهای XP</h2><p class=\"note\">هر محور مجموعه‌ای از گروه‌ها، عادت‌ها و اهدافه (مثلاً «زیرساخت»). فقط اعضای محورها توی صفحه دیده می‌شن.</p><div class=\"src\">" +
        A.map(function (a) { return '<button data-e="' + esc(a.id) + '" style="border-color:' + esc(a.color) + '">' + esc(a.name) + "</button>"; }).join("") +
        '</div><div><button class="primary" data-new="1">+ محور جدید</button> <button data-x="1">بستن</button></div>';
      return;
    }
    $("mb").innerHTML = '<input type="text" id="en" placeholder="اسم محور، مثلاً زیرساخت" value="' + esc(edit.name) + '"><input type="color" id="ec" value="' + esc(edit.color) + '">' +
      opts("گروه‌ها", C.groups.map(function (n) { return { n: n, s: { type: "group", name: n } }; })) +
      opts("عادت‌های ثابت", C.habits.map(function (n) { return { n: n, s: { type: "habit", label: n } }; })) +
      opts("بلوک و عادت منعطف", C.flex.map(function (f) { return { n: (f.type === "habit" ? "◇ " : "▮ ") + f.name, s: { type: "flex", id: f.id } }; })) +
      opts("اهداف (صفحه‌ی اهداف)", C.goals.map(function (g) { return { n: g.name, s: { type: "goal", id: g.id } }; })) +
      '<div><button class="primary" data-save="1">ذخیره</button> <button data-del="1">حذف</button> <button data-back="1">بازگشت</button></div>';
  }
  $("areas").onclick = function () { edit = null; box(); veil.hidden = false; };
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") veil.hidden = true; });
  veil.addEventListener("click", function (e) {
    var t = e.target;
    if (t === veil || t.hasAttribute("data-x")) return (veil.hidden = true);
    if (t.hasAttribute("data-new")) { edit = { id: "a" + Date.now(), name: "", color: "#ffc15a", items: [] }; return box(); }
    if (t.hasAttribute("data-e")) { edit = JSON.parse(JSON.stringify(DEF(st.xp).areas.filter(function (a) { return a.id === t.getAttribute("data-e"); })[0])); return box(); }
    if (t.hasAttribute("data-back")) { edit = null; return box(); }
    if (t.hasAttribute("data-del")) { var id = edit.id; edit = null; return save(function (x) { x.areas = x.areas.filter(function (a) { return a.id !== id; }); }).then(box); }
    if (t.hasAttribute("data-save")) {
      var a = { id: edit.id, name: $("en").value.trim() || "محور", color: $("ec").value, items: [].map.call(document.querySelectorAll("#mb input[data-s]:checked"), function (i) { return JSON.parse(i.getAttribute("data-s")); }) };
      edit = null; save(function (x) { var i = x.areas.findIndex(function (z) { return z.id === a.id; }); if (i >= 0) x.areas[i] = a; else x.areas.push(a); }).then(box);
    }
  });
  function start(s) { st = s || {}; render(); }
  if (window.__ZK) start(window.__ZK); else fetch("/api/state").then(function (r) { return r.json(); }).then(start).catch(function () { start({}); });
  if (ZK.live) ZK.live(function (s) { st = s; render(); });
  setInterval(render, 30000);
})();
