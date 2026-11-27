  /* ---- خروجی روز: متن ساده برای تحلیل با هوش مصنوعی ---- */
  function exOpen() {
    $("exFrom").value = $("exTo").value = sel || key(Date.now());
    exBuild();
    $("exmodal").classList.add("show");
  }
  function exClose() {
    $("exmodal").classList.remove("show");
  }
  function exBuild() {
    var f = $("exFrom").value,
      t = $("exTo").value;
    if (!f || !t) {
      $("exOut").value = "";
      $("exInfo").textContent = "تاریخ شروع و پایان رو انتخاب کن.";
      return;
    }
    if (f > t) {
      $("exFrom").value = t;
      $("exTo").value = f;
      f = $("exFrom").value;
      t = $("exTo").value;
    }
    var n = Math.round((dayStart(t) - dayStart(f)) / 864e5) + 1;
    if (n > 366) {
      $("exOut").value = "";
      $("exInfo").textContent = "حداکثر ۳۶۶ روز در یک خروجی.";
      return;
    }
    $("exOut").value = ZK.exportDays(S, f, t, Date.now());
    $("exInfo").textContent = ZK.fa(n) + " روز · " + ZK.fa($("exOut").value.length) + " نویسه";
  }
  function exPreset(p) {
    var today = key(Date.now()),
      f = today,
      t = today;
    if (p === "yest") f = t = addDays(today, -1);
    else if (p === "sel") f = t = sel || today;
    else if (p === "7") f = addDays(today, -6);
    else if (p === "30") f = addDays(today, -29);
    $("exFrom").value = f;
    $("exTo").value = t;
    exBuild();
  }
  $("exBtn").addEventListener("click", exOpen);
  $("exClose").addEventListener("click", exClose);
  $("exmodal").addEventListener("mousedown", function (e) {
    if (e.target === $("exmodal")) exClose();
  });
  $("exPresets").addEventListener("click", function (e) {
    var b = e.target.closest("[data-exp]");
    if (b) exPreset(b.getAttribute("data-exp"));
  });
  $("exFrom").addEventListener("change", exBuild);
  $("exTo").addEventListener("change", exBuild);
  $("exCopy").addEventListener("click", function () {
    var tx = $("exOut").value,
      done = function () {
        $("exCopy").textContent = "کپی شد ✓";
        setTimeout(function () { $("exCopy").textContent = "کپی"; }, 1500);
      };
    if (navigator.clipboard && navigator.clipboard.writeText)
      navigator.clipboard.writeText(tx).then(done, function () { $("exOut").select(); document.execCommand("copy"); done(); });
    else { $("exOut").select(); document.execCommand("copy"); done(); }
  });
  $("exDl").addEventListener("click", function () {
    var f = $("exFrom").value, t = $("exTo").value,
      a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + $("exOut").value], { type: "text/markdown;charset=utf-8" }));
    a.download = "zaman-khales-" + f + (t !== f ? "_to_" + t : "") + ".md";
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && $("exmodal").classList.contains("show")) exClose();
  });

