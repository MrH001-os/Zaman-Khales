  var BI = {
    cur: ["تسک در حال انجام", "#e8a33d"],
    day: ["تسک‌های امروز", "#57c2b6"],
    week: ["تسک‌های این هفته", "#8f7df0"],
  };
  ZK.BI = BI;
  /* every bar that should be visible: built-in, custom (kind 'bar') and goals */
  ZK.items = function (st, now) {
    var ui = st.ui || {},
      tasks = (st.tasks || []).filter(ZK.isTask),
      out = [],
      pc = function (f) {
        return ZK.fa(Math.round(f * 100)) + "٪";
      };
    function bi(k, f, text) {
      var u = ui[k] || {};
      if (u.show === false) return;
      out.push({
        kind: "builtin",
        id: k,
        label: u.label || BI[k][0],
        color: BI[k][1],
        frac: f,
        text: text,
      });
    }
    var ct = null;
    tasks.forEach(function (t) {
      if (t.start <= now && now < t.end && (!ct || t.start > ct.start)) ct = t;
    });
    var cf = ct ? ZK.frac(st, ct, now) : 0;
    bi("cur", cf, ct ? ct.label + " · " + pc(cf) : "الان تسکی نیست");
    var dl = tasks.filter(function (t) {
        return t.day === ZK.key(new Date(now));
      }),
      df = agg(st, dl, now);
    bi("day", df, dl.length ? pc(df) : "تسکی نیست");
    var wr = ZK.range("week", now),
      wl = tasks.filter(function (t) {
        return t.start >= wr[0] && t.start < wr[1];
      }),
      wf = agg(st, wl, now);
    bi("week", wf, wl.length ? pc(wf) : "تسکی نیست");
    (st.bars || []).forEach(function (b) {
      if (b.show === false) return;
      var r = ZK.range(b.range || "week", now),
        l = tasks.filter(function (t) {
          return (
            t.bars &&
            t.bars.indexOf(b.id) >= 0 &&
            t.start >= r[0] &&
            t.start < r[1]
          );
        }),
        f = agg(st, l, now);
      out.push({
        kind: "bar",
        id: "b" + b.id,
        label: b.name + " · " + ZK.RN[b.range || "week"],
        color: b.color,
        frac: f,
        text: l.length ? pc(f) : "تسکی وصل نیست",
      });
    });
    (st.goals || []).forEach(function (gl) {
      if (gl.show === false || !gl.deadline) return;
      if (Array.isArray(gl.metrics)) {
        var PM = ZK.goalPlan(st, gl, now),
          td = !PM.over && PM.todayFrac !== null && (!gl.start || ZK.key(new Date(now)) >= gl.start);
        /* یک ردیف برای هر هدف: نوارِ اصلی = پیشرفتِ کل، نوارِ باریکِ زیرش (frac2) = امروز نسبت به تعهد (وگرنه سهمیه) */
        var it = {
          kind: "goal",
          id: "g" + gl.id,
          label: gl.name + " · پیشرفت",
          color: gl.color,
          frac: PM.frac === null ? 0 : PM.frac,
          text: (PM.frac === null ? "فقط ثبت" : pc(PM.frac)) + (td ? " · امروز " + pc(PM.todayFrac) : ""),
        };
        if (td) it.frac2 = PM.todayFrac;
        out.push(it);
        return;
      }
      var P = ZK.goalPlan(st, gl, now);
      out.push({
        kind: "goal",
        id: "g" + gl.id,
        label: gl.name + " · سهمیه امروز",
        color: gl.color,
        frac: P.quota ? P.today / P.quota : 1,
        text: P.quota ? ZK.hm(P.today) + " از " + ZK.hm(P.quota) : "تموم شد ✓",
      });
    });
    ZK.counterFor(st, ZK.key(new Date(now))).forEach(function (c) {
      if (c.show === false) return;
      var I = ZK.counterInfo(st, c, ZK.key(new Date(now)));
      out.push({
        kind: "counter",
        id: "c" + c.id,
        label: c.label,
        color: c.color,
        frac: I.frac,
        text: I.done ? "تموم شد ✓" : ZK.num(I.total) + " از " + ZK.num(I.target) + " " + (c.unit || ""),
      });
    });
    return out;
  };
  var CSS =
    ".bars{display:grid;grid-template-columns:repeat(auto-fit,minmax(190px,1fr));gap:8px 16px;width:100%}.bar{min-width:0}.bl{display:flex;justify-content:space-between;gap:8px;font-size:12px;margin-bottom:4px;color:var(--muted,#888)}.bl span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.bl b{color:var(--ink,#222);font-weight:700;white-space:nowrap}.bt{height:9px;border-radius:99px;background:var(--track,rgba(128,128,128,.22));overflow:hidden}.bt2{height:3px;margin-top:3px;opacity:.85}.bf{height:100%;border-radius:99px;transition:width 1.1s cubic-bezier(.22,.8,.3,1)}";
  if (g.document && g.document.head) {
    var sty = g.document.createElement("style");
    sty.textContent = CSS;
    g.document.head.appendChild(sty);
  }
  /* draw bars into `el`; structure is rebuilt only when the set of bars changes, so widths animate smoothly */
  ZK.mount = function (el, st, now, kinds) {
    var it = ZK.items(st, now).filter(function (x) {
        return !kinds || kinds.indexOf(x.kind) >= 0;
      }),
      sig = it
        .map(function (x) {
          return x.id + "|" + x.label + "|" + x.color + "|" + (x.today == null ? 0 : 1);
        })
        .join(";");
    if (el._sig !== sig) {
      el._sig = sig;
      el.innerHTML = it
        .map(function (x) {
          return (
            '<div class="bar"><div class="bl"><span>' +
            ZK.esc(x.label) +
            '</span><b></b></div><div class="bt"><div class="bf" style="width:0;background:' +
            x.color +
            '"></div></div>' +
            (x.frac2 === undefined ? "" : '<div class="bt bt2"><div class="bf" style="width:0;background:' + x.color + '"></div></div>') +
            "</div>"
          );
        })
        .join("");
    }
    (
      g.requestAnimationFrame ||
      function (f) {
        setTimeout(f, 0);
      }
    )(function () {
      var ns = el.querySelectorAll(".bar");
      it.forEach(function (x, i) {
        var n = ns[i];
        if (!n) return;
        n.querySelector("b").textContent = x.text;
        n.querySelector(".bf").style.width = Math.round(x.frac * 100) + "%";
        if (x.frac2 !== undefined) n.querySelector(".bt2 .bf").style.width = Math.round(x.frac2 * 100) + "%";
      });
    });
    return it;
  };
