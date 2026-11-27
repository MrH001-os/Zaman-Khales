  /* مجموعِ تعهدهای ثبت‌شده‌ی یک زیرمتریک از امروز (nk) تا قبل از روز dk (به واحدِ تعهد: ساعت یا عدد).
     برای امروز فقط «باقی‌مانده‌ی تعهد» (تعهد منهای کارِ همین امروز) حساب می‌شود، چون کارِ امروز قبلاً در انجام‌شده‌هاست.
     روزِ dk اگر امروز یا گذشته باشد ۰ است. */
  function carried(st, gid, mid_, nk, dk, workedToday) {
    if (!(dk > nk)) return 0;
    var sum = 0, d = new Date(nk + "T12:00"), k = nk;
    for (var i = 0; k < dk && i < 800; i++) {
      var p = ZK.pickGet(st, gid, mid_, k);
      if (p) sum += k === nk ? Math.max(0, p.v - workedToday) : p.v;
      d = ZK.add(d, 1);
      k = ZK.key(d);
    }
    return sum;
  }
  /* برنامه‌ی یک هدف با ددلاین.
     هر موضوع: ساعت هدف، انجام‌شده، سهمیه‌ی امروز.
     سهمیه‌ی امروز = (باقی‌مونده تا اول امروز) ÷ (روزهای باقی‌مونده، با امروز)
     پس وقتی امروز کار می‌کنی سهمیه‌ی امروز ثابت می‌مونه و نوارش پر می‌شه. */
  /* day (اختیاری، «YYYY-MM-DD»): برنامه‌ی همان روز به‌جای روزِ now؛ برای برنامه‌ریزیِ روزهای آینده.
     now همچنان «الان»ِ واقعی است (کارِ انجام‌شده تا الان)؛ سهمیه‌ی روزِ آینده تعهدهای روزهای قبلش را هم حساب می‌کند. */
  ZK.goalPlan = function (st, gl, now, day) {
    var H = 36e5,
      dk = day || ZK.key(new Date(now)),
      nk = ZK.key(new Date(now)),
      base = day ? new Date(day + "T12:00") : new Date(now),
      t0 = mid(base),
      t1 = mid(ZK.add(base, 1)),
      s0 = mid(new Date(gl.start + "T12:00")),
      e0 = mid(ZK.add(new Date(gl.deadline + "T12:00"), 1)),
      left = Math.max(1, Math.round((e0 - t0) / 864e5)),
      pace = Math.min(1, Math.max(0, (now - s0) / (e0 - s0))),
      subs = Array.isArray(gl.metrics)
        ? gl.metrics
            .filter(function (m) { return m.type === "time" && (+m.target > 0 || ZK.pickGet(st, gl.id, m.id, dk)); })
            .map(function (m) { return { name: m.sub || m.name, hours: +m.target || 0, id: m.id }; })
        : (gl.subjects || []).length
          ? gl.subjects
          : [{ name: "", hours: gl.hours || 0 }],
      P = { subjects: [], target: 0, done: 0, quota: 0, today: 0, exp: 0, left: left, over: e0 <= t0 };
    subs.forEach(function (x) {
      var tg = x.hours * H,
        before = ZK.workIn(st, s0, t0, now, gl.group, x.name),
        dayW = ZK.workIn(st, t0, t1, now, gl.group, x.name),
        cy = x.id ? carried(st, gl.id, x.id, nk, dk, ZK.workIn(st, mid(new Date(now)), mid(ZK.add(new Date(now), 1)), now, gl.group, x.name) / H) * H : 0,
        q = Math.max(0, tg - before - cy) / left;
      /* هر موضوع جدا سقف می‌خوره: اضافه‌کاری یکی، دیگری رو جبران نمی‌کنه */
      var pk = x.id ? ZK.pickGet(st, gl.id, x.id, dk) : null,
        o = { name: x.name, target: tg, done: Math.min(tg, before + dayW), quota: q, today: Math.min(q, dayW),
          pick: pk ? pk.v * H : null, plan: pk ? pk.v * H : q, slot: pk ? pk.slot || "" : "", worked: dayW }; /* plan = تعهدِ امروز (اگه بسته‌ای)، وگرنه سهمیه؛ planDay همین را می‌چیند */
      P.subjects.push(o);
      P.target += tg; P.done += o.done; P.quota += q; P.today += o.today; P.exp += tg * pace;
    });
    P.ahead = P.done - P.exp; /* مثبت = جلوتر از برنامه، منفی = عقب‌تر */
    /* پیش‌بینی: سرعتِ واقعی تا الان (کار انجام‌شده ÷ روزهای گذشته، حداقل ۱ روز تا روز اول بی‌ثبات نباشه)،
       در برابر سرعتِ لازم از الان تا ددلاین (باقی‌مونده ÷ روزهای باقی‌مونده، با امروز) */
    var el = Math.max(1, (now - s0) / 864e5);
    P.rem = Math.max(0, P.target - P.done);
    P.rate = P.done / el; /* ms کار در روز، تا الان */
    P.need = P.rem / left; /* ms کار در روز، از الان */
    P.eta = null; /* زمان پیش‌بینی‌شده‌ی اتمام با همین سرعت */
    P.late = null; /* روز؛ مثبت = دیرتر از ددلاین، منفی = زودتر */
    if (P.rem > 0 && P.rate > 0) {
      P.eta = now + (P.rem / P.rate) * 864e5;
      P.late = (P.eta - e0) / 864e5;
    }
    /* هدف مادر: همه‌ی زیرمتریک‌ها (ساعتی و عددی، با هدف یا فقط ثبت).
       پیشرفت کل = میانگین ساده‌ی فقط متریک‌هایی که هدف دارن (وزن‌ها مساوی) */
    P.isMetrics = Array.isArray(gl.metrics);
    P.metrics = ZK.goalMetrics(gl).map(function (m) { return ZK.metricInfo(st, gl, m, now, day); });
    var tg = P.metrics.filter(function (m) { return m.hasTarget; });
    P.frac = tg.length ? tg.reduce(function (n, m) { return n + m.frac; }, 0) / tg.length : null;
    /* پیشرفتِ امروز نسبت به «برنامه‌ی امروز» (تعهد، وگرنه سهمیه)؛ null اگه برای امروز چیزی برنامه نیست */
    var pf = P.metrics.filter(function (m) { return m.planFrac !== null; });
    P.todayFrac = pf.length ? pf.reduce(function (n, m) { return n + m.planFrac; }, 0) / pf.length : null;
    P.picked = P.metrics.some(function (m) { return m.hasPick; }); /* آیا امروز برای این هدف تعهدی بسته شده */
    P.dayFrac = tg.length
      ? tg.reduce(function (n, m) { return n + (m.quota > 0 ? Math.min(1, m.today / m.quota) : 1); }, 0) / tg.length
      : null;
    return P;
  };
  /* زیرمتریک‌های یک هدف. هدف‌های قدیمی فقط subjects دارن (ساعتیِ هدف‌دار) */
  ZK.goalMetrics = function (gl) {
    if (Array.isArray(gl.metrics)) return gl.metrics;
    return (gl.subjects || []).map(function (s) {
      return { id: "s" + s.name, name: s.name, type: "time", target: s.hours };
    });
  };
  /* گروه/زیرمتریک‌های ساده‌شده برای کدهای قدیمی (planDay، دسته‌بندی ظرفیت) که به subjects تکیه دارن */
  ZK.syncSubjects = function (gl) {
    if (!Array.isArray(gl.metrics)) return;
    gl.subjects = gl.metrics
      .filter(function (m) { return m.type === "time" && +m.target > 0; })
      .map(function (m) { return { name: m.sub || m.name, hours: +m.target }; });
  };
  // کلیدِ شمارش‌های یک متریک عددی در st.counts («کلید|روز»)
  ZK.metricKey = function (gl, m) { return "g" + gl.id + "." + m.id; };
  /* وضعیت یک زیرمتریک:
     time  = ساعتِ تایمر برای (گروهِ هدف، زیرگروهِ متریک)؛ مقدارها به ms
     count = عددِ ثبت‌شده؛ مقدارها به واحد
     target اختیاریه: بدون هدف فقط total/today ثبت می‌شه و نوار و سهمیه و درصد نداره */
  ZK.metricInfo = function (st, gl, m, now, day) {
    var H = 36e5,
      dk = day || ZK.key(new Date(now)),
      nk = ZK.key(new Date(now)),
      base = day ? new Date(day + "T12:00") : new Date(now),
      t0 = mid(base),
      t1 = mid(ZK.add(base, 1)),
      s0 = mid(new Date(gl.start + "T12:00")),
      e0 = mid(ZK.add(new Date(gl.deadline + "T12:00"), 1)),
      left = Math.max(1, Math.round((e0 - t0) / 864e5)),
      pace = Math.min(1, Math.max(0, (now - s0) / (e0 - s0))),
      time = m.type === "time",
      tg = +m.target > 0 ? +m.target : 0,
      R = {
        id: m.id, name: m.name, type: time ? "time" : "count", unit: time ? "ساعت" : m.unit || "",
        hasTarget: tg > 0, target: time ? tg * H : tg, total: 0, today: 0, quota: 0, frac: 0, lead: 0, done: false,
      },
      pk = ZK.pickGet(st, gl.id, m.id, dk);
    /* تعهدِ امروز (ZK.pickSet): pick به واحدِ متریک (ساعتی ms)، slot = بازه‌ی کلیِ روز */
    R.hasPick = !!pk;
    R.pick = pk ? (time ? pk.v * H : pk.v) : null;
    R.slot = pk ? pk.slot || "" : "";
    if (time) {
      var sub = m.sub || m.name,
        before = ZK.workIn(st, s0, t0, now, gl.group, sub),
        day = ZK.workIn(st, t0, t1, now, gl.group, sub);
      R.total = before + day;
      R.today = day;
      if (tg) {
        /* روزِ آینده: تعهدهای روزهای قبلش (از امروز) از باقی‌مانده کم می‌شود */
        var cy = carried(st, gl.id, m.id, nk, dk, ZK.workIn(st, mid(new Date(now)), mid(ZK.add(new Date(now), 1)), now, gl.group, sub) / H) * H;
        if (cy > 0) R.carry = cy; /* فقط برای روزِ آینده با تعهدِ روزهای قبلش؛ وگرنه فیلد وجود ندارد */
        R.quota = Math.max(0, R.target - before - cy) / left;
        R.frac = Math.min(1, R.total / R.target);
        R.lead = R.total - R.target * pace;
        R.done = R.total >= R.target;
      }
      return dayPlanOf(R);
    }
    var I = ZK.counterInfo(st, { id: ZK.metricKey(gl, m), target: tg || 1, from: gl.start, until: gl.deadline }, dk);
    R.total = I.total;
    R.today = I.today;
    if (tg) {
      R.quota = I.quota; R.frac = I.frac; R.lead = I.lead; R.done = I.done;
      var cc = carried(st, gl.id, m.id, nk, dk, +((st.counts || {})[ZK.counterKey({ id: ZK.metricKey(gl, m) }, nk)]) || 0);
      if (cc > 0) {
        R.carry = cc;
        R.quota = Math.max(0, Math.ceil((R.target - (I.total - I.today) - cc) / I.daysLeft));
      }
    }
    return dayPlanOf(R);
  };
  // «۹ از ۲۰ صفحه» / «۱:۳۰ از ۱۰:۰۰ ساعت» / برای متریکِ بدونِ هدف فقط «۴۰ تست»
  ZK.mtotal = function (R) {
    if (R.type === "time")
      return ZK.hm(R.total) + (R.hasTarget ? " از " + ZK.hm(R.target) : "") + " ساعت";
    return ZK.num(R.total) + (R.hasTarget ? " از " + ZK.num(R.target) : "") + (R.unit ? " " + R.unit : "");
  };
  // عقب/جلوبودنِ یک متریکِ هدف‌دار: {txt, behind}
  ZK.leadTxt = function (R) {
    if (!R.hasTarget || R.done) return { txt: "", behind: false };
    if (R.type === "time") {
      if (R.lead < -6e4) return { txt: ZK.hm(-R.lead) + " عقب", behind: true };
      if (R.lead > 6e4) return { txt: ZK.hm(R.lead) + " جلو", behind: false };
      return { txt: "طبق برنامه", behind: false };
    }
    var u = R.unit ? " " + R.unit : "";
    if (R.lead < 0) return { txt: ZK.fa(-R.lead) + u + " عقب", behind: true };
    if (R.lead > 0) return { txt: ZK.fa(R.lead) + u + " جلو", behind: false };
    return { txt: "طبق برنامه", behind: false };
  };
  // مقدارِ یک متریک به متنِ فارسی: ساعتی «۲:۳۰»، عددی «۱۲ صفحه»
  ZK.mv = function (R, v) {
    return R.type === "time" ? ZK.hm(v) : ZK.num(v) + (R.unit ? " " + R.unit : "");
  };
  /* ثبتِ مقدارِ روزِ یک متریک عددی (جایگزین مقدار قبلی). ورودیِ لاگ برمی‌گرده:
     {t, g, m, mn, u, d, v (مقدار جدید روز), dv (تغییر)}؛ سرور فقط اضافه‌اش می‌کنه (clog) تا برای تحلیل بمونه */
  ZK.metricSet = function (st, gl, m, dayKey, n) {
    var c = { id: ZK.metricKey(gl, m) },
      prev = +((st.counts || {})[ZK.counterKey(c, dayKey)]) || 0,
      v = ZK.counterSet(st, c, dayKey, n);
    return { t: Date.now(), g: gl.id, m: m.id, mn: m.name, u: m.unit || "", d: dayKey, v: v, dv: Math.round((v - prev) * 100) / 100 };
  };
  /* متن پیش‌بینی برای یه خروجی goalPlan: {tone: "late"|"early"|"", lines: [...]} */
  ZK.forecast = function (P) {
    var M = P.metrics || [],
      tgt = M.filter(function (m) { return m.hasTarget; }),
      open = tgt.filter(function (m) { return !m.done; }).length;
    /* بخش ساعتیِ هدف تموم شده ولی متریک عددی هنوز باز است: «کامل شد» نگو */
    if (P.target > 0 && P.rem <= 0 && open) return { tone: "", lines: [] };
    /* هدفِ مادر بدون هدفِ ساعتی: پیش‌بینیِ ساعتی معنی نداره، جزئیات روی ردیف هر متریک می‌آد */
    if (P.isMetrics && !(P.target > 0))
      return tgt.length && !open ? { tone: "early", lines: ["هدف کامل شد ✓"] } : { tone: "", lines: [] };
    var need = "برای رسیدن به ددلاین از الان روزی " + ZK.hm(P.need) + " ساعت لازم داری";
    if (P.target > 0 && P.rem <= 0) return { tone: "early", lines: ["هدف کامل شد ✓"] };
    if (P.over) return { tone: "late", lines: ["ددلاین گذشته؛ " + ZK.hm(P.rem) + " ساعت مونده"] };
    if (P.eta === null) return { tone: "", lines: ["هنوز کاری ثبت نشده. " + need] };
    var d = Math.round(Math.abs(P.late)), p = ZK.jp(new Date(P.eta)), line;
    if (P.late > 365) line = "با این سرعت، بیشتر از یه سال دیرتر از ددلاین تموم می‌شه";
    else if (d < 1) line = "با این سرعت، تقریباً سر ددلاین تموم می‌شه";
    else
      line = "با این سرعت، حدود " + ZK.fa(d) + " روز " + (P.late > 0 ? "دیرتر" : "زودتر") +
        " از ددلاین تموم می‌شه (حدود " + ZK.fa(p.year + "/" + p.month + "/" + p.day) + ")";
    return {
      tone: P.late > 365 || (d >= 1 && P.late > 0) ? "late" : d >= 1 ? "early" : "",
      lines: [line, need + " (الان روزی " + ZK.hm(P.rate) + " ساعت می‌زنی)"],
    };
  };
