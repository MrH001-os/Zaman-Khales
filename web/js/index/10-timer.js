  /* ---- timer ---- */
  function elapsed() {
    return S.cur ? (Date.now() - S.cur.a) / 1000 : 0;
  }
  var CLS = { w: "study", b: "brk" },
    locked = false,
    gedit = false;
  // ساخت یک دکمه‌ی کنترل تایمر
  function btn(c, a, t) {
    return (
      '<button class="' + c + '" data-a="' + a + '">' + t + "</button>"
    );
  }
  // نوار تایمر: وضعیت، عدد ساعت، چیپ گروه‌ها و دکمه‌ها
  // چیپ‌های گروه؛ گروه‌های هم‌سرگروه (g.p) زیر یک «پوشه» جمع می‌شن (پوشه‌ای که گروهِ فعلی توشه همیشه بازه)
  var openFolders = {};
  function groupChip(x, g) {
    return (
      '<button type="button" class="gchip' + (x.n === g ? " on" : "") + (gedit ? " ed" : "") + '" style="--gc:' + x.c + '" data-g="' + esc(x.n) + '">' +
      esc(x.n) + (x.dir === "down" ? " ⬇" : x.dir === "neutral" ? " ○" : "") + "</button>"
    );
  }
  function groupChips(g) {
    var out = "", seen = {};
    S.groups.forEach(function (x) {
      if (!x.p) { out += groupChip(x, g); return; }
      if (seen[x.p]) return;
      seen[x.p] = 1;
      var kids = S.groups.filter(function (z) { return z.p === x.p; }),
        open = gedit || openFolders[x.p] || kids.some(function (z) { return z.n === g; });
      out += '<button type="button" class="gchip fold' + (open ? " on" : "") + '" data-fold="' + esc(x.p) + '">📁 ' + esc(x.p) + " (" + ZK.fa(kids.length) + ") " + (open ? "▾" : "▸") + "</button>";
      if (open) out += kids.map(function (z) { return groupChip(z, g); }).join("");
    });
    return out;
  }
  function renderTop() {
    var t = S.cur ? S.cur.t : "",
      c = CLS[t] || "",
      g = S.cur && S.cur.g ? S.cur.g : S.g;
    $("accent").className = "accent" + (c ? " " + c : "");
    $("pill").className = "pill" + (c ? " " + c : "");
    $("pillText").textContent =
      t === "w"
        ? "در حال کار · " + g + (S.cur.sub ? " · " + S.cur.sub : "")
        : t === "b"
          ? "در حال استراحت"
          : "آماده شروع";
    $("clock").className =
      "clock" + (t === "w" ? " s" : t === "b" ? " b" : "");
    $("clock").textContent = fmt(elapsed());
    $("grp").innerHTML =
      groupChips(g) +
      '<button type="button" class="gchip add" data-add="1">+</button><button type="button" class="gchip add' +
      (gedit ? " on" : "") +
      '" data-edit="1" title="ویرایش گروه‌ها">✎</button>';
    /* قفل روشن: دکمه‌ی پایان نیست؛ فقط شروع/ادامه/استراحت و عوض‌کردن گروه */
    var endBtn = locked ? "" : btn("b-end", "x", "پایان");
    $("ctl").innerHTML = !t
      ? btn("b-start", "w", "شروع کار")
      : t === "b"
        ? btn("b-start", "w", "ادامه کار") + endBtn
        : btn("b-brk", "b", "استراحت") + endBtn;
  }
  // بستن بازه‌ی در حال اجرا و ثبتش در segs
  function closeCur() {
    if (S.cur) {
      var n = Date.now();
      if (n - S.cur.a >= 1000) {
        var sg = {
          t: S.cur.t,
          a: S.cur.a,
          b: n,
          sid: S.cur.sid,
          g: S.cur.g,
          fid: S.cur.fid,
        };
        if (S.cur.sub) sg.sub = S.cur.sub; /* زیرگروهِ انتخاب‌شده موقع کار */
        S.segs.push(sg);
      }
      S.cur = null;
    }
  }
  /* سوییچ در حالت قفل: بازه‌ی جاری بسته و جلسه تمام می‌شه، و id جلسه‌ی تمام‌شده برگردانده می‌شه
     تا پنجره‌ی «این جلسه چی بود؟» بازش کنیم (یا null اگه چیزی ثبت نشده بود، مثلاً کمتر از ۱ ثانیه). */
  function endForSwitch() {
    var sid0 = S.sid;
    closeCur();
    finish();
    return sid0 && sesById(sid0) ? sid0 : null;
  }
  // زیرگروهِ پرکارِ جلسه از روی بازه‌هایی که موقع کار برچسب خورده‌اند ("" اگه هیچ‌کدام)
  function domSub(id) {
    var m = {},
      best = "",
      bv = 0;
    S.segs.forEach(function (g) {
      if (g.sid === id && g.t === "w" && g.sub) m[g.sub] = (m[g.sub] || 0) + g.b - g.a;
    });
    Object.keys(m).forEach(function (k) {
      if (m[k] > bv) {
        bv = m[k];
        best = k;
      }
    });
    return best;
  }
  // پایان جلسه: ساختن جلسه از بازه‌های هم‌sid و باز کردن پنجره‌ی نام‌گذاری
  function finish() {
    var id = S.sid,
      a = null,
      b = null;
    S.segs.forEach(function (g) {
      if (g.sid === id) {
        if (a === null || g.a < a) a = g.a;
        if (b === null || g.b > b) b = g.b;
      }
    });
    var fx = S.fid ? flexLatest(S.fid) : null;
    S.sid = null;
    S.fid = null;
    S.sub = "";
    if (a === null) return null;
    if (fx) {
      /* جلسه‌ی بلوک منعطف: موضوعش از قبل معلومه (اسم بلوک)، پس پنجره‌ی نام‌گذاری لازم نیست.
         هم‌نام بودن با موضوعِ یه هدف، خودکار به پیش‌بینی اون هدف کمک می‌کنه. */
      S.sessions.push({ id: id, a: a, b: b, sub: fx.label || "", note: "" });
      return null;
    }
    /* اگه موقع کار زیرگروه انتخاب شده بود، پنجره‌ی نام‌گذاری با همون (پرکارترینشان) پر می‌شه */
    S.sessions.push({ id: id, a: a, b: b, sub: domSub(id), note: "" });
    /* گروهِ «بدون زیرگروه» (✎ ویرایش گروه‌ها): پنجره‌ی «این جلسه چی بود؟» اصلاً باز نمی‌شود */
    var lastW = null;
    S.segs.forEach(function (g) { if (g.sid === id && g.t === "w") lastW = g; });
    var lg = lastW && lastW.g ? S.groups.filter(function (z) { return z.n === lastW.g; })[0] : null;
    if (lg && (lg.nosub !== undefined ? !!lg.nosub : lg.dir === "neutral")) return null;
    S.pending = id;
    return id;
  }
