/* پروبِ رفتاریِ web/js/zk.js (فقط توسط tests/test_zk_api.py استفاده می‌شود).
   اجرا:  TZ=Asia/Tehran node tests/zk_probe.js <مسیر bundle>  →  JSON روی stdout
   ورودی‌ها ثابت‌اند، پس خروجی باید همیشه یکی باشد؛ هر تغییرِ ناخواسته در رفتارِ ZK اینجا دیده می‌شود. */
"use strict";
var path = require("path").resolve(process.argv[2]);
var FIXED_NOW = new Date("2026-10-15T14:00:00+03:30").getTime();
/* Date.now ثابت (metricSet و ... از آن می‌خوانند) */
Date.now = function () { return FIXED_NOW; };

var sent = [];                                  /* درخواست‌های PUT ساختگی */
var fetchResult = { ok: true, rev: "7" };
var delays = [];                                /* تأخیرِ (ms) درخواست‌های بعدی، به ترتیب */
globalThis.fetch = function (p, o) {
  sent.push({ path: p, method: o.method, headers: o.headers, body: o.body });
  var fr = fetchResult, d = delays.shift() || 0;
  var resp = {
    ok: fr.ok, status: fr.ok ? 200 : 500,
    headers: { get: function (h) { return h === "X-Rev" ? fr.rev : null; } },
  };
  return d ? new Promise(function (r) { setTimeout(function () { r(resp); }, d); }) : Promise.resolve(resp);
};
var sources = [];
globalThis.EventSource = function (url) { this.url = url; sources.push(this); };

var ZK = require(path);
var out = {};
function R(name, fn) { try { out[name] = fn(); } catch (e) { out[name] = { threw: String(e && e.message) }; } }
function clone(x) { return JSON.parse(JSON.stringify(x)); }

var H = 36e5, M = 6e4;
function at(day, hhmm) { return new Date(day + "T" + hhmm + ":00+03:30").getTime(); }
var TODAY = "2026-10-15", YEST = "2026-10-14", TOM = "2026-10-16";

var ST = {
  groups: [
    { n: "درس", c: "#4287cd" },
    { n: "خواب", c: "#64707d", dir: "neutral" },
    { n: "فیلم", c: "#c55551", dir: "down", cap: 90 },
  ],
  sessions: [
    { id: 1, sub: "ریاضی", note: "فصل ۳" },
    { id: 2, sub: "فیزیک", note: "" },
    { id: 3, sub: "", note: "" },
  ],
  segs: [
    { t: "w", g: "درس", a: at(YEST, "08:00"), b: at(YEST, "10:00"), sid: 1 },
    { t: "b", g: "درس", a: at(YEST, "10:00"), b: at(YEST, "10:10") },
    { t: "w", g: "درس", a: at(YEST, "10:10"), b: at(YEST, "11:00"), sid: 2 },
    { t: "w", g: "خواب", a: at(YEST, "23:00"), b: at(TODAY, "06:30"), sid: 3 },
    { t: "w", g: "درس", a: at(TODAY, "08:00"), b: at(TODAY, "09:30"), sid: 1, fid: 5 },
    { t: "w", g: "فیلم", a: at(TODAY, "12:00"), b: at(TODAY, "12:40"), sid: 3 },
    { t: "w", g: "درس", a: at("2026-10-10", "09:00"), b: at("2026-10-10", "12:00"), sid: 1 },
    { t: "w", g: "درس", a: at("2026-10-12", "09:00"), b: at("2026-10-12", "10:30"), sid: 2 },
  ],
  cur: { t: "w", g: "درس", a: at(TODAY, "13:00"), sid: 0, fid: 5 },
  tasks: [
    { id: 11, kind: "task", label: "حل تمرین", group: "درس", day: TODAY, start: at(TODAY, "08:00"), end: at(TODAY, "10:00"), bn: 1, bl: 10, note: "فصل ۳" },
    { id: 12, kind: "task", label: "مرور", anyGroup: true, day: TODAY, start: at(TODAY, "13:00"), end: at(TODAY, "15:00"), bn: 0, bl: 0, bars: [1] },
    { id: 13, kind: "task", label: "هدفی", group: "درس", day: TODAY, start: at(TODAY, "16:00"), end: at(TODAY, "17:00"), goalId: 2, subject: "ریاضی" },
    { id: 14, kind: "event", label: "کلاس", day: TODAY, start: at(TODAY, "18:00"), end: at(TODAY, "19:00") },
    { id: 15, kind: "habit", label: "خواب", group: "خواب", sleep: true, day: TODAY, start: at(YEST, "23:00"), end: at(TODAY, "07:00"), tol: 30 },
    { id: 16, kind: "habit", label: "خواب", group: "خواب", sleep: true, day: YEST, start: at("2026-10-13", "23:00"), end: at(YEST, "07:00"), tol: 30 },
    { id: 17, kind: "habit", label: "ورزش", group: "ورزش", day: TODAY, start: at(TODAY, "06:00"), end: at(TODAY, "07:00") },
    { id: 18, kind: "habit", label: "ورزش", group: "ورزش", day: TODAY, start: at(TODAY, "11:00"), end: at(TODAY, "11:30") },
    { id: 19, kind: "task", label: "فردا", group: "درس", day: TOM, start: at(TOM, "09:00"), end: at(TOM, "11:00") },
  ],
  flex: [
    { id: 5, label: "مطالعه", type: "block", group: "درس", count: 3, len: 45, days: [1, 1, 1, 1, 1, 1, 1], from: "2026-10-01", bn: 1, bl: 5, by: "20:00" },
    { id: 6, label: "ورزش منعطف", type: "habit", days: [1, 1, 1, 1, 1, 1, 1], from: "2026-10-05" },
    { id: 6, label: "ورزش منعطف", type: "habit", days: [1, 0, 1, 0, 1, 0, 1], from: "2026-10-12" },
    { id: 7, label: "قدیمی", type: "block", count: 1, len: 30, days: [1, 1, 1, 1, 1, 1, 1], until: "2026-10-03" },
  ],
  flexDone: { "6|2026-10-14": 1, "6|2026-10-13": 1 },
  counters: [
    { id: 21, type: "counter", label: "صفحه کتاب", unit: "صفحه", target: 70, from: "2026-10-10", until: "2026-10-20", color: "#c55551" },
    { id: 22, type: "counter", label: "بدون بازه", unit: "", target: 5 },
  ],
  counts: { "21|2026-10-10": 5, "21|2026-10-11": 12, "21|2026-10-14": 9.5, "21|2026-10-15": 6, "22|2026-10-15": 2 },
  goals: [
    { id: 1, name: "هفتگی", range: "week", hours: 10, group: "درس", color: "#3e7cba" },
    { id: 2, name: "کنکور", deadline: "2026-10-30", start: "2026-10-01", group: "درس", color: "#8f7df0",
      subjects: [{ name: "ریاضی", hours: 20 }, { name: "فیزیک", hours: 10 }] },
    { id: 3, name: "مادر", deadline: "2026-10-25", start: "2026-10-05", group: "درس", color: "#39a242",
      metrics: [
        { id: "a", type: "time", name: "ریاضی", sub: "ریاضی", target: 12 },
        { id: "b", type: "count", name: "تست", unit: "تست", target: 100 },
        { id: "c", type: "count", name: "یادداشت", unit: "عدد" },
      ] },
    { id: 4, name: "قدیمی", deadline: "2026-10-10", start: "2026-10-01", group: "درس", color: "#aaa", hours: 5 },
    { id: 5, name: "نامرئی", range: "day", hours: 2, show: false },
  ],
  bars: [{ id: 1, name: "نوار", range: "week", color: "#d4605c" }],
  ui: { cur: { label: "جاری" }, week: { show: false } },
};

/* ── ابزارهای عمومی و تاریخ ── */
R("api", function () {
  return Object.keys(ZK).sort().map(function (k) { return k + ":" + typeof ZK[k]; });
});
R("fa_esc", function () {
  return [ZK.fa(1234567890), ZK.fa("a1b2"), ZK.fa(0), ZK.esc('<a href="x">&</a>'), ZK.esc(5)];
});
var D = new Date("2026-10-15T12:00:00+03:30");
R("dates", function () {
  return {
    jp: [ZK.jp(D), ZK.jp(new Date("2026-03-21T12:00:00+03:30")), ZK.jp(new Date("2025-03-21T12:00:00+03:30"))],
    add: [ZK.key(ZK.add(D, 1)), ZK.key(ZK.add(D, -15)), ZK.key(ZK.add(D, 400))],
    key: [ZK.key(D), ZK.key(new Date(2026, 0, 5))],
    wd: [0, 1, 2, 3, 4, 5, 6].map(function (i) { return ZK.wd(ZK.add(D, i)); }),
    ny: [1402, 1403, 1404, 1405, 1406].map(function (y) { return ZK.key(ZK.ny(y)); }),
    mstart: [1, 6, 7, 12].map(function (m) { return ZK.key(ZK.mstart(1405, m)); }),
    mlen: [1403, 1404, 1405].map(function (y) { var a = []; for (var m = 1; m <= 12; m++) a.push(ZK.mlen(y, m)); return a; }),
    hm: [0, 59 * M, 90 * M, 26 * H + 5 * M].map(ZK.hm),
  };
});
R("range", function () {
  var o = {};
  ["day", "week", "month", "year", "last7", "last30", "all", "zzz"].forEach(function (k) {
    o[k] = ZK.range(k, FIXED_NOW).map(function (x) { return x > 1e15 ? x : ZK.key(new Date(x)) + "@" + new Date(x).getHours(); });
  });
  o.RN = ZK.RN;
  return o;
});

/* ── زمان کار، تسک‌ها، پیشرفت ── */
var NOW = FIXED_NOW;
R("workIn", function () {
  var d0 = at(TODAY, "00:00"), d1 = d0 + 864e5, w0 = at("2026-10-12", "00:00");
  return {
    all: ZK.workIn(ST, d0, d1, NOW), group: ZK.workIn(ST, d0, d1, NOW, "درس"),
    neutral: ZK.workIn(ST, d0, d1, NOW, "خواب"), down: ZK.workIn(ST, d0, d1, NOW, "فیلم"),
    sub: ZK.workIn(ST, w0, d1, NOW, "درس", "ریاضی"), subNoGroup: ZK.workIn(ST, w0, d1, NOW, "", "فیزیک"),
    fid: ZK.workIn(ST, d0, d1, NOW, null, null, 5), fidOther: ZK.workIn(ST, d0, d1, NOW, null, null, 99),
    empty: ZK.workIn({}, 0, 1e15, NOW),
  };
});
R("groups", function () {
  return [ZK.gdir(ST, "درس"), ZK.gdir(ST, "خواب"), ZK.gdir(ST, "فیلم"), ZK.gdir(ST, "؟"), ZK.gdir({}, "x"),
    ZK.gcap(ST, "فیلم"), ZK.gcap(ST, "درس"), ZK.gcap({}, "x")];
});
R("tasks", function () {
  return ST.tasks.map(function (t) {
    return [t.id, ZK.isTask(t), ZK.tNet(t), ZK.tGroup(t), ZK.taskWork(ST, t, NOW), ZK.frac(ST, t, NOW)];
  });
});
R("agg", function () {
  var ts = ST.tasks.filter(ZK.isTask);
  return [ZK.agg(ST, ts, NOW), ZK.agg(ST, [], NOW), ZK.agg(ST, ts.slice(0, 1), at(TODAY, "09:00"))];
});

