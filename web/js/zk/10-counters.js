  /* ───── تسک غیرزمانی (مقدارمحور) ─────
     st.counters = [{id, type:"counter", label, unit, target, from, until, color, note}]
       - مثلاً «۷۰ صفحه از کتاب» در بازه‌ی from..until (کلید روز «YYYY-MM-DD»).
     st.counts = {"<id>|<روز>": n}: مقدارِ ثبت‌شده در هر روز (n=۰ حذف می‌شه).
     پیشرفت از جمعِ ثبت‌های همین بازه در میاد؛ ساعت و تایمر ندارن و وارد دایره‌ها و درصدِ تسک‌ها نمی‌شن. */
  ZK.counterFor = function (st, dayKey) {
    return (st.counters || []).filter(function (c) {
      return (!c.from || dayKey >= c.from) && (!c.until || dayKey <= c.until);
    });
  };
  ZK.counterKey = function (c, dayKey) { return c.id + "|" + dayKey; };
  // عدد را گرد می‌کند (حداکثر دو رقم اعشار) و فارسی می‌نویسد
  ZK.num = function (n) { return ZK.fa(Math.round((+n || 0) * 100) / 100); };
  /* {total, today, target, left, frac, done, daysLeft, quota, quotaMet}
     quota = سهمیه‌ی امروز: آنچه تا قبل از امروز مونده، تقسیم بر روزهای باقی‌مانده (با امروز) */
  ZK.counterInfo = function (st, c, dayKey) {
    var counts = st.counts || {}, pre = c.id + "|", total = 0, today = 0;
    Object.keys(counts).forEach(function (k) {
      if (k.indexOf(pre) !== 0) return;
      var d = k.slice(pre.length), n = +counts[k] || 0;
      if ((c.from && d < c.from) || (c.until && d > c.until)) return;
      total += n;
      if (d === dayKey) today = n;
    });
    var target = Math.max(1, +c.target || 1),
      daysLeft = 1;
    if (c.until) {
      var a = new Date(dayKey + "T12:00"), b = new Date(c.until + "T12:00");
      daysLeft = Math.max(1, Math.round((b - a) / 864e5) + 1);
    }
    var quota = Math.max(0, Math.ceil((target - (total - today)) / daysLeft));
    /* عقب/جلوبودن نسبت به برنامه‌ی خطی: مجموعِ تا پایان دیروز منهای سهمِ ایده‌آل تا پایان دیروز.
       lead>0 جلوتر (گردشده به پایین)، lead<0 عقب‌تر (گردشده به بالا)، ۰ = طبق برنامه */
    var lead = 0;
    if (c.from && c.until && c.until >= c.from) {
      var f0 = new Date(c.from + "T12:00"),
        u0 = new Date(c.until + "T12:00"),
        d0 = new Date(dayKey + "T12:00"),
        span = Math.round((u0 - f0) / 864e5) + 1,
        gone = Math.max(0, Math.min(span, Math.round((d0 - f0) / 864e5))),
        diff = total - today - (target * gone) / span;
      lead = diff > 0 ? Math.floor(diff + 1e-9) : -Math.ceil(-diff - 1e-9);
    }
    return {
      lead: lead,
      total: total, today: today, target: target,
      left: Math.max(0, target - total),
      frac: Math.min(1, total / target),
      done: total >= target,
      daysLeft: daysLeft, quota: quota, quotaMet: today >= quota,
    };
  };
  // ثبتِ مقدارِ یک روز (جایگزین مقدار قبلی)؛ مقدارِ نهایی را برمی‌گرداند
  ZK.counterSet = function (st, c, dayKey, n) {
    st.counts = st.counts || {};
    n = Math.max(0, Math.round((+n || 0) * 100) / 100);
    var k = ZK.counterKey(c, dayKey);
    if (n > 0) st.counts[k] = n;
    else delete st.counts[k];
    return n;
  };
