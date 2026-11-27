/* کادر «خلاصه‌ی امروز» در گوشی؛ آینه‌ی tsItem/fxItem/ctrItem/renderToday در web/js/index/12-actions-today.js،
   11-flex-counters.js و 13-pin-cards.js. فقط‌خواندنی است (دکمه‌ی انجام/شروع ندارد). حساب‌ها همه از ZK (/zk.js) می‌آیند.
   R.todayHtml(S, day, real) ← HTML؛ S = کلِ وضعیتِ برنامه (GET /api/p/full). */
(function () {
  var H = 3600000, R = (window.ZKR = window.ZKR || {}), esc = R.esc;
  var HABIT_WHY = { start: "دیر شروع کردی", end: "دیر تموم کردی", short: "کمتر از ۸۰٪ برنامه" };
  function bar(f, c) { return '<div class="ts-bar"><i style="width:' + Math.round(Math.min(1, Math.max(0, f || 0)) * 100) + "%;background:" + esc(c || "var(--study)") + '"></i></div>'; }
  function glyph(t) { return { event: "✦", habit: "➤" }[t.kind] || "▪"; }
  function hm(ms) { return ZK.fa(ZK.clock(ms)); }

  function tsItem(S, t, now) {
    var cls = "", chip = "", b = "", extra = "", c = esc(t.color || "var(--idle)");
    if (t.kind === "event") {
      chip = now < t.start ? "◆ رویداد" : now < t.end ? "الان" : "گذشته";
      cls = " ev" + (now >= t.end ? " past" : now >= t.start ? " live" : "");
    } else if (t.kind === "habit") {
      var h = ZK.habit(S, t, now), n = ZK.streak(S, t, now);
      chip = { pending: "در انتظار", ongoing: "در حال انجام", ok: "✓ موفق", fail: "✗ ناموفق" }[h.state];
      cls = { ok: " ok", fail: " fail", ongoing: " live" }[h.state] || "";
      if (h.state === "fail" && HABIT_WHY[h.why]) extra = HABIT_WHY[h.why];
      if (n > 1) extra += (extra ? " · " : "") + "🔥 " + ZK.fa(n) + " روز پیاپی";
    } else {
      var f = ZK.frac(S, t, now), pc = ZK.fa(Math.round(f * 100)) + "٪";
      if (now < t.start) chip = "در انتظار";
      else if (now < t.end) { chip = "در حال انجام · " + pc; cls = " live"; }
      else if (f >= 1) { chip = "✓ کامل"; cls = " ok"; }
      else { chip = "ناتمام · " + pc; cls = " miss"; }
      if (now >= t.start) b = bar(f, t.color);
    }
    var grp = t.kind !== "event" && t.kind !== "habit" && t.group ? " · " + esc(t.group) : "";
    return '<div class="ts-item' + cls + '" style="--c:' + c + '"><div class="r1"><span class="lb"><b class="gl" style="color:' + c + '">' + glyph(t) + "</b> " + esc(t.label || "تسک") +
      '</span><span class="chip">' + chip + '</span></div><div class="tm"><bdi dir="ltr">' + hm(t.start) + " – " + hm(t.end) + "</bdi>" + grp + "</div>" + b +
      (extra ? '<div class="nt">' + esc(extra) + "</div>" : "") + (t.note ? '<div class="nt">' + esc(t.note) + "</div>" : "") + "</div>";
  }

  function fxItem(S, f, now, today, mode) {
    var info = ZK.flexInfo(S, f, today, now), c = esc(f.color || "var(--idle)"), habit = f.type === "habit",
      run = S.cur && S.cur.fid === f.id, cls = habit ? " fxh" : "", chip = "", b = "", sub = [], n = ZK.flexStreak(S, f, now), byMs = 0;
    if (f.by && /^\d\d:\d\d$/.test(f.by)) byMs = R.dayStart(today) + (+f.by.slice(0, 2) * 60 + +f.by.slice(3)) * 60000;
    var late = byMs && now > byMs && !info.done;
    if (habit) chip = mode === "future" ? "در انتظار" : info.done ? "✓ انجام شد" : "انجام نشده";
    else {
      chip = info.done ? "✓ کامل" : ZK.fa(info.blocks) + " از " + ZK.fa(info.count) + " بلوک";
      sub.push('<bdi dir="ltr">' + ZK.fa(info.count) + "×" + ZK.fa(f.len || 60) + "</bdi> دقیقه · " + esc(ZK.flexGroup(f)));
      b = bar(info.frac, f.color);
      if (!info.done) sub.push(esc(ZK.durTxt(info.target - info.work)) + " کار مونده");
      if (mode === "live" && run && S.cur.t === "w") { sub.push("در حال انجام…"); cls += " live"; }
    }
    if (info.done) cls += " ok"; else if (late) cls += " miss";
    if (f.by) sub.push("قبل از " + ZK.fa(f.by));
    if (late) sub.push("از ساعت " + ZK.fa(f.by) + " گذشته");
    if (n > 1) sub.push("🔥 " + ZK.fa(n) + " روز پیاپی");
    return '<div class="ts-item' + cls + '" style="--c:' + c + '"><div class="r1"><span class="lb"><b class="gl" style="color:' + c + '">' + (habit ? "◇" : "▮") + "</b> " + esc(f.label || "بلوک") +
      '</span><span class="chip">' + chip + "</span></div>" + (sub.length ? '<div class="tm sub">' + sub.join(" · ") + "</div>" : "") + b + "</div>";
  }

  function ctrItem(S, c, today) {
    var I = ZK.counterInfo(S, c, today), col = esc(c.color || "var(--idle)"), u = esc(c.unit || ""), nt = ["امروز " + ZK.num(I.today)], cls = I.done ? " ok" : "";
    if (!I.done) {
      if (I.lead < 0) { nt.push("⚠ " + ZK.fa(-I.lead) + " عقب"); cls += " miss"; }
      else if (I.lead > 0) nt.push(ZK.fa(I.lead) + " جلو"); else nt.push("طبق برنامه");
      nt.push("سهمیه " + ZK.num(I.quota)); nt.push(ZK.fa(I.daysLeft) + " روز مونده");
    } else nt.push("هدف کامل شد 🎉");
    return '<div class="ts-item ctr' + cls + '" style="--c:' + col + '"><div class="r1"><span class="lb"><b class="gl" style="color:' + col + '">#</b> ' + esc(c.label || "تسک") +
      '</span><span class="chip">' + (I.done ? "✓ " : "") + ZK.num(I.total) + " از " + ZK.num(I.target) + " " + u + "</span></div>" + bar(I.frac, c.color) +
      '<div class="tm sub">' + nt.map(esc).join(" · ") + "</div></div>";
  }

  function goalHtml(S, g, byId, mode, today, now, real) {
    var it = byId["g" + g.id]; if (!it) return "";
    if (mode === "future" && g.deadline < today) return "";
    var P = mode === "future" ? ZK.goalPlan(S, g, real, today) : ZK.goalPlan(S, g, now), F = ZK.forecast(P), c = esc(g.color || it.color || "var(--idle)");
    if (P.isMetrics) {
      var sub = [P.over ? "ددلاین گذشته" : ZK.fa(P.left) + " روز تا ددلاین"];
      return '<div class="ts-goal gm" style="--c:' + c + '"><div class="gh"><b>' + esc(g.name) + "</b><span>" + (P.frac === null ? "فقط ثبت" : ZK.fa(Math.round(P.frac * 100)) + "٪") + "</span></div>" +
        (P.frac === null ? "" : bar(P.frac, g.color)) + '<div class="tm sub">' + sub.map(esc).join(" · ") + "</div>" +
        (P.todayFrac !== null && !P.over ? '<div class="tm sub">' + (P.picked ? "تعهد: " : "سهمیه‌ی امروز: ") + ZK.fa(Math.round(P.todayFrac * 100)) + "٪</div>" + bar(P.todayFrac, g.color) : "") +
        (F.lines.length ? '<p class="fc ' + F.tone + '">' + F.lines.map(esc).join("<br>") + "</p>" : "") + "</div>";
    }
    return '<div class="ts-goal" style="--c:' + esc(it.color) + '"><div class="gh"><b>' + esc(it.label) + "</b><span>" + esc(it.text) + "</span></div>" + bar(it.frac, it.color) +
      '<p class="fc ' + F.tone + '">' + F.lines.map(esc).join("<br>") + "</p></div>";
  }

  R.todayHtml = function (S, today, real) {
    var realToday = R.key(real), mode = today === realToday ? "live" : today < realToday ? "past" : "future",
      t0 = R.dayStart(today), t1 = t0 + 24 * H, now = mode === "live" ? real : mode === "past" ? t1 - 1 : t0 - 1;
    S.tasks = S.tasks || []; S.goals = S.goals || [];
    var list = S.tasks.filter(function (t) { return t.start < t1 && t.end > t0; }).sort(function (a, b) { return a.start - b.start; }),
      tasks = list.filter(ZK.isTask), events = list.filter(function (t) { return t.kind === "event"; }), habits = list.filter(function (t) { return t.kind === "habit"; }),
      fxList = ZK.flexFor(S, today), fxB = fxList.filter(function (f) { return f.type !== "habit"; }), fxH = fxList.filter(function (f) { return f.type === "habit"; }),
      ctr = ZK.counterFor(S, today), h = "", sec = function (t, arr) { return arr.length ? '<div class="ts-sec">' + t + "</div>" + arr.join("") : ""; };

    // «الان / بعدی»
    var work = ZK.workIn(S, t0, t1, now), wk = work > 0 ? " · کار امروز " + ZK.durTxt(work) : "";
    if (mode === "live") {
      var live = null, next = null;
      list.forEach(function (t) { if (t.kind !== "event" && t.start <= now && now < t.end && (!live || t.start > live.start)) live = t; });
      if (live) h += '<div class="ts-focus"><b>الان:</b> ' + esc(live.label || "تسک") + "<small>" + ZK.durTxt(live.end - now) + " تا پایانش مونده" + wk + "</small></div>";
      else {
        list.forEach(function (t) { if (t.kind !== "event" && t.start > now && t.start < t1 && (!next || t.start < next.start)) next = t; });
        if (next) h += '<div class="ts-focus"><b>بعدی:</b> ' + esc(next.label || "تسک") + "<small>" + ZK.durTxt(next.start - now) + " دیگه، ساعت " + hm(next.start) + wk + "</small></div>";
        else if (list.length) h += '<div class="ts-focus">برنامه‌ی امروز تموم شد 🎉</div>';
      }
    }
    var dayT = S.tasks.filter(function (t) { return ZK.isTask(t) && t.day === today; }), planned = 0, done = 0;
    dayT.forEach(function (t) { planned += ZK.tNet(t); done += Math.min(ZK.tNet(t), ZK.taskWork(S, t, now)); });
    if (dayT.length) h += '<div class="ts-prog"><div class="l"><span>پیشرفت تسک‌های این روز</span><b>' + ZK.fa(Math.round(ZK.agg(S, dayT, now) * 100)) + "٪</b></div>" + bar(ZK.agg(S, dayT, now)) +
      '<div class="l" style="margin-top:5px"><span>' + ZK.durTxt(done) + " از " + ZK.durTxt(planned) + "</span></div></div>";
    h += '<div class="ts-work">کار ثبت‌شده‌ی ' + (mode === "live" ? "امروز" : "این روز") + ": <b>" + ZK.durTxt(work) + "</b></div>";

    h += sec("بلوک‌ها", fxB.map(function (f) { return fxItem(S, f, now, today, mode); }));
    h += sec("عادت‌های منعطف", fxH.map(function (f) { return fxItem(S, f, now, today, mode); }));
    h += sec("تسک‌های غیرزمانی", ctr.map(function (c) { return ctrItem(S, c, today); }));
    h += sec("تسک‌ها", tasks.map(function (t) { return tsItem(S, t, now); }));
    h += sec("رویدادها", events.map(function (t) { return tsItem(S, t, now); }));
    h += sec("عادت‌ها", habits.map(function (t) { return tsItem(S, t, now); }));

    var byId = {}, goals = S.goals.filter(function (g) { return g.deadline && g.show !== false; }), gh = [];
    ZK.items(S, now).forEach(function (x) { byId[x.id] = x; });
    goals.forEach(function (g) { var x = goalHtml(S, g, byId, mode, today, now, real); if (x) gh.push(x); });
    h += sec("اهداف", gh);
    if (!list.length && !fxList.length && !ctr.length && !gh.length) h += '<div class="ts-empty">' + (mode === "live" ? "امروز" : "در این روز") + " تسک یا رویدادی نداری.</div>";
    return h;
  };
})();
