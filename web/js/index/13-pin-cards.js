  /* ---- سنجاق‌کردنِ کارت‌ها و پاپ‌اپِ «همه‌ی کارت‌ها» ----
     پاپ‌اپ همان کارت‌های خلاصه‌ی امروز را کامل نشان می‌دهد؛ هر کارت یک 📌 دارد و
     کارتِ سنجاق‌شده در ستونِ خلاصه‌ی امروز (کنار ساعت‌ها) می‌ماند.
     سنجاق‌ها در state.ui.pins ذخیره می‌شوند تا بین تب‌ها و دستگاه‌ها یکی باشند. */
  var popFilter = "all";
  /* حالتِ نمایش: live = امروز (همه‌چیز فعال) | past = گذشته (فقط عادت‌های تیک‌زدنی قابل ویرایش) | future = آینده (فقط‌خواندنی) */
  var viewMode = "live";
  var POP_TABS = [
    ["all", "همه"],
    ["goal", "اهداف"],
    ["block", "بلوک‌ها"],
    ["habit", "عادت‌ها"],
    ["ctr", "غیرزمانی"],
    ["task", "تسک‌ها و رویدادها"],
  ];
  function pinsOf() {
    var p = S.ui && S.ui.pins;
    return Array.isArray(p)
      ? p.filter(function (x) { return typeof x === "string"; })
      : [];
  }
  /* کارتِ هدف‌هایی که برای آن روز تعهدشان بسته شده خودکار توی خلاصه‌ی امروز می‌آیند (autoKeys، هر رندر پر می‌شود)؛
     کاربر با 📌 می‌تواند یکی را کنار بگذارد (state.ui.unpins) یا هر کارتِ دیگری را اضافه کند (state.ui.pins) */
  var autoKeys = [];
  function unpinsOf() {
    var p = S.ui && S.ui.unpins;
    return Array.isArray(p)
      ? p.filter(function (x) { return typeof x === "string"; })
      : [];
  }
  function isShown(k) {
    return pinsOf().indexOf(k) >= 0 || (autoKeys.indexOf(k) >= 0 && unpinsOf().indexOf(k) < 0);
  }
  function togglePin(k) {
    var p = pinsOf(),
      u = unpinsOf(),
      auto = autoKeys.indexOf(k) >= 0,
      was = isShown(k);
    if (was) {
      if (p.indexOf(k) >= 0) p.splice(p.indexOf(k), 1);
      if (auto && u.indexOf(k) < 0) u.push(k);
    } else {
      if (u.indexOf(k) >= 0) u.splice(u.indexOf(k), 1);
      if (!auto && p.indexOf(k) < 0) p.push(k);
    }
    S.ui = S.ui || {};
    S.ui.pins = p;
    S.ui.unpins = u;
    ZK.put("/api/tasks", { ui: S.ui }).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
    renderToday();
  }
  function cardWrap(k, html, pinned) {
    return (
      '<div class="zc" data-k="' + esc(k) + '"><button type="button" class="zpin' + (pinned ? " on" : "") +
      '" data-pin="' + esc(k) + '" aria-pressed="' + (pinned ? "true" : "false") + '" title="' +
      (pinned ? "برداشتن از کنار ساعت" : "سنجاق کنار ساعت") + '">📌</button>' + html + "</div>"
    );
  }
  function popOpen() {
    var p = $("zpop");
    return !!p && p.classList.contains("show");
  }
  function openPop() {
    $("zpop").classList.add("show");
    renderToday();
  }
  function closePop() {
    $("zpop").classList.remove("show");
  }
  // دکمه‌اش در منوی دایره‌ای (dock.js) است
  if (window.ZKDock) ZKDock.add({ id: "cards", icon: "🗂️", label: "همه‌ی کارت‌ها", key: "KeyC", order: 1, open: openPop, close: closePop, isOpen: popOpen });
  // کاربر وسط تایپِ یک مقدار است؟ آن‌وقت بازسازیِ آن بخش مقدار نیمه‌نوشته را پاک می‌کند
  function typingIn(c) {
    var ae = document.activeElement;
    return !!(ae && ae.hasAttribute && (ae.hasAttribute("data-min") || ae.hasAttribute("data-cin") || ae.hasAttribute("data-hv")) && c.contains(ae));
  }
  function paintPop(ent, infoHtml, pins) {
    var counts = { all: ent.length };
    ent.forEach(function (e) { counts[e.tab] = (counts[e.tab] || 0) + 1; });
    $("zpTabs").innerHTML = POP_TABS.filter(function (t) { return t[0] === "all" || counts[t[0]]; })
      .map(function (t) {
        return '<button type="button" class="zp-tab' + (t[0] === popFilter ? " on" : "") + '" data-tab="' + t[0] + '">' +
          t[1] + "<small>" + ZK.fa(counts[t[0]] || 0) + "</small></button>";
      }).join("");
    $("zpCap").innerHTML = infoHtml;
    var body = $("zpBody");
    if (typingIn(body)) return;
    var secs = [], idx = {};
    ent.forEach(function (e) {
      if (popFilter !== "all" && e.tab !== popFilter) return;
      if (!(e.sec in idx)) { idx[e.sec] = secs.length; secs.push({ t: e.sec, l: [] }); }
      secs[idx[e.sec]].l.push(e);
    });
    var h = secs.map(function (s) {
      return '<div class="ts-sec zp-sec">' + esc(s.t) + " <small>" + ZK.fa(s.l.length) + '</small></div><div class="zp-grid">' +
        s.l.map(function (e) { return cardWrap(e.k, e.h, isShown(e.k)); }).join("") + "</div>";
    }).join("") || '<div class="ts-empty">چیزی برای نمایش نیست.</div>';
    if (body._h !== h) {
      body._h = h;
      var st0 = body.scrollTop;
      body.innerHTML = h;
      body.scrollTop = st0;
    }
  }
  // ساختن کارت «خلاصه‌ی امروز» و پاپ‌اپ همه‌ی کارت‌ها
  function renderToday() {
    var el = $("todaySum");
    if (!el) return;
    var realToday = key(Date.now());
    viewMode = !sel || sel === realToday ? "live" : sel < realToday ? "past" : "future";
    var real = Date.now(),
      today = sel || key(real), /* روزِ نمایش‌داده‌شده = روزِ ساعت‌ها (sel) */
      t0 = dayStart(today),
      t1 = t0 + 24 * H,
      /* گذشته: «الان» = آخرِ همان روز؛ آینده: اولِ همان روز (همه‌چیز در انتظار) */
      now = viewMode === "live" ? real : viewMode === "past" ? t1 - 1 : t0 - 1,
      list = dayTasks(today),
      tasks = list.filter(ZK.isTask),
      events = list.filter(function (t) { return t.kind === "event"; }),
      habits = list.filter(function (t) { return t.kind === "habit"; }),
      fxList = ZK.flexFor(S, today),
      fxBlocks = fxList.filter(function (f) { return f.type !== "habit"; }),
      fxHabits = fxList.filter(function (f) { return f.type === "habit"; }),
      ctrList = ZK.counterFor(S, today),
      h = "",
      ent = [];
    $("tsDate").textContent = dfmt ? dfmt.format(new Date(t0 + 12 * H)) : today;
    $("tsTitle").textContent = viewMode === "live" ? "خلاصه‌ی امروز" : "خلاصه‌ی روز";
    $("resched").hidden = viewMode !== "live";

    /* همه‌ی کارت‌ها یک بار ساخته می‌شن؛ بعد یا توی پاپ‌اپ می‌رن یا (اگه سنجاق شده باشن) کنار ساعت */
    fxBlocks.forEach(function (f) { ent.push({ k: "f" + f.id, tab: "block", sec: "بلوک‌ها", h: fxItem(f, now, today) }); });
    fxHabits.forEach(function (f) { ent.push({ k: "f" + f.id, tab: "habit", sec: "عادت‌های منعطف", h: fxItem(f, now, today) }); });
    ctrList.forEach(function (c) { ent.push({ k: "c" + c.id, tab: "ctr", sec: "تسک‌های غیرزمانی", h: ctrItem(c, now, today) }); });
    tasks.forEach(function (t) { ent.push({ k: "t" + t.id, tab: "task", sec: "تسک‌ها", h: tsItem(t, now) }); });
    events.forEach(function (t) { ent.push({ k: "t" + t.id, tab: "task", sec: "رویدادها", h: tsItem(t, now) }); });
    habits.forEach(function (t) { ent.push({ k: "t" + t.id, tab: "habit", sec: "عادت‌ها", h: tsItem(t, now) }); });

    autoKeys = [];
    var byId = {},
      goals = (S.goals || []).filter(function (g) { return g.deadline && g.show !== false; }),
      qs = 0,
      hasPlan = false;
    ZK.items(S, now).forEach(function (x) { byId[x.id] = x; });
    var future = viewMode === "future",
      pickedGoals = [];
    goals.forEach(function (g) {
      var it = byId["g" + g.id];
      if (!it) return;
      if (future && g.deadline < today) return; /* روزِ آینده: هدفی که تا آن روز تمام شده نشان داده نمی‌شود */
      var fc = "";
      if (g.deadline) {
        /* روزِ آینده: برنامه‌ی (سهمیه و تعهدِ) همان روز، با کارِ انجام‌شده تا الانِ واقعی */
        var P = future ? ZK.goalPlan(S, g, real, today) : ZK.goalPlan(S, g, now),
          F = ZK.forecast(P);
        if (future && P.picked) pickedGoals.push("g" + g.id);
        /* فقط هدف‌هایی که برای این روز تعهدِ بیشتر از صفر بسته‌ای (تعهدِ ۰ یعنی «امروز نه») */
        if (P.metrics.some(function (m) { return m.hasPick && m.pick > 0; }) ||
          P.subjects.some(function (x) { return x.pick > 0; })) autoKeys.push("g" + g.id);
        hasPlan = true;
        qs += P.subjects.reduce(function (n, s) { return n + (s.plan == null ? s.quota : s.plan); }, 0); /* برنامه‌ی ساعتیِ امروز: تعهد، وگرنه سهمیه */
        if (P.isMetrics) {
          ent.push({ k: "g" + g.id, tab: "goal", sec: "اهداف", h: goalCard(g, P, F, future ? today : undefined) });
          return;
        }
        fc = '<p class="fc ' + F.tone + '">' + F.lines.map(esc).join("<br>") + "</p>";
      }
      ent.push({
        k: "g" + g.id, tab: "goal", sec: "اهداف",
        h: '<div class="ts-goal" style="--c:' + esc(it.color) + '"><div class="gh"><b>' + esc(it.label) +
          "</b><span>" + esc(it.text) + "</span></div>" + tsBar(it.frac, it.color) + fc + "</div>",
      });
    });

    var info = ""; /* چیپ‌ها، پیشرفت، کار امروز و ظرفیت: توی پاپ‌اپ نشون داده می‌شن، نه توی خلاصه‌ی امروز */
    var chips = [];
    if (tasks.length) chips.push(ZK.fa(tasks.length) + " تسک");
    if (events.length) chips.push(ZK.fa(events.length) + " رویداد");
    if (habits.length) chips.push(ZK.fa(habits.length) + " عادت");
    if (fxBlocks.length) chips.push(ZK.fa(fxBlocks.length) + " بلوک");
    if (fxHabits.length) chips.push(ZK.fa(fxHabits.length) + " منعطف");
    if (ctrList.length) chips.push(ZK.fa(ctrList.length) + " غیرزمانی");
    if (goals.length) chips.push(ZK.fa(goals.length) + " هدف");
    if (chips.length)
      info += '<div class="ts-chips">' + chips.map(function (c) { return '<span class="ts-chip">' + c + "</span>"; }).join("") + "</div>";

    var dt = dayTaskStats(today);
    if (dt.n)
      info += '<div class="ts-prog"><div class="l"><span>پیشرفت تسک‌های امروز</span><b>' + ZK.fa(dt.pct) + "٪</b></div>" +
        tsBar(dt.pct / 100) +
        '<div class="l" style="margin:5px 0 0"><span>' + durTxt(dt.done) + " از " + durTxt(dt.planned) + "</span></div></div>";
    var work = ZK.workIn(S, t0, t1, now);
    if (viewMode === "live") h += tsFocus(list, now, t1, work) || ""; /* «الان/بعدی» فقط وقتی چیزی در جریانه */
    info += '<div class="ts-work">کار ثبت‌شده‌ی ' + (viewMode === "live" ? "امروز" : "این روز") + ": <b>" + durTxt(work) + "</b></div>";

    /* بلوک‌های منعطف هم از ظرفیت روز خرج می‌کنن؛ اگه اسمشون موضوعِ یه هدفِ ددلاین‌دار باشه،
       همون ساعت‌ها جزو سهمیه‌ی هدف حساب شده و دوباره جمع نمی‌شه */
    var subj = {}, flexMs = 0, capHtml = "";
    goals.forEach(function (g) {
      (g.subjects || []).forEach(function (x) { subj[x.name] = 1; });
    });
    fxBlocks.forEach(function (f) { if (!subj[f.label]) flexMs += ZK.flexTarget(f); });
    if (hasPlan || flexMs > 0) {
      var cap = ZK.capacity(S, today),
        tot = qs + flexMs;
      capHtml = '<div class="ts-cap' + (tot > cap ? " warn" : "") + '">ظرفیت امروز ' + durTxt(cap) +
        " · مجموع " + (flexMs > 0 ? (hasPlan ? "سهمیه‌ها و بلوک‌ها " : "بلوک‌ها ") : "سهمیه‌ها ") + durTxt(tot) + (tot > cap ? " ⚠ بیشتر از ظرفیته" : "") + "</div>";
    }
    info += capHtml;

    /* کارت‌های سنجاق‌شده، به ترتیبِ سنجاق‌کردن */
    var pm = {}, pins = pinsOf();
    ent.forEach(function (e) { pm[e.k] = e; });
    var shown = pins.filter(function (k) { return pm[k]; });
    autoKeys.forEach(function (k) {
      if (pm[k] && isShown(k) && shown.indexOf(k) < 0) shown.push(k);
    });
    /* روزِ آینده: رویدادها و هدف‌هایی که برای آن روز تعهد بسته‌ای همیشه توی خلاصه‌ی روز می‌آیند، سنجاق باشند یا نه */
    if (viewMode === "future") {
      events.forEach(function (t) {
        if (shown.indexOf("t" + t.id) < 0) shown.push("t" + t.id);
      });
      pickedGoals.forEach(function (k) {
        if (pm[k] && shown.indexOf(k) < 0) shown.push(k);
      });
    }
    var ph = shown.map(function (k) { return pm[k].h; }).join(""); /* بدون دکمه‌ی 📌؛ سنجاق فقط توی پاپ‌اپ عوض می‌شه */
    if (viewMode !== "live")
      h = '<div class="ts-lockbar ' + viewMode + '">' +
        (viewMode === "past"
          ? "📜 روزِ گذشته — فقط عادت‌های تیک‌زدنی (◇) قابل ویرایش‌اند."
          : "🗓️ روزِ آینده — تسک‌ها و رویدادها فقط‌خواندنی‌اند؛ تعهدِ هدف‌ها را از اینجا می‌بندی و می‌چینی.") +
        ' <span class="ts-lbact">' +
        (viewMode === "future"
          ? '<button type="button" class="b-mini" data-dpday="1" title="سهمیه و تعهدِ هدف‌ها برای این روز">🗓️ برنامه‌ریزی این روز</button>' +
            '<a class="b-mini" href="/plan?day=' + esc(today) + '" title="تعهدها را روی ساعت‌های این روز بچین">چیدمانِ این روز</a>'
          : "") +
        '<button type="button" class="b-mini" data-gotoday="1">برگشت به امروز</button></span></div>' + h;
    if (ph) h += ph;
    else if (ent.length) h += '<div class="ts-empty">برای این روز تعهدی نبسته‌ای؛ کارت‌ها رو با دکمه‌ی 🗂️ (بالا سمت چپ) باز کن و سنجاق کن تا اینجا بیان.</div>';
    else h += '<div class="ts-empty">' + (viewMode === "live" ? "امروز" : "در این روز") + ' تسک یا رویدادی نداری. از 📅 تقویم اضافه کن.</div>';

    if (!typingIn(el) && el._h !== h) {
      el._h = h;
      el.innerHTML = h;
    }
    if (popOpen()) paintPop(ent, info, pins);
  }