/* ── اهداف ── */
R("goalPlan", function () {
  return ST.goals.filter(function (g) { return g.deadline; }).map(function (g) { return ZK.goalPlan(ST, g, NOW); });
});
R("goalWeekly", function () {
  var g = ST.goals[2], n2 = at("2026-10-20", "12:00");
  return {
    ws: [ZK.weekStart("2026-10-15"), ZK.weekStart("2026-10-17"), ZK.weekStart("2026-10-16")],
    cur: ZK.goalWeek(ST, g, NOW, ZK.weekStart(TODAY), true), past: ZK.goalWeek(ST, g, NOW, "2026-10-03"),
    future: ZK.goalWeek(ST, g, NOW, "2026-10-24"), none: ZK.goalWeek(ST, g, NOW, "2026-12-05"),
    weekly: ZK.goalWeekly(ST, g, NOW), later: ZK.goalWeekly(ST, g, n2), legacy: ZK.goalWeekly(ST, ST.goals[1], NOW),
    notStarted: ZK.goalWeekly(ST, g, at("2026-10-01", "10:00")), over: ZK.goalWeekly(ST, g, at("2026-11-10", "10:00")),
  };
});
R("goalPlan_late_over", function () {
  return [ZK.goalPlan(ST, ST.goals[1], at("2026-11-05", "10:00")), ZK.goalPlan(ST, ST.goals[1], at("2026-10-02", "10:00"))];
});
R("goalMetrics", function () {
  var legacy = clone(ST.goals[1]), meta = clone(ST.goals[2]);
  var a = ZK.goalMetrics(legacy), b = ZK.goalMetrics(meta);
  var before = clone(meta); ZK.syncSubjects(meta); ZK.syncSubjects(legacy);
  return { legacy: a, meta: b, synced: meta.subjects, legacyUntouched: legacy.subjects, hadNone: !before.subjects, key: ZK.metricKey(meta, meta.metrics[1]) };
});
R("metricInfo", function () {
  return ST.goals[2].metrics.map(function (m) { return ZK.metricInfo(ST, ST.goals[2], m, NOW); });
});
R("metric_text", function () {
  var g = ST.goals[2];
  return g.metrics.map(function (m) {
    var Rm = ZK.metricInfo(ST, g, m, NOW);
    return [ZK.mtotal(Rm), ZK.leadTxt(Rm), ZK.mv(Rm, Rm.total), ZK.mv(Rm, Rm.target)];
  }).concat([
    ZK.leadTxt({ hasTarget: true, done: false, type: "time", lead: -2 * M }),
    ZK.leadTxt({ hasTarget: true, done: false, type: "time", lead: 5 * M }),
    ZK.leadTxt({ hasTarget: true, done: false, type: "time", lead: 0 }),
    ZK.leadTxt({ hasTarget: true, done: false, type: "count", unit: "تست", lead: 3 }),
    ZK.leadTxt({ hasTarget: true, done: false, type: "count", unit: "", lead: -2 }),
    ZK.leadTxt({ hasTarget: true, done: false, type: "count", lead: 0 }),
    ZK.leadTxt({ hasTarget: false }),
  ]);
});
R("metricSet", function () {
  var st = clone(ST), g = st.goals[2];
  var a = ZK.metricSet(st, g, g.metrics[1], TODAY, 33.456);
  var b = ZK.metricSet(st, g, g.metrics[1], TODAY, 0);
  return { a: a, b: b, counts: st.counts };
});
R("forecast", function () {
  var out = ST.goals.filter(function (g) { return g.deadline; }).map(function (g) { return ZK.forecast(ZK.goalPlan(ST, g, NOW)); });
  [at("2026-11-05", "10:00"), at("2026-10-02", "10:00"), at("2026-10-29", "10:00")].forEach(function (t) {
    out.push(ZK.forecast(ZK.goalPlan(ST, ST.goals[1], t)));
    out.push(ZK.forecast(ZK.goalPlan(ST, ST.goals[2], t)));
  });
  return out;
});

/* ── عادت، استریک، ظرفیت ── */
R("habit", function () {
  var t = ST.tasks;
  return [at(TODAY, "05:00"), at(TODAY, "06:20"), at(TODAY, "10:00"), at(TODAY, "20:00"), NOW].map(function (n) {
    return t.filter(function (x) { return x.kind === "habit"; }).map(function (h) { return ZK.habit(ST, h, n); });
  });
});
R("streak", function () {
  return [ZK.streak(ST, ST.tasks[4], NOW), ZK.streak(ST, ST.tasks[6], NOW), ZK.streak(ST, ST.tasks[4], at(TOM, "12:00"))];
});
R("capacity", function () { return [ZK.capacity(ST, TODAY), ZK.capacity(ST, YEST), ZK.capacity(ST, TOM), ZK.capacity({}, TODAY)]; });

/* ── نوع‌ها و اعتبارسنجی ── */
R("kinds", function () {
  var ks = ZK.KINDS.map(function (k) { return k[0]; }).concat(["???"]);
  return {
    KINDS: ZK.KINDS,
    isFlexKind: ks.map(ZK.isFlexKind),
    fields: ks.map(ZK.kindFields),
    kindOf: [null, {}, { kind: "event" }, { type: "habit" }, { type: "block" }, { type: "counter" }, { kind: "habit", type: "" }].map(ZK.kindOf),
  };
});
R("kindCheck", function () {
  var cases = [
    ["task", {}], ["task", { label: "x" }], ["task", { label: "x", start: "08:00", end: "08:00" }],
    ["task", { label: "x", start: "08:00", end: "09:00", bn: 3, bl: 20 }], ["task", { label: "x", start: "22:00", end: "02:00" }],
    ["event", { label: "x", start: "08:00", end: "09:00" }],
    ["fblock", { label: "x", days: [0, 0, 0, 0, 0, 0, 0] }], ["fblock", { label: "x", days: [1], count: 0, len: 5 }],
    ["fblock", { label: "x", days: [1], count: 2, len: 10, bn: 2, bl: 10 }], ["fblock", { label: "x", days: [1], count: 2, len: 10 }],
    ["fhabit", { label: "x", days: [0, 1] }],
    ["counter", { label: "x" }], ["counter", { label: "x", target: 3 }], ["counter", { label: "x", target: 3, from: "2026-10-05", until: "2026-10-01" }],
    ["counter", { label: "x", target: 3, from: "2026-10-01", until: "2026-10-05" }],
  ];
  return cases.map(function (c) { return ZK.kindCheck(c[0], c[1]); });
});
R("time_text", function () {
  return {
    durMin: [["08:00", "09:30"], ["23:00", "01:00"], ["10:00", "10:00"]].map(function (a) { return ZK.durMin(a[0], a[1]); }),
    clock: [0, FIXED_NOW, at(TODAY, "09:05")].map(ZK.clock),
    durTxt: [0, -5, NaN, undefined, "x", 30 * 1000, 7 * M, 60 * M, 130 * M, 24 * H].map(ZK.durTxt),
    num: [0, "3.14159", 12, null, "x", 1234.5].map(ZK.num),
  };
});
R("reschedule", function () {
  var st = clone(ST), n = at(TODAY, "10:00");
  var a = ZK.rescheduleFailed(st, n), b = ZK.rescheduleFailed(st, n + 3 * H);
  return { a: a, b: b, habits: st.tasks.filter(function (t) { return t.kind === "habit"; }) };
});

/* ── بلوک‌ها و عادت‌های منعطف ── */
R("flex", function () {
  var days = ["2026-10-02", "2026-10-04", "2026-10-12", "2026-10-13", TODAY, "2026-10-17"];
  return {
    for: days.map(function (d) { return ZK.flexFor(ST, d).map(function (f) { return f.id + ":" + (f.from || ""); }); },),
    group: ST.flex.map(ZK.flexGroup), target: ST.flex.map(ZK.flexTarget),
    doneKey: ZK.flexDoneKey(ST.flex[0], TODAY),
    work: ST.flex.map(function (f) { return ZK.flexWork(ST, f, TODAY, NOW); }),
    info: ST.flex.map(function (f) { return ZK.flexInfo(ST, f, TODAY, NOW); }),
    infoY: ST.flex.map(function (f) { return ZK.flexInfo(ST, f, YEST, NOW); }),
    frac: ST.flex.map(function (f) { return ZK.flexFrac(ST, f, TODAY, NOW); }),
    streak: ST.flex.map(function (f) { return ZK.flexStreak(ST, f, NOW); }),
    streakNoFrom: ZK.flexStreak({ flex: [{ id: 1, type: "habit", days: [1, 1, 1, 1, 1, 1, 1] }] }, { id: 1 }, NOW),
  };
});

/* ── تسک‌های غیرزمانی ── */
R("counters", function () {
  var st = clone(ST), c = st.counters[0];
  return {
    for: ["2026-10-09", "2026-10-10", TODAY, "2026-10-21"].map(function (d) { return ZK.counterFor(ST, d).map(function (x) { return x.id; }); },),
    key: ZK.counterKey(c, TODAY),
    info: ["2026-10-10", "2026-10-12", TODAY, "2026-10-20", "2026-10-25"].map(function (d) { return ZK.counterInfo(ST, c, d); }),
    infoNoBounds: ZK.counterInfo(ST, st.counters[1], TODAY),
    set: [ZK.counterSet(st, c, TODAY, 8.456), ZK.counterSet(st, c, "2026-10-17", "x"), ZK.counterSet(st, c, TODAY, -4)],
    counts: st.counts,
  };
});

/* ── چیدمان و خروجی ── */
R("nearestFree", function () {
  var list = [{ start: 100, end: 200 }, { start: 300, end: 400 }];
  return [ZK.nearestFree(list, 50, 120, 0, 1000), ZK.nearestFree(list, 50, 10, 0, 1000), ZK.nearestFree(list, 50, 250, 0, 1000),
    ZK.nearestFree(list, 150, 120, 0, 450), ZK.nearestFree([], 10, 5, 0, 9), ZK.nearestFree(list, 120, 150, 0, 420)];
});
R("planDay", function () {
  return [ZK.planDay(ST, TODAY, NOW), ZK.planDay(ST, TOM, NOW), ZK.planDay(ST, TOM, NOW, { max: 60, min: 15 }),
    ZK.planDay(ST, "2026-10-20", NOW), ZK.planDay({}, TODAY, NOW)];
});
R("AI_SCHEMA", function () { return ZK.AI_SCHEMA; });
R("aiPack", function () { return [ZK.aiPack(ST, { from: TODAY, days: 3, prefs: "p" }, NOW), ZK.aiPack({}, {}, NOW)]; });
R("aiParse", function () {
  var ok = JSON.stringify({ version: 1, tasks: [{ day: TOM, start: "09:00", end: "10:00", label: "الف", group: "x" }, { day: TOM, start: "9:5", end: "10:00", label: "ب" }] });
  return [ZK.aiParse(ST, ok, NOW), ZK.aiParse(ST, "{", NOW), ZK.aiParse(ST, "", NOW), ZK.aiParse(ST, '{"tasks":3}', NOW)];
});
R("exportDays", function () {
  return {
    today: ZK.exportDays(ST, TODAY, TODAY, NOW), range: ZK.exportDays(ST, "2026-10-16", "2026-10-13", NOW),
    long: ZK.exportDays(ST, "2026-10-10", "2026-10-12", NOW), empty: ZK.exportDays({}, TODAY, TODAY, NOW),
  };
});

/* ── نوارها و رنگ ── */
R("items", function () { return { BI: ZK.BI, items: ZK.items(ST, NOW), empty: ZK.items({}, NOW) }; });
R("mount", function () {
  var el = { innerHTML: "", _sig: undefined, querySelectorAll: function () { return []; } };
  var a = ZK.mount(el, ST, NOW), html1 = el.innerHTML, sig1 = el._sig;
  el.innerHTML = "SENTINEL";
  ZK.mount(el, ST, NOW);                               /* همان sig: دوباره ساخته نمی‌شود */
  var kept = el.innerHTML === "SENTINEL";
  ZK.mount(el, ST, NOW, ["goal"]);                     /* sig تازه: دوباره ساخته می‌شود */
  return { n: a.length, html1: html1, sig1: sig1, kept: kept, filtered: el.innerHTML };
});
R("palette", function () {
  return {
    FAMILIES: ZK.FAMILIES, PALETTE: ZK.PALETTE, n: ZK.PALETTE.length,
    next: [ZK.nextColor([]), ZK.nextColor([ZK.PALETTE[0]]), ZK.nextColor(ZK.PALETTE.slice(0, 5).map(function (c) { return c.toUpperCase(); })),
      ZK.nextColor(ZK.PALETTE), ZK.nextColor(null)],
    swatches: [ZK.swatches(""), ZK.swatches("#C55551"), ZK.swatches("#3e7cba")],
  };
});

