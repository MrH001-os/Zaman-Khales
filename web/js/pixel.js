/* زمان خالص: پیکسل‌آرتِ کنار تایمر (نسخه‌ی ۳).
   - بوم دینامیکه: ارتفاع ثابت ۴۸ پیکسل، عرض = هرچقدر جا باشه (تا دکمه‌ها). صحنه‌ی اصلیِ ۶۴ پیکسلی وسطِ اتاقه
     و دو طرفش با وسایل پر می‌شه (قفسه، پنجره، شومینه، مبل، چراغ‌های رشته‌ای و ...)
   - همه‌چیز با کد کشیده می‌شه: بلوک‌های سایه‌دار، خط دورِ خودکار، دیوارِ سایه‌دار با دیترینگ، کفِ تخته‌ای، نور و ویگنت؛ هیچ فایل بیرونی لازم نیست
   - پنجره آسمونِ واقعی رو نشون می‌ده (روز، غروب، سحر، شب) از روی ساعتِ سیستم
   - یه گربه گاهی توی اتاق می‌چرخه، می‌شینه و می‌خوابه
   - اندازه‌ی نمایش با CSS متغیر --pxz (ضریب بزرگ‌کردن، پیش‌فرض ۲) عوض می‌شه
   - رنگ لباس‌ها از رنگ‌های تم میاد (--study / --prj / --brk)
   - ZKPixel.pick(S) حالت رو از روی وضعیت (S.cur و گروه) انتخاب می‌کنه؛ جدول RULES همین پایینه
   - با «کاهش حرکت» سیستم فقط یه فریم ثابت می‌کشه، توی تب پنهان می‌ایسته و حالت کم‌مصرفِ theme.js (zk.fxlite) نرخ فریم رو نصف می‌کنه
   - نسخه‌ی ۳٫۱: حلقه با requestAnimationFrame و ۱۵ فریم در ثانیه (۸ در حالت کم‌مصرف). هر صحنه (f, T, ff) می‌گیره:
     f = شمارنده‌ی کُندِ قدیمی (۵ در ثانیه)، T = ثانیه از شروع صحنه، ff = f اعشاری. صحنه‌های «نوشتن» و «استراحت»
     با T و کی‌فریم‌های نرم (ease) کشیده می‌شن؛ بازوها با IK دو‌تکه‌ای حرکت می‌کنن */
