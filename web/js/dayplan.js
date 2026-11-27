/* برنامه‌ی امروز — صفحه‌ی /dayplan (و داخل پنجره‌ی صفحه‌ی اصلی با ?embed=1)
   برای هر زیرمتریکِ هدف‌های ددلاین‌دار مقدارِ یک روز (و بازه‌ی کلیِ روز) را تعیین می‌کنی؛ امروز یا هر روزِ آینده تا ددلاین.
   روز با نوارِ روزها (یا ?day=YYYY-MM-DD، یا parent.__zkDpDay داخل پنجره) انتخاب می‌شود؛ پیش‌نویسِ هر روز تا «ثبت» نگه داشته می‌شود
   و «ثبت» همه‌ی روزهای ویرایش‌شده را یک‌جا می‌نویسد.
   ذخیره: st.dayPlan با ZK.pickSet و PUT /api/tasks؛ منطقِ تعهد و هشدارها در web/js/zk/16-daypick.js. */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); },
    H = 36e5,
    esc = ZK.esc,
    EMBED = new URLSearchParams(location.search).get("embed") === "1",
    DFMT = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" }),
    DSHORT = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "short" }),
    DNUM = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { day: "numeric" }),
    ST = {}, realToday = "", day = "", drafts = {}, cache = {}, touched = {}, winStart = "", saving = false;

  function en(s) { /* ارقام فارسی/عربی و جداکننده‌ی اعشار ← لاتین */
    return String(s).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); })
      .replace(/[٠-٩]/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".indexOf(d); }).replace(/[٫،,]/g, ".");
  }
  // «۱٫۵» یا «1:30» (فقط ساعتی) ← {v}؛ خالی ← {v:null}؛ نامعتبر ← {err:true}
  function parseVal(txt, time) {
    var t = en(txt).trim(), p;
    if (!t) return { v: null };
    if (time && /^\d+:\d{1,2}$/.test(t)) { p = t.split(":"); return { v: +p[0] + +p[1] / 60 }; }
    if (!/^(\d+\.?\d*|\.\d+)$/.test(t)) return { err: true };
    return { v: +t };
  }
  function fmt(v) { return String(Math.round(v * 100) / 100); }
  function toast(t, err) { var m = $("#msg"); m.textContent = t; m.className = "dp-msg" + (err ? " err" : ""); }
  function dk(g, m) { return g.id + "|" + m.id; }

  // مقدارِ پیشنهادیِ یک زیرمتریک (به واحدِ ورودی: ساعت یا عدد) یا null
  function suggest(R) {
    if (!R.hasTarget || R.done || !(R.quota > 0)) return null;
    if (R.type === "count") return R.quota;
    var q = R.quota / H, r = Math.round(q * 4) / 4;
    return r > 0 ? r : 0.25;
  }
  // هدف‌های فعالِ روزِ d (پیش‌فرض: روزِ انتخاب‌شده) با برنامه‌ی همان روز
  function activeIn(st, dd) {
    var now = Date.now();
    return ZK.dayGoals(st, now, dd).map(function (g) {
      var P = ZK.goalPlan(st, g, now, dd);
      return { g: g, P: P, ms: ZK.goalMetrics(g) };
    });
  }
  /* وضعیتِ «اگه پیش‌نویسِ روزهای ویرایش‌شده‌ی دیگر هم ثبت بشه»: سهمیه‌ی هر روز تعهدِ روزهای قبلش را حساب می‌کند،
     پس پیشنهادِ پس‌فردا باید تعهدِ ثبت‌نشده‌ی فردا را هم ببیند. روزِ بازِ فعلی وارد نمی‌شود (سهمیه‌اش به آن وابسته نیست). */
  function eff() {
    var st2 = Object.assign({}, ST, { dayPlan: JSON.parse(JSON.stringify(ST.dayPlan || {})) });
    Object.keys(touched).forEach(function (d) {
      if (!touched[d] || d === day || !cache[d]) return;
      activeIn(ST, d).forEach(function (o) {
        o.ms.forEach(function (m) {
          var x = cache[d][dk(o.g, m)], p = x ? parseVal(x.v, m.type === "time") : { v: null };
          ZK.pickSet(st2, o.g, m, d, p.err ? null : p.v, x ? x.slot : "");
        });
      });
    });
    return st2;
  }
  function active(d) { return activeIn(eff(), d || day); }
  function initDrafts() {
    drafts = {};
    active().forEach(function (o) {
      o.ms.forEach(function (m, i) {
        var pk = ZK.pickGet(ST, o.g.id, m.id, day), sg = suggest(o.P.metrics[i]);
        drafts[dk(o.g, m)] = pk ? { v: fmt(pk.v), slot: pk.slot || "" } : { v: sg === null ? "" : fmt(sg), slot: "" };
      });
    });
    cache[day] = drafts;
  }
  // آخرین روزی که یک هدف ددلاین دارد (برای حدِ بالای انتخابِ روز)
  function lastDay() {
    var m = realToday;
    (ST.goals || []).forEach(function (g) { if (g.deadline && g.show !== false && g.deadline > m) m = g.deadline; });
    return m;
  }
  function addDays(k, n) { return ZK.key(ZK.add(new Date(k + "T12:00"), n)); }
  function isToday() { return day === realToday; }
  function dayLabel() { return isToday() ? "امروز" : "این روز"; }
  function setDay(k) {
    var max = lastDay();
    if (!/^\d{4}-\d\d-\d\d$/.test(k || "") || k < realToday) k = realToday;
    if (k > max) k = max;
    day = k;
    if (!winStart || day < winStart || day > addDays(winStart, 6)) winStart = day <= addDays(realToday, 6) ? realToday : day;
    drafts = touched[day] ? cache[day] : null; /* ویرایش‌نشده: دوباره از سهمیه‌ی روز بساز (تعهدِ روزهای قبلش ممکن است عوض شده باشد) */
    if (!drafts) initDrafts();
    $("#date").textContent = DFMT.format(new Date(day + "T12:00"));
    $("#ttl").textContent = isToday() ? "برنامه‌ی امروز" : "برنامه‌ی روز";
    $("#save").textContent = isToday() ? "ثبت برنامه‌ی امروز" : "ثبت برنامه‌ها";
    $("#hint").textContent = isToday()
      ? "برای هر هدف مشخص کن امروز چقدر پیشش می‌بری. عددِ پیش‌فرض همون سهمیه‌ی ددلاینه؛ هر چقدر خواستی کم یا زیادش کن و اگه خواستی بازه‌ی کلیِ روز (صبح، ظهر، عصر، شب) رو هم بزن. خالی‌گذاشتنِ یه ردیف یعنی برای امروز تعهدی نداره. از نوارِ بالا می‌تونی برای روزهای بعد هم برنامه بریزی."
      : "داری برای یه روزِ بعد برنامه می‌ریزی. سهمیه‌ی پیشنهادی با حساب‌کردنِ تعهدهای ثبت‌شده‌ی روزهای قبلش (از امروز) درمیاد. «ثبت» همه‌ی روزهایی که ویرایش کردی رو یک‌جا می‌نویسه؛ بعدش می‌تونی از «چیدمانِ این روز» تعهدها رو روی ساعت‌های همون روز بچینی.";
    var pl = $("#planLink");
    pl.href = "/plan?day=" + day;
    pl.hidden = false;
    render();
    paintStrip();
    toast("");
  }
  // نوارِ روزها: ۷ روز از winStart؛ نقطه = برای آن روز تعهد ثبت شده، ● ویرایش‌نشده‌ی ثبت‌نشده = ✎
  function planned(k) { return !!(ST.dayPlan && ST.dayPlan[k] && Object.keys(ST.dayPlan[k]).length); }
  function paintStrip() {
    var max = lastDay(), h = "";
    for (var i = 0; i < 7; i++) {
      var k = addDays(winStart, i);
      if (k > max) break;
      h += '<button type="button" class="dd' + (k === day ? " on" : "") + (planned(k) ? " pl" : "") + (touched[k] ? " ed" : "") + '" data-d="' + k + '" aria-pressed="' + (k === day) + '">' +
        "<small>" + (k === realToday ? "امروز" : esc(DSHORT.format(new Date(k + "T12:00")))) + "</small><b>" + esc(DNUM.format(new Date(k + "T12:00"))) + "</b></button>";
    }
    $("#strip").innerHTML = h;
    $("#dPrev").disabled = day <= realToday;
    $("#dNext").disabled = day >= max;
  }

  /* وضعیتِ فرضیِ «اگه همین مقدارها ثبت بشن» برای هشدارها و ظرفیت */
  function hypo(o) {
    var st2 = eff();
    o.ms.forEach(function (m) {
      var d = drafts[dk(o.g, m)], p = parseVal(d.v, m.type === "time");
      ZK.pickSet(st2, o.g, m, day, p.err ? null : p.v, d.slot);
    });
    return st2;
  }
  function paintWarn(o) {
    var box = document.querySelector('.wn[data-w="' + CSS.escape(String(o.g.id)) + '"]');
    if (box) box.innerHTML = ZK.dayWarns(hypo(o), o.g, Date.now(), day).map(esc).join("<br>");
  }
  function paintCap() {
    var box = $("#cap"), ms = 0, any = false;
    active().forEach(function (o) {
      o.ms.forEach(function (m) {
        if (m.type !== "time") return;
        var p = parseVal(drafts[dk(o.g, m)].v, true);
        if (!p.err && p.v !== null) { ms += p.v * H; any = true; }
      });
    });
    box.hidden = !any;
    if (!any) return;
    var cap = ZK.capacity(ST, day);
    box.className = "dp-cap" + (ms > cap ? " warn" : "");
    box.textContent = "مجموعِ ساعت‌های تعهدی: " + ZK.hm(ms) + " · ظرفیت " + dayLabel() + " " + ZK.hm(cap) + (ms > cap ? " ⚠ بیشتر از ظرفیته" : "");
  }

  function rowHtml(o, m, R) {
    var d = drafts[dk(o.g, m)], time = m.type === "time", L = ZK.leadTxt(R), info = [ZK.mtotal(R)], sg = suggest(R);
    if (R.done) info.push("کامل شد ✓");
    else if (L.txt) info.push(L.txt);
    return '<div class="mr" data-k="' + esc(dk(o.g, m)) + '"><div class="mh"><b>' + (time ? "◷ " : "# ") + esc(m.name) + '</b><span class="mt">' + esc(info.join(" · ")) + "</span></div>" +
      '<div class="mi"><input type="text" inputmode="decimal" autocomplete="off" data-in value="' + esc(d.v) + '" placeholder="' + (time ? "ساعت" : "مقدار") + '" aria-label="مقدارِ ' + dayLabel() + ' ' + esc(m.name) + '">' +
      '<span class="u">' + (time ? "ساعت" : esc(m.unit || "عدد")) + "</span>" +
      (R.hasTarget && !R.done ? '<span class="sg">سهمیه‌ی ددلاین: ' + esc(ZK.mv(R, R.quota)) + "</span>" : R.hasTarget ? "" : '<span class="sg">فقط ثبت</span>') + "</div>" +
      '<div class="sl" role="group" aria-label="بازه‌ی کلیِ روز">' + ZK.SLOTS.map(function (s) {
        return '<button type="button" data-slot="' + s[0] + '" aria-pressed="' + (d.slot === s[0]) + '">' + s[1] + "</button>";
      }).join("") + "</div>" +
      (day < lastDay() ? '<div class="cp">این فعالیت رو برای <input type="number" data-n min="1" max="60" value="6" inputmode="numeric" aria-label="تعداد روزهای بعد"> روزِ بعدش هم بگذار <button type="button" data-copy title="مقدار و بازه‌ی همین ردیف رو برای روزهای بعد کپی کن">کپی</button></div>' : "") + "</div>";
  }
  function render() {
    var L = active(), h;
    if (!L.length)
      h = '<p class="dp-empty">هدفِ ددلاین‌داری برای ' + dayLabel() + ' نداری. از <a href="/goals" target="_top">صفحه‌ی اهداف</a> یکی بساز.</p>';
    else
      h = L.map(function (o) {
        var sub = [o.P.left > 1 ? ZK.fa(o.P.left - 1) + " روز بعدِ این روز تا ددلاین" : "ددلاینِ " + (isToday() ? "امروزه" : "همین روزه")];
        if (o.P.frac !== null) sub.push(ZK.fa(Math.round(o.P.frac * 100)) + "٪ پیشرفت");
        return '<section class="gc" data-g="' + esc(o.g.id) + '" style="--c:' + esc(o.g.color || "var(--study)") + '"><div class="gc-h"><b>' + esc(o.g.name) + "</b><small>" + esc(sub.join(" · ")) + "</small>" +
          '<div class="gc-act"><button type="button" data-fill="' + esc(o.g.id) + '" title="همه‌ی ردیف‌ها رو روی سهمیه‌ی ددلاین بذار">پیشنهاد سهمیه</button>' +
          '<button type="button" data-zero="' + esc(o.g.id) + '" title="در این روز روی این هدف کار نمی‌کنم">' + (isToday() ? "امروز نه" : "این روز نه") + '</button></div></div>' +
          o.ms.map(function (m, i) { return rowHtml(o, m, o.P.metrics[i]); }).join("") +
          '<p class="wn" data-w="' + esc(o.g.id) + '"></p></section>';
      }).join("");
    $("#goals").innerHTML = h;
    L.forEach(paintWarn);
    paintCap();
    $("#save").disabled = !L.length;
  }

  function byId(gid) { return active().filter(function (o) { return String(o.g.id) === String(gid); })[0]; }
  $("#goals").addEventListener("input", function (e) {
    if (!e.target.hasAttribute("data-in")) return;
    var row = e.target.closest(".mr"), gid = e.target.closest(".gc").getAttribute("data-g");
    drafts[row.getAttribute("data-k")].v = e.target.value;
    touched[day] = true;
    var o = byId(gid);
    if (o) paintWarn(o);
    paintCap();
    toast("");
  });
  $("#goals").addEventListener("click", function (e) {
    var b = e.target.closest("button"), o;
    if (!b) return;
    if (b.hasAttribute("data-copy")) {
      var row = b.closest(".mr");
      return copyRow(row.getAttribute("data-k"), row.querySelector("[data-n]").value);
    }
    if (b.hasAttribute("data-slot")) {
      var d = drafts[b.closest(".mr").getAttribute("data-k")], s = b.getAttribute("data-slot");
      d.slot = d.slot === s ? "" : s;
      touched[day] = true;
      Array.prototype.forEach.call(b.parentNode.children, function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-slot") === d.slot)); });
      return;
    }
    if (b.hasAttribute("data-fill") || b.hasAttribute("data-zero")) touched[day] = true;
    if (b.hasAttribute("data-fill") && (o = byId(b.getAttribute("data-fill")))) {
      o.ms.forEach(function (m, i) { var sg = suggest(o.P.metrics[i]); if (sg !== null) drafts[dk(o.g, m)].v = fmt(sg); });
      render();
    } else if (b.hasAttribute("data-zero") && (o = byId(b.getAttribute("data-zero")))) {
      o.ms.forEach(function (m) { drafts[dk(o.g, m)].v = "0"; });
      render();
    }
  });

  function save() {
    if (saving) return;
    var dp = JSON.parse(JSON.stringify(ST.dayPlan || {})), st2 = { dayPlan: dp }, bad = null, n = 0,
      days = Object.keys(touched).filter(function (k) { return touched[k] && cache[k]; });
    if (days.indexOf(day) < 0) days.push(day); /* روزِ باز همیشه ثبت می‌شود (پذیرفتنِ پیشنهادها) */
    days.sort();
    days.forEach(function (d) {
      if (bad) return;
      var dr = cache[d];
      active(d).forEach(function (o) {
        o.ms.forEach(function (m) {
          var x = dr[dk(o.g, m)];
          if (!x || bad) return;
          var p = parseVal(x.v, m.type === "time");
          if (p.err) { bad = { d: d, t: "«" + m.name + "»: مقدارِ نامعتبر. فقط عدد بنویس (ساعتی هم «۱:۳۰» می‌شه)." }; return; }
          ZK.pickSet(st2, o.g, m, d, p.v, x.slot);
        });
      });
      n++;
    });
    if (bad) { if (bad.d !== day) setDay(bad.d); return toast(bad.t, true); }
    saving = true;
    toast("در حال ذخیره…");
    ZK.put("/api/tasks", { dayPlan: st2.dayPlan }).then(function () {
      saving = false;
      ST.dayPlan = st2.dayPlan;
      touched = {};
      toast(n > 1 ? "برنامه‌ی " + ZK.fa(n) + " روز ثبت شد ✓" : isToday() ? "برنامه‌ی امروز ثبت شد ✓" : "برنامه‌ی این روز ثبت شد ✓");
      if (EMBED) {
        parent.postMessage({ dayplan: "saved" }, location.origin);
        parent.postMessage({ dayplan: "close" }, location.origin);
      } else { render(); paintStrip(); }
    }).catch(function () {
      saving = false;
      toast("ذخیره نشد؛ سرویس زمان خالص در حال اجراست؟", true);
    });
  }
  $("#save").onclick = save;
  function close() {
    if (EMBED) parent.postMessage({ dayplan: "close" }, location.origin);
    else location.href = "/";
  }
  $("#later").onclick = close;

  // روزِ درخواستی: ?day= (صفحه‌ی مستقل)، parent.__zkDpDay (پنجره‌ی صفحه‌ی اصلی؛ یک‌بار مصرف)، وگرنه روزِ جاری
  function wantedDay(keep) {
    var w = new URLSearchParams(location.search).get("day") || "";
    if (EMBED) {
      try { if (parent.__zkDpDay) { w = parent.__zkDpDay; parent.__zkDpDay = ""; } } catch (e) { /* بدونِ دسترسی به والد */ }
      if (!w && keep) w = keep;
    }
    return w;
  }
  function load(keep) {
    return fetch("/api/state", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
      ST = s || {};
      realToday = ZK.key(new Date());
      cache = {}; touched = {}; winStart = ""; drafts = {};
      setDay(wantedDay(keep) || realToday);
    }).catch(function () { toast("ارتباط با سرور برقرار نشد.", true); });
  }
  $("#strip").addEventListener("click", function (e) {
    var b = e.target.closest("[data-d]");
    if (b) setDay(b.getAttribute("data-d"));
  });
  /* کپیِ «یک فعالیت» (یک ردیف: مقدار و بازه‌اش) از روزِ باز برای N روزِ بعدش؛ بقیه‌ی ردیف‌های آن روزها دست نمی‌خورند.
     فقط روی پیش‌نویس است تا «ثبت». روزهایی که هدفِ آن ردیف در آن‌ها فعال نیست (بعد از ددلاین) رد می‌شوند. */
  function copyRow(k, n) {
    n = Math.max(1, Math.min(60, parseInt(n, 10) || 0));
    var here = day, max = lastDay(), src = drafts[k], done = 0;
    if (!src) return;
    for (var i = 1; i <= n; i++) {
      var d = addDays(here, i);
      if (d > max) break;
      if (!touched[d]) { day = d; initDrafts(); day = here; } /* پیش‌نویسِ تازه‌ی آن روز (روزهای ویرایش‌شده حفظ می‌شوند) */
      var dr = cache[d];
      if (!dr || !dr[k]) continue;                           /* این فعالیت در آن روز فعال نیست */
      dr[k] = { v: src.v, slot: src.slot || "" };
      touched[d] = true;
      done++;
    }
    drafts = cache[here];
    paintStrip();
    toast(done ? "این فعالیت برای " + ZK.fa(done) + " روزِ بعد کپی شد؛ برای ذخیره «ثبت» رو بزن." : "روزِ بعدی برای کپی نبود (تا ددلاین).", !done);
  }
  $("#dPrev").onclick = function () { setDay(addDays(day, -1)); };
  $("#dNext").onclick = function () { setDay(addDays(day, 1)); };

  if (EMBED) { /* داخل پنجره‌ی صفحه‌ی اصلی */
    $("#homeLink").hidden = true;
    var cb = $("#closeBtn");
    cb.hidden = false;
    cb.onclick = close;
    document.addEventListener("keydown", function (e) { if (e.key === "Escape") close(); }); /* Esc داخل iframe به والد نمی‌رسد */
    window.addEventListener("message", function (e) {
      if (e.origin !== location.origin || !e.data) return;
      if (e.data.dayplan === "refresh") load(); /* هر بار که پنجره دوباره باز می‌شود: از سرور تازه بخوان (روز: parent.__zkDpDay یا امروز) */
    });
  }
  load();
})();