/* ═══════════ حالت‌های مرزی (هر کدام جدا، با state/ورودی خودش) ═══════════ */
var E0 = at(TODAY, "00:00");
function hab(start, end, extra) { var t = { id: 1, kind: "habit", label: "ع", group: "ع", day: TODAY, start: start, end: end }; for (var k in extra) t[k] = extra[k]; return t; }
function seg(a, b, g) { return { t: "w", g: g || "ع", a: a, b: b }; }

R("edge_habit", function () {
  var t = hab(at(TODAY, "10:00"), at(TODAY, "11:00"));                         /* برنامه ۶۰ دقیقه، tol=30 */
  function H2(segs, now, cur, tt) { return ZK.habit({ segs: segs, cur: cur }, tt || t, now); }
  var s = at(TODAY, "10:00"), e = at(TODAY, "11:00");
  var out = {};
  out.pending_before = H2([], at(TODAY, "10:29"));                                /* هنوز در تلورانس */
  out.fail_noStart_boundary = [H2([], at(TODAY, "10:30")), H2([], at(TODAY, "10:30") + 1)];
  out.start_late_boundary = [H2([seg(s + 30 * M, e)], e + 31 * M), H2([seg(s + 30 * M + 1, e)], e + 31 * M)];
  out.ongoing_boundary = [H2([seg(s, e)], e + 30 * M), H2([seg(s, e)], e + 30 * M + 1)];
  out.end_late_boundary = [H2([seg(s, e + 30 * M)], e + 31 * M), H2([seg(s, e + 30 * M + 1)], e + 31 * M)];
  out.short_boundary = [H2([seg(s, s + 48 * M)], e + 40 * M), H2([seg(s, s + 48 * M - 1)], e + 40 * M),   /* دقیقاً ۸۰٪ و کمی کمتر */
    H2([seg(s, s + 42 * M)], e + 40 * M), H2([seg(s, s + 45 * M)], e + 40 * M)];                              /* ۷۰٪ و ۷۵٪ */
  out.ok_full = H2([seg(s, e)], e + 40 * M);
  out.cur_counts = [H2([], at(TODAY, "10:20"), { t: "w", g: "ع", a: s, b: 0 }), H2([], at(TODAY, "10:20"), { t: "b", g: "ع", a: s }),
    H2([], at(TODAY, "10:20"), { t: "w", g: "غ", a: s })];
  out.window_edges = [H2([seg(s - 3 * H - 10 * M, s - 3 * H)], e + 40 * M).got,            /* کاملاً قبل از پنجره */
    H2([seg(s - 3 * H - 10 * M, s - 3 * H + 10 * M)], e + 40 * M).got,                      /* لبه‌ی پنجره: برش می‌خورد */
    H2([seg(e + 6 * H, e + 7 * H)], e + 8 * H).got, H2([seg(e + 6 * H - 10 * M, e + 7 * H)], e + 8 * H).got];
  out.first_last = H2([seg(s + 5 * M, s + 20 * M), seg(s - 10 * M, s), seg(e - 5 * M, e + 10 * M)], e + 50 * M);
  out.other_group = H2([seg(s, e, "غ")], e + 40 * M);
  out.tol_custom = [H2([seg(s + 10 * M, e)], e + 50 * M, null, hab(s, e, { tol: 5 })), H2([seg(s, e)], e + 50 * M, null, hab(s, e, { tol: 0 }))];
  out.tol_default_null = H2([seg(s, e)], e + 50 * M, null, hab(s, e, { tol: null }));
  return out;
});

R("edge_streak", function () {
  var mk = function (id, d, ok) { return { id: id, kind: "habit", label: "ع", group: "ع", day: d, start: at(d, "10:00"), end: at(d, "11:00") }; };
  var days = ["2026-10-10", "2026-10-11", "2026-10-12", "2026-10-13", "2026-10-14", "2026-10-15"];
  var tasks = days.map(function (d, i) { return mk(i + 1, d); });
  tasks.push({ id: 90, kind: "habit", label: "غ", group: "غ", day: "2026-10-14", start: at("2026-10-14", "10:00"), end: at("2026-10-14", "11:00") });
  tasks.push({ id: 91, kind: "task", label: "ع", day: "2026-10-14", start: at("2026-10-14", "10:00"), end: at("2026-10-14", "11:00") });
  function ok(d) { return seg(at(d, "10:00"), at(d, "11:00")); }
  function run(done, now) { return ZK.streak({ tasks: tasks, segs: done.map(ok) }, tasks[5], now); }
  return {
    all: run(days, at(TODAY, "23:00")),
    breaks: run(["2026-10-10", "2026-10-11", "2026-10-13", "2026-10-14"], at(TODAY, "23:00")),
    todayOngoing: run(["2026-10-13", "2026-10-14"], at(TODAY, "10:30")),
    todayPending: run(["2026-10-13", "2026-10-14"], at(TODAY, "09:00")),
    startEqualsNow: run(days, at(TODAY, "10:00")),
    beforeStart: run(days, at(TODAY, "09:59")),
    none: run([], at(TODAY, "23:00")),
    otherLabel: ZK.streak({ tasks: tasks, segs: [] }, tasks[6], at(TODAY, "23:00")),
  };
});

R("edge_forecast", function () {
  function P(o) { var b = { metrics: [], target: 10 * H, rem: 5 * H, need: 1 * H, rate: 2 * H, eta: null, late: null, over: false, isMetrics: false }; for (var k in o) b[k] = o[k]; return b; }
  var eta = FIXED_NOW + 3 * 864e5;
  var m = function (t, d) { return { hasTarget: t, done: d }; };
  return [
    ZK.forecast(P({ target: 10 * H, rem: 0, metrics: [m(true, false)] })),
    ZK.forecast(P({ target: 10 * H, rem: 0, metrics: [m(true, true)] })),
    ZK.forecast(P({ target: 10 * H, rem: 1, metrics: [m(true, false)] })),
    ZK.forecast(P({ target: 0, rem: 0, isMetrics: true, metrics: [m(true, true)] })),
    ZK.forecast(P({ target: 0, rem: 0, isMetrics: true, metrics: [m(true, false)] })),
    ZK.forecast(P({ target: 0, rem: 0, isMetrics: true, metrics: [m(false, false)] })),
    ZK.forecast(P({ target: 0, rem: 0, isMetrics: true, metrics: [] })),
    ZK.forecast(P({ target: 0, rem: 0, isMetrics: false })),
    ZK.forecast(P({ over: true })), ZK.forecast(P({ eta: null })),
    ZK.forecast(P({ eta: eta, late: 366 })), ZK.forecast(P({ eta: eta, late: 365 })), ZK.forecast(P({ eta: eta, late: 364.5 })),
    ZK.forecast(P({ eta: eta, late: 1 })), ZK.forecast(P({ eta: eta, late: 0.5 })), ZK.forecast(P({ eta: eta, late: 0 })),
    ZK.forecast(P({ eta: eta, late: -0.5 })), ZK.forecast(P({ eta: eta, late: -1 })), ZK.forecast(P({ eta: eta, late: -4 })),
    ZK.forecast(P({ eta: eta, late: 2.4 })), ZK.forecast(P({ eta: eta, late: 2.6 })),
  ];
});

R("edge_goal", function () {
  var base = { id: 9, name: "ه", deadline: "2026-10-25", start: "2026-10-05", group: "درس", color: "#111" };
  function G(o) { var g = clone(base); for (var k in o) g[k] = o[k]; return g; }
  var out = {};
  out.targets = [G({ subjects: [{ name: "ریاضی", hours: 0 }, { name: "فیزیک", hours: 8 }] }), G({ hours: 12 }), G({}),
    G({ metrics: [{ id: "x", type: "time", name: "n", target: 0 }, { id: "y", type: "time", name: "n2", target: "6" }, { id: "z", type: "time", name: "n3", target: -2 }, { id: "w", type: "time", name: "ریاضی", sub: "ریاضی", target: 3 }] }),
  ].map(function (g) { var P = ZK.goalPlan(ST, g, NOW); return [P.subjects, P.target, P.isMetrics, P.frac, P.dayFrac, P.metrics.length]; });
  out.syncSubjects = [G({ metrics: [{ id: "x", type: "time", name: "n", target: 0 }, { id: "y", type: "time", name: "n2", target: "6" }, { id: "w", type: "time", name: "a", sub: "b", target: 3 }, { id: "c", type: "count", name: "c", target: 9 }] })].map(function (g) { ZK.syncSubjects(g); return g.subjects; });
  out.over_boundary = [at("2026-10-25", "23:59"), at("2026-10-26", "00:00"), at("2026-10-26", "00:01")].map(function (n) { var P = ZK.goalPlan(ST, G({ subjects: [{ name: "ریاضی", hours: 5 }] }), n); return [P.over, P.left, P.late, P.eta === null]; });
  out.pace = [at("2026-10-05", "00:00"), at("2026-10-15", "12:00"), at("2026-11-30", "12:00")].map(function (n) { return ZK.goalPlan(ST, G({ subjects: [{ name: "", hours: 20 }] }), n).exp; });
  out.rate_eta = [ZK.goalPlan({ segs: [] }, G({ hours: 10 }), NOW), ZK.goalPlan({ segs: [seg(at("2026-10-06", "10:00"), at("2026-10-06", "12:00"), "درس")] }, G({ hours: 10 }), NOW),
    ZK.goalPlan({ segs: [seg(at("2026-10-06", "10:00"), at("2026-10-06", "12:00"), "درس")] }, G({ hours: 1 }), NOW)].map(function (P) { return [P.rem, P.rate, P.need, P.eta, P.late]; });
  out.tiny = (function () {
    var g = G({ metrics: [{ id: "a", type: "time", name: "ریاضی", sub: "ریاضی", target: 0.5 }, { id: "b", type: "time", name: "ف", sub: "فیزیک", target: 2 }] });
    var st1 = { segs: [Object.assign(seg(at("2026-10-06", "08:00"), at("2026-10-06", "12:00"), "درس"), { sid: 1 })], sessions: [{ id: 1, sub: "فیزیک" }] };
    var P = ZK.goalPlan(st1, g, NOW); ZK.syncSubjects(g);
    return [P.subjects, P.metrics.map(function (m) { return [m.quota, m.done, m.frac, m.hasTarget, m.target]; }), P.dayFrac, P.frac, g.subjects];
  })();
  out.dayFrac = (function () {
    var g = G({ metrics: [{ id: "a", type: "time", name: "ریاضی", sub: "ریاضی", target: 12 }, { id: "n", type: "count", name: "ن", target: 4 }] });
    var st1 = { segs: [seg(at(TODAY, "08:00"), at(TODAY, "09:00"), "درس")], sessions: [{ id: 1, sub: "ریاضی" }], counts: {} };
    st1.segs[0].sid = 1;
    var a = ZK.goalPlan(st1, g, NOW); st1.counts["g9.n|2026-10-15"] = 4; var b = ZK.goalPlan(st1, g, NOW);
    return [a.dayFrac, a.frac, b.dayFrac, b.frac, a.metrics, b.metrics];
  })();
  return out;
});

