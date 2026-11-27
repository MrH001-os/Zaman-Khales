  // نیمه‌شبِ روزِ d (ms)
  function mid(d) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  }
  /* [a,b) in ms for a named range around `now` */
  ZK.range = function (kind, now) {
    var d = new Date(now),
      p = ZK.jp(d),
      s;
    switch (kind) {
      case "day":
        return [mid(d), mid(ZK.add(d, 1))];
      case "week":
        s = ZK.add(d, -ZK.wd(d));
        return [mid(s), mid(ZK.add(s, 7))];
      case "month":
        s = ZK.mstart(p.year, p.month);
        return [mid(s), mid(ZK.add(s, ZK.mlen(p.year, p.month)))];
      case "year":
        return [mid(ZK.ny(p.year)), mid(ZK.ny(p.year + 1))];
      case "last7":
        return [mid(ZK.add(d, -6)), mid(ZK.add(d, 1))];
      case "last30":
        return [mid(ZK.add(d, -29)), mid(ZK.add(d, 1))];
      default:
        return [0, 8.64e15];
    }
  };
  // هم‌پوشانیِ دو بازه (ms)؛ پایه‌ی بیشترِ محاسبه‌های زمان
  function ov(x0, x1, a, b) {
    return Math.max(0, Math.min(x1, b) - Math.max(x0, a));
  }
  /* work time (ms) inside [a,b), optionally only one group / one subgroup.
     زیرگروهِ هر بازه: اگه موقعِ کار انتخاب شده باشه روی خودِ بازه (seg.sub / cur.sub) ثبت می‌شه،
     پس بازه‌ی در حال اجرا هم همون لحظه به زیرگروهش حساب می‌شه. بازه‌ی بی‌زیرگروه (قدیمی، یا انتخاب‌نشده)
     به زیرگروهِ جلسه برمی‌گرده که بعد از پایان نام‌گذاری می‌شه.
     `fid` (بلوک منعطف) روی خودِ segها و cur ثبت می‌شه، پس بازه‌ی در حال اجرا هم حساب می‌شه. */
  ZK.workIn = function (st, a, b, now, group, sub, fid) {
    var subOf = {},
      dm = {},
      ms = 0;
    (st.groups || []).forEach(function (z) {
      dm[z.n] = z.dir || "up";
    });
    (st.sessions || []).forEach(function (s) {
      subOf[s.id] = s.sub || "";
    });
    (st.segs || []).forEach(function (x) {
      if (
        x.t !== "w" ||
        (group && x.g !== group) ||
        (!group && (dm[x.g] || "up") !== "up") ||
        (sub && (x.sub != null ? x.sub : subOf[x.sid]) !== sub) ||
        (fid && x.fid !== fid)
      )
        return;
      ms += ov(x.a, x.b, a, b);
    });
    var c = st.cur;
    if (c && c.t === "w" && (group ? c.g === group : (dm[c.g] || "up") === "up") && (!sub || c.sub === sub) && (!fid || c.fid === fid))
      ms += ov(c.a, now, a, b);
    return ms;
  };
  // نوعِ گروه: "up" کارِ مثبت (پیش‌فرض) | "neutral" مثل خواب، کار حساب نمی‌شه | "down" کمتر بهتره (فیلم، ول‌گردی).
  // st.groups[i] = {n, c, dir?, cap?}؛ cap = سقف روزانه به دقیقه (فقط برای down)
  ZK.gdir = function (st, g) {
    var x = (st.groups || []).filter(function (z) { return z.n === g; })[0];
    return (x && x.dir) || "up";
  };
  ZK.gcap = function (st, g) {
    var x = (st.groups || []).filter(function (z) { return z.n === g; })[0];
    return x && x.cap > 0 ? x.cap : 0;
  };
