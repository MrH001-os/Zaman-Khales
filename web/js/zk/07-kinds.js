  // ── نوع‌های آیتم (تسک، رویداد، عادت، بلوک): فیلدها و اعتبارسنجی ──
  ZK.KINDS = [
    ["task", "تسک"],
    ["event", "رویداد (فقط نقطه‌ی تقویم)"],
    ["habit", "عادت ثابت (مثل خواب)"],
    ["fblock", "بلوک منعطف (بدون ساعت)"],
    ["fhabit", "عادت منعطف (بدون ساعت)"],
    ["counter", "تسک غیرزمانی (مقدارمحور: صفحه، مسئله، ...)"],
  ];
  ZK.isFlexKind = function (k) {
    return k === "fblock" || k === "fhabit";
  };
  /* نوعِ UI ← موجودیتِ ذخیره‌شده: قاعده‌ی flex کلید type دارد، تسک کلید kind. */
  ZK.kindOf = function (t) {
    if (!t) return "task";
    if (t.type === "counter") return "counter";
    if (t.type) return t.type === "habit" ? "fhabit" : "fblock";
    return t.kind || "task";
  };
  /* کدام گروهِ فیلد برای هر نوع دیده شود.
     نوعِ ناشناس مثل تسک رفتار می‌کند — هم‌راستا با kindOf، تا این دو هرگز
     واگرا نشوند (نوعِ ناشناس یعنی داده‌ی قدیمی یا اشتباه، نه فرمِ خالی). */
  ZK.kindFields = function (k) {
    if (ZK.KINDS.every(function (x) { return x[0] !== k; })) k = "task";
    var fx = ZK.isFlexKind(k),
      ct = k === "counter";
    return {
      time: !fx && !ct,
      blk: k === "fblock",
      brk: k === "task" || k === "fblock",
      hab: k === "habit",
      by: fx,
      wk: !fx && !ct,
      ctr: ct,
    };
  };
  /* اعتبارسنجیِ مشترک؛ پیام فارسی برمی‌گرداند یا null اگر درست باشد. */
  ZK.kindCheck = function (k, v) {
    if (!(v.label || "").trim()) return "اسم رو بنویس.";
    if (k === "counter") {
      if (!(v.target >= 1)) return "هدف عددی باید حداقل ۱ باشه.";
      if (!v.from || !v.until) return "تاریخ شروع و پایانِ بازه رو انتخاب کن.";
      if (v.until < v.from) return "پایانِ بازه نباید قبل از شروعش باشه.";
      return null;
    }
    if (ZK.isFlexKind(k)) {
      if (!(v.days || []).some(Boolean))
        return "حداقل یه روز هفته رو انتخاب کن.";
      if (k === "fblock") {
        if (!(v.count >= 1) || !(v.len >= 1))
          return "تعداد و طول بلوک باید حداقل ۱ باشه.";
        if ((v.bn || 0) * (v.bl || 0) >= v.count * v.len)
          return "مجموع استراحت‌های مجاز باید کمتر از کار بلوک باشه.";
      }
      return null;
    }
    if (!v.start || !v.end || v.start === v.end)
      return "ساعت شروع و پایان رو درست وارد کن.";
    var du = ZK.durMin(v.start, v.end);
    if ((v.bn || 0) * (v.bl || 0) >= du)
      return "مجموع استراحت‌های مجاز باید کمتر از طول تسک باشه.";
    return null;
  };
  /* "HH:MM" → دقیقه (قبل از شروع = فردا) */
  ZK.durMin = function (s, e) {
    var a = String(s).split(":"), b = String(e).split(":");
    return (+b[0] * 60 + +b[1] - (+a[0] * 60 + +a[1]) + 1440) % 1440;
  };
  /* ms → "HH:MM" بر پایه‌ی زمانِ محلی */
  ZK.clock = function (ms) {
    var d = new Date(ms);
    return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2);
  };
  /* ms → متنِ کوتاهِ فارسی: «۷ دقیقه» یا «۲ ساعت و ۱۰ دقیقه» */
  ZK.durTxt = function (ms) {
    // ms ممکن است NaN/undefined باشد (بازه‌ی نامعتبر در داده)؛ Math.max(0, NaN)
    // خودش NaN است، پس پیش از گردکردن باید نامعتبر را صفر کرد.
    var n = Number(ms);
    if (!isFinite(n) || n <= 0) return ZK.fa(0) + " دقیقه";
    var m = Math.round(n / 60000),
      h = Math.floor(m / 60),
      r = m % 60;
    if (!h) return ZK.fa(r) + " دقیقه";
    return ZK.fa(h) + " ساعت" + (r ? " و " + ZK.fa(r) + " دقیقه" : "");
  };
