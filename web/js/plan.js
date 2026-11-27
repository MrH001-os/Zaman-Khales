(function () {
  // محور زمانی روز: تکه‌های هدف (تسک‌های دارای goalId) قابل‌کشیدن و تغییر مدت‌اند؛ بقیه‌ی آیتم‌ها قفل‌اند و تکه‌ها هرگز روی هیچ‌کدوم نمی‌افتن
  var M = 6e4, PX = 0.8, st = window.__ZK || {}, day = ZK.key(new Date()), drag = null, cdata = [], cdrag = false;
  function $(i) { return document.getElementById(i); }
  { var qd = new URLSearchParams(location.search).get("day"); if (/^\d{4}-\d\d-\d\d$/.test(qd || "")) day = qd; } /* پیوندِ مستقیم: /plan?day=YYYY-MM-DD (از برنامه‌ی روز و خلاصه‌ی روز) */
  function d0() { return new Date(day + "T00:00:00").getTime(); }
  function hm(ms) { var d = new Date(ms); return ("0" + d.getHours()).slice(-2) + ":" + ("0" + d.getMinutes()).slice(-2); }
  function items() { var a = d0(), b = a + 864e5; return (st.tasks || []).filter(function (t) { return t.start < b && t.end > a; }); }
  function toast(t) { $("msg").textContent = t; clearTimeout(toast.t); toast.t = setTimeout(function () { $("msg").textContent = ""; }, 5000); }
  // خواندنِ تازه‌ی تسک‌ها، تغییر، و نوشتن (تا تغییرِ هم‌زمانِ تقویم گم نشه)
  function commit(fn, msg) {
    return fetch("/api/state", { cache: "no-store" }).then(function (r) { return r.json(); }).then(function (s) {
      var ts = s.tasks || []; fn(ts); st = s; st.tasks = ts;
      return ZK.put("/api/tasks", { tasks: ts });
    }).then(function () { render(); if (msg) toast(msg); }).catch(function () { toast("ذخیره نشد؛ سرور در دسترس نیست."); render(); });
  }
  function render() {
    var a = d0(), b = a + 864e5, now = Date.now(), today = day === ZK.key(new Date(now)), g = "", ch = "", its = items();
    for (var h = 0; h < 24; h++) g += '<div class="hr" style="top:' + h * 60 * PX + 'px"><span>' + ZK.fa(("0" + h).slice(-2)) + ":۰۰</span></div>";
    its.forEach(function (t) {
      var pc = !!t.goalId, s = Math.max(t.start, a), e = Math.min(t.end, b);
      g += '<div class="b ' + (pc ? "pc" : "lk") + (drag && drag.id === t.id ? " dr" : "") + '" data-id="' + t.id + '" style="top:' + (s - a) / M * PX + "px;height:" +
        Math.max(16, (e - s) / M * PX) + "px;" + (pc ? "--c:" + ZK.esc(t.color || "#4287cd") : "") + '"><div class="bt"><b>' + ZK.esc(t.label) + "</b><small>" + hm(t.start) + "–" + hm(t.end) + "</small>" +
        (pc ? '<button class="x" data-x="' + t.id + '">✕</button>' : "") + "</div>" +
        (pc ? '<div class="pg" style="width:' + Math.round(ZK.frac(st, t, now) * 100) + '%"></div><i class="rz"></i>' : "") + "</div>";
    });
    if (today) g += '<div class="now" style="top:' + (now - a) / M * PX + 'px"></div>';
    $("grid").innerHTML = g;
    var p = ZK.jp(new Date(day + "T12:00"));
    $("ttl").textContent = ZK.fa(p.year + "/" + p.month + "/" + p.day) + (today ? " · امروز" : "");
    $("dpl").href = "/dayplan?day=" + day; /* ویرایشِ تعهدهای همین روز */
    $("dpl").hidden = day < ZK.key(new Date(now));
    cdata = [];
    (st.goals || []).filter(function (x) { return x.deadline && x.show !== false && day >= x.start && day <= x.deadline; }).forEach(function (x) {
      (day > ZK.key(new Date(now)) ? ZK.goalPlan(st, x, now, day) : ZK.goalPlan(st, x, today ? now : a + 12 * 36e5)).subjects.forEach(function (s) {
        var sc = 0, pl = s.plan == null ? s.quota : s.plan;
        its.forEach(function (t) { if (t.goalId === x.id && (t.subject || "") === (s.name || "")) sc += t.end - t.start; });
        if (!(pl > 0) && !sc) return;
        cdata.push({ g: x, name: s.name || "", plan: pl, slot: s.slot || "", sc: sc, worked: today ? s.worked || 0 : 0 });
        ch += '<span class="ch' + (sc + M < pl ? " lo" : "") + (pl > 0 ? " pk" : "") + '" draggable="' + (pl > 0) + '" data-i="' + (cdata.length - 1) + '" style="--c:' + ZK.esc(x.color) + '" title="بکش روی محور، یا کلیک کن تا خودش بچیند">' +
          ZK.esc(x.name + (s.name ? " · " + s.name : "")) + ": " + (s.pick != null ? "تعهد " : "سهمیه ") + ZK.hm(pl) + (s.slot ? " (" + ZK.slotName(s.slot) + ")" : "") + " · چیده‌شده " + ZK.hm(sc) + "</span>";
      });
    });
    $("chips").innerHTML = ch || '<span class="sub">هدف ددلاین‌داری برای این روز نیست.</span>';
  }
  function others(id) { return items().filter(function (z) { return z.id !== id; }); }
  var grid = $("grid");
  grid.addEventListener("pointerdown", function (e) {
    var x = e.target.closest("[data-x]");
    if (x) { var id = +x.getAttribute("data-x"); commit(function (ts) { for (var i = 0; i < ts.length; i++) if (ts[i].id === id) ts.splice(i, 1); }, "حذف شد"); return; }
    var el = e.target.closest(".pc"); if (!el) return;
    var t = (st.tasks || []).filter(function (z) { return z.id === +el.getAttribute("data-id"); })[0]; if (!t) return;
    drag = { id: t.id, mode: e.target.classList.contains("rz") ? "rz" : "mv", y: e.clientY, s: t.start, e: t.end, el: el, ds: 0 };
    el.classList.add("dr"); el.setPointerCapture(e.pointerId); e.preventDefault();
  });
  grid.addEventListener("pointermove", function (e) {
    if (!drag) return;
    var a = d0(), ds = Math.round((e.clientY - drag.y) / PX / 5) * 5 * M, s = drag.s, en = drag.e; drag.ds = ds;
    if (drag.mode === "mv") { s += ds; en += ds; } else en = Math.max(drag.s + 15 * M, en + ds);
    var ok = s >= a && en <= a + 864e5 && others(drag.id).every(function (x) { return en <= x.start || s >= x.end; });
    drag.el.style.top = (s - a) / M * PX + "px"; drag.el.style.height = (en - s) / M * PX + "px";
    drag.el.classList.toggle("bad", !ok); drag.el.querySelector("small").textContent = hm(s) + "–" + hm(en);
  });
  grid.addEventListener("pointerup", function () {
    if (!drag) return;
    var d = drag, a = d0(), b = a + 864e5, os = others(d.id), ns, ne; drag = null;
    if (!d.ds) return render();
    if (d.mode === "mv") {
      ns = ZK.nearestFree(os, d.e - d.s, d.s + d.ds, a, b);
      if (ns === null) { toast("جای خالی نیست."); return render(); }
      ne = ns + d.e - d.s;
    } else {
      ns = d.s; var lim = b;
      os.forEach(function (x) { if (x.start >= d.s) lim = Math.min(lim, x.start); });
      ne = Math.min(Math.max(d.s + 15 * M, d.e + d.ds), lim);
    }
    commit(function (ts) {
      var t = ts.filter(function (z) { return z.id === d.id; })[0]; if (!t) return;
      if (t.origStart == null) { t.origStart = t.start; t.origEnd = t.end; }
      t.moved = (t.moved || 0) + 1; t.start = ns; t.end = ne;
    }, "ذخیره شد");
  });
  /* چیدنِ دستیِ تعهد: کلیک روی چیپ (داخلِ بازه‌ی کلیِ تعهد) یا کشیدنش روی محور (want = شروعِ دلخواه) */
  function placeChip(i, want) {
    var c = cdata[i], F = 5 * M, a = d0(), b = a + 864e5, now = Date.now(), today = day === ZK.key(new Date(now));
    if (!c) return;
    var rem = c.plan - Math.max(c.worked, c.sc);
    if (rem < 5 * M) return toast("این تعهد کامل چیده شده.");
    var list = items().map(function (x) { return { start: x.start - F, end: x.end + F }; }),
      from = today ? Math.ceil((now + 5 * M) / F) * F : a + 8 * 36e5,
      len = Math.max(15 * M, Math.round(Math.min(rem, 90 * M) / F) * F), pos = null;
    function find() {
      if (want != null) return ZK.nearestFree(list, len, want, a, b);
      var w = ZK.slotRange(c.slot, day), r = null;
      if (w) { var lo = Math.max(from, w[0]), hi = Math.min(b, w[1]); if (hi - lo >= len) r = ZK.nearestFree(list, len, lo, lo, hi); }
      return r === null ? ZK.nearestFree(list, len, from, from, b) : r;
    }
    pos = find();
    while (pos === null && len > 15 * M) { len = Math.max(15 * M, Math.floor(len / 2 / F) * F); pos = find(); } /* جا نبود: نصفش کن تا کمینه‌ی ۱۵ دقیقه */
    if (pos === null) return toast("جای خالی نیست.");
    commit(function (ts) {
      ts.push({ id: Date.now(), kind: "task", label: c.name || c.g.name, note: c.g.name, group: c.g.group || "", anyGroup: !c.g.group,
        color: c.g.color, day: day, start: pos, end: pos + len, bn: 0, bl: 0, goalId: c.g.id, subject: c.name });
    }, "چیده شد؛ بکش و جابه‌جا کن.");
  }
  $("chips").addEventListener("click", function (e) { var el = e.target.closest(".ch.pk"); if (el) placeChip(+el.getAttribute("data-i")); });
  $("chips").addEventListener("dragstart", function (e) {
    var el = e.target.closest(".ch.pk"); if (!el) return;
    cdrag = true; e.dataTransfer.setData("text/plain", el.getAttribute("data-i")); e.dataTransfer.effectAllowed = "copy";
  });
  $("chips").addEventListener("dragend", function () { cdrag = false; });
  grid.addEventListener("dragover", function (e) { if (cdrag) { e.preventDefault(); e.dataTransfer.dropEffect = "copy"; } });
  grid.addEventListener("drop", function (e) {
    if (!cdrag) return;
    e.preventDefault(); cdrag = false;
    var y = e.clientY - grid.getBoundingClientRect().top;
    placeChip(+e.dataTransfer.getData("text/plain"), d0() + Math.max(0, Math.round(y / PX / 5)) * 5 * M);
  });
  $("auto").onclick = function () {
    var r = ZK.planDay(st, day, Date.now());
    if (!r.pieces.length) return toast(r.short ? "جای خالی کافی نیست؛ " + ZK.hm(r.short) + " چیده نشد." : "همه‌ی سهمیه‌ها چیده شده‌اند.");
    commit(function (ts) { r.pieces.forEach(function (p, i) { p.id = Date.now() + i; ts.push(p); }); },
      r.pieces.length + " تکه چیده شد" + (r.short ? " · " + ZK.hm(r.short) + " جای خالی کم بود" : "") + "؛ بکش و جابه‌جا کن.");
  };
  $("clr").onclick = function () {
    var now = Date.now(), n = 0;
    commit(function (ts) { for (var i = ts.length - 1; i >= 0; i--) if (ts[i].auto && ts[i].day === day && ts[i].start > now) { ts.splice(i, 1); n++; } }, "چیدمانِ باقی‌مانده پاک شد.");
  };
  function go(n) { day = ZK.key(ZK.add(new Date(day + "T12:00"), n)); render(); }
  $("prev").onclick = function () { go(-1); }; $("next").onclick = function () { go(1); };
  $("tod").onclick = function () { day = ZK.key(new Date()); render(); };
  function start(s) { st = s || {}; render(); $("tl").scrollTop = Math.max(0, (new Date().getHours() - 1) * 60 * PX); }
  if (window.__ZK) start(window.__ZK); else fetch("/api/state").then(function (r) { return r.json(); }).then(start).catch(function () { start({}); });
  if (ZK.live) ZK.live(function (s) { if (!drag && !cdrag) { st = s; render(); } });
  setInterval(function () { if (!drag && !cdrag) render(); }, 30000);
})();
