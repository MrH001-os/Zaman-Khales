  /* ───── تعهدِ روزانه‌ی هدف‌های ددلاین‌دار ─────
     هر صبح خودت تعیین می‌کنی امروز هر زیرمتریک را چقدر پیش ببری؛ سهمیه فقط پیشنهادِ پیش‌فرض است.
     st.dayPlan = {"YYYY-MM-DD": {"<goalId>": {"<metricId>": {v, slot}}}}
       v    = مقدارِ امروز: متریکِ ساعتی ← ساعت، عددی ← واحدِ خودش (۰ یعنی «امروز نه»)
       slot = بازه‌ی کلیِ روز: am | noon | pm | night | "" (فقط برچسب است؛ تسکی روی محورِ روز ساخته نمی‌شود)
     تعهد در metricInfo (pick/plan/planFrac) و از آنجا در نوارها، خلاصه‌ی امروز و چیدمانِ خودکار اثر می‌گذارد. */
  ZK.SLOTS = [["am", "صبح"], ["noon", "ظهر"], ["pm", "عصر"], ["night", "شب"]];
  ZK.slotName = function (k) {
    for (var i = 0; i < ZK.SLOTS.length; i++) if (ZK.SLOTS[i][0] === k) return ZK.SLOTS[i][1];
    return "";
  };
  // بازه‌ی زمانیِ کلیِ یک slot در روز dayKey: [شروع، پایان] (ms) یا null (صبح ۶–۱۲، ظهر ۱۲–۱۵، عصر ۱۵–۱۹، شب ۱۹–۲۴)
  ZK.slotRange = function (slot, dayKey) {
    var W = { am: [6, 12], noon: [12, 15], pm: [15, 19], night: [19, 24] }[slot],
      d0 = new Date(dayKey + "T00:00:00").getTime();
    return W ? [d0 + W[0] * 36e5, d0 + W[1] * 36e5] : null;
  };
  // تعهدِ ثبت‌شده‌ی یک زیرمتریک در یک روز: {v, slot} یا null
  ZK.pickGet = function (st, gid, mid, dayKey) {
    var d = (st.dayPlan || {})[dayKey],
      e = d && d[String(gid)] && d[String(gid)][mid];
    return e && typeof e.v === "number" && e.v >= 0 ? e : null;
  };
  /* **`st.dayPlan` را تغییر می‌دهد.** v خالی/نامعتبر (null، "" ، NaN) تعهد را برمی‌دارد؛ وگرنه گرد (دو رقم) و حداقل ۰.
     ورودیِ ثبت‌شده یا null را برمی‌گرداند؛ بعد از صدا زدن باید ذخیره کرد (`ZK.put("/api/tasks", {dayPlan: st.dayPlan})`). */
  ZK.pickSet = function (st, gl, m, dayKey, v, slot) {
    var dp = (st.dayPlan = st.dayPlan && typeof st.dayPlan === "object" ? st.dayPlan : {}),
      gid = String(gl.id),
      n = v === null || v === undefined || v === "" ? NaN : +v;
    if (!isFinite(n)) {
      var d0 = dp[dayKey];
      if (d0 && d0[gid]) {
        delete d0[gid][m.id];
        if (!Object.keys(d0[gid]).length) delete d0[gid];
        if (!Object.keys(d0).length) delete dp[dayKey];
      }
      return null;
    }
    var e = { v: Math.max(0, Math.round(n * 100) / 100), slot: ZK.slotName(slot) ? slot : "" };
    ((dp[dayKey] = dp[dayKey] || {})[gid] = dp[dayKey][gid] || {})[m.id] = e;
    return e;
  };
  /* گذاشتنِ تعهد روی خروجیِ metricInfo (صدازننده: خود metricInfo). plan = تعهد، وگرنه سهمیه؛
     planFrac = پیشرفتِ امروز نسبت به plan (۰..۱) یا null اگر امروز چیزی برایش برنامه نیست (بدونِ هدف و بدونِ تعهد، یا تعهدِ ۰). */
  function dayPlanOf(R) {
    R.plan = R.hasPick ? R.pick : R.quota;
    if (R.hasPick) R.planFrac = R.pick > 0 ? Math.min(1, R.today / R.pick) : null;
    else if (R.hasTarget) R.planFrac = R.quota > 0 ? Math.min(1, R.today / R.quota) : 1;
    else R.planFrac = null;
    return R;
  }
  // هدف‌های ددلاین‌دارِ فعال در این روز (نمایش‌داده‌شده و داخلِ بازه‌شان)؛ day (اختیاری) = کلیدِ روزِ دیگر به‌جای روزِ now
  ZK.dayGoals = function (st, now, day) {
    var dk = day || ZK.key(new Date(now));
    return (st.goals || []).filter(function (g) {
      return g.deadline && g.show !== false && (!g.start || dk >= g.start) && dk <= g.deadline;
    });
  };
  // تعدادِ هدف‌های فعالِ امروز که هنوز هیچ تعهدی برایشان ثبت نشده (برای بازشدنِ خودکارِ پنجره‌ی صبح)
  ZK.dayUnplanned = function (st, now) {
    var dk = ZK.key(new Date(now));
    return ZK.dayGoals(st, now).filter(function (g) {
      return !ZK.goalMetrics(g).some(function (m) { return ZK.pickGet(st, g.id, m.id, dk); });
    }).length;
  };
  /* هشدارهای امروزِ یک هدف (آرایه‌ی متن، ممکن است خالی باشد):
     ۱) تعهدی نبسته‌ای  ۲) تعهد کمتر از سهمیه است (سهمیه‌ی روزهای بعد چقدر بالا می‌رود)
     ۳) متریکی از برنامه‌ی ددلاین عقب است  ۴) با سرعتِ فعلی دیرتر از ددلاین تموم می‌شه */
  ZK.dayWarns = function (st, gl, now, day) {
    var dk = day || ZK.key(new Date(now)), out = [];
    if (gl.start && dk < gl.start) return out;
    var P = ZK.goalPlan(st, gl, now, day);
    if (P.over) return out;
    if (!P.picked) out.push(dk === ZK.key(new Date(now)) ? "برنامه‌ی امروزِ این هدف رو هنوز نبسته‌ای." : "برنامه‌ی این روزِ این هدف رو هنوز نبسته‌ای.");
    P.metrics.forEach(function (R) {
      if (!R.hasTarget || R.done) return;
      var eps = R.type === "time" ? 6e4 : 1e-9;
      if (R.hasPick && R.pick < R.quota - eps && R.today < R.quota - eps) {
        var msg = "«" + R.name + "»: تعهدِ " + (dk === ZK.key(new Date(now)) ? "امروز" : "این روز") + " (" + ZK.mv(R, R.pick) + ") کمتر از سهمیه (" + ZK.mv(R, R.quota) + ") است";
        if (P.left > 1) {
          var after = Math.max(0, R.target - (R.total - R.today) - (R.carry || 0) - Math.max(R.pick, R.today)) / (P.left - 1);
          msg += "؛ سهمیه‌ی هر روزِ بعد از " + ZK.mv(R, R.quota) + " به " + ZK.mv(R, after) + " می‌رسه.";
        } else msg += "؛ ددلاین " + (dk === ZK.key(new Date(now)) ? "امروزه" : "همین روزه") + " و " + ZK.mv(R, R.quota - Math.max(R.pick, R.today)) + " کم می‌مونه.";
        out.push(msg);
      }
      var L = ZK.leadTxt(R);
      if (L.behind) out.push("«" + R.name + "»: " + L.txt + " نسبت به برنامه‌ی ددلاین.");
    });
    var F = ZK.forecast(P);
    if (F.tone === "late" && F.lines.length) out.push(F.lines[0] + ".");
    return out;
  };
