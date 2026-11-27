  /* ───── برنامه‌ریزی با هوش مصنوعی ─────
     ZK.aiPack(st, o, now) → متنِ آماده‌ی دادن به هوش مصنوعی (پرامپت + داده‌ی JSON). o = {from, days, prefs}
     ZK.aiParse(st, text, now) → {tasks, items, warns, errs}؛ پاسخِ هوش مصنوعی (JSON) را اعتبارسنجی و به تسک‌های برنامه تبدیل می‌کند.
     تسک‌های واردشده ai:true دارند تا دفعه‌ی بعد بشه فقط همان‌ها را جایگزین کرد. */
  var M = 6e4, HR = 36e5;
  function hmOf(ms) { var d = new Date(ms); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function mins(ms) { return Math.round((+ms || 0) / M); }
  function dayList(from, n) { var out = [], d = new Date(from + "T12:00"); for (var i = 0; i < n; i++) { out.push(ZK.key(d)); d = ZK.add(d, 1); } return out; }
  function at(day, hm) { var a = hm.split(":"); return new Date(day + "T00:00:00").getTime() + (+a[0] * 60 + +a[1]) * M; }

  ZK.AI_SCHEMA = '{\n  "version": 1,\n  "tasks": [\n    { "day": "YYYY-MM-DD", "start": "HH:MM", "end": "HH:MM", "label": "عنوان کوتاه", "group": "نام دقیق یکی از گروه‌ها", "goal": "نام هدف یا خالی", "subject": "نام موضوعِ آن هدف یا خالی", "note": "توضیح اختیاری" }\n  ]\n}';

  ZK.aiPack = function (st, o, now) {
    o = o || {}; now = now || Date.now();
    var today = ZK.key(new Date(now)), from = o.from && o.from >= today ? o.from : today, n = Math.max(1, Math.min(30, +o.days || 7)), days = dayList(from, n), to = days[days.length - 1];
    var groups = (st.groups || []).map(function (g) { return { name: g.n, kind: g.dir === "down" ? "منفی (کمتر بهتر)" : g.dir === "neutral" ? "خنثی" : "مفید", parent: g.p || "" }; });
    var goals = (st.goals || []).filter(function (g) { return g.deadline && g.show !== false && g.deadline >= today; }).map(function (g) {
      var P = ZK.goalPlan(st, g, now);
      return { name: g.name, group: g.group || "", start: g.start, deadline: g.deadline, days_left: P.left, progress_percent: P.frac === null ? null : Math.round(P.frac * 100),
        subjects: P.subjects.map(function (s) { return { name: s.name, target_min: mins(s.target), done_min: mins(s.done), remaining_min: mins(s.target - s.done), today_quota_min: mins(s.quota), preferred_slot: s.slot || "" }; }) };
    });
    var fixed = [], per = {};
    days.forEach(function (d) {
      var d0 = new Date(d + "T00:00:00").getTime(), d1 = d0 + 864e5, list = [];
      (st.tasks || []).forEach(function (t) {
        if (!(t.start < d1 && t.end > d0) || t.ai) return;
        list.push({ title: t.label || "", type: t.kind === "event" ? "رویداد" : t.kind === "habit" ? (t.sleep ? "خواب" : "عادت") : "تسک", start: hmOf(Math.max(t.start, d0)), end: t.end >= d1 ? "24:00" : hmOf(t.end), group: t.group || "" });
      });
      ZK.flexFor(st, d).forEach(function (f) {
        list.push({ title: f.label || "", type: f.type === "habit" ? "عادت منعطف" : "بلوک منعطف (باید در روز انجام شود؛ ساعتش آزاد است)", times_per_day: f.count || 1, minutes_each: f.len || 60, before: f.by || "", group: ZK.flexGroup(f) });
      });
      var ai = (st.tasks || []).filter(function (t) { return t.ai && t.start >= d0 && t.start < d1 && t.end > now; }).length;
      fixed.push({ day: d, weekday: ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"][ZK.wd(new Date(d + "T12:00"))], free_capacity_min: mins(ZK.capacity(st, d)), items: list, previous_ai_tasks_that_will_be_replaced: ai });
    });
    var counters = (st.counters || []).map(function (c) { var I; try { I = ZK.counterInfo(st, c, today); } catch (e) { return null; } return { name: c.label, unit: c.unit || "", target: I.target, done: I.total, days_left: I.daysLeft }; }).filter(Boolean);
    // سابقه‌ی ۱۴ روز اخیر: کارِ هر گروه و ساعتِ معمولِ شروع/پایان
    var hist = [], H14 = now - 14 * 864e5, byG = {}, starts = [], ends = [];
    (st.segs || []).forEach(function (s) {
      if (s.t !== "w" || s.b < H14) return;
      byG[s.g || ""] = (byG[s.g || ""] || 0) + (s.b - Math.max(s.a, H14));
    });
    dayList(ZK.key(new Date(H14)), 14).forEach(function (d) {
      var d0 = new Date(d + "T00:00:00").getTime(), d1 = d0 + 864e5, f = null, l = null, tot = 0;
      (st.segs || []).forEach(function (s) { if (s.t === "w" && s.b > d0 && s.a < d1) { var a = Math.max(s.a, d0), b = Math.min(s.b, d1); tot += b - a; if (f === null || a < f) f = a; if (l === null || b > l) l = b; } });
      if (tot) { starts.push(f - d0); ends.push(l - d0); }
    });
    var avg = function (a) { return a.length ? hmOf(new Date("2000-01-01T00:00:00").getTime() + a.reduce(function (x, y) { return x + y; }, 0) / a.length) : ""; };
    Object.keys(byG).forEach(function (g) { hist.push({ group: g, minutes_last_14_days: mins(byG[g]) }); });
    var data = { today: today, planning_range: { from: from, to: to }, groups: groups, goals_with_deadline: goals, counters: counters, days: fixed,
      history_last_14_days: { work_by_group: hist, typical_first_start: avg(starts), typical_last_end: avg(ends) }, user_preferences: String(o.prefs || "").trim() };
    var P = [
      "تو برنامه‌ریز روزانه‌ی من هستی. بر اساس داده‌های پایین، برای بازه‌ی " + from + " تا " + to + " یک برنامه‌ی ایده‌آل و واقع‌بینانه بچین.",
      "",
      "قوانین:",
      "1. فقط تسک بساز؛ رویدادها، خواب، عادت‌ها و موارد «days[].items» ثابت‌اند و نباید با هیچ تسکی هم‌پوشانی داشته باشند. بلوک‌های منعطف را خودم انجام می‌دهم، ولی زمانشان را هم از ظرفیت روز در نظر بگیر.",
      "2. هدف‌های ددلاین‌دار اولویت دارند: برای هر موضوع، ساعت‌های باقی‌مانده را طوری بین روزهای تا ددلاین پخش کن که به موقع تمام شود (به remaining_min و days_left نگاه کن). اگر در بازه‌ی برنامه‌ریزی نمی‌رسد، سهمِ این بازه را متناسب بچین.",
      "3. مجموع تسک‌های هر روز از free_capacity_min کمتر باشد و عملاً حداکثر حدود ۸ ساعت کار مفید در روز بگذار، مگر در ترجیحاتم چیز دیگری بود. بین تسک‌ها حداقل ۱۵ دقیقه فاصله بگذار و تسک‌های طولانی را حداکثر ۹۰ دقیقه‌ای تکه کن.",
      "4. ساعت‌ها را مطابق عادت واقعی من (history_last_14_days) و ترجیحاتم (user_preferences) بچین؛ کارِ سخت‌تر در ساعت‌های پرانرژی‌تر. روز اول (اگر امروز است) فقط ساعت‌های بعد از الان.",
      "5. مقدار group حتماً یکی از نام‌های دقیق groups باشد؛ goal و subject (اگر تسک برای یک هدف است) باید دقیقاً از goals_with_deadline باشد، وگرنه خالی بگذار.",
      "6. ساعت‌ها ۲۴ ساعته و به صورت HH:MM باشند و end بعد از start و در همان روز باشد (تسکِ عبورکننده از نیمه‌شب نساز).",
      "7. خروجی فقط و فقط یک فایل/بلوک JSON معتبر با همین ساختار باشد (بدون هیچ توضیح اضافه‌ای بیرون از JSON). اگر می‌توانی فایل بساز، آن را با نام zaman-khales-plan.json تحویل بده.",
      "",
      "ساختار خروجی:",
      ZK.AI_SCHEMA,
      "",
      "داده‌ها:",
      "```json",
      JSON.stringify(data, null, 1),
      "```"
    ];
    return P.join("\n");
  };

  ZK.aiParse = function (st, text, now) {
    now = now || Date.now();
    var errs = [], warns = [], out = [], items = [], j = null, s = String(text || "").replace(/^﻿/, "");
    var a = s.indexOf("{"), b = s.lastIndexOf("}");
    if (a < 0 || b <= a) return { tasks: [], items: [], warns: warns, errs: ["JSON پیدا نشد؛ فایلی که هوش مصنوعی داد را اینجا بگذار."] };
    try { j = JSON.parse(s.slice(a, b + 1)); } catch (e) { return { tasks: [], items: [], warns: warns, errs: ["JSON خراب است: " + e.message] }; }
    if (!j || !Array.isArray(j.tasks)) return { tasks: [], items: [], warns: warns, errs: ["کلید tasks (لیست تسک‌ها) در فایل نیست."] };
    if (j.tasks.length > 400) return { tasks: [], items: [], warns: warns, errs: ["بیش از ۴۰۰ تسک؛ احتمالاً اشتباه است."] };
    var gnames = (st.groups || []).map(function (g) { return g.n; }), today = ZK.key(new Date(now)), goals = st.goals || [], base = Date.now();
    var fixed = (st.tasks || []).filter(function (t) { return !t.ai; });
    j.tasks.forEach(function (x, i) {
      var tag = "تسک " + (i + 1) + (x && x.label ? " («" + x.label + "»)" : "") + ": ";
      if (!x || typeof x !== "object") { errs.push(tag + "ساختار نامعتبر"); return; }
      if (!/^\d{4}-\d\d-\d\d$/.test(x.day || "") || isNaN(new Date(x.day + "T12:00"))) { errs.push(tag + "day نامعتبر"); return; }
      if (!/^([01]?\d|2[0-3]):[0-5]\d$/.test(x.start || "") || !/^([01]?\d|2[0-3]):[0-5]\d$|^24:00$/.test(x.end || "")) { errs.push(tag + "start/end نامعتبر"); return; }
      var st0 = at(x.day, x.start), en = at(x.day, x.end);
      if (!(en > st0)) { errs.push(tag + "end باید بعد از start باشد"); return; }
      if (en - st0 > 6 * HR) { errs.push(tag + "بیش از ۶ ساعت"); return; }
      if (x.day < today) { errs.push(tag + "روزِ گذشته"); return; }
      if (en <= now) { errs.push(tag + "زمانش گذشته"); return; }
      var label = String(x.label || "").trim().slice(0, 80);
      if (!label) { errs.push(tag + "عنوان خالی"); return; }
      var grp = String(x.group || "").trim(), goal = null, subj = String(x.subject || "").trim();
      if (grp && gnames.indexOf(grp) < 0) { warns.push(tag + "گروه «" + grp + "» وجود ندارد؛ بدون گروه ثبت می‌شود."); grp = ""; }
      if (x.goal) {
        goal = goals.filter(function (g) { return g.name === String(x.goal).trim(); })[0] || null;
        if (!goal) warns.push(tag + "هدف «" + x.goal + "» پیدا نشد؛ بدون هدف ثبت می‌شود.");
      }
      var t = { id: base + i, kind: "task", label: label, note: String(x.note || (goal ? goal.name : "")).slice(0, 200), group: goal && !grp ? goal.group || "" : grp,
        anyGroup: !(goal && !grp ? goal.group : grp), color: goal ? goal.color : ((st.groups || []).filter(function (g) { return g.n === grp; })[0] || {}).c || "#4287cd",
        day: x.day, start: st0, end: en, bn: 0, bl: 0, ai: true };
      if (goal) { t.goalId = goal.id; t.subject = subj; }
      var clash = fixed.filter(function (f) { return f.start < en && f.end > st0 && !(f.kind === "habit" && !f.sleep && false); })[0];
      if (clash) warns.push(tag + "با «" + (clash.label || "آیتم") + "» هم‌پوشانی دارد.");
      out.push(t);
    });
    out.sort(function (p, q) { return p.start - q.start; });
    out.forEach(function (t, i) { if (i && out[i - 1].end > t.start) warns.push("«" + t.label + "» و «" + out[i - 1].label + "» هم‌پوشانی دارند."); });
    return { tasks: out, items: items, warns: warns, errs: errs };
  };
