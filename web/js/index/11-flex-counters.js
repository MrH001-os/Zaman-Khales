  /* ---- بلوک‌های منعطف: شروع از کارت خلاصه‌ی امروز ---- */
  function flexLatest(id) {
    var best = null;
    (S.flex || []).forEach(function (f) {
      if (f.id === id && (!best || (f.from || "") >= (best.from || ""))) best = f;
    });
    return best;
  }
  function flexToday(id) {
    return ZK.flexFor(S, key(Date.now())).filter(function (f) { return f.id === id; })[0] || null;
  }
  function startFlex(id) {
    var f = flexToday(id);
    if (!f || f.type === "habit") return;
    if (S.cur && S.cur.fid === id) {
      if (S.cur.t === "b") act("w"); /* روی استراحتِ همین بلوک: ادامه */
      return;
    }
    var prev = null;
    if (S.cur) {
      /* تایمر دیگه‌ای در حال اجراست: اول همون بسته می‌شه.
         با قفلِ روشن هم جلسه تموم می‌شه و پنجره‌ی «این جلسه چی بود؟» باز می‌شه */
      if (locked) prev = endForSwitch();
      else {
        closeCur();
        prev = finish();
      }
    }
    var g = ZK.flexGroup(f);
    ensureG(g, f.color);
    S.g = g;
    S.sub = "";
    S.fid = id;
    if (!S.sid) S.sid = Date.now(); /* finish() بالا sid رو null کرده، پس بعد از سوییچ همیشه جلسه‌ی تازه‌ست */
    S.cur = { t: "w", a: Date.now(), sid: S.sid, g: g, fid: id };
    sel = key(Date.now());
    save();
    render();
    if (prev !== null) openModal(prev); /* جلسه‌ی قبلیِ بی‌نام، مثل پایان عادی */
  }
  function toggleFlexDone(id) {
    /* روزِ نمایش‌داده‌شده (sel)، نه لزوماً امروز؛ آینده قفل است */
    var day = sel || key(Date.now());
    if (day > key(Date.now())) return;
    var f = ZK.flexFor(S, day).filter(function (x) { return x.id === id; })[0];
    if (!f || f.type !== "habit") return;
    var k = ZK.flexDoneKey(f, day);
    S.flexDone = S.flexDone || {};
    if (S.flexDone[k]) delete S.flexDone[k];
    else S.flexDone[k] = 1;
    ZK.put("/api/tasks", { flexDone: S.flexDone }).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
    renderToday();
    /* تازه تیک خورد و زیرمتریک دارد: مکان‌نما می‌رود روی اولین ورودی */
    if (S.flexDone[k] && ZK.habitSubs(f).length)
      [$("zpop"), $("todaySum")].some(function (box) {
        var i = box && box.querySelector('[data-hf="' + id + '"] input');
        if (i && i.offsetParent !== null) { i.focus(); return true; }
        return false;
      });
  }
  /* مقدارِ یک زیرمتریکِ عادت برای روزِ نمایش‌داده‌شده؛ خالی = پاک‌کردن. بدون رندرِ دوباره، تا Tab بین ورودی‌ها نپرد */
  function setHabitVal(id, subId, raw) {
    var day = sel || key(Date.now());
    if (day > key(Date.now())) return;
    var f = ZK.flexFor(S, day).filter(function (x) { return x.id === id; })[0];
    if (!f || !ZK.habitSubs(f).some(function (m) { return m.id === subId; })) return;
    ZK.habitValSet(S, f, day, subId, raw === "" ? null : parseFloat(raw));
    ZK.put("/api/tasks", { flexVals: S.flexVals }).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
  }
  /* ---- تسک‌های غیرزمانی (مقدارمحور): ثبت از کارت خلاصه‌ی امروز ---- */
  function counterToday(id) {
    return ZK.counterFor(S, key(Date.now())).filter(function (c) { return c.id === id; })[0] || null;
  }
  // delta: افزودن/کاستن به مقدار امروز؛ abs: جایگزین‌کردن مقدار امروز
  function setCounter(id, delta, abs) {
    var c = counterToday(id);
    if (!c) return;
    var d = key(Date.now()),
      cur = ZK.counterInfo(S, c, d).today;
    ZK.counterSet(S, c, d, abs !== undefined ? abs : cur + delta);
    ZK.put("/api/tasks", { counts: S.counts }).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
    renderToday();
    barsTick();
  }
  // تسک غیرزمانی: عنوان و چیپ، نوار، یک خطِ یادداشت (واحد فقط توی چیپ) و یک ردیفِ دکمه
  function ctrItem(c, now, today) {
    var I = ZK.counterInfo(S, c, today),
      col = esc(vivid(c.color)),
      u = esc(c.unit || ""),
      nt = ["امروز " + ZK.num(I.today)],
      cls = I.done ? " ok" : "";
    if (!I.done) {
      if (I.lead < 0) {
        nt.push("⚠ " + ZK.fa(-I.lead) + " عقب");
        cls += " miss";
      } else if (I.lead > 0) nt.push(ZK.fa(I.lead) + " جلو");
      else nt.push("طبق برنامه");
      nt.push("سهمیه " + ZK.num(I.quota));
      nt.push(ZK.fa(I.daysLeft) + " روز مونده");
    } else nt.push("هدف کامل شد 🎉");
    return (
      '<div class="ts-item ctr' + cls + '" style="--c:' + col + '">' +
      '<div class="r1"><span class="lb"><b class="gl" style="color:' + col + '">#</b> ' + esc(c.label || "تسک") +
      '</span><span class="chip">' + (I.done ? "✓ " : "") + ZK.num(I.total) + " از " + ZK.num(I.target) + " " + u + "</span></div>" +
      tsBar(I.frac, c.color) +
      '<div class="tm sub">' + nt.map(esc).join(" · ") + "</div>" +
      (viewMode !== "live" ? "" : '<div class="ctr-act">' +
      '<button type="button" class="fx" data-cadd="' + c.id + '" data-n="-1" title="یکی کم کن">−۱</button>' +
      '<button type="button" class="fx pri" data-cadd="' + c.id + '" data-n="1">+۱</button>' +
      '<input type="number" step="any" inputmode="decimal" placeholder="مقدار" data-cin="' + c.id + '" aria-label="مقدار امروز" title="عدد منفی از امروز کم می‌کنه">' +
      '<button type="button" class="fx" data-cplus="' + c.id + '" title="این مقدار به امروز اضافه بشه (منفی = کم کردن)">افزودن</button>' +
      "</div>") + "</div>"
    );
  }
  /* ---- هدف مادر: کارتِ جمع‌وجور با زیرمتریک‌ها (ساعتی از تایمر، عددی با ثبت سریع) ---- */
  // ثبت/کم‌کردنِ مقدارِ امروزِ یک زیرمتریکِ عددی؛ لاگِ تغییر (clog) هم برای تحلیل جدا ذخیره می‌شه
  function setMetric(gid, mid, delta) {
    var g = (S.goals || []).filter(function (x) { return String(x.id) === String(gid); })[0],
      m = g && ZK.goalMetrics(g).filter(function (x) { return x.id === mid; })[0];
    if (!m || m.type === "time") return;
    var d = key(Date.now()),
      cur = +((S.counts || {})[ZK.counterKey({ id: ZK.metricKey(g, m) }, d)]) || 0,
      ent = ZK.metricSet(S, g, m, d, cur + delta);
    if (!ent.dv) return;
    ZK.put("/api/tasks", { counts: S.counts, clogAdd: [ent] }).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
    renderToday();
    barsTick();
  }
  function metricRow(g, R, vc) {
    var L = ZK.leadTxt(R),
      nt = viewMode === "future" ? [] : ["امروز: " + ZK.mv(R, R.today)],
      cls = R.hasTarget ? (R.done ? " ok" : L.behind ? " miss" : "") : " log",
      act = "";
    var dw = viewMode === "future" ? "این روز" : "امروز";
    if (R.hasPick) nt.push("تعهد " + dw + ": " + ZK.mv(R, R.pick) + (R.slot ? " · " + ZK.slotName(R.slot) : ""));
    if (R.hasTarget && !R.done) {
      nt.push("سهمیه‌ی " + dw + ": " + ZK.mv(R, R.quota));
      if (L.txt) nt.push(L.txt);
    } else if (R.done) nt.push("کامل شد ✓");
    if (R.type === "count" && viewMode === "live")
      act =
        '<div class="gm-act" data-mg="' + esc(g.id) + '" data-mm="' + esc(R.id) + '">' +
        '<button type="button" data-ma="n" data-n="-1" title="یکی کم کن">−۱</button>' +
        '<button type="button" class="pri" data-ma="n" data-n="1">+۱</button>' +
        '<input type="number" step="any" inputmode="decimal" placeholder="مقدار" data-min aria-label="مقدار ' + esc(R.name) + '">' +
        '<button type="button" data-ma="add" title="این مقدار به امروز اضافه بشه (منفی = کم کردن)">افزودن</button></div>';
    return (
      '<div class="gm-row' + cls + '"><div class="gm-h"><span class="gm-n">' + (R.type === "time" ? "◷ " : "# ") + esc(R.name) +
      '</span><span class="gm-v">' + esc(ZK.mtotal(R)) + "</span></div>" +
      (R.hasTarget ? tsBar(R.frac, vc) : "") +
      '<div class="gm-s">' + nt.map(esc).join(" · ") + "</div>" + act + "</div>"
    );
  }
  // day (اختیاری): کلیدِ روزِ آینده‌ای که کارت برایش ساخته می‌شود (هشدارها و برچسب‌ها مال همان روز)
  function goalCard(g, P, F, day) {
    var vc = vivid(g.color),
      M = P.metrics.slice().sort(function (a, b) { return (b.hasTarget ? 1 : 0) - (a.hasTarget ? 1 : 0); }),
      sub = [P.over ? "ددلاین گذشته" : ZK.fa(P.left) + " روز تا ددلاین"];
    var warns = ZK.dayWarns(S, g, Date.now(), day),
      dw = day ? "این روز" : "امروز";
    return (
      '<div class="ts-goal gm" style="--c:' + esc(vc) + '"><div class="gh"><b>' + esc(g.name) + "</b><span>" +
      (P.frac === null ? "فقط ثبت" : ZK.fa(Math.round(P.frac * 100)) + "٪") + "</span></div>" +
      (P.frac === null ? "" : tsBar(P.frac, vc)) +
      '<div class="gm-sub">' + sub.map(esc).join(" · ") + "</div>" +
      (P.todayFrac !== null && !P.over
        ? '<div class="gm-sub">' + (P.picked ? "تعهد " + dw + ": " : "سهمیه‌ی " + dw + ": ") + ZK.fa(Math.round(P.todayFrac * 100)) + "٪</div>" + tsBar(P.todayFrac, vc)
        : "") +
      (warns.length ? '<p class="fc late">' + warns.map(esc).join("<br>") + "</p>" : "") +
      (F.lines.length ? '<p class="fc ' + F.tone + '">' + F.lines.map(esc).join("<br>") + "</p>" : "") +
      '<div class="gm-rows">' + M.map(function (R) { return metricRow(g, R, vc); }).join("") + "</div></div>"
    );
  }
