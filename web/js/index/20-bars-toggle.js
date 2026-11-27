  /* ---- سوییچِ سراسریِ نوارها: همه‌ی نوارهای هدر (تسک‌ها و هدف‌ها) را یک‌جا نشان می‌دهد یا مخفی می‌کند ----
     وضعیت فقط روی همین دستگاه می‌ماند (localStorage، کلید zk.bars: "0" = مخفی)؛ پیش‌فرض نمایش است. */
  var barsHidden = false;
  try { barsHidden = localStorage.getItem("zk.bars") === "0"; } catch (e) {}
  function applyBars() {
    document.body.classList.toggle("nobars", barsHidden);
    var b = $("barsBtn");
    if (b) b.setAttribute("aria-pressed", barsHidden ? "false" : "true");
    var t = $("barsTxt");
    if (t) t.textContent = barsHidden ? "نوارها (مخفی)" : "نوارها";
  }
  if ($("barsBtn"))
    $("barsBtn").addEventListener("click", function () {
      barsHidden = !barsHidden;
      try { localStorage.setItem("zk.bars", barsHidden ? "0" : "1"); } catch (e) {}
      applyBars();
    });
  applyBars();