R("edge_metric", function () {
  var g = { id: 9, start: "2026-10-05", deadline: "2026-10-25", group: "درس" };
  var tm = { id: "t", type: "time", name: "ریاضی", sub: "ریاضی", target: 1 };
  var st = { segs: [Object.assign(seg(at("2026-10-10", "10:00"), at("2026-10-10", "11:00"), "درس"), { sid: 1 })], sessions: [{ id: 1, sub: "ریاضی" }] };
  var out = { exact: ZK.metricInfo(st, g, tm, NOW), notyet: ZK.metricInfo(st, g, Object.assign({}, tm, { target: 1.0001 }), NOW),
    zero: ZK.metricInfo(st, g, Object.assign({}, tm, { target: 0 }), NOW), neg: ZK.metricInfo(st, g, Object.assign({}, tm, { target: -1 }), NOW) };
  var cm = { id: "c", type: "count", name: "ت", unit: "تست", target: 20 };
  var st2 = { counts: { "g9.c|2026-10-12": 10, "g9.c|2026-10-15": 3 } };
  out.count = ZK.metricInfo(st2, g, cm, NOW);
  out.countNoTarget = ZK.metricInfo(st2, g, { id: "c", type: "count", name: "ت" }, NOW);
  out.countDone = ZK.metricInfo({ counts: { "g9.c|2026-10-12": 20 } }, g, cm, NOW);
  out.timeNoUnit = ZK.metricInfo(st, g, { id: "t", type: "time", name: "ن" }, NOW);
  out.leadEdges = [-60000, -60001, 60000, 60001, 0].map(function (l) { return ZK.leadTxt({ hasTarget: true, done: false, type: "time", lead: l }); });
  out.leadCountEdges = [-1, 0, 1, 2.5].map(function (l) { return ZK.leadTxt({ hasTarget: true, done: false, type: "count", unit: "ص", lead: l }); });
  out.leadDone = [ZK.leadTxt({ hasTarget: true, done: true, type: "time", lead: -9e9 }), ZK.leadTxt({ hasTarget: false, done: false })];
  out.mtotal_nounit = [ZK.mtotal({ type: "count", total: 3, hasTarget: false, unit: "" }), ZK.mtotal({ type: "count", total: 3, target: 5, hasTarget: true, unit: "" }),
    ZK.mtotal({ type: "time", total: 90 * M, hasTarget: false })];
  out.mv = [ZK.mv({ type: "count", unit: "" }, 2.5), ZK.mv({ type: "time" }, 90 * M)];
  return out;
});

R("edge_kinds", function () {
  var c = function (k, v) { return ZK.kindCheck(k, v); };
  return [
    c("counter", { label: "x", target: 1, from: "a", until: "a" }), c("counter", { label: "x", target: 0.99, from: "a", until: "b" }),
    c("counter", { label: "x", target: 1, from: "", until: "b" }), c("counter", { label: "x", target: 1, from: "a", until: "" }),
    c("counter", { label: "  ", target: 5 }), c("task", { label: "x", start: "09:00", end: "10:00", bn: 3, bl: 20 }),
    c("task", { label: "x", start: "09:00", end: "10:00", bn: 2, bl: 29 }), c("task", { label: "x", start: "09:00", end: "10:00", bn: 0, bl: 20 }),
    c("task", { label: "x", start: "09:00" }), c("task", { label: "x", end: "09:00" }), c("event", { label: "x", start: "09:00", end: "10:00", bn: 9, bl: 9 }),
    c("fblock", { label: "x", days: [1], count: 1, len: 1 }), c("fblock", { label: "x", days: [1], count: 1, len: 0 }), c("fblock", { label: "x", days: [1], count: 0, len: 1 }),
    c("fblock", { label: "x", days: [1], count: 2, len: 10, bn: 1, bl: 20 }), c("fblock", { label: "x", days: [1], count: 2, len: 10, bn: 1, bl: 19 }),
    c("fblock", { label: "x", days: [1], count: 2, len: 10, bn: 0, bl: 50 }), c("fhabit", { label: "x", days: [0, 0, 0, 0, 0, 0, 1] }),
    c("fhabit", { label: "x" }), c("task", { label: "x", start: "09:00", end: "10:00", bl: 100 }), c("task", { label: "x", start: "09:00", end: "10:00", bn: 100 }),
    c("fblock", { label: "x", days: [1], count: 2, len: 10, bl: 100 }), c("fblock", { label: "x", days: [1], count: 2, len: 10, bn: 100 }), c("task", { label: "x", start: "23:00", end: "01:00", bn: 1, bl: 120 }), c("task", { label: "x", start: "23:00", end: "01:00", bn: 1, bl: 119 }),
  ].concat([ZK.durMin("08:30", "08:29"), ZK.durMin("0:0", "0:1"), ZK.durMin("12:00", "0:00"), ZK.durMin("9:05", "9:05")]);
});

R("edge_text", function () {
  return {
    durTxt: [1, 29999, 30000, 59999, 60000, 3599999, 3600000, 3660000, 86400000, Infinity, -Infinity, "90000"].map(ZK.durTxt),
    hm: [29999, 30000, 3599999, 3600000, 86399999].map(ZK.hm), num: [0.004, 0.005, 1.005, -2, "7", true].map(ZK.num),
    range_all: ZK.range("all", NOW), range_def: ZK.range(undefined, NOW),
    range_edges: ["day", "week", "month", "year", "last7", "last30"].map(function (k) { return ZK.range(k, at("2026-10-16", "00:00")).concat(ZK.range(k, at("2026-10-15", "23:59"))); }),
    month_ends: [[1404, 12], [1403, 12], [1405, 6], [1405, 7], [1405, 11]].map(function (a) { return [ZK.key(ZK.mstart(a[0], a[1])), ZK.mlen(a[0], a[1])]; }),
    jp_edges: [new Date("2026-03-20T12:00:00+03:30"), new Date("2026-03-21T12:00:00+03:30"), new Date("2025-03-20T12:00:00+03:30"), new Date("2024-03-20T12:00:00+03:30")].map(ZK.jp),
    wd_all: [0, 1, 2, 3, 4, 5, 6, 7].map(function (i) { return ZK.wd(new Date(2026, 9, 10 + i, 12)); }),
    add_dst: [ZK.key(ZK.add(new Date(2026, 2, 28, 12), 1)), ZK.key(ZK.add(new Date(2026, 8, 20, 12), 3))],
    clock_edges: [at(TODAY, "00:00"), at(TODAY, "09:07"), at(TODAY, "23:59")].map(ZK.clock),
  };
});

R("habit_subs", function () {
  var h = function (from, subs, extra) { return Object.assign({ id: 8, label: "ورزش", type: "habit", days: [1, 1, 1, 1, 1, 1, 1], from: from, subs: subs }, extra); };
  var pl = { id: "p", name: "پلانک", unit: "دقیقه" }, rp = { id: "r", name: "شنا", unit: "" };
  var v1 = h("2026-10-01", [pl, rp, { id: "x", name: "  " }, null, { name: "بی‌id" }]);
  var st = { flex: [v1], flexVals: {} };
  var out = {};
  out.subs = [ZK.habitSubs(v1), ZK.habitSubs({ type: "block", subs: [pl] }), ZK.habitSubs({ type: "habit" }), ZK.habitSubs(null), ZK.habitSubs({ type: "habit", subs: "x" })];
  out.set = [ZK.habitValSet(st, v1, "2026-10-14", "p", "2.5"), ZK.habitValSet(st, v1, "2026-10-14", "r", 20), ZK.habitValSet(st, v1, "2026-10-12", "p", 0), ZK.habitValSet(st, v1, "2026-10-13", "p", "abc"), ZK.habitValSet(st, v1, "2026-10-15", "p", 4)];
  out.vals = JSON.parse(JSON.stringify(st.flexVals));
  out.get = JSON.parse(JSON.stringify([ZK.habitVals(st, v1, "2026-10-14"), ZK.habitVals(st, v1, "2026-10-01"), ZK.habitVals({}, v1, "2026-10-14")]));
  out.clear = [ZK.habitValSet(st, v1, "2026-10-14", "r", ""), JSON.parse(JSON.stringify(st.flexVals["8|2026-10-14"])), ZK.habitValSet(st, v1, "2026-10-14", "p", null), st.flexVals["8|2026-10-14"] === undefined];
  ZK.habitValSet(st, v1, "2026-10-14", "p", 2.5);
  out.series = [ZK.habitSeries(st, 8, "p"), ZK.habitSeries(st, 8, "p", "2026-10-13", "2026-10-14"), ZK.habitSeries(st, 8, "zz"), ZK.habitSeries(st, 9, "p"), ZK.habitSeries({}, 8, "p")];
  var v2 = h("2026-10-10", [{ id: "p", name: "پلانک جدید", unit: "ثانیه" }, { id: "n", name: "نو" }]);
  v1.until = "2026-10-09";
  out.all = ZK.habitSubAll({ flex: [v2, v1, { id: 2, type: "habit", subs: [pl] }] }, 8);
  out.allEmpty = [ZK.habitSubAll({}, 8), ZK.habitSubAll({ flex: [h("2026-10-01", [])] }, 8)];
  return out;
});

R("edge_flex", function () {
  var f = function (id, from, until, days, extra) { var o = { id: id, label: "L" + id + (from || ""), type: "block", count: 2, len: 30, days: days || [1, 1, 1, 1, 1, 1, 1] }; if (from) o.from = from; if (until) o.until = until; for (var k in extra) o[k] = extra[k]; return o; };
  var st = { flex: [f(1, "2026-10-10", "2026-10-15"), f(1, "2026-10-12", null), f(1, "2026-10-12", null, [0, 0, 0, 0, 0, 0, 0]), f(2, null, null, [0, 0, 0, 0, 0, 0, 1]), f(3, "2026-10-15", "2026-10-15"), f(4, null, "2026-10-14", null, { type: "habit" })] };
  var out = {};
  out.for = ["2026-10-09", "2026-10-10", "2026-10-11", "2026-10-12", "2026-10-14", "2026-10-15", "2026-10-16", "2026-10-17"].map(function (d) { return ZK.flexFor(st, d).map(function (x) { return x.label; }).sort(); });
  out.tie = ZK.flexFor({ flex: [f(1, "2026-10-10", null, null, { len: 10 }), f(1, "2026-10-10", null, null, { len: 20 })] }, "2026-10-14").map(function (x) { return x.len; });
  out.nofrom = ZK.flexFor({ flex: [f(1, null, null, null, { len: 10 }), f(1, "2026-10-01", null, null, { len: 20 })] }, "2026-10-14").map(function (x) { return x.len; });
  out.targets = [f(1, null, null, null, { count: 1, len: 1 }), f(1, null, null, null, { count: 0, len: 0 }), f(1, null, null, null, { count: undefined, len: undefined }), f(1, null, null, null, { count: 3, len: 20 }), f(1, null, null, null, { type: "habit" })].map(ZK.flexTarget);
  out.group = [ZK.flexGroup({ group: " g ", label: "l" }), ZK.flexGroup({ label: " l " }), ZK.flexGroup({})];
  var blk = f(5, "2026-10-01", null, null, { count: 3, len: 45 });
  var work = function (min) { return { segs: [{ t: "w", g: "x", a: at(TODAY, "08:00"), b: at(TODAY, "08:00") + min * M, fid: 5 }] }; };
  out.info = [0, 44, 45, 89, 90, 134, 135, 200].map(function (m) { return ZK.flexInfo(work(m), blk, TODAY, NOW); });
  out.info_tiny = [ZK.flexInfo(work(1), f(5, "2026-10-01", null, null, { count: 1, len: 1 }), TODAY, NOW), ZK.flexInfo(work(0.5), f(5, "2026-10-01", null, null, { count: 1, len: 1 }), TODAY, NOW),
    ZK.flexInfo(work(60), f(5, "2026-10-01", null, null, { count: 0, len: 0 }), TODAY, NOW)];
  out.work_edges = [ZK.flexWork({ segs: [{ t: "w", g: "x", a: at(YEST, "23:30"), b: at(TODAY, "00:30"), fid: 5 }] }, blk, TODAY, NOW),
    ZK.flexWork({ segs: [{ t: "w", g: "x", a: at(TODAY, "23:30"), b: at(TOM, "00:30"), fid: 5 }] }, blk, TODAY, NOW), ZK.flexWork({ segs: [] }, blk, TODAY, NOW)];
  out.habit_info = [ZK.flexInfo({ flexDone: { "5|2026-10-15": 1 } }, f(5, null, null, null, { type: "habit" }), TODAY, NOW), ZK.flexInfo({}, f(5, null, null, null, { type: "habit" }), TODAY, NOW)];
  var hab6 = { id: 6, label: "h", type: "habit", days: [1, 1, 1, 1, 1, 1, 1], from: "2026-10-08" };
  out.streak = [
    ZK.flexStreak({ flex: [hab6], flexDone: { "6|2026-10-14": 1, "6|2026-10-13": 1, "6|2026-10-12": 1 } }, hab6, NOW),
    ZK.flexStreak({ flex: [hab6], flexDone: { "6|2026-10-15": 1, "6|2026-10-14": 1, "6|2026-10-12": 1 } }, hab6, NOW),
    ZK.flexStreak({ flex: [hab6], flexDone: {} }, hab6, NOW),
    ZK.flexStreak({ flex: [hab6], flexDone: { "6|2026-10-08": 1, "6|2026-10-09": 1, "6|2026-10-10": 1, "6|2026-10-11": 1, "6|2026-10-12": 1, "6|2026-10-13": 1, "6|2026-10-14": 1 } }, hab6, NOW),
    ZK.flexStreak({ flex: [{ id: 6, label: "h", type: "habit", days: [1, 0, 1, 0, 1, 0, 1], from: "2026-10-08" }], flexDone: { "6|2026-10-14": 1, "6|2026-10-10": 1, "6|2026-10-12": 1 } }, hab6, NOW),
    ZK.flexStreak({ flex: [Object.assign({}, hab6, { from: "2026-10-12" }), Object.assign({}, hab6, { from: "2026-10-01", until: "2026-10-11" })], flexDone: { "6|2026-10-14": 1, "6|2026-10-13": 1, "6|2026-10-12": 1, "6|2026-10-11": 1 } }, hab6, NOW),
    ZK.flexStreak({ flex: [{ id: 6, type: "habit", days: [1, 1, 1, 1, 1, 1, 1] }, hab6], flexDone: {} }, { id: 7 }, NOW),
  ];
  return out;
});

