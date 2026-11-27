  /* ───── خروجی روز: متنِ ساده و سبک برای تحلیل با هوش مصنوعی ─────
     ZK.exportDays(st, fromKey, toKey, now) → رشته‌ی Markdown (ارقام لاتین، تاریخ میلادی + شمسی).
     برای هر روز: خلاصه، تسک/رویداد/عادت، بلوک‌ها و عادت‌های منعطف، تسک‌های غیرزمانی، اهداف، بازه‌های کار.
     وضعیتِ روزهای گذشته «تا پایان همان روز» حساب می‌شه (شمارش‌های بعدی و استریکِ بعد از اون روز وارد نمی‌شن). */
  var WDN = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  var DIRN = { up: "", neutral: " (خنثی)", down: " (منفی: کمتر بهتر)" };
  var HABN = { pending: "در انتظار", ongoing: "در حال انجام", ok: "موفق", fail: "ناموفق" };
  var WHYN = { start: "دیر شروع شد", end: "دیر تموم شد", short: "کمتر از 80% برنامه" };
  var KN = { task: "تسک", event: "رویداد", habit: "عادت ثابت" };
  function xm(ms) { // مدت: 1h25m
    var m = Math.round(Math.max(0, +ms || 0) / 6e4), h = Math.floor(m / 60);
    return h ? h + "h" + (m % 60 ? ("0" + (m % 60)).slice(-2) + "m" : "") : m + "m";
  }
  function xn(n) { return String(Math.round((+n || 0) * 100) / 100); }
  function xp(f) { return Math.round((f || 0) * 100) + "%"; }
  function xt(s) { return String(s == null ? "" : s).replace(/\s+/g, " ").trim(); }
  function xdate(d) {
    var p = ZK.jp(d);
    return ZK.key(d) + " (" + WDN[ZK.wd(d)] + "، شمسی " + p.year + "/" + ("0" + p.month).slice(-2) + "/" + ("0" + p.day).slice(-2) + ")";
  }
  function xflexStreak(st, f, dayKey, past, now) {
    if (!past) return ZK.flexStreak(st, f, now);
    var mine = { flex: (st.flex || []).filter(function (x) { return x.id === f.id; }) },
      first = null, n = 0, d = new Date(dayKey + "T12:00");
    mine.flex.forEach(function (x) { if (x.from && (first === null || x.from < first)) first = x.from; });
    if (first === null) return 0;
    for (var i = 0; i < 3660 && ZK.key(d) >= first; i++, d = ZK.add(d, -1)) {
      var k = ZK.key(d), act = ZK.flexFor(mine, k);
      if (!act.length) continue;
      if (ZK.flexInfo(st, act[0], k, now).done) n++; else break;
    }
    return n;
  }
  function xday(st, dayKey, now) {
    var d = new Date(dayKey + "T12:00"),
      d0 = new Date(dayKey + "T00:00:00").getTime(), d1 = d0 + 864e5,
      future = d0 > now, past = d1 <= now,
      gnow = Math.min(now, d1 - 1), // ساعتِ ارزیابیِ اهداف: پایانِ همان روز
      view = Object.assign({}, st), L = [];
    var cn = {};
    Object.keys(st.counts || {}).forEach(function (k) {
      if (k.slice(k.lastIndexOf("|") + 1) <= dayKey) cn[k] = st.counts[k];
    });
    view.counts = cn;
    view.tasks = (st.tasks || []).filter(function (t) { return !t.day || t.day <= dayKey; });
    var gdir = function (g) { return ZK.gdir(st, g); };
    // ── بازه‌ها (کار و استراحت) ──
    var sesOf = {}, flexName = {};
    (st.sessions || []).forEach(function (s) { sesOf[s.id] = s; });
    (st.flex || []).forEach(function (f) { flexName[f.id] = f.label; });
    var all = (st.segs || []).slice();
    if (st.cur) all.push({ t: st.cur.t, a: st.cur.a, b: now, g: st.cur.g, sid: st.cur.sid, fid: st.cur.fid, run: true });
    var segs = [];
    all.forEach(function (x) {
      var a = Math.max(x.a, d0), b = Math.min(x.b, d1);
      if (b > a) segs.push({ t: x.t, a: a, b: b, g: x.g || "", sid: x.sid, fid: x.fid, run: x.run, cutS: x.a < d0, cutE: x.b > d1 });
    });
    segs.sort(function (p, q) { return p.a - q.a; });
    var up = 0, neu = 0, dn = 0, br = 0, nW = 0, longest = 0, gs = {}, subs = {};
    segs.forEach(function (x) {
      var du = x.b - x.a;
      if (x.t === "b") { br += du; return; }
      var dr = gdir(x.g);
      if (dr === "down") dn += du; else if (dr === "neutral") neu += du;
      else { up += du; nW++; if (du > longest) longest = du; }
      gs[x.g] = (gs[x.g] || 0) + du;
      var s = sesOf[x.sid], sb = x.sub || (s && s.sub) || "";
      if (sb) subs[x.g + " / " + sb] = (subs[x.g + " / " + sb] || 0) + du;
    });
    var tot = up + dn + br;
    // ── تسک‌ها ──
    var items = (st.tasks || []).filter(function (t) { return t.day === dayKey; }).sort(function (a, b) { return a.start - b.start; });
    var tasks = items.filter(ZK.isTask), doneN = 0;
    tasks.forEach(function (t) { if (ZK.frac(st, t, now) >= 1) doneN++; });
    L.push("## " + xdate(d) + (future ? " — روز آینده (فقط برنامه)" : ""));
    L.push("");
    L.push("### خلاصه");
    L.push("- کار مثبت: " + xm(up) + (nW ? " در " + nW + " بازه (طولانی‌ترین " + xm(longest) + ")" : ""));
    if (dn) L.push("- کار منفی (کمتر بهتر): " + xm(dn));
    if (neu) L.push("- کار خنثی (مثل خواب): " + xm(neu));
    L.push("- استراحت: " + xm(br) + (tot ? " | درصد خلوص: " + Math.round(up / tot * 100) + "%" : ""));
    if (segs.length) L.push("- اولین فعالیت: " + ZK.clock(segs[0].a) + " | آخرین: " + ZK.clock(segs[segs.length - 1].b));
    L.push("- ظرفیت روز (24h منهای خواب برنامه‌ای): " + xm(ZK.capacity(st, dayKey)));
    if (tasks.length) L.push("- تسک‌ها: " + doneN + " کامل از " + tasks.length + " | پیشرفت وزنی: " + xp(ZK.agg(st, tasks, now)));
    if (Object.keys(gs).length) {
      L.push("- به تفکیک گروه: " + Object.keys(gs).sort(function (a, b) { return gs[b] - gs[a]; }).map(function (g) {
        return (g || "بی‌گروه") + DIRN[gdir(g)] + " " + xm(gs[g]);
      }).join("، "));
    }
    if (Object.keys(subs).length)
      L.push("- به تفکیک زیرگروه: " + Object.keys(subs).sort(function (a, b) { return subs[b] - subs[a]; }).map(function (k) { return k + " " + xm(subs[k]); }).join("، "));
    L.push("");
    // تسک / رویداد / عادت
    L.push("### تسک‌ها، رویدادها و عادت‌ها");
    if (!items.length) L.push("- (چیزی ثبت نشده)");
    items.forEach(function (t) {
      var k = t.kind || "task", line = "- " + ZK.clock(t.start) + "–" + ZK.clock(t.end) + " [" + (KN[k] || k) + "] " + xt(t.label || "بدون نام");
      if (k === "task") {
        var w = ZK.taskWork(st, t, now), f = ZK.frac(st, t, now), g = ZK.tGroup(t);
        line += " | گروه: " + (t.anyGroup ? "هر گروه" : g || "—") + " | کار انجام‌شده " + xm(w) + " از " + xm(ZK.tNet(t)) + " (" + xp(f) + ")";
        line += " | " + (future || now < t.start ? "در انتظار" : now < t.end ? "در حال انجام" : f >= 1 ? "کامل" : "ناتمام");
        if (t.bn && t.bl) line += " | استراحت مجاز " + t.bn + "×" + t.bl + "m";
        if (t.goalId) {
          var gl = (st.goals || []).filter(function (x) { return x.id === t.goalId; })[0];
          line += " | از هدف: " + xt(gl ? gl.name : t.goalId) + (t.subject ? " / " + xt(t.subject) : "");
        }
      } else if (k === "habit") {
        var h = ZK.habit(st, t, now);
        line += " | " + HABN[h.state] + (h.state === "fail" && WHYN[h.why] ? " (" + WHYN[h.why] + ")" : "") + " | کار " + xm(h.got) + " از " + xm(h.plan) + (t.sleep ? " | خواب" : "");
        var n = future ? 0 : ZK.streak(view, t, now);
        if (n) line += " | استریک: " + n + " روز";
        if (t.moved) line += " | " + t.moved + " بار جابه‌جا شده";
      }
      if (t.note) line += " | یادداشت: " + xt(t.note);
      L.push(line);
    });
    L.push("");
    // بلوک‌ها و عادت‌های منعطف
    var fl = ZK.flexFor(st, dayKey);
    if (fl.length) {
      L.push("### بلوک‌ها و عادت‌های منعطف");
      fl.forEach(function (f) {
        var I = ZK.flexInfo(st, f, dayKey, now), n = future ? 0 : xflexStreak(st, f, dayKey, past, now), line;
        if (f.type === "habit") line = "- [عادت منعطف] " + xt(f.label) + " | " + (I.done ? "انجام شد" : future ? "در انتظار" : "انجام نشد");
        else line = "- [بلوک] " + xt(f.label) + " | گروه: " + ZK.flexGroup(f) + " | " + I.blocks + " از " + I.count + " بلوک (هر کدام " + (f.len || 60) + "m) | کار " + xm(I.work) + " از " + xm(I.target) + " (" + xp(I.frac) + ")" + (I.done ? " | کامل" : "");
        if (f.type === "habit" && I.done) {
          var hv = ZK.habitVals(st, f, dayKey),
            hp = ZK.habitSubs(f).filter(function (m) { return typeof hv[m.id] === "number"; })
              .map(function (m) { return xt(m.name) + " " + xn(hv[m.id]) + (m.unit ? " " + xt(m.unit) : ""); });
          if (hp.length) line += " | مقدارها: " + hp.join("، ");
        }
        if (f.by) line += " | ترجیحاً قبل از " + f.by;
        if (n) line += " | استریک: " + n + " روز";
        L.push(line);
      });
      L.push("");
    }
    // تسک‌های غیرزمانی
    var cs = ZK.counterFor(st, dayKey);
    if (cs.length) {
      L.push("### تسک‌های غیرزمانی (مقداری)");
      cs.forEach(function (c) {
        var I = ZK.counterInfo(view, c, dayKey), u = c.unit ? " " + c.unit : "";
        L.push("- " + xt(c.label) + " | امروز " + xn(I.today) + u + " (سهمیه " + xn(I.quota) + ") | مجموع " + xn(I.total) + " از " + xn(I.target) + u + " (" + xp(I.frac) + ")" +
          (I.lead ? " | " + (I.lead > 0 ? xn(I.lead) + " جلوتر" : xn(-I.lead) + " عقب‌تر") + " از برنامه" : "") + (I.done ? " | کامل" : "") + " | بازه " + (c.from || "?") + " تا " + (c.until || "?"));
      });
      L.push("");
    }
    // اهداف
    var goals = (st.goals || []).filter(function (g) { return g.deadline && dayKey >= g.start && dayKey <= g.deadline; });
    if (goals.length && !future) {
      L.push("### اهداف");
      goals.forEach(function (gl) {
        var P = ZK.goalPlan(view, gl, gnow), head = "- " + xt(gl.name) + " | ددلاین " + gl.deadline + " (شروع " + gl.start + ") | " + P.left + " روز مونده (با امروز)" + (gl.group ? " | گروه: " + gl.group : "");
        if (P.frac !== null) head += " | پیشرفت کل " + xp(P.frac);
        L.push(head);
        if (P.isMetrics) {
          P.metrics.forEach(function (R) {
            var u = R.type === "time" ? "" : R.unit ? " " + R.unit : "", v = function (x) { return R.type === "time" ? xm(x) : xn(x) + u; };
            var l = "  - " + xt(R.name) + (R.type === "time" ? " (زمانی)" : " (عددی)") + ": مجموع " + v(R.total) + (R.hasTarget ? " از " + v(R.target) + " (" + xp(R.frac) + ")" : "") + " | امروز " + v(R.today) + (R.hasTarget ? " از سهمیه " + v(R.quota) : "");
            if (R.hasTarget && !R.done && Math.abs(R.lead) > (R.type === "time" ? 6e4 : 0)) l += " | " + v(Math.abs(R.lead)) + (R.lead < 0 ? " عقب‌تر" : " جلوتر");
            if (R.done) l += " | کامل";
            L.push(l);
          });
        } else {
          P.subjects.forEach(function (s) {
            L.push("  - " + xt(s.name || gl.name) + ": " + xm(s.done) + " از " + xm(s.target) + " | امروز " + xm(s.today) + " از سهمیه " + xm(s.quota));
          });
        }
        var fc = ZK.forecast(P);
        fc.lines.forEach(function (x) { L.push("  - پیش‌بینی: " + x.replace(/[۰-۹]/g, function (c) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(c); })); });
      });
      L.push("");
    }
    // بازه‌های کار
    L.push("### بازه‌های انجام کار");
    if (!segs.length) L.push("- (بازه‌ای ثبت نشده)");
    segs.forEach(function (x) {
      var s = sesOf[x.sid], line = "- " + (x.cutS ? "<" : "") + ZK.clock(x.a) + "–" + ZK.clock(x.b) + (x.cutE ? ">" : "") + " (" + xm(x.b - x.a) + ") " + (x.t === "b" ? "استراحت" : "کار");
      if (x.t === "w") line += " | گروه: " + (x.g || "—") + DIRN[gdir(x.g)];
      else if (x.g) line += " | گروه: " + x.g;
      if (s && s.sub) line += " | زیرگروه: " + xt(s.sub);
      if (x.fid && flexName[x.fid]) line += " | بلوک: " + xt(flexName[x.fid]);
      if (s && s.note) line += " | یادداشت: " + xt(s.note);
      if (x.run) line += " | (هنوز در حال اجرا)";
      L.push(line);
    });
    L.push("");
    return L.join("\n");
  }
  ZK.exportDays = function (st, fromKey, toKey, now) {
    now = now || Date.now();
    if (fromKey > toKey) { var z = fromKey; fromKey = toKey; toKey = z; }
    var d = new Date(fromKey + "T12:00"), days = [];
    for (var i = 0; i < 366 && ZK.key(d) <= toKey; i++, d = ZK.add(d, 1)) days.push(ZK.key(d));
    var out = ["# خروجی زمان خالص: " + (days.length > 1 ? fromKey + " تا " + toKey + " (" + days.length + " روز)" : fromKey),
      "",
      "> تولید شده در " + ZK.key(new Date(now)) + " " + ZK.clock(now) + ". ساعت‌ها محلی هستند. مدت‌ها: 1h25m = یک ساعت و ۲۵ دقیقه.",
      "> گروه «مثبت» یعنی بیشتر بهتر است، «منفی» یعنی کمتر بهتر، «خنثی» (مثل خواب) کار حساب نمی‌شود. وضعیت هر روز تا پایان همان روز سنجیده شده است.",
      ""];
    days.forEach(function (k) { out.push(xday(st, k, now)); });
    return out.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
  };
