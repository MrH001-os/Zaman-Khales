/* دستاوردها: اهداف ددلاین‌دارِ کامل‌شده + عادت‌های استریک‌دار، در یک لیست.
   همه از ZK می‌آید (goalPlan، streak، flexStreak)؛ این‌جا فقط جمع و نمایش است. */
(function () {
  var $ = function (i) { return document.getElementById(i); },
    ST = window.__ZK || {}, esc = ZK.esc, fa = ZK.fa, tab = "all",
    MILE = [3, 7, 14, 21, 30, 50, 66, 100, 200, 365, 1000];
  try { tab = localStorage.getItem("zk.ac.tab") || "all"; } catch (e) {}

  function jd(k) { var p = ZK.jp(new Date(k + "T12:00")); return fa(p.year + "/" + p.month + "/" + p.day); }
  function span(a, b) { return Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5); }
  function mtxt(R) { return R.type === "time" ? ZK.hm(R.total) + " ساعت" : ZK.num(R.total) + (R.unit ? " " + R.unit : ""); }

  function doneGoals(now, nk) {
    return (ST.goals || []).filter(function (g) { return g.deadline; }).map(function (g) {
      var P = ZK.goalPlan(ST, g, now), tg = P.metrics.filter(function (m) { return m.hasTarget; });
      if (!tg.length || !tg.every(function (m) { return m.done; })) return null;
      var early = span(nk, g.deadline);
      return { kind: "goal", g: g, tg: tg, days: span(g.start, g.deadline) + 1, early: early > 0 ? early : 0, key: g.deadline };
    }).filter(Boolean).sort(function (a, b) { return a.key < b.key ? 1 : -1; });
  }
  function habits(now, nk) {
    var out = [], seen = {};
    (ST.tasks || []).filter(function (t) { return t.kind === "habit" && t.start <= now; })
      .sort(function (a, b) { return b.start - a.start; })
      .forEach(function (t) {
        if (seen[t.label]) return;
        seen[t.label] = 1;
        var n = ZK.streak(ST, t, now);
        if (!n) return;
        var td = (ST.tasks || []).filter(function (x) { return x.kind === "habit" && x.label === t.label && x.day === nk; })[0],
          s = td ? ZK.habit(ST, td, now).state : "";
        out.push({ kind: "habit", name: t.label, sub: t.sleep ? "عادت ثابت · خواب" : "عادت ثابت", n: n, today: s === "ok" ? "done" : s === "ongoing" ? "doing" : s ? "wait" : "" });
      });
    var fs = {};
    (ST.flex || []).forEach(function (f) { if (!f.until || f.until >= nk) fs[f.id] = f; });
    Object.keys(fs).forEach(function (id) {
      var f = fs[id], n = ZK.flexStreak(ST, f, now);
      if (!n) return;
      var act = ZK.flexFor(ST, nk).filter(function (x) { return String(x.id) === String(id); })[0];
      out.push({ kind: "habit", name: f.label, sub: f.type === "habit" ? "عادت منعطف" : "بلوک منعطف", n: n, today: act ? (ZK.flexInfo(ST, act, nk, now).done ? "done" : "wait") : "" });
    });
    return out.sort(function (a, b) { return b.n - a.n; });
  }
  function ring(n) {
    var nx = MILE.filter(function (m) { return m > n; })[0] || n + 1, pv = MILE.filter(function (m) { return m <= n; }).pop() || 0,
      f = Math.min(1, (n - pv) / (nx - pv)), r = 26, c = 2 * Math.PI * r;
    return { nx: nx, svg: '<svg viewBox="0 0 64 64" class="ac-ring" aria-hidden="true"><circle cx="32" cy="32" r="' + r + '" class="t"/>' +
      '<circle cx="32" cy="32" r="' + r + '" class="f" stroke-dasharray="' + (c * f) + " " + c + '" transform="rotate(90 32 32)"/>' +
      '<text x="32" y="38" text-anchor="middle">' + fa(n) + "</text></svg>" };
  }
  function goalCard(x) {
    var g = x.g;
    return '<article class="ac-c goal" style="--c:' + esc(g.color || "#3d7fd1") + '"><div class="ac-ic">🏆</div><div class="ac-b"><span class="ac-tag">هدف کامل شد ✓</span><h3>' + esc(g.name) +
      "</h3><p>" + jd(g.start) + " تا " + jd(g.deadline) + " · " + fa(x.days) + " روز" + (x.early ? " · " + fa(x.early) + " روز زودتر از ددلاین" : "") + "</p>" +
      '<ul>' + x.tg.map(function (R) { return "<li><span>" + (R.type === "time" ? "◷ " : "# ") + esc(R.name) + "</span><b>" + esc(mtxt(R)) + "</b></li>"; }).join("") + "</ul></div></article>";
  }
  function habitCard(x) {
    var r = ring(x.n), tdy = x.today === "done" ? "امروز انجام شد ✓" : x.today === "doing" ? "امروز در جریانه" : x.today === "wait" ? "امروز هنوز مونده" : "";
    return '<article class="ac-c habit' + (x.n >= 30 ? " hot" : "") + '">' + r.svg + '<div class="ac-b"><span class="ac-tag">🔥 ' + esc(x.sub) + "</span><h3>" + esc(x.name) + "</h3>" +
      "<p><b>" + fa(x.n) + "</b> روز پشت‌سرهم · " + fa(r.nx - x.n) + " روز تا " + fa(r.nx) + "</p>" + (tdy ? '<em class="' + x.today + '">' + tdy + "</em>" : "") + "</div></article>";
  }
  function draw() {
    var now = Date.now(), nk = ZK.key(new Date(now)), G = doneGoals(now, nk), Hb = habits(now, nk),
      best = Hb.reduce(function (m, x) { return Math.max(m, x.n); }, 0);
    $("stats").innerHTML = [[G.length, "هدف کامل‌شده"], [Hb.length, "عادتِ استریک‌دار"], [best, "بلندترین استریکِ فعال (روز)"]]
      .map(function (s) { return '<div><b>' + fa(s[0]) + "</b><span>" + s[1] + "</span></div>"; }).join("");
    var tabs = [["all", "همه", G.length + Hb.length], ["goal", "اهداف", G.length], ["habit", "عادت‌ها", Hb.length]];
    $("tabs").innerHTML = tabs.map(function (t) {
      return '<button type="button" role="tab" aria-selected="' + (tab === t[0]) + '" data-t="' + t[0] + '">' + t[1] + " <small>" + fa(t[2]) + "</small></button>";
    }).join("");
    var L = (tab === "habit" ? [] : G).concat(tab === "goal" ? [] : Hb),
      h = L.length ? L.map(function (x) { return x.kind === "goal" ? goalCard(x) : habitCard(x); }).join("")
        : '<p class="ac-empty">' + (tab === "habit" ? "هنوز عادتِ استریک‌داری نداری. یه عادت بساز و چند روز پشت‌سرهم انجامش بده."
          : tab === "goal" ? "هنوز هدفی کامل نشده؛ وقتی همه‌ی متریک‌های هدف‌دارِ یه هدف تموم بشه، این‌جا می‌آد."
          : "هنوز چیزی این‌جا نیست؛ اولین هدف یا استریکت رو بساز 🌱") + "</p>";
    if ($("list")._h !== h) { $("list")._h = h; $("list").innerHTML = h; }
  }
  $("tabs").addEventListener("click", function (e) {
    var b = e.target.closest("[data-t]");
    if (!b) return;
    tab = b.getAttribute("data-t");
    try { localStorage.setItem("zk.ac.tab", tab); } catch (x) {}
    draw();
  });
  draw();
  ZK.live(function (d) { ST = d; draw(); });
  setInterval(draw, 60000);
})();
