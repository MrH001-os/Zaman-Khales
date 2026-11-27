  /* ───── برنامه‌ریزی مجدد عادات ناموفق ─────
   عادت‌های ساعت‌دارِ امروز که از تلورانسبشان گذشته و وضعیتشان fail است، به «اولین
   فرصت» (now) و بعد پشت سر هم با ۱۰ دقیقه فاصله منتقل می‌شوند تا روی هم
   نیفتند. مدت قبلی حفظ می‌شود. فقط همان روز — عادت‌های روزهای دیگر دست
   نخورده. id ثابت می‌ماند تا ZK.streak آن را pending ببیند و رد کند (استریک
   نمی‌شکند)؛ segs[] هم تاریخچه واقعی‌اند و دست نمی‌خورند. */
ZK.rescheduleFailed = function (st, now) {
  var today = ZK.key(new Date(now));
  var GAP = 10 * 6e4; // ۱۰ دقیقه فاصله بین عادت‌ها
  var failed = (st.tasks || []).filter(function (t) {
    if (t.kind !== "habit") return false;
    if (t.day !== today) return false;
    return ZK.habit(st, t, now).state === "fail";
  }).sort(function (a, b) { return a.start - b.start; });
  var changed = [];
  var cursor = now;
  failed.forEach(function (t) {
    var dur = t.end - t.start;
    if (t.origStart == null) {
      t.origStart = t.start;
      t.origEnd = t.end;
    }
    t.moved = (t.moved || 0) + 1;
    t.start = cursor;
    t.end = cursor + dur;
    changed.push(t.id);
    cursor = t.end + GAP;
  });
  return changed;
};
