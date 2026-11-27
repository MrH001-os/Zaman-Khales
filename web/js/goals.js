      (function () {
        var $ = function (i) {
            return document.getElementById(i);
          },
          ST = window.__ZK || {},
          own = function (a) { return (a || []).filter(function (g) { return g.deadline; }); },
          goals = own(ST.goals),
          ui = ST.ui || {},
          col = "#3d7fd1",
          esc = ZK.esc;
        // وضعیتِ لازم برای محاسبه‌ی نوارها
        function st() {
          return {
            segs: ST.segs || [],
            cur: ST.cur,
            sessions: ST.sessions || [],
            groups: ST.groups || [],
            tasks: ST.tasks || [],
            counts: ST.counts || {},
            bars: ST.bars || [],
            goals: goals,
            ui: ui,
          };
        }
        // ذخیره‌ی اهداف و تنظیمات نوارها روی سرور
        function save() {
          ZK.put("/api/tasks", { goals: goals, ui: ui })
            .catch(function () {
              alert("ذخیره نشد؛ سرویس زمان خالص در حال اجراست؟");
            });
        }
        // کشیدن پیش‌نمایش نوارها، نوارهای داخلی و فهرست اهداف ساده
        function draw() {
          ZK.mount($("bars"), st(), Date.now());
          $("bi").innerHTML = Object.keys(ZK.BI)
            .map(function (k) {
              var u = ui[k] || {};
              return (
                '<div class="bi"><input type="checkbox" data-k="' +
                k +
                '"' +
                (u.show === false ? "" : " checked") +
                '><input type="text" data-l="' +
                k +
                '" placeholder="' +
                ZK.BI[k][0] +
                '" value="' +
                esc(u.label || "") +
                '"></div>'
              );
            })
            .join("");
          $("gC").innerHTML = ZK.swatches(col);
          drawPlans();
        }
        $("pG").innerHTML =
          '<option value="">همه‌ی گروه‌ها</option>' +
          (ST.groups || [])
            .map(function (g) {
              return "<option>" + esc(g.n) + "</option>";
            })
            .join("");
        document.addEventListener("click", function (e) {
          var b;
          if ((b = e.target.closest("#gC .s"))) {
            col = b.getAttribute("data-c");
            draw();
            return;
          }
          if ((b = e.target.closest("[data-d]"))) {
            var id = +b.getAttribute("data-d"), gd = goalById(id);
            if (!confirm("«" + ((gd && gd.name) || "این هدف") + "» حذف بشه؟")) return;
            goals = goals.filter(function (g) {
              return g.id !== id;
            });
            save();
            draw();
          }
        });
        document.addEventListener("change", function (e) {
          if (e.target.classList.contains("cc")) {
            col = e.target.value;
            draw();
            return;
          }
          var k = e.target.getAttribute("data-k"),
            l = e.target.getAttribute("data-l");
          if (k) {
            (ui[k] = ui[k] || {}).show = e.target.checked;
            save();
            draw();
          }
          if (l) {
            (ui[l] = ui[l] || {}).label = e.target.value.trim();
            save();
            draw();
          }
        });
        /* ───── هدف با ددلاین ───── */
        function en(s) { /* ارقام فارسی ← لاتین */
          return String(s).replace(/[۰-۹]/g, function (d) { return "۰۱۲۳۴۵۶۷۸۹".indexOf(d); });
        }
        function parseSubs(txt) { /* «زیست 20» ← {name:"زیست", hours:20} */
          return en(txt).split("\n").map(function (l) {
            var m = l.trim().match(/^(.+?)\s+([\d.]+)$/);
            return m ? { name: m[1].trim(), hours: +m[2] } : null;
          }).filter(function (s) { return s && s.hours > 0; });
        }
        function jd(key) { var p = ZK.jp(new Date(key + "T12:00")); return ZK.fa(p.year + "/" + p.month + "/" + p.day); }
        /* برنامه‌ی هر هدفِ ددلاین‌دار: پیشرفت کل، زیرمتریک‌ها (ساعتی/عددی، با هدف یا فقط ثبت)، سهمیه‌ی امروز و عقب/جلو */
        var openAdd = {};
        function mrow(solo, m) {
          m = m || {};
          var time = m.type === "time";
          return '<div class="mr"><input class="mn" list="dlN" placeholder="اسم، مثلاً صفحه کتاب" value="' + esc(m.name || "") + '">' +
            '<select class="mt"><option value="count"' + (time ? "" : " selected") + '>عدد</option><option value="time"' + (time ? " selected" : "") + '>ساعت (از تایمر)</option></select>' +
            '<input class="mu" list="dlU" placeholder="واحد، مثلاً صفحه" value="' + esc(m.unit || "") + '"' + (time ? " hidden" : "") + '>' +
            '<input class="mg" type="number" min="0" step="any" placeholder="هدف (اختیاری)" value="' + (+m.target > 0 ? +m.target : "") + '">' +
            (solo ? "" : '<button type="button" class="mx" title="حذف این ردیف">✕</button>') + "</div>";
        }
        function readRows(box) {
          var out = [], seed = Date.now().toString(36);
          Array.prototype.forEach.call(box.querySelectorAll(".mr"), function (r, i) {
            var name = canonName(r.querySelector(".mn").value);
            if (!name) return;
            var time = r.querySelector(".mt").value === "time", tg = +en(r.querySelector(".mg").value);
            var m = { id: "m" + seed + i, name: name, type: time ? "time" : "count" };
            if (!time) m.unit = canonUnit(r.querySelector(".mu").value);
            if (tg > 0) m.target = tg;
            learn(m);
            out.push(m);
          });
          return out;
        }
        function goalById(id) { return goals.filter(function (g) { return String(g.id) === String(id); })[0]; }
        function toMetrics(g) { /* هدفِ قدیمی (فقط subjects) ← metrics، بدون تغییرِ رفتار */
          if (!Array.isArray(g.metrics)) g.metrics = ZK.goalMetrics(g).map(function (m) { return { id: m.id, name: m.name, type: "time", target: m.target }; });
        }
        function mRow(g, R) {
          var L = ZK.leadTxt(R), nt = ["امروز " + ZK.mv(R, R.today)];
          if (R.hasPick) nt.push("تعهد امروز " + ZK.mv(R, R.pick) + (R.slot ? " (" + ZK.slotName(R.slot) + ")" : ""));
          if (R.hasTarget && !R.done) { nt.push("سهمیه‌ی امروز " + ZK.mv(R, R.quota)); if (L.txt) nt.push(L.txt); }
          else if (R.done) nt.push("کامل شد ✓");
          return '<div class="pm' + (R.hasTarget ? "" : " log") + '"><div class="pm-h"><b>' + (R.type === "time" ? "◷ " : "# ") + esc(R.name) + "</b><span>" + esc(ZK.mtotal(R)) +
            '</span><button type="button" data-md="' + esc(g.id) + "|" + esc(R.id) + '" title="حذف زیرمتریک">✕</button></div>' +
            (R.hasTarget ? '<div class="pb"><i style="width:' + Math.round(R.frac * 100) + "%;background:" + g.color + '"></i></div>' : "") +
            '<div class="pm-s' + (L.behind ? " miss" : "") + '">' + nt.map(esc).join(" · ") + (R.hasTarget ? "" : " · فقط ثبت") + "</div></div>";
        }
        function drawPlans() {
          fillLists(); drawOpts(); fillTpl(); drawCopy(); drawHist();
          var ae = document.activeElement;
          if (ae && $("pl").contains(ae) && /^(INPUT|SELECT|TEXTAREA)$/.test(ae.tagName)) return; // وسطِ تایپ، فرم پاک نشه
          var now = Date.now(), tdk = ZK.key(new Date(now)), A = goals.filter(function (g) { return g.deadline; }),
            L = A.filter(function (g) { return !isOld(g, tdk); }), O = A.filter(function (g) { return isOld(g, tdk); });
          var cap = ZK.capacity(st(), ZK.key(new Date(now))), qs = 0;
          L.forEach(function (g) { qs += ZK.goalPlan(st(), g, now).subjects.reduce(function (n, s) { return n + (s.plan == null ? s.quota : s.plan); }, 0); });
          $("cap").textContent = L.length ? "ظرفیت امروز " + ZK.hm(cap) + " · مجموع سهمیه‌های ساعتی " + ZK.hm(qs) + (qs > cap ? " ⚠ بیشتر از ظرفیته" : "") : "";
          var h = L.length ? L.map(function (g) {
            var P = ZK.goalPlan(st(), g, now),
              stt = P.over ? "ددلاین گذشته" : P.ahead < -6e4 ? ZK.hm(-P.ahead) + " عقب" : P.ahead > 6e4 ? ZK.hm(P.ahead) + " جلو" : "طبق برنامه",
              F = ZK.forecast(P), body;
            if (P.isMetrics) {
              var M = P.metrics.slice().sort(function (a, b) { return (b.hasTarget ? 1 : 0) - (a.hasTarget ? 1 : 0); });
              body = M.map(function (R) { return mRow(g, R); }).join("") +
                '<details data-og="' + esc(g.id) + '"' + (openAdd[g.id] ? " open" : "") + "><summary>+ زیرمتریک جدید</summary>" + mrow(true) +
                '<button type="button" class="pri" data-ma="' + esc(g.id) + '">افزودن</button></details>';
              stt = (P.frac === null ? "فقط ثبت" : ZK.fa(Math.round(P.frac * 100)) + "٪ پیشرفت") + " · " + (P.over ? "ددلاین گذشته" : ZK.fa(P.left) + " روز مونده");
            } else {
              body = P.subjects.map(function (o) {
                return '<div class="sj"><span>' + esc(o.name || "کل") + "</span><span>" + ZK.hm(o.done) + " از " + ZK.hm(o.target) +
                  " · امروز " + ZK.hm(o.today) + " از " + ZK.hm(o.quota) + "</span></div>";
              }).join("") + '<details data-og="' + esc(g.id) + '"' + (openAdd[g.id] ? " open" : "") + "><summary>+ زیرمتریک جدید</summary>" + mrow(true) +
                '<button type="button" class="pri" data-ma="' + esc(g.id) + '">افزودن</button></details>';
            }
            return '<div class="pl"><header><i style="width:10px;height:30px;border-radius:5px;background:' + g.color + '"></i><div><b>' + esc(g.name) +
              "</b><br><small>تا " + jd(g.deadline) + " · " + (P.isMetrics ? stt : ZK.fa(P.left) + " روز مونده · " + stt) + "</small></div>" +
              '<button data-e="' + g.id + '">✎ ویرایش</button><button data-d="' + g.id + '">حذف</button></header>' +
              (F.lines.length ? '<p class="fc ' + F.tone + '">' + F.lines.map(esc).join("<br>") + "</p>" : "") + body + "</div>";
          }).join("") : '<p class="n">هدفِ فعالی با ددلاین نداری.</p>';
          h += oldHtml(O, now);
          if ($("pl")._h !== h) { $("pl")._h = h; $("pl").innerHTML = h; }
        }

        /* ───── لیست‌های کشوییِ اسم/واحد، ویرایش کامل، کپی دوره‌ی قبل ───── */
        function nk(s) { /* کلید مقایسه: ی/ک عربی، اعراب، نیم‌فاصله، فاصله و ارقام یکسان می‌شن */
          return en(s).replace(/[يى]/g, "ی").replace(/ك/g, "ک").replace(/[\u064B-\u065F\u0640\u200c\u200d\u200e\u200f\s]+/g, "").toLowerCase();
        }
        function opts() {
          var o = ui.opts;
          if (!o || typeof o !== "object") o = ui.opts = {};
          if (!Array.isArray(o.n)) o.n = [];
          if (!Array.isArray(o.u)) o.u = [];
          return o;
        }
        function known(name) {
          var k = nk(name);
          return k ? opts().n.filter(function (x) { return nk(x.n) === k; })[0] || null : null;
        }
        function canonName(s) { s = String(s || "").replace(/\s+/g, " ").trim(); var f = known(s); return f ? f.n : s; }
        function canonUnit(s) {
          s = String(s || "").replace(/\s+/g, " ").trim();
          var k = nk(s), f = opts().u.filter(function (x) { return nk(x) === k; })[0];
          return k && f ? f : s;
        }
        function learn(m) {
          if (!m || !m.name) return;
          var o = opts(), f = known(m.name), cnt = m.type !== "time";
          if (f) { f.t = cnt ? "count" : "time"; if (cnt && m.unit) f.u = m.unit; }
          else o.n.push({ n: m.name, t: cnt ? "count" : "time", u: cnt ? m.unit || "" : "" });
          if (cnt && m.unit && !o.u.some(function (x) { return nk(x) === nk(m.unit); })) o.u.push(m.unit);
        }
        function fillLists() {
          var o = opts(),
            a = o.n.map(function (x) { return '<option value="' + esc(x.n) + '">'; }).join(""),
            b = o.u.map(function (x) { return '<option value="' + esc(x) + '">'; }).join("");
          if ($("dlN")._h !== a) { $("dlN")._h = a; $("dlN").innerHTML = a; }
          if ($("dlU")._h !== b) { $("dlU")._h = b; $("dlU").innerHTML = b; }
        }
        function drawOpts() {
          var o = opts(),
            chip = function (txt, sm, attr, i) { return '<span>' + esc(txt) + (sm ? ' <small>' + esc(sm) + "</small>" : "") + '<button type="button" ' + attr + '="' + i + '" title="حذف از لیست (هدف‌های موجود عوض نمی‌شن)">✕</button></span>'; },
            h = '<p class="n">اسم‌ها</p><div class="ob">' + (o.n.map(function (x, i) { return chip(x.n, x.t === "time" ? "ساعت" : x.u || "عدد", "data-on", i); }).join("") || "<small>خالیه</small>") +
              '</div><p class="n">واحدها</p><div class="ob">' + (o.u.map(function (x, i) { return chip(x, "", "data-ou", i); }).join("") || "<small>خالیه</small>") + "</div>";
          if ($("omb")._h !== h) { $("omb")._h = h; $("omb").innerHTML = h; }
        }
        function fillTpl() {
          var sel = $("pT"),
            list = goals.filter(function (g) { return g.deadline; }).sort(function (a, b) { return a.deadline < b.deadline ? 1 : a.deadline > b.deadline ? -1 : 0; }),
            h = '<option value="">— از صفر —</option>' + list.map(function (g) { return '<option value="' + esc(g.id) + '">' + esc(g.name) + " · " + jd(g.deadline) + "</option>"; }).join("");
          if (sel._h !== h) {
            var v = sel.value;
            sel._h = h; sel.innerHTML = h;
            if (v && sel.querySelector('option[value="' + v + '"]')) sel.value = v;
          }
        }
        $("pT").onchange = function () {
          var g = goalById(this.value);
          if (!g) return;
          $("pM").innerHTML = (Array.isArray(g.metrics) ? g.metrics : ZK.goalMetrics(g)).map(function (m) { return mrow(false, m); }).join("");
        };
        /* انتخاب اسمِ شناخته‌شده، نوع و واحدش رو پر می‌کنه؛ املا به اسم/واحد ذخیره‌شده گرد می‌شه */
        function applyType(r) {
          var t = r.querySelector(".mt").value === "time", u = r.querySelector(".mu"), sb = r.querySelector(".ms");
          if (u) u.hidden = t;
          if (sb) sb.hidden = !t;
        }
        document.addEventListener("change", function (e) {
          var t = e.target, r = t.closest && t.closest(".mr, .er");
          if (t.id === "cpS") { cpStart = t.value; return; }
          if (t.hasAttribute && t.hasAttribute("data-cp")) { cpSel[t.getAttribute("data-cp")] = t.checked; return; }
          if (!r) return;
          if (t.classList.contains("mt")) applyType(r);
          else if (t.classList.contains("mn")) {
            t.value = canonName(t.value);
            var k = known(t.value);
            if (k) {
              r.querySelector(".mt").value = k.t;
              var u = r.querySelector(".mu");
              if (u && k.t !== "time" && k.u) u.value = k.u;
              applyType(r);
            }
          } else if (t.classList.contains("mu")) t.value = canonUnit(t.value);
        });

        /* ── ویرایش کامل یک هدف و همه‌ی زیرمتریک‌هاش ── */
        var eid = null, ecol = col;
        function erow(m) {
          m = m || { type: "count" };
          var time = m.type === "time";
          return '<div class="er" data-id="' + esc(m.id || "") + '"><input class="mn" list="dlN" placeholder="اسم" value="' + esc(m.name || "") + '">' +
            '<select class="mt"><option value="count"' + (time ? "" : " selected") + '>عدد</option><option value="time"' + (time ? " selected" : "") + '>ساعت (از تایمر)</option></select>' +
            '<input class="mu" list="dlU" placeholder="واحد" value="' + esc(m.unit || "") + '"' + (time ? " hidden" : "") + '>' +
            '<input class="ms" placeholder="برچسب جلسه (پیش‌فرض: همین اسم)" value="' + esc(m.sub || "") + '"' + (time ? "" : " hidden") + ">" +
            '<input class="mg" type="number" min="0" step="any" placeholder="هدف" value="' + (+m.target > 0 ? +m.target : "") + '">' +
            '<button type="button" class="ex" title="حذف این ردیف">✕</button></div>';
        }
        function openEdit(id) {
          var g = goalById(id);
          if (!g) return;
          eid = g.id; ecol = g.color || col;
          var ms = Array.isArray(g.metrics) ? g.metrics : ZK.goalMetrics(g),
            gs = (ST.groups || []).map(function (x) { return x.n; });
          if (g.group && gs.indexOf(g.group) < 0) gs.push(g.group);
          $("es").innerHTML = '<h2>ویرایش هدف</h2>' +
            '<div class="r"><label>اسم هدف<input id="eN" value="' + esc(g.name || "") + '"></label>' +
            '<label>گروه<select id="eG"><option value="">همه‌ی گروه‌ها</option>' + gs.map(function (n) { return "<option" + (n === g.group ? " selected" : "") + ">" + esc(n) + "</option>"; }).join("") + "</select></label></div>" +
            '<div class="r"><label>شروع<input id="eS" type="date" value="' + esc(g.start || "") + '"></label>' +
            '<label>ددلاین (آخرین روز)<input id="eD" type="date" value="' + esc(g.deadline || "") + '"></label></div>' +
            '<label style="font-size:13px;display:flex;gap:8px;align-items:center;margin-bottom:6px"><input type="checkbox" id="eV"' + (g.show === false ? "" : " checked") + "> نمایش روی صفحه‌ی اصلی</label>" +
            '<div id="eC">' + ZK.swatches(ecol) + "</div>" +
            '<div class="n" style="margin:10px 0 6px">زیرمتریک‌ها (همه قابل ویرایشن؛ ثبت‌های قبلی با همون ردیف می‌مونن)</div>' +
            '<div id="eM">' + ms.map(erow).join("") + "</div>" +
            '<button type="button" id="eAdd" style="margin-bottom:10px">+ زیرمتریک</button>' +
            '<p class="n">تغییر تاریخ شروع، ثبت‌های بیرونِ بازه رو از محاسبه خارج می‌کنه ولی پاکشون نمی‌کنه. متریکِ «ساعت» با برچسبِ جلسه حساب می‌شه؛ اگه اسمش رو عوض کنی و می‌خوای ساعت‌های قبلی بمونن، توی «برچسب جلسه» اسم قبلی رو بنویس.</p>' +
            '<div style="display:flex;gap:8px"><button class="pri" id="eSave" style="flex:1">ذخیره</button><button type="button" id="eCancel">انصراف</button></div>';
          $("em").hidden = false;
        }
        function closeEdit() { $("em").hidden = true; $("es").innerHTML = ""; eid = null; }
        function readEdit(old) {
          var byId = {}, out = [], seen = {}, seed = Date.now().toString(36), rows = $("eM").querySelectorAll(".er");
          old.forEach(function (m) { byId[m.id] = m; });
          for (var i = 0; i < rows.length; i++) {
            var r = rows[i], name = canonName(r.querySelector(".mn").value);
            if (!name) continue;
            var k = nk(name);
            if (seen[k]) return { err: "اسمِ زیرمتریک «" + name + "» دوبار تکرار شده." };
            seen[k] = 1;
            var time = r.querySelector(".mt").value === "time", tg = +en(r.querySelector(".mg").value), id = r.getAttribute("data-id"),
              m = Object.assign({}, (id && byId[id]) || {}, { id: id || "m" + seed + i, name: name, type: time ? "time" : "count" });
            if (time) {
              delete m.unit;
              var sb = r.querySelector(".ms").value.replace(/\s+/g, " ").trim();
              if (sb) m.sub = sb; else delete m.sub;
            } else {
              m.unit = canonUnit(r.querySelector(".mu").value);
              if (!m.unit) delete m.unit;
              delete m.sub;
            }
            if (tg > 0) m.target = tg; else delete m.target;
            m._old = id && byId[id] ? byId[id] : null;
            out.push(m);
          }
          return { list: out };
        }
        function saveEdit() {
          var g = goalById(eid);
          if (!g) { closeEdit(); return alert("این هدف دیگه وجود نداره."); }
          var old = Array.isArray(g.metrics) ? g.metrics : ZK.goalMetrics(g),
            nm = $("eN").value.trim(), s0 = $("eS").value, d0 = $("eD").value;
          if (!nm) return alert("اسم هدف رو بنویس.");
          if (!s0 || !d0) return alert("تاریخ شروع و ددلاین رو انتخاب کن.");
          if (d0 < s0) return alert("ددلاین نباید قبل از شروع باشه.");
          var R = readEdit(old);
          if (R.err) return alert(R.err);
          if (!R.list.length) return alert("حداقل یک زیرمتریک لازمه.");
          var ren = R.list.filter(function (m) { var o = m._old; return o && o.type === "time" && m.type === "time" && nk(o.name) !== nk(m.name) && !m.sub && !o.sub; });
          if (ren.length && !confirm("اسمِ زیرمتریکِ ساعتیِ «" + ren[0]._old.name + "» عوض شده؛ ساعت‌های قبلیِ ثبت‌شده با برچسب قدیمی از این متریک جدا می‌شن.\nادامه بدم؟ (برای نگه‌داشتن‌شون، انصراف بزن و توی «برچسب جلسه» اسم قبلی رو بنویس)")) return;
          R.list.forEach(function (m) { delete m._old; });
          var was = g.show !== false, now = $("eV").checked;
          g.name = nm; g.group = $("eG").value; g.start = s0; g.deadline = d0; g.color = ecol; g.metrics = R.list; g.show = now;
          if (!was && now) g.keep = true;
          if (!now) delete g.keep;
          ZK.syncSubjects(g);
          R.list.forEach(learn);
          save(); closeEdit(); $("pl")._h = null; $("cp")._h = null; draw();
        }
        $("em").addEventListener("click", function (e) {
          var b, sw = e.target.closest(".s");
          if (e.target === $("em")) return closeEdit();
          if (sw) {
            ecol = sw.getAttribute("data-c");
            Array.prototype.forEach.call($("eC").querySelectorAll(".s"), function (x) { x.classList.toggle("on", x === sw); });
            e.stopPropagation();
            return;
          }
          if ((b = e.target.closest(".ex"))) {
            var r = b.closest(".er");
            if (r.parentNode.children.length > 1) r.remove();
            else Array.prototype.forEach.call(r.querySelectorAll("input"), function (i) { i.value = ""; });
            return;
          }
          if (e.target.id === "eAdd") { $("eM").insertAdjacentHTML("beforeend", erow()); return; }
          if (e.target.id === "eSave") return saveEdit();
          if (e.target.id === "eCancel") closeEdit();
        });
        $("em").addEventListener("change", function (e) { if (e.target.classList.contains("cc")) { ecol = e.target.value; e.stopPropagation(); } });
        document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !$("em").hidden) closeEdit(); });

        /* ── دوره‌های قبل و کپی برای دوره‌ی جدید ── */
        var cpSel = {}, cpStart = null, openOld = false;
        function isOld(g, tdk) { return g.deadline < tdk && g.show === false; }
        function oldHtml(O, now) {
          if (!O.length) return "";
          O = O.slice().sort(function (a, b) { return a.deadline < b.deadline ? 1 : a.deadline > b.deadline ? -1 : 0; });
          return '<details class="od" data-oo="1"' + (openOld ? " open" : "") + "><summary>دوره‌های قبل (" + ZK.fa(O.length) + ")</summary>" + O.map(function (g) {
            var end = new Date(g.deadline + "T23:59").getTime(), P = ZK.goalPlan(st(), g, Math.min(now, end)),
              lines = P.metrics.map(function (R) { return esc(R.name) + ": " + esc(ZK.mtotal(R)); }).join(" · ");
            return '<div class="pl old"><header><i style="width:10px;height:30px;border-radius:5px;background:' + g.color + '"></i><div><b>' + esc(g.name) + "</b><br><small>" +
              jd(g.start) + " تا " + jd(g.deadline) + (P.frac === null ? "" : " · " + ZK.fa(Math.round(P.frac * 100)) + "٪ پیشرفت") + "</small></div>" +
              '<button data-e="' + g.id + '">✎</button><button data-sh="' + g.id + '">نمایش</button><button data-d="' + g.id + '">حذف</button></header><span class="sm">' + lines + "</span></div>";
          }).join("") + "</details>";
        }
        document.addEventListener("toggle", function (e) { if (e.target.getAttribute && e.target.getAttribute("data-oo")) openOld = e.target.open; }, true);
        function cpList() {
          return goals.filter(function (g) { return g.deadline && !(g.next && goalById(g.next)); })
            .sort(function (a, b) { return a.deadline < b.deadline ? 1 : a.deadline > b.deadline ? -1 : 0; });
        }
        function spanDays(g) { return Math.max(1, Math.round((new Date(g.deadline + "T12:00") - new Date(g.start + "T12:00")) / 864e5) + 1); }
        function drawCopy() {
          var ae = document.activeElement;
          if (ae && ae.id === "cpS") return;
          var L = cpList(), tdk = ZK.key(new Date()), h;
          if (!L.length) h = '<p class="n">هنوز هدفی با ددلاین نساخته‌ای که کپی بشه.</p>';
          else {
            var maxD = L[0].deadline, thr = ZK.key(ZK.add(new Date(maxD + "T12:00"), -6)),
              def = ZK.key(ZK.add(new Date(maxD + "T12:00"), 1));
            if (def < tdk) def = tdk;
            h = '<div class="r"><label>شروع دوره‌ی جدید<input id="cpS" type="date" value="' + esc(cpStart || def) + '"></label></div>' +
              '<div style="margin-bottom:8px;display:flex;gap:6px"><button type="button" data-cpall="1">انتخاب همه</button><button type="button" data-cpall="0">هیچ‌کدام</button></div>' +
              L.map(function (g) {
                var on = cpSel[g.id] === undefined ? g.deadline >= thr : cpSel[g.id], n = (Array.isArray(g.metrics) ? g.metrics : ZK.goalMetrics(g)).length;
                return '<label class="cpr"><input type="checkbox" data-cp="' + g.id + '"' + (on ? " checked" : "") + '><i style="background:' + g.color + '"></i><div><b>' + esc(g.name) +
                  "</b><small>تا " + jd(g.deadline) + " · " + ZK.fa(spanDays(g)) + " روز · " + ZK.fa(n) + " زیرمتریک</small></div></label>";
              }).join("") + '<button type="button" class="pri" id="cpA" style="margin-top:10px">افزودن به دوره‌ی جدید</button>';
          }
          if ($("cp")._h !== h) { $("cp")._h = h; $("cp").innerHTML = h; }
        }
        function copyPrev() {
          var start = $("cpS") ? $("cpS").value : "", ids = [];
          if (!/^\d{4}-\d{2}-\d{2}$/.test(start)) return alert("تاریخ شروعِ دوره‌ی جدید رو انتخاب کن.");
          Array.prototype.forEach.call($("cp").querySelectorAll("[data-cp]:checked"), function (c) { ids.push(c.getAttribute("data-cp")); });
          if (!ids.length) return alert("حداقل یک هدف رو انتخاب کن.");
          var tdk = ZK.key(new Date()), t0 = Date.now();
          ids.forEach(function (id, i) {
            var src = goalById(id);
            if (!src) return;
            toMetrics(src);
            var ng = {
              id: t0 + i, name: src.name, group: src.group || "", color: src.color, show: true, start: start,
              deadline: ZK.key(ZK.add(new Date(start + "T12:00"), spanDays(src) - 1)), copyOf: src.id,
              metrics: JSON.parse(JSON.stringify(src.metrics)),
            };
            ZK.syncSubjects(ng);
            goals.push(ng);
            src.next = ng.id;
            if (src.deadline < tdk && !src.keep) src.show = false;
          });
          cpSel = {}; cpStart = null;
          save(); $("pl")._h = null; $("cp")._h = null; draw();
        }
        document.addEventListener("click", function (e) {
          var b;
          if ((b = e.target.closest("[data-e]"))) return openEdit(+b.getAttribute("data-e"));
          if ((b = e.target.closest("[data-sh]"))) {
            var g = goalById(b.getAttribute("data-sh"));
            if (g) { g.show = true; g.keep = true; save(); $("pl")._h = null; draw(); }
            return;
          }
          if ((b = e.target.closest("[data-cpall]"))) {
            var on = b.getAttribute("data-cpall") === "1";
            cpList().forEach(function (x) { cpSel[x.id] = on; });
            $("cp")._h = null; drawCopy();
            return;
          }
          if (e.target.id === "cpA") return copyPrev();
          if ((b = e.target.closest("[data-on]"))) { opts().n.splice(+b.getAttribute("data-on"), 1); save(); fillLists(); drawOpts(); return; }
          if ((b = e.target.closest("[data-ou]"))) { opts().u.splice(+b.getAttribute("data-ou"), 1); save(); fillLists(); drawOpts(); }
        });
        /* هدفِ تموم‌شده‌ای که نسخه‌ی بعدیش ساخته شده، از صفحه‌ی اصلی جمع می‌شه (نه حذف) */
        function sweep() {
          var t = ZK.key(new Date()), ch = false;
          goals.forEach(function (g) {
            if (g.deadline && g.deadline < t && g.next && goalById(g.next) && g.show !== false && !g.keep) { g.show = false; ch = true; }
          });
          return ch;
        }

        /* ───── تاریخچه‌ی روز و هفته ───── */
        var hDay = ZK.key(new Date()), hMode = "day",
          WDN = ["ش", "ی", "د", "س", "چ", "پ", "ج"],
          HFMT = new Intl.DateTimeFormat("fa-IR-u-ca-persian", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
        function dAt(k) { return new Date(k + "T12:00"); }
        function hGoals(k1, k2) { /* هدف‌های ددلاین‌داری که بازه‌شون با [k1,k2] هم‌پوشانی داره (مخفی و قدیمی هم) */
          return goals.filter(function (g) { return g.deadline && g.start <= k2 && g.deadline >= k1; })
            .sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : a.id > b.id ? 1 : -1; });
        }
        function hAt(g, k) { /* وضعیت متریک‌های هدف در پایانِ روز k (برای امروز: همین لحظه) */
          var e = new Date(k + "T23:59:59.999").getTime(), S2 = st(), c = S2.counts || {}, f = {};
          /* counterInfo همه‌ی ثبت‌ها رو جمع می‌زنه؛ برای گذشته باید ثبت‌های بعد از روز k کنار بمونن */
          Object.keys(c).forEach(function (key) { if (key.slice(key.lastIndexOf("|") + 1) <= k) f[key] = c[key]; });
          S2.counts = f;
          return ZK.goalPlan(S2, g, Math.min(Date.now(), e)).metrics;
        }
        function hSegs(g, m, k) { /* جلسه‌های کاریِ اون روز که به این متریکِ ساعتی رفتن */
          var a = new Date(k + "T00:00:00").getTime(), b = a + 864e5, sub = m.sub || m.name, dm = {}, subOf = {}, noteOf = {}, by = {}, out = [];
          (ST.groups || []).forEach(function (z) { dm[z.n] = z.dir || "up"; });
          (ST.sessions || []).forEach(function (x) { subOf[x.id] = x.sub || ""; noteOf[x.id] = x.note || ""; });
          (ST.segs || []).forEach(function (x) {
            if (x.t !== "w" || x.b <= a || x.a >= b) return;
            if (g.group ? x.g !== g.group : (dm[x.g] || "up") !== "up") return;
            if ((x.sub != null ? x.sub : subOf[x.sid]) !== sub) return;
            var o = by[x.sid];
            if (!o) { o = by[x.sid] = { a: x.a, b: x.b, ms: 0, note: noteOf[x.sid] }; out.push(o); }
            o.a = Math.min(o.a, x.a); o.b = Math.max(o.b, x.b); o.ms += Math.min(x.b, b) - Math.max(x.a, a);
          });
          return out.sort(function (p, q) { return p.a - q.a; });
        }
        function hDayHtml(k) {
          if (k > ZK.key(new Date())) return '<p class="n">این روز هنوز نیومده.</p>';
          var L = hGoals(k, k);
          if (!L.length) return '<p class="n">برای این روز هدفی با ددلاین فعال نبود.</p>';
          return L.map(function (g) {
            var M = ZK.goalMetrics(g), met = 0, tot = 0,
              rows = hAt(g, k).map(function (R) {
                var m = M.filter(function (x) { return x.id === R.id; })[0] || {}, cls = "", l2 = ["تا پایان اون روز: " + ZK.mtotal(R)], lg;
                if (R.hasTarget && R.quota > 1e-6) {
                  tot++;
                  if (R.today >= R.quota - 1e-6) { met++; cls = " ok"; l2.push("✓ سهمیه‌ی روز کامل (" + ZK.mv(R, R.quota) + ")"); }
                  else { cls = " miss"; l2.push("سهمیه " + ZK.mv(R, R.quota) + " · کمبود " + ZK.mv(R, R.quota - R.today)); }
                }
                if (R.type === "count") {
                  lg = (ST.clog || []).filter(function (e) { return String(e.g) === String(g.id) && e.m === R.id && e.d === k; })
                    .sort(function (p, q) { return p.t - q.t; })
                    .map(function (e) {
                      var ed2 = ZK.key(new Date(e.t));
                      return ZK.clock(e.t) + " · " + (e.dv > 0 ? "+" : "−") + ZK.num(Math.abs(e.dv)) + (e.u ? " " + e.u : "") + " (مجموع روز " + ZK.num(e.v) + ")" + (ed2 !== k ? " · ثبت در " + jd(ed2) : "");
                    });
                } else {
                  lg = hSegs(g, m, k).map(function (o) { return ZK.clock(o.a) + "–" + ZK.clock(o.b) + " · " + ZK.durTxt(o.ms) + (o.note ? " · " + o.note : ""); });
                }
                return '<div class="hm"><div class="h1"><b>' + (R.type === "time" ? "◷ " : "# ") + esc(R.name) + "</b><b>" + esc(ZK.mv(R, R.today)) + '</b></div><div class="h2' + cls + '">' + l2.map(esc).join(" · ") + "</div>" +
                  (lg.length ? '<div class="lg">' + lg.map(esc).join("<br>") + "</div>" : "") + "</div>";
              });
            return '<div class="hg"><header><i style="width:10px;height:30px;border-radius:5px;background:' + g.color + '"></i><div><b>' + esc(g.name) + "</b><br><small>" + jd(g.start) + " تا " + jd(g.deadline) +
              (tot ? " · " + ZK.fa(met) + " از " + ZK.fa(tot) + " سهمیه کامل" : "") + "</small></div></header>" + rows.join("") + "</div>";
          }).join("");
        }
        function hWeekHtml(k) {
          var d = dAt(k), s0 = ZK.add(d, -ZK.wd(d)), days = [], i, tdk = ZK.key(new Date());
          for (i = 0; i < 7; i++) days.push(ZK.key(ZK.add(s0, i)));
          var L = hGoals(days[0], days[6]);
          if (!L.length) return '<p class="n">برای این هفته هدفی با ددلاین فعال نبود.</p>';
          var head = "<tr><th></th>" + days.map(function (dk, j) {
            return '<th class="' + (dk === k ? "sel" : "") + '"><button type="button" data-hd="' + dk + '">' + WDN[j] + " " + ZK.fa(ZK.jp(dAt(dk)).day) + "</button></th>";
          }).join("") + "<th>جمع</th></tr>";
          return L.map(function (g) {
            var per = days.map(function (dk) { return dk > tdk || dk < g.start || dk > g.deadline ? null : hAt(g, dk); }),
              rows = ZK.goalMetrics(g).map(function (m) {
                var sum = 0, R0 = null,
                  cells = per.map(function (P) {
                    var R = P && P.filter(function (x) { return x.id === m.id; })[0];
                    if (!R) return '<td class="z">·</td>';
                    R0 = R; sum += R.today;
                    return "<td>" + esc(R.type === "time" ? ZK.hm(R.today) : ZK.num(R.today)) + "</td>";
                  });
                if (!R0) return "";
                return "<tr><td>" + (R0.type === "time" ? "◷ " : "# ") + esc(R0.name) + "<br><small>" + esc(ZK.mtotal(R0)) + "</small></td>" + cells.join("") +
                  '<td class="t">' + esc(R0.type === "time" ? ZK.hm(sum) : ZK.num(sum)) + "</td></tr>";
              }).join("");
            return '<div class="hg"><header><i style="width:10px;height:30px;border-radius:5px;background:' + g.color + '"></i><div><b>' + esc(g.name) + "</b><br><small>" + jd(g.start) + " تا " + jd(g.deadline) +
              '</small></div></header><div class="hw"><table class="ht">' + head + rows + "</table></div></div>";
          }).join("");
        }
        function drawHist() {
          var ae = document.activeElement;
          if (ae !== $("hDay")) $("hDay").value = hDay;
          $("hMode").value = hMode;
          var title;
          if (hMode === "week") {
            var d = dAt(hDay), s0 = ZK.add(d, -ZK.wd(d));
            title = "هفته‌ی " + jd(ZK.key(s0)) + " تا " + jd(ZK.key(ZK.add(s0, 6)));
          } else title = HFMT.format(dAt(hDay));
          var h = '<p style="font-weight:700;margin:0 0 10px">' + esc(title) + "</p>" + (hMode === "week" ? hWeekHtml(hDay) : hDayHtml(hDay));
          if ($("hb")._h !== h) { $("hb")._h = h; $("hb").innerHTML = h; }
        }
        function hShift(n) { hDay = ZK.key(ZK.add(dAt(hDay), n * (hMode === "week" ? 7 : 1))); drawHist(); }
        $("hPrev").onclick = function () { hShift(-1); };
        $("hNext").onclick = function () { hShift(1); };
        $("hToday").onclick = function () { hDay = ZK.key(new Date()); drawHist(); };
        $("hDay").onchange = function () { if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)) { hDay = this.value; drawHist(); } };
        $("hMode").onchange = function () { hMode = this.value === "week" ? "week" : "day"; drawHist(); };
        document.addEventListener("click", function (e) {
          var b;
          if ((b = e.target.closest("[data-hd]"))) { hDay = b.getAttribute("data-hd"); hMode = "day"; drawHist(); }
        });
        $("pM").innerHTML = mrow();
        $("pA").onclick = function () {
          var ms = readRows($("pM")), d = +en($("pD").value);
          if (!ms.length) return alert("حداقل یه زیرمتریک بنویس، مثل: «مطالعه» (ساعت) یا «صفحه کتاب» (عدد).");
          if (!(d >= 1)) return alert("مدت رو به روز (عدد ۱ یا بیشتر) بنویس.");
          var now = new Date(), g = { id: Date.now(), name: $("pN").value.trim() || "هدف", group: $("pG").value,
            start: ZK.key(now), deadline: ZK.key(ZK.add(now, d - 1)), metrics: ms, color: col, show: true };
          ZK.syncSubjects(g); // کدهای قدیمیِ وابسته به subjects (چیدمان روز و …) سالم بمونن
          goals.push(g);
          $("pN").value = ""; $("pM").innerHTML = mrow();
          save(); draw();
        };
        $("pMA").onclick = function () { $("pM").insertAdjacentHTML("beforeend", mrow()); };
        document.addEventListener("click", function (e) {
          var b;
          if ((b = e.target.closest(".mx"))) {
            var r = b.closest(".mr");
            if (r.parentNode.children.length > 1) r.remove();
            else Array.prototype.forEach.call(r.querySelectorAll("input"), function (i) { i.value = ""; });
            return;
          }
          if ((b = e.target.closest("[data-md]"))) {
            var p = b.getAttribute("data-md").split("|"), g = goalById(p[0]);
            if (!g) return;
            toMetrics(g);
            if (g.metrics.length < 2) return alert("هدف باید حداقل یه زیرمتریک داشته باشه؛ برای برداشتنِ کل هدف از «حذف» استفاده کن.");
            if (!confirm("این زیرمتریک حذف بشه؟ ثبت‌های قبلیش برای تحلیل می‌مونه.")) return;
            g.metrics = g.metrics.filter(function (m) { return m.id !== p[1]; });
            ZK.syncSubjects(g); save(); draw();
            return;
          }
          if ((b = e.target.closest("[data-ma]"))) {
            var g2 = goalById(b.getAttribute("data-ma")), ms = readRows(b.closest("details"));
            if (!g2) return;
            if (!ms.length) return alert("اسمِ زیرمتریک رو بنویس.");
            toMetrics(g2);
            ms.forEach(function (m) { g2.metrics.push(m); });
            ZK.syncSubjects(g2); save();
            $("pl")._h = null; draw();
          }
        });
        document.addEventListener("toggle", function (e) {
          var id = e.target.getAttribute && e.target.getAttribute("data-og");
          if (id) openAdd[id] = e.target.open;
        }, true);
        var seeded = false;
        if (!ui.opts) {
          seeded = true;
          opts().u.push("صفحه", "تعداد", "دور");
          goals.forEach(function (g) {
            if (g.deadline) (Array.isArray(g.metrics) ? g.metrics : ZK.goalMetrics(g)).forEach(learn);
          });
        }
        if (sweep() || seeded || goals.length !== (ST.goals || []).length) save(); // هدف‌های بدون ددلاین (قدیمی) همین‌جا جمع می‌شن
        draw();
        setInterval(drawHist, 30000);
        setInterval(function () {
          ZK.mount($("bars"), st(), Date.now());
        }, 5000);
        /* وضعیت زنده: تایمر (cur/segs) و تغییر هدف‌ها از جای دیگه. بدون این، نوارها با داده‌ی
           لحظه‌ی بازشدن صفحه حساب می‌شدن و بعد از قطع تایمر همچنان بالا می‌رفتن. */
        ZK.live(function (d) {
          ST = d;
          if (window.GW) GW.update(d);
          var changed =
            JSON.stringify(own(d.goals)) !== JSON.stringify(goals) ||
            JSON.stringify(d.ui || {}) !== JSON.stringify(ui);
          if (changed) {
            goals = own(d.goals);
            ui = d.ui || {};
          }
          var ae = document.activeElement,
            typing = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName);
          if (changed && !typing) draw(); // a full redraw would wipe what the user is typing
          else {
            ZK.mount($("bars"), st(), Date.now());
            drawPlans();
          }
        });
      })();
