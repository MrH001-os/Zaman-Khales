  // ── زمان و تاریخ: کلید روز، شروع روز، قالب‌ها ──
  function key(ms) {
    var d = new Date(ms);
    return (
      d.getFullYear() + "-" + p2(d.getMonth() + 1) + "-" + p2(d.getDate())
    );
  }
  function dayStart(k) {
    var a = k.split("-");
    return new Date(+a[0], +a[1] - 1, +a[2]).getTime();
  }
  function addDays(k, n) {
    var d = new Date(dayStart(k));
    d.setDate(d.getDate() + n);
    return key(d.getTime());
  }
  // ثانیه ← h:mm:ss
  function fmt(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600),
      m = Math.floor((sec % 3600) / 60),
      s = sec % 60;
    return h > 0 ? h + ":" + p2(m) + ":" + p2(s) : p2(m) + ":" + p2(s);
  }
  function hm(ms) {
    return ZK.clock(ms);
  }
  // ms ← تاریخ و ساعت
  function ts(ms) {
    var d = new Date(ms);
    return (
      key(ms) +
      " " +
      p2(d.getHours()) +
      ":" +
      p2(d.getMinutes()) +
      ":" +
      p2(d.getSeconds())
    );
  }
  // ms ← تاریخ شمسی عددی
  function jal(ms) {
    try {
      var o = {};
      new Intl.DateTimeFormat("en-US-u-ca-persian-nu-latn", {
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      })
        .formatToParts(new Date(ms))
        .forEach(function (p) {
          o[p.type] = p.value;
        });
      return o.year + "-" + o.month + "-" + o.day;
    } catch (e) {
      return "";
    }
  }

  // ── آمار روز: بازه‌های همان روز و خلاصه‌ی کار/استراحت ──
  function daySegs(k) {
    var s = dayStart(k),
      e = dayStart(addDays(k, 1)),
      out = [],
      now = Date.now(),
      all = S.segs.slice();
    if (S.cur) all.push({ t: S.cur.t, a: S.cur.a, b: now, g: S.cur.g, sid: S.cur.sid, sub: S.cur.sub });
    all.forEach(function (g) {
      var a = Math.max(g.a, s),
        b = Math.min(g.b, e);
      /* sid لازم است تا tooltipِ کمان بتواند زیرگروه/یادداشتِ جلسه را پیدا کند */
      if (b > a) out.push({ t: g.t, a: a, b: b, g: g.g, sid: g.sid, sub: g.sub });
    });
    return out;
  }
  // کار، استراحت، تعداد، طولانی‌ترین بازه، اولین/آخرین و درصد خلوصِ روز k
  function stats(k) {
    var g = daySegs(k),
      st = 0,
      br = 0,
      n = 0,
      lg = 0,
      f = null,
      l = null,
      wa = 0,
      gs = {};
    g.forEach(function (x) {
      var d = x.b - x.a;
      if (x.t === "b") br += d;
      else {
        var dr = ZK.gdir(S, x.g);
        if (dr === "down") wa += d;
        else if (dr === "up") {
          st += d;
          gs[x.g] = (gs[x.g] || 0) + d;
          n++;
          if (d > lg) lg = d;
        }
      }
      if (f === null || x.a < f) f = x.a;
      if (l === null || x.b > l) l = x.b;
    });
    var t = st + br + wa;
    return {
      st: st,
      pr: 0,
      wa: wa,
      wc: (S.groups || []).reduce(function (a, z) {
        return a + (z.dir === "down" && z.cap > 0 ? z.cap * 6e4 : 0);
      }, 0),
      br: br,
      gs: gs,
      tot: t,
      pct: t ? Math.round((st / t) * 100) : 0,
      n: n,
      lg: lg,
      f: f,
      l: l,
    };
  }

