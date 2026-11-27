/* ساعت‌های AM/PM و خلاصه‌ی روزِ صفحه‌ی گوشی؛ آینه‌ی dial() و stats() در web/js/index/04-time-stats.js و 07-clock-dials.js.
   فقط HTML می‌سازد (تابع‌های خالص)؛ remote.js آن را در صفحه می‌گذارد. بدونِ نوارِ تسک و tooltip. */
(function () {
  var H = 3600000, R = (window.ZKR = window.ZKR || {});
  function p2(n) { return n < 10 ? "0" + n : "" + n; }
  function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
  function fa(n) { return String(n).replace(/\d/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹"[d]; }); }
  function key(ms) { var d = new Date(ms); return d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate()); }
  function dayStart(k) { var a = k.split("-"); return new Date(+a[0], +a[1] - 1, +a[2]).getTime(); }
  function addDays(k, n) { var d = new Date(dayStart(k)); d.setDate(d.getDate() + n); return key(d.getTime()); }
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
    return h > 0 ? h + ":" + p2(m) + ":" + p2(s) : p2(m) + ":" + p2(s);
  }
  function hm(ms) { var d = new Date(ms); return fa(p2(d.getHours()) + ":" + p2(d.getMinutes())); }
  function dayTitle(k) {
    try {
      return new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" }).format(new Date(dayStart(k) + 12 * H));
    } catch (e) { return k; }
  }

  function gc(groups, n) {
    for (var i = 0; i < groups.length; i++) if (groups[i].n === n) return groups[i].c;
    return groups.length ? groups[0].c : "#888";
  }
  function gdir(groups, n) {
    for (var i = 0; i < groups.length; i++) if (groups[i].n === n) return groups[i].dir || "up";
    return "up";
  }

  // بازه‌های روزِ k (کارِ در حال اجرا تا «الان» حساب می‌شود)
  function daySegs(k, o) {
    var s = dayStart(k), e = dayStart(addDays(k, 1)), out = [], all = o.segs.slice();
    if (o.cur) all.push({ t: o.cur.t, a: o.cur.a, b: o.now, g: o.cur.g });
    all.forEach(function (g) {
      var a = Math.max(g.a, s), b = Math.min(g.b, e);
      if (b > a) out.push({ t: g.t, a: a, b: b, g: g.g });
    });
    return out;
  }

  // همان stats() دسکتاپ: فقط گروه‌های «up» کار حساب می‌شوند، «down» اتلاف است و «neutral» (مثل خواب) نه
  function stats(k, o) {
    var g = daySegs(k, o), st = 0, br = 0, wa = 0, n = 0, lg = 0, f = null, l = null, gs = {};
    g.forEach(function (x) {
      var d = x.b - x.a;
      if (x.t === "b") br += d;
      else {
        var dr = gdir(o.groups, x.g);
        if (dr === "down") wa += d;
        else if (dr === "up") { st += d; gs[x.g] = (gs[x.g] || 0) + d; n++; if (d > lg) lg = d; }
      }
      if (f === null || x.a < f) f = x.a;
      if (l === null || x.b > l) l = x.b;
    });
    var t = st + br + wa;
    return {
      st: st, br: br, wa: wa, gs: gs, n: n, lg: lg, f: f, l: l, tot: t, pct: t ? Math.round((st / t) * 100) : 0,
      wc: o.groups.reduce(function (a, z) { return a + (z.dir === "down" && z.cap > 0 ? z.cap * 6e4 : 0); }, 0),
    };
  }

  // مدتِ هر گروه در روز (برای فهرستِ پاپ‌آپِ گروه‌ها؛ همه‌ی نوع‌ها)
  R.perGroup = function (k, o) {
    var m = {};
    daySegs(k, o).forEach(function (x) { if (x.t === "w" && x.g) m[x.g] = (m[x.g] || 0) + x.b - x.a; });
    return m;
  };

  function pol(r, deg) { var a = ((deg - 90) * Math.PI) / 180; return [100 + r * Math.cos(a), 100 + r * Math.sin(a)]; }
  function arc(r, d0, d1) {
    if (d1 - d0 < 0.9) d1 = d0 + 0.9;
    if (d1 - d0 > 359.5) d1 = d0 + 359.5;
    var a = pol(r, d0), b = pol(r, d1);
    return "M" + a[0].toFixed(2) + " " + a[1].toFixed(2) + "A" + r + " " + r + " 0 " + (d1 - d0 > 180 ? 1 : 0) + " 1 " + b[0].toFixed(2) + " " + b[1].toFixed(2);
  }
  function angles(now, s) {
    var dt = new Date(now);
    return { hh: ((now - s) / (12 * H)) * 360, mh: (dt.getMinutes() + dt.getSeconds() / 60) * 6, ss: dt.getSeconds() * 6 };
  }
  function rot(d) { return "rotate(" + d.toFixed(1) + " 100 100)"; }

  // یک ساعتِ ۱۲ ساعته (half: 0=AM، 1=PM)
  function dial(k, half, o, segs) {
    var s = dayStart(k) + half * 12 * H, e = s + 12 * H, arcs = "", sm = { w: 0, b: 0 }, tk = "", lb = "", i;
    segs.forEach(function (x) {
      var a = Math.max(x.a, s), b = Math.min(x.b, e);
      if (b <= a) return;
      arcs += '<path class="' + x.t + '"' + (x.t === "w" ? ' style="stroke:' + esc(gc(o.groups, x.g)) + '"' : "") +
        ' d="' + arc(85, ((a - s) / (12 * H)) * 360, ((b - s) / (12 * H)) * 360) + '"/>';
      sm[x.t] += b - a;
    });
    for (i = 0; i < 12; i++) {
      var p = pol(74, i * 30), q = pol(i % 3 ? 69 : 64, i * 30);
      tk += '<line class="tk" x1="' + p[0].toFixed(1) + '" y1="' + p[1].toFixed(1) + '" x2="' + q[0].toFixed(1) + '" y2="' + q[1].toFixed(1) + '"/>';
    }
    [[12, 0], [3, 90], [6, 180], [9, 270]].forEach(function (v) {
      var q = pol(52, v[1]);
      lb += '<text class="lb" x="' + q[0].toFixed(1) + '" y="' + (q[1] + 4).toFixed(1) + '">' + v[0] + "</text>";
    });
    var hand = "", live = key(o.now) === k && o.now >= s && o.now < e;
    if (live) {
      var an = angles(o.now, s);
      hand = '<g class="hands"><line class="hh" x1="100" y1="108" x2="100" y2="48" transform="' + rot(an.hh) + '"/>' +
        '<line class="mh" x1="100" y1="110" x2="100" y2="28" transform="' + rot(an.mh) + '"/>' +
        '<line class="ss" x1="100" y1="106" x2="100" y2="42" transform="' + rot(an.ss) + '"/>' +
        '<circle class="cap" cx="100" cy="100" r="5.5"/><circle class="cap2" cx="100" cy="100" r="2"/></g>';
    }
    return '<div class="dial"><svg viewBox="0 0 200 200"' + (live ? ' data-s="' + s + '"' : "") + ' role="img" aria-label="' + (half ? "ساعت بعدازظهر" : "ساعت صبح") + '">' +
      '<circle class="face" cx="100" cy="100" r="91"/><circle class="bez" cx="100" cy="100" r="91.5"/><circle class="trk" cx="100" cy="100" r="85"/>' +
      arcs + tk + lb + hand + '<text class="ap" x="100" y="86">' + (half ? "PM" : "AM") + "</text></svg>" +
      '<div class="dcap"><div><span><i></i>کار</span><b>' + fmt(sm.w / 1000) + '</b></div><div><span><i class="b"></i>استراحت</span><b>' + fmt(sm.b / 1000) + "</b></div></div></div>";
  }

  // o = {segs, cur, groups, now}
  R.dialsHtml = function (k, o) {
    var segs = daySegs(k, o);
    return dial(k, 0, o, segs) + dial(k, 1, o, segs);
  };

  // عقربه‌ها را بدون ساختنِ دوباره‌ی SVG جابه‌جا می‌کند (هر ثانیه)
  R.tickHands = function (root, now) {
    var svgs = root.querySelectorAll("svg[data-s]");
    for (var i = 0; i < svgs.length; i++) {
      var an = angles(now, +svgs[i].getAttribute("data-s"));
      var set = function (c, d) { var el = svgs[i].querySelector(c); if (el) el.setAttribute("transform", rot(d)); };
      set(".hh", an.hh); set(".mh", an.mh); set(".ss", an.ss);
    }
  };

  R.statsHtml = function (k, o) {
    var st = stats(k, o);
    function tile(v, l, c) { return '<div class="stat' + (c || "") + '"><b>' + v + "</b><span>" + l + "</span></div>"; }
    var ks = Object.keys(st.gs).sort(function (a, b) { return st.gs[b] - st.gs[a]; });
    return tile(fa(st.pct) + "٪", "درصد خلوص", " big") +
      tile(fmt(st.st / 1000), "کار", " cs") +
      tile(fmt(st.br / 1000), "استراحت", " cb") +
      (st.wa ? tile(fmt(st.wa / 1000), "اتلاف زمان" + (st.wc ? " (سقف " + fa(Math.round(st.wc / 6e4)) + " دقیقه)" : ""), " wide") : "") +
      tile(fmt(st.tot / 1000), "کل زمان ثبت‌شده") +
      tile(fa(st.n), "تعداد بازه‌های کاری") +
      tile(fmt(st.lg / 1000), "طولانی‌ترین بازه کاری") +
      tile(st.f ? hm(st.f) + " – " + hm(st.l) : "—", "اولین شروع – آخرین پایان", " wide") +
      (ks.length ? '<div class="stat wide gb">' + ks.map(function (n) {
        return '<div class="dd"><i style="background:' + esc(gc(o.groups, n)) + '"></i>' + esc(n) + " <b>" + fmt(st.gs[n] / 1000) + "</b></div>";
      }).join("") + "</div>" : "");
  };

  R.key = key; R.dayStart = dayStart; R.addDays = addDays; R.fmt = fmt; R.fa = fa; R.esc = esc; R.dayTitle = dayTitle;
})();
