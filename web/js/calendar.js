      (function () {
        var $ = function (i) {
          return document.getElementById(i);
        };
        var ST = window.__ZK || {},
          tasks = ST.tasks || [],
          rules = ST.rules || [],
          flex = ST.flex || [],
          counters = ST.counters || [],
          counts = ST.counts || {},
          map = {},
          bars = ST.bars || [];
        var MN = [
            "فروردین",
            "اردیبهشت",
            "خرداد",
            "تیر",
            "مرداد",
            "شهریور",
            "مهر",
            "آبان",
            "آذر",
            "دی",
            "بهمن",
            "اسفند",
          ],
          WD = ["ش", "ی", "د", "س", "چ", "پ", "ج"],
          WN = [
            "شنبه",
            "یکشنبه",
            "دوشنبه",
            "سه‌شنبه",
            "چهارشنبه",
            "پنجشنبه",
            "جمعه",
          ],
          SEAS = ["#d6457f", "#3f9d5e", "#e08a2b", "#2f8fd6"],
          COL = [
            "#e0524f",
            "#3d7fd1",
            "#d1569f",
            "#d4b119",
            "#4f9d5c",
            "#5b7290",
          ];
        var fa = function (n) {
          return String(n).replace(/\d/g, function (d) {
            return "۰۱۲۳۴۵۶۷۸۹"[d];
          });
        };
        // ── ابزارها: تاریخ شمسی، کلید روز و ساعت ──
        function esc(s) {
          return String(s).replace(/[&<>"]/g, function (c) {
            return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
          });
        }
        var PF = new Intl.DateTimeFormat("en-u-ca-persian", {
          year: "numeric",
          month: "numeric",
          day: "numeric",
        });
        function jp(d) {
          var o = {};
          PF.formatToParts(d).forEach(function (p) {
            if (p.type !== "literal") o[p.type] = parseInt(p.value, 10);
          });
          return o;
        }
        function add(d, n) {
          return new Date(d.getFullYear(), d.getMonth(), d.getDate() + n, 12);
        }
        function key(d) {
          return (
            d.getFullYear() +
            "-" +
            ("0" + (d.getMonth() + 1)).slice(-2) +
            "-" +
            ("0" + d.getDate()).slice(-2)
          );
        }
        function pk(k) {
          var a = k.split("-");
          return new Date(+a[0], a[1] - 1, +a[2], 12);
        }
        function wd(d) {
          return (d.getDay() + 1) % 7;
        }
        function ny(y) {
          var g = new Date(y + 621, 2, 17, 12);
          for (var i = 0; i < 8; i++) {
            var p = jp(g);
            if (p.month === 1 && p.day === 1) return g;
            g = add(g, 1);
          }
          return g;
        }
        function mstart(y, m) {
          return add(ny(y), m <= 6 ? (m - 1) * 31 : 186 + (m - 7) * 30);
        }
        function mlen(y, m) {
          return m <= 6
            ? 31
            : m <= 11
              ? 30
              : Math.round((ny(y + 1) - ny(y)) / 864e5) - 336;
        }
        // ms ← «HH:MM»
        function rt(ms) {
          var d = new Date(ms);
          return (
            ("0" + d.getHours()).slice(-2) +
            ":" +
            ("0" + d.getMinutes()).slice(-2)
          );
        }
        // ms ← «HH:MM» فارسی
        function tm(ms) {
          return fa(rt(ms));
        }
        // روز d + «HH:MM» ← ms
        function at(d, s) {
          var p = s.split(":");
          return new Date(
            d.getFullYear(),
            d.getMonth(),
            d.getDate(),
            +p[0],
            +p[1],
          ).getTime();
        }
        // طول از s تا e به دقیقه (پایان قبل از شروع یعنی فردا)
        function dur(s, e) {
          var a = s.split(":"),
            b = e.split(":");
          return (+b[0] * 60 + +b[1] - (+a[0] * 60 + +a[1]) + 1440) % 1440;
        }
        // نام ماه‌های میلادیِ یک ماه شمسی (برای عنوان)
        function gname(s, e) {
          var f = function (d) {
            return d.toLocaleDateString("en", { month: "short" });
          };
          return (
            f(s) + (f(s) === f(e) ? "" : " / " + f(e)) + " " + e.getFullYear()
          );
        }
        // وضعیت لازم برای ساختن نوارهای بالای صفحه
        function bst() {
          return {
            segs: ST.segs || [],
            cur: ST.cur,
            sessions: ST.sessions || [],
            tasks: tasks,
            bars: bars,
          };
        }
        var today = key(new Date()),
          Y = jp(new Date()).year,
          M = 0,
          sel = null,
          editId = null,
          fcol = COL[0];

        // ذخیره‌ی تسک‌ها، قانون‌ها و نوارها روی سرور
        function save() {
          ZK.put("/api/tasks", { tasks: tasks, rules: rules, bars: bars })
            .catch(function () {
              alert("ذخیره نشد؛ سرویس زمان خالص در حال اجراست؟");
            });
        }
        // ── تکرار هفتگی: ساخت تسکِ یک روز از روی قانون ──
        function inst(r, d, id) {
          var s = at(d, r.ts);
          return {
            id: id,
            day: key(d),
            label: r.label,
            color: r.color,
            start: s,
            end: s + dur(r.ts, r.te) * 60000,
            bn: r.bn,
            bl: r.bl,
            note: r.note,
            bars: (r.bars || []).slice(),
            rid: r.id,
            kind: r.kind,
            group: r.group,
            tol: r.tol,
            sleep: r.sleep,
          };
        }
        // ساختن تسک‌ها برای ۱۸۰ روز آینده (بدون تکرار)
        function gen(r) {
          var hz = add(new Date(), 180),
            u = r.until ? pk(r.until) : hz;
          if (u > hz) u = hz;
          var have = {};
          tasks.forEach(function (t) {
            if (t.rid === r.id) have[t.id] = 1;
          });
          for (var d = pk(r.from); d <= u; d = add(d, 1)) {
            var k = key(d);
            if (!r.days[wd(d)] || r.ex.indexOf(k) >= 0) continue;
            var id =
              r.id * 4096 +
              (Math.floor(
                Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5,
              ) %
                4096);
            if (!have[id]) tasks.push(inst(r, d, id));
          }
        }

        // ── نمایش: کارت ماه، نمای ماه و رندر کل صفحه ──
        function mcard(m) {
          var s = mstart(Y, m),
            n = mlen(Y, m),
            c = SEAS[Math.floor((m - 1) / 3)];
          var h =
            '<section class="mc" style="--c:' +
            c +
            '"><h3 data-m="' +
            m +
            '"><b>' +
            MN[m - 1] +
            "</b><small>" +
            gname(s, add(s, n - 1)) +
            '</small></h3><div class="g">' +
            WD.map(function (w) {
              return '<b class="wh">' + w + "</b>";
            }).join("");
          for (var i = 0; i < wd(s); i++) h += "<i></i>";
          for (var d = 1; d <= n; d++) {
            var dt = add(s, d - 1),
              k = key(dt),
              ts = map[k] || [];
            h +=
              '<button class="d' +
              (wd(dt) === 6 ? " fr" : "") +
              (k === today ? " td" : "") +
              '" data-d="' +
              k +
              '">' +
              fa(d) +
              (ts.length
                ? "<u>" +
                  ts
                    .slice(0, 3)
                    .map(function (t) {
                      return '<s style="background:' + t.color + '"></s>';
                    })
                    .join("") +
                  "</u>"
                : "") +
              "</button>";
          }
          return h + "</div></section>";
        }
        // نمای بزرگ یک ماه
        function monthView() {
          var s = mstart(Y, M),
            n = mlen(Y, M),
            h =
              '<div class="mv" style="--c:' +
              SEAS[Math.floor((M - 1) / 3)] +
              '"><div class="g">' +
              WD.map(function (w) {
                return '<b class="wh">' + w + "</b>";
              }).join("");
          for (var i = 0; i < wd(s); i++) h += "<i></i>";
          for (var d = 1; d <= n; d++) {
            var dt = add(s, d - 1),
              k = key(dt),
              ts = map[k] || [];
            h +=
              '<div class="cell' +
              (wd(dt) === 6 ? " fr" : "") +
              (k === today ? " td" : "") +
              '" data-d="' +
              k +
              '"><span class="dn">' +
              fa(d) +
              "</span>" +
              ts
                .slice(0, 3)
                .map(function (t) {
                  return (
                    '<div class="chip" style="--tc:' +
                    t.color +
                    '">' +
                    tm(t.start) +
                    " " +
                    esc(t.label) +
                    "</div>"
                  );
                })
                .join("") +
              (ts.length > 3
                ? "<em>+" + fa(ts.length - 3) + " مورد دیگر</em>"
                : "") +
              "</div>";
          }
          return h + "</div></div>";
        }
        // رندر نمای سال یا ماه
        function render() {
          map = {};
          tasks.forEach(function (t) {
            (map[t.day] = map[t.day] || []).push(t);
          });
          for (var k in map)
            map[k].sort(function (a, b) {
              return a.start - b.start;
            });
          var h = "";
          if (!M) {
            h = '<div class="yr">';
            for (var m = 1; m <= 12; m++) h += mcard(m);
            h += "</div>";
          } else h = monthView();
          $("main").innerHTML = h;
          ZK.mount($("bars"), bst(), Date.now(), ["bar"]);
          $("ttl").textContent = M ? MN[M - 1] + " " + fa(Y) : "سال " + fa(Y);
          $("bk").hidden = !M;
        }

        // ردیف یک تسک در لیست روز
        function row(t) {
          var r = t.rid;
          return (
            '<div class="tr"><i style="background:' +
            t.color +
            '"></i><div class="ti"><b>' +
            esc(t.label) +
            "</b><small>" +
            (t.kind === "event" ? "رویداد · " : t.kind === "habit" ? (t.sleep ? "خواب · " : "عادت · ") : "") +
            tm(t.start) +
            " – " +
            tm(t.end) +
            (t.bn && t.bl
              ? " · " + fa(t.bn) + "×" + fa(t.bl) + " د استراحت"
              : "") +
            (r ? " · 🔁 تکرارشونده" : "") +
            "</small>" +
            (t.note ? "<p>" + esc(t.note) + "</p>" : "") +
            '</div><button data-ed="' +
            t.id +
            '">ویرایش</button><button data-dl="' +
            t.id +
            '">' +
            (r ? "حذف این روز" : "حذف") +
            "</button>" +
            (r ? '<button data-dr="' + r + '">حذف کل تکرار</button>' : "") +
            "</div>"
          );
        }
        /* ───── یک باکس برای همه‌ی نوع‌ها ─────
           منطقِ نوع/فیلد/اعتبارسنجی در ZK.* است تا در node هم تست‌پذیر باشد؛
           اینجا فقط DOM و مسیرِ ذخیره‌سازی را می‌بندد. */
        function isFlex(k) {
          return ZK.isFlexKind(k);
        }
        /* id تسکِ در حال ویرایش، یا id قاعده‌ی منعطف؛ هر دو null = مورد جدید */
        function editTarget() {
          if (counterEdit != null)
            return (
              counters.filter(function (x) {
                return x.id === counterEdit;
              })[0] || {}
            );
          if (flexEdit != null)
            return (
              flexLive().filter(function (x) {
                return x.id === flexEdit;
              })[0] || {}
            );
          if (editId != null)
            return (
              tasks.filter(function (x) {
                return x.id === editId;
              })[0] || {}
            );
          return {};
        }
        function kindOf(t) {
          return ZK.kindOf(t);
        }
        // روزهای هفته‌ی انتخاب‌شده در فرم
        function daysOn() {
          var d = [0, 0, 0, 0, 0, 0, 0];
          Array.prototype.forEach.call(
            document.querySelectorAll("#xD .wb.on"),
            function (x) {
              d[+x.getAttribute("data-w")] = 1;
            },
          );
          return d;
        }
        // نوارهای تیک‌خورده در فرم
        function barsOn() {
          return Array.prototype.map.call(
            document.querySelectorAll(".bc.on"),
            function (x) {
              return +x.getAttribute("data-bc");
            },
          );
        }
        var counterEdit = null;
        // «۲۱ مهر ۱۴۰۵ تا ۲۷ مهر ۱۴۰۵ · ۷ روز»
        function ctrHint(a, b) {
          if (!a || !b || b < a) return "";
          var f = function (k) {
              var p = jp(pk(k));
              return fa(p.day) + " " + MN[p.month - 1] + " " + fa(p.year);
            },
            n = Math.round((pk(b) - pk(a)) / 864e5) + 1;
          return f(a) + " تا " + f(b) + " · " + fa(n) + " روز";
        }
        // یک ردیفِ زیرمتریک در فرم؛ id فقط برای زیرمتریک‌های قبلی هست تا مقدارهای ثبت‌شده‌شان گم نشه
        function subRow(m) {
          m = m || {};
          return (
            '<div class="sbrow" data-id="' + esc(m.id || "") + '">' +
            '<input class="sbn" placeholder="اسم (مثلاً پلانک)" value="' + esc(m.name || "") + '">' +
            '<input class="sbu" placeholder="واحد (مثلاً دقیقه)" value="' + esc(m.unit || "") + '">' +
            '<button type="button" class="sbx" title="حذف این زیرمتریک">✕</button></div>'
          );
        }
        function readSubs() {
          var out = [], seen = {};
          Array.prototype.forEach.call(document.querySelectorAll("#sbList .sbrow"), function (r, i) {
            var nm = r.querySelector(".sbn").value.trim(), id = r.getAttribute("data-id");
            if (!nm) return;
            if (!id || seen[id]) id = "s" + Date.now().toString(36) + i;
            seen[id] = 1;
            out.push({ id: id, name: nm, unit: r.querySelector(".sbu").value.trim() });
          });
          return out;
        }
        // ساختن HTMLِ فرم (همه‌ی نوع‌ها)
        function form() {
          var t = editTarget(),
            k = kindOf(t),
            F = ZK.kindFields(k),
            hid = function (on) {
              return on ? "" : " hidden";
            };
          return (
            '<div class="fm"><h3>' +
            (t.id ? "ویرایش" : "جدید") +
            '</h3><input id="fL" placeholder="اسم" value="' +
            esc(t.label || "") +
            '"><textarea id="fN" rows="2" placeholder="جزئیات (اختیاری)">' +
            esc(t.note || "") +
            "</textarea>" +
            /* نوع: تنها جایی که بقیه‌ی فیلدها از آن پیروی می‌کنند */
            '<div class="r2"><label>نوع<select id="fK">' +
            ZK.KINDS.map(function (x) {
              return (
                '<option value="' +
                x[0] +
                '"' +
                (k === x[0] ? " selected" : "") +
                ">" +
                x[1] +
                "</option>"
              );
            }).join("") +
            '</select></label><label>گروه (خالی = هم‌نام)<input id="fG" list="fgl" value="' +
            esc(t.group || "") +
            '"><datalist id="fgl">' +
            ((window.__ZK && window.__ZK.groups) || [])
              .map(function (g) {
                return '<option value="' + esc(g.n) + '">';
              })
              .join("") +
            "</datalist></label></div>" +
            /* ساعت‌دارها: از/تا */
            '<div class="r2" id="gTime"' +
            hid(F.time) +
            '><label>از<input id="fS" type="time" value="' +
            (t.start ? rt(t.start) : "") +
            '"></label><label>تا (قبل از شروع = فردا)<input id="fE" type="time" value="' +
            (t.end ? rt(t.end) : "") +
            '"></label></div>' +
            /* بلوک منعطف: تعداد × طول */
            '<div class="r2" id="gBlk"' +
            hid(F.blk) +
            '><label>تعداد بلوک<input id="fC" type="number" min="1" value="' +
            (t.count || 2) +
            '"></label><label>طول هر بلوک (دقیقه)<input id="fLen" type="number" min="1" value="' +
            (t.len || 90) +
            '"></label></div>' +
            /* استراحتِ مجاز: تسک و بلوک منعطف */
            '<div class="r2" id="gBrk"' +
            hid(F.brk) +
            '><label>تعداد استراحتِ مجاز<input id="fBn" type="number" min="0" value="' +
            (t.bn || 0) +
            '"></label><label>دقیقه‌ی هر استراحت<input id="fBl" type="number" min="0" value="' +
            (t.bl || 0) +
            '"></label></div>' +
            /* عادت ثابت: تلورانس و خواب */
            '<div class="r2" id="gHab"' +
            hid(F.hab) +
            '><label>تلورانس عادت (دقیقه)<input id="fT" type="number" min="0" value="' +
            (t.tol == null ? 30 : t.tol) +
            '"></label><label class="ck"><input type="checkbox" id="fZ"' +
            (t.sleep ? " checked" : "") +
            "> این عادت خوابه</label></div>" +
            /* یادآور «ترجیحاً قبل از»: فقط نوع‌های منعطف */
            '<div class="r2" id="gBy"' +
            hid(F.by) +
            '><label>ترجیحاً قبل از (اختیاری)<input id="fBy" type="time" value="' +
            esc(t.by || "") +
            '"></label><span></span></div>' +
            /* زیرمتریکِ عادت منعطف: هر بار که تیک می‌زنی، مقدارشان را وارد می‌کنی (برای نمودار تحلیل) */
            '<div id="gSub"' +
            hid(k === "fhabit") +
            '><small class="muted">زیرمتریک‌ها (اختیاری): چیزهایی که بعد از تیک‌زدن اندازه می‌گیری، مثلاً «پلانک» با واحد «دقیقه»</small>' +
            '<div id="sbList">' +
            ZK.habitSubs(t).map(subRow).join("") +
            '</div><button type="button" id="sbAdd">＋ زیرمتریک</button></div>' +
            /* تسک غیرزمانی: واحد، هدف عددی و بازه‌ی تاریخ (خودت تعیین می‌کنی) */
            '<div id="gCtr"' +
            hid(F.ctr) +
            '><div class="r2"><label>واحد (مثلاً صفحه)<input id="fU" value="' +
            esc(t.unit || "") +
            '"></label><label>هدف کل بازه<input id="fTg" type="number" min="1" step="any" value="' +
            (t.target || "") +
            '"></label></div><div class="r2"><label>از تاریخ<input id="fDf" type="date" value="' +
            esc(t.from || sel) +
            '"></label><label>تا تاریخ<input id="fDu" type="date" value="' +
            esc(t.until || key(add(pk(sel), 6))) +
            '"></label></div><small id="fCh" class="muted">' +
            ctrHint(t.from || sel, t.until || key(add(pk(sel), 6))) +
            "</small></div>" +
            '<div class="sw">' +
            ZK.swatches(fcol) +
            "</div>" +
            (bars.length
              ? '<div class="bcs">' +
                bars
                  .map(function (b) {
                    return (
                      '<button type="button" class="bc' +
                      ((t.bars || []).indexOf(b.id) >= 0 ? " on" : "") +
                      '" data-bc="' +
                      b.id +
                      '">' +
                      esc(b.name) +
                      "</button>"
                    );
                  })
                  .join("") +
                "</div>"
              : "") +
            /* روزهای هفته: برای تکرارِ تسک‌ها، و برای نوع‌های منعطف (تعیین‌کننده‌ی فعال‌بودن) */
            '<label class="ck" id="gRep"' +
            hid(!F.ctr) +
            '><input type="checkbox" id="fR"' +
            (F.wk ? (t.rid ? " checked" : "") : " checked") +
            (F.wk ? "" : " disabled") +
            "> روزهای هفته‌ی فعال</label>" +
            '<div id="ro"' +
            hid(!F.ctr) +
            '><div class="wds" id="xD">' +
            WD.map(function (w, i) {
              var d = t.days || null;
              return (
                '<button type="button" class="wb' +
                ((d && d[i]) || (!d && i < 5) ? " on" : "") +
                '" data-w="' +
                i +
                '">' +
                w +
                "</button>"
              );
            }).join("") +
            '</div><label id="gWk"' +
            hid(F.wk) +
            '>چند هفته‌ی متوالی؟ (خالی = بی‌پایان؛ فقط تسک)<input id="fW" type="number" min="1" max="200"></label></div>' +
            '<div class="acts"><button class="pri" data-a="save">ذخیره</button>' +
            (t.id ? '<button data-a="cancel">انصراف</button>' : "") +
            "</div></div>"
          );
        }
        /* یک ردیف برای قاعده‌ی منعطف، با همان ظاهرِ ردیفِ تسک‌ها تا باکس یکدست بماند */
        function flexRow(f) {
          var fx = ZK.flexFor({ flex: flex }, sel).filter(function (x) {
              return x.id === f.id;
            })[0],
            on = !!fx;
          return (
            '<div class="tr' +
            (on ? "" : " off") +
            '"><i style="background:' +
            f.color +
            '"></i><div class="ti"><b>' +
            esc(f.label) +
            "</b><small>" +
            flexDesc(f) +
            "</small>" +
            (f.note ? "<p>" + esc(f.note) + "</p>" : "") +
            '</div><button data-fe="' +
            f.id +
            '">ویرایش</button><button data-fd="' +
            f.id +
            '">حذف</button></div>'
          );
        }
        // ردیف یک تسک غیرزمانی (پیشرفت کل بازه کنار اسم)
        function counterRow(c) {
          var I = ZK.counterInfo({ counters: counters, counts: counts }, c, sel);
          return (
            '<div class="tr"><i style="background:' +
            c.color +
            '"></i><div class="ti"><b>' +
            esc(c.label) +
            "</b><small>غیرزمانی · " +
            ZK.num(I.total) +
            " از " +
            ZK.num(c.target) +
            " " +
            esc(c.unit || "") +
            " · " +
            ctrHint(c.from, c.until) +
            "</small>" +
            (c.note ? "<p>" + esc(c.note) + "</p>" : "") +
            '</div><button data-ce="' +
            c.id +
            '">ویرایش</button><button data-cd="' +
            c.id +
            '">حذف</button></div>'
          );
        }
        // پنجره‌ی یک روز: لیست آیتم‌ها و فرم
        function sheet() {
          var d = pk(sel),
            p = jp(d),
            ts = map[sel] || [],
            fl = ZK.flexFor({ flex: flex }, sel),
            cl = ZK.counterFor({ counters: counters }, sel),
            rows = ts.map(row).concat(fl.map(flexRow), cl.map(counterRow));
          $("sheet").innerHTML =
            '<div class="sh"><h2>' +
            WN[wd(d)] +
            " " +
            fa(p.day) +
            " " +
            MN[p.month - 1] +
            " " +
            fa(p.year) +
            "</h2><small>" +
            d.toLocaleDateString("en", {
              day: "numeric",
              month: "long",
              year: "numeric",
            }) +
            '</small><button class="x" data-a="close">×</button></div>' +
            (rows.length
              ? rows.join("")
              : '<div class="empty">تسکی برای این روز نیست.</div>') +
            form();
        }
        // باز کردن روز k
        function open(k) {
          sel = k;
          editId = null;
          flexEdit = null;
          counterEdit = null;
          fcol = COL[0];
          sheet();
          $("modal").hidden = false;
        }
        /* «نوع» مقصد ذخیره‌سازی را تعیین می‌کند: fblock/fhabit → flex[]، بقیه → tasks[]/rules[] */
        function saveForm() {
          var kd = $("fK").value,
            lb = $("fL").value.trim(),
            nt = $("fN").value.trim(),
            gp = $("fG").value.trim(),
            bn = Math.max(0, Math.floor(+$("fBn").value || 0)),
            bl = Math.max(0, Math.floor(+$("fBl").value || 0)),
            days = daysOn(),
            err;
          if (kd === "counter") return saveCounterFrom(lb, nt);
          if (isFlex(kd))
            return saveFlexFrom(kd, lb, nt, gp, bn, bl, days);
          var sv = $("fS").value,
            ev = $("fE").value,
            tl = Math.max(0, Math.floor(+$("fT").value || 0)),
            sl = $("fZ").checked;
          if (kd !== "task") {
            bn = 0;
            bl = 0;
          }
          err = ZK.kindCheck(kd, {
            label: lb,
            start: sv,
            end: ev,
            bn: bn,
            bl: bl,
          });
          if (err) return alert(err);
          var du = ZK.durMin(sv, ev);
          var f = {
              label: lb,
              kind: kd,
              group: gp,
              tol: tl,
              sleep: kd === "habit" && sl,
              note: nt,
              color: fcol,
              bn: bn,
              bl: bl,
              bars: barsOn(),
            },
            d0 = pk(sel);
          if (editId) {
            var t = tasks.filter(function (x) {
              return x.id === editId;
            })[0];
            Object.assign(t, f);
            t.start = at(pk(t.day), sv);
            t.end = t.start + du * 60000;
            if (t.rid) {
              var r0 = rules.filter(function (x) {
                return x.id === t.rid;
              })[0];
              if (r0) r0.ex.push(t.day);
              delete t.rid;
            }
            editId = null;
          } else if ($("fR").checked) {
            var days = daysOn();
            if (!days.some(Boolean))
              return alert("حداقل یه روز هفته رو انتخاب کن.");
            var w = parseInt($("fW").value, 10),
              r = Object.assign(
                {
                  id: Math.floor(Date.now() / 1000),
                  ts: sv,
                  te: ev,
                  days: days,
                  from: sel,
                  until: w > 0 ? key(add(add(d0, -wd(d0)), 7 * w - 1)) : null,
                  ex: [],
                },
                f,
              );
            rules.push(r);
            gen(r);
          } else
            tasks.push(
              Object.assign(
                {
                  id: Date.now(),
                  day: sel,
                  start: at(d0, sv),
                  end: at(d0, sv) + du * 60000,
                },
                f,
              ),
            );
          save();
          render();
          sheet();
        }
        /* بلوک/عادت منعطف از همان باکس ذخیره می‌شود: id ثابت می‌ماند و نسخه‌گذاری
           (until روی نسخه‌ی قبلی) تاریخچه و استریک را حفظ می‌کند. */
        function saveFlexFrom(kd, lb, nt, gp, bn, bl, days) {
          var td = key(new Date()),
            f,
            cur,
            err;
          f = {
            label: lb,
            type: kd === "fhabit" ? "habit" : "block",
            color: fcol,
            days: days,
            by: $("fBy").value || "",
            note: nt,
            group: "",
            count: 1,
            len: 0,
            bn: bn,
            bl: bl,
          };
          if (kd === "fhabit") f.subs = readSubs();
          if (kd === "fblock") {
            f.count = Math.floor(+$("fC").value || 0);
            f.len = Math.floor(+$("fLen").value || 0);
            f.group = gp;
          }
          err = ZK.kindCheck(kd, f);
          if (err) return alert(err);
          if (flexEdit != null) {
            cur = flexLive().filter(function (x) {
              return x.id === flexEdit;
            })[0];
            if (cur) {
              if ((cur.from || "") >= td) Object.assign(cur, f);
              else {
                cur.until = key(add(pk(td), -1));
                flex.push(
                  Object.assign({ id: cur.id, from: td, until: null }, f),
                );
              }
            }
            flexEdit = null;
          } else
            flex.push(
              Object.assign({ id: Date.now(), from: td, until: null }, f),
            );
          saveFlex();
          render();
          sheet();
        }

        /* ───── تسک غیرزمانی: تعریف در counters[]، مقدارهای روزانه در counts{} ───── */
        function saveCounters(withCounts) {
          var body = { counters: counters };
          if (withCounts) body.counts = counts;
          ZK.put("/api/tasks", body).catch(function () {
            alert("ذخیره نشد؛ سرویس زمان خالص در حال اجراست؟");
          });
        }
        function saveCounterFrom(lb, nt) {
          var c = {
              type: "counter",
              label: lb,
              note: nt,
              unit: $("fU").value.trim(),
              target: +$("fTg").value || 0,
              from: $("fDf").value,
              until: $("fDu").value,
              color: fcol,
            },
            err = ZK.kindCheck("counter", c);
          if (err) return alert(err);
          if (counterEdit != null) {
            var cur = counters.filter(function (x) {
              return x.id === counterEdit;
            })[0];
            if (cur) Object.assign(cur, c);
            counterEdit = null;
          } else counters.push(Object.assign({ id: Date.now() }, c));
          saveCounters(false);
          render();
          sheet();
        }
        function delCounter(id) {
          if (
            !confirm(
              "این تسک غیرزمانی و همه‌ی مقدارهای ثبت‌شده‌اش حذف بشه؟",
            )
          )
            return;
          counters = counters.filter(function (x) {
            return x.id !== id;
          });
          var pre = id + "|";
          Object.keys(counts).forEach(function (k) {
            if (k.indexOf(pre) === 0) delete counts[k];
          });
          if (counterEdit === id) counterEdit = null;
          saveCounters(true);
          sheet();
        }
        // حذف تسک (فقط همین روز)
        function delTask(id) {
          var t = tasks.filter(function (x) {
            return x.id === id;
          })[0];
          if (!t) return;
          if (t.rid) {
            var r = rules.filter(function (x) {
              return x.id === t.rid;
            })[0];
            if (r) r.ex.push(t.day);
          }
          tasks = tasks.filter(function (x) {
            return x.id !== id;
          });
          save();
          render();
          sheet();
        }
        // حذف تکرار از امروز به بعد (سابقه می‌ماند)
        function delRule(rid) {
          if (
            !confirm(
              "کل این تکرار از امروز به بعد حذف بشه؟ سابقه‌ی روزهای گذشته می‌مونه.",
            )
          )
            return;
          rules = rules.filter(function (x) {
            return x.id !== rid;
          });
          tasks = tasks.filter(function (x) {
            return x.rid !== rid || x.day < today;
          });
          save();
          render();
          sheet();
        }
        /* ───── بلوک‌ها و عادت‌های منعطف: بدون ساعت، فقط «چند بلوک چند دقیقه‌ای» یا «یه کار در روز» ─────
           هر قاعده id ثابت داره. ویرایش، نسخه‌ی قبلی رو تا دیروز می‌بنده و نسخه‌ی تازه از امروز می‌سازه
           تا تاریخچه و استریک عوض نشن؛ حذف هم فقط از امروز به بعد اثر داره. */
        var flexEdit = null;
        // ذخیره‌ی قاعده‌های منعطف روی سرور
        function saveFlex() {
          ZK.put("/api/tasks", { flex: flex }).catch(function () {
            alert("ذخیره نشد؛ سرویس زمان خالص در حال اجراست؟");
          });
        }
        // قاعده‌های منعطفِ در حالِ اعتبار (جدیدترین نسخه‌ی هر id)
        function flexLive() {
          var td = key(new Date()),
            best = {};
          flex.forEach(function (f) {
            if (f.until && f.until < td) return;
            if (!best[f.id] || (f.from || "") >= (best[f.id].from || "")) best[f.id] = f;
          });
          return Object.keys(best).map(function (k) { return best[k]; });
        }
        // توضیح کوتاه یک قاعده‌ی منعطف
        function flexDesc(f) {
          var ds = WD.filter(function (w, i) { return f.days && f.days[i]; });
          return (
            (f.type === "habit" ? "عادت · یه بار در روز" : "بلوک · <bdi dir=\"ltr\">" + fa(f.count) + "×" + fa(f.len) + "</bdi> دقیقه · " + esc(f.group || f.label)) +
            " · " + (ds.length === 7 ? "هر روز" : ds.join(" ")) +
            (f.by ? " · ترجیحاً قبل از " + fa(f.by) : "") +
            (ZK.habitSubs(f).length ? " · " + ZK.habitSubs(f).map(function (m) { return esc(m.name); }).join("، ") : "")
          );
        }
        // پایان‌دادن به یک قاعده‌ی منعطف از امروز
        function delFlex(id) {
          if (!confirm("این مورد از امروز به بعد حذف بشه؟ سابقه‌ی روزهای گذشته می‌مونه.")) return;
          var td = key(new Date()),
            y = key(add(pk(td), -1));
          flex = flex.filter(function (x) { return x.id !== id || (x.from || "") < td; });
          flex.forEach(function (x) {
            if (x.id === id && (!x.until || x.until >= td)) x.until = y;
          });
          if (flexEdit === id) flexEdit = null;
          saveFlex();
          sheet();
        }
        // پنجره‌ی نوارهای اختصاصی
        function barsSheet() {
          $("sheet").innerHTML =
            '<div class="sh"><h2>نوارهای پیشرفت</h2><small>هر تسک رو موقع ساخت یا ویرایش به یه یا چند نوار وصل کن.</small><button class="x" data-a="close">×</button></div>' +
            (bars.length
              ? bars
                  .map(function (b) {
                    return (
                      '<div class="tr"><i style="background:' +
                      b.color +
                      '"></i><div class="ti"><b>' +
                      esc(b.name) +
                      "</b><small>" +
                      ZK.RN[b.range || "week"] +
                      '</small></div><button data-bs="' +
                      b.id +
                      '">' +
                      (b.show === false ? "نمایش" : "مخفی") +
                      '</button><button data-bd="' +
                      b.id +
                      '">حذف</button></div>'
                    );
                  })
                  .join("")
              : '<div class="empty">هنوز نواری نساختی.</div>') +
            '<div class="fm"><h3>نوار جدید</h3><input id="bN" placeholder="اسم نوار، مثلاً زیست این هفته"><label class="ck">بازه<select id="bR">' +
            Object.keys(ZK.RN)
              .map(function (k) {
                return (
                  '<option value="' +
                  k +
                  '"' +
                  (k === "week" ? " selected" : "") +
                  ">" +
                  ZK.RN[k] +
                  "</option>"
                );
              })
              .join("") +
            '</select></label><div class="sw">' +
            ZK.swatches(fcol) +
            '</div><div class="acts"><button class="pri" data-a="badd">افزودن نوار</button></div></div>';
          $("modal").hidden = false;
        }
        // ساخت نوار اختصاصی جدید
        function addBar() {
          var n = $("bN").value.trim();
          if (!n) return alert("اسم نوار رو بنویس.");
          bars.push({
            id: Date.now(),
            name: n,
            color: fcol,
            range: $("bR").value,
            show: true,
          });
          save();
          render();
          barsSheet();
        }
        // رفتن به ماه یا سال قبل/بعد
        function go(n) {
          if (M) {
            M += n;
            if (M > 12) {
              M = 1;
              Y++;
            }
            if (M < 1) {
              M = 12;
              Y--;
            }
          } else Y += n;
          render();
        }

        document.addEventListener("click", function (e) {
          var t = e.target,
            b;
          if (t === $("modal")) {
            $("modal").hidden = true;
            return;
          }
          if ((b = t.closest("[data-a]"))) {
            var a = b.getAttribute("data-a");
            if (a === "close") $("modal").hidden = true;
            else if (a === "save") saveForm();
            else if (a === "cancel") {
              editId = null;
              flexEdit = null;
              counterEdit = null;
              sheet();
            } else if (a === "badd") addBar();
            return;
          }
          if ((b = t.closest(".s"))) {
            fcol = b.getAttribute("data-c");
            Array.prototype.forEach.call(
              document.querySelectorAll(".s"),
              function (x) {
                x.classList.toggle("on", x === b);
              },
            );
            return;
          }
          if ((b = t.closest(".bc"))) {
            b.classList.toggle("on");
            return;
          }
          if ((b = t.closest("[data-bd]"))) {
            var bid = +b.getAttribute("data-bd");
            bars = bars.filter(function (x) {
              return x.id !== bid;
            });
            tasks.concat(rules).forEach(function (x) {
              if (x.bars)
                x.bars = x.bars.filter(function (y) {
                  return y !== bid;
                });
            });
            save();
            render();
            barsSheet();
            return;
          }
          if ((b = t.closest("[data-bs]"))) {
            var bb = bars.filter(function (x) {
              return x.id === +b.getAttribute("data-bs");
            })[0];
            bb.show = bb.show === false;
            save();
            render();
            barsSheet();
            return;
          }
          if ((b = t.closest(".wb"))) {
            b.classList.toggle("on");
            return;
          }
          if ((b = t.closest("[data-ce]"))) {
            counterEdit = +b.getAttribute("data-ce");
            editId = null;
            flexEdit = null;
            var ce = counters.filter(function (x) {
              return x.id === counterEdit;
            })[0];
            if (ce) fcol = ce.color;
            sheet();
            return;
          }
          if ((b = t.closest("[data-cd]"))) {
            delCounter(+b.getAttribute("data-cd"));
            return;
          }
          if ((b = t.closest("[data-ed]"))) {
            counterEdit = null;
            editId = +b.getAttribute("data-ed");
            var tk = tasks.filter(function (x) {
              return x.id === editId;
            })[0];
            fcol = tk.color;
            sheet();
            return;
          }
          if ((b = t.closest("[data-dl]"))) {
            delTask(+b.getAttribute("data-dl"));
            return;
          }
          if ((b = t.closest("[data-dr]"))) {
            delRule(+b.getAttribute("data-dr"));
            return;
          }
          /* نوعِ منعطف از لیستِ باکسِ روز ویرایش می‌شود؛ data-a="save" همان
             saveForm است که بر اساس fK مسیر درست را می‌گیرد. */
          if ((b = t.closest("[data-fe]"))) {
            flexEdit = +b.getAttribute("data-fe");
            counterEdit = null;
            editId = null;
            var fe = flexLive().filter(function (x) { return x.id === flexEdit; })[0];
            if (fe) fcol = fe.color;
            sheet();
            return;
          }
          if ((b = t.closest("[data-fd]"))) {
            delFlex(+b.getAttribute("data-fd"));
            return;
          }
          if ($("modal").hidden) {
            if ((b = t.closest("[data-d]"))) open(b.getAttribute("data-d"));
            else if ((b = t.closest("[data-m]"))) {
              M = +b.getAttribute("data-m");
              render();
            }
          }
        });
        /* تغییر «نوع» در باکس: فیلدهای مرتبط ظاهر/مخفی می‌شوند و برای نوع‌های
           منعطف، روزهای هفته همیشه لازم‌اند (تعیین‌کننده‌ی فعال‌بودن، نه تکرار). */
        document.addEventListener("change", function (e) {
          if (e.target.id !== "fK") return;
          var f = ZK.kindFields(e.target.value);
          $("gTime").hidden = !f.time;
          $("gBlk").hidden = !f.blk;
          $("gBrk").hidden = !f.brk;
          $("gHab").hidden = !f.hab;
          $("gBy").hidden = !f.by;
          $("gWk").hidden = !f.wk;
          $("gCtr").hidden = !f.ctr;
          $("gRep").hidden = f.ctr;
          $("ro").hidden = f.ctr;
          $("fR").disabled = !f.wk;
          if (!f.wk) $("fR").checked = true;
        });
        // زیرمتریکِ عادت: فقط برای «عادت منعطف» دیده می‌شود؛ افزودن و حذفِ ردیف
        document.addEventListener("change", function (e) {
          if (e.target.id === "fK" && $("gSub")) $("gSub").hidden = e.target.value !== "fhabit";
        });
        document.addEventListener("click", function (e) {
          if (e.target.id === "sbAdd") {
            $("sbList").insertAdjacentHTML("beforeend", subRow());
            $("sbList").lastChild.querySelector(".sbn").focus();
          } else if (e.target.classList && e.target.classList.contains("sbx")) {
            var r = e.target.closest(".sbrow");
            if (r) r.parentNode.removeChild(r);
          }
        });
        // پیش‌نمایش شمسیِ بازه‌ی تسک غیرزمانی
        document.addEventListener("input", function (e) {
          if (e.target.id !== "fDf" && e.target.id !== "fDu") return;
          $("fCh").textContent = ctrHint($("fDf").value, $("fDu").value);
        });
        document.addEventListener("change", function (e) {
          if (!e.target.classList.contains("cc")) return;
          fcol = e.target.value;
          Array.prototype.forEach.call(document.querySelectorAll(".zkc .s.on"), function (x) {
            x.classList.remove("on");
          });
        });
        document.addEventListener("keydown", function (e) {
          if (e.key === "Escape") $("modal").hidden = true;
        });
        $("pv").onclick = function () {
          go(-1);
        };
        $("nx").onclick = function () {
          go(1);
        };
        $("td").onclick = function () {
          var p = jp(new Date());
          Y = p.year;
          if (M) M = p.month;
          render();
        };
        $("bk").onclick = function () {
          M = 0;
          render();
        };
        $("bm").onclick = function () {
          fcol = COL[0];
          barsSheet();
        };
        var n0 = tasks.length;
        rules.forEach(gen);
        if (tasks.length !== n0) save();
        render();
        /* تغییرهای جای دیگه (صفحه‌ی تایمر، تب دیگه، CLI) بدون رفرش میاد؛ بدون این، ذخیره‌ی
           بعدیِ این صفحه نسخه‌ی قدیمی رو روی تغییرهای اون‌ها می‌نوشت */
        ZK.live(function (d) {
          ST = d;
          tasks = d.tasks || [];
          rules = d.rules || [];
          flex = d.flex || [];
          counters = d.counters || [];
          counts = d.counts || {};
          bars = d.bars || [];
          var n = tasks.length;
          rules.forEach(gen); // ids are deterministic, so this is idempotent
          if (tasks.length !== n) save();
          render();
        });
      })();
