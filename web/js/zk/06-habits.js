  // فقط «تسک»ها در درصدها حساب می‌شن، نه رویداد و عادت
  ZK.isTask = function (t) { return !t.kind || t.kind === "task"; };
  /* عادت ثابت (مثل خواب): موفقیت یعنی «دیرنکردن»، نه پوشش ساعت‌ها.
     شکست: شروع دیرتر از تلورانس، پایان دیرتر از تلورانس، یا مجموع کار کمتر از ۸۰٪ برنامه.
     زودتر شروع‌کردن یا تموم‌کردن مشکلی نداره.
     state: pending (هنوز زوده) | ongoing (داره انجام می‌شه) | ok | fail */
  ZK.habit = function (st, t, now) {
    var H = 36e5, g = ZK.tGroup(t), tol = (t.tol == null ? 30 : t.tol) * 6e4,
      w0 = t.start - 3 * H, w1 = t.end + 6 * H, plan = t.end - t.start,
      first = null, last = null, tot = 0,
      list = (st.segs || []).filter(function (x) { return x.t === "w" && x.g === g; });
    if (st.cur && st.cur.t === "w" && st.cur.g === g) list = list.concat([{ a: st.cur.a, b: now }]);
    list.forEach(function (x) {
      if (x.b <= w0 || x.a >= w1) return;
      var a = Math.max(x.a, w0), b = Math.min(x.b, w1);
      tot += b - a;
      first = first === null ? a : Math.min(first, a);
      last = last === null ? b : Math.max(last, b);
    });
    var R = { state: "pending", why: "", got: tot, plan: plan };
    if (first === null) {
      if (now > t.start + tol) { R.state = "fail"; R.why = "start"; }
      return R;
    }
    if (first - t.start > tol) { R.state = "fail"; R.why = "start"; return R; }
    if (now <= t.end + tol) { R.state = "ongoing"; return R; }
    if (last - t.end > tol) { R.state = "fail"; R.why = "end"; }
    else if (tot < 0.8 * plan) { R.state = "fail"; R.why = "short"; }
    else R.state = "ok";
    return R;
  };
  /* استریک: روزهای متوالیِ موفق (آخرین روزها اول؛ روز هنوز تموم‌نشده رد می‌شه) */
  ZK.streak = function (st, t0, now) {
    var list = (st.tasks || []).filter(function (x) {
      return x.kind === "habit" && x.label === t0.label && x.start <= now;
    }).sort(function (a, b) { return b.start - a.start; }), n = 0;
    for (var i = 0; i < list.length; i++) {
      var s = ZK.habit(st, list[i], now).state;
      if (s === "pending" || s === "ongoing") continue;
      if (s !== "ok") break;
      n++;
    }
    return n;
  };
  /* ظرفیت روز (ms) = ۲۴ ساعت منهای خواب برنامه‌ریزی‌شده؛ بدون عادتِ خواب ۸ ساعت فرض می‌شه */
  ZK.capacity = function (st, dayKey) {
    var plan = (st.tasks || []).filter(function (t) { return t.kind === "habit" && t.sleep && t.day === dayKey; })
      .reduce(function (n, t) { return n + (t.end - t.start); }, 0);
    return 864e5 - (plan || 8 * 36e5);
  };
