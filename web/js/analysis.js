(function () {
  // صفحه‌ی تحلیل (فقط‌خواندنی): همه‌ی عددها از داده‌ی خام (بازه‌ها، جلسه‌ها، تسک‌ها، قاعده‌ها، هدف‌ها) هر بار از نو حساب می‌شن
  var H = 36e5, D = 864e5, st = window.__ZK || {}, now = Date.now();
  var WD = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  function $(i) { return document.getElementById(i); }
  function ds(k) { return new Date(k + "T00:00:00").getTime(); }
  function kAgo(n) { return ZK.key(ZK.add(new Date(now), -n)); }
  function up(a, b) { return ZK.workIn(st, a, b, now); }                // فقط کارِ مثبت (گروه‌های up)، با بازه‌ی در حال اجرا
  function hm(ms) { return ZK.hm(ms); }
  function pct(a, b) { return b ? ZK.fa(Math.round(a / b * 100)) + "٪" : "—"; }
  function med(a) { if (!a.length) return null; a = a.slice().sort(function (x, y) { return x - y; }); var m = a.length >> 1; return a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2; }
  function card(t, sub, body) { return '<section class="c"><h2>' + t + "</h2>" + (sub ? '<div class="sub">' + sub + "</div>" : "") + body + "</section>"; }
  var segs = (st.segs || []).filter(function (x) { return x.t === "w"; }), first = segs.length ? Math.min.apply(null, segs.map(function (x) { return x.a; })) : now;
  var span = Math.max(1, Math.round((ds(ZK.key(new Date(now))) - ds(ZK.key(new Date(first)))) / D) + 1);

  // ۱) مسیر هدف: انباشتِ واقعی در برابر خطِ لازم برای رسیدن به ددلاین، به‌علاوه‌ی پیش‌بینی
  function pGoals() {
    var out = "";
    (st.goals || []).filter(function (g) { return g.deadline && g.show !== false; }).forEach(function (g) {
      var s0 = ds(g.start), e0 = ds(g.deadline) + D, t0 = ds(ZK.key(new Date(now))), nd = Math.max(1, Math.round((t0 - s0) / D) + 1), P = ZK.goalPlan(st, g, now), tg = P.target, pts = [], i;
      for (i = 0; i < nd; i++) pts.push(ZK.goalPlan(st, g, Math.min(now, s0 + (i + 1) * D)).done);
      var done = pts[nd - 1], win = Math.min(7, nd - 1), pace = win >= 3 ? (done - pts[nd - 1 - win]) / win : done / nd, left = Math.max(1, Math.ceil((e0 - now) / D)), need = Math.max(0, tg - done) / left;
      var W = 560, Hh = 150, pd = 26, X = function (t) { return pd + (t - s0) / (e0 - s0) * (W - 2 * pd); }, Y = function (v) { return Hh - pd - Math.min(v, tg * 1.05) / (tg * 1.05) * (Hh - 2 * pd); };
      var act = pts.map(function (v, j) { return X(Math.min(now, s0 + (j + 1) * D)).toFixed(1) + "," + Y(v).toFixed(1); }).join(" ");
      var fv = Math.min(tg, done + pace * Math.max(0, (e0 - now) / D));
      var svg = '<svg viewBox="0 0 ' + W + " " + Hh + '"><line x1="' + pd + '" y1="' + Y(0) + '" x2="' + (W - pd) + '" y2="' + Y(0) + '" stroke="var(--border)"/>' +
        '<line x1="' + X(s0) + '" y1="' + Y(0) + '" x2="' + X(e0) + '" y2="' + Y(tg) + '" stroke="var(--muted)" stroke-dasharray="5 4"/>' +
        '<polyline points="' + act + '" fill="none" stroke="' + ZK.esc(g.color) + '" stroke-width="2.5"/>' +
        (pace > 0 && done < tg ? '<line x1="' + X(now) + '" y1="' + Y(done) + '" x2="' + X(e0) + '" y2="' + Y(fv) + '" stroke="' + ZK.esc(g.color) + '" stroke-dasharray="2 4" stroke-width="2"/>' : "") +
        '<line x1="' + X(now) + '" y1="' + pd / 2 + '" x2="' + X(now) + '" y2="' + Y(0) + '" stroke="var(--bad)" stroke-opacity=".5"/>' +
        '<text x="' + (W - pd) + '" y="' + (Y(tg) - 5) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + ZK.fa(Math.round(tg / H)) + ' ساعت</text></svg>';
      var verdict = done >= tg ? '<span class="ok">✓ تموم شد</span>' : pace * left >= tg - done ? '<span class="ok">طبق برنامه: با این سرعت می‌رسی</span>' : '<span class="bad">عقب‌تری: به روزی ' + hm(need) + " نیاز داری (الان روزی " + hm(pace) + ")</span>";
      var subs = P.subjects.map(function (s) { return '<div class="sb"><span>' + ZK.esc(s.name || "کل") + '</span><div class="tr"><i style="width:' + Math.round(s.done / s.target * 100) + "%;background:" + ZK.esc(g.color) + '"></i></div><span>' + hm(s.done) + " از " + hm(s.target) + "</span></div>"; }).join("");
      out += card("🎯 " + ZK.esc(g.name), "تا " + (function (p) { return ZK.fa(p.year + "/" + p.month + "/" + p.day); })(ZK.jp(new Date(g.deadline + "T12:00"))) + " · " + ZK.fa(left) + " روز مانده · " + verdict + (nd < 7 ? ' <span class="pill warn">فقط ' + ZK.fa(nd) + " روز داده: نشونه، نه نتیجه</span>" : ""), svg + subs);
    });
    $("goals").innerHTML = out || card("🎯 مسیر هدف", "", '<div class="sub">هدف ددلاین‌داری نساختی.</div>');
  }

  // ۲) امروز در برابر عادی خودت: کارِ مثبتِ تا همین ساعت، در برابر میانه‌ی همین روز هفته در ۴ هفته‌ی اخیر (تا همین ساعت)
  function pBase() {
    var t0 = ds(ZK.key(new Date(now))), el = now - t0, today = up(t0, now), ref = [], i, bars = "";
    for (i = 7; i <= 28; i += 7) if (ds(kAgo(i)) >= first - D) ref.push(up(ds(kAgo(i)), ds(kAgo(i)) + el));
    var m = med(ref), mx = 1;
    for (i = 13; i >= 0; i--) mx = Math.max(mx, up(ds(kAgo(i)), ds(kAgo(i)) + D));
    for (i = 13; i >= 0; i--) { var v = up(ds(kAgo(i)), ds(kAgo(i)) + D); bars += '<div class="' + (i ? "" : "t") + '" style="height:' + Math.max(2, Math.round(v / mx * 100)) + '%" title="' + kAgo(i) + " · " + hm(v) + '"><small>' + WD[ZK.wd(new Date(ds(kAgo(i)) + 12 * H))].slice(0, 1) + "</small></div>"; }
    var cmp = m === null || ref.length < 2 ? '<div class="sub">برای مقایسه حداقل ۲ هفته داده‌ی همین روز هفته لازمه.</div>' : '<div class="' + (today >= m ? "ok" : "warn") + '">' + (today >= m ? hm(today - m) + " جلوتر" : hm(m - today) + " عقب‌تر") + " از میانه‌ی " + WD[ZK.wd(new Date(now))] + "های اخیر در همین ساعت (" + hm(m) + "، از " + ZK.fa(ref.length) + " هفته)</div>";
    $("base").innerHTML = "<h2>امروز در برابر عادی خودت</h2><div class=\"sub\">فقط کارِ مثبت (گروه‌های خنثی و منفی نیستن)</div><div class=\"big\">" + hm(today) + '</div>' + cmp + '<div class="sub" style="margin-top:8px">۱۴ روز اخیر (سبز = امروز)</div><div class="hb" style="margin-bottom:20px">' + bars + "</div>";
  }

  // ۳) ساعت‌های طلایی: میانگین دقیقه‌ی کارِ مثبت به‌ازای ساعت و روز هفته در ۶۰ روز اخیر
  function pHeat() {
    var a0 = Math.max(ds(kAgo(59)), ds(ZK.key(new Date(first)))), cnt = [0, 0, 0, 0, 0, 0, 0], cell = [], i, h, d;
    for (d = 0; d < 7; d++) { cell.push([]); for (h = 0; h < 24; h++) cell[d].push(0); }
    for (d = a0; d < now; d += D) cnt[ZK.wd(new Date(d + 12 * H))]++;
    segs.forEach(function (x) {
      if (ZK.gdir(st, x.g) !== "up") return;
      var s = Math.max(x.a, a0), e = Math.min(x.b, now);
      for (var t = s; t < e;) { var nx = Math.min(e, (Math.floor(t / H) + 1) * H), dt = new Date(t); cell[ZK.wd(dt)][dt.getHours()] += (nx - t) / 6e4; t = nx; }
    });
    var best = [0, 0, 0], g = '<div class="hm"><b></b>' + Array.apply(null, Array(24)).map(function (_, k) { return "<span>" + (k % 3 ? "" : k) + "</span>"; }).join("");
    for (d = 0; d < 7; d++) {
      g += "<b>" + WD[d] + "</b>";
      for (h = 0; h < 24; h++) { var v = cnt[d] ? cell[d][h] / cnt[d] : 0; if (v > best[0]) best = [v, d, h]; g += '<i title="' + WD[d] + " " + h + ":۰۰ · میانگین " + ZK.fa(Math.round(v)) + ' دقیقه" style="background:' + (v > 0.5 ? "var(--gold)" : "var(--track)") + ";opacity:" + (v > 0.5 ? (0.2 + 0.8 * Math.min(1, v / 60)).toFixed(2) : 1) + '"></i>'; }
    }
    $("heat").innerHTML = "<h2>ساعت‌های طلایی</h2><div class=\"sub\">میانگین دقیقه‌ی کارِ مثبت در هر ساعت (۶۰ روز اخیر)</div>" + g + "</div>" + (best[0] > 0 ? '<div class="sub" style="margin-top:6px">پرکارترین خانه: ' + WD[best[1]] + " ساعت " + ZK.fa(best[2]) + ":۰۰ (میانگین " + ZK.fa(Math.round(best[0])) + " دقیقه)</div>" : "");
  }

  // ۴) قابل‌اعتمادی عادت‌ها: نرخ موفقیت، وضعیت هر روز و اثرِ «شبِ بد» بر عادت‌های روز بعد
  function pHabits() {
    var tasks = st.tasks || [], sleeps = {}, by = {}, rows = "", aft = { bad: [0, 0], good: [0, 0] };
    tasks.forEach(function (t) { if (t.kind === "habit" && t.sleep) sleeps[t.day] = t; });
    tasks.filter(function (t) { return t.kind === "habit" && !t.carriedFrom && t.start <= now && t.start > now - 30 * D; }).forEach(function (t) { (by[t.label] = by[t.label] || []).push(t); });
    function line(label, items) {
      var ok14 = 0, n14 = 0, ok30 = 0, n30 = 0, strict = 0, rec = 0, cells = "";
      items.forEach(function (x) {
        if (x.pend) { cells += '<i class="q"></i>'; return; }
        n30++; if (x.ok) ok30++; if (x.ago < 14) { n14++; if (x.ok) ok14++; }
        if (x.strictOk) strict++; if (!x.strictOk && x.ok) rec++;
        cells += '<i class="' + (x.ok ? (x.strictOk ? "ok" : "rc") : "bad") + '" title="' + x.k + '"></i>';
      });
      rows += '<div class="hr2"><b>' + ZK.esc(label) + "</b><span>۱۴ روز " + pct(ok14, n14) + " · ۳۰ روز " + pct(ok30, n30) + (rec ? ' <span class="warn" title="جبران‌شده: سر ساعت اصلی نشد ولی بعداً انجام شد">(' + ZK.fa(rec) + " جبرانی)</span>" : "") + '</span><div class="sq">' + cells + "</div></div>";
    }
    Object.keys(by).forEach(function (label) {
      var items = by[label].sort(function (a, b) { return a.start - b.start; }).map(function (t) {
        var cur = ZK.habit(st, t, Math.min(now, t.end + 2 * H)), o = t.origStart != null ? Object.assign({}, t, { start: t.origStart, end: t.origEnd }) : t, sr = ZK.habit(st, o, Math.min(now, o.end + 2 * H));
        var r = { k: t.day, ago: Math.round((now - t.start) / D), pend: cur.state === "pending" || cur.state === "ongoing", ok: cur.state === "ok", strictOk: sr.state === "ok" };
        if (!r.pend && !t.sleep) { var pr = sleeps[ZK.key(ZK.add(new Date(t.start), -1))]; if (pr) { var ps = ZK.habit(st, pr, Math.min(now, pr.end + 2 * H)).state; if (ps === "ok" || ps === "fail") { var a = aft[ps === "fail" ? "bad" : "good"]; a[1]++; if (r.strictOk) a[0]++; } } }
        return r;
      });
      line(label, items);
    });
    var fl = {};
    (st.flex || []).forEach(function (f) { fl[f.id] = f; });
    Object.keys(fl).forEach(function (id) {
      var items = [], f0 = fl[id];
      for (var i = 29; i >= 0; i--) {
        var k = kAgo(i), f = ZK.flexFor(st, k).filter(function (x) { return String(x.id) === id; })[0]; if (!f) continue;
        var inf = ZK.flexInfo(st, f, k, i ? ds(k) + D : now);
        items.push({ k: k, ago: i, pend: !i && !inf.done, ok: !!inf.done, strictOk: !!inf.done });
      }
      if (items.length) line((f0.type === "habit" ? "عادت منعطف: " : "بلوک: ") + f0.label, items);
    });
    var eff = aft.bad[1] >= 3 && aft.good[1] >= 3 ? "بعد از شبِ بد (خواب ناموفق)، عادت‌های روز بعد " + pct(aft.bad[0], aft.bad[1]) + " موفق بودن، بعد از شبِ خوب " + pct(aft.good[0], aft.good[1]) + " (" + ZK.fa(aft.bad[1]) + " و " + ZK.fa(aft.good[1]) + " نمونه)." : "اثر شبِ بد بر عادت‌های بعدی: هنوز نمونه‌ی کافی نیست (حداقل ۳ شبِ بد و ۳ شبِ خوب لازمه).";
    $("habits").innerHTML = "<h2>قابل‌اعتمادی عادت‌ها</h2><div class=\"sub\">۳۰ روز اخیر · سبز: سر ساعت · کهربایی: بعد از جابه‌جایی انجام شد · قرمز: نشد · خط‌چین: هنوز تموم نشده</div>" + (rows || '<div class="sub">عادتی ثبت نشده.</div>') + '<div class="sub" style="margin-top:8px">' + eff + "</div>";
  }

  // ۵) سلامت داده: اگه این‌جا قرمز بود، بقیه‌ی تحلیل‌ها مشکوک‌ان
  // ۴) زیرمتریکِ عادت‌ها: مقدارهایی که بعد از هر ✓ وارد شده (مثلاً دقیقه‌ی پلانکِ عادتِ ورزش)، با نمودار و آمار
  var hsRange = 30; /* روزِ اخیر؛ 0 = همه */
  function jd(k) { var p = ZK.jp(new Date(k + "T12:00")); return ZK.fa(p.month + "/" + p.day); }
  function subChart(ser, a, b, col, unit) {
    var W = 560, Hh = 150, pd = 28, d0 = ds(a), span = Math.max(1, (ds(b) - d0) / D),
      vs = ser.map(function (x) { return x.v; }), hi = Math.max.apply(null, vs), lo = Math.min.apply(null, vs),
      avg = vs.reduce(function (n, v) { return n + v; }, 0) / vs.length;
    if (lo > 0 && lo / (hi || 1) > 0.6) lo = Math.max(0, lo - (hi - lo || hi * 0.1) * 0.6); else lo = Math.min(0, lo); /* مقدارهای نزدیکِ هم: بازه‌ی کوتاه‌تر تا تغییر دیده شود */
    if (hi === lo) hi = lo + 1;
    var X = function (day) { return pd + (ds(day) - d0) / D / span * (W - 2 * pd); },
      Y = function (v) { return Hh - pd - (v - lo) / (hi - lo) * (Hh - 2 * pd); },
      pts = ser.map(function (x) { return X(x.day).toFixed(1) + "," + Y(x.v).toFixed(1); }).join(" "),
      dots = ser.map(function (x) { return '<circle cx="' + X(x.day).toFixed(1) + '" cy="' + Y(x.v).toFixed(1) + '" r="3.5" fill="' + col + '"><title>' + jd(x.day) + " · " + ZK.num(x.v) + (unit ? " " + ZK.esc(unit) : "") + "</title></circle>"; }).join("");
    return '<svg viewBox="0 0 ' + W + " " + Hh + '" role="img">' +
      '<line x1="' + pd + '" y1="' + Y(lo) + '" x2="' + (W - pd) + '" y2="' + Y(lo) + '" stroke="var(--border)"/>' +
      '<line x1="' + pd + '" y1="' + Y(avg).toFixed(1) + '" x2="' + (W - pd) + '" y2="' + Y(avg).toFixed(1) + '" stroke="var(--muted)" stroke-dasharray="5 4"/>' +
      (ser.length > 1 ? '<polyline points="' + pts + '" fill="none" stroke="' + col + '" stroke-width="2.5"/>' : "") + dots +
      '<text x="' + (W - pd) + '" y="' + (Y(hi) - 5) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + ZK.num(hi) + "</text>" +
      '<text x="' + (W - pd) + '" y="' + (Y(lo) + 14) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + ZK.num(lo) + "</text>" +
      '<text x="' + pd + '" y="' + (Hh - 4) + '" font-size="11" fill="var(--muted)">' + jd(a) + "</text>" +
      '<text x="' + (W - pd - 40) + '" y="' + (Hh - 4) + '" text-anchor="end" font-size="11" fill="var(--muted)">' + jd(b) + "</text></svg>";
  }
  function pHabitSubs() {
    var ids = [], t0 = ZK.key(new Date(now)), a0 = hsRange ? kAgo(hsRange - 1) : null, body = "";
    (st.flex || []).forEach(function (f) { if (f.type === "habit" && ZK.habitSubs(f).length && ids.indexOf(f.id) < 0) ids.push(f.id); });
    ids.forEach(function (id) {
      var vers = (st.flex || []).filter(function (x) { return x.id === id; }).sort(function (x, y) { return (x.from || "") < (y.from || "") ? -1 : 1; }),
        lastV = vers[vers.length - 1], col = ZK.esc(lastV.color || "var(--gold)");
      body += '<h3 class="hsh" style="border-color:' + col + '">◇ ' + ZK.esc(lastV.label || "عادت") + "</h3>";
      ZK.habitSubAll(st, id).forEach(function (m) {
        var ser = ZK.habitSeries(st, id, m.id, a0, t0), title = ZK.esc(m.name) + (m.unit ? " <small>(" + ZK.esc(m.unit) + ")</small>" : "");
        if (!ser.length) { body += '<div class="hsm"><b>' + title + '</b><div class="sub">در این بازه مقداری ثبت نشده.</div></div>'; return; }
        var vs = ser.map(function (x) { return x.v; }), sum = vs.reduce(function (n, v) { return n + v; }, 0), n = vs.length, h = n >> 1, trend = "";
        if (n >= 4) {
          var f1 = vs.slice(0, h), f2 = vs.slice(n - h), m1 = f1.reduce(function (x, y) { return x + y; }, 0) / h, m2 = f2.reduce(function (x, y) { return x + y; }, 0) / h;
          trend = m2 > m1 ? '<span class="ok">▲ نیمه‌ی اخیر بیشتر از نیمه‌ی اول (' + ZK.num(m2) + " در برابر " + ZK.num(m1) + ")</span>" : m2 < m1 ? '<span class="warn">▼ نیمه‌ی اخیر کمتر از نیمه‌ی اول (' + ZK.num(m2) + " در برابر " + ZK.num(m1) + ")</span>" : "<span>بدون تغییر</span>";
        }
        var st2 = [["ثبت", ZK.fa(n) + " بار"], ["میانگین", ZK.num(sum / n)], ["بیشترین", ZK.num(Math.max.apply(null, vs))], ["کمترین", ZK.num(Math.min.apply(null, vs))], ["مجموع", ZK.num(sum)], ["آخرین", ZK.num(vs[n - 1]) + " (" + jd(ser[n - 1].day) + ")"]];
        body += '<div class="hsm"><b>' + title + "</b>" + subChart(ser, a0 || ser[0].day, t0, col, m.unit) +
          '<div class="hl">' + st2.map(function (x) { return "<div>" + x[0] + ": <b>" + x[1] + (m.unit && x[0] !== "ثبت" ? " " + ZK.esc(m.unit) : "") + "</b></div>"; }).join("") + "</div>" +
          (trend ? '<div class="sub">' + trend + (n < 6 ? " · داده کم است: نشونه، نه نتیجه" : "") + "</div>" : "") + "</div>";
      });
    });
    var seg = [[30, "۳۰ روز"], [90, "۹۰ روز"], [0, "همه"]].map(function (r) { return '<button type="button" data-hr="' + r[0] + '"' + (r[0] === hsRange ? ' class="on"' : "") + ">" + r[1] + "</button>"; }).join("");
    $("hsubs").innerHTML = "<h2>زیرمتریکِ عادت‌ها</h2>" +
      (ids.length
        ? '<div class="sub">مقدارهایی که بعد از ✓ عادت وارد کرده‌ای · خط‌چین: میانگین</div><div class="seg">' + seg + "</div>" + body
        : '<div class="sub">هنوز عادتی زیرمتریک ندارد. در تقویم، برای یک «عادت منعطف» زیرمتریک (مثلاً «پلانک» با واحد «دقیقه») تعریف کن؛ بعد از هر ✓ مقدارش را وارد می‌کنی و نمودارش اینجا می‌آید.</div>');
  }
  $("hsubs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-hr]");
    if (b) { hsRange = +b.getAttribute("data-hr"); pHabitSubs(); }
  });

  function pHealth() {
    var ses = st.sessions || [], un = ses.filter(function (s) { return !s.sub; }).length, long = [], d, empty = 0, tot = 0;
    segs.forEach(function (x) { if (x.b - x.a > 3 * H && ZK.gdir(st, x.g) !== "neutral") long.push(x); });
    for (d = 0; d < Math.min(30, span); d++) { tot++; if (!segs.some(function (x) { return x.a < ds(kAgo(d)) + D && x.b > ds(kAgo(d)); })) empty++; }
    var moved = (st.tasks || []).filter(function (t) { return t.moved; }).length, cls = function (bad, warn) { return bad ? "bad" : warn ? "warn" : "ok"; };
    var items = [
      ["جلسه‌های بدون زیرگروه", ZK.fa(un) + " از " + ZK.fa(ses.length) + " (" + pct(un, ses.length) + ")", cls(ses.length && un / ses.length > 0.3, ses.length && un / ses.length > 0.1)],
      ["بازه‌های بیش از ۳ ساعت", ZK.fa(long.length) + " مورد", cls(long.length > 3, long.length > 0)],
      ["روزهای بدون ثبت (۳۰ روز اخیر)", ZK.fa(empty) + " از " + ZK.fa(tot), cls(tot && empty / tot > 0.3, empty > 0)],
      ["تسک‌های جابه‌جاشده", ZK.fa(moved) + " (ساعت اصلی نگه داشته شده)", "ok"],
      ["دامنه‌ی داده", ZK.fa(span) + " روز از " + (function (p) { return ZK.fa(p.year + "/" + p.month + "/" + p.day); })(ZK.jp(new Date(first))), span < 14 ? "warn" : "ok"]];
    $("health").innerHTML = "<h2>سلامت داده</h2><div class=\"sub\">قبل از اعتماد به عددها نگاه کن</div><div class=\"hl\">" + items.map(function (x) { return '<div class="' + x[2] + '">' + x[0] + ": <b>" + x[1] + "</b></div>"; }).join("") + "</div>" +
      (long.length ? '<div class="sub">بلندترین‌ها: ' + long.sort(function (a, b) { return (b.b - b.a) - (a.b - a.a); }).slice(0, 4).map(function (x) { return ZK.esc(x.g) + " " + hm(x.b - x.a) + " (" + ZK.key(new Date(x.a)) + ")"; }).join(" · ") + "</div>" : "");
  }

  function render() {
    now = Date.now();
    var err = [];
    [pGoals, pBase, pHeat, pHabits, pHabitSubs, pHealth].forEach(function (f) { try { f(); } catch (e) { err.push(f.name + ": " + e.message); console.error(e); } });
    $("ban").innerHTML = (span < 14 ? '<div class="ban">فقط ' + ZK.fa(span) + " روز داده داری؛ عددها «نشونه» هستن نه «نتیجه». حداقل ۱۴ روز صبر کن.</div>" : "") + (err.length ? '<div class="ban">خطا در بخش‌ها: ' + ZK.esc(err.join(" | ")) + "</div>" : "");
  }
  var tm; function later() { clearTimeout(tm); tm = setTimeout(render, 600); }
  function start(s) { st = s || {}; segs = (st.segs || []).filter(function (x) { return x.t === "w"; }); first = segs.length ? Math.min.apply(null, segs.map(function (x) { return x.a; })) : Date.now(); span = Math.max(1, Math.round((ds(ZK.key(new Date())) - ds(ZK.key(new Date(first)))) / D) + 1); render(); }
  if (window.__ZK) start(window.__ZK); else fetch("/api/state").then(function (r) { return r.json(); }).then(start).catch(function () { start({}); });
  if (ZK.live) ZK.live(function (s) { start(s); });
  setInterval(function () { start(st); }, 60000);
})();
