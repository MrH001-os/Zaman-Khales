  // ── گروه‌ها: ساخت، رنگ، تغییر نام و ادغام ──
  function ensureG(n, c) {
    if (!n) return;
    for (var i = 0; i < S.groups.length; i++)
      if (S.groups[i].n === n) return;
    S.groups.push({
      n: n,
      c:
        c ||
        ZK.nextColor(
          S.groups.map(function (z) {
            return z.c;
          }),
        ),
    });
  }
  // رنگ یک گروه
  function gc(n) {
    for (var i = 0; i < S.groups.length; i++)
      if (S.groups[i].n === n) return S.groups[i].c;
    return PAL[0];
  }
  // ── مهاجرت: تبدیل فرمت‌های قدیمی (فقط برای داده‌ی قدیمی) ──
  function ms(g) {
    if (g.t === "s" || g.t === "p") {
      g.g = LEG[g.t];
      g.t = "w";
    }
    if (g.t === "w" && !g.g) g.g = S.groups[0].n;
    if (g.t === "w") ensureG(g.g);
    return g;
  }
  function mses(x) {
    if (x.tag !== undefined) {
      var p = String(x.tag).split(/\s*[–—]\s*|\s+-\s+/),
        s = (p.shift() || "").trim(),
        r = p.join(" – ").trim();
      if (!x.sub) x.sub = s;
      if (r) x.note = r + (x.note ? " · " + x.note : "");
      delete x.tag;
    }
    if (x.sub === undefined) x.sub = "";
    x.note = x.note || "";
    return x;
  }
  function migrate() {
    if (!S.groups.length)
      S.groups = [
        { n: LEG.s, c: PAL[0] },
        { n: LEG.p, c: PAL[1] },
      ];
    S.segs.forEach(ms);
    if (S.cur) ms(S.cur);
    S.sessions.forEach(mses);
    var ok = false;
    S.groups.forEach(function (x) {
      if (x.n === S.g) ok = true;
    });
    if (!ok) S.g = S.groups[0].n;
  }
  // گروهِ غالبِ یک جلسه
  function sesGroup(id) {
    var m = {},
      best = "",
      bv = 0;
    S.segs.forEach(function (g) {
      if (g.sid === id && g.t === "w") {
        m[g.g] = (m[g.g] || 0) + g.b - g.a;
        if (m[g.g] > bv) {
          bv = m[g.g];
          best = g.g;
        }
      }
    });
    return best;
  }
  // زمان کار به تفکیک گروه، برای نمایش
  function gbreak(st) {
    var k = Object.keys(st.gs).sort(function (a, b) {
      return st.gs[b] - st.gs[a];
    });
    if (!k.length) return "";
    return (
      '<div class="stat wide2" style="text-align:right">' +
      k
        .map(function (n) {
          return (
            '<div class="dd" style="margin:3px 8px 3px 0"><i style="background:' +
            gc(n) +
            '"></i>' +
            esc(n) +
            " <b>" +
            fmt(st.gs[n] / 1000) +
            "</b></div>"
          );
        })
        .join("") +
      "</div>"
    );
  }
