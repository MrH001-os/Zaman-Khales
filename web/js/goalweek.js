/* تحلیل هفتگیِ هدف‌ها (کارتِ «تحلیل اهداف» در صفحه‌ی اهداف).
   محاسبه در ZK.goalWeek / ZK.goalWeekly (web/js/zk/17-weekly.js)؛ اینجا فقط نمایش است.
   goals.js در callbackِ ZK.live همین‌جا را با GW.update(state) خبر می‌کند. */
(function () {
  var $ = function (i) { return document.getElementById(i); },
    ST = window.__ZK || {},
    esc = ZK.esc,
    fa = ZK.fa,
    sel = null, // کلیدِ شنبه‌ی هفته‌ی انتخاب‌شده؛ null = هفته‌ی جاری
    LBL = { done: "کامل شد ✓", safe: "در مسیر", watch: "نیاز به توجه", risk: "در خطر", missed: "ناقص ماند" },
    WDN = ["ش", "ی", "د", "س", "چ", "پ", "ج"];

  function st() {
    return { segs: ST.segs || [], cur: ST.cur, sessions: ST.sessions || [], groups: ST.groups || [], tasks: ST.tasks || [],
      counts: ST.counts || {}, goals: ST.goals || [], ui: ST.ui || {} };
  }
  function jd(k) { var p = ZK.jp(new Date(k + "T12:00")); return fa(p.year + "/" + p.month + "/" + p.day); }
  function jm(k) { var p = ZK.jp(new Date(k + "T12:00")); return fa(p.month + "/" + p.day); }
  function addDays(k, n) { return ZK.key(ZK.add(new Date(k + "T12:00"), n)); }
  function span(a, b) { return Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5); }
  function pct(x) { return fa(Math.round(x * 100)) + "٪"; }
  function val(R, v) { return R.type === "time" ? ZK.hm(v) : ZK.num(v) + (R.unit ? " " + R.unit : ""); }
  function of(R, a, b) { return R.type === "time" ? ZK.hm(a) + " از " + ZK.hm(b) + " ساعت" : ZK.num(a) + " از " + ZK.num(b) + (R.unit ? " " + R.unit : ""); }
  function active() { // همان معیارِ goals.js برای «دوره‌های قبل»
    var tdk = ZK.key(new Date());
    return (ST.goals || []).filter(function (g) { return g.deadline && !(g.deadline < tdk && g.show === false); });
  }
  function sCls(s) { return s === "done" || s === "safe" ? "ok" : s === "watch" ? "warn" : "bad"; }

  /* ── نمودارها (SVG؛ زمان از راست به چپ، مثل خواندنِ فارسی) ── */
  var CW = 320, CH = 150, PL = 30, PR = 8, PT = 14, PB = 22, PW = CW - PL - PR, PH = CH - PT - PB;
  function yOf(v, mx) { return PT + PH - (Math.min(v, mx) / mx) * PH; }
  function axes(mx, lblTop) {
    var h = "";
    [0, 0.5, 1].forEach(function (t) {
      if (t * 1 > mx) return;
      h += '<line class="gw-grid" x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + yOf(t, mx) + '" y2="' + yOf(t, mx) + '"/>' +
        '<text class="gw-ax" x="' + (PL - 4) + '" y="' + (yOf(t, mx) + 3) + '" text-anchor="end">' + fa(Math.round(t * 100)) + "</text>";
    });
    return h + (lblTop ? '<text class="gw-ax" x="' + (CW - PR) + '" y="9" text-anchor="end">' + esc(lblTop) + "</text>" : "");
  }
  // این هفته، روز به روز: ستون = سهمِ همان روز، خط = مجموعِ تا آن روز، خط‌چین = سرعتِ یکنواخت
  function chartDays(W, nk) {
    if (!W.daily || !W.daily.length) return "";
    var mx = 1.1, slot = PW / 7, h = axes(mx), pts = [], idl = [], nm = W.metrics.length || 1;
    function xo(j) { return CW - PR - (j + 0.5) * slot; }
    h += '<line class="gw-100" x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + yOf(1, mx) + '" y2="' + yOf(1, mx) + '"/>';
    var prev = 0;
    W.daily.forEach(function (d, i) {
      var j = ZK.wd(new Date(d.key + "T12:00")), x = xo(j);
      h += '<text class="gw-ax' + (d.key === nk ? " gw-now" : "") + '" x="' + x + '" y="' + (CH - 7) + '" text-anchor="middle">' + WDN[j] + "</text>";
      idl.push([x, yOf((i + 1) / W.days, mx)]);
      if (d.future) return;
      var share = W.metrics.reduce(function (n, R, k) { return n + (R.quota > 0 ? (d.vals[k] || 0) / R.quota : 0); }, 0) / nm;
      if (share > 0)
        h += '<rect class="gw-col" x="' + (x - slot * 0.28) + '" y="' + yOf(share, mx) + '" width="' + slot * 0.56 + '" height="' + (yOf(0, mx) - yOf(share, mx)) + '" rx="3"><title>' + esc(pct(share) + " از سهمِ هفته در این روز") + "</title></rect>";
      pts.push([x, yOf(d.cum, mx)]);
      prev = d.cum;
    });
    h += '<polyline class="gw-ideal" points="' + idl.map(function (p) { return p[0] + "," + p[1]; }).join(" ") + '"/>';
    if (pts.length) {
      h += '<polyline class="gw-line" points="' + pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ") + '"/>' +
        pts.map(function (p) { return '<circle class="gw-dot" cx="' + p[0] + '" cy="' + p[1] + '" r="3"/>'; }).join("");
      h += '<text class="gw-val" x="' + pts[pts.length - 1][0] + '" y="' + (pts[pts.length - 1][1] - 7) + '" text-anchor="middle">' + pct(prev) + "</text>";
    }
    return '<svg viewBox="0 0 ' + CW + " " + CH + '" role="img" aria-label="پیشرفتِ روزبه‌روزِ هفته نسبت به سهمِ هفته">' + h + "</svg>";
  }
  // هفته‌های گذشته: درصدِ تحققِ سهمِ هر هفته (کلیک = انتخابِ هفته)
  function chartWeeks(Y, selKey) {
    var ws = Y.weeks.slice(-12), n = Math.max(ws.length, 4), slot = PW / n, mx = 1.1, h = axes(mx);
    h += '<line class="gw-100" x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + yOf(1, mx) + '" y2="' + yOf(1, mx) + '"/>';
    // جدیدترین هفته سمتِ راست (شروعِ خواندنِ فارسی)؛ ws[0] قدیمی‌ترین است
    ws.forEach(function (W, i) {
      var x = CW - PR - (ws.length - i - 0.5) * slot, f = W.frac === null ? 0 : W.frac, cur = W.state === "current",
        c = cur ? sCls(W.status) : f >= 0.999 ? "ok" : f >= 0.7 ? "warn" : "bad", bw = Math.min(slot * 0.62, 26),
        top = yOf(f, mx), isSel = W.key === selKey;
      h += '<g class="gw-wk' + (isSel ? " sel" : "") + '" data-wk="' + W.key + '" tabindex="0" role="button" aria-label="هفته‌ی ' + jd(W.a) + '">' +
        '<rect class="gw-hit" x="' + (x - slot / 2) + '" y="' + PT + '" width="' + slot + '" height="' + PH + '"/>' +
        '<rect class="gw-bar ' + c + (cur ? " cur" : "") + '" x="' + (x - bw / 2) + '" y="' + top + '" width="' + bw + '" height="' + Math.max(1.5, yOf(0, mx) - top) + '" rx="3"/>' +
        '<text class="gw-val" x="' + x + '" y="' + (top - 3) + '" text-anchor="middle">' + fa(Math.round(f * 100)) + "</text>" +
        '<text class="gw-ax' + (isSel ? " gw-now" : "") + '" x="' + x + '" y="' + (CH - 7) + '" text-anchor="middle">' + jm(W.a) + "</text></g>";
    });
    return '<svg viewBox="0 0 ' + CW + " " + CH + '" role="img" aria-label="درصدِ تحققِ سهمِ هر هفته">' + h + "</svg>";
  }
  // مسیرِ کلِ هدف: واقعی در برابرِ خطِ ایده‌آل، و پیش‌بینی تا ددلاین با ریتمِ ۱۴ روزِ اخیر
  function chartPath(g, Y, curW) {
    if (!Y.path || Y.path.length < 2) return "";
    var s = g.start, all = span(s, g.deadline) + 1, mx = 1.1, h = axes(mx);
    function xk(k) { return CW - PR - (Math.min(all, span(s, k) + 1) / all) * PW; }
    var xs = CW - PR;
    h += '<line class="gw-100" x1="' + PL + '" x2="' + (CW - PR) + '" y1="' + yOf(1, mx) + '" y2="' + yOf(1, mx) + '"/>' +
      '<polyline class="gw-ideal" points="' + xs + "," + yOf(0, mx) + " " + PL + "," + yOf(1, mx) + '"/>';
    var pts = Y.path.map(function (p, i) { return [i === 0 ? xs : xk(p.k), yOf(p.actual, mx)]; }),
      lastP = pts[pts.length - 1];
    h += '<polyline class="gw-line" points="' + pts.map(function (p) { return p[0] + "," + p[1]; }).join(" ") + '"/>';
    var pj = curW ? curW.metrics.filter(function (R) { return R.proj !== null && R.proj !== undefined; }) : [];
    if (pj.length && !Y.over) {
      var f = pj.reduce(function (n, R) { return n + Math.min(1, R.proj); }, 0) / pj.length;
      h += '<polyline class="gw-proj" points="' + lastP[0] + "," + lastP[1] + " " + PL + "," + yOf(f, mx) + '"/>' +
        '<text class="gw-val" x="' + (PL + 2) + '" y="' + (yOf(f, mx) - 6) + '" text-anchor="start">' + pct(f) + "</text>";
    }
    h += '<circle class="gw-dot" cx="' + lastP[0] + '" cy="' + lastP[1] + '" r="3.5"/>' +
      '<text class="gw-ax" x="' + xs + '" y="' + (CH - 7) + '" text-anchor="end">' + jm(s) + "</text>" +
      '<text class="gw-ax" x="' + PL + '" y="' + (CH - 7) + '" text-anchor="start">' + jm(g.deadline) + "</text>";
    return '<svg viewBox="0 0 ' + CW + " " + CH + '" role="img" aria-label="مسیرِ کلِ هدف تا ددلاین">' + h + "</svg>";
  }

  /* ── ردیفِ هر متریک ── */
  function metricRow(R, W) {
    var f = Math.min(1, R.frac), lines = [], cur = W.state === "current", past = W.state === "past";
    lines.push("<span>" + esc(of(R, R.done, R.quota)) + "</span>");
    if (R.status === "done") {
      var ex = R.done - R.quota;
      lines.push(ex > (R.type === "time" ? 6e4 : 0) ? "سهمِ هفته کامل است؛ " + esc(val(R, ex)) + " اضافه — از سهمِ هفته‌های بعد کم می‌شه" : "سهمِ هفته کامل شد");
    } else if (cur) {
      var left = W.daysLeft;
      lines.push(esc(val(R, R.rem)) + " مونده تا آخرِ هفته (" + (left <= 1 ? "امروز آخرین روزه" : fa(left) + " روز، با امروز") + ")");
      lines.push("روزی " + esc(val(R, R.need)) + " لازمه" + (R.avg !== null && R.avg > 0 ? " · میانگینِ ۱۴ روزِ اخیرت " + esc(val(R, R.avg)) : " · هنوز سابقه‌ای برای مقایسه نیست"));
    } else if (past) lines.push("کمبودِ " + esc(val(R, R.rem)) + " به سهمِ هفته‌های بعد منتقل شد");
    if (cur && R.proj !== null && R.proj !== undefined && R.status !== "done") {
      var ok = R.proj >= 0.97;
      lines.push('<span class="gw-pj ' + (ok ? "ok" : "bad") + '">تا ددلاین با همین ریتم ≈ ' + pct(Math.min(R.proj, 9.99)) + " هدف انجام می‌شه" + (ok ? " ✓" : "") + "</span>");
    }
    return '<div class="gw-m"><div class="gw-mh"><b>' + (R.type === "time" ? "◷ " : "# ") + esc(R.name) + "</b>" +
      (R.status ? '<span class="gw-chip ' + sCls(R.status) + '">' + LBL[R.status] + "</span>" : "") + "<em>" + pct(R.frac) + "</em></div>" +
      '<div class="gw-pb"><i class="' + (R.status ? sCls(R.status) : "") + '" style="width:' + Math.round(f * 100) + '%"></i></div>' +
      '<div class="gw-ml">' + lines.join(" · ") + "</div></div>";
  }

  function goalHtml(g, wk, now, nk) {
    var Y = ZK.goalWeekly(st(), g, now), W = ZK.goalWeek(st(), g, now, wk, true);
    if (!W || !W.metrics.length) return null;
    var curW = Y.weeks.length ? Y.weeks[Y.weeks.length - 1] : null;
    if (curW && curW.state !== "current") curW = null;
    var idx = span(ZK.weekStart(g.start), wk) / 7 + 1,
      dl = span(nk, g.deadline) + 1,
      sub = "تا " + jd(g.deadline) + " · " + (Y.over ? "ددلاین گذشته" : fa(Math.max(0, dl)) + " روز مونده") + " · هفته‌ی " + fa(Math.round(idx)) + " از " + fa(Y.total),
      stt = W.state === "future" ? "" : '<span class="gw-chip ' + sCls(W.status) + '">' + LBL[W.status] + "</span>";
    return { st: W.status, html: '<article class="gw-g"><header><i style="background:' + esc(g.color) + '"></i><div><b>' + esc(g.name) + "</b><small>" + sub + "</small></div>" + stt +
      '<span class="gw-big">' + pct(W.frac || 0) + "</span></header>" +
      W.metrics.map(function (R) { return metricRow(R, W); }).join("") +
      '<div class="gw-charts"><figure><figcaption>این هفته، روز به روز</figcaption>' + chartDays(W, nk) +
      "<small>ستون = سهمِ همان روز · خط = مجموعِ تا آن روز · خط‌چین = سرعتِ یکنواخت</small></figure>" +
      '<figure><figcaption>هفته‌های گذشته (روی هر هفته بزن)</figcaption>' + chartWeeks(Y, wk) +
      "<small>درصدِ تحققِ سهمِ هر هفته؛ سبز = کامل</small></figure>" +
      "<figure><figcaption>مسیرِ کلِ هدف</figcaption>" + chartPath(g, Y, curW) +
      "<small>خط = واقعی · خط‌چین = ایده‌آل · نقطه‌چین = پیش‌بینی با ریتمِ الان</small></figure></div></article>" };
  }

  function draw() {
    var box = $("gw");
    if (!box) return;
    var now = Date.now(), nk = ZK.key(new Date(now)), cw = ZK.weekStart(nk), wk = sel || cw, gs = active(),
      first = gs.reduce(function (m, g) { return !m || g.start < m ? g.start : m; }, ""),
      minWk = first ? ZK.weekStart(first) : cw;
    if (wk > cw) wk = sel = cw;
    if (wk < minWk) wk = sel = minWk;
    var rows = gs.map(function (g) { return goalHtml(g, wk, now, nk); }).filter(Boolean),
      cnt = { done: 0, safe: 0, watch: 0, risk: 0, missed: 0 };
    rows.forEach(function (r) { if (cnt[r.st] !== undefined) cnt[r.st]++; });
    var isCur = wk === cw,
      nav = '<div class="gw-nav"><button type="button" data-gwn="-1"' + (wk <= minWk ? " disabled" : "") + '>‹ هفته‌ی قبل</button>' +
        "<b>" + (isCur ? '<span class="gw-chip ok">این هفته</span> ' : "") + "شنبه " + jd(wk) + " تا جمعه " + jd(addDays(wk, 6)) + "</b>" +
        '<button type="button" data-gwn="1"' + (isCur ? " disabled" : "") + '>هفته‌ی بعد ›</button>' +
        (isCur ? "" : '<button type="button" data-gwn="0">این هفته</button>') + "</div>",
      sum = rows.length
        ? '<div class="gw-sum">' + ["risk", "watch", "safe", "done", "missed"].filter(function (k) { return cnt[k]; })
          .map(function (k) { return '<span class="gw-chip ' + sCls(k) + '">' + fa(cnt[k]) + " هدف · " + LBL[k] + "</span>"; }).join("") + "</div>"
        : "",
      h = nav + sum + (rows.length ? rows.map(function (r) { return r.html; }).join("") : '<p class="n">برای این هفته هدفِ ددلاین‌داری با متریکِ هدف‌دار نبود.</p>');
    if (box._h !== h) { box._h = h; box.innerHTML = h; }
  }

  document.addEventListener("click", function (e) {
    var b = e.target.closest && e.target.closest("[data-gwn]"), w = e.target.closest && e.target.closest("[data-wk]");
    if (b) {
      var n = +b.getAttribute("data-gwn");
      sel = n === 0 ? null : addDays(sel || ZK.weekStart(ZK.key(new Date())), 7 * n);
      draw();
    } else if (w) { sel = w.getAttribute("data-wk"); draw(); }
  });
  document.addEventListener("keydown", function (e) {
    if ((e.key === "Enter" || e.key === " ") && e.target.getAttribute && e.target.getAttribute("data-wk")) {
      e.preventDefault();
      sel = e.target.getAttribute("data-wk");
      draw();
    }
  });
  window.GW = { update: function (d) { ST = d; draw(); } };
  draw();
  setInterval(draw, 30000); // تایمرِ در حال اجرا هم حساب می‌شود
})();