R("edge_counters", function () {
  var c = { id: 1, target: 10, from: "2026-10-10", until: "2026-10-19" };
  var cnt = function (o) { return { counts: o }; };
  var out = {};
  out.for = ["2026-10-09", "2026-10-10", "2026-10-19", "2026-10-20"].map(function (d) { return ZK.counterFor({ counters: [c, { id: 2 }, { id: 3, from: "2026-10-15" }, { id: 4, until: "2026-10-12" }] }, d).map(function (x) { return x.id; }); });
  out.bounds = ["2026-10-09", "2026-10-10", "2026-10-19", "2026-10-20"].map(function (d) { return ZK.counterInfo(cnt({ "1|2026-10-09": 3, "1|2026-10-10": 4, "1|2026-10-19": 5, "1|2026-10-20": 6, "11|2026-10-12": 99, "1x|2026-10-12": 77 }), c, d); });
  out.prefix = ZK.counterInfo(cnt({ "1|2026-10-12": 2, "10|2026-10-12": 50, "1|x": 1 }), c, "2026-10-12");
  out.equality = [ZK.counterInfo(cnt({ "1|2026-10-12": 10 }), c, "2026-10-12"), ZK.counterInfo(cnt({ "1|2026-10-12": 9.99 }), c, "2026-10-12"),
    ZK.counterInfo(cnt({ "1|2026-10-11": 2, "1|2026-10-12": 1 }), c, "2026-10-12")];
  out.quota = [ZK.counterInfo(cnt({}), c, "2026-10-12"), ZK.counterInfo(cnt({ "1|2026-10-12": 1 }), c, "2026-10-12"), ZK.counterInfo(cnt({ "1|2026-10-12": 2 }), c, "2026-10-12"),
    ZK.counterInfo(cnt({ "1|2026-10-12": 3 }), c, "2026-10-12"), ZK.counterInfo(cnt({ "1|2026-10-10": 10 }), c, "2026-10-12")];
  out.lead = [0, 1, 2, 3, 5, 9].map(function (n) { return ZK.counterInfo(cnt({ "1|2026-10-11": n }), c, "2026-10-14").lead; })
    .concat([ZK.counterInfo(cnt({ "1|2026-10-11": 3.4 }), c, "2026-10-14").lead, ZK.counterInfo(cnt({ "1|2026-10-11": 3.6 }), c, "2026-10-14").lead,
      ZK.counterInfo(cnt({ "1|2026-10-11": 3 }), c, "2026-10-10").lead, ZK.counterInfo(cnt({ "1|2026-10-11": 3 }), c, "2026-10-19").lead,
      ZK.counterInfo(cnt({ "1|2026-10-11": 3 }), c, "2026-10-25").lead, ZK.counterInfo(cnt({ "1|2026-10-11": 3 }), c, "2026-10-01").lead]);
  out.oneday = [ZK.counterInfo(cnt({}), { id: 1, target: 6, from: "2026-10-10", until: "2026-10-10" }, "2026-10-11"), ZK.counterInfo(cnt({ "1|2026-10-10": 2 }), { id: 1, target: 6, from: "2026-10-10", until: "2026-10-10" }, "2026-10-10"),
    ZK.counterInfo(cnt({}), { id: 1, target: 6, from: "2026-10-10", until: "2026-10-10" }, "2026-10-09")].map(function (i) { return [i.lead, i.quota, i.daysLeft]; });
  out.nobounds = [ZK.counterInfo(cnt({ "5|2026-10-11": 3 }), { id: 5, target: 0 }, "2026-10-11"), ZK.counterInfo(cnt({}), { id: 5, target: "abc" }, "2026-10-11"),
    ZK.counterInfo(cnt({ "5|2026-10-11": 3 }), { id: 5, target: 4, from: "2026-10-12", until: "2026-10-01" }, "2026-10-11"),
    ZK.counterInfo({}, { id: 5, target: 4, until: "2026-10-12" }, "2026-10-11")];
  out.badcounts = ZK.counterInfo(cnt({ "1|2026-10-12": "abc", "1|2026-10-13": null, "1|2026-10-14": "3" }), c, "2026-10-14");
  var st = {};
  out.set = [ZK.counterSet(st, c, "d1", 0.004), ZK.counterSet(st, c, "d2", 0.005), ZK.counterSet(st, c, "d3", 1.005), ZK.counterSet(st, c, "d4", -1), ZK.counterSet(st, c, "d5", "3"), st.counts];
  out.set_delete = (function () { var s2 = { counts: { "1|d": 4 } }; var r = ZK.counterSet(s2, c, "d", 0); return [r, s2.counts]; })();
  return out;
});

R("edge_nearest_plan", function () {
  var l = [{ start: 100, end: 200 }];
  var out = {};
  out.nearest = [ZK.nearestFree(l, 50, 50, 0, 1000), ZK.nearestFree(l, 50, 51, 0, 1000), ZK.nearestFree(l, 50, 200, 0, 1000), ZK.nearestFree(l, 50, 199, 0, 1000),
    ZK.nearestFree(l, 50, 0, 0, 100), ZK.nearestFree(l, 50, 0, 0, 99), ZK.nearestFree(l, 100, 120, 0, 300), ZK.nearestFree(l, 100, 120, 0, 299),
    ZK.nearestFree([{ start: 100, end: 200 }, { start: 210, end: 400 }], 50, 150, 0, 460), ZK.nearestFree(l, 10, 150, 150, 160), ZK.nearestFree(l, 10, 5, 8, 100)];
  /* planDay: خواب، هدف‌های مرزی، تسک‌های مزاحم */
  var goal = { id: 2, name: "کنکور", deadline: "2026-10-30", start: "2026-10-01", group: "درس", color: "#8f7df0", subjects: [{ name: "ریاضی", hours: 20 }, { name: "فیزیک", hours: 10 }] };
  function plan(day, st, o, now) { var r = ZK.planDay(Object.assign({ tasks: [], goals: [goal], segs: [] }, st), day, now || NOW, o); return [r.short, r.pieces.map(function (p) { return [p.label, p.start - at(day, "00:00"), p.end - p.start, p.group, p.anyGroup, p.goalId, p.subject, p.auto, p.note, p.color]; })]; }
  out.plain = [plan(TOM, {}), plan("2026-10-01", {}), plan("2026-10-30", {}), plan("2026-10-31", {}), plan("2026-09-30", {}), plan(TODAY, {}), plan(TODAY, {}, null, at(TODAY, "23:00")), plan(TODAY, {}, null, at(TODAY, "03:00"))];
  out.opts = [plan(TOM, {}, { max: 30, min: 10 }), plan(TOM, {}, { max: 200, min: 60 }), plan(TOM, {}, { max: 45 })];
  var sleep = { kind: "habit", sleep: true, label: "خواب", group: "خواب", day: TOM, start: at(TOM, "23:00"), end: at("2026-10-17", "07:00") };
  var sleepPrev = { kind: "habit", sleep: true, label: "خواب", group: "خواب", day: TOM, start: at(TODAY, "23:00"), end: at(TOM, "07:30") };
  out.sleep = [plan(TOM, { tasks: [sleep] }), plan(TOM, { tasks: [sleepPrev] }), plan(TODAY, { tasks: [sleepPrev] }), plan(TOM, { tasks: [Object.assign({}, sleep, { sleep: false })] })];
  var busy = [{ kind: "task", label: "پر", day: TOM, start: at(TOM, "08:00"), end: at(TOM, "22:30") }];
  out.busy = [plan(TOM, { tasks: busy }), plan(TOM, { tasks: [{ kind: "task", label: "نیمه", day: TOM, start: at(TOM, "09:00"), end: at(TOM, "10:00") }, { kind: "task", label: "دیروز", day: YEST, start: at(YEST, "09:00"), end: at(YEST, "10:00") }] })];
  var done = [{ kind: "task", label: "ر", day: TOM, goalId: 2, subject: "ریاضی", group: "درس", start: at(TOM, "09:00"), end: at(TOM, "10:00") },
    { kind: "task", label: "ف", day: TOM, goalId: 2, subject: "فیزیک", group: "درس", start: at(TOM, "11:00"), end: at(TOM, "13:00") }, { kind: "task", label: "غ", day: TOM, goalId: 3, subject: "ریاضی", start: at(TOM, "15:00"), end: at(TOM, "16:00") }];
  out.already = [plan(TOM, { tasks: done }), plan(TODAY, { tasks: [{ kind: "task", label: "ر", day: TODAY, goalId: 2, subject: "ریاضی", group: "درس", start: at(TODAY, "08:00"), end: at(TODAY, "09:00") }], segs: [seg(at(TODAY, "08:00"), at(TODAY, "08:30"), "درس")] })];
  var D0 = at(TOM, "00:00"), D1 = at("2026-10-17", "00:00");
  var T = function (o) { return Object.assign({ kind: "task", label: "ز", day: TOM }, o); };
  out.edgeTasks = [plan(TOM, { tasks: [T({ start: D1, end: D1 + 3600000 })] }), plan(TOM, { tasks: [T({ start: D0 - 3600000, end: D0 })] }),
    plan(TOM, { tasks: [T({ start: D1 - 3600000, end: D1 })] }), plan(TOM, { tasks: [T({ start: D0, end: D0 + 3600000 })] })];
  var SL = function (st_, en_) { return { kind: "habit", sleep: true, label: "خ", group: "خ", day: TOM, start: st_, end: en_ }; };
  out.edgeSleep = [plan(TOM, { tasks: [SL(D0, D0 + 7 * 3600000)] }), plan(TOM, { tasks: [SL(D1, D1 + 7 * 3600000)] }), plan(TOM, { tasks: [SL(D0 - 7 * 3600000, D0)] }),
    plan(TOM, { tasks: [SL(D1 - 7 * 3600000, D1)] }), plan(TOM, { tasks: [SL(D0 - 7 * 3600000, D0 + 1)] }), plan(TOM, { tasks: [SL(D1 - 1, D1 + 7 * 3600000)] }), plan(TODAY, { tasks: [SL(D0 - 7 * 3600000, D0)] })];
  var tinyG = function (h, id) { return { id: id || 2, name: "ک", deadline: TOM, start: "2026-10-01", group: "درس", color: "#1", subjects: [{ name: "", hours: h }] }; };
  out.quotaEdge = [1 / 6, 0.1667, 0.1666, 0.17, 10 / 60 + 1e-9, 0.2, 1.5, 3, 6, 6.2, 7.3].map(function (h) { return plan(TOM, { goals: [tinyG(h)] }); });
  out.accEdge = (function () {
    var g = tinyG(2); var mine = function (s_, e_) { return { kind: "task", label: "ا", day: TODAY, goalId: 2, subject: "", group: "درس", start: s_, end: e_ }; };
    var n = at(TODAY, "12:00");
    return [plan(TODAY, { goals: [g], tasks: [mine(at(TODAY, "10:00"), n)] }, null, n), plan(TODAY, { goals: [g], tasks: [mine(at(TODAY, "10:00"), n + 1)] }, null, n), plan(TODAY, { goals: [g], tasks: [mine(at(TODAY, "10:00"), n - 1)] }, null, n),
      plan(TODAY, { goals: [g], tasks: [mine(at(TODAY, "10:00"), at(TODAY, "11:00"))], segs: [seg(at(TODAY, "10:00"), at(TODAY, "10:20"), "درس")] }, null, n),
      plan(TODAY, { goals: [g], tasks: [mine(at(TODAY, "13:00"), at(TODAY, "14:00"))], segs: [] }, null, n)];
  })();
  /* روز شلوغ: هدف بزرگ، چند تسک و خواب؛ تا مرزهای limit/from و فاصله‌ی GAP دیده شوند */
  var dense = [T({ start: at(TOM, "09:00"), end: at(TOM, "10:00") }), T({ start: at(TOM, "12:00"), end: at(TOM, "13:00") }), T({ start: at(TOM, "16:00"), end: at(TOM, "17:30") })];
  out.dense = [plan(TOM, { tasks: dense, goals: [tinyG(8)] }), plan(TOM, { tasks: dense.concat([SL(D1 - 3600000, D1 + 7 * 3600000)]), goals: [tinyG(14)] }),
    plan(TOM, { tasks: dense.concat([SL(D0 - 3600000 * 2, D0 + 9 * 3600000)]), goals: [tinyG(3)] }), plan(TOM, { tasks: [SL(D0 - 3600000 * 2, D0 + 9 * 3600000 + 60000)], goals: [tinyG(2)] }),
    plan(TOM, { tasks: [SL(D1 - 3600000 * 2, D1 + 3600000)], goals: [tinyG(30)] }), plan(TOM, { tasks: [], goals: [tinyG(30)] }), plan(TOM, { tasks: dense, goals: [tinyG(30)] }, { max: 20, min: 20 }),
    plan(TOM, { tasks: [T({ start: at(TOM, "10:00"), end: at(TOM, "10:50") }), T({ start: at(TOM, "11:10"), end: at(TOM, "12:00") })], goals: [tinyG(1.5)] }, { max: 60, min: 30 })];
  out.sameDeadline = plan(TOM, { goals: [Object.assign(tinyG(2, 4), { name: "ب" }), Object.assign(tinyG(2, 5), { name: "الف" }), Object.assign(tinyG(2, 6), { name: "ج", deadline: "2026-10-20" })] });
  out.shrink = [plan(TOM, { tasks: [T({ start: at(TOM, "08:00"), end: at(TOM, "08:40") }), T({ start: at(TOM, "09:10"), end: at(TOM, "21:50") })], goals: [tinyG(1.5)] }),
    plan(TOM, { tasks: [T({ start: at(TOM, "08:00"), end: at(TOM, "08:40") }), T({ start: at(TOM, "09:20"), end: at(TOM, "21:50") })], goals: [tinyG(1.5)] }),
    plan(TOM, { tasks: [T({ start: at(TOM, "08:00"), end: at(TOM, "08:40") }), T({ start: at(TOM, "09:30"), end: at(TOM, "21:50") })], goals: [tinyG(1.5)] })];
  out.goals = [plan(TOM, { goals: [Object.assign({}, goal, { show: false })] }), plan(TOM, { goals: [Object.assign({}, goal, { deadline: undefined })] }),
    plan(TOM, { goals: [Object.assign({}, goal, { group: "" })] }), plan(TOM, { goals: [goal, Object.assign({}, goal, { id: 8, name: "زودتر", deadline: "2026-10-20" })] }),
    plan(TOM, { goals: [Object.assign({}, goal, { subjects: [{ name: "", hours: 40 }] })] }), plan(TOM, { goals: [Object.assign({}, goal, { id: 7, name: "کم", subjects: [{ name: "ریاضی", hours: 0.5 }] })] })];
  return out;
});

