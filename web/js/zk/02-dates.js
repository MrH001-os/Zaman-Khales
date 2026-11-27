  var PF = new Intl.DateTimeFormat("en-u-ca-persian", {
    year: "numeric",
    month: "numeric",
    day: "numeric",
  });
  // تاریخ میلادی ← {year, month, day} شمسی
  ZK.jp = function (d) {
    var o = {};
    PF.formatToParts(d).forEach(function (p) {
      if (p.type !== "literal") o[p.type] = parseInt(p.value, 10);
    });
    return o;
  };
  // جابه‌جایی تاریخ به اندازه‌ی n روز (ساعت ۱۲، تا تغییر ساعت تابستانی خرابش نکند)
  ZK.add = function (d, n) {
    return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
  };
  // تاریخ ← کلید روز «YYYY-MM-DD»
  ZK.key = function (d) {
    return (
      d.getFullYear() +
      "-" +
      ("0" + (d.getMonth() + 1)).slice(-2) +
      "-" +
      ("0" + d.getDate()).slice(-2)
    );
  };
  // روز هفته با شنبه = ۰
  ZK.wd = function (d) {
    return (d.getDay() + 1) % 7;
  };
  // روز اول فروردینِ سال شمسیِ y
  ZK.ny = function (y) {
    var d = new Date(y + 621, 2, 17, 12);
    for (var i = 0; i < 8; i++) {
      var p = ZK.jp(d);
      if (p.month === 1 && p.day === 1) return d;
      d = ZK.add(d, 1);
    }
    return d;
  };
  // شروع و طول ماه شمسی (اسفند از اختلاف دو نوروز حساب می‌شه، پس کبیسه خودکار درسته)
  ZK.mstart = function (y, m) {
    return ZK.add(ZK.ny(y), m <= 6 ? (m - 1) * 31 : 186 + (m - 7) * 30);
  };
  ZK.mlen = function (y, m) {
    return m <= 6
      ? 31
      : m <= 11
        ? 30
        : Math.round((ZK.ny(y + 1) - ZK.ny(y)) / 864e5) - 336;
  };
  // مدت (ms) ← «ساعت:دقیقه» فارسی، مثل ۲:۳۰
  ZK.hm = function (ms) {
    var m = Math.round(ms / 6e4);
    return ZK.fa(Math.floor(m / 60)) + ":" + ZK.fa(("0" + (m % 60)).slice(-2));
  };
