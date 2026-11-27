  var ZK = {};
  ZK.RN = {
    day: "امروز",
    week: "این هفته",
    month: "این ماه",
    year: "امسال",
    last7: "۷ روز اخیر",
    last30: "۳۰ روز اخیر",
    all: "کل",
  };
  // ── ابزارهای عمومی: رقم فارسی و escape متن ──
  ZK.fa = function (n) {
    return String(n).replace(/\d/g, function (d) {
      return "۰۱۲۳۴۵۶۷۸۹"[d];
    });
  };
  ZK.esc = function (s) {
    return String(s).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  };
