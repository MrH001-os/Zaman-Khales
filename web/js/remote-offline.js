/* حالت آفلاینِ گوشی: یک کپیِ کاملِ وضعیتِ برنامه (L) روی خودِ گوشی نگه داشته می‌شود و وقتی به کامپیوتر وصل نیستی، تایمر/گروه/جورنال/
   اکشن‌های «خلاصه‌ی امروز» روی همین کپی کار می‌کنند. چیزهایی که آفلاین ساخته شده جدا ثبت می‌شود (_new بازه‌ها، _ns جلسه‌ها، patch، جورنال)
   و موقعِ وصل‌شدن با POST /api/p/sync به کامپیوتر ادغام می‌شود (zk/phone.py: sync).
   منطقِ تایمر آینه‌ی zk/phone.py (_close_cur/_finish/_start/act/set_group/start_flex) و 10-timer.js/11-flex-counters.js است. */
(function () {
  var R = (window.ZKR = window.ZKR || {}), O = (R.off = { L: null, B: null, ver: 0 });
  var KL = "zk_phone_L", KB = "zk_phone_B", KJ = "zk_phone_jr", KC = "zk_phone_jc";
  function clone(x) { return JSON.parse(JSON.stringify(x)); }
  function ld(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }
  function sv(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function prep(L) {
    ["segs", "sessions", "groups", "tasks", "_new", "_ns"].forEach(function (k) { if (!Array.isArray(L[k])) L[k] = []; });
    if (!L.cur || typeof L.cur !== "object") L.cur = null;
    if (!L.groups.length) L.groups = [{ n: "درس", c: "#a8621f" }, { n: "پروژه", c: "#6a4fc9" }];
    if (!L.g || !L.groups.some(function (g) { return g.n === L.g; })) L.g = L.groups[0].n;
    ["flexDone", "flexVals", "counts"].forEach(function (k) { if (!L[k] || typeof L[k] !== "object") L[k] = {}; });
    return L;
  }
  // کپیِ کاملِ تازه از سرور (GET /api/p/full): مبنای تغییراتِ آفلاین
  O.take = function (full) {
    var L = prep(clone(full)); L._new = []; L._ns = [];
    O.L = L; O.B = { cur: L.cur ? clone(L.cur) : null, g: L.g, flexDone: clone(L.flexDone), flexVals: clone(L.flexVals), counts: clone(L.counts), theme_id: L.theme && L.theme.id };
    O.persist(); return L;
  };
  O.persist = function () {
    if (!O.L) return;
    var L = O.L, ok = sv(KL, L);
    if (!ok) {                                        // جا کم بود: بازه‌های قدیمی‌تر از ۴۵ روز را نگه نمی‌داریم (فقط در کپیِ ذخیره‌شده)
      var c = clone(L), lim = Date.now() - 45 * 864e5; c.segs = c.segs.filter(function (g) { return g.b > lim; });
      sv(KL, c);
    }
    sv(KB, O.B);
  };
  O.restore = function () {
    var L = ld(KL), B = ld(KB);
    if (!L || !B) return false;
    O.L = prep(L); O.B = B; return true;
  };

  /* ── موتورِ تایمر روی L (آینه‌ی phone.py) ── */
  function flexLatest(L, fid) {
    var best = null;
    (L.flex || []).forEach(function (f) { if (f && f.id === fid && (!best || (f.from || "") >= (best.from || ""))) best = f; });
    return best;
  }
  function closeCur(L, now) {
    var c = L.cur;
    if (c && now - c.a >= 1000) {
      var sg = { t: c.t, a: c.a, b: now, sid: c.sid };
      if (c.g) sg.g = c.g; if (c.fid != null) sg.fid = c.fid; if (c.sub) sg.sub = c.sub;
      L.segs.push(sg); L._new.push(clone(sg));
    }
    L.cur = null;
  }
  function domSub(L, sid) {
    var m = {}, best = "";
    L.segs.forEach(function (g) { if (g.sid === sid && g.t === "w" && g.sub) m[g.sub] = (m[g.sub] || 0) + g.b - g.a; });
    Object.keys(m).forEach(function (k) { if (!best || m[k] > m[best]) best = k; });
    return best;
  }
  function finish(L) {
    var sid = L.sid, a = null, b = null;
    if (sid != null) L.segs.forEach(function (g) { if (g.sid === sid) { a = a === null ? g.a : Math.min(a, g.a); b = b === null ? g.b : Math.max(b, g.b); } });
    var fx = L.fid ? flexLatest(L, L.fid) : null, dom = domSub(L, sid);
    L.sid = null; L.fid = null; L.sub = "";
    if (a === null) return;
    var s = { id: sid, a: a, b: b, sub: fx ? fx.label || "" : dom, note: "" };
    L.sessions.push(s); L._ns.push(clone(s));
    if (!fx) L.pending = sid;
  }
  function start(L, t, now) {
    if (!L.sid) L.sid = now;
    closeCur(L, now);
    var c = { t: t, a: now, sid: L.sid };
    if (t === "w") { c.g = L.g; if (L.sub) c.sub = L.sub; }
    if (L.fid) c.fid = L.fid;
    L.cur = c;
  }
  function res(L, err, code) { return err ? { code: code, j: { error: err } } : { code: 200, j: O.snap(L) }; }
  O.act = function (a, now) {
    var L = O.L, cur = L.cur;
    if (a === "x") {
      if (L.lock && L.lock.on) return res(L, "قفل روشن است؛ پایان فقط از کامپیوتر ممکن است", 423);
      if (!cur) return res(L);
      closeCur(L, now); finish(L);
    } else if (a === "b") {
      if (!cur) return res(L, "تایمر روشن نیست", 409);
      if (cur.t === "b") return res(L);
      start(L, "b", now);
    } else if (a === "w") {
      if (cur && cur.t === "w") return res(L);
      start(L, "w", now);
    } else return res(L, "دستور نامعتبر", 400);
    return res(L);
  };
  O.group = function (name, now) {
    var L = O.L, cur = L.cur;
    if (!L.groups.some(function (g) { return g.n === name; })) return res(L, "گروه پیدا نشد", 404);
    if (L.lock && L.lock.on && cur && cur.t === "w" && cur.g !== name) {
      closeCur(L, now); finish(L); L.g = name; L.sid = now; L.cur = { t: "w", a: now, sid: now, g: name }; return res(L);
    }
    if (L.g !== name) L.sub = "";
    L.g = name;
    if (L.fid) { var fl = flexLatest(L, L.fid); if (!fl || String(fl.group || fl.label || "").trim() !== name) L.fid = null; }
    if (cur && cur.t === "w" && cur.g !== name) start(L, "w", now);
    return res(L);
  };
  O.startFlex = function (id, now) {
    var L = O.L, f = flexLatest(L, id);
    if (!f || f.type === "habit") return res(L, "بلوک پیدا نشد", 404);
    if (L.cur && L.cur.fid === id) { if (L.cur.t === "b") start(L, "w", now); return res(L); }
    if (L.cur) { closeCur(L, now); finish(L); }
    var g = String(f.group || f.label || "").trim() || L.g;
    if (!L.groups.some(function (x) { return x.n === g; })) L.groups.push({ n: g, c: f.color || "#8da396" });
    L.g = g; L.sub = ""; L.fid = id;
    if (!L.sid) L.sid = now;
    L.cur = { t: "w", a: now, sid: L.sid, g: g, fid: id };
    return res(L);
  };
  O.name = function (d) {
    var L = O.L, pid = L.pending;
    if (!pid || (d.id != null && d.id !== pid)) return res(L);
    [L.sessions, L._ns].forEach(function (arr) { arr.forEach(function (x) { if (x.id === pid) { x.sub = String(d.sub || "").slice(0, 60); x.note = String(d.note || "").slice(0, 500); } }); });
    L.pending = null; return res(L);
  };

  /* ── نمای وضعیت (همان شکلِ GET /api/p/state) ── */
  function pendingObj(L) {
    var pid = L.pending; if (!pid) return null;
    var ss = L.sessions.filter(function (x) { return x.id === pid; })[0]; if (!ss) return null;
    var gm = {}, grp = "", subs = {};
    L.segs.forEach(function (g) { if (g.sid === pid && g.t === "w" && g.g) gm[g.g] = (gm[g.g] || 0) + g.b - g.a; });
    Object.keys(gm).forEach(function (k) { if (!grp || gm[k] > gm[grp]) grp = k; });
    L.segs.forEach(function (g) { if (g.g === grp && g.sub) subs[g.sub] = (subs[g.sub] || 0) + g.b - g.a; });
    return { id: pid, a: ss.a, b: ss.b, group: grp, sub: ss.sub || "", note: ss.note || "", tags: Object.keys(subs).sort(function (a, b) { return subs[b] - subs[a]; }).slice(0, 8) };
  }
  function freq(L, now) {
    var sc = {};
    L.segs.forEach(function (g) { if (g.t === "w" && g.g && now - g.b < 14 * 864e5) sc[g.g] = (sc[g.g] || 0) + (g.b - g.a) / 6e4 * Math.pow(0.5, (now - g.b) / (4 * 864e5)); });
    var names = L.groups.map(function (g) { return g.n; });
    return Object.keys(sc).filter(function (n) { return names.indexOf(n) >= 0; }).sort(function (a, b) { return sc[b] - sc[a]; }).slice(0, 5);
  }
  O.snap = function (L, now) {
    now = now || Date.now(); var c = L.cur;
    O.ver++;
    var th = L.theme && typeof L.theme === "object" ? L.theme : null, tid = (th && th.id) || "forest", tv = null;
    if (th) (th.custom || []).forEach(function (x) { if (x && x.id === tid && x.v) tv = x.v; });
    return {
      now: now, rev: "L" + O.ver, g: c && c.g ? c.g : L.g,
      cur: c ? { t: c.t, a: c.a, g: c.g || "", sub: c.sub || "" } : null,
      groups: L.groups.map(function (x) { return { n: x.n, c: x.c || "#888", dir: x.dir || "up", cap: x.cap || 0, p: x.p || "" }; }),
      theme: tv ? { id: tid, v: tv } : { id: tid }, theme_raw: th, locked: !!(L.lock && L.lock.on),
      pending: pendingObj(L), alarm: null, feed: [], fv: 0, cfg: { ring_sec: 45 }, freq: freq(L, now), offline: true,
    };
  };
  O.daySegs = function (L, a, b) {
    return L.segs.filter(function (g) { return g.b > a && g.a < b; }).map(function (g) { return { t: g.t, a: g.a, b: g.b, g: g.g || "", sid: g.sid }; });
  };

  /* ── تغییرات نسبت به آخرین سینک (وصله‌ی سطحِ کلید) ── */
  function keys(a, b) { var m = {}; Object.keys(a || {}).concat(Object.keys(b || {})).forEach(function (k) { m[k] = 1; }); return Object.keys(m); }
  O.patch = function (L, B) {
    var p = {}, n = 0, k;
    var fd = {}; keys(L.flexDone, B.flexDone).forEach(function (k) { var a = !!(L.flexDone || {})[k], b = !!(B.flexDone || {})[k]; if (a !== b) { fd[k] = a ? 1 : 0; n++; } });
    if (Object.keys(fd).length) p.flexDone = fd;
    var fv = {};
    keys(L.flexVals, B.flexVals).forEach(function (k) {
      var a = (L.flexVals || {})[k] || {}, b = (B.flexVals || {})[k] || {}, row = {};
      keys(a, b).forEach(function (s) { if (a[s] !== b[s]) row[s] = typeof a[s] === "number" ? a[s] : null; });
      if (Object.keys(row).length) { fv[k] = row; n++; }
    });
    if (Object.keys(fv).length) p.flexVals = fv;
    var ct = {};
    keys(L.counts, B.counts).forEach(function (k) { var a = +(L.counts || {})[k] || 0, b = +(B.counts || {})[k] || 0; if (a !== b) { ct[k] = [b, a]; n++; } });
    if (Object.keys(ct).length) p.counts = ct;
    var tid = L.theme && L.theme.id; if (tid && B.theme_id && tid !== B.theme_id) { p.theme_id = tid; n++; }
    return n ? p : null;
  };

  // بعد از اینکه وصله به سرور رفت، مبنا را جلو می‌بریم (وگرنه وصله‌ی بعدی دوباره حساب می‌شود)
  O.rebase = function (p) {
    var B = O.B; if (!B || !p) return;
    if (p.flexDone) Object.keys(p.flexDone).forEach(function (k) { B.flexDone = B.flexDone || {}; if (p.flexDone[k]) B.flexDone[k] = 1; else delete B.flexDone[k]; });
    if (p.flexVals) Object.keys(p.flexVals).forEach(function (k) { B.flexVals = B.flexVals || {}; var row = B.flexVals[k] = B.flexVals[k] || {}; Object.keys(p.flexVals[k]).forEach(function (s) { if (p.flexVals[k][s] === null) delete row[s]; else row[s] = p.flexVals[k][s]; }); });
    if (p.counts) Object.keys(p.counts).forEach(function (k) { B.counts = B.counts || {}; if (p.counts[k][1]) B.counts[k] = p.counts[k][1]; else delete B.counts[k]; });
    if (p.theme_id) B.theme_id = p.theme_id;
    O.persist();
  };

  /* ── جورنالِ آفلاین ── */
  var JR = ld(KJ) || {}, JC = ld(KC) || {};
  O.jrCache = function (day, text, mood) { JC[day] = { text: text, mood: mood }; var ks = Object.keys(JC).sort(); while (ks.length > 21) delete JC[ks.shift()]; sv(KC, JC); };
  O.jrGet = function (day) { return JR[day] ? { text: JR[day].text, mood: JR[day].mood, known: true } : JC[day] ? { text: JC[day].text, mood: JC[day].mood, known: true } : { text: "", mood: null, known: false }; };
  O.jrSet = function (day, text, mood) {
    var base = JR[day] ? { t: JR[day].bt, m: JR[day].bm } : JC[day] ? { t: JC[day].text, m: JC[day].mood } : { t: null, m: null };
    JR[day] = { text: text, mood: mood, bt: base.t, bm: base.m }; sv(KJ, JR);
    if (JC[day]) { JC[day] = { text: text, mood: mood }; sv(KC, JC); }
  };
  O.jrList = function () { return Object.keys(JR).map(function (d) { return { day: d, text: JR[d].text, mood: JR[d].mood, base_text: JR[d].bt, base_mood: JR[d].bm }; }); };
  O.jrClear = function () { JR = {}; sv(KJ, JR); };

  O.dirty = function () {
    var L = O.L, B = O.B; if (!L || !B) return false;
    return !!(L._new.length || L._ns.length || O.patch(L, B) || O.jrList().length || (L.cur && JSON.stringify(L.cur) !== JSON.stringify(B.cur)) || (!L.cur && B.cur) || L.g !== B.g);
  };
  O.payload = function () {
    var L = O.L, B = O.B;
    return { sync_id: "s" + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36), base: { cur: B.cur, g: B.g }, segs: L._new, sessions: L._ns,
      pending: L.pending || null, cur: L.cur, g: L.g, patch: O.patch(L, B), journal: O.jrList() };
  };
})();