R("edge_export", function () {
  var st = clone(ST);
  st.segs.push({ t: "w", g: "درس", a: at("2026-10-09", "22:00"), b: at("2026-10-10", "01:00"), sid: 1 });            /* ردِ مرز نیمه‌شب */
  st.tasks.push({ id: 31, kind: "habit", label: "ع", group: "ع", day: TODAY, start: at(TODAY, "09:00"), end: at(TODAY, "10:00"), moved: 2, note: "ی  ن\n" });
  st.tasks.push({ id: 32, kind: "habit", label: "ع", group: "ع", day: YEST, start: at(YEST, "09:00"), end: at(YEST, "10:00") });
  st.tasks.push({ id: 33, kind: "task", label: "ناتمام", group: "درس", day: YEST, start: at(YEST, "20:00"), end: at(YEST, "21:00"), bn: 1, bl: 15 });
  st.tasks.push({ id: 34, kind: "task", label: "", day: TOM, start: at(TOM, "10:00"), end: at(TOM, "11:00"), goalId: 999 });
  st.segs.push({ t: "w", g: "ع", a: at(YEST, "09:50"), b: at(YEST, "10:40") });                                    /* عادت دیروز دیر تموم */
  st.counts["21|2026-10-16"] = 50;                                                                                  /* بعد از آن روز: نباید دیده شود */
  st.flexDone["6|2026-10-15"] = 1;
  st.goals.push({ id: 6, name: "", range: "month", hours: 40, sub: "ریاضی", group: "" });
  st.goals.push({ id: 7, deadline: "2026-10-20", start: "2026-10-14", group: "درس", hours: 4, name: "کوتاه" });
  st.cur = { t: "b", g: "درس", a: at(TODAY, "13:30") };
  st.segs.push({ t: "w", g: "درس", a: at(TODAY, "05:00"), b: at(TODAY, "06:00"), sid: 1 }, { t: "w", g: "درس", a: at("2026-10-13", "23:00"), b: at(TODAY, "00:00"), sid: 2 },
    { t: "w", g: "درس", a: at(TODAY, "03:00"), b: at(TODAY, "03:00"), sid: 2 }, { t: "w", g: "درس", a: at(TODAY, "20:00"), b: at(TOM, "00:00"), sid: 2 }, { t: "w", g: "درس", a: at(YEST, "12:00"), b: at(YEST, "12:30"), fid: 99 },
    { t: "w", g: "درس", a: at(TODAY, "00:00"), b: at(TODAY, "00:20"), sid: 1 }, { t: "w", g: "درس", a: at(YEST, "00:00"), b: at(YEST, "00:10"), sid: 1 });
  st.tasks.push({ id: 41, kind: "task", label: "کامل", group: "درس", day: TODAY, start: at(TODAY, "05:00"), end: at(TODAY, "06:00") },
    { id: 42, kind: "task", label: "فقط‌تعداد", group: "درس", day: TODAY, start: at(TODAY, "15:00"), end: at(TODAY, "17:00"), bn: 2 }, { id: 43, kind: "task", label: "فقط‌طول", group: "درس", day: TODAY, start: at(TODAY, "17:00"), end: at(TODAY, "17:30"), bl: 5 },
    { id: 44, kind: "task", label: "شروعِ دقیق", group: "درس", day: TODAY, start: NOW, end: NOW + 36e5 }, { id: 45, kind: "task", label: "پایانِ دقیق", group: "درس", day: TODAY, start: NOW - 36e5, end: NOW },
    { id: 46, kind: "habit", label: "خوب", group: "خوب", day: YEST, start: at(YEST, "12:00"), end: at(YEST, "12:30") }, { id: 47, kind: "habit", label: "خوب", group: "خوب", day: TODAY, start: at(TODAY, "12:00"), end: at(TODAY, "12:30") });
  st.segs.push({ t: "w", g: "خوب", a: at(YEST, "12:00"), b: at(YEST, "12:30") }, { t: "w", g: "خوب", a: at(TODAY, "12:00"), b: at(TODAY, "12:30") });
  st.flex.push({ id: 8, label: "بی‌طول", type: "block", group: "درس", days: [1, 1, 1, 1, 1, 1, 1], from: "2026-10-01" }, { id: 9, label: "عادت", type: "habit", days: [1, 1, 1, 1, 1, 1, 1], from: "2026-10-01", by: "07:00" });
  st.goals.push({ id: 8, range: "week", hours: 3, group: "درس" }, { id: 9, range: "week", hours: 3 }, { id: 10, name: "ن", deadline: "2026-10-20", start: "2026-10-14", group: "درس", subjects: [{ name: "ریاضی", hours: 5 }] });
  st.goals.push({ id: 11, name: "مادر۲", deadline: "2026-10-25", start: "2026-10-05", group: "درس", metrics: [{ id: "a", type: "time", name: "ر", sub: "ریاضی", target: 1 }, { id: "b", type: "count", name: "ت", unit: "عدد", target: 40 }, { id: "c", type: "count", name: "بی‌واحد", target: 9 }, { id: "d", type: "time", name: "بدون هدف", sub: "x" }] });
  st.counts["g11.b|2026-10-12"] = 5; st.counts["g11.b|2026-10-15"] = 2; st.counts["g11.c|2026-10-15"] = 9;
  var out = {};
  [YEST, TODAY, TOM, "2026-10-12"].forEach(function (d) { out["d_" + d] = ZK.exportDays(st, d, d, NOW); });
  out.range = ZK.exportDays(st, "2026-10-13", "2026-10-15", NOW);
  out.two = ZK.exportDays(st, "2026-10-14", "2026-10-15", NOW).split("\n").slice(0, 2);
  out.at_midnight = [ZK.exportDays(st, TODAY, TODAY, at(TODAY, "00:00")), ZK.exportDays(st, YEST, YEST, at(TODAY, "00:00")), ZK.exportDays(st, TODAY, TODAY, at(TOM, "00:00")), ZK.exportDays(st, TOM, TOM, at(TOM, "00:00"))];
  out.header_now = ZK.exportDays({}, "2026-01-01", "2026-01-01").split("\n").slice(0, 4);
  out.reversed = ZK.exportDays(st, "2026-10-15", "2026-10-13", NOW);
  out.cap = ZK.exportDays({}, "2024-01-01", "2026-12-31", NOW).split("\n")[0];
  out.running = ZK.exportDays(Object.assign(clone(ST), { cur: { t: "w", g: "درس", a: at(TODAY, "13:00"), sid: 1 } }), TODAY, TODAY, NOW);
  return out;
});

