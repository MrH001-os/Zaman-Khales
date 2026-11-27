/* صفحه‌ی /phone روی کامپیوتر: آدرس و کدِ جفت‌کردنِ گوشی. */
(function () {
  var $ = function (id) { return document.getElementById(id); }, H = { "X-ZK": "1" }, left = 0;
  function show(d) {
    $("off").hidden = d.enabled; $("steps").hidden = !d.enabled;
    $("urls").innerHTML = d.urls.map(function (u) { return '<a href="' + u + '">' + u + "</a>"; }).join("") || "<span>آدرسِ شبکه پیدا نشد؛ IP این کامپیوتر را با :" + d.port + " بزن</span>";
    $("pin").textContent = d.pin || "------"; left = d.pin_left || 0; $("dev").textContent = d.devices; clock();
  }
  function clock() { $("left").textContent = left > 0 ? "تا " + Math.floor(left / 60) + ":" + ("0" + (left % 60)).slice(-2) + " دیگر معتبر است" : "کد منقضی شده؛ «کد تازه» را بزن"; }
  function call(p, post) { return fetch(p, post ? { method: "POST", headers: H } : {}).then(function (r) { return r.json(); }).then(show); }
  $("newPin").onclick = function () { call("/api/phone/pin", 1); };
  $("forget").onclick = function () { if (confirm("همه‌ی گوشی‌ها فراموش شوند؟")) call("/api/phone/forget", 1); };
  setInterval(function () { if (left > 0) { left--; clock(); if (!left) $("pin").textContent = "------"; } }, 1000);
  call("/api/phone").then(function () { if ($("pin").textContent === "------") call("/api/phone/pin", 1); });
})();
