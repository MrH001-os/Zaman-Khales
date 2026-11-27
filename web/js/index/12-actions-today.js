  // اجرای دکمه‌ها: شروع کار، استراحت، ادامه، پایان
  function act(a, ask) {
    if (a === "x") {
      if (locked) return; /* قفل: پایان‌دادن ممکن نیست */
      closeCur();
      var id = finish();
      sel = key(Date.now());
      save();
      render();
      if (id !== null) openModal(id);
      return;
    }
    var fresh = a === "w" && !S.sid; /* جلسه‌ی تازه؛ «ادامه کار» بعد از استراحت دوباره نمی‌پرسد */
    if (!S.sid) S.sid = Date.now();
    closeCur();
    S.cur = { t: a, a: Date.now(), sid: S.sid };
    if (a === "w") {
      S.cur.g = S.g;
      if (S.sub) S.cur.sub = S.sub; /* زیرگروهِ انتخاب‌شده؛ بعد از استراحت هم ادامه پیدا می‌کنه */
    }
    if (S.fid) S.cur.fid = S.fid; /* بعد از استراحت هم کار همون بلوک ادامه پیدا می‌کنه */
    sel = key(Date.now());
    save();
    render();
    if (a === "w" && (fresh || ask)) askSub();
  }
  /* ---- خلاصه‌ی امروز: تسک‌ها، رویدادها، عادت‌ها و اهداف (با پیش‌بینی) ---- */
  function durTxt(ms) {
    return ZK.durTxt(ms);
  }
  // نوار پیشرفتِ کوچکِ داخل هر آیتم
  function tsBar(f, color) {
    return (
      '<div class="ts-bar"><i style="width:' +
      Math.round(Math.min(1, Math.max(0, f || 0)) * 100) +
      "%;background:" +
      esc(color || "var(--study)") +
      '"></i></div>'
    );
  }
  var HABIT_WHY = {
    start: "دیر شروع کردی",
    end: "دیر تموم کردی",
    short: "کمتر از ۸۰٪ برنامه",
  };
  // ردیف یک تسک، رویداد یا عادت در خلاصه‌ی امروز
  function tsItem(t, now) {
    var cls = "",
      chip = "",
      bar = "",
      extra = "",
      c = esc(vivid(t.color));
    if (t.kind === "event") {
      chip = now < t.start ? "◆ رویداد" : now < t.end ? "الان" : "گذشته";
      cls = " ev" + (now >= t.end ? " past" : now >= t.start ? " live" : "");
    } else if (t.kind === "habit") {
      var h = ZK.habit(S, t, now),
        n = ZK.streak(S, t, now);
      chip = {
        pending: "در انتظار",
        ongoing: "در حال انجام",
        ok: "✓ موفق",
        fail: "✗ ناموفق",
      }[h.state];
      cls = { ok: " ok", fail: " fail", ongoing: " live" }[h.state] || "";
      if (h.state === "fail" && HABIT_WHY[h.why]) extra = HABIT_WHY[h.why];
      if (n > 1) extra += (extra ? " · " : "") + "🔥 " + ZK.fa(n) + " روز پیاپی";
    } else {
      var f = ZK.frac(S, t, now),
        pc = ZK.fa(Math.round(f * 100)) + "٪";
      if (now < t.start) chip = "در انتظار";
      else if (now < t.end) {
        chip = "در حال انجام · " + pc;
        cls = " live";
      } else if (f >= 1) {
        chip = "✓ کامل";
        cls = " ok";
      } else {
        chip = "ناتمام · " + pc;
        cls = " miss";
      }
      if (now >= t.start) bar = tsBar(f, t.color);
    }
    var grp = t.kind !== "event" && t.kind !== "habit" && t.group ? " · " + esc(t.group) : "",
      brk = t.bn && t.bl ? " · " + ZK.fa(t.bn) + "×" + ZK.fa(t.bl) + " دقیقه استراحت" : "";
    return (
      '<div class="ts-item' + cls + '" style="--c:' + c + '">' +
      '<div class="r1"><span class="lb"><b class="gl" style="color:' + c + '">' + kindGlyph(t) + "</b> " + esc(t.label || "تسک") + '</span><span class="chip">' + chip + "</span></div>" +
      '<div class="tm"><bdi dir="ltr">' + ZK.fa(hm(t.start)) + " – " + ZK.fa(hm(t.end)) + "</bdi>" + brk + grp + "</div>" +
      bar +
      (extra ? '<div class="nt">' + esc(extra) + "</div>" : "") +
      (t.note ? '<div class="nt">' + esc(t.note) + "</div>" : "") +
      "</div>"
    );
  }
  // پیدا کردن آیتمِ فعلی (یا بعدی) برای نشان‌دادن به‌عنوان تمرکز
  function tsFocus(list, now, endOfDay, work) {
    var live = null,
      next = null,
      wk = work > 0 ? " · کار امروز " + durTxt(work) : "";
    list.forEach(function (t) {
      if (t.kind === "event") return;
      if (t.start <= now && now < t.end && (!live || t.start > live.start)) live = t;
    });
    if (live)
      return (
        '<div class="ts-focus"><b>الان:</b> ' + esc(live.label || "تسک") +
        "<small>" + durTxt(live.end - now) + " تا پایانش مونده" + wk + "</small></div>"
      );
    list.forEach(function (t) {
      if (t.start > now && t.start < endOfDay && (!next || t.start < next.start)) next = t;
    });
    if (next)
      return (
        '<div class="ts-focus"><b>بعدی:</b> ' + esc(next.label || "تسک") +
        "<small>" + durTxt(next.start - now) + " دیگه، ساعت " + ZK.fa(hm(next.start)) + wk + "</small></div>"
      );
    return list.length ? '<div class="ts-focus">برنامه‌ی امروز تموم شد 🎉<small>' + (wk ? wk.slice(3) : "") + "</small></div>" : "";
  }
  // ردیف یک بلوک یا عادتِ منعطف: عنوان، وضعیت و دکمه توی یک ردیف؛ بقیه‌ی توضیح‌ها توی یک خطِ زیرش
  function fxItem(f, now, today) {
    var info = ZK.flexInfo(S, f, today, now),
      c = esc(vivid(f.color)),
      habit = f.type === "habit",
      run = S.cur && S.cur.fid === f.id,
      byMs = 0,
      cls = habit ? " fxh" : "",
      chip = "",
      bar = "",
      sub = [],
      btn = "",
      n = ZK.flexStreak(S, f, now);
    if (f.by && /^\d\d:\d\d$/.test(f.by)) byMs = dayStart(today) + (+f.by.slice(0, 2) * 60 + +f.by.slice(3)) * 60000;
    var late = byMs && now > byMs && !info.done;
    if (habit && viewMode === "future") {
      chip = "در انتظار"; /* آینده قفل است */
    } else if (habit) {
      /* وضعیت همان دکمه است: «✓ انجام» (برای ثبت) و بعدش «✓ انجام شد» (برای برگرداندن) */
      btn = info.done
        ? '<button type="button" class="fx" data-fck="' + f.id + '" title="انجام شده؛ برای برگرداندن بزن">✓ انجام شد</button>'
        : '<button type="button" class="fx pri" data-fck="' + f.id + '">✓ انجام</button>';
    } else {
      chip = info.done ? "✓ کامل" : ZK.fa(info.blocks) + " از " + ZK.fa(info.count) + " بلوک";
      sub.push('<bdi dir="ltr">' + ZK.fa(info.count) + "×" + ZK.fa(f.len || 60) + "</bdi> دقیقه · " + esc(ZK.flexGroup(f)));
      bar = tsBar(info.frac, f.color);
      if (!info.done) sub.push(esc(durTxt(info.target - info.work)) + " کار مونده");
      if (viewMode !== "live") {
        /* گذشته/آینده: بلوک‌ها فقط‌خواندنی‌اند (دکمه‌ی شروع نداره) */
      } else if (run && S.cur.t === "w") {
        sub.push("در حال انجام…");
        cls += " live";
      } else
        btn = '<button type="button" class="fx' + (info.done ? "" : " pri") + '" data-fgo="' + f.id + '">' +
          (run ? "ادامه کار" : info.done ? "کار بیشتر" : info.work > 0 ? "ادامه" : "شروع") + "</button>";
    }
    /* زیرمتریک‌های عادت: بعد از ✓ ظاهر می‌شن (روزِ آینده قفل است)؛ ذخیره با رویداد change در setHabitVal */
    var hs = habit && info.done && viewMode !== "future" ? ZK.habitSubs(f) : [],
      hsub = "";
    if (hs.length) {
      var hv = ZK.habitVals(S, f, today);
      hsub =
        '<div class="hsub" data-hf="' + f.id + '">' +
        hs.map(function (m) {
          var v = hv[m.id];
          return (
            '<label><span>' + esc(m.name) + (m.unit ? " <small>(" + esc(m.unit) + ")</small>" : "") + "</span>" +
            '<input type="number" step="any" inputmode="decimal" data-hv="' + esc(m.id) + '" value="' + (typeof v === "number" ? v : "") + '" placeholder="—"></label>'
          );
        }).join("") +
        "</div>";
    }
    if (info.done) cls += " ok";
    else if (late) cls += " miss";
    if (f.by) sub.push("قبل از " + ZK.fa(f.by));
    if (late) sub.push("از ساعت " + ZK.fa(f.by) + " گذشته");
    if (n > 1) sub.push("🔥 " + ZK.fa(n) + " روز پیاپی");
    return (
      '<div class="ts-item' + cls + '" style="--c:' + c + '">' +
      '<div class="r1"><span class="lb"><b class="gl" style="color:' + c + '">' + (habit ? "◇" : "▮") + "</b> " + esc(f.label || "بلوک") +
      '</span><span class="r1x">' + (chip ? '<span class="chip">' + chip + "</span>" : "") + btn + "</span></div>" +
      (sub.length ? '<div class="tm sub">' + sub.join(" · ") + "</div>" : "") +
      hsub +
      bar +
      "</div>"
    );
  }