R("edge_items", function () {
  var st = clone(ST);
  var tk = function (id, s, e, o) { return Object.assign({ id: id, kind: "task", label: "T" + id, group: "درس", day: TODAY, start: s, end: e }, o); };
  st.tasks = [tk(1, at(TODAY, "10:00"), at(TODAY, "14:00")), tk(2, at(TODAY, "12:00"), at(TODAY, "14:00")), tk(3, at(TODAY, "14:00"), at(TODAY, "15:00")),
    tk(4, at("2026-10-10", "09:00"), at("2026-10-10", "10:00"), { bars: [1], day: "2026-10-10" }), tk(5, at("2026-10-17", "00:00"), at("2026-10-17", "01:00"), { day: "2026-10-17", bars: [1] }),
    tk(6, at("2026-10-10", "00:00"), at("2026-10-10", "01:00"), { day: "2026-10-10", bars: [1] }), tk(7, at("2026-10-16", "23:00"), at("2026-10-16", "23:59"), { day: "2026-10-16", bars: [1, 2] }),
    tk(8, at(TODAY, "12:00"), at(TODAY, "13:00"), { label: "هم‌شروع" })];
  st.bars = [{ id: 1, name: "نوار", range: "week", color: "#d4605c" }, { id: 2, name: "بی‌بازه", color: "#111" }, { id: 3, name: "مخفی", show: false, range: "day" }];
  st.ui = { cur: { label: "جاری" }, day: { label: "L" } };
  st.goals = [{ id: 1, range: "week", hours: 10, group: "درس", sub: "", color: "#1" }, { id: 2, name: "ن", range: "day", hours: 1, group: "درس", color: "#2" },
    { id: 3, name: "م", deadline: "2026-10-25", start: "2026-10-05", group: "درس", color: "#3", metrics: [{ id: "n", type: "count", name: "ن", target: 5 }] },
    { id: 4, name: "ن", deadline: "2026-10-25", start: "2026-10-05", group: "درس", color: "#4", metrics: [{ id: "n", type: "count", name: "ن" }] },
    { id: 5, name: "ق", deadline: "2026-10-25", start: "2026-10-05", group: "درس", color: "#5", subjects: [{ name: "ریاضی", hours: 0.0001 }] },
    { id: 6, name: "ق۲", deadline: "2026-10-25", start: "2026-10-05", group: "درس", color: "#6", subjects: [{ name: "ریاضی", hours: 40 }] }];
  st.counters = [{ id: 1, label: "ک", target: 3, color: "#c1", unit: "ص", from: "2026-10-01" }, { id: 2, label: "پ", target: 2, color: "#c2", show: false }];
  st.counts = { "1|2026-10-15": 3 };
  var at1 = function (n) { return ZK.items(st, n).map(function (x) { return [x.kind, x.id, x.label, x.color, x.frac, x.text]; }); };
  return { now: at1(NOW), boundaryStart: at1(at(TODAY, "12:00")), boundaryEnd: at1(at(TODAY, "14:00")), early: at1(at(TODAY, "09:00")), afterAll: at1(at(TODAY, "15:00")), tieStart: at1(at(TODAY, "12:30")), hiddenWeek: (function () { var s3 = clone(st); s3.ui.week = { show: false }; return ZK.items(s3, NOW).map(function (x) { return x.id; }); })(), weekEdge: at1(at("2026-10-16", "00:00")),
    noTasks: ZK.items({ tasks: [{ kind: "event", start: 0, end: 9e15 }] }, NOW).map(function (x) { return [x.id, x.text]; }), mountKinds: (function () {
      var el = { innerHTML: "", querySelectorAll: function () { return []; } }; return [ZK.mount(el, st, NOW, ["bar", "counter"]).map(function (x) { return x.id; }), el.innerHTML]; })() };
});

R("edge_palette", function () {
  var P = ZK.PALETTE;
  return { dupUsed: [ZK.nextColor([P[0], P[0], P[1]]), ZK.nextColor([P[0].toUpperCase()]), ZK.nextColor([P[3].toUpperCase(), P[0]])],
    wrap: [ZK.nextColor(P.concat(["x"])), ZK.nextColor(P.concat(["x", "y", "z"])), ZK.nextColor(P.slice(1).concat(["x", "y"]))],
    sw: [ZK.swatches("#ABCDEF"), ZK.swatches("#abcdef"), ZK.swatches("#abc"), ZK.swatches(undefined), ZK.swatches(P[7].toUpperCase()), ZK.swatches("#00000g")],
    uniq: new Set(P).size, famLens: ZK.FAMILIES.map(function (f) { return f[1].length; }) };
});

R("edge_misc", function () {
  var st = { groups: [{ n: "الف", dir: "down", cap: 0 }, { n: "ب", dir: "down", cap: -5 }, { n: "ج", dir: "down", cap: 30 }, { n: "د" }] };
  var ws = { groups: [{ n: "الف", dir: "down" }, { n: "ب" }], segs: [{ t: "w", g: "الف", a: 0, b: 10 }, { t: "w", g: "ب", a: 0, b: 20 }, { t: "w", g: "ب", a: 5, b: 15, sid: 1 }, { t: "b", g: "ب", a: 0, b: 99 }, { t: "w", g: "ج", a: 0, b: 7 }],
    sessions: [{ id: 1, sub: "س" }], cur: { t: "w", g: "ب", a: 30, fid: 9 } };
  return {
    cap: ["الف", "ب", "ج", "د", "ه"].map(function (g) { return [ZK.gcap(st, g), ZK.gdir(st, g)]; }),
    work: [ZK.workIn(ws, 0, 100, 40), ZK.workIn(ws, 0, 100, 40, "ب"), ZK.workIn(ws, 0, 100, 40, "ب", "س"), ZK.workIn(ws, 0, 100, 40, "", "س"), ZK.workIn(ws, 0, 100, 40, "ج"),
      ZK.workIn(ws, 6, 12, 40), ZK.workIn(ws, 0, 100, 40, "ب", null, 9), ZK.workIn(ws, 0, 100, 40, null, null, 9), ZK.workIn(ws, 0, 100, 40, "الف", null, 9), ZK.workIn(ws, 0, 25, 40, "ب"),
      ZK.workIn(Object.assign({}, ws, { cur: { t: "b", g: "ب", a: 30 } }), 0, 100, 40), ZK.workIn(Object.assign({}, ws, { cur: { t: "w", g: "الف", a: 30 } }), 0, 100, 40),
      ZK.workIn(Object.assign({}, ws, { cur: { t: "w", g: "الف", a: 30 } }), 0, 100, 40, "الف"), ZK.workIn(Object.assign({}, ws, { cur: null }), 0, 100, 40)],
    tnet: [ZK.tNet({ start: 0, end: 0 }), ZK.tNet({ start: 0, end: 6e4 }), ZK.tNet({ start: 0, end: 36e5, bn: 2, bl: 10 }), ZK.tNet({ start: 0, end: 36e5, bn: 2 }), ZK.tNet({ start: 0, end: 12e4, bn: 5, bl: 5 })],
    tgroup: [ZK.tGroup({ group: " g " }), ZK.tGroup({ label: " l " }), ZK.tGroup({}), ZK.tGroup({ group: "", label: "l" })],
    taskwork: [ZK.taskWork(ws, { start: 0, end: 100, group: "ب" }, 40), ZK.taskWork(ws, { start: 0, end: 100, group: "ب", anyGroup: true }, 40), ZK.taskWork(ws, { start: 0, end: 100, label: "ب" }, 40)],
    frac: [ZK.frac(ws, { start: 0, end: 60, group: "ب" }, 40), ZK.frac(ws, { start: 0, end: 6e4, group: "ب" }, 40), ZK.frac(ws, { start: 0, end: 30, group: "ج" }, 40)],
    agg: [ZK.agg(ws, [{ start: 0, end: 6e4, group: "ب" }], 40), ZK.agg(ws, [{ start: 0, end: 6e4, group: "ب" }, { start: 0, end: 6e4 * 3, group: "ز" }], 40)],
    capacity: [ZK.capacity({ tasks: [{ kind: "habit", sleep: true, day: "d", start: 0, end: 7 * H }] }, "d"), ZK.capacity({ tasks: [{ kind: "habit", sleep: true, day: "d", start: 0, end: 7 * H }, { kind: "habit", sleep: true, day: "d", start: 0, end: H }] }, "d"),
      ZK.capacity({ tasks: [{ kind: "habit", sleep: false, day: "d", start: 0, end: 7 * H }, { kind: "task", sleep: true, day: "d", start: 0, end: 7 * H }, { kind: "habit", sleep: true, day: "e", start: 0, end: 7 * H }] }, "d")],
    resched: (function () {
      var mk = function (id, d, s, e, o) { return Object.assign({ id: id, kind: "habit", label: "ع" + id, group: "ع" + id, day: d, start: at(d, s), end: at(d, e) }, o); };
      var st2 = { tasks: [mk(1, TODAY, "05:00", "05:30"), mk(2, TODAY, "04:00", "05:00"), mk(3, TODAY, "13:30", "14:30"), mk(4, YEST, "05:00", "06:00"), { id: 5, kind: "task", day: TODAY, start: 0, end: 1 },
        mk(6, TODAY, "05:00", "06:00", { origStart: 123, origEnd: 456, moved: 3 }), mk(7, TODAY, "13:59", "14:00")], segs: [] };
      var a = ZK.rescheduleFailed(st2, NOW); return [a, st2.tasks.map(function (t) { return [t.id, t.start, t.end, t.moved, t.origStart, t.origEnd]; }), ZK.rescheduleFailed({}, NOW)];
    })(),
  };
});

R("edge_sync_equal", function () { return "async"; });

/* ── همگام‌سازی (fetch/EventSource ساختگی؛ async) ── */
function sync() {
  var log = [], res = {};
  var h = ZK.headers();
  res.headers = { x: h["X-ZK"], ct: h["Content-Type"], cidOk: typeof h["X-Client"] === "string" && h["X-Client"] === ZK.CID && ZK.CID.length > 8 };
  var es = ZK.live(function (s) { log.push(s.v); });
  res.liveReturnsSource = es === sources[0] && es.url === "/events";
  function frame(m) { es.onmessage({ data: typeof m === "string" ? m : JSON.stringify(m) }); }
  frame({ rev: 10, state: { v: "a" } });                         /* عادی: اعمال */
  frame({ rev: 10, state: { v: "dup" } });                       /* rev تکراری: رد */
  frame({ rev: 11, src: ZK.CID, state: { v: "mine" } });         /* پژواک خودمان: رد، ولی last بالا می‌رود */
  frame({ rev: 11, state: { v: "stale" } });                     /* قدیمی: رد */
  frame("not json"); frame({ rev: 12 }); frame(null === 1 ? "" : "{}");
  frame({ rev: 12, state: { v: "b" } });
  res.afterFrames = log.slice();
  fetchResult = { ok: true, rev: "20" };
  var p1 = ZK.put("/api/state", { x: 1 });
  frame({ rev: 15, state: { v: "held-stale" } });                /* وسط نوشتن: نگه داشته می‌شود */
  return p1.then(function () {
    res.afterPut1 = log.slice();                                  /* rev 15 < 20: اعمال نمی‌شود */
    res.sent = sent.map(function (s) { return [s.path, s.method, s.body, s.headers["X-ZK"]]; });
    fetchResult = { ok: true, rev: "21" };
    var p2 = ZK.put("/api/tasks", { y: 2 });
    frame({ rev: 30, state: { v: "held-new" } });
    return p2;
  }).then(function () {
    res.afterPut2 = log.slice();                                  /* rev 30 > 21: بعد از نوشتن اعمال می‌شود */
    fetchResult = { ok: false, rev: "0" };
    return ZK.put("/api/state", {}).then(function () { res.failed = "no-throw"; }, function (e) { res.failed = e.message; });
  }).then(function () {
    fetchResult = { ok: true, rev: "40" };
    var pa = ZK.put("/a", {}), pb = ZK.put("/b", {});             /* دو نوشتنِ هم‌زمان: تا آخری تموم نشه frame نگه داشته می‌شود */
    frame({ rev: 50, state: { v: "during-two" } });
    return pa.then(function () { res.afterFirstOfTwo = log.slice(); return pb; });
  }).then(function () {
    res.final = log.slice();
    res.sentCount = sent.length;
    globalThis.EventSource = undefined;
    res.noEventSource = ZK.live(function () {});
    return res;
  });
}

