  // طول خالص تسک = طول − استراحت‌های مجاز (حداقل ۱ دقیقه)
  ZK.tNet = function (t) {
    return Math.max(6e4, t.end - t.start - (t.bn || 0) * (t.bl || 0) * 6e4);
  };
       /* گروهی که این تسک فقط با کارِ اون کامل می‌شه */
  ZK.tGroup = function(t){ return String(t.group || t.label || '').trim(); };

       /* کار انجام‌شده برای این تسک: فقط بازه‌های کاریِ هم‌گروه، داخل پنجره‌ی تسک */
  ZK.taskWork = function(st, t, now){
  return ZK.workIn(st, t.start, t.end, now, t.anyGroup ? "" : ZK.tGroup(t));
  };
  /* share of a task done, capped at 100% (extra work is not counted) */
  ZK.frac = function (st, t, now) {
    return Math.min(1, ZK.taskWork(st, t, now) / ZK.tNet(t));
  };
  // پیشرفتِ مجموعِ چند تسک (میانگین وزنی)؛ هر تسک جدا سقف ۱۰۰٪ دارد
  function agg (st, list, now) {
    var n = 0,
      d = 0;
    list.forEach(function (t) {
      var net = ZK.tNet(t);
      n += Math.min(net, ZK.taskWork(st,t,now));
      d += net;
    });
    return d ? n / d : 0;
  } 
  ZK.agg = agg;
