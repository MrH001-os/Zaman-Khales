  // ── تسک‌ها: استراحت مجاز، طول خالص و درصد انجام ──
  function tAllow(t) {
    return (t.bn || 0) * (t.bl || 0) * 60000;
  }
  function tNet(t) {
    return Math.max(60000, t.end - t.start - tAllow(t));
  }
  function taskPct(t) {
    return Math.round(ZK.frac(S, t, Date.now()) * 100);
  }
  // متن استراحت مجاز، مثل «۲×۵ د استراحت»
  function brkTxt(t) {
    return t.bn && t.bl ? " · " + t.bn + "×" + t.bl + " د استراحت" : "";
  }
  // ── وضعیت: خواندن از سرور، دریافت زنده و ذخیره ──
  function load() {
    try {
      var d = window.__ZK;
      if (d && d.segs) {
        S.segs = d.segs || [];
        S.cur = d.cur || null;
        S.sid = d.sid || null;
        S.sessions = d.sessions || [];
        S.pending = d.pending || null;
        S.tasks = d.tasks || [];
        S.groups = d.groups || [];
        S.g = d.g || null;
        S.rules = d.rules || [];
        S.bars = d.bars || [];
        S.goals = d.goals || [];
        S.ui = d.ui || {};
        S.flex = d.flex || [];
        S.flexDone = d.flexDone || {};
        S.flexVals = d.flexVals || {};
        S.counters = d.counters || [];
        S.counts = d.counts || {};
        S.dayPlan = d.dayPlan || {};
        S.lock = d.lock || {};
        locked = !!S.lock.on;
        S.fid = d.fid || null;
        S.sub = d.sub || "";
        if (S.cur) {
          if (!S.cur.sid) S.cur.sid = S.cur.a;
          S.sid = S.cur.sid;
          S.fid = S.cur.fid || null;
          if (S.cur.t === "w") S.sub = S.cur.sub || "";
        } else S.fid = null;
      }
    } catch (e) {}
    migrate();
  }
  // ریختن وضعیتِ رسیده از سرور توی S
  function loadState(d) {
    S.segs = d.segs || [];
    S.cur = d.cur || null;
    S.sid = d.sid || null;
    S.sessions = d.sessions || [];
    S.pending = d.pending || null;
    S.tasks = d.tasks || [];
    S.groups = d.groups || [];
    S.g = d.g || null;
    S.rules = d.rules || [];
    S.bars = d.bars || [];
    S.goals = d.goals || [];
    S.ui = d.ui || {};
    S.flex = d.flex || [];
    S.flexDone = d.flexDone || {};
    S.flexVals = d.flexVals || {};
    S.counters = d.counters || [];
    S.counts = d.counts || {};
    S.dayPlan = d.dayPlan || {};
    S.lock = d.lock || {};
    locked = !!S.lock.on;
    applyLock();
    S.fid = d.fid || null;
    S.sub = d.sub || "";
    if (S.cur) {
      if (!S.cur.sid) S.cur.sid = S.cur.a;
      S.sid = S.cur.sid;
      S.fid = S.cur.fid || null;
      if (S.cur.t === "w") S.sub = S.cur.sub || "";
    } else S.fid = null;
  }

  /* ---- live updates: the server pushes on every write, so changes made elsewhere
   (the zk CLI, Telegram, another tab) appear without a refresh. ZK.live never calls
   back for our own writes, so a re-render can't fight the click that caused it. */
  function live() {
    var es = ZK.live(function (state) {
      var hadPending = S.pending,
        curId = S.cur && S.cur.sid;
      loadState(state);
      migrate(); // remote state may predate the group/session migrations
      render();
      if (!hadPending && S.pending) openModal(S.pending);
      if (S.cur && S.cur.sid !== curId) sel = key(Date.now());
    }, { alarm: true });
    alarmInit(es); /* آلارم و اعلان‌ها روی همین اتصال می‌رسند (16-alarm-overlay.js) */
  }
  // ذخیره‌ی وضعیت تایمر (بازه‌ها، جلسه‌ها، گروه‌ها) روی سرور
  function save() {
    setTimeout(barsTick, 60);
    ZK.put("/api/state", S).catch(function () {
      alert("ذخیره‌سازی ناموفق بود؛ سرویس زمان خالص در حال اجراست؟");
    });
  }

