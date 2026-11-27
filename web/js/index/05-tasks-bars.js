  /* ---- tasks ---- */
  var COLORS = [
    ["#e0524f", "قرمز"],
    ["#3d7fd1", "آبی"],
    ["#d1569f", "صورتی"],
    ["#d4b119", "زرد"],
    ["#4f9d5c", "سبز"],
    ["#5b7290", "خاکستری‌آبی"],
  ];
  var selColor = COLORS[0][0];
  // هم‌پوشانی دو بازه
  function ovl(a1, b1, a2, b2) {
    return Math.max(0, Math.min(b1, b2) - Math.max(a1, a2));
  }
  // همه‌ی بازه‌های کار، با بازه‌ی در حال اجرا
  function allWorkSegs() {
    var out = [];
    S.segs.forEach(function (g) {
      if (g.t === "w") out.push(g);
    });
    if (S.cur && S.cur.t === "w")
      out.push({ t: S.cur.t, a: S.cur.a, b: Date.now() });
    return out;
  }
  function taskWork(t) {
    return Math.min(ZK.taskWork(S, t, Date.now()), t.end - t.start);
  }
  // تسک‌هایی که با روز k هم‌پوشانی دارن
  function dayTasks(k) {
    var s = dayStart(k),
      e = s + 24 * H;
    return S.tasks
      .filter(function (t) {
        return t.start < e && t.end > s;
      })
      .sort(function (a, b) {
        return a.start - b.start;
      });
  }
  // برنامه‌ریزی‌شده در برابر انجام‌شده برای تسک‌های همین روز
  function dayTaskStats(k) {
    var now = Date.now(),
      list = S.tasks.filter(function (t) {
        return ZK.isTask(t) && t.day === k;
      }),
      planned = 0,
      done = 0;
    list.forEach(function (t) {
      planned += tNet(t);
      done += Math.min(tNet(t), ZK.taskWork(S, t, now));
    });
    return {
      n: list.length,
      planned: planned,
      done: done,
      pct: list.length ? Math.round(ZK.agg(S, list, now) * 100) : null,
    };
  }

  /* ---- dials ---- */
  function pol(r, deg) {
    var a = ((deg - 90) * Math.PI) / 180;
    return [100 + r * Math.cos(a), 100 + r * Math.sin(a)];
  }
  // مسیر SVG یک کمان از زاویه‌ی d0 تا d1
  function arc(r, d0, d1, mn) {
    var m = mn == null ? 0.9 : mn;
    if (d1 - d0 < m) d1 = d0 + m;
    if (d1 - d0 > 359.5) d1 = d0 + 359.5;
    var a = pol(r, d0),
      b = pol(r, d1);
    return (
      "M" +
      a[0].toFixed(2) +
      " " +
      a[1].toFixed(2) +
      "A" +
      r +
      " " +
      r +
      " 0 " +
      (d1 - d0 > 180 ? 1 : 0) +
      " 1 " +
      b[0].toFixed(2) +
      " " +
      b[1].toFixed(2)
    );
  }
  /* ---- نوار تسک/رویداد/عادت دور ساعت ----
     نوار دقیقاً به اندازه‌ی زمانِ تسک است (دو سرِ صاف، بدون هاله و بدون زائده)،
     پس دو تسکِ پشت‌سرهم حتی با یک دقیقه فاصله روی هم نمی‌افتند.
     نوع هر آیتم فقط با سبکِ خط مشخص می‌شود (ضخامت و خط‌چین)؛ نوعِ ناشناس مثل تسک است. */
  var BAR_KINDS = {
    task: { w: 2.2, dash: "", name: "تسک" },
    event: { w: 1.6, dash: "4 2.6", name: "رویداد" },
    habit: { w: 2.2, dash: "10 1.8", name: "عادت" },
  };
  var BAR_FALLBACK = { w: 2, dash: "" };
  var SHAPE_GLYPH = { task: "▪", event: "✦", habit: "➤" }; // فقط برای tooltip
  var BAR_DIM = 0.4; // شفافیتِ بخشِ انجام‌نشده؛ بخشِ انجام‌شده با ۱۰۰٪ روشن می‌شود
  var BASE_R = 99,
    LANE_GAP = 9.5;
  function kindOf(t) {
    return t.kind || "task";
  }
  function barKind(t) {
    return BAR_KINDS[kindOf(t)] || BAR_FALLBACK;
  }
  function kindGlyph(t) {
    return SHAPE_GLYPH[kindOf(t)] || "▪";
  }
  /* رنگ پررنگ‌تر: اشباع بالاتر و روشنایی میانه تا روی روشن و تیره هر دو دیده بشه */
  function vivid(c) {
    var m = /^#([0-9a-f]{6})$/i.exec(String(c || ""));
    if (!m) return c || "var(--idle)";
    var n = parseInt(m[1], 16),
      r = ((n >> 16) & 255) / 255,
      g = ((n >> 8) & 255) / 255,
      b = (n & 255) / 255,
      mx = Math.max(r, g, b),
      mn = Math.min(r, g, b),
      l = (mx + mn) / 2,
      d = mx - mn,
      h = 0,
      sat = 0;
    if (d) {
      sat = d / (1 - Math.abs(2 * l - 1));
      if (mx === r) h = ((g - b) / d) % 6;
      else if (mx === g) h = (b - r) / d + 2;
      else h = (r - g) / d + 4;
      h *= 60;
      if (h < 0) h += 360;
      sat = Math.min(1, sat * 1.35 + 0.15);
    }
    l = Math.min(0.56, Math.max(0.42, l));
    return "hsl(" + Math.round(h) + "," + Math.round(sat * 100) + "%," + Math.round(l * 100) + "%)";
  }
  /* لایه‌بندی: تسک‌های هم‌پوشان (با ۶ دقیقه فاصله‌ی ایمنی) می‌رن لایه‌ی بعدی.
     برای کل روز حساب می‌شه، پس ساعت AM و PM لایه‌ی یکسان دارن. */
  function taskLanes(k) {
    var ds = dayStart(k),
      de = ds + 24 * H,
      GAP = 0,
      ends = [],
      items = [];
    dayTasks(k).forEach(function (t) {
      var a = Math.max(t.start, ds),
        b = Math.min(t.end, de);
      if (b > a) items.push({ t: t, a: a, b: b, lane: 0 });
    });
    items.sort(function (x, y) {
      return x.a - y.a || y.b - x.b;
    });
    items.forEach(function (o) {
      var i = 0;
      while (i < ends.length && ends[i] + GAP > o.a) i++; // پایانِ لایه ≤ شروعِ تسک یعنی آزاد
      o.lane = i;
      ends[i] = o.b;
    });
    return { items: items, n: ends.length };
  }
  /* بازه‌های کارِ انجام‌شده برای تسک x داخل [a,b] — همان منطقِ ZK.workIn (هم‌گروه، گروه‌های «بالا‌شمار»،
     و بازه‌ی در حال اجرا). برای روشن‌کردنِ بخشِ انجام‌شده‌ی نوار. */
  function taskWorkSegs(x, a, b) {
    var grp = x.anyGroup ? "" : ZK.tGroup(x),
      dm = {},
      out = [],
      all = (S.segs || []).slice();
    (S.groups || []).forEach(function (z) {
      dm[z.n] = z.dir || "up";
    });
    if (S.cur && S.cur.t === "w") all.push({ t: "w", a: S.cur.a, b: Date.now(), g: S.cur.g });
    all.forEach(function (g) {
      if (g.t !== "w") return;
      if (grp ? g.g !== grp : (dm[g.g] || "up") !== "up") return;
      var p = Math.max(g.a, a),
        q = Math.min(g.b, b);
      if (q > p) out.push([p, q]);
    });
    return out;
  }
