  /* ---- sessions (tags + notes) ---- */
  function esc(v) {
    return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) {
      return {
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      }[c];
    });
  }
  // رنگ‌های فرم مخفی افزودن تسک
  function initSwatches() {
    $("swrow").innerHTML = COLORS.map(function (c, i) {
      return (
        '<button type="button" class="sw' +
        (i === 0 ? " sel" : "") +
        '" style="background:' +
        c[0] +
        '" data-c="' +
        c[0] +
        '" title="' +
        c[1] +
        '" aria-label="' +
        c[1] +
        '"></button>'
      );
    }).join("");
  }
  // سمت چپ ردیف تسک: درصد، ◆ برای رویداد، یا نتیجه‌ی عادت
  function taskTail(t) {
    var now = Date.now(), tx;
    if (t.kind === "event") tx = "◆";
    else if (t.kind === "habit") {
      var h = ZK.habit(S, t, now), n = ZK.streak(S, t, now);
      tx = { ok: "✓", fail: "✗", pending: "…", ongoing: "●" }[h.state] + (n > 1 ? " 🔥" + ZK.fa(n) : "");
    } else tx = ZK.fa(taskPct(t)) + "٪";
    return '<span class="tpct" style="color:' + t.color + '">' + tx + "</span>";
  }
  // لیست تسک‌های روز انتخاب‌شده
  function renderTasks() {
    var list = dayTasks(sel);
    $("tasks").innerHTML = list.length
      ? list
          .map(function (t) {
            var pct = taskPct(t);
            return (
              '<div class="trowi" data-id="' +
              t.id +
              '"><span class="tdot" style="background:' +
              t.color +
              '"></span>' +
              '<div class="tinfo"><div class="tlabel">' +
              esc(t.label) +
              '</div><div class="ttime">' +
              hm(t.start) +
              " – " +
              hm(t.end) +
              brkTxt(t) +
              "</div></div>" +
              taskTail(t) + "</div>"
            );
          })
          .join("")
      : '<div class="empty">هنوز تسکی برای این روز اضافه نکردی.</div>';
  }
  // افزودن تسک از فرم مخفی (فعلاً بی‌استفاده؛ تسک‌ها از تقویم ساخته می‌شن)
  function addTask() {
    var lb = $("tLabel").value.trim(),
      sv = $("tStart").value,
      ev = $("tEnd").value;
    if (!lb) {
      alert("اسم تسک رو بنویس.");
      return;
    }
    if (!sv || !ev) {
      alert("ساعت شروع و پایان رو انتخاب کن.");
      return;
    }
    var sp = sv.split(":"),
      ep = ev.split(":"),
      base = dayStart(sel);
    var a = base + +sp[0] * H + +sp[1] * 60000,
      b = base + +ep[0] * H + +ep[1] * 60000;
    if (b <= a) {
      alert("زمان پایان باید بعد از زمان شروع باشه.");
      return;
    }
    var bn = Math.max(0, Math.floor(+$("tBn").value || 0)),
      bl = Math.max(0, Math.floor(+$("tBl").value || 0));
    if (bn * bl * 60000 >= b - a) {
      alert("مجموع استراحت‌های مجاز باید کمتر از طول تسک باشه.");
      return;
    }
    S.tasks.push({
      id: Date.now(),
      day: sel,
      label: lb,
      color: selColor,
      start: a,
      end: b,
      bn: bn,
      bl: bl,
    });
    $("tLabel").value = "";
    $("tStart").value = "";
    $("tEnd").value = "";
    save();
    renderDay();
  }
  function delTask(id) {
    S.tasks = S.tasks.filter(function (t) {
      return t.id !== id;
    });
    save();
    renderDay();
  }
  function sesById(id) {
    for (var i = 0; i < S.sessions.length; i++)
      if (S.sessions[i].id === id) return S.sessions[i];
    return null;
  }
  // جمع کار و استراحت یک جلسه
  function sesDur(id) {
    var o = { w: 0, b: 0 };
    S.segs.forEach(function (g) {
      if (g.sid === id && o[g.t] !== undefined) o[g.t] += g.b - g.a;
    });
    return o;
  }
  // مدت‌ها ← HTML کوتاه
  function durHtml(o) {
    var out = "";
    [
      ["w", "کار", "--study"],
      ["b", "استراحت", "--brk"],
    ].forEach(function (v) {
      if (o[v[0]] > 0)
        out +=
          '<span class="dd"><i style="background:var(' +
          v[2] +
          ')"></i>' +
          v[1] +
          " <b>" +
          fmt(o[v[0]] / 1000) +
          "</b></span>";
    });
    return out;
  }
  // لیست جلسه‌های روز انتخاب‌شده
  function renderSes() {
    var rows = S.sessions
      .filter(function (x) {
        return key(x.a) === sel;
      })
      .sort(function (x, y) {
        return x.a - y.a;
      });
    $("ses").innerHTML = rows.length
      ? rows
          .map(function (x) {
            return (
              '<div class="srow" data-id="' +
              x.id +
              '"><div class="stime">' +
              hm(x.a) +
              "<small>" +
              hm(x.b) +
              '</small></div><div class="sbody"><div>' +
              '<span class="tag" style="background:' +
              gc(sesGroup(x.id)) +
              "22;color:" +
              gc(sesGroup(x.id)) +
              '">' +
              esc(sesGroup(x.id) || "—") +
              "</span>" +
              (x.sub
                ? '<span class="tag" style="margin-inline-start:6px">' +
                  esc(x.sub) +
                  "</span>"
                : '<span class="tag none" style="margin-inline-start:6px">بدون زیرگروه</span>') +
              durHtml(sesDur(x.id)) +
              "</div>" +
              (x.resume
                ? '<div class="sn">↩ ' + esc(x.resume) + "</div>"
                : "") +
              (x.note
                ? '<div class="sn">' + esc(x.note) + "</div>"
                : "") +
              "</div></div>"
            );
          })
          .join("")
      : '<div class="empty">برای این روز جلسه‌ای ثبت نشده؛ با زدن «پایان»، یه جلسه ثبت می‌شه.</div>';
  }
