  /* پالت مشترک همه‌ی صفحه‌ها: ۱۲ خانواده‌ی رنگی × ۵ طیف + ۸ خنثی (۶۸ رنگ، مات و بدون نئون) */
  ZK.FAMILIES = [
    ["قرمز", ["#ae4e4b", "#c55551", "#d4605c", "#cd7572", "#c88684"]],
    ["نارنجی", ["#955f40", "#b0663b", "#c86b35", "#c37d55", "#be8c6f"]],
    ["کهربایی", ["#836838", "#977232", "#a97c2d", "#b1873e", "#b49258"]],
    ["خردلی", ["#786c33", "#88792d", "#968428", "#9f8e38", "#a7984b"]],
    ["لیمویی", ["#5f7331", "#68822b", "#6f8e26", "#7b9836", "#86a148"]],
    ["سبز", ["#347a3a", "#2e8a36", "#289832", "#39a242", "#4caa54"]],
    ["سبز-آبی", ["#337861", "#2d8769", "#289570", "#389f7c", "#4ba788"]],
    ["فیروزه‌ای", ["#337678", "#2d8588", "#289195", "#389c9f", "#4ba4a7"]],
    ["آبی", ["#436f9c", "#3e7cba", "#4287cd", "#5e92c6", "#759bc1"]],
    ["نیلی", ["#5d64b9", "#6870cd", "#737cda", "#8188d3", "#8e93cc"]],
    ["بنفش", ["#8356b7", "#9261ca", "#9e6cd8", "#a47cd1", "#a88bcb"]],
    ["سرخابی", ["#a94989", "#c34b9b", "#d255a8", "#cc6ead", "#c781b0"]],
    ["خنثی", ["#4b5563", "#64707d", "#7a8794", "#6b6258", "#857a6d", "#9a8f81", "#5b6b7a", "#74808c"]],
  ];
  /* ترتیب انتخاب خودکار: اول طیف‌های میانی، و خانواده‌ها طوری پشت‌سرهم که رنگ‌های مجاور از هم دور باشن */
  ZK.PALETTE = (function () {
    var out = [], hues = [8, 0, 5, 10, 3, 7, 11, 1, 9, 6, 4, 2], tones = [2, 1, 3, 0, 4];
    tones.forEach(function (t) { hues.forEach(function (h) { out.push(ZK.FAMILIES[h][1][t]); }); });
    return out.concat(ZK.FAMILIES[12][1]);
  })();
  /* اولین رنگ پالت که هنوز توی «used» نیست (برای گروه جدید) */
  ZK.nextColor = function (used) {
    var u = {};
    (used || []).forEach(function (c) { u[String(c).toLowerCase()] = 1; });
    for (var i = 0; i < ZK.PALETTE.length; i++) if (!u[ZK.PALETTE[i]]) return ZK.PALETTE[i];
    return ZK.PALETTE[(used || []).length % ZK.PALETTE.length];
  };
  /* انتخاب‌گر رنگ: دایره‌های پالت (کلاس s و data-c) + یه ورودی رنگ دلخواه (کلاس cc) */
  ZK.swatches = function (sel) {
    sel = String(sel || "").toLowerCase();
    return '<div class="zkc">' + ZK.FAMILIES.map(function (f) {
      return f[1].map(function (c) {
        return '<button type="button" class="s' + (c === sel ? " on" : "") + '" style="background:' + c + '" data-c="' + c + '" title="' + f[0] + '"></button>';
      }).join("");
    }).join("") + '<input type="color" class="cc" title="رنگ دلخواه" value="' + (/^#[0-9a-f]{6}$/.test(sel) ? sel : "#3d7fd1") + '"></div>';
  };
  if (g.document && g.document.head) {
    var s2 = g.document.createElement("style");
    s2.textContent = ".zkc{display:flex;flex-wrap:wrap;gap:6px;margin:8px 0;max-width:100%}.zkc .s{width:22px;height:22px;border-radius:50%;padding:0;border:2px solid transparent;cursor:pointer}.zkc .s.on{border-color:var(--ink,#222);transform:scale(1.15)}.zkc .cc{width:26px;height:26px;padding:0;border:0;background:none;cursor:pointer}";
    g.document.head.appendChild(s2);
  }
