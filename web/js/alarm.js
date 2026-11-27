/* ───────── ۴) رفتار صفحه (JavaScript) ───────── */

/* میان‌بُر: به‌جای document.getElementById('x') می‌نویسیم $('x') */
function $(id){ return document.getElementById(id); }

var startedAt = 0;   // لحظه‌ی شروع آلارم (میلی‌ثانیه)
var timerId   = null;// شناسه‌ی شمارنده، تا بتونیم متوقفش کنیم
var pollId    = null;// شناسه‌ی پرسش دوره‌ای از سرور (فقط وقتی آلارم از طرف سرور اومده)
var baseStops = null;// شمارنده‌ی «قطع‌ها» موقع شروع؛ اگه زیاد بشه یعنی جای دیگه قطعش کردن

var pingId    = null;// شناسه‌ی ping دوره‌ای به سرور («هنوز بازم»)
var alarmGen  = null;// شماره‌ی آلارمِ سرور (پارامتر gen)؛ تا ping/stopِ این صفحه به آلارمِ دیگری نخورد
var ringing   = false;// این صفحه الان آلارمِ سرور را نشان می‌دهد؟

/* پارامتر gen را به آدرسِ API اضافه می‌کند */
function api(path){ return alarmGen === null ? path : path + '?gen=' + alarmGen; }

/* شروع آلارم: عنوان و پیام رو می‌گیره. remote=true یعنی سرور باز کرده (نه دکمه‌ی تست) */
function startAlarm(title, msg, remote){
  startedAt = Date.now();

  /* textContent متن رو «به‌عنوان متن» می‌ذاره، نه HTML.
     پس اگه عنوان تگ داشته باشه اجرا نمی‌شه (ایمن‌تره از innerHTML). */
  $('title').textContent = title;
  $('msg').textContent   = msg;

  $('idle').hidden = true;     // حالت عادی رو مخفی کن
  $('ring').hidden = false;    // حالت آلارم رو نشون بده
  document.body.classList.add('ringing');   // ← این خط نوار قرمز رو چشمک‌زن می‌کنه

  clearInterval(timerId);                   // اگه شمارنده‌ی قبلی هست پاکش کن
  timerId = setInterval(updateTimer, 1000); // هر ۱۰۰۰ میلی‌ثانیه updateTimer رو اجرا کن
  updateTimer();                            // همین الان هم یه‌بار اجرا کن

  /* اگه صدا رو از جای دیگه قطع کنی (نوتیف، تب دیگه، CLI) این صفحه هم خودش برمی‌گرده
     به حالت عادی. «on» رو نگاه نمی‌کنیم چون اگه paplay خراب باشه on سریع false می‌شه
     ولی هشدار دیداری باید بمونه؛ فقط قطعِ صریح (stops) حساب می‌شه. */
  clearInterval(pollId);
  baseStops = null;
  clearInterval(pingId);
  ringing = !!remote;
  if (remote){
    pollId = setInterval(poll, 1500); poll();
    /* تا وقتی این صفحه بازه هر ۲ ثانیه به سرور می‌گوید «هنوز بازم»؛ ساکت شد = صفحه بسته شده ← سرور صدا را قطع می‌کند
       (حتی اگه تب کرش کند یا بدون رویدادِ بسته‌شدن ببندد) */
    pingId = setInterval(ping, 2000); ping();
  }
}

function ping(){
  fetch(api('/api/alarm/ping'), { method:'POST', headers:{ 'X-ZK':'1' }, keepalive:true }).catch(function(){});
}

function poll(){
  fetch('/api/alarm', { cache:'no-store' })
    .then(function(r){ return r.json(); })
    .then(function(a){
      if (baseStops === null) baseStops = a.stops;
      else if (a.stops > baseStops) resetIdle();
    })
    .catch(function(){});
}

/* نمایش «چند وقته داره زنگ می‌زنه» به‌صورت دقیقه:ثانیه */
function updateTimer(){
  var sec = Math.floor((Date.now() - startedAt) / 1000);
  var mm  = Math.floor(sec / 60);
  var ss  = sec % 60;                       // % یعنی باقی‌مانده‌ی تقسیم
  /* toLocaleString با 'fa-IR' عدد رو فارسی می‌کنه
     minimumIntegerDigits:2 یعنی حداقل دو رقم (۵ ← ۰۵) */
  var f = { minimumIntegerDigits:2 };
  $('timer').textContent = mm.toLocaleString('fa-IR', f) + ':' + ss.toLocaleString('fa-IR', f);
}

/* برگشت به حالت عادی (هم با دکمه، هم وقتی جای دیگه قطع شده) */
function resetIdle(){
  clearInterval(timerId);                    // شمارنده رو بایست
  clearInterval(pollId);
  clearInterval(pingId);
  ringing = false;
  document.body.classList.remove('ringing'); // نوار قرمز خاموش
  $('ring').hidden = true;
  $('idle').hidden = false;
}

/* قطع آلارم: فقط وقتی دکمه زده بشه صدا زده می‌شه */
function stopAlarm(){
  resetIdle();

  /* به سرور خبر می‌دیم که صداش رو هم قطع کنه (مسیر /api/alarm/stop).
     اگه سرور در دسترس نبود خطا رو بی‌صدا نادیده می‌گیریم تا صفحه خراب نشه. */
  fetch('/api/alarm/stop', { method:'POST', headers:{ 'X-ZK':'1' } })
    .catch(function(){});
}

/* اتصال دکمه‌ها به تابع‌ها */
$('stop').addEventListener('click', stopAlarm);
/* بستنِ تب/پنجره (یا رفتن به صفحه‌ی دیگر) وسطِ زنگ = قطعِ صدا. keepalive یعنی درخواست بعد از بسته‌شدنِ صفحه هم می‌رسد. */
window.addEventListener('pagehide', function(){
  if (ringing) fetch(api('/api/alarm/stop'), { method:'POST', headers:{ 'X-ZK':'1' }, keepalive:true }).catch(function(){});
});
$('test').addEventListener('click', function(){
  startAlarm('وقت استراحت تموم شد', 'برگرد سر کار');
});

/* اگه آدرس صفحه پارامتر داشت (مثلاً alarm.html?title=سلام&msg=تست)،
   آلارم خودکار شروع بشه. بعداً سرور از همین راه عنوان رو می‌فرسته. */
var q = new URLSearchParams(location.search);
if (q.get('gen') !== null) alarmGen = parseInt(q.get('gen'), 10);
if (q.get('title')) startAlarm(q.get('title'), q.get('msg') || '', true);
