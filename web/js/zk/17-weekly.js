  /* ───── تحلیل هفتگیِ هدف‌های ددلاین‌دار ─────
     هفته = شنبه تا جمعه. سهمیه‌ی روزانه فقط راهنماست؛ معیارِ اصلی «سهمِ هفته» است: اگر تا آخرِ هفته انجام شد، مشکلی نیست.
     سهمِ هفته برای هر متریکِ هدف‌دار = (باقی‌مانده‌ی اولِ هفته) ÷ (روزهای باقی‌مانده تا ددلاین از اولِ هفته) × (روزهای این هفته از هدف).
     پس کمبودِ یک هفته خودکار به سهمِ هفته‌های بعد می‌رود (مثل سهمیه‌ی روزانه، ولی با پنجره‌ی هفتگی).
     ورودی‌ها: st (مثل goalPlan)، gl (هدفِ ددلاین‌دار)، now (ms). خروجی‌ها فقط داده‌اند، هیچ‌چیز تغییر نمی‌کند. */
  function dms(k) { return new Date(k + "T00:00:00").getTime(); }
  function dnext(k, n) { return ZK.key(ZK.add(new Date(k + "T12:00"), n)); }
  function dspan(a, b) { return Math.round((new Date(b + "T12:00") - new Date(a + "T12:00")) / 864e5); } // b − a (روز)
  // کلیدِ شنبه‌ی همان هفته‌ی روزِ k
  ZK.weekStart = function (k) {
    var d = new Date(k + "T12:00");
    return ZK.key(ZK.add(d, -ZK.wd(d)));
  };
  // مقدارِ انجام‌شده‌ی یک متریک در روزهای [k0, k1) (ساعتی: ms از تایمر، عددی: جمعِ ثبت‌ها)
  function wkDone(st, gl, m, k0, k1, now) {
    if (k0 < gl.start) k0 = gl.start;
    if (k1 > dnext(gl.deadline, 1)) k1 = dnext(gl.deadline, 1);
    if (k1 <= k0) return 0;
    if (m.type === "time") return ZK.workIn(st, dms(k0), dms(k1), now, gl.group, m.sub || m.name);
    var pre = ZK.metricKey(gl, m) + "|", c = st.counts || {}, sum = 0;
    Object.keys(c).forEach(function (key) {
      if (key.indexOf(pre) !== 0) return;
      var d = key.slice(pre.length);
      if (d >= k0 && d < k1) sum += +c[key] || 0;
    });
    return sum;
  }
  var WORST = { risk: 4, watch: 3, missed: 3, safe: 2, done: 1 };
  /* تحلیلِ یک هفته (wk = کلیدِ شنبه) از یک هدف؛ null اگر هفته با بازه‌ی هدف هم‌پوشانی ندارد.
     W = {key, a, b (اولین/آخرین روزِ هفته داخلِ هدف)، days، state: "past"|"current"|"future"، daysLeft (با امروز؛ فقط current)،
          metrics: [{id, name, type, unit, target, before, done, quota, rem, frac، فقط current: need, avg, status, total, proj}]،
          frac (میانگینِ فرآکشنِ هر متریک با سقفِ ۱)، status}
     status متریک: done | safe | watch | risk (هفته‌ی جاری)، done | missed (هفته‌ی گذشته).
     need = باقی‌مانده‌ی سهمِ هفته ÷ روزهای باقی‌مانده تا جمعه؛ avg = میانگینِ روزانه‌ی ۱۴ روزِ گذشته (null اگر هنوز سابقه‌ای نیست)؛
     proj = پیش‌بینیِ کسرِ انجام‌شده‌ی کل هدف تا ددلاین با همان میانگین (بدونِ سقف).
     daily=true: W.daily = [{key, future, vals: [انجام‌شده‌ی هر متریک در آن روز]، cum: کسرِ تجمعیِ سهمِ هفته (سقفِ ۱ برای هر متریک) یا null برای روزِ آینده}]. */
  ZK.goalWeek = function (st, gl, now, wk, daily) {
    var nk = ZK.key(new Date(now)),
      a = wk < gl.start ? gl.start : wk,
      b = dnext(wk, 6) > gl.deadline ? gl.deadline : dnext(wk, 6);
    if (a > b) return null;
    var H = 36e5,
      days = dspan(a, b) + 1,
      left0 = dspan(a, gl.deadline) + 1,
      state = nk > b ? "past" : nk < a ? "future" : "current",
      dEnd = dnext(b, 1),
      W = { key: wk, a: a, b: b, days: days, state: state, daysLeft: state === "current" ? dspan(nk, b) + 1 : 0, metrics: [], frac: null, status: "" },
      w0 = dnext(nk, -14) < gl.start ? gl.start : dnext(nk, -14),
      nAvg = dspan(w0, nk),
      dl = Math.max(1, dspan(nk, gl.deadline) + 1);
    ZK.goalMetrics(gl).forEach(function (m) {
      var tg = +m.target > 0 ? +m.target : 0;
      if (!tg) return;
      var time = m.type === "time",
        T = time ? tg * H : tg,
        before = wkDone(st, gl, m, gl.start, a, now),
        done = state === "future" ? 0 : wkDone(st, gl, m, a, dEnd, now),
        rem0 = Math.max(0, T - before),
        q = (rem0 * days) / left0;
      if (!time) q = Math.min(rem0, Math.ceil(q - 1e-9));
      var R = {
        id: m.id, name: m.name, type: time ? "time" : "count", unit: time ? "ساعت" : m.unit || "",
        target: T, before: before, done: done, quota: q, rem: Math.max(0, q - done), frac: q > 0 ? done / q : 1,
      };
      if (state === "current") {
        var avg = nAvg > 0 ? wkDone(st, gl, m, w0, nk, now) / nAvg : null,
          tod = wkDone(st, gl, m, nk, dnext(nk, 1), now);
        R.total = before + done;
        R.avg = avg;
        R.need = R.rem / W.daysLeft;
        R.proj = avg === null ? null : (R.total + avg * (dl - 1) + Math.max(0, avg - tod)) / T;
        R.status = R.rem <= 0 ? "done"
          : avg === null || avg <= 0 ? (W.daysLeft <= 1 ? "risk" : "watch")
          : R.need <= avg * 0.9 ? "safe"
          : R.need <= avg * 1.3 ? "watch" : "risk";
      } else if (state === "past") R.status = R.rem <= 0 ? "done" : "missed";
      W.metrics.push(R);
    });
    if (W.metrics.length) {
      W.frac = W.metrics.reduce(function (n, R) { return n + Math.min(1, R.frac); }, 0) / W.metrics.length;
      W.status = W.metrics.reduce(function (s, R) { return !R.status ? s : !s || WORST[R.status] > WORST[s] ? R.status : s; }, "");
      if (W.metrics.every(function (R) { return R.status === "done"; })) W.status = "done";
    }
    if (daily && state !== "future") {
      var cm = W.metrics.map(function () { return 0; });
      W.daily = [];
      for (var i = 0, k = a; k <= b; i++, k = dnext(k, 1)) {
        var fut = k > nk, vals = [], cum = null;
        if (!fut) {
          W.metrics.forEach(function (R, j) {
            var m = ZK.goalMetrics(gl).filter(function (x) { return x.id === R.id; })[0],
              v = wkDone(st, gl, m, k, dnext(k, 1), now);
            vals.push(v);
            cm[j] += v;
          });
          cum = W.metrics.length
            ? W.metrics.reduce(function (n, R, j) { return n + (R.quota > 0 ? Math.min(1, cm[j] / R.quota) : 1); }, 0) / W.metrics.length
            : null;
        }
        W.daily.push({ key: k, future: fut, vals: vals, cum: cum });
      }
    }
    return W;
  };
  /* همه‌ی هفته‌های گذشته و جاریِ یک هدف + مسیرِ کل.
     {weeks: [W...] (قدیمی ← جدید؛ آخری جاری یا آخرین هفته‌ی هدف)، total (شمارِ همه‌ی هفته‌های هدف، با آینده)، started، over،
      path: [{k, ideal, actual}] (کسرِ کل هدف در پایانِ هر هفته؛ actual = میانگینِ کسرِ متریک‌های هدف‌دار با سقفِ ۱)} */
  ZK.goalWeekly = function (st, gl, now) {
    var nk = ZK.key(new Date(now)),
      last = nk > gl.deadline ? gl.deadline : nk,
      out = { weeks: [], total: 0, started: nk >= gl.start, over: nk > gl.deadline, path: [] },
      spanAll = dspan(gl.start, gl.deadline) + 1;
    for (var k = ZK.weekStart(gl.start), e = ZK.weekStart(gl.deadline); k <= e; k = dnext(k, 7)) out.total++;
    if (!out.started) return out;
    out.path.push({ k: gl.start, ideal: 0, actual: 0 });
    for (var wk = ZK.weekStart(gl.start), le = ZK.weekStart(last); wk <= le; wk = dnext(wk, 7)) {
      var W = ZK.goalWeek(st, gl, now, wk);
      if (!W) continue;
      out.weeks.push(W);
      var end = W.b > last ? last : W.b;
      out.path.push({
        k: end, ideal: Math.min(1, (dspan(gl.start, end) + 1) / spanAll),
        actual: W.metrics.length ? W.metrics.reduce(function (n, R) { return n + Math.min(1, (R.before + R.done) / R.target); }, 0) / W.metrics.length : 0,
      });
    }
    return out;
  };
