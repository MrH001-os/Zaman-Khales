  /* ---- برنامه‌ی امروز (تعهد روزانه‌ی هدف‌ها): پاپ‌آپِ /dayplan ----
     • پاپ‌آپ از منوی دایره‌ای (🗓️، کلید D) هم باز می‌شود؛ دکمه‌ای روی کارتِ هدف نیست.
     • هر روز، اولین باری که هدفی بدونِ تعهد باشد و تایمر/پنجره‌ی دیگری در کار نباشد، خودش یک بار باز می‌شود.
     • پاپ‌آپ بعد از ذخیره {dayplan:"saved"} می‌فرستد؛ وضعیت از سرور دوباره خوانده می‌شود. */
  var DP_ASKED = "zk.dayplan.asked";
  function dpAsked() {
    try { return localStorage.getItem(DP_ASKED); } catch (e) { return null; }
  }
  function dpMaybeAsk() {
    var today = key(Date.now());
    if (document.hidden || !window.ZKDock || dpAsked() === today) return;
    if (S.cur || S.pending || document.querySelector(".modal.show")) return; /* وسطِ کار یا پنجره‌ی دیگر: بعداً دوباره می‌سنجیم */
    if (!ZK.dayUnplanned(S, Date.now())) return;
    try { localStorage.setItem(DP_ASKED, today); } catch (e) { /* بدون ذخیره: هر بارِ بازشدنِ صفحه یک بار می‌پرسد */ }
    ZKDock.open("dayplan");
  }
  window.addEventListener("message", function (e) {
    if (e.origin === location.origin && e.data && e.data.dayplan === "saved") syncTasks();
  });
  setTimeout(dpMaybeAsk, 1500);
  setInterval(dpMaybeAsk, 60000);
