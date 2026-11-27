  /* ───── نقطه‌ی ازسرگیری («کجا موندی؟») ─────
     در پنجره‌ی پایانِ جلسه یک خط می‌پرسیم کجا موندی و قدم بعدی چیه؛ روی خودِ جلسه
     (sessions[i].resume) ذخیره می‌شه. بعداً، هر وقت گروهِ انتخاب‌شده همون باشه، آخرین
     یادداشتِ هر زیرگروه (درس/پروژه) بالای صفحه می‌آد. rdone = «انجامش دادم، نشون نده».
     سرور دست نمی‌خوره: sessions جزو داده‌ی صفحه‌ی تایمره و مثل بقیه‌ی فیلدهاش ذخیره می‌شه. */
  function agoTxt(ms) {
    var n = Math.round((dayStart(key(Date.now())) - dayStart(key(ms))) / 864e5);
    return n <= 0 ? "امروز" : n === 1 ? "دیروز" : ZK.fa(n) + " روز پیش";
  }
  // آخرین یادداشتِ هر زیرگروهِ گروه g (تازه‌ترین اول، حداکثر ۳ تا)؛ یادداشتِ «انجام‌شده» جایِ قدیمی‌ترها رو هم می‌بنده
  function resumeList(g) {
    var seen = {},
      out = [],
      L = S.sessions
        .filter(function (x) {
          return x.resume;
        })
        .sort(function (p, q) {
          return q.b - p.b;
        });
    for (var i = 0; i < L.length && out.length < 3; i++) {
      var x = L[i];
      if (sesGroup(x.id) !== g) continue;
      var k = x.sub || "";
      if (seen[k]) continue;
      seen[k] = 1;
      if (!x.rdone) out.push(x);
    }
    return out;
  }
  function renderResume() {
    var el = $("rsBar");
    if (!el) return;
    var g = S.cur && S.cur.g ? S.cur.g : S.g,
      h = resumeList(g)
        .map(function (x) {
          return (
            '<div class="rs-item" style="--c:' + esc(gc(g)) + '" data-id="' + x.id +
            '" tabindex="0" role="button" title="برای ویرایش بزن">' +
            '<span class="rs-ic" aria-hidden="true">↩</span><div class="rs-b">' +
            (x.sub ? '<span class="rs-sub">' + esc(x.sub) + "</span>" : "") +
            '<span class="rs-t">' + esc(x.resume) + "</span></div>" +
            '<span class="rs-when">' + agoTxt(x.b) + "</span>" +
            '<button type="button" class="rs-x" data-done="' + x.id +
            '" title="انجامش دادم؛ دیگه نشون نده" aria-label="انجام شد">✓</button></div>'
          );
        })
        .join("");
    if (el._h !== h) {
      el._h = h;
      el.innerHTML = h;
    }
    el.hidden = !h;
  }
  var mid = null,
    mSub0 = "";
  // پنجره‌ی «این جلسه چی بود؟»: باز کردن، بستن و ذخیره‌ی زیرگروه و یادداشت
  function openModal(id) {
    var x = sesById(id);
    if (!x) {
      if (S.pending === id) {
        S.pending = null;
        save();
      }
      return;
    }
    mid = id;
    $("mDel").hidden = !x.man; /* حذف فقط برای جلسه‌های دستی؛ جلسه‌ی واقعیِ تایمر پاک نمی‌شود */
    $("msum").innerHTML =
      '<span class="dd"><b>' +
      hm(x.a) +
      " – " +
      hm(x.b) +
      '</b></span><span class="dd"><b>' +
      esc(sesGroup(id)) +
      "</b></span>" +
      durHtml(sesDur(id));
    $("tag").value = x.sub || "";
    mSub0 = x.sub || "";
    $("note").value = x.note || "";
    /* «کجا موندی؟» فقط برای کارِ مثبت معنی داره، نه خواب یا فیلد و ول‌گردی */
    $("rsRow").hidden = ZK.gdir(S, sesGroup(id)) !== "up";
    $("rsIn").value = x.resume || "";
    var cnt = {};
    S.sessions.forEach(function (z) {
      if (z.sub && sesGroup(z.id) === sesGroup(id))
        cnt[z.sub] = (cnt[z.sub] || 0) + 1;
    });
    var tags = Object.keys(cnt).sort(function (p, q) {
      return cnt[q] - cnt[p];
    });
    $("chips").innerHTML = tags
      .slice(0, 8)
      .map(function (t) {
        return (
          '<button type="button" class="chip" data-t="' +
          esc(t) +
          '">' +
          esc(t) +
          "</button>"
        );
      })
      .join("");
    $("taglist").innerHTML = tags
      .map(function (t) {
        return '<option value="' + esc(t) + '">';
      })
      .join("");
    $("modal").classList.add("show");
    setTimeout(function () {
      $("tag").focus();
    }, 60);
  }
  function closeModal() {
    $("modal").classList.remove("show");
    if (S.pending === mid) S.pending = null;
    mid = null;
    save();
    renderSes();
    renderResume();
    spFlush(); /* اگه پنجره‌ی زیرگروهِ جلسه‌ی بعدی منتظر بود، حالا باز می‌شود */
  }
  function saveModal() {
    var x = sesById(mid);
    if (x) {
      var ns = $("tag").value.trim();
      /* اسمِ جلسه عوض شد ← همه‌ی بازه‌های این جلسه هم به همان زیرگروه می‌روند (وگرنه برچسبِ موقعِ کار می‌ماند) */
      if (ns !== mSub0)
        S.segs.forEach(function (g) {
          if (g.sid === mid && g.t === "w") {
            if (ns) g.sub = ns;
            else delete g.sub;
          }
        });
      x.sub = ns;
      x.note = $("note").value.trim();
      if (!$("rsRow").hidden) {
        var r = $("rsIn").value.replace(/\s+/g, " ").trim().slice(0, 200);
        if (r !== (x.resume || "")) delete x.rdone; /* متن عوض شد ← دوباره نشون داده بشه */
        if (r) x.resume = r;
        else delete x.resume;
      }
    }
    closeModal();
  }

