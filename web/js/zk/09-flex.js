/* ───── بلوک‌ها و عادت‌های منعطف (بدون ساعت مشخص) ─────
     st.flex = قاعده‌ها: {id, label, type:"block"|"habit", group, color, count, len(دقیقه), days[۷], from, until, by}
       - id بین نسخه‌های یک قاعده ثابته؛ ویرایش، نسخه‌ی قبلی رو با until می‌بنده و نسخه‌ی تازه از امروز می‌سازه
         (تاریخچه و استریک عوض نمی‌شن، و کار ثبت‌شده با همون fid هم گم نمی‌شه).
       - by = «ترجیحاً قبل از ساعت» (HH:MM، اختیاری)؛ فقط برای یادآوره، چیزی رو مجبور نمی‌کنه.
     st.flexDone = {"<id>|<روز>": 1}: ✓ دستیِ عادت‌ها. پیشرفت بلوک‌ها از کارِ واقعی (segها با fid) در میاد. */
  ZK.flexFor = function (st, dayKey) {
    var w = ZK.wd(new Date(dayKey + "T12:00")), best = {};
    (st.flex || []).forEach(function (f) {
      if (f.from && dayKey < f.from) return;
      if (f.until && dayKey > f.until) return;
      if (!(f.days && f.days[w])) return;
      if (!best[f.id] || (f.from || "") >= (best[f.id].from || "")) best[f.id] = f;
    });
    return Object.keys(best).map(function (k) { return best[k]; });
  };
  // گروه، هدفِ زمانی و کلیدِ «انجام‌شد» یک قاعده
  ZK.flexGroup = function (f) { return String(f.group || f.label || "").trim(); };
  ZK.flexTarget = function (f) {
    return f.type === "habit" ? 0 : Math.max(1, f.count || 1) * Math.max(1, f.len || 60) * 6e4;
  };
  ZK.flexDoneKey = function (f, dayKey) { return f.id + "|" + dayKey; };
  /* کار واقعیِ این بلوک در یک روز (ms)، فقط بازه‌هایی که از خودِ بلوک شروع شدن */
  ZK.flexWork = function (st, f, dayKey, now) {
    var d = new Date(dayKey + "T12:00");
    return ZK.workIn(st, mid(d), mid(ZK.add(d, 1)), now, null, null, f.id);
  };
  /* {type, done, frac, work, target, blocks, count}: بلوک i وقتی تموم می‌شه که کار روز ≥ i×طول بشه */
  ZK.flexInfo = function (st, f, dayKey, now) {
    if (f.type === "habit") {
      var ok = !!(st.flexDone && st.flexDone[ZK.flexDoneKey(f, dayKey)]);
      return { type: "habit", done: ok, frac: ok ? 1 : 0, work: 0, target: 0, blocks: ok ? 1 : 0, count: 1 };
    }
    var tg = ZK.flexTarget(f),
      w = ZK.flexWork(st, f, dayKey, now),
      L = Math.max(1, f.len || 60) * 6e4,
      c = Math.max(1, f.count || 1);
    return { type: "block", done: w >= tg, frac: Math.min(1, w / tg), work: w, target: tg, blocks: Math.min(c, Math.floor(w / L)), count: c };
  };
  // فقط درصد پیشرفتِ بلوک یا عادت
  ZK.flexFrac = function (st, f, dayKey, now) { return ZK.flexInfo(st, f, dayKey, now).frac; };
  /* استریک: روزهای متوالیِ موفق. روزهایی که قاعده برقرار نیست رد می‌شن؛
     امروزِ هنوز ناتموم رد می‌شه (نه می‌شکنه، نه می‌شمره)؛ اولین روز گذشته‌ی ناتموم استریک رو می‌شکنه. */
  ZK.flexStreak = function (st, f, now) {
    var mine = { flex: (st.flex || []).filter(function (x) { return x.id === f.id; }), flexDone: st.flexDone },
      today = ZK.key(new Date(now)),
      first = null,
      n = 0,
      i = 0,
      d = new Date(today + "T12:00");
    mine.flex.forEach(function (x) { if (x.from && (first === null || x.from < first)) first = x.from; });
    if (first === null) return 0;
    for (; i < 3660 && ZK.key(d) >= first; i++, d = ZK.add(d, -1)) {
      var k = ZK.key(d),
        act = ZK.flexFor(mine, k);
      if (!act.length) continue;
      if (ZK.flexInfo(st, act[0], k, now).done) n++;
      else if (k !== today) break;
    }
    return n;
  };
