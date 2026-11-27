/* ───── زیرمتریکِ عادت‌های منعطف (مثلاً «ورزش» ← «دقیقه‌ی پلانک») ─────
     f.subs = [{id, name, unit}] روی قاعده‌ی عادت؛ id بین نسخه‌های قاعده ثابته.
     st.flexVals = {"<id قاعده>|<روز>": {"<id زیرمتریک>": عدد}}؛ کلیدش همان کلیدِ ✓ در flexDone است.
     مقدارها با برداشتنِ ✓ پاک نمی‌شن (با ✓ دوباره برمی‌گردن) تا چیزی از دست نره. */
  ZK.habitSubs = function (f) {
    if (!f || f.type !== "habit" || !Array.isArray(f.subs)) return [];
    return f.subs.filter(function (s) { return s && s.id && String(s.name || "").trim(); });
  };
  ZK.habitVals = function (st, f, dayKey) {
    return (st.flexVals || {})[ZK.flexDoneKey(f, dayKey)] || {};
  };
  /* ثبتِ مقدارِ یک زیرمتریک در یک روز؛ v خالی/نامعتبر = پاک‌کردن. st.flexVals را درجا عوض می‌کند و عددِ ثبت‌شده (یا null) را برمی‌گرداند */
  ZK.habitValSet = function (st, f, dayKey, subId, v) {
    var k = ZK.flexDoneKey(f, dayKey), n = v === "" || v === null || v === undefined ? NaN : +v;
    st.flexVals = st.flexVals || {};
    if (isFinite(n)) {
      st.flexVals[k] = st.flexVals[k] || {};
      st.flexVals[k][subId] = n;
      return n;
    }
    if (st.flexVals[k]) {
      delete st.flexVals[k][subId];
      if (!Object.keys(st.flexVals[k]).length) delete st.flexVals[k];
    }
    return null;
  };
  /* همه‌ی زیرمتریک‌های یک عادت در همه‌ی نسخه‌هایش (جدیدترین نسخه اسم و واحد را تعیین می‌کند)؛ برای تحلیل، حتی اگر بعداً از قاعده برداشته شده باشند */
  ZK.habitSubAll = function (st, id) {
    var vers = (st.flex || []).filter(function (x) { return x.id === id && x.type === "habit"; })
        .sort(function (a, b) { return (a.from || "") < (b.from || "") ? -1 : (a.from || "") > (b.from || "") ? 1 : 0; }),
      by = {}, out = [];
    vers.forEach(function (f) {
      ZK.habitSubs(f).forEach(function (s) {
        if (!by[s.id]) { by[s.id] = { id: s.id, name: s.name, unit: s.unit || "" }; out.push(by[s.id]); }
        else { by[s.id].name = s.name; by[s.id].unit = s.unit || ""; }
      });
    });
    return out;
  };
  /* سری زمانیِ یک زیرمتریک: [{day, v}] به ترتیبِ روز، فقط روزهایی که مقدار دارند (a و b کلیدِ روز، اختیاری) */
  ZK.habitSeries = function (st, id, subId, a, b) {
    var out = [], pre = id + "|", vals = st.flexVals || {};
    Object.keys(vals).forEach(function (k) {
      if (k.indexOf(pre) !== 0) return;
      var day = k.slice(pre.length), v = vals[k] && vals[k][subId];
      if ((a && day < a) || (b && day > b) || typeof v !== "number" || !isFinite(v)) return;
      out.push({ day: day, v: v });
    });
    return out.sort(function (x, y) { return x.day < y.day ? -1 : x.day > y.day ? 1 : 0; });
  };
