  /* ---- منوی «☰ صفحه‌ها»: لینکِ صفحه‌های هدر (اهداف، تحلیل، ...) یک‌جا جمع می‌شود تا جای کمتری بگیرد ---- */
  (function () {
    var box = $("navm"), btn = $("navBtn"), pop = $("navPop");
    if (!box || !btn || !pop) return;
    function setOpen(on) {
      pop.hidden = !on;
      btn.setAttribute("aria-expanded", on ? "true" : "false");
    }
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      setOpen(pop.hidden);
    });
    /* «خروجی» پنجره باز می‌کند، پس منو بسته می‌شود؛ سوییچ‌های «نوارها» و «جزئیات» باز می‌مانند تا وضعیتشان دیده شود */
    pop.addEventListener("click", function (e) {
      if (e.target.closest("a, #exBtn")) setOpen(false);
    });
    document.addEventListener("click", function (e) {
      if (!pop.hidden && !box.contains(e.target)) setOpen(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !pop.hidden) { setOpen(false); btn.focus(); }
    });
  })();
