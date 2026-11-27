/* منوی دایره‌ای پاپ‌اپ‌ها + مدیرِ مشترکِ باز و بسته شدنشان (صفحه‌ی اصلی).
   دکمه‌ی ☰ گوشه‌ی بالا-چپ؛ با زدنش پاپ‌اپ‌ها مثل یک کمان دورش باز می‌شوند.
   ZKDock.add({ id, icon, label, key, order, ... }) یک پاپ‌اپ ثبت می‌کند. دو شکل:
     • iframe: { iframe: "/journal?embed=1", msg: "journal" }  ← خودِ دوک پنجره را می‌سازد و پیام‌های
       { [msg]: "refresh" | "flush" } (به iframe) و { [msg]: "close" } (از iframe) را رد و بدل می‌کند.
     • سفارشی: { open(), close(), isOpen() }  ← پنجره‌ی خودتان.
   key = KeyboardEvent.code (مثلاً "KeyJ"): مستقل از زبان کیبورد. فقط یک پاپ‌اپ هم‌زمان باز می‌ماند. */
(function () {
  "use strict";
  var R = 92, STEP = 36;              // کمترین شعاعِ کمان و فاصله‌ی عمودیِ آیتم‌ها (px)
  var items = [], menuOpen = false, main, menu, dock;

  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text) e.textContent = text;
    return e;
  }
  function keyName(code) { return /^Key[A-Z]$/.test(code || "") ? code.slice(3) : ""; }

  /* ───── پنجره‌ی iframe ───── */
  function iframePopup(d) {
    var pop, fr;
    function post(v) { try { fr.contentWindow.postMessage((function (o) { o[d.msg] = v; return o; })({}), location.origin); } catch (e) {} }
    function ensure() {
      if (pop) return;
      pop = el("div", "modal ifpop");
      pop.setAttribute("role", "dialog"); pop.setAttribute("aria-modal", "true"); pop.setAttribute("aria-label", d.label);
      var box = el("div", "mbox ifbox"); fr = el("iframe"); fr.title = d.label;
      box.append(fr); pop.append(box); document.body.append(pop);
      pop.addEventListener("click", function (e) { if (e.target === pop) closePopup(d); });
      window.addEventListener("message", function (e) {
        if (e.origin === location.origin && e.source === fr.contentWindow && e.data && e.data[d.msg] === "close") closePopup(d);
      });
    }
    d.isOpen = function () { return !!pop && pop.classList.contains("show"); };
    d.open = function () {
      ensure(); pop.classList.add("show");
      if (!fr.getAttribute("src")) fr.setAttribute("src", d.iframe); else post("refresh");
    };
    d.close = function () { if (!pop) return; post("flush"); pop.classList.remove("show"); };
  }

  /* ───── مدیر ───── */
  function openPopup(d) {
    items.forEach(function (o) { if (o !== d && o.isOpen()) o.close(); });
    if (!d.isOpen()) d.open();
    sync();
  }
  function closePopup(d, quiet) {
    if (d.isOpen()) d.close();
    sync();
    if (!quiet && main) main.focus();
  }
  function toggle(d) { d.isOpen() ? closePopup(d) : openPopup(d); }

  /* ───── منو ───── */
  function sync() {
    items.forEach(function (d) {
      var on = d.isOpen();
      d.btn.classList.toggle("on", on);
      d.btn.setAttribute("aria-pressed", String(on));
    });
    dock.classList.toggle("has-open", items.some(function (d) { return d.isOpen(); }));
  }
  function setMenu(open, focusFirst) {
    menuOpen = open;
    dock.classList.toggle("open", open);
    main.setAttribute("aria-expanded", String(open));
    main.setAttribute("aria-label", open ? "بستن منو" : "منوی پاپ‌اپ‌ها");
    if (open) { sync(); if (focusFirst && items[0]) items[0].btn.focus(); }
  }
  function layout() {
    // روی یک کمانِ دایره‌ای، ولی با فاصله‌ی عمودیِ یکنواخت (STEP) تا برچسبِ هر آیتم روی آیکنِ همسایه نیفتد
    var n = items.length, r = Math.max(R, STEP * (n - 1) / 0.94);
    items.forEach(function (d, i) {
      var y = n === 1 ? 0 : i * STEP;
      d.btn.style.setProperty("--x", Math.round(Math.sqrt(r * r - y * y)) + "px");
      d.btn.style.setProperty("--y", Math.round(y) + "px");
      d.btn.style.setProperty("--i", i);
      menu.append(d.btn);                                               // ترتیبِ DOM = ترتیبِ Tab
    });
  }
  function add(d) {
    d.order = d.order || 99;
    if (d.iframe) iframePopup(d);
    items = items.filter(function (o) { if (o.id !== d.id) return true; if (o.btn) o.btn.remove(); return false; });
    var b = el("button", "dock-item"); b.type = "button";
    b.title = d.label; b.setAttribute("aria-pressed", "false");
    b.setAttribute("aria-label", d.label + (keyName(d.key) ? " (کلید " + keyName(d.key) + ")" : ""));
    var lab = el("span", "dl", d.label);
    if (keyName(d.key)) lab.append(el("kbd", "", keyName(d.key)));
    b.append(el("span", "di", d.icon), lab);
    b.addEventListener("click", function () { setMenu(false); toggle(d); if (!d.isOpen()) main.focus(); });
    d.btn = b;
    items.push(d);
    items.sort(function (x, y) { return x.order - y.order; });
    layout(); sync();
  }

  function build() {
    dock = el("div", "dock"); dock.id = "dock";
    main = el("button", "dock-main"); main.id = "dockBtn"; main.type = "button";
    main.setAttribute("aria-haspopup", "true"); main.setAttribute("aria-expanded", "false"); main.setAttribute("aria-controls", "dockMenu");
    main.setAttribute("aria-label", "منوی پاپ‌اپ‌ها"); main.title = "منو";
    main.append(el("i"), el("i"), el("i"));
    menu = el("div", "dock-menu"); menu.id = "dockMenu"; menu.setAttribute("role", "group"); menu.setAttribute("aria-label", "پاپ‌اپ‌ها");
    dock.append(menu, main);
    document.body.append(dock);

    main.addEventListener("click", function (e) { setMenu(!menuOpen, menuOpen ? false : e.detail === 0); });   // e.detail===0: با کیبورد
    main.addEventListener("keydown", function (e) {
      if (e.key === "ArrowDown" || e.key === "ArrowRight") { e.preventDefault(); setMenu(true, true); }
    });
    menu.addEventListener("keydown", function (e) {
      var k = e.key, i = items.findIndex(function (d) { return d.btn === document.activeElement; });
      if (i < 0) return;
      var j = k === "ArrowDown" || k === "ArrowRight" ? i + 1 : k === "ArrowUp" || k === "ArrowLeft" ? i - 1 : k === "Home" ? 0 : k === "End" ? items.length - 1 : -1;
      if (j < 0) return;
      e.preventDefault(); items[(j + items.length) % items.length].btn.focus();
    });
    document.addEventListener("pointerdown", function (e) { if (menuOpen && !dock.contains(e.target)) setMenu(false); });
    dock.addEventListener("focusout", function (e) { if (menuOpen && e.relatedTarget && !dock.contains(e.relatedTarget)) setMenu(false); });

    // Esc: اول منو (و بقیه‌ی Escها نبینند)، بعد پاپ‌اپ‌های iframe (کارت‌ها و تم Esc خودشان را دارند)
    document.addEventListener("keydown", function (e) {
      if (e.key !== "Escape") return;
      if (menuOpen) { e.stopImmediatePropagation(); setMenu(false); main.focus(); return; }
      var d = items.find(function (o) { return o.iframe && o.isOpen(); });
      if (d) closePopup(d);
    }, true);

    // میان‌بر: فقط وقتی کاربر در حال نوشتن نیست و پنجره‌ی ویرایشِ دیگری باز نیست
    document.addEventListener("keydown", function (e) {
      if (e.defaultPrevented || e.repeat || e.ctrlKey || e.altKey || e.metaKey || e.shiftKey || !e.code) return;
      var t = e.target, tag = t && t.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || (t && t.isContentEditable)) return;
      if (document.querySelector(".modal.show:not(.ifpop):not(#zpop)")) return;
      var d = items.find(function (o) { return o.key === e.code; });
      if (!d) return;
      e.preventDefault(); setMenu(false); toggle(d);
    });
  }

  if (document.body) build(); else document.addEventListener("DOMContentLoaded", build);
  window.ZKDock = { add: add, open: function (id) { var d = items.find(function (o) { return o.id === id; }); if (d) openPopup(d); } };
})();
