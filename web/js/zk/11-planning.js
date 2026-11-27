  // ── چیدمان خودکار: تکه‌های روزانه‌ی هدف‌های ددلاین‌دار ──
  // نزدیک‌ترین شروعِ بدون هم‌پوشانی به want (یا null)؛ list = آیتم‌های دیگرِ همان روز {start, end}
  ZK.nearestFree = function (list, dur, want, lo, hi) {
    function ok(s) {
      return s >= lo && s + dur <= hi && list.every(function (x) { return s + dur <= x.start || s >= x.end; });
    }
    if (ok(want)) return want;
    var c = [lo];
    list.forEach(function (x) { c.push(x.end, x.start - dur); });
    c = c.filter(ok).sort(function (a, b) { return Math.abs(a - want) - Math.abs(b - want); });
    return c.length ? c[0] : null;
  };
  // پیشنهاد تکه‌های روز dayKey (تسک‌های جدید بدون id). فقط «سهمیه‌ی هنوز نچیده‌شده» رو می‌چینه، پس تکرارش چیزی اضافه نمی‌کنه.
  // تکه‌ها هم با هم و هم با بقیه‌ی آیتم‌های روز (رویداد، عادت، خواب، تسک) هم‌پوشانی ندارن؛ جای خالی کم بود، short = دقیقه‌ی چیده‌نشده (ms)
  ZK.planDay = function (st, dayKey, now, o) {
    o = o || {};
    var M = 6e4, H = 36e5, F = 5 * M, MAX = (o.max || 90) * M, MIN = (o.min || 20) * M, GAP = 5 * M,
      d0 = new Date(dayKey + "T00:00:00").getTime(), d1 = d0 + 864e5, today = dayKey === ZK.key(new Date(now)),
      future = dayKey > ZK.key(new Date(now)), /* روزِ آینده: سهمیه/تعهدِ همان روز، با کارِ انجام‌شده تا الانِ واقعی */
      at = today || future ? now : d0 + 12 * H, tasks = st.tasks || [],
      day = tasks.filter(function (x) { return x.start < d1 && x.end > d0; }),
      from = today ? Math.ceil((now + 5 * M) / F) * F : d0 + 8 * H, limit = d1 - 30 * M, out = [], short = 0, qs = [];
    tasks.forEach(function (x) {
      if (x.kind !== "habit" || !x.sleep) return;
      if (x.start >= d0 && x.start < d1) limit = Math.min(limit, x.start - 30 * M);
      if (!today && x.end > d0 && x.end <= d1) from = Math.max(from, x.end + 15 * M);
    });
    var busy = day.map(function (x) { return { start: x.start - GAP, end: x.end + GAP }; });
    (st.goals || []).filter(function (g) { return g.deadline && g.show !== false && dayKey >= g.start && dayKey <= g.deadline; })
      .sort(function (a, b) { return a.deadline < b.deadline ? -1 : 1; })
      .forEach(function (g) {
        var q = [];
        ZK.goalPlan(st, g, at, future ? dayKey : undefined).subjects.forEach(function (s) {
          var acc = 0;
          day.forEach(function (x) {
            if (x.goalId !== g.id || (x.subject || "") !== (s.name || "")) return;
            var len = x.end - x.start;
            acc += today && x.end <= now ? Math.min(len, ZK.taskWork(st, x, now)) : len;
          });
          var need = (s.plan == null ? s.quota : s.plan) - Math.max(s.worked == null ? s.today : s.worked, acc);
          if (need < 10 * M) return;
          var n = Math.ceil(need / MAX), len = Math.max(MIN, Math.round(need / n / F) * F);
          for (var i = 0; i < n; i++) q.push({ g: g, s: s, len: len });
        });
        qs.push(q);
      });
    for (var more = true; more; ) {
      more = false;
      qs.forEach(function (q) {
        var p = q.shift();
        if (!p) return;
        more = true;
        var len = p.len, pos = null;
        function find() { /* اول داخلِ بازه‌ی کلیِ تعهد (صبح/ظهر/عصر/شب)، بعد هر جای خالی */
          var w = ZK.slotRange(p.s.slot, dayKey), r = null;
          if (w) {
            var lo = Math.max(from, w[0]), hi = Math.min(limit, w[1]);
            if (hi - lo >= len) r = ZK.nearestFree(busy, len, lo, lo, hi);
          }
          return r === null ? ZK.nearestFree(busy, len, from, from, limit) : r;
        }
        pos = find();
        if (pos === null && len > MIN) {
          len = Math.max(MIN, Math.floor(len / 2 / F) * F);
          pos = find();
        }
        if (pos === null) { short += p.len; return; }
        short += p.len - len;
        busy.push({ start: pos - GAP, end: pos + len + GAP });
        out.push({ kind: "task", label: p.s.name || p.g.name, note: p.g.name, group: p.g.group || "", anyGroup: !p.g.group,
          color: p.g.color, day: dayKey, start: pos, end: pos + len, bn: 0, bl: 0, goalId: p.g.id, subject: p.s.name || "", auto: true });
      });
    }
    return { pieces: out, short: short };
  };