function sync2() {
  /* نمونه‌ی تازه‌ی ZK (state سطح ماژول تمیز) برای مرزهای rev */
  globalThis.EventSource = function (url) { this.url = url; sources.push(this); };
  var key = require.resolve(path); delete require.cache[key];
  var Z = require(path), log = [], res = {};
  var es = Z.live(function (st) { log.push(st.v); });
  function frame(m) { es.onmessage({ data: JSON.stringify(m) }); }
  fetchResult = { ok: true, rev: "5" };
  var p = Z.put("/x", {});
  frame({ rev: 5, state: { v: "equal-to-put-rev" } });        /* هم‌ارزِ ریوِ نوشتن: اعمال نمی‌شود */
  return p.then(function () {
    res.a = log.slice();
    fetchResult = { ok: true, rev: "6" };
    var p2 = Z.put("/x", {});
    frame({ state: { v: "no-rev" } });                          /* بدون rev: بعد از نوشتن اعمال می‌شود و last را عوض نمی‌کند */
    return p2;
  }).then(function () {
    res.b = log.slice();
    frame({ rev: 6, state: { v: "rev6-after" } });              /* ≤ last=6: رد */
    frame({ rev: 7, state: { v: "rev7" } });
    fetchResult = { ok: true, rev: "7" };
    var p3 = Z.put("/x", {});
    frame({ rev: 8, src: Z.CID, state: { v: "own" } });         /* پژواکِ خودمان وسط نوشتن: رد، last=8 */
    frame({ rev: 9, state: { v: "held9" } });
    return p3;
  }).then(function () {
    res.c = log.slice();
    var p4 = Z.put("/x", {});
    fetchResult = { ok: true, rev: "0" };
    frame({ rev: 10, state: { v: "held10" } }); frame({ rev: 11, state: { v: "held11" } });  /* فقط آخری نگه داشته می‌شود */
    return p4;
  }).then(function () {
    res.d = log.slice();
    fetchResult = { ok: true, rev: "12" };
    delays = [0, 25];
    var pa = Z.put("/a", {}), pb = Z.put("/b", {});
    frame({ rev: 20, state: { v: "during-slow-two" } });
    return pa.then(function () { return new Promise(function (r) { setTimeout(r, 5); }); }).then(function () {
      res.afterFirstOfSlowTwo = log.slice();                    /* هنوز یک نوشتن در راه است: نباید اعمال شده باشد */
      return pb;
    }).then(function () { res.afterBothSlow = log.slice(); });
  }).then(function () {
    var nolive = Z.put("/y", {}); return nolive;
  }).then(function () {
    var el = { innerHTML: "", querySelectorAll: function () { return nodes; } };
    var nodes = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(function () { var b = { textContent: "" }, f = { style: {} }; return { b: b, f: f, querySelector: function (q) { return q === "b" ? b : f; } }; });
    var items = Z.mount(el, { tasks: [{ kind: "task", label: "ت", group: "درس", day: TODAY, start: at(TODAY, "13:00"), end: at(TODAY, "15:00") }], segs: [seg(at(TODAY, "13:00"), at(TODAY, "14:00"), "درس")], ui: { week: { show: false } } }, NOW);
    return new Promise(function (r) { setTimeout(r, 20); }).then(function () {
      res.mount = { n: items.length, texts: nodes.slice(0, items.length).map(function (n) { return n.b.textContent; }), widths: nodes.slice(0, items.length).map(function (n) { return n.f.style.width; }), html: el.innerHTML };
      return res;
    });
  });
}

/* ── برنامه‌ریزیِ روزِ آینده: goalPlan/metricInfo/dayWarns/dayGoals با پارامترِ day، و تعهدِ روزهای قبل در سهمیه ── */
R("daypick_future", function () {
  var st = clone(ST), g = st.goals[2], mA = g.metrics[0], mB = g.metrics[1], D2 = "2026-10-17", res = {};
  function q(day, m) { var r = ZK.metricInfo(st, g, m, NOW, day); return [r.quota, r.today, r.hasPick, r.pick, r.carry === undefined ? null : r.carry, r.total]; }
  res.base = [q(undefined, mA), q(TOM, mA), q(D2, mA), q(undefined, mB), q(TOM, mB), q(D2, mB)];
  res.sameDay = [JSON.stringify(ZK.metricInfo(st, g, mA, NOW, TODAY)) === JSON.stringify(ZK.metricInfo(st, g, mA, NOW)), JSON.stringify(ZK.goalPlan(st, g, NOW, TODAY)) === JSON.stringify(ZK.goalPlan(st, g, NOW))];
  /* تعهدِ فردا فقط روزِ فردا را عوض می‌کند، و سهمیه‌ی پس‌فردا را پایین می‌آورد */
  ZK.pickSet(st, g, mA, TOM, 3, "pm"); ZK.pickSet(st, g, mB, TOM, 30, "am");
  res.afterTom = [q(undefined, mA), q(TOM, mA), q(D2, mA), q(TOM, mB), q(D2, mB)];
  /* تعهدِ امروز: فقط باقی‌مانده‌ی آن (منهای کارِ امروز) به فردا منتقل می‌شود */
  ZK.pickSet(st, g, mA, TODAY, 4, ""); ZK.pickSet(st, g, mB, TODAY, 20, "");
  res.afterToday = [q(TOM, mA), q(D2, mA), q(TOM, mB), q(D2, mB)];
  var P = ZK.goalPlan(st, g, NOW, TOM);
  res.plan = [P.left, P.picked, P.todayFrac, P.over, P.subjects.map(function (x) { return [x.name, x.quota, x.pick, x.plan, x.slot, x.worked]; })];
  res.warns = [ZK.dayWarns(st, g, NOW, TOM), ZK.dayWarns(st, g, NOW, D2), ZK.dayWarns(st, g, NOW, "2026-10-25"), ZK.dayWarns(st, g, NOW, "2026-10-26"), ZK.dayWarns(st, g, NOW, "2026-10-04")];
  res.goals = [TOM, "2026-10-04", "2026-10-25", "2026-10-26", "2026-11-30"].map(function (d) { return ZK.dayGoals(st, NOW, d).map(function (x) { return x.id; }); });
  /* چیدمانِ خودکارِ فردا از تعهدِ فردا می‌چیند (۳ ساعتِ تعهدی)، و روزِ آینده‌ی بدونِ تعهد از سهمیه */
  var pd = ZK.planDay(st, TOM, NOW), pd2 = ZK.planDay(st, D2, NOW);
  res.planDay = [pd, pd2].map(function (r) { return [r.short, r.pieces.filter(function (p) { return p.goalId === 3; }).map(function (p) { return [p.subject, p.start - at(r.pieces[0] ? r.pieces[0].day : TOM, "00:00") > 0, p.end - p.start]; })]; });
  res.planDayMs = [pd, pd2].map(function (r) { return r.pieces.filter(function (p) { return p.goalId === 3; }).reduce(function (n, p) { return n + p.end - p.start; }, 0) / H; });
  return res;
});

/* ── تعهدِ روزانه (zk/16-daypick.js): pickSet/pickGet، metricInfo، goalPlan، نوارها، هشدارها و planDay ── */
R("daypick", function () {
  var st = clone(ST), g = st.goals[2], mA = g.metrics[0], mB = g.metrics[1], mC = g.metrics[2], res = {};
  res.slots = [ZK.SLOTS, ZK.slotName("pm"), ZK.slotName("x")];
  res.none = [ZK.pickGet(st, g.id, mA.id, TODAY), ZK.dayUnplanned(st, NOW), ZK.dayGoals(st, NOW).map(function (x) { return x.id; })];
  res.warnsNone = ZK.dayWarns(st, g, NOW);
  res.setA = [ZK.pickSet(st, g, mA, TODAY, 1.5, "am"), ZK.pickSet(st, g, mB, TODAY, "20", "zz"), ZK.pickSet(st, g, mC, TODAY, 0, "")];
  res.dayPlan = clone(st.dayPlan);
  res.get = [ZK.pickGet(st, g.id, mA.id, TODAY), ZK.pickGet(st, g.id, mC.id, TODAY), ZK.pickGet(st, g.id, mA.id, YEST), ZK.dayUnplanned(st, NOW)];
  res.metrics = g.metrics.map(function (m) { var R2 = ZK.metricInfo(st, g, m, NOW); return [R2.hasPick, R2.pick, R2.slot, R2.plan, R2.planFrac, R2.quota, R2.today]; });
  var P = ZK.goalPlan(st, g, NOW);
  res.plan = [P.todayFrac, P.picked, P.dayFrac, P.frac];
  res.items = ZK.items(st, NOW).filter(function (x) { return x.id === "g3" || x.id === "gd3"; });
  res.warns = ZK.dayWarns(st, g, NOW);
  res.warnsLastDay = ZK.dayWarns(st, g, at("2026-10-25", "10:00"));
  res.warnsFuture = ZK.dayWarns(st, g, at("2026-10-01", "10:00"));
  res.warnsOver = ZK.dayWarns(st, g, at("2026-11-05", "10:00"));
  res.cleared = [ZK.pickSet(st, g, mA, TODAY, ""), ZK.pickSet(st, g, mB, TODAY, NaN), ZK.pickSet(st, g, mC, TODAY, null), clone(st.dayPlan), ZK.pickSet({}, g, mA, TODAY, null)];
  res.negRound = [ZK.pickSet(st, g, mA, TODAY, -3, "pm"), ZK.pickSet(st, g, mA, TODAY, 1.23456, "night")];
  /* هدفِ قدیمی (subjects) و planDay با تعهد */
  var st2 = clone(ST), old = st2.goals[2];
  old.metrics[0].target = 60;
  ZK.syncSubjects(old);
  var before = ZK.planDay(st2, TOM, NOW), id0 = ZK.goalPlan(st2, old, at(TOM, "12:00")).metrics[0];
  ZK.pickSet(st2, old, old.metrics[0], TOM, 1, "pm");
  var after = ZK.planDay(st2, TOM, NOW);
  res.planDay = { subj: ZK.goalPlan(st2, old, at(TOM, "12:00")).subjects, before: before.pieces.map(function (p) { return [p.label, p.end - p.start]; }), after: after.pieces.map(function (p) { return [p.label, p.end - p.start]; }), shortBefore: before.short, shortAfter: after.short, quotaBefore: id0.quota };
  /* تعهدِ کمتر از سهمیه: هشدارِ انتقال به روزهای بعد، و روزِ آخرِ ددلاین */
  var st3 = clone(ST), g3 = st3.goals[2];
  ZK.pickSet(st3, g3, g3.metrics[1], TODAY, 4, "noon");
  ZK.pickSet(st3, g3, g3.metrics[0], TODAY, 0.5, "");
  res.under = ZK.dayWarns(st3, g3, NOW);
  var LAST = at("2026-10-25", "10:00");
  ZK.pickSet(st3, g3, g3.metrics[1], "2026-10-25", 1, "");
  res.underLast = ZK.dayWarns(st3, g3, LAST);
  res.underUntargeted = ZK.metricInfo(st3, g3, g3.metrics[2], NOW).planFrac;
  /* بازه‌ی کلیِ روز، متریکِ ساعتیِ بدونِ هدف با تعهد، و چیدنِ داخلِ بازه */
  res.slotRange = [ZK.slotRange("am", TODAY), ZK.slotRange("night", TODAY), ZK.slotRange("", TODAY), ZK.slotRange("x", TODAY)];
  var st4 = clone(ST), g4 = st4.goals[2], mt = { id: "tz", name: "مرور", type: "time" };
  g4.metrics.push(mt);
  ZK.pickSet(st4, g4, mt, TOM, 1, "night");
  ZK.pickSet(st4, g4, g4.metrics[0], TOM, 0.5, "am");
  var P4 = ZK.goalPlan(st4, g4, at(TOM, "07:00"));
  res.untargetedSubj = P4.subjects.map(function (x) { return [x.name, x.target, x.pick, x.plan, x.slot, x.worked]; });
  res.slotPieces = ZK.planDay(st4, TOM, NOW).pieces.filter(function (p) { return p.goalId === g4.id; }).map(function (p) { return [p.subject, new Date(p.start).getHours(), (p.end - p.start) / 6e4]; });
  res.empty = [ZK.dayGoals({}, NOW), ZK.dayUnplanned({}, NOW), ZK.pickGet({}, 1, "a", TODAY)];
  return res;
});

sync().then(function (r) {
  out.sync = r;
  return sync2();
}).then(function (r2) {
  out.sync2 = r2;
  process.stdout.write(JSON.stringify(out, null, 1) + "\n");
}, function (e) { process.stderr.write(String(e && e.stack) + "\n"); process.exit(1); });