(function () {
  "use strict";
  var root = document.getElementById("pxs"),
    cv = root && root.querySelector("canvas");
  if (!cv) return;
  var SW = 64, H = 48, MAXW = 480, W = SW, OX = 0, ZS = 2,
    cx = cv.getContext("2d", { willReadFrequently: true }),
    f = 0, T = 0, FF = 0, FPS = 15, cur = "idle", raf = 0, last = 0, t0 = 0, P = {}, QB = [], QA = [];

  /* ───── جدول گروه ← حالت (اولین تطبیق برنده‌ست؛ اسم گروه با regex چک می‌شه) ───── */
  var RULES = [
    [/خواب/, "sleep"],
    [/ما\s*بین/, "mabein"],
    [/شل\s*و\s*ول/, "shel"],
    [/خیال/, "khial"],
    [/سوشال|social/i, "social"],
    [/کتاب|مطالعه/, "read"],
    [/رهایی|ذهن\s*آزاد|نوشتن/, "write"],
    [/درس|زیست|فیزیک|شیمی|ریاضی|زمین|دینی|فارسی|عربی|اجتماع|سلامت/, "study"],
  ];
  var LABEL = {
    idle: "آماده", rest: "استراحت", read: "کتاب‌خوانی", write: "نوشتن", study: "درس‌خوندن",
    sleep: "خواب", mabein: "ما بین گروه", shel: "شل و ول", khial: "خیال‌بافی", social: "سوشال",
  };
  function norm(s) {
    return String(s || "").replace(/ي/g, "ی").replace(/ك/g, "ک").replace(/[‌‏]/g, " ");
  }
  function pick(S) {
    if (!S || !S.cur) return "idle";
    if (S.cur.t === "b") return "rest";
    var g = norm(S.cur.g);
    for (var i = 0; i < RULES.length; i++) if (RULES[i][0].test(g)) return RULES[i][1];
    /* گروهی که توی جدول نیست: منفی‌ها شل‌وول، بقیه کار پشت میز */
    var dir = "";
    try { dir = window.ZK && ZK.gdir ? ZK.gdir(S, S.cur.g) : ""; } catch (e) {}
    return dir === "down" ? "shel" : "write";
  }

  /* ───── رنگ ───── */
  function rgb(c) {
    var m = /^#([0-9a-f]{6})$/i.exec(c || "");
    if (!m) return [136, 136, 150];
    var n = parseInt(m[1], 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }
  function hx(a) {
    return "#" + a.map(function (v) { v = Math.max(0, Math.min(255, Math.round(v))); return (v < 16 ? "0" : "") + v.toString(16); }).join("");
  }
  function mx(a, b, t) {
    var x = rgb(a), y = rgb(b);
    return hx([x[0] + (y[0] - x[0]) * t, x[1] + (y[1] - x[1]) * t, x[2] + (y[2] - x[2]) * t]);
  }
  function L(c, t) { return mx(c, "#fff3d6", t == null ? 0.25 : t); }  /* روشن‌تر، با رنگ نور گرم */
  function D(c, t) { return mx(c, "#1a0f2e", t == null ? 0.3 : t); }   /* تیره‌تر، با سایه‌ی بنفشِ سرد */

  var C = {
    skin: "#f4c9a6", pants: "#3b4a78", shoe: "#2b2538", wood: "#a06f40", cup: "#efe8d8", coffee: "#6b3f22",
    paper: "#f7f1e3", line: "#a9a08a", ink: "#1b1526", teal: "#2f6f68", metal: "#5a6078", gold: "#e8b64a",
  };
  var BK = ["#e0524f", "#3d7fd1", "#e8b64a", "#4f9d5c", "#8a6fd8", "#d1569f", "#2f6f68", "#efe8d8", "#e0802f"];

  /* هش ساده و ثابت: برای چیدمان تصادفی‌نمای وسایل که با هر فریم عوض نشه */
  function hh(a, b) {
    var n = (Math.imul(a | 0, 374761393) + Math.imul(b | 0, 668265263)) | 0;
    n = Math.imul(n ^ (n >>> 13), 1274126177);
    return (n ^ (n >>> 16)) >>> 0;
  }

  /* ───── ابزار کشیدن ───── */
  function R(x, y, w, h, c) { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h)); }
  function px(x, y, c) { cx.fillStyle = c; cx.fillRect(Math.round(x), Math.round(y), 1, 1); }
  function A(a) { cx.globalAlpha = a; }
  function rp(c, n) { return new Array(n + 1).join(c); }
  /* مستطیلِ بریده‌شده بین دو x (برای ابرهای داخل پنجره) */
  function Rh(x, y, w, h, c, a, b) { var l = Math.max(x, a), r = Math.min(x + w, b); if (r > l) R(l, y, r - l, h, c); }
  /* بلوک سایه‌دار: لبه‌ی بالا روشن، پایین و راست تیره */
  function S(x, y, w, h, c) {
    R(x, y, w, h, c);
    if (h >= 3) { R(x, y, w, 1, L(c, 0.3)); R(x, y + h - 1, w, 1, D(c, 0.3)); }
    if (w >= 4 && h >= 3) { R(x, y + 1, 1, h - 2, L(c, 0.12)); R(x + w - 1, y + 1, 1, h - 2, D(c, 0.18)); }
  }
  function spr(x, y, rows, map) {
    for (var j = 0; j < rows.length; j++)
      for (var i = 0; i < rows[j].length; i++) { var c = map[rows[j].charAt(i)]; if (c) R(x + i, y + j, 1, 1, c); }
  }
  /* اسپرایتِ دارای خط دورِ دستی (برای چیزهایی که بعد از خط دورِ خودکار کشیده می‌شن) */
  function sprO(x, y, rows, map, flip, ol) {
    var h = rows.length, w = rows[0].length, i, j, k, ch, nb = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (j = 0; j < h; j++)
      for (i = 0; i < w; i++) {
        ch = rows[j].charAt(flip ? w - 1 - i : i);
        if (map[ch]) for (k = 0; k < 4; k++) px(x + i + nb[k][0], y + j + nb[k][1], ol);
      }
    for (j = 0; j < h; j++)
      for (i = 0; i < w; i++) { ch = rows[j].charAt(flip ? w - 1 - i : i); if (map[ch]) px(x + i, y + j, map[ch]); }
  }
  function disc(x, y, r, c) {
    for (var j = -r; j <= r; j++) { var w = Math.round(Math.sqrt(r * r + 0.5 - j * j)); R(x - w, y + j, 2 * w + 1, 1, c); }
  }
  function line(x0, y0, x1, y1, w, c) {
    var n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) || 1;
    for (var i = 0; i <= n; i++) R(Math.round(x0 + ((x1 - x0) * i) / n), Math.round(y0 + ((y1 - y0) * i) / n), w, w, c);
  }
  /* دیتر شطرنجی: گرادیانِ پیکسل‌آرتی بدون رنگِ میانی */
  function dith(x, y, w, h, c, ph) {
    for (var j = 0; j < h; j++) for (var i = (j + (ph || 0)) & 1; i < w; i += 2) px(x + i, y + j, c);
  }
  /* صفِ‌ها: later = بعد از خط دور و روی همه‌چیز (مختصاتِ صحنه‌ی ۶۴ پیکسلی)، lateAbs = همان ولی مختصاتِ کل بوم،
     behind = بعد از خط دور و پشتِ همه‌چیز (کف و دیوار؛ اولین ثبت‌شده جلوتره) */
  function later(fn) { QA.push(function () { cx.translate(OX, 0); fn(); }); }
  function lateAbs(fn) { QA.push(fn); }
  function behind(fn) { QB.push(fn); }
  function glow(x, y, r, c, a) { later(function () { A(a); disc(x, y, r, c); disc(x, y, Math.round(r * 0.6), c); A(1); }); }
  function glowAbs(x, y, r, c, a) { lateAbs(function () { A(a); disc(x, y, r, c); disc(x, y, Math.round(r * 0.6), c); A(1); }); }

  /* اتاق: کفِ تخته‌ای، قرنیز، دیوارِ سه‌لایه با دیتر و لمبری؛ سایه‌ی زیرِ مبلمان. بعد از ثبتِ اتاق، دو طرفِ صحنه پر می‌شه */
  function room(wall, flr, sx, sw) {
    var wl = mx(wall, P.bg, 0.25);
    if (sw) behind(function () { A(0.3); R(OX + sx, 43, sw, 3, "#000010"); A(1); });
    behind(function () {
      var x, w = W, wd = wl;
      /* جلو ← عقب: هرچی دیرتر کشیده بشه پشت‌تره */
      for (x = 5; x < w; x += 11) { px(x, 45, D(flr, 0.34)); px(x + 5, 46, D(flr, 0.34)); }
      R(0, 44, w, 1, L(flr, 0.24)); R(0, 47, w, 1, D(flr, 0.2));
      R(0, 44, w, 4, flr);
      R(0, 41, w, 1, L(wd, 0.14)); R(0, 41, w, 3, D(wd, 0.3));
      for (x = 3; x < w; x += 8) R(x, 32, 1, 9, D(wd, 0.2));
      R(0, 31, w, 1, L(wd, 0.12)); R(0, 32, w, 9, D(wd, 0.12));
      for (x = 2; x < w; x += 8) R(x, 5, 1, 26, L(wd, 0.05));
      dith(0, 4, w, 1, D(wd, 0.2), 0); dith(0, 11, w, 1, D(wd, 0.1), 1);
      R(0, 0, w, 4, D(wd, 0.2)); R(0, 4, w, 7, D(wd, 0.1));
      R(0, 0, w, 41, wd);
    });
    if (OX > 0) { cx.save(); cx.setTransform(1, 0, 0, 1, 0, 0); wings(); cx.restore(); }
  }

  /* ───── آسمون و پنجره (از روی ساعتِ واقعی) ───── */
  function skyKind() {
    var d = new Date(), h = d.getHours() + d.getMinutes() / 60;
    return h >= 7 && h < 17 ? "day" : h >= 17 && h < 19.5 ? "dusk" : h >= 5.5 && h < 7 ? "dawn" : "night";
  }
  function windowSky(x, y, f, cloud, force) {
    var k = force || skyKind(), i, t = f >> 2, gx = x + 2, gy = y + 2, cc, cd, cxp;
    R(x, y, 20, 17, "#6b4a2f");
    if (k === "night") {
      R(gx, gy, 16, 13, "#1d2756"); R(gx, gy + 7, 16, 6, "#2a3774"); dith(gx, gy + 6, 16, 1, "#2a3774", 0);
      disc(x + 14, y + 5, 3, "#f6e9a8"); disc(x + 15, y + 4, 3, "#1d2756");
      for (i = 0; i < 5; i++) if ((t + i) % 3) px(x + 3 + ((i * 7) % 14), y + 3 + ((i * 5) % 9), i % 2 ? "#ffffff" : "#bcd4ff");
      cc = "#8c9ad0"; cd = "#a8b4e0";
    } else if (k === "day") {
      R(gx, gy, 16, 13, "#7fc4f0"); R(gx, gy + 6, 16, 7, "#a9dcf6"); dith(gx, gy + 5, 16, 1, "#a9dcf6", 0);
      disc(x + 13, y + 5, 2, "#ffe27a"); px(x + 13, y + 5, "#fff7c2");
      R(gx, gy + 10, 16, 3, "#5fa86a"); R(gx + 3, gy + 9, 5, 1, "#5fa86a"); R(gx + 9, gy + 8, 5, 2, "#6cb877");
      cc = "#ffffff"; cd = "#e3f2ff";
    } else {
      var q = k === "dusk" ? ["#3a2f6b", "#8a3f7a", "#e8714f", "#f7b05a", "#ffd27a"] : ["#4a5fa5", "#a88fc0", "#f2a890", "#f9d9a0", "#fff0b0"];
      R(gx, gy, 16, 4, q[0]); R(gx, gy + 4, 16, 3, q[1]); R(gx, gy + 7, 16, 3, q[2]); R(gx, gy + 10, 16, 3, q[3]);
      dith(gx, gy + 3, 16, 1, q[1], 0); dith(gx, gy + 6, 16, 1, q[2], 1); dith(gx, gy + 9, 16, 1, q[3], 0);
      R(gx + 5, gy + 9, 6, 4, q[4]); R(gx + 6, gy + 8, 4, 1, q[4]);
      R(gx, gy + 11, 3, 2, "#241c3a"); R(gx + 3, gy + 10, 2, 3, "#241c3a"); R(gx + 11, gy + 11, 5, 2, "#241c3a"); R(gx + 13, gy + 10, 2, 1, "#241c3a");
      cc = "#c87aa0"; cd = "#e8a0b0";
    }
    if (cloud) {
      cxp = x + 2 + ((f >> 1) % 24) - 6;
      Rh(cxp, y + 11, 7, 2, cc, gx, gx + 16); Rh(cxp + 2, y + 10, 4, 1, cd, gx, gx + 16);
    }
    if (k === "day" || k === "dusk") {
      var bt = (f >> 1) % 64, bx = gx + 17 - Math.round(bt * 0.8), by = gy + 3 + Math.round(Math.sin(bt * 0.35) * 1.4), bc = k === "day" ? "#3a3a4e" : "#241c3a";
      if (bt < 22 && bx > gx && bx < gx + 15) {
        if ((bt >> 1) & 1) { px(bx - 1, by, bc); px(bx + 1, by, bc); px(bx, by + 1, bc); }
        else { px(bx - 1, by + 1, bc); px(bx + 1, by + 1, bc); px(bx, by + 1, bc); }
      }
    }
    R(x + 9, y + 2, 2, 13, "#6b4a2f"); R(x + 2, y + 8, 16, 2, "#6b4a2f");
    R(x, y, 20, 1, L("#6b4a2f", 0.3)); R(x + 9, y + 2, 1, 13, L("#6b4a2f", 0.2)); R(x, y + 16, 20, 1, D("#6b4a2f", 0.3));
    S(x - 2, y + 17, 24, 2, C.wood);
  }

  /* ───── شخصیت ───── */
  var HR = [
    rp(".", 3) + "g" + rp("H", 4) + "g" + rp(".", 3),
    rp(".", 2) + "HH" + "hhh" + "HH" + "g" + rp(".", 2),
    ".HHhh" + rp("H", 5) + "g.",
    "." + rp("H", 9) + "g.",
    ".HHssHHssHg.",
    ".H" + rp("s", 8) + "g.",
    ".e" + rp("s", 8) + "e.",
    ".e" + rp("s", 8) + "e.",
    ".." + rp("s", 8) + "..",
    ".." + rp("s", 8) + "..",
    "..." + rp("s", 6) + "...",
  ];
  /* سر ۱۲×۱۱؛ eyes: open | closed | half | down | up ، mouth: smile | open | none ، look: -1..1 ، glasses: true */
  function head(x, y, o) {
    var SK = C.skin, SD = D(SK, 0.2), e = o.eyes || "open", lk = o.look || 0, ey = y + 6, k, ex, gf = "#3a3050";
    R(x + 4, y + 9, 4, 4, D(SK, 0.32));
    spr(x, y, HR, { H: P.hair, h: P.hairL, g: P.hairD, s: SK, e: SD });
    R(x + 9, y + 6, 1, 4, SD); R(x + 3, y + 10, 6, 1, SD); R(x + 2, y + 5, 8, 1, mx(SK, "#9a5a48", 0.2));
    px(x + 3, y + 3, P.hairL); px(x + 7, y + 3, P.hairL); px(x + 5, y + 2, P.hairL); px(x + 2, y + 4, P.hairL);
    if (e === "down") ey = y + 7; else if (e === "up") ey = y + 5;
    if (o.glasses) {
      R(x + 2, y + 5, 8, 1, gf); R(x + 2, y + 8, 3, 1, gf); R(x + 7, y + 8, 3, 1, gf);
      R(x + 2, y + 6, 1, 2, gf); R(x + 9, y + 6, 1, 2, gf); R(x + 5, y + 6, 2, 1, gf);
      A(0.3); R(x + 3, y + 6, 2, 2, "#bfe9ff"); R(x + 7, y + 6, 2, 2, "#bfe9ff"); A(1);
    } else if (e !== "up" && e !== "happy") {
      R(x + 3, y + 5, 2, 1, P.hairD); R(x + 7, y + 5, 2, 1, P.hairD);          /* ابرو */
    }
    for (k = 0; k < 2; k++) {
      ex = x + (k ? 7 : 3);
      if (o.blink || e === "closed") R(ex, ey + 1, 2, 1, C.ink);
      else if (e === "happy") { var ax = k ? ex + 1 : ex; px(ax - 1, ey + 1, C.ink); px(ax, ey, C.ink); px(ax + 1, ey + 1, C.ink); }  /* چشمِ خندان ∩ ∩ */
      else if (e === "half") { R(ex, ey, 2, 1, SD); R(ex, ey + 1, 2, 1, C.ink); }
      else {
        ex += lk;
        R(ex, ey, 2, 2, C.ink); px(ex, ey, "#ffffff");
        if (e === "up") px(ex + 1, ey + 1, "#4a3f66");
      }
    }
    A(0.75); px(x + 2, y + 8, "#f08a86"); px(x + 9, y + 8, "#f08a86"); A(1);
    if (o.mouth === "o") { R(x + 5, y + 9, 2, 2, "#8a3a3a"); px(x + 5, y + 9, "#a8453f"); }
    else if (o.mouth === "open") { R(x + 5, y + 8, 2, 3, "#6f2430"); px(x + 5, y + 10, "#e87a80"); px(x + 6, y + 10, "#e87a80"); }
    else if (o.mouth !== "none") { R(x + 5, y + 9, 2, 1, "#a8453f"); if (o.mouth === "smile") { px(x + 4, y + 8, "#a8453f"); px(x + 7, y + 8, "#a8453f"); } }
  }
  /* هودی ۱۶ پهن */
  function torso(x, y, c) {
    S(x, y + 1, 16, 13, c);
    R(x + 1, y, 14, 1, L(c, 0.28)); R(x, y + 1, 1, 1, D(c, 0.1)); R(x + 15, y + 1, 1, 1, D(c, 0.1));
    R(x + 3, y, 10, 3, D(c, 0.42)); R(x + 5, y, 6, 2, D(C.skin, 0.32));
    R(x + 6, y + 4, 1, 4, L(c, 0.5)); R(x + 9, y + 4, 1, 4, L(c, 0.5)); px(x + 6, y + 8, L(c, 0.2)); px(x + 9, y + 8, L(c, 0.2));
    R(x + 4, y + 10, 8, 1, D(c, 0.25)); R(x + 2, y + 7, 3, 1, D(c, 0.18)); R(x + 11, y + 6, 3, 1, D(c, 0.18));
  }
  function hand(x, y) {
    R(x, y, 3, 3, C.skin); R(x, y, 3, 1, L(C.skin, 0.25)); R(x + 1, y + 2, 2, 1, D(C.skin, 0.22)); px(x + 2, y + 1, D(C.skin, 0.15));
  }
  /* بازو: شانه ← آرنج ← مچ، با دست */
  function arm(sx, sy, ex, ey, hx, hy, c) {
    line(sx, sy, ex, ey, 3, D(c, 0.25)); line(ex, ey, hx, hy, 3, D(c, 0.25));
    line(sx, sy, ex, ey, 3, c); line(ex, ey, hx, hy, 3, c);
    line(sx, sy, ex, ey, 1, L(c, 0.3)); line(ex, ey, hx, hy, 1, L(c, 0.3));
    hand(hx - 1, hy - 1);
  }

  /* ───── حرکت نرم: easing، IK، دست‌ها ───── */
  function ez(u) { u = u < 0 ? 0 : u > 1 ? 1 : u; return u * u * (3 - 2 * u); }
  function seg(t, a, b) { return ez((t - a) / (b - a)); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  /* آرنجِ بازوی دوتکه (طولِ l1 و l2) بین شانه و مچ؛ side: +۱ بازوی راستِ صفحه، −۱ چپ.
     از دو جوابِ ممکن، همونی که پایین‌تر و بیرون‌تره انتخاب می‌شه (آرنج رو میز، نه توی هوا) */
  function ik(sx, sy, hx, hy, l1, l2, side) {
    var dx = hx - sx, dy = hy - sy, d = Math.sqrt(dx * dx + dy * dy) || 0.001, dd = Math.max(Math.abs(l1 - l2) + 0.05, Math.min(d, l1 + l2 - 0.05)),
      a = (l1 * l1 - l2 * l2 + dd * dd) / (2 * dd), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), ux = dx / d, uy = dy / d,
      bx = sx + ux * a, by = sy + uy * a, e1 = [bx - uy * h, by + ux * h], e2 = [bx + uy * h, by - ux * h];
    return e1[1] + side * e1[0] * 0.6 >= e2[1] + side * e2[0] * 0.6 ? e1 : e2;
  }
  /* بازو با آستین سایه‌دار و سرآستین؛ آرنج برگردونده می‌شه. دست رو بعدش خودت بکش */
  function limbE(sx, sy, ex, ey, hx, hy, c) {
    var wx = Math.round(lerp(ex, hx, 0.8)), wy = Math.round(lerp(ey, hy, 0.8));
    line(sx, sy + 1, ex, ey + 1, 3, D(c, 0.42)); line(ex, ey + 1, wx, wy + 1, 3, D(c, 0.42));
    line(sx, sy, ex, ey, 3, c); line(ex, ey, wx, wy, 3, c);
    line(sx, sy, ex, ey, 1, L(c, 0.3)); line(ex, ey, wx, wy, 1, L(c, 0.3));
    line(wx + 1, wy + 1, hx, hy, 2, D(C.skin, 0.18));                 /* مچِ لخت */
    return [ex, ey];
  }
  function limb(sx, sy, hx, hy, c, side, maxY, l1, l2) {
    var e = ik(sx, sy, hx, hy, l1 || 5.6, l2 || 5.6, side);
    return limbE(sx, sy, Math.round(e[0]), Math.min(Math.round(e[1]), maxY || 99), hx, hy, c);
  }
  /* دستِ قلم‌به‌دست ۴×۳: پشتِ دست روشن، انگشت‌ها جدا، شست کنار */
  function handPen(x, y) {
    var s = C.skin;
    R(x, y, 4, 3, s); R(x, y, 4, 1, L(s, 0.3)); R(x + 1, y + 2, 3, 1, D(s, 0.22));
    px(x + 3, y + 1, D(s, 0.25)); px(x + 2, y + 1, D(s, 0.14)); px(x, y + 2, D(s, 0.12));
  }
  /* مشتِ دورِ دسته‌ی لیوان ۳×۴: چهار انگشت روی هم، شست بالا */
  function handCup(x, y) {
    var s = C.skin;
    R(x, y, 3, 4, s); R(x, y, 3, 1, L(s, 0.3)); px(x + 2, y, D(s, 0.1));
    R(x, y + 1, 2, 1, D(s, 0.28)); R(x, y + 2, 2, 1, D(s, 0.28)); R(x + 2, y + 1, 1, 3, D(s, 0.18));
    px(x, y + 3, D(s, 0.4));
  }

  /* ───── مبلمان و وسایل مشترک ───── */
  function chair(c) {
    c = c || "#5b4a80";
    S(21, 13, 22, 20, c); R(22, 13, 20, 1, L(c, 0.35)); R(32, 17, 1, 13, D(c, 0.18)); R(21, 13, 1, 20, D(c, 0.1));
  }
  function legsSeat() {
    S(27, 35, 5, 7, C.pants); S(33, 35, 5, 7, C.pants); S(25, 41, 8, 3, C.shoe); S(33, 41, 8, 3, C.shoe);
    R(25, 41, 8, 1, L(C.shoe, 0.35)); R(33, 41, 8, 1, L(C.shoe, 0.35));
  }
  function desk() {
    S(4, 30, 56, 3, L(C.wood, 0.1)); R(4, 31, 56, 1, L(C.wood, 0.28));
    S(6, 33, 52, 3, C.wood); R(30, 34, 4, 1, L(C.wood, 0.5));
    S(8, 36, 4, 8, D(C.wood, 0.2)); S(52, 36, 4, 8, D(C.wood, 0.2));
  }
  function plant(x, y, f) {
    var s = (f >> 3) & 1;
    S(x + 1, y + 9, 8, 6, "#b86a4c"); R(x, y + 9, 10, 2, "#c87a5a"); R(x + 1, y + 9, 8, 1, "#4a3328");
    line(x + 5, y + 9, x + 5, y + 3, 1, "#3f7a4d");
    disc(x + 3 + s, y + 5, 2, "#4f9d5c"); disc(x + 7 - s, y + 5, 2, "#58ab66"); disc(x + 5, y + 2, 2, "#6cc079");
    px(x + 3 + s, y + 4, "#8fd89a"); px(x + 5, y + 1, "#a5e8ae");
  }
  function mug(x, y, c) {
    c = c || C.cup;
    S(x, y, 6, 6, c); R(x + 1, y + 1, 4, 1, C.coffee); R(x + 6, y + 1, 2, 1, c); R(x + 7, y + 2, 1, 2, c); R(x + 6, y + 4, 2, 1, c);
  }
  function steam(x, y, f, n) {
    for (var k = 0; k < n; k++) { A(0.6 - k * 0.07); px(x + Math.round(Math.sin((f + k * 2) * 0.7) * 1.4), y - k, "#ffffff"); }
    A(1);
  }
  function clock(x, y) {
    var d = new Date(), m = d.getMinutes() + d.getSeconds() / 60, h = (d.getHours() % 12) + m / 60, a, b;
    disc(x, y, 8, "#6b4a2f"); disc(x, y, 7, "#efe8d6");
    R(x, y - 6, 1, 2, "#8a8070"); R(x, y + 5, 1, 2, "#8a8070"); R(x - 6, y, 2, 1, "#8a8070"); R(x + 5, y, 2, 1, "#8a8070");
    a = (h / 12) * 6.2832; b = (m / 60) * 6.2832;
    line(x, y, Math.round(x + Math.sin(a) * 3.5), Math.round(y - Math.cos(a) * 3.5), 1, "#2b2538");
    line(x, y, Math.round(x + Math.sin(b) * 5.5), Math.round(y - Math.cos(b) * 5.5), 1, "#4a4560");
    var sa = (d.getSeconds() / 60) * 6.2832;
    line(x, y, Math.round(x + Math.sin(sa) * 6), Math.round(y - Math.cos(sa) * 6), 1, "#e0524f");
    px(x, y, "#e0524f");
  }
  function sticky(x, y, c) {
    S(x, y, 9, 9, c); R(x + 1, y + 2, 6, 1, D(c, 0.4)); R(x + 1, y + 4, 5, 1, D(c, 0.4)); R(x + 1, y + 6, 4, 1, D(c, 0.4)); px(x + 4, y, "#e0524f");
  }

  /* ───── وسایلِ دو طرفِ اتاق (فقط وقتی بوم از ۶۴ پهن‌تره) ───── */
  function bookRow(x, bl, w, mh, seed) {
    var p = x, i = 0, bw, bh, c, g;
    while (p < x + w - 1 && i < 30) {
      g = hh(seed, i);
      if (g % 9 === 0) { p += 2; i++; continue; }
      bw = 2 + ((g >>> 4) % 2);
      bh = mh - 3 + ((g >>> 8) % 4);
      c = BK[(g >>> 12) % BK.length];
      if (p + bw > x + w) bw = x + w - p;
      R(p, bl - bh, bw, bh, c); R(p, bl - bh, bw, 1, L(c, 0.35));
      if (bw > 1) R(p + bw - 1, bl - bh + 1, 1, bh - 1, D(c, 0.28));
      if (bh > 4 && ((g >>> 20) % 3 === 0)) R(p, bl - 3, bw, 1, "#f2e6c4");
      p += bw; i++;
    }
  }
  function sofa(c) {
    return { w: 28, d: function (x) {
      S(x + 3, 27, 22, 10, D(c, 0.1)); S(x, 33, 28, 9, c); S(x, 28, 5, 14, c); S(x + 23, 28, 5, 14, c);
      S(x + 8, 30, 9, 6, L(c, 0.25)); R(x + 10, 32, 5, 1, L(c, 0.45));
      R(x + 2, 42, 2, 2, "#2b2538"); R(x + 24, 42, 2, 2, "#2b2538");
    } };
  }
  var PROPS = {
    bookshelf: { w: 18, d: function (x, f, i) {
      var wd = C.wood, y, bl = [17, 26, 35, 43];
      S(x, 8, 18, 36, D(wd, 0.2)); R(x + 1, 10, 16, 33, D(wd, 0.62));
      for (y = 0; y < 4; y++) { bookRow(x + 1, bl[y], 16, 6, i * 31 + y * 7 + 5); if (y < 3) R(x + 1, bl[y], 16, 1, L(wd, 0.15)); }
      R(x - 1, 7, 20, 2, L(wd, 0.2));
      if (i % 3 === 0) { R(x + 12, 4, 4, 3, "#b86a4c"); disc(x + 14, 3, 1, "#58ab66"); }
    } },
    bigPlant: { w: 12, d: function (x, f) {
      var s = (f >> 3) & 1;
      S(x + 1, 37, 9, 7, "#b86a4c"); R(x, 37, 11, 2, "#c87a5a"); R(x + 1, 37, 9, 1, "#4a3328");
      line(x + 5, 37, x + 5, 22, 1, "#3f7a4d");
      disc(x + 2 + s, 31, 3, "#4f9d5c"); disc(x + 9 - s, 30, 3, "#58ab66"); disc(x + 5, 25, 3, "#6cc079"); disc(x + 3, 21 + s, 2, "#58ab66"); disc(x + 8, 20, 2, "#4f9d5c");
      px(x + 2 + s, 29, "#8fd89a"); px(x + 5, 23, "#a5e8ae"); px(x + 8, 18, "#8fd89a");
    } },
    floorLamp: { w: 9, d: function (x, f, i) {
      var c = i % 2 ? "#e8c27a" : "#f0a0b0";
      R(x + 4, 17, 2, 26, C.metal); S(x, 42, 9, 2, C.metal); S(x, 9, 9, 8, c); R(x + 1, 10, 7, 1, L(c, 0.45));
      glowAbs(x + 4, 20, 13, "#ffe9a0", 0.07);
    } },
    frame: { w: 14, d: function (x, f, i) {
      var y = 9 + (hh(i, 2) % 6), k = hh(i, 3) % 3, wd = L(C.wood, 0.05);
      S(x, y, 14, 11, wd); R(x + 2, y + 2, 10, 7, "#14101c");
      if (k === 0) {
        R(x + 2, y + 2, 10, 7, "#8fc0e8"); R(x + 2, y + 6, 10, 3, "#4f9d5c"); R(x + 4, y + 4, 4, 2, "#6b7a99"); R(x + 5, y + 3, 2, 1, "#6b7a99"); disc(x + 10, y + 4, 1, "#f6e9a8");
      } else if (k === 1) {
        R(x + 2, y + 2, 10, 7, "#2b2a4a"); R(x + 3, y + 3, 3, 3, "#e0524f"); R(x + 7, y + 5, 4, 3, "#e8b64a"); R(x + 6, y + 3, 2, 1, "#3d7fd1"); px(x + 4, y + 7, "#f2f2ea");
      } else {
        R(x + 2, y + 2, 10, 7, "#d9b27a"); disc(x + 7, y + 5, 2, "#5e4a6e"); R(x + 4, y + 7, 6, 2, "#3b4a78");
      }
    } },
    windowP: { w: 24, d: function (x, f) {
      windowSky(x + 2, 6, f, true, cur === "sleep" ? "night" : null);
      R(x - 1, 4, 26, 1, C.metal); S(x, 5, 3, 18, "#7a3f5a"); S(x + 21, 5, 3, 18, "#7a3f5a"); R(x + 1, 6, 1, 15, L("#7a3f5a", 0.3)); R(x + 22, 6, 1, 15, L("#7a3f5a", 0.3));
    } },
    whiteboard: { w: 26, d: function (x, f, i) {
      var k, cols = ["#3b4a78", "#d4605c", "#2f6f68"];
      S(x, 8, 26, 18, "#9aa0b0"); R(x + 1, 9, 24, 15, "#f4f6fa"); R(x + 1, 9, 24, 1, "#ffffff");
      for (k = 0; k < 4; k++) R(x + 3, 12 + k * 3, 4 + (hh(i, k) % 9), 1, cols[(k + i) % 3]);
      R(x + 17, 12, 1, 9, "#555a6e"); R(x + 17, 21, 7, 1, "#555a6e"); line(x + 18, 20, x + 23, 14, 1, "#d4605c");
      R(x + 2, 25, 22, 1, "#7a8095"); px(x + 5, 24, "#d4605c"); px(x + 7, 24, "#3b4a78");
    } },
    corkboard: { w: 22, d: function (x, f, i) {
      var k, cl = ["#f2d56b", "#f08fa8", "#8fd0f0", "#a8e0a8"], nx, ny;
      S(x, 8, 22, 16, "#a2714a"); R(x + 2, 10, 18, 12, "#c89a68");
      for (k = 0; k < 4; k++) {
        nx = x + 3 + (k % 2) * 9; ny = 11 + (k >> 1) * 5 + (hh(i, k) % 2);
        S(nx, ny, 7, 5, cl[(k + i) % 4]); px(nx + 3, ny, "#e0524f"); R(nx + 1, ny + 2, 4, 1, D(cl[(k + i) % 4], 0.35));
      }
    } },
    globe: { w: 12, d: function (x, f) {
      var s = (f >> 2) % 5;
      R(x + 5, 33, 2, 10, C.metal); S(x + 1, 42, 10, 2, C.metal);
      disc(x + 6, 29, 5, "#3d7fd1"); R(x + 3 + s, 27, 3, 2, "#4f9d5c"); R(x + 4, 31 - (s & 1), 3, 2, "#4f9d5c"); px(x + 4, 26, "#bcd4ff"); px(x + 5, 25, "#bcd4ff");
      line(x + 1, 32, x + 11, 25, 1, C.gold);
    } },
    easel: { w: 18, d: function (x) {
      line(x + 3, 43, x + 8, 14, 2, C.wood); line(x + 14, 43, x + 9, 14, 2, C.wood);
      S(x + 3, 14, 12, 15, "#f5efe0"); R(x + 5, 17, 4, 3, "#e0524f"); R(x + 8, 21, 5, 2, "#3d7fd1"); disc(x + 11, 18, 2, "#e8b64a"); line(x + 5, 25, x + 12, 24, 1, "#4f9d5c");
      S(x + 4, 29, 10, 2, C.wood);
    } },
    fireplace: { w: 24, d: function (x, f) {
      var k, h, fx;
      S(x, 17, 24, 3, L(C.wood, 0.1)); S(x + 2, 20, 20, 24, "#7a5a56");
      for (k = 0; k < 6; k++) { R(x + 2, 22 + k * 4, 20, 1, D("#7a5a56", 0.3)); R(x + 2 + ((k % 2) * 6) + 4, 23 + k * 4, 1, 3, D("#7a5a56", 0.3)); }
      R(x + 6, 27, 12, 17, "#120e18"); R(x + 6, 27, 12, 1, "#2a2030");
      R(x + 8, 40, 8, 3, "#6b3f22"); R(x + 9, 38, 6, 2, "#4a2a18");
      for (k = 0; k < 3; k++) {
        h = 5 + ((f + k * 3) % 5); fx = x + 8 + k * 3;
        R(fx, 40 - h, 2, h, "#e0702f"); R(fx, 40 - (h >> 1), 2, h >> 1, "#ffd060");
      }
      R(x + 3, 13, 2, 4, "#f2e6c4"); px(x + 3, 12, "#ffd060");
      R(x + 18, 14, 3, 3, "#b86a4c"); disc(x + 19, 13, 1, "#58ab66");
      glowAbs(x + 12, 38, 16, "#ff9a40", 0.07 + ((f >> 1) % 3) * 0.015);
    } },
    sofaWarm: sofa("#8a4a5e"),
    sofaTeal: sofa("#3f6d73"),
    speaker: { w: 12, d: function (x, f) {
      var b = f % 4 < 2;
      S(x, 28, 12, 16, "#2a2838"); disc(x + 6, 38, 3, "#0e0c14"); disc(x + 6, 38, b ? 2 : 1, "#3a3850"); px(x + 6, 38, "#6a6888");
      disc(x + 6, 32, 1, "#0e0c14"); px(x + 6, 32, "#6a6888"); px(x + 10, 29, "#e0524f");
    } },
    beanbag: { w: 18, d: function (x, f, i) {
      var c = ["#e0524f", "#3d7fd1", "#d4b119", "#8a6fd8"][hh(i, 5) % 4];
      S(x + 1, 36, 16, 8, c); S(x, 38, 18, 6, c); R(x + 4, 35, 10, 2, L(c, 0.2)); R(x + 5, 39, 8, 1, D(c, 0.25));
    } },
    door: { w: 18, d: function (x, f, i) {
      var c = "#7d5a42";
      S(x, 9, 18, 35, c); S(x + 3, 12, 12, 11, D(c, 0.15)); S(x + 3, 26, 12, 14, D(c, 0.15));
      disc(x + 14, 30, 1, C.gold); S(x + 6, 10, 6, 2, "#c9bfa8"); px(x + 8, 10, "#2b2538");
      lateAbs(function () { A(0.5); R(x + 1, 43, 16, 1, "#ffe9a0"); A(1); });
    } },
    sconce: { w: 8, d: function (x) {
      R(x + 3, 13, 2, 4, C.metal); S(x, 8, 8, 6, "#e8c27a"); R(x + 1, 9, 6, 1, "#fff0b0");
      glowAbs(x + 4, 17, 11, "#ffe9a0", 0.07);
    } },
    vending: { w: 16, d: function (x, f, i) {
      var r, c;
      S(x, 12, 16, 32, "#3a4a78"); R(x + 2, 14, 9, 24, "#12162a");
      for (r = 0; r < 5; r++) {
        R(x + 2, 19 + r * 5, 9, 1, "#2a3050");
        for (c = 0; c < 3; c++) R(x + 3 + c * 3, 16 + r * 5, 2, 3, BK[hh(i + r, c) % BK.length]);
      }
      R(x + 12, 16, 3, 8, "#1e2540"); px(x + 13, 18, "#e0524f"); px(x + 13, 20, "#4f9d5c"); R(x + 12, 28, 3, 2, "#0a0a14");
      R(x + 1, 13, 14, 1, "#9fd8ff"); R(x + 3, 40, 9, 3, "#0e1020");
      glowAbs(x + 6, 26, 15, "#9fd8ff", 0.05 + ((f >> 3) & 1) * 0.02);
    } },
    cooler: { w: 10, d: function (x, f) {
      S(x, 30, 10, 14, "#e9edf5"); S(x + 1, 16, 8, 14, "#7fc4f0"); R(x + 2, 17, 2, 11, "#bfe4fa");
      px(x + 4 + ((f >> 1) % 3), 27 - (f % 10), "#ffffff"); px(x + 4, 33, "#3d7fd1"); px(x + 6, 33, "#e0524f");
    } },
    nightstand: { w: 14, d: function (x) {
      S(x, 32, 14, 12, C.wood); R(x + 2, 35, 10, 4, D(C.wood, 0.2)); px(x + 7, 37, C.gold);
      S(x + 5, 30, 4, 2, C.metal); R(x + 6, 26, 2, 4, C.metal); S(x + 2, 19, 10, 8, "#f2c88a"); R(x + 3, 20, 8, 1, "#fff0c8");
      glowAbs(x + 7, 26, 13, "#ffd98a", 0.08);
    } },
    mobile: { w: 16, d: function (x, f) {
      var k, sx, len, sw;
      R(x + 8, 0, 1, 6, "#c9bfa8"); R(x + 2, 6, 13, 1, "#c9bfa8");
      for (k = 0; k < 3; k++) {
        sx = x + 3 + k * 5; len = 5 + k * 3; sw = Math.round(Math.sin(f * 0.15 + k * 2) * 1);
        R(sx, 7, 1, len, "#c9bfa8");
        px(sx + sw, 7 + len + 1, "#ffe27a"); px(sx + sw - 1, 7 + len + 1, "#ffe27a"); px(sx + sw + 1, 7 + len + 1, "#ffe27a"); px(sx + sw, 7 + len, "#ffe27a"); px(sx + sw, 7 + len + 2, "#ffe27a");
      }
    } },
    telescope: { w: 18, d: function (x) {
      line(x + 7, 43, x + 9, 31, 1, C.metal); line(x + 13, 43, x + 10, 31, 1, C.metal); line(x + 10, 43, x + 9, 31, 1, "#3a3f55");
      line(x + 5, 32, x + 15, 19, 3, "#8a8fa0"); R(x + 14, 16, 4, 3, "#cfd6ee"); S(x + 3, 32, 3, 3, "#555a6e"); R(x + 7, 27, 2, 1, "#c9d0e0");
    } },
    neonHeart: { w: 16, d: function (x, f) {
      spr(x + 3, 9, ICONS[0], { r: "#ff6fa0", R: "#ffd0e0" });
      glowAbs(x + 8, 13, 11, "#ff6fa0", 0.08 + ((f >> 2) & 1) * 0.05);
    } },
    floatBub: { w: 18, d: function (x, f, i) {
      var t = (f + i * 11) % 38, y = 32 - Math.round((t - 4) * 0.55);
      if (t < 4) return;
      bub(x + (i % 2) * 3, y, 14, 7, i % 2 ? P.acc : "#ffffff", "#8a93a6", true);
      if (i % 3 === 0) spr(x + 1, y - 8 - (t >> 3), [".r.r.", "rrrrr", ".rrr.", "..r.."], { r: "#ff6fa0" });
    } },
  };
  /* هر حالت: چراغ‌های رشته‌ای (اختیاری) و فهرستِ وسایل از صحنه به سمت بیرون، برای طرف چپ و راست */
  var WG = {
    idle: { L: ["bookshelf", "bigPlant", "frame", "floorLamp", "windowP", "bookshelf"], R: ["windowP", "floorLamp", "bookshelf", "frame", "bigPlant", "frame"] },
    study: { L: ["whiteboard", "bookshelf", "globe", "corkboard", "bookshelf"], R: ["bookshelf", "corkboard", "bigPlant", "whiteboard", "floorLamp"] },
    write: { L: ["easel", "corkboard", "bigPlant", "bookshelf", "frame"], R: ["frame", "easel", "windowP", "bookshelf", "bigPlant"] },
    rest: { F: ["frame", "bigPlant", "bookshelf", "floorLamp", "windowP"], L: ["sofaWarm", "floorLamp", "frame", "bigPlant", "bookshelf"], R: ["fireplace", "windowP", "sofaWarm", "frame", "bigPlant"] },
    read: { F: ["bookshelf", "frame", "bigPlant", "bookshelf", "floorLamp", "globe"], L: ["fireplace", "bookshelf", "bigPlant", "bookshelf"], R: ["bookshelf", "globe", "bookshelf", "floorLamp", "frame"] },
    sleep: { L: ["nightstand", "mobile", "bigPlant", "frame", "windowP"], R: ["windowP", "frame", "mobile", "bigPlant", "frame"] },
    mabein: { L: ["door", "sconce", "vending", "door", "sconce", "cooler", "door"], R: ["sconce", "door", "cooler", "sconce", "door", "vending"] },
    shel: { L: ["speaker", "beanbag", "frame", "speaker", "bigPlant"], R: ["beanbag", "frame", "sofaTeal", "speaker", "bigPlant"] },
    khial: { L: ["telescope", "windowP", "mobile", "bigPlant"], R: ["mobile", "bookshelf", "windowP", "bigPlant", "frame"] },
    social: { L: ["floatBub", "neonHeart", "bigPlant", "floatBub", "frame"], R: ["floatBub", "windowP", "floatBub", "bigPlant", "speaker"] },
  };
  function fillWing(list, fill, dir, edge, seed, f) {
    var pos = edge, i = 0, p, gap, x0, n = 0, key;
    while (n++ < 40) {
      key = fill && i >= list.length ? fill[(i - list.length) % fill.length] : list[i % list.length];
      p = PROPS[key]; i++;
      gap = 3 + (hh(seed, i) % 4);
      if (dir < 0 ? pos - gap <= 3 : pos + gap >= W - 3) break;
      x0 = dir < 0 ? pos - gap - p.w : pos + gap;
      p.d(x0, f, i + (dir < 0 ? 0 : 50));
      pos = dir < 0 ? x0 : x0 + p.w;
    }
  }
  function wings() {
    var cfg = WG[cur] || WG.idle, seed = 0, k;
    for (k = 0; k < cur.length; k++) seed += cur.charCodeAt(k);
    fillWing(cfg.L, cfg.F, -1, OX, seed, f);
    fillWing(cfg.R, cfg.F, 1, OX + SW, seed + 99, f);
  }

  /* ───── حالت‌ها ───── */
  var SC = {};

  /* آماده: پشت میز، نفس‌کشیدن آرام، ساعت دیواری (ساعتِ واقعی) و گلدان */
  SC.idle = function (f, T, ff) {
    var hb = Math.sin(T * 1.7) > 0.55 ? 1 : 0, c = T % 12, ph = T % 18, s = catState(ff), dx, lk,
      tap = c > 7.5 && c < 10.5 ? Math.floor(T * 7) & 1 : 0;
    /* گربه اگه بیداره، چشم و سر دنبالش می‌چرخه؛ وگرنه خودش یه نگاهی به اطراف می‌ندازه */
    if (s.m !== "sleep") { dx = s.x + 8 - (OX + 32); lk = dx > 9 ? 1 : dx < -9 ? -1 : 0; }
    else lk = ph < 6 ? 0 : ph < 8 ? 1 : ph < 12 ? 0 : ph < 14 ? -1 : 0;
    room("#2d2745", "#3d3048", 6, 52);
    clock(14, 12);
    S(40, 8, 14, 10, "#3d3a5a"); R(42, 10, 10, 6, "#55b6a8"); R(42, 14, 10, 2, "#3f9488"); disc(47, 12, 1, "#f6e9a8");
    chair(); legsSeat(); torso(24, 22, P.acc);
    head(26 + lk, 10 + hb, { eyes: "open", blink: T % 4.3 < 0.14, mouth: "smile", look: lk });
    desk(); plant(48, 15, f); S(8, 26, 15, 4, C.metal); R(9, 27, 13, 1, L(C.metal, 0.3)); px(15, 28, "#e0e6f5");
    mug(40, 24); steam(42, 23, f, 4);
    arm(25, 24, 22, 28, 27, 28, P.acc); arm(38, 24, 41, 28 + tap, 36, 28 + tap, P.acc);
  };

  /* درس: چراغ مطالعه، کتاب باز، مداد، عینک؛ اول «؟» بعد لامپ */
  var BULB = [
    "..yyyyy..", ".yyhhyyy.", "yyhhyyyyy", "yyhyyyyyy", "yyyyyyyyy", ".yyyyyyy.", "..yyyyy..", "...ggg...", "...kkk...",
  ];
  SC.study = function (f) {
    var p = f % 30, wx = 33 + ((f >> 1) % 7), y, l, r;
    room("#2d2540", "#3b2e44", 6, 52);
    sticky(8, 7, "#f2d56b"); sticky(20, 5, "#f08fa8"); sticky(30, 8, "#8fd0f0");
    chair(); legsSeat(); torso(24, 22, P.acc);
    head(26, 11, { eyes: "down", blink: f % 26 === 0, mouth: "none", look: [-1, 0, 1, 0][(f >> 1) % 4], glasses: true });
    desk();
    S(48, 27, 11, 3, "#3d7fd1"); S(49, 24, 9, 3, "#e0524f"); S(50, 21, 8, 3, "#4f9d5c"); R(52, 22, 3, 1, L("#e0524f", 0.5));
    S(7, 28, 10, 2, C.metal); line(11, 28, 11, 20, 1, "#7a809a"); line(11, 20, 17, 15, 1, "#7a809a"); S(15, 11, 11, 6, C.gold); R(16, 16, 9, 1, "#fff2b0");
    R(22, 24, 11, 5, C.paper); R(33, 24, 11, 5, C.paper); R(33, 24, 1, 5, "#b9ae94"); R(21, 29, 24, 1, C.teal);
    R(23, 25, 8, 1, C.line); R(23, 27, 6, 1, C.line); R(35, 25, 8, 1, C.line); R(35, 27, 7, 1, C.line);
    later(function () {
      A(0.13);
      for (y = 17; y <= 29; y++) { l = Math.round(15 - (y - 17) * 0.9); r = Math.round(26 + (y - 17) * 0.7); R(l, y, r - l, 1, "#ffe9a0"); }
      A(1);
    });
    arm(25, 25, 22, 28, 25, 26, P.acc); arm(38, 25, 44, 28, wx, 26, P.acc);
    line(wx + 1, 25, wx + 4, 19, 1, "#e8b030"); px(wx + 4, 18, "#f08fa8"); px(wx, 27, C.ink);
    if (p >= 8 && p < 14) spr(44, 5, [".XXX.", "X...X", "....X", "...X.", "..X..", ".....", "..X.."], { X: "#e6ebff" });
    if (p >= 19 && p < 26) {
      spr(43, 3, BULB, { y: "#ffe27a", h: "#fff7c2", g: "#b8b8c8", k: "#6a6a7a" });
      px(41, 6, "#ffe27a"); px(53, 6, "#ffe27a"); px(47, 1, "#ffe27a"); px(42, 2, "#ffe27a"); px(52, 2, "#ffe27a");
      glow(47, 8, 8, "#ffe27a", 0.12);
    }
  };

  /* نوشتن (پروژه‌ها): قلم روی دفتر می‌رقصه و خط‌خطی‌ها کلمه‌کلمه جلو میان؛ آخرِ خط قلم بلند می‌شه و می‌ره سطر بعد.
     بعد از دو سطر یه مکثِ فکر کردن (قلم به چونه، چشم به بالا و ...)، بعد ورقِ تازه. چرخه‌ی ۱۲٫۶ ثانیه‌ای، همه‌چیز با T */
  var INK = "#3b4a78";
  function inkLine(seed, y, x0, x1) {
    var x = x0, i = 0, wl, k;
    while (x <= x1) {
      wl = 3 + (hh(seed, i++) % 5);
      for (k = 0; k < wl && x <= x1; k++, x++) {
        px(x, y, INK);
        if (hh(seed + x, 11) % 3 === 0) px(x, y - 1, INK);
      }
      x += 2;
    }
  }
  SC.write = function (f, T, ff) {
    var CY = 12.6, c = T % CY, pg = Math.floor(T / CY), X0 = 24, X1 = 40, u, x, y, lift = 0, think = false, e1 = -1, e2 = -1,
      wob = (T * 3.1) % 1 < 0.28 ? 1 : 0, hb = Math.sin(T * 1.9) > 0.55 ? 1 : 0, lk, sw, k, q;
    /* قلم: موقعیتِ نوک (x, y) بر اساس فاز */
    if (c < 4) { u = c / 4; x = X0 + (X1 - X0) * u; y = 26; e1 = x - 1; lk = u < 0.33 ? -1 : u < 0.66 ? 0 : 1; }
    else if (c < 4.6) { u = seg(c, 4, 4.6); x = lerp(X1, X0, u); y = lerp(26, 28, u) - Math.sin(Math.PI * u) * 1; lift = 1; e1 = X1; lk = -1; }
    else if (c < 8.6) { u = (c - 4.6) / 4; x = X0 + (X1 - X0) * u; y = 28; e1 = X1; e2 = x - 1; lk = u < 0.33 ? -1 : u < 0.66 ? 0 : 1; }
    else if (c < 9.1) { u = seg(c, 8.6, 9.1); x = lerp(X1, 35, u); y = lerp(28, 22, u) - Math.sin(Math.PI * u) * 2; lift = 1; e1 = X1; e2 = X1; lk = 0; }
    else if (c < 11.2) { x = 35; y = 22 + (Math.sin(T * 7) > 0.3 ? 0 : 1); think = true; e1 = X1; e2 = X1; lk = 0; }
    else if (c < 11.9) { u = seg(c, 11.2, 11.9); x = lerp(35, X0, seg(c, 11.3, 11.9)); y = lerp(22, 26, seg(c, 11.2, 11.5)); lift = 1; e1 = X1; e2 = X1; lk = -1; }
    else { x = X0; y = 26; lk = -1; }
    if (!lift && !think && c < 11.9 && c >= 0) y += wob ? -1 : 0;
    x = Math.round(x); y = Math.round(y);
    room("#2a2440", "#3a2e46", 6, 52);
    S(6, 5, 26, 17, "#a2714a"); R(8, 7, 22, 13, "#c89a68");
    S(10, 9, 7, 6, "#f2d56b"); S(19, 8, 8, 5, "#8fd0f0"); S(14, 15, 8, 4, "#f08fa8"); S(24, 14, 5, 5, "#a8e0a8");
    px(13, 9, "#e0524f"); px(22, 8, "#e0524f"); px(17, 15, "#e0524f"); px(26, 14, "#e0524f");
    line(13, 9, 22, 8, 1, "#e0524f");
    chair(); legsSeat(); torso(24, 22, P.prj);
    head(26 + (lk < 0 && !think ? 0 : 0), 11 + hb, {
      eyes: think ? "up" : "down", blink: !think && T % 4.3 < 0.13, mouth: think ? "o" : "none", look: think ? 1 : lk, tilt: 0,
    });
    desk();
    S(6, 26, 14, 4, C.paper); R(7, 27, 12, 1, C.line); R(8, 25, 10, 1, "#ddd3bd");
    mug(44, 24); steam(46, 23, ff, 5);
    S(54, 24, 5, 6, "#6a7088"); line(55, 24, 55, 20, 1, "#e0524f"); line(57, 24, 58, 19, 1, "#2a62d0");
    /* دفتر و خط‌خطی‌ها */
    S(22, 24, 21, 6, C.paper); R(22, 24, 1, 6, "#d8cfb8");
    if (e1 >= X0) inkLine(pg * 97 + 1, 26, X0, e1);
    if (e2 >= X0) inkLine(pg * 97 + 2, 28, X0, e2);
    if (c >= 11.4 && c < 12.0) {                                  /* ورق‌زدن: لبه‌ی روشن از راست به چپ رد می‌شه */
      sw = Math.round(seg(c, 11.4, 12.0) * 21);
      if (sw > 0) { R(43 - sw, 25, sw, 4, C.paper); R(43 - sw, 24, 1, 6, "#fffdf4"); }
    } else if (c >= 12.0) R(22, 25, 21, 4, C.paper);
    /* دست چپ: کنارِ دفتر، موقع ورق‌زدن بالا می‌ره */
    q = c >= 11.4 && c < 12.0 ? Math.sin(Math.PI * seg(c, 11.4, 12.0)) * 2 : 0;
    k = limb(25, 25, 25, Math.round(28 - q), P.prj, -1, 30);
    handPen(23, Math.round(27 - q));
    /* دست راست: قلم. آرنج با IK دنبال مچ می‌آد */
    k = think ? limb(38, 25, x + 3, y - 3, P.prj, 1, 29) : limbE(38, 25, Math.round(Math.min(47, Math.max(41, x + 10))), 28, x + 3, y - 3, P.prj);
    px(x, y, "#1a2a6a"); px(x, y - 1, "#2a62d0"); px(x + 1, y - 2, "#2a62d0");
    handPen(x + 1, y - 4);
    px(x + 5, y - 5, "#2a62d0");
    /* فکر کردن: نقطه‌های حبابِ فکر یکی‌یکی می‌آن */
    if (think) {
      k = Math.floor((c - 9.1) / 0.45);
      for (q = 0; q < 3; q++) if (k % 4 > q) { A(0.9); px(42 + q * 3, 12 - q, "#cfd6ee"); A(1); }
    }
  };

  /* استراحت: چای یا قهوه‌ی آروم، بخار، پنجره (آسمونِ واقعی)، گربه‌ی خوابیده؛ هر چند ثانیه یه جرعه */
  function cat(x, y, f) {
    var c = "#d9a066", cd = D(c, 0.25), b = (f >> 3) & 1, w = (f >> 2) & 1;
    S(x, y + 3 - b, 13, 6 + b, c); R(x + 1, y + 2 - b, 11, 1, L(c, 0.25));
    S(x, y, 6, 6, c); R(x, y - 1, 2, 2, c); R(x + 4, y - 1, 2, 2, c); px(x + 1, y, "#f2a0a0"); px(x + 4, y, "#f2a0a0");
    px(x + 1, y + 3, C.ink); px(x + 4, y + 3, C.ink); px(x + 2, y + 4, "#f2a0a0"); px(x + 3, y + 4, "#f2a0a0");
    R(x + 7, y + 4 - b, 1, 3, cd); R(x + 10, y + 4 - b, 1, 3, cd);
    line(x + 12, y + 7, x + 15, y + 5 + w, 1, c); line(x + 15, y + 5 + w, x + 15, y + 2 + w * 2, 1, c);
  }
  /* لیوانِ کج‌شونده برای جرعه: بالای لیوان به سمتِ صورت خم می‌شه (k از ۰ تا ۱) */
  function mugT(x, y, k, c) {
    c = c || C.cup;
    if (k < 0.5) return mug(x, y, c);
    R(x - 1, y, 6, 1, L(c, 0.35)); R(x - 1, y + 1, 1, 1, c); R(x, y + 1, 4, 1, C.coffee); R(x + 4, y + 1, 1, 1, D(c, 0.2));
    R(x - 1, y + 2, 6, 1, c); R(x, y + 3, 6, 2, c); R(x, y + 5, 6, 1, D(c, 0.3)); R(x + 5, y + 3, 1, 2, D(c, 0.18));
    R(x + 5, y + 2, 2, 1, c); R(x + 7, y + 3, 1, 2, c); R(x + 6, y + 5, 2, 1, c);
  }
  /* استراحت: چای. چرخه‌ی ۱۰٫۵ ثانیه‌ای با فازهای جدا: دست به دسته می‌ره، لیوان با ease بالا می‌آد،
     لیوان کج می‌شه و سر کمی عقب می‌ره (چشم‌های خندان)، جرعه، پایین‌آوردن و برگشتِ دست. مچ/آرنج با IK */
  SC.rest = function (f, T, ff) {
    var CY = 10.5, c = T % CY, reach = seg(c, 1.8, 2.4) - seg(c, 7.0, 7.5), lift = seg(c, 2.4, 3.6) - seg(c, 5.8, 7.0),
      tilt = seg(c, 3.6, 4.0) - seg(c, 5.4, 5.8), sip = c >= 3.6 && c < 5.8, ahh = c >= 7.5 && c < 8.3,
      mx = Math.round(lerp(42, 32, lift)), my = Math.round(lerp(23, 17, lift) - Math.sin(Math.PI * lift) * 1.5),
      hx = Math.round(lerp(47, mx + 7, reach)), hy = Math.round(lerp(29, my + 3, reach)),
      hb = Math.sin(T * 1.7) > 0.5 ? 1 : 0, eyes, mouth, lk;
    if (sip || ahh) eyes = "happy"; else if (lift > 0.1) eyes = "open"; else eyes = "half";
    mouth = ahh ? "smile" : sip ? "none" : lift > 0.1 ? "none" : "smile";
    lk = lift > 0.1 && !sip ? 1 : (c > 8.8 ? -1 : 0);
    room("#1f2d44", "#34364a", 6, 52);
    windowSky(6, 5, f, true);
    S(30, 10, 10, 8, "#3d3a5a"); R(32, 12, 6, 4, "#e8c27a"); px(35, 14, "#c0392b");
    chair("#4a6a7a"); legsSeat(); torso(24, 22, P.brk);
    head(26, 10 + hb - (tilt > 0.5 ? 1 : 0), { eyes: eyes, blink: eyes === "half" && T % 3.7 < 0.14, mouth: mouth, look: lk });
    desk(); cat(49, 21, f);
    mugT(mx, my, tilt, "#f0d8c0");
    if (tilt < 0.5) steam(mx + 3, my - 1, ff, 6 - Math.round(lift * 2));
    /* دست چپ: آروم روی میز، با نفس‌کشیدن */
    limb(25, 24, 27, 28 + hb, P.brk, -1, 30);
    hand(26, 27 + hb);
    /* دست راست: از میز تا دسته‌ی لیوان */
    limb(38, 24, hx + 1, hy - 1, P.brk, 1, 30);
    handCup(hx - 1, hy - 2);
    glow(48, 18, 7, "#ffcf70", 0.05);
  };

  /* کتاب: صندلی راحتی، کتاب باز، ورق‌زدن، چراغ ایستاده، میز کوچیک با لیوان */
  SC.read = function (f) {
    var p = f % 16, pg = ((f / 16) | 0) % 3, ln = [[8, 6, 7], [6, 8, 5], [7, 5, 8]][pg], k, foot = f % 12 < 3 ? 1 : 0, lk = [-1, 0, 1, 0][(f >> 1) % 4];
    room("#33263a", "#4a3340", 4, 58);
    S(1, 32, 9, 2, C.wood); R(4, 34, 3, 10, D(C.wood, 0.2)); mug(2, 27, "#e8d0b0"); steam(4, 26, f, 5);
    S(13, 6, 38, 38, "#8a4352"); R(14, 6, 36, 1, L("#8a4352", 0.3));
    for (k = 0; k < 3; k++) { px(22 + k * 10, 11, D("#8a4352", 0.4)); px(22 + k * 10, 20, D("#8a4352", 0.4)); }
    S(8, 24, 9, 20, "#74384a"); S(47, 24, 9, 20, "#74384a"); S(13, 36, 38, 8, "#74384a");
    S(25, 37, 14, 4, C.pants); S(26, 40, 5, 4, C.pants); S(33, 40 + foot, 5, 4 - foot, C.pants); S(25, 43, 7, 2, C.shoe); S(33, 43, 7, 2, C.shoe);
    torso(24, 24, P.acc);
    head(26, 12, { eyes: "down", blink: f % 30 === 0, mouth: "none", look: lk });
    S(21, 26, 22, 13, C.teal); R(22, 27, 10, 11, C.paper); R(33, 27, 9, 11, C.paper); R(32, 27, 1, 11, "#b9ae94");
    for (k = 0; k < 3; k++) { R(23, 29 + k * 3, ln[k], 1, C.line); R(34, 29 + k * 3, ln[(k + 1) % 3], 1, C.line); }
    if (p === 10) { R(29, 24, 7, 13, "#ffffff"); R(36, 25, 1, 12, "#c9bfa8"); R(30, 26, 5, 1, C.line); }
    if (p === 11) { R(23, 27, 9, 11, "#d8cfb8"); R(24, 30, 6, 1, C.line); }
    hand(19, 31); hand(41, 31);
    R(56, 14, 2, 30, "#555a6e"); S(53, 42, 8, 2, "#555a6e"); S(51, 6, 12, 9, C.gold); R(52, 14, 10, 1, "#fff2b0");
    glow(57, 14, 14, "#ffe9a0", 0.09);
  };

  /* خواب: تخت، پتو که بالا و پایین می‌ره، Z های شناور، پنجره‌ی ماه (همیشه شب) */
  var Z5 = ["XXXXX", "...X.", "..X..", ".X...", "XXXXX"], Z3 = ["XXX", ".X.", "XXX"];
  SC.sleep = function (f) {
    var b = (f >> 2) & 1, k, ph, blue = "#5b6fb5";
    room("#1b1f3d", "#30263d", 4, 56);
    windowSky(40, 4, f, false, "night");
    S(3, 18, 5, 26, D(C.wood, 0.25)); R(3, 18, 5, 2, L(C.wood, 0.1));
    S(5, 38, 54, 3, C.wood); S(6, 41, 3, 3, D(C.wood, 0.3)); S(54, 41, 3, 3, D(C.wood, 0.3)); S(57, 28, 4, 16, D(C.wood, 0.25));
    S(8, 34, 50, 5, "#d9d2c2");
    S(8, 27, 15, 8, C.paper); R(9, 29, 13, 1, "#e6dcc6");
    S(20, 31, 6, 5, P.acc);
    head(11, 22, { eyes: "closed", mouth: "none" });
    S(24, 31 + b, 33, 7 - b, blue); R(24, 31 + b, 33, 1, L(blue, 0.35));
    for (k = 0; k < 5; k++) R(28 + k * 6, 32 + b, 2, 5 - b, L(blue, 0.14));
    R(24, 35, 33, 1, D(blue, 0.2));
    for (k = 0; k < 2; k++) {
      ph = (f + k * 10) % 20;
      later((function (ph, k) { return function () { A(Math.max(0.15, 1 - ph / 22)); spr(24 + k * 4 + (ph >> 1), 18 - (ph >> 1) - k * 2, k ? Z5 : Z3, { X: "#cfe0ff" }); A(1); }; })(ph, k));
    }
  };

  /* ما بین گروه: قدم‌زدنِ بی‌هدف توی راهرو، رفت‌وبرگشت، «…» بالای سر */
  function stand(c0, ph, bob, arms) {
    var lf = ph === 0 ? 1 : 0, rt = ph === 2 ? 1 : 0, sw = ph === 0 ? 2 : ph === 2 ? -2 : 0;
    S(c0 - 6 - lf, 35 - lf, 5, 8 + lf, C.pants); S(c0 + 1 + rt, 35 - rt, 5, 8 + rt, C.pants);
    S(c0 - 7 - lf, 42 - lf, 6, 2, C.shoe); S(c0 + 1 + rt, 42 - rt, 6, 2, C.shoe);
    if (arms) arms(sw);
    torso(c0 - 8, 23 + bob, P.acc);
  }
  SC.mabein = function (f) {
    var span = 24, q = f % (span * 2), x = q < span ? q : span * 2 - q, dir = q < span ? 1 : -1, c0 = 20 + x, ph = (f >> 1) % 4, bob = ph % 2, n = (f >> 1) % 4, k;
    room("#2b2f48", "#463d52", 8, 48);
    S(46, 8, 14, 33, "#6b4a35"); S(48, 11, 10, 12, "#7d5a42"); S(48, 25, 10, 14, "#7d5a42"); disc(48, 30, 1, C.gold);
    S(8, 9, 12, 9, "#3d3a5a"); R(10, 11, 8, 5, "#7aa6d8"); R(10, 13, 8, 1, "#e8c27a");
    S(26, 8, 10, 7, "#3d3a5a"); R(28, 10, 6, 3, "#f08fa8");
    stand(c0, ph, bob, null);
    arm(c0 - 7, 26 + bob, c0 - 9, 30 + bob, c0 - 8 + (ph === 0 ? -1 : ph === 2 ? 1 : 0), 33 + bob, P.acc);
    arm(c0 + 6, 26 + bob, c0 + 8, 30 + bob, c0 + 8 + (ph === 0 ? 1 : ph === 2 ? -1 : 0), 33 + bob, P.acc);
    head(c0 - 6, 12 + bob, { eyes: "open", blink: f % 18 === 0, mouth: "none", look: dir });
    A(0.9);
    for (k = 0; k < n; k++) px(c0 + 7 + k * 3, 9, "#cfd6ee");
    A(1);
  };

  /* شل و ول: ولو روی مبل جلوی تلویزیون، چشم نیمه‌باز، خمیازه‌ی گاه‌به‌گاه */
  SC.shel = function (f) {
    var t = f % 20 < 10 ? 0 : 1, yawn = f % 28 >= 16 && f % 28 < 22, fl = [0, 1, 0, 2, 1, 0, 2, 1][f % 8];
    room("#1f3438", "#3a3446", 6, 54);
    S(8, 21, 48, 15, "#3f6d73"); R(14, 24, 1, 10, D("#3f6d73", 0.2)); R(49, 24, 1, 10, D("#3f6d73", 0.2));
    S(6, 34, 52, 8, "#356066"); R(31, 35, 1, 6, D("#356066", 0.25));
    S(2, 26, 8, 17, "#2f5459"); S(54, 26, 8, 17, "#2f5459");
    S(12, 42, 40, 2, C.wood); R(14, 44, 2, 1, D(C.wood, 0.3)); R(48, 44, 2, 1, D(C.wood, 0.3));
    S(40, 38, 8, 4, "#e0524f"); R(41, 39, 6, 1, "#f2d56b"); S(14, 40, 6, 2, "#e8e0cc");
    torso(24, 32, P.acc);
    S(25, 38, 14, 4, C.pants); S(26, 38, 6, 4, D(C.pants, 0.1)); S(26, 39, 5, 3, C.shoe); S(34, 39, 5, 3, C.shoe);
    head(26 + t * 2, 22, { eyes: yawn ? "closed" : "half", mouth: yawn ? "open" : "none", look: 0 });
    if (yawn) hand(32 + t * 2, 30); else arm(25, 34, 22, 38, 30, 40, P.acc);
    arm(38, 34, 42, 37, 36, 38, P.acc);
    S(36, 36, 4, 2, "#3a3a4e"); px(37, 36, "#e0524f");
    later(function () { A(0.05 + fl * 0.035); R(2, 20, 60, 24, "#8fc0ff"); A(1); });
  };

  /* خیالات: زل‌زدن به بالا، چونه روی دست، حباب فکر با آیکون‌های در حال عوض‌شدن */
  var ICONS = [
    [".rrr.rrr.", "rrRrrrrrr", "rRRrrrrrr", "rrrrrrrrr", ".rrrrrrr.", "..rrrrr..", "...rrr...", "....r...."],
    ["....y....", "....y....", "...yyy...", "yyyyyyyyy", ".yyyYyyy.", "..yyyyy..", "..yy.yy..", ".yy...yy.", ".y.....y."],
    ["...bbb....", "..bbbbb.bb", ".bbbbbbbbbb", "bbbbbbbbbbb", ".bbbbbbbbb."],
    ["...vvvvvv", "...vVvvvv", "...v...v.", "...v...v.", "vvv.vvv.v", "vvv.vvv..", ".v...v...".replace(".v...v...", "........ ")],
  ];
  var IMAP = { r: "#e0524f", R: "#ff9a96", y: "#e8b030", Y: "#fff0a0", b: "#7fb0e0", v: "#8a6fd8", V: "#b9a6f4" };
  SC.khial = function (f) {
    var sw = (f >> 3) & 1, b = (f >> 2) & 1, ic = (f >> 4) % 4, j;
    room("#2a2a4a", "#3a3250", 6, 52);
    windowSky(6, 5, f, true);
    chair(); legsSeat(); torso(24, 22, P.acc);
    head(26 + sw, 10, { eyes: "up", blink: f % 26 === 0, mouth: "none" });
    desk(); plant(48, 15, f + 4);
    arm(25, 24, 22, 29, 25, 21, P.acc); arm(38, 24, 42, 28, 38, 28, P.acc);
    later(function () { A(1); });
    S(36, 2 + b, 26, 17, "#ffffff"); R(37, 3 + b, 24, 1, "#ffffff"); R(35, 4 + b, 28, 13, "#ffffff");
    disc(36, 21, 2, "#ffffff"); disc(33, 25, 1, "#ffffff");
    spr(44, 6 + b, ICONS[ic], IMAP);
    for (j = 0; j < 3; j++) px(38 + j * 9, 15 + b, "#e8ecf8");
  };

  /* سوشال: ایستاده با گوشی، حباب‌های چت که یکی‌یکی میان، قلب بالا می‌ره */
  function bub(x, y, w, h, c, t, tail) {
    R(x + 1, y, w - 2, h, c); R(x, y + 1, w, h - 2, c); R(x + 1, y + h, 2, 1, c); if (tail) px(x + 1, y + h + 1, c);
    R(x + 2, y + 2, w - 5, 1, t); if (h > 6) R(x + 2, y + 4, w - 8, 1, t);
  }
  SC.social = function (f) {
    var p = f % 36, g = (f >> 1) & 1, c0 = 32, th = (f >> 1) & 1;
    room("#2a2744", "#3e3150", 12, 40);
    plant(2, 20, f); S(52, 28, 10, 13, "#4d6a8a"); R(53, 29, 8, 5, "#7aa6d8"); S(54, 36, 6, 3, "#e8c27a");
    stand(c0, -1, 0, null);
    head(c0 - 6, 12, { eyes: "down", blink: f % 24 === 0, mouth: p >= 20 && p < 30 ? "smile" : "none" });
    arm(c0 - 7, 26, c0 - 10, 32, c0 - 3, 31, P.acc); arm(c0 + 6, 26, c0 + 9, 32, c0 + 3, 31, P.acc);
    S(c0 - 2, 27, 5, 8, "#222733"); R(c0 - 1, 28, 3, 6, g ? "#7fd0ff" : "#bfe9ff"); px(c0, 30, "#ffffff");
    hand(c0 - 3, 33); hand(c0 + 1, 33); px(c0 + 3 - th, 30, C.skin);
    if (p >= 4) bub(40, 3, 20, 9, "#ffffff", "#8a93a6", true);
    if (p >= 10) bub(3, 8, 21, 9, P.acc, "#ffffff", true);
    if (p >= 16) bub(38, 17, 22, 9, "#ffffff", "#8a93a6", true);
    if (p >= 24) spr(46, 28 - (p - 24), ICONS[0], IMAP);
    if (p < 4 || (p >= 8 && p < 10) || (p >= 14 && p < 16)) { A(0.9); px(44, 7, "#8a93a6"); px(47 + th, 7, "#8a93a6"); px(50, 7, "#8a93a6"); A(1); }
  };

  /* ───── گربه‌ی ولگرد ─────
     از تکه ساخته می‌شه (بدن، سر، دم، پاها جدا)، پس پا و دم مستقل انیمیت می‌شن؛ بعد با خط دورِ دستی روی همه‌چیز کشیده می‌شه.
     سه حالت: راه‌رفتن (چرخه‌ی ۴ فازیِ مورب)، نشستن (نگاه به بیننده، پلک، تکون گوش، دم) و خواب (کلاف، نفس‌کشیدن) */
  var CMAP = { c: "#d9a066", l: "#ebbf8a", d: "#a8723f", w: "#f6e8cf", k: "#1b1526", n: "#f08c96", e: "#f2a0a0" };
  function cgrid(w, h) { var g = [], j; for (j = 0; j < h; j++) g.push(rp(".", w).split("")); return g; }
  function gp(g, x, y, ch) { if (y >= 0 && y < g.length && x >= 0 && x < g[0].length) g[y][x] = ch; }
  function gr(g, x, y, w, h, ch) { for (var j = 0; j < h; j++) for (var i = 0; i < w; i++) gp(g, x + i, y + j, ch); }
  function gs(g) { return g.map(function (r) { return r.join(""); }); }
  function cleg(g, x, lift, body, paw) { var n = lift ? 2 : 3; gr(g, x, 9, 2, n, body); gr(g, x, 8 + n, 2, 1, paw); }
  function ctail(g, cells, tip) { cells.forEach(function (p, i) { gp(g, p[0], p[1], i === cells.length - 1 ? tip : "c"); }); }

  function catWalk(p, tw) {
    var g = cgrid(19, 12), a = [1, 0, -1, 0][p], al = p === 3, b = [-1, 0, 1, 0][p], bl = p === 1, i;
    cleg(g, 6 + a, al, "d", "d"); cleg(g, 9 + b, bl, "d", "d");                      /* پاهای دورتر، تیره‌تر */
    ctail(g, [[2, 5], [1, 4], [1, 3], [0, 2], [0 + tw, 1], [1 + tw, 0]], "d");
    gr(g, 5, 3, 8, 1, "l"); gr(g, 4, 4, 10, 1, "c"); gr(g, 3, 5, 11, 2, "c"); gr(g, 4, 7, 10, 1, "c"); gr(g, 5, 8, 8, 1, "w");
    for (i = 6; i <= 12; i += 3) { gp(g, i, 3, "d"); gp(g, i, 4, "d"); gp(g, i - 1, 6, "d"); }
    gr(g, 13, 2, 6, 5, "c"); gr(g, 13, 2, 6, 1, "l");                                /* سر */
    gp(g, 14, 0, "c"); gp(g, 13, 1, "c"); gp(g, 14, 1, "e"); gp(g, 17, 0, "c"); gp(g, 17, 1, "e"); gp(g, 18, 1, "c");
    gp(g, 14, 4, "k"); gp(g, 17, 4, "k"); gr(g, 15, 5, 2, 2, "w"); gp(g, 15, 5, "n"); gp(g, 16, 5, "n");
    gp(g, 15, 2, "d"); gp(g, 16, 2, "d");
    cleg(g, 4 + b, bl, "c", "w"); cleg(g, 11 + a, al, "c", "w");                     /* پاهای نزدیک‌تر */
    return gs(g);
  }
  function catSit(blink, tw, ear) {
    var g = cgrid(14, 14), E = blink ? "d" : "k";
    ctail(g, [[10, 12], [11, 12], [12, 12], [12, 11], [12 + tw, 10]], "d");
    gr(g, 3, 7, 6, 1, "c"); gr(g, 2, 8, 8, 1, "c"); gr(g, 1, 9, 10, 3, "c");        /* بدن */
    gr(g, 5, 7, 2, 5, "w"); gr(g, 3, 9, 2, 3, "c"); gr(g, 7, 9, 2, 3, "c");
    gr(g, 1, 12, 4, 1, "w"); gr(g, 7, 12, 4, 1, "w"); gp(g, 1, 10, "d"); gp(g, 10, 10, "d"); gp(g, 1, 11, "d"); gp(g, 10, 11, "d");
    gr(g, 2, 2, 8, 1, "l"); gr(g, 1, 3, 10, 3, "c"); gr(g, 2, 6, 8, 1, "c");        /* سر */
    gp(g, 2, 1, "c"); gp(g, 3, 1, "e"); gp(g, 8, 1, "e"); gp(g, 9, 1, "c");
    if (!ear) gp(g, 2, 0, "c");
    gp(g, 9, 0, "c");
    gp(g, 3, 4, E); gp(g, 8, 4, E);
    gr(g, 4, 5, 4, 2, "w"); gp(g, 5, 5, "n"); gp(g, 6, 5, "n");
    gp(g, 5, 3, "d"); gp(g, 6, 3, "d"); gp(g, 1, 4, "d"); gp(g, 10, 4, "d");
    return gs(g);
  }
  function catSleep(br) {
    var g = cgrid(17, 9);
    if (br) gr(g, 4, 3, 8, 1, "c");
    gr(g, 3, 4, 10, 1, "l"); gr(g, 1, 5, 13, 2, "c"); gr(g, 2, 7, 11, 1, "c");        /* بدن کلاف */
    gp(g, 5, 4, "d"); gp(g, 8, 4, "d"); gp(g, 6, 5, "d"); gp(g, 9, 5, "d");
    gr(g, 2, 7, 9, 1, "d"); gp(g, 1, 6, "d");                                         /* دم دورِ بدن */
    gr(g, 12, 4, 4, 1, "c"); gr(g, 11, 5, 6, 3, "c");                                 /* سر روی دست‌ها */
    gp(g, 12, 3, "c"); gp(g, 15, 3, "c"); gp(g, 12, 4, "e"); gp(g, 15, 4, "e");
    gp(g, 13, 5, "k"); gp(g, 14, 5, "k"); gr(g, 14, 6, 3, 1, "w"); gp(g, 16, 6, "n");
    gr(g, 11, 7, 4, 1, "w");
    return gs(g);
  }
  function catState(f) {
    var lo = 6, hi = Math.max(lo + 24, W - 26), wk = Math.round((hi - lo) / 1.3), t = f % (2 * wk + 190);
    if (t < wk) return { m: "walk", x: lo + ((hi - lo) * t) / wk, d: 1 };
    if (t < wk + 50) return { m: "sit", x: hi, d: -1 };
    if (t < 2 * wk + 50) return { m: "walk", x: hi - ((hi - lo) * (t - wk - 50)) / wk, d: -1 };
    return { m: "sleep", x: lo, d: 1 };
  }
  function wanderCat(f, ff) {
    var s = catState(ff), ol = "#2a1830", x = Math.round(s.x), p = Math.floor(ff * 0.75) & 3, tw = Math.floor(ff * 0.5) & 1, sw, br, zz;
    if (s.m === "walk") {
      A(0.28); R(x + 2, 46, 15, 2, "#000010"); A(1);
      sprO(x, 35, catWalk(p, tw), CMAP, s.d < 0, ol);
    } else if (s.m === "sit") {
      sw = [0, 1, 1, 0][Math.floor(ff * 0.35) & 3];
      A(0.28); R(x + 1, 46, 11, 2, "#000010"); A(1);
      sprO(x, 33, catSit(f % 31 === 0, sw, f % 43 === 7), CMAP, false, ol);
    } else {
      br = Math.floor(ff / 7) & 1; zz = (f >> 2) % 3;
      A(0.28); R(x + 1, 46, 15, 2, "#000010"); A(1);
      sprO(x, 39, catSleep(br), CMAP, false, ol);
      A(0.8); spr(x + 13 + zz, 35 - zz * 2, ["XX", ".X", "XX"], { X: "#cfe0ff" }); A(1);
    }
  }

  /* ذره‌های گرد و غبارِ نور */
  function dust(f, ff) {
    for (var i = 0; i < 8; i++) {
      var x = (hh(7, i) % W + Math.floor(ff * (0.2 + (i % 3) * 0.12))) % W, y = 6 + (hh(9, i) % 30) + Math.round(Math.sin(f * 0.12 + i * 1.7) * 2);
      A(0.2 + 0.25 * ((f + i * 3) % 6 < 3 ? 1 : 0)); px(x, y, "#fff3d6");
    }
    A(1);
  }
  /* تیره‌شدنِ ملایمِ لبه‌ها: عمق می‌ده و لبه‌ی بُرشِ بوم رو نرم می‌کنه */
  function vignette() {
    var i, n = Math.min(7, W >> 3);
    for (i = 0; i < n; i++) { A(0.3 - i * 0.04); R(i, 0, 1, H, "#0a0614"); R(W - 1 - i, 0, 1, H, "#0a0614"); }
    for (i = 0; i < 4; i++) { A(0.2 - i * 0.05); R(0, i, W, 1, "#0a0614"); }
    A(1);
  }

  /* ───── خط دور خودکار: هر پیکسلِ خالیِ کنارِ یک شیء، با رنگِ تیره‌شده‌ی همان شیء پر می‌شه ───── */
  function outline() {
    var id, d, out = [], x, y, i, j, k, nx, ny, r, g, b, n, nb = [[0, -1], [-1, 0], [1, 0], [0, 1]];
    try { id = cx.getImageData(0, 0, W, H); } catch (e) { return; }
    d = id.data;
    for (y = 0; y < H; y++)
      for (x = 0; x < W; x++) {
        i = (y * W + x) * 4;
        if (d[i + 3] >= 24) continue;
        r = g = b = n = 0;
        for (k = 0; k < 4; k++) {
          nx = x + nb[k][0]; ny = y + nb[k][1];
          if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
          j = (ny * W + nx) * 4;
          if (d[j + 3] >= 220) { r += d[j]; g += d[j + 1]; b += d[j + 2]; n++; }
        }
        if (n) out.push(i, r / n, g / n, b / n);
      }
    for (k = 0; k < out.length; k += 4) {
      i = out[k];
      d[i] = out[k + 1] * 0.3 + 10; d[i + 1] = out[k + 2] * 0.3 + 6; d[i + 2] = out[k + 3] * 0.3 + 22; d[i + 3] = 255;
    }
    cx.putImageData(id, 0, 0);
  }

  /* ───── اندازه: عرضِ بوم از روی جای خالیِ کنار تایمر حساب می‌شه ───── */
  function setW(nw) {
    W = Math.max(SW, Math.min(MAXW, nw));
    OX = (W - SW) >> 1;
    cv.width = W; cv.height = H;
    cv.style.width = W * ZS + "px"; cv.style.height = H * ZS + "px";
  }
  function resize() {
    var cs = getComputedStyle(root), z = parseFloat(cs.getPropertyValue("--pxz")), pad, cw, nw;
    ZS = z > 0 ? z : 2;
    pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
    cw = root.clientWidth - pad;
    nw = cw > 0 ? Math.ceil(cw / ZS) : SW;
    nw = Math.max(SW, Math.min(MAXW, nw));
    if (nw === W && cv.width === W && cv.height === H) return false;
    setW(nw);
    return true;
  }

  /* ───── حلقه‌ی انیمیشن ───── */
  function lite() { try { return localStorage.getItem("zk.fxlite") === "1"; } catch (e) { return false; } }
  function still() { return !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches); }
  function colors() {
    var cs = getComputedStyle(document.documentElement);
    function v(n, d) { return cs.getPropertyValue(n).trim() || d; }
    P.acc = v("--study", "#a8621f"); P.prj = v("--prj", "#7a5bd0"); P.brk = v("--brk", "#2f6f68"); P.mut = v("--muted", "#8b93a0"); P.bg = v("--bg", "#18141f");
    if (!/^#[0-9a-f]{6}$/i.test(P.acc)) P.acc = "#a8621f";
    if (!/^#[0-9a-f]{6}$/i.test(P.prj)) P.prj = "#7a5bd0";
    if (!/^#[0-9a-f]{6}$/i.test(P.brk)) P.brk = "#2f6f68";
    if (!/^#[0-9a-f]{6}$/i.test(P.bg)) P.bg = "#18141f";
    P.hair = "#34283d"; P.hairL = "#5e4a6e"; P.hairD = "#1f1729";
  }
  function runQ(q) {
    for (var i = 0; i < q.length; i++) { cx.save(); cx.globalAlpha = 1; q[i](); cx.restore(); }
  }
  function draw(tt) {
    if (tt != null) T = tt;
    FF = T * 5; f = Math.floor(FF);
    colors();
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1; cx.globalCompositeOperation = "source-over"; cx.clearRect(0, 0, W, H);
    QB.length = 0; QA.length = 0;
    cx.translate(OX, 0);
    (SC[cur] || SC.idle)(f, T, FF);
    cx.setTransform(1, 0, 0, 1, 0, 0); cx.globalAlpha = 1;
    outline();
    cx.globalCompositeOperation = "destination-over";
    runQ(QB);
    cx.globalCompositeOperation = "source-over"; cx.globalAlpha = 1;
    runQ(QA);
    dust(f, FF);
    if (cur !== "rest") wanderCat(f, FF);
    vignette();
    cx.globalAlpha = 1;
  }
  function visible() { return root.offsetParent !== null; }
  function stop() { if (raf) cancelAnimationFrame(raf); raf = 0; }
  /* rAF با محدودکننده‌ی نرخ: ۱۵ فریم در ثانیه (۸ در حالت کم‌مصرف). زمانِ انیمیشن از ساعتِ واقعیه، نه از شمارنده‌ی فریم،
     پس اگه یه فریم دیر برسه حرکت کند نمی‌شه */
  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (now - last < 1000 / (lite() ? 8 : FPS) - 3) return;
    last = now;
    if (document.hidden || !visible()) return;
    draw((now - t0) / 1000);
  }
  function start() {
    stop();
    resize();
    if (document.hidden) return;
    if (still()) { draw(0); return; }
    draw(T);
    raf = requestAnimationFrame(function (now) { t0 = now - T * 1000; last = now; frame(now); });
  }
  function set(k) {
    if (!SC[k]) k = "idle";
    if (k === cur && raf) return;
    var changed = k !== cur;
    cur = k;
    if (changed) { T = 0; f = 0; }
    root.title = LABEL[k] || "";
    root.setAttribute("aria-label", LABEL[k] || "");
    start();
  }
  document.addEventListener("visibilitychange", function () { if (document.hidden) stop(); else start(); });
  if (window.ResizeObserver) new ResizeObserver(function () { if (resize()) draw(); }).observe(root);
  else window.addEventListener("resize", function () { if (resize()) draw(); });
  root.setAttribute("role", "img");
  set("idle");

  window.ZKPixel = {
    set: set, pick: pick, scenes: SC, rules: RULES,
    /* فقط برای تست: یک فریم مشخص از یک حالت، با عرضِ دلخواه */
    _draw: function (k, fr, w, t) { cur = k; if (w) setW(w); draw(t != null ? t : fr / 5); },
  };
})();
