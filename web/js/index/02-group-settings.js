  // ── تنظیم گروه: نوع (مثبت، خنثی، منفی)، سقف روزانه و رنگ ──
  var gmName = "", gmColor = "";
  function gmSync() {
    $("gmCapRow").style.display = $("gmDir").value === "down" ? "" : "none";
    $("gmSubRow").style.display = $("gmNoSub").checked ? "none" : "";
    $("gmLongRow").style.display = $("gmNoLong").checked ? "none" : "";
    $("gmBrkRow").style.display = +$("gmBrk").value > 0 ? "" : "none";
  }
  // سرگروه‌های موجود (برای پیشنهاد در پنجره‌ی گروه و ساختنِ پوشه‌ها)
  function parentNames() {
    var m = {};
    S.groups.forEach(function (x) { if (x.p) m[x.p] = 1; });
    return Object.keys(m);
  }
  function gmPaint() {
    $("gmColors").innerHTML = ZK.swatches(gmColor);
  }
  function openGroup(name) {
    var g = S.groups.filter(function (z) { return z.n === name; })[0];
    if (!g) return;
    gmName = name;
    gmColor = g.c;
    $("gmTitle").textContent = "گروه «" + name + "»";
    $("gmDir").value = g.dir || "up";
    $("gmCap").value = g.cap > 0 ? g.cap : "";
    $("gmParent").value = g.p || "";
    $("gmParents").innerHTML = parentNames().map(function (n) { return '<option value="' + esc(n) + '">'; }).join("");
    $("gmNoSub").checked = grpNoSub(g);
    $("gmSubs").value = (g.subs || []).join("، ");
    $("gmNoLong").checked = g.nolong !== undefined ? !!g.nolong : g.dir === "neutral";
    $("gmLong").value = g.long > 0 ? g.long : "";
    $("gmBrk").value = g.brk > 0 ? g.brk : "";
    $("gmBrkRep").value = g.brkrep > 0 ? g.brkrep : "";
    gmSync();
    gmPaint();
    $("gmodal").classList.add("show");
  }
  function closeGroup() {
    $("gmodal").classList.remove("show");
  }
  $("gmDir").addEventListener("change", function () {
    /* نوعِ گروه عوض شد و کاربر هنوز تیکِ «بدون زیرگروه» را دستی نزده: پیش‌فرضِ نوعِ تازه را نشان بده */
    var g = S.groups.filter(function (z) { return z.n === gmName; })[0];
    if (g && g.nosub === undefined) $("gmNoSub").checked = $("gmDir").value === "neutral";
    if (g && g.nolong === undefined) $("gmNoLong").checked = $("gmDir").value === "neutral";
    gmSync();
  });
  $("gmNoSub").addEventListener("change", gmSync);
  $("gmNoLong").addEventListener("change", gmSync);
  $("gmBrk").addEventListener("input", gmSync);
  $("gmColors").addEventListener("click", function (e) {
    var b = e.target.closest(".s");
    if (b) {
      gmColor = b.getAttribute("data-c");
      gmPaint();
    }
  });
  $("gmColors").addEventListener("change", function (e) {
    if (e.target.classList.contains("cc")) gmColor = e.target.value;
  });
  $("gmSave").addEventListener("click", function () {
    var g = S.groups.filter(function (z) { return z.n === gmName; })[0];
    if (g) {
      var cap = Math.floor(+$("gmCap").value || 0);
      g.dir = $("gmDir").value;
      if (g.dir === "down" && cap > 0) g.cap = cap;
      else delete g.cap;
      if (g.dir === "up") delete g.dir;
      g.c = gmColor;
      var par = $("gmParent").value.trim().slice(0, 40);
      if (par) g.p = par;
      else delete g.p;
      /* بدون زیرگروه: فقط وقتی با پیش‌فرضِ نوع (خنثی=بدون) فرق دارد صریح ذخیره می‌شود */
      var ns = $("gmNoSub").checked;
      if (ns !== (g.dir === "neutral")) g.nosub = ns;
      else delete g.nosub;
      /* هشدارها (سرور می‌خواند): nolong فقط وقتی با پیش‌فرضِ نوع فرق دارد؛ بقیه عددِ مثبت یا حذف */
      var nl = $("gmNoLong").checked;
      if (nl !== (g.dir === "neutral")) g.nolong = nl;
      else delete g.nolong;
      [["long", "gmLong", 1440], ["brk", "gmBrk", 1440], ["brkrep", "gmBrkRep", 1440]].forEach(function (r) {
        var n = Math.floor(+$(r[1]).value || 0);
        if (n > 0) g[r[0]] = Math.min(n, r[2]);
        else delete g[r[0]];
      });
      if (!g.brk) delete g.brkrep;
      var subs = parseSubs($("gmSubs").value);
      if (subs.length) g.subs = subs;
      else delete g.subs;
      save();
      render();
    }
    closeGroup();
  });
  $("gmName").addEventListener("click", function () {
    closeGroup();
    editGroup(gmName);
    save();
    render();
  });
  $("gmClose").addEventListener("click", closeGroup);
  // باز کردن انتخاب‌گر رنگ برای یک گروه
  function pickGroupColor(name) {
    var g = S.groups.filter(function (z) { return z.n === name; })[0];
    if (!g) return;
    var i = document.createElement("input");
    i.type = "color";
    i.value = /^#[0-9a-f]{6}$/i.test(g.c) ? g.c : "#3d7fd1";
    i.style.cssText = "position:fixed;opacity:0;pointer-events:none";
    document.body.appendChild(i);
    i.addEventListener("input", function () { g.c = i.value; render(); });
    i.addEventListener("change", function () { save(); i.remove(); });
    i.click();
  }
  // تغییر نام، ادغام یا حذف گروه
  function editGroup(old) {
    var n = prompt(
      "نام جدید گروه «" +
        old +
        "»\n(اسمِ یه گروه دیگه رو بنویسی، این دو ادغام می‌شن؛ خالی بذاری و گروه سابقه نداشته باشه، حذف می‌شه)",
      old,
    );
    if (n === null) return;
    n = n.trim();
    if (!n) {
      var used =
        S.segs.some(function (g) {
          return g.g === old;
        }) ||
        (S.cur && S.cur.g === old);
      if (used) {
        alert(
          "این گروه سابقه داره؛ برای حذف، اسمش رو به یه گروه دیگه تغییر بده تا ادغام بشه.",
        );
        return;
      }
      if (S.groups.length < 2) {
        alert("حداقل یه گروه باید بمونه.");
        return;
      }
      S.groups = S.groups.filter(function (x) {
        return x.n !== old;
      });
      if (S.g === old) S.g = S.groups[0].n;
      return;
    }
    if (n === old) return;
    var ex = S.groups.some(function (x) {
      return x.n === n;
    });
    S.segs.forEach(function (g) {
      if (g.g === old) g.g = n;
    });
    if (S.cur && S.cur.g === old) S.cur.g = n;
    if (ex) {
      /* ادغام: زیرگروه‌های گروهِ قدیمی به گروهِ مقصد اضافه می‌شود */
      var from = S.groups.filter(function (x) { return x.n === old; })[0],
        to = S.groups.filter(function (x) { return x.n === n; })[0];
      if (from && to && from.subs) to.subs = parseSubs((to.subs || []).concat(from.subs).join("،"));
      S.groups = S.groups.filter(function (x) {
        return x.n !== old;
      });
    }
    else
      S.groups.forEach(function (x) {
        if (x.n === old) x.n = n;
      });
    if (S.g === old) S.g = n;
  }
