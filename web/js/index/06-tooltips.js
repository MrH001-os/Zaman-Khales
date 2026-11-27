  /* ───── tooltipِ نوارها و کمان‌ها ─────
     renderDay هر ثانیه #dials را از نو می‌سازد (برای عقربه)، پس گوش‌دهنده را روی
     #dials (delegation) می‌گذاریم و خودِ tooltip را روی body — نه داخل #dials —
     تا با هر رندر نابود نشود. محتوا از data-tip خوانده می‌شود تا ساختنِ DOM ارزان
     بماند و موس بتواند روی نوارهای نازک هم برود. */
  var TIP = null;
  function tipEl() {
    if (!TIP) {
      TIP = document.createElement("div");
      TIP.id = "tip";
      TIP.hidden = true;
      document.body.appendChild(TIP);
    }
    return TIP;
  }
  /* داده‌ی خام هر نوار/کمان → HTMLِ کوتاه. key = شناسه‌ی یکتا برای هم‌روشناسی. */
  function tipBody(d) {
    var h = '<div class="tt-h">';
    if (d.glyph) h += '<b style="color:' + esc(d.color || "var(--study)") + '">' + d.glyph + "</b>";
    h += esc(d.title || "—") + "</div>";
    h += '<div class="tt-m"><bdi>' + esc(d.when || "") + "</bdi>";
    if (d.meta) h += " · " + esc(d.meta);
    h += "</div>";
    if (d.pct != null) {
      var pc = Math.round(Math.min(1, Math.max(0, d.pct)) * 100);
      h +=
        '<div class="tt-p"><i style="width:' + pc + "%;background:" + esc(d.color || "var(--study)") + '"></i></div>' +
        '<div class="tt-pt"><b>' + esc(ZK.fa(pc)) + "٪</b> " + esc(d.pctNote || "") + "</div>";
    }
    if (d.note) h += '<div class="tt-n">' + esc(d.note) + "</div>";
    return h;
  }
  function tipShow(d, ev) {
    var t = tipEl();
    t.innerHTML = tipBody(d);
    t.hidden = false;
    tipMove(ev);
  }
  function tipMove(ev) {
    var t = tipEl();
    if (t.hidden || !ev) return;
    var r = t.getBoundingClientRect(),
      x = ev.clientX + 14,
      y = ev.clientY + 16;
    if (x + r.width > innerWidth - 8) x = ev.clientX - r.width - 14;
    if (y + r.height > innerHeight - 8) y = ev.clientY - r.height - 16;
    t.style.left = Math.max(8, x) + "px";
    t.style.top = Math.max(8, y) + "px";
  }
  function tipHide() {
    if (TIP) TIP.hidden = true;
  }
  function tipData(el) {
    try {
      return JSON.parse(el.getAttribute("data-tip"));
    } catch (e) {
      return null;
    }
  }
  function bindTips(root) {
    root.addEventListener("mouseover", function (e) {
      var el = e.target.closest("[data-tip]");
      if (!el) return;
      var d = tipData(el);
      if (d) tipShow(d, e);
    });
    root.addEventListener("mousemove", function (e) {
      if (TIP && !TIP.hidden) tipMove(e);
    });
    root.addEventListener("mouseout", function (e) {
      var el = e.target.closest("[data-tip]");
      if (!el) return;
      if (e.relatedTarget && e.relatedTarget.closest && e.relatedTarget.closest("[data-tip]")) return;
      tipHide();
    });
  }
  /* ───── داده‌ی tooltip برای هر چیزی که دور ساعت کشیده می‌شود ───── */
  function segTip(x) {
    /* کمانِ کار/استراحتِ ثبت‌شده: از segs می‌آید، پس موضوع همان گروه است */
    var ses = x.sid != null ? sesById(x.sid) : null;
    return {
      title: x.t === "b" ? "استراحت" : x.g || "کار",
      glyph: x.t === "b" ? "○" : "●",
      color: x.t === "b" ? "var(--brk)" : gc(x.g),
      when: hm(x.a) + " – " + hm(x.b),
      meta: durTxt(x.b - x.a) + (x.t === "b" ? " استراحت" : " کار"),
      note: [x.sub || (ses && ses.sub) || "", ses ? ses.note || "" : ""].filter(Boolean).join(" · "),
    };
  }
  /* پیشرفتِ یک تسک/عادت برای tooltip: درصد، کارِ انجام‌شده، هدفِ خالص و استراحت‌ها.
     درصد همان ZK.frac است: کارِ هم‌گروه ÷ (طولِ تسک − استراحت‌های مجاز)، یعنی استراحتِ مجاز از هدف کم می‌شود. */
  function taskProg(x) {
    var now = Date.now(),
      MIN = 6e4;
    if (x.kind === "habit") {
      var h = ZK.habit(S, x, now);
      return { pct: h.plan ? h.got / h.plan : 0, note: durTxt(h.got) + " از " + durTxt(h.plan) + " برنامه" };
    }
    if (!ZK.isTask(x)) return null;
    var work = Math.min(ZK.taskWork(S, x, now), x.end - x.start),
      net = ZK.tNet(x),
      rest = 0,
      all = (S.segs || []).slice(),
      allowed = (x.bn || 0) * (x.bl || 0) * MIN;
    if (S.cur && S.cur.t === "b") all.push({ t: "b", a: S.cur.a, b: now });
    all.forEach(function (g) {
      if (g.t === "b") rest += Math.max(0, Math.min(g.b, x.end) - Math.max(g.a, x.start));
    });
    var n = durTxt(work) + " از " + durTxt(net) + " هدف خالص";
    if (rest || allowed) n += " · استراحت " + durTxt(rest) + (allowed ? " (مجاز " + durTxt(allowed) + ")" : "");
    return { pct: ZK.frac(S, x, now), note: n };
  }
  function taskTip(x, a, b) {
    /* نوارِ تسک/رویداد/عادت: از tasks می‌آید و برنامه است؛ درصدِ انجام‌شده هم کنارش می‌آید */
    var K = barKind(x),
      dur = b - a,
      parts = [K.name],
      pr = taskProg(x);
    if (x.group) parts.push(x.group);
    if (x.kind === "habit") {
      var h = ZK.habit(S, x, Date.now());
      if (h.state === "ok") parts.push("موفق");
      else if (h.state === "fail") parts.push("ناموفق");
    }
    return {
      title: x.label || K.name,
      glyph: kindGlyph(x),
      color: vivid(x.color),
      when: hm(a) + " – " + hm(b),
      meta: durTxt(dur) + (parts.length ? " · " + parts.join(" · ") : ""),
      pct: pr ? pr.pct : null,
      pctNote: pr ? pr.note : "",
      note: x.note || "",
    };
  }
  function taskBars(info, s, e) {
    var out = "",
      D = 360 / (12 * H),
      ARC = function (r, a, b, mn) {
        return arc(r, (a - s) * D, (b - s) * D, mn);
      };
    info.items.forEach(function (o) {
      var x = o.t,
        K = barKind(x),
        c = vivid(x.color),
        r = BASE_R + o.lane * LANE_GAP,
        a = Math.max(x.start, s),
        b = Math.min(x.end, e);
      if (b <= a) return;
      var d0 = (a - s) * D,
        d1 = (b - s) * D,
        /* بدونِ حداقلِ زاویه و با سرِ صاف: طولِ نوار دقیقاً برابر با طولِ زمانیِ تسک */
        d = arc(r, d0, d1, 0.05),
        st = "stroke:" + c + ";stroke-width:" + K.w;
      out += '<g class="tg" style="color:' + c + '">';
      /* بخشِ برنامه: کم‌رنگ */
      out +=
        '<path class="tb" style="' + st + ";opacity:" + BAR_DIM +
        (K.dash ? ";stroke-dasharray:" + K.dash : "") + '" d="' + d + '"/>';
      /* بخشی که واقعاً با کارِ هم‌گروه پر شده: روشن (و با درخشش) */
      taskWorkSegs(x, a, b).forEach(function (w) {
        out +=
          '<path class="tbw" style="stroke:' + c + ";stroke-width:" + (K.w + 0.7) + '" d="' +
          ARC(r, w[0], w[1], 0.05) + '"/>';
      });
      /* مسیرِ نامرئیِ پهن‌تر برای hover (برای تسکِ ۱ دقیقه‌ای حداقل ۲٫۵ درجه) */
      out +=
        '<path class="tbhit" style="stroke-width:8" d="' + arc(r, d0, Math.max(d1, d0 + 2.5), 0.05) +
        "\" data-tip='" + esc(JSON.stringify(taskTip(x, a, b))) + "'/>";
      out += "</g>";
    });
    return out;
  }
  // راهنمای سبکِ نوارهایی که در این روز هست (نمونه‌ی خط با همان ضخامت و خط‌چین)
  function kindLegend(k) {
    var seen = {},
      h = "";
    dayTasks(k).forEach(function (t) {
      var kd = kindOf(t);
      if (seen[kd]) return;
      seen[kd] = 1;
      var K = BAR_KINDS[kd] || BAR_FALLBACK;
      h +=
        '<span><svg class="lgl" width="22" height="8" viewBox="0 0 22 8"><line x1="1" y1="4" x2="21" y2="4" style="stroke:currentColor;stroke-width:' +
        K.w + (K.dash ? ";stroke-dasharray:" + K.dash : "") + '"/></svg>' + esc(K.name || kd) + "</span>";
    });
    return h;
  }
