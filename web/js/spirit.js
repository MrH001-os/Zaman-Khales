/* دفتر معنویت — صفحه‌ی /spirit (و داخل پنجره‌ی صفحه‌ی اصلی با ?embed=1) */
(function () {
  "use strict";
  var $ = function (s) { return document.querySelector(s); };
  var fa = function (n) { return Number(n).toLocaleString("fa-IR"); };
  var EMBED = new URLSearchParams(location.search).get("embed") === "1";
  function fmtDay(iso, long) {
    return new Date(iso + "T00:00:00").toLocaleDateString("fa-IR",
      long === false ? { month: "long", day: "numeric" } : { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  }
  // ساخت المنت؛ list فقط‌خواندنی است و باید با setAttribute ست شود
  function el(tag, props) {
    var e = document.createElement(tag);
    props = props || {};
    for (var k in props) {
      if (k === "list") e.setAttribute("list", props[k]);
      else e[k] = props[k];
    }
    for (var i = 2; i < arguments.length; i++) e.append(arguments[i]);
    return e;
  }
  var onPaste = null;                                // کنترل‌کننده‌ی چسباندن؛ فقط وقتی ویرایشگر بازه مقدار دارد
  document.addEventListener("paste", function (ev) { if (onPaste && $("#f-text")) onPaste(ev); });
  var state = { entries: [], stats: null, currentId: null, query: "" };

  function api(path, opts) {
    opts = opts || {};
    var headers = { "Content-Type": "application/json" };
    if (opts.method && opts.method !== "GET") headers["X-ZK"] = "1";
    return fetch(path, { method: opts.method || "GET", headers: headers, body: opts.body, cache: "no-store" })
      .then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) {
          if (!r.ok) throw new Error(j.error || (r.status === 403 ? "از این آدرس فقط می‌تونی بخونی، نه بنویسی" : "خطا"));
          return j;
        });
      });
  }
  var tt;
  function toast(msg) { var t = $("#toast"); t.textContent = msg; t.classList.add("on"); clearTimeout(tt); tt = setTimeout(function () { t.classList.remove("on"); }, 2400); }

  /* ---------- سایدبار ---------- */
  function refresh() {
    var qs = state.query ? "?q=" + encodeURIComponent(state.query) : "";
    return Promise.all([api("/api/spirit/entries" + qs), api("/api/spirit/stats")]).then(function (r) {
      state.entries = r[0]; state.stats = r[1];
      renderStreak(); renderHeat(); renderList();
    });
  }
  function renderStreak() {
    var s = state.stats;
    $("#streak").replaceChildren(
      el("span", {}, "پیاپی ", el("b", { textContent: fa(s.streak) }), " روز"),
      el("span", {}, "بهترین ", el("b", { textContent: fa(s.best_streak) })),
      el("span", {}, "مجموع ", el("b", { textContent: fa(s.total_days) }), " روز"));
  }
  function renderHeat() {
    var s = state.stats, box = $("#heat"); box.replaceChildren();
    var today = new Date(s.today + "T00:00:00");
    var dow = (today.getDay() + 1) % 7;               // ستون اول = شنبه
    var start = new Date(today); start.setDate(start.getDate() - dow - 28);
    for (var i = 0; i < 35; i++) {
      var d = new Date(start); d.setDate(start.getDate() + i);
      var iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
      var c = s.days[iso] || 0, cell = el("i");
      if (c) cell.className = "l" + Math.min(c, 3);
      if (iso === s.today) cell.classList.add("today");
      if (d > today) cell.style.visibility = "hidden";
      cell.title = fmtDay(iso, false) + (c ? " — " + fa(c) + " یادداشت" : "");
      if (c) { cell.classList.add("has"); cell.onclick = (function (day) { return function () { var f = state.entries.find(function (x) { return x.day === day; }); if (f) showEntry(f.id); }; })(iso); }
      box.append(cell);
    }
  }
  function renderList() {
    var box = $("#list"); box.replaceChildren();
    if (!state.entries.length) {
      box.append(el("p", { className: "empty-note", textContent: state.query ? "نتیجه‌ای پیدا نشد." : "هنوز چیزی ننوشته‌ای. با «یادداشت تازه» شروع کن." }));
      return;
    }
    var last = null, group = null;
    state.entries.forEach(function (e) {
      if (e.day !== last) { last = e.day; group = el("div", { className: "day-group" }, el("h3", { textContent: fmtDay(e.day) })); box.append(group); }
      var first = (e.text || e.reflection || "(عکس)").split("\n")[0];
      var meta = [e.author, e.source].filter(Boolean).join(" – ");
      group.append(el("button", { type: "button", className: "item" + (e.id === state.currentId ? " active" : ""), onclick: function () { showEntry(e.id); } },
        el("span", { className: "t", textContent: first }), meta ? el("span", { className: "m", textContent: meta }) : ""));
    });
  }

  /* ---------- نمایش ---------- */
  function showEntry(id) {
    var e = state.entries.find(function (x) { return x.id === id; });
    if (!e) return;
    state.currentId = id; renderList(); onPaste = null;
    var tools = el("div", { className: "tools" },
      el("button", { type: "button", className: "btn primary", textContent: "ویرایش", onclick: function () { showEditor(e); } }),
      el("button", { type: "button", className: "btn danger", textContent: "حذف", onclick: function () { removeEntry(e); } }));
    var card = el("div", { className: "verse-card" }, el("div", { className: "card-top" }, el("div", { className: "when", textContent: fmtDay(e.day) }), tools));
    var urls = e.images && e.images.length ? e.images : (e.image_url ? [e.image_url] : []);
    if (urls.length) {
      var gal = el("div", { className: "gallery n" + Math.min(urls.length, 3) });
      urls.forEach(function (u, i) {
        var im = el("img", { className: "verse-img", src: u, alt: "عکس " + fa(i + 1) + " از " + fa(urls.length), title: "برای بزرگ‌کردن و خواندن کلیک کن" });
        im.onclick = function () { openBox(urls, i); };
        gal.append(im);
      });
      card.append(gal);
    }
    if (e.text) { /* متنِ بلند (نثر یا چند بند) راست‌چین و کوچک‌تر؛ شعرِ کوتاه وسط‌چین */
      var long = e.text.length > 240 || e.text.split("\n").length > 8;
      card.append(el("p", { className: "verse" + (long ? " long" : ""), textContent: e.text, dir: "auto" }));
    }
    var attr = [e.author, e.source].filter(Boolean);
    if (attr.length) {
      var a = el("div", { className: "attrib" });
      attr.forEach(function (t, i) { if (i) a.append(" · "); a.append(el("strong", { textContent: t })); });
      card.append(a);
    }
    var refl = el("section", { className: "reflection" }, el("h2", { textContent: "تفسیر و یادداشت من" }),
      e.reflection ? el("p", { textContent: e.reflection }) : el("p", { className: "empty-note", textContent: "هنوز برداشتی ننوشته‌ای." }));
    $("#main").replaceChildren(card, refl);
    $("#main").scrollTop = 0;
  }
  function removeEntry(e) {
    if (!confirm("این یادداشت برای همیشه حذف شود؟")) return;
    api("/api/spirit/entries/" + e.id, { method: "DELETE" }).then(function () {
      state.currentId = null; return refresh();
    }).then(function () { toast("حذف شد"); showHome(); }).catch(function (err) { toast(err.message); });
  }

  /* ---------- ویرایشگر ---------- */
  function showEditor(e) {
    e = e || null;
    state.currentId = e ? e.id : null; renderList();
    var imgs = e ? (e.images && e.images.length ? e.images.slice() : (e.image_url ? [e.image_url] : [])) : [];   // نشانیِ عکس‌های فعلی یا dataURLِ عکس‌های تازه
    var today = state.stats ? state.stats.today : new Date().toISOString().slice(0, 10);
    var f = {
      day: el("input", { type: "date", value: e ? e.day : today, id: "f-day" }),
      author: el("input", { value: e ? e.author : "", placeholder: "مولانا، حافظ، ...", id: "f-author", list: "authors" }),
      source: el("input", { value: e ? e.source : "", placeholder: "مثلاً غزل ۱۲ / دفتر اول", id: "f-source" }),
      text: el("textarea", { value: e ? e.text : "", placeholder: "شعر یا متن را اینجا بنویس یا از عکس کتاب استفاده کن…", id: "f-text" }),
      refl: el("textarea", { value: e ? e.reflection : "", placeholder: "این متن امروز به من چه گفت؟", id: "f-refl" })
    };
    var dl = el("datalist", { id: "authors" });
    ["مولانا", "حافظ", "سعدی", "عطار", "خیام", "سهراب سپهری", "فروغ فرخزاد", "شاملو"].forEach(function (a) { dl.append(el("option", { value: a })); });
    var preview = el("div", { className: "imgbar thumbs" });
    function drawPreview() {
      preview.replaceChildren();
      imgs.forEach(function (src, i) {
        var t = el("img", { className: "thumb", src: src, alt: "پیش‌نمایش " + fa(i + 1), title: "بزرگ‌کردن" });
        t.onclick = function () { openBox(imgs, i); };
        preview.append(el("div", { className: "thumb-box" }, t,
          el("button", { className: "thumb-x", type: "button", textContent: "✕", title: "برداشتن این عکس", onclick: function () { imgs.splice(i, 1); drawPreview(); } })));
      });
    }
    function addFiles(files) {
      var list = Array.prototype.filter.call(files || [], function (f) { return /^image\//.test(f.type); });
      if (!list.length) return;
      if (imgs.length + list.length > 12) { toast("حداکثر ۱۲ عکس برای هر یادداشت"); list = list.slice(0, Math.max(0, 12 - imgs.length)); }
      list.reduce(function (p, f) { return p.then(function () { return shrink(f).then(function (d) { imgs.push(d); drawPreview(); }); }); }, Promise.resolve())
        .catch(function (err) { toast(err.message); });
    }
    onPaste = function (ev) {                          // چسباندنِ عکس از کلیپ‌بورد (Ctrl+V)؛ متنِ معمولی دست‌نخورده می‌ماند
      var items = (ev.clipboardData && ev.clipboardData.items) || [], fs = [];
      for (var i = 0; i < items.length; i++) if (items[i].kind === "file" && /^image\//.test(items[i].type)) { var f = items[i].getAsFile(); if (f) fs.push(f); }
      if (!fs.length) return;
      ev.preventDefault(); addFiles(fs); toast(fs.length > 1 ? "عکس‌ها چسبانده شد" : "عکس چسبانده شد");
    };
    var fileIn = el("input", { type: "file", accept: "image/*", multiple: true, onchange: function (ev) { addFiles(ev.target.files); ev.target.value = ""; } });
    var bar = el("div", { className: "imgbar" }, el("label", { className: "btn file-btn" }, "عکس از کتاب (گرفتن یا انتخاب چند عکس)", fileIn),
      el("span", { className: "paste-hint", textContent: "یا عکس رو کپی کن و Ctrl+V بزن" }));
    drawPreview();

    var saving = false;
    var save = el("button", { type: "button", className: "btn primary", textContent: e ? "ذخیره‌ی تغییرات" : "ذخیره", onclick: function () {
      if (saving) return; saving = true;
      var body = { day: f.day.value, author: f.author.value, source: f.source.value, text: f.text.value, reflection: f.refl.value };
      body.images = imgs;
      var p = e ? api("/api/spirit/entries/" + e.id, { method: "PUT", body: JSON.stringify(body) })
                : api("/api/spirit/entries", { method: "POST", body: JSON.stringify(body) });
      p.then(function (saved) { return refresh().then(function () { toast("ذخیره شد"); showEntry(saved.id); }); })
        .catch(function (err) { toast(err.message); }).then(function () { saving = false; });
    } });
    var cancel = el("button", { type: "button", className: "btn", textContent: "انصراف", onclick: function () { e ? showEntry(e.id) : showHome(); } });
    function field(t, c) { return el("label", {}, t, c); }
    $("#main").replaceChildren(el("div", { className: "form" },
      el("div", { className: "row" }, field("شاعر / نویسنده", f.author), field("کتاب یا عنوان", f.source), field("تاریخ", f.day)),
      bar, preview, field("شعر یا متن", f.text), field("تفسیر و یادداشت من", f.refl),
      el("div", { className: "actions" }, save, cancel), dl));
    f.text.focus();
  }
  // کوچک‌کردن عکس قبل از ارسال
  function shrink(file, max) {
    max = max || 1800;
    return new Promise(function (res, rej) {
      var img = new Image(), url = URL.createObjectURL(file);
      img.onload = function () {
        var k = Math.min(1, max / Math.max(img.width, img.height));
        var c = el("canvas", { width: Math.round(img.width * k), height: Math.round(img.height * k) });
        c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
        URL.revokeObjectURL(url); res(c.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = function () { rej(new Error("عکس خوانده نشد")); };
      img.src = url;
    });
  }

  /* ---------- صفحه‌ی اول ---------- */
  function showHome() {
    if (state.entries.length && !state.query) { showEntry(state.entries[0].id); return; }
    state.currentId = null; renderList(); onPaste = null;
    $("#main").replaceChildren(el("div", { className: "verse-card" },
      el("p", { className: "verse", textContent: "امروز چه خواندی؟" }),
      el("div", { className: "actions", style: "justify-content:center" },
        el("button", { type: "button", className: "btn primary", textContent: "نوشتن اولین یادداشت", onclick: function () { showEditor(); } }))));
  }

  /* ---------- نمایشگر عکس: بزرگ‌نمایی و جابه‌جایی برای خواندنِ متنِ داخل عکس ---------- */
  var LB = { list: [], i: 0, s: 1, x: 0, y: 0, ptr: {}, moved: false }, lbEl = $("#lightbox"), lbImg = lbEl.querySelector("img");
  function lbApply() {
    lbImg.style.transform = "translate(" + LB.x + "px," + LB.y + "px) scale(" + LB.s + ")";
    lbEl.classList.toggle("zoomed", LB.s > 1.01);
    $("#lb-z").textContent = fa(Math.round(LB.s * 100)) + "٪";
  }
  function lbZoom(ns, cx, cy) {                      // بزرگ‌نمایی حولِ نقطه‌ی (cx,cy) نسبت به مرکزِ صفحه
    ns = Math.max(1, Math.min(8, ns));
    if (cx === undefined) { cx = 0; cy = 0; }
    LB.x = ns === 1 ? 0 : cx - (cx - LB.x) * ns / LB.s; LB.y = ns === 1 ? 0 : cy - (cy - LB.y) * ns / LB.s;
    LB.s = ns; lbApply();
  }
  function lbShow(i) {
    LB.i = (i + LB.list.length) % LB.list.length; LB.s = 1; LB.x = 0; LB.y = 0;
    lbImg.src = LB.list[LB.i]; lbApply();
    $("#lb-n").textContent = LB.list.length > 1 ? fa(LB.i + 1) + " / " + fa(LB.list.length) : "";
    lbEl.classList.toggle("multi", LB.list.length > 1);
  }
  function openBox(list, i) { LB.list = typeof list === "string" ? [list] : list.slice(); lbEl.classList.add("on"); lbShow(i || 0); }
  function closeBox() { lbEl.classList.remove("on"); lbImg.removeAttribute("src"); }
  function rel(ev) { var r = lbEl.getBoundingClientRect(); return [ev.clientX - r.left - r.width / 2, ev.clientY - r.top - r.height / 2]; }
  lbEl.addEventListener("wheel", function (ev) { ev.preventDefault(); var p = rel(ev); lbZoom(LB.s * (ev.deltaY < 0 ? 1.2 : 1 / 1.2), p[0], p[1]); }, { passive: false });
  lbEl.addEventListener("pointerdown", function (ev) {
    if (ev.target.closest(".lb-bar,.lb-nav")) return;
    LB.ptr[ev.pointerId] = { x: ev.clientX, y: ev.clientY }; LB.moved = false; LB.pd = 0;
    try { lbEl.setPointerCapture(ev.pointerId); } catch (_) {}
  });
  lbEl.addEventListener("pointermove", function (ev) {
    var p = LB.ptr[ev.pointerId]; if (!p) return;
    var ids = Object.keys(LB.ptr);
    if (ids.length === 2) {                           // انگشتیِ دو‌تایی: بزرگ‌نمایی
      var o = LB.ptr[ids[0] == ev.pointerId ? ids[1] : ids[0]], d0 = Math.hypot(p.x - o.x, p.y - o.y);
      p.x = ev.clientX; p.y = ev.clientY;
      var d1 = Math.hypot(p.x - o.x, p.y - o.y), r = lbEl.getBoundingClientRect();
      if (d0 > 0) lbZoom(LB.s * d1 / d0, (p.x + o.x) / 2 - r.left - r.width / 2, (p.y + o.y) / 2 - r.top - r.height / 2);
      LB.moved = true; return;
    }
    var dx = ev.clientX - p.x, dy = ev.clientY - p.y; p.x = ev.clientX; p.y = ev.clientY;
    if (Math.abs(dx) + Math.abs(dy) > 0) LB.pd = (LB.pd || 0) + Math.abs(dx) + Math.abs(dy);
    if (LB.pd > 4) LB.moved = true;
    if (LB.s > 1) { LB.x += dx; LB.y += dy; lbApply(); }
  });
  function lbUp(ev) {
    if (!LB.ptr[ev.pointerId]) return;
    delete LB.ptr[ev.pointerId];
    if (!LB.moved && ev.type === "pointerup" && !Object.keys(LB.ptr).length && ev.target === lbEl) closeBox();   // کلیک روی پس‌زمینه = بستن
  }
  lbEl.addEventListener("pointerup", lbUp); lbEl.addEventListener("pointercancel", lbUp);
  lbImg.addEventListener("dblclick", function (ev) { var p = rel(ev); lbZoom(LB.s > 1.01 ? 1 : 2.5, p[0], p[1]); });
  $("#lb-in").onclick = function () { lbZoom(LB.s * 1.4); };
  $("#lb-out").onclick = function () { lbZoom(LB.s / 1.4); };
  $("#lb-fit").onclick = function () { lbZoom(1); };
  $("#lb-close").onclick = closeBox;
  $("#lb-prev").onclick = function () { lbShow(LB.i + 1); };      // RTL: فلشِ راست = قبلی در ظاهر؛ منطق به ترتیبِ خواندن
  $("#lb-next").onclick = function () { lbShow(LB.i - 1); };
  document.addEventListener("keydown", function (ev) {
    if (!lbEl.classList.contains("on")) return;
    if (ev.key === "Escape") closeBox();
    else if (ev.key === "+" || ev.key === "=") lbZoom(LB.s * 1.4);
    else if (ev.key === "-") lbZoom(LB.s / 1.4);
    else if (ev.key === "0") lbZoom(1);
    else if (ev.key === "ArrowLeft" && LB.list.length > 1) lbShow(LB.i + 1);
    else if (ev.key === "ArrowRight" && LB.list.length > 1) lbShow(LB.i - 1);
  });
  $("#btn-new").onclick = function () { showEditor(); };
  var tm;
  $("#search").oninput = function (ev) { clearTimeout(tm); tm = setTimeout(function () { state.query = ev.target.value.trim(); refresh(); }, 250); };

  if (EMBED) {                                      // داخل پنجره‌ی صفحه‌ی اصلی
    $("#homeLink").hidden = true;
    var cb = $("#closeBtn"); cb.hidden = false;
    cb.onclick = function () { parent.postMessage({ spirit: "close" }, location.origin); };
    window.addEventListener("message", function (ev) {
      if (ev.origin === location.origin && ev.data && ev.data.spirit === "refresh") refresh().catch(function () {});
    });
  }
  refresh().then(showHome).catch(function (err) { $("#main").textContent = "ارتباط با سرور برقرار نشد: " + err.message; });
})();
