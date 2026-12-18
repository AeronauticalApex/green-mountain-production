/* Green Mountain Production — public site behaviour */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var store = window.GMP.store, fmt = window.GMP.fmt, C = window.GMP_CONFIG;

  var yr = $('#yr'); if (yr) yr.textContent = new Date().getFullYear();

  /* ---------- header + mobile menu ---------- */
  var hdr = $('#hdr'), menu = $('#menu'), menuBtn = $('#menuBtn');
  function onScroll() { if (hdr) hdr.classList.toggle('is-solid', window.scrollY > 40 || !$('.hero')); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  function setMenu(open) {
    menu.hidden = !open; hdr.classList.toggle('is-open', open);
    menuBtn.setAttribute('aria-expanded', String(open));
    document.body.style.overflow = open ? 'hidden' : '';
  }
  if (menuBtn) {
    menuBtn.addEventListener('click', function () { setMenu(menu.hidden); });
    $$('a', menu).forEach(function (a) { a.addEventListener('click', function () { setMenu(false); }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !menu.hidden) { setMenu(false); menuBtn.focus(); } });
    window.addEventListener('resize', function () { if (window.innerWidth > 900 && !menu.hidden) setMenu(false); });
  }

  /* ---------- one switch for every animation on the site ---------- */
  var root = document.documentElement, motionBtn = $('#motionBtn');
  var paused = reduce;
  try { var saved = localStorage.getItem('gmp.motion'); if (saved) paused = saved === 'off'; } catch (e) { /* ignore */ }
  var motionSubs = [];
  function paintMotion() {
    root.classList.toggle('paused', paused);
    if (motionBtn) { motionBtn.setAttribute('aria-pressed', String(paused)); motionBtn.textContent = paused ? 'Play all website animations' : 'Pause all website animations'; }
  }
  if (motionBtn) motionBtn.addEventListener('click', function () {
    paused = !paused; paintMotion();
    try { localStorage.setItem('gmp.motion', paused ? 'off' : 'on'); } catch (e) { /* ignore */ }
    motionSubs.forEach(function (fn) { fn(paused); });
  });
  paintMotion();
  function runBar(el, ms) {
    if (!el) return;
    el.style.transition = 'none'; el.style.transform = 'scaleX(0)';
    if (ms) { void el.offsetWidth; el.style.transition = 'transform ' + ms + 'ms linear'; el.style.transform = 'scaleX(1)'; }
  }

  /* ---------- hero: shutter-stack intro, then the story ---------- */
  var hero = $('.hero'), slidesEl = $('#heroSlides');
  if (hero && slidesEl) {
    var IMG = 'assets/img/';
    var CH = [
      { line: 'No matter what your <em>passion</em> may be.', cap: 'Green Mountain Production', imgs: ['city-street', 'park'] },
      { line: 'Starting a new <em>chapter</em> in your life.', cap: 'Weddings / Graduations / Portraits', imgs: ['wedding', 'grad-stage', 'couple-walk', 'grad-family'] },
      { line: 'Chasing the high of <em>adrenaline.</em>', cap: 'Automotive / Sports', imgs: ['car', 'snowboard', 'rocket'] },
      { line: 'We’ll capture it. Life’s moments, through <em>lenses.</em>', cap: 'Photography + Film / Burlington, VT', imgs: ['couple-embrace', 'street-cafe'] }
    ];
    var seq = [];
    CH.forEach(function (c, ci) { c.imgs.forEach(function (n) { seq.push({ ch: ci, src: IMG + n + '.webp', bg: IMG + 'bg-' + n + '.webp' }); }); });
    var lineEl = $('#heroLine'), capEl = $('#heroCap'), si = -1, curCh = -1, hT = null, SLIDE_MS = 3400;
    var shots = $$('#heroPhoto img');
    var layers = [slidesEl.firstElementChild, document.createElement('div')];
    layers[1].className = 'hero-slide'; slidesEl.appendChild(layers[1]);
    var top = 0;
    function setLine(ci) {
      if (ci === curCh) return; curCh = ci;
      lineEl.classList.add('out');
      setTimeout(function () { lineEl.innerHTML = CH[ci].line; capEl.textContent = CH[ci].cap; lineEl.classList.remove('out'); }, 420);
    }
    function step() {
      si = (si + 1) % seq.length; var s = seq[si];
      var next = layers[1 - top], prev = layers[top];
      next.style.backgroundImage = 'url(' + s.bg + ')';
      next.classList.remove('is-on'); void next.offsetWidth;
      shots[1 - top].src = s.src; shots[1 - top].classList.add('is-on'); shots[top].classList.remove('is-on');
      next.classList.add('is-on'); prev.classList.remove('is-on'); top = 1 - top;
      setLine(s.ch);
      var nx = seq[(si + 1) % seq.length]; new Image().src = nx.src; new Image().src = nx.bg;
      runBar($('#heroProg'), SLIDE_MS);
    }
    function startStory() { stopStory(); step(); hT = setInterval(step, SLIDE_MS); }
    function stopStory() { clearInterval(hT); hT = null; runBar($('#heroProg'), 0); }

    /* Intro: a camera burst. Prints slam onto a stack about 13 a second.
       Flash safety (WCAG 2.3.1) is kept by the ORDER, not the pace: the burst
       runs dark to bright, then bright back to dark, so overall brightness
       rises once and falls once (a single flash, limit is three a second).
       No white or black frames in between. Keep the order if photos change. */
    var burst = $('#burst'), bT = null, introDone = false;
    var lite = window.matchMedia('(max-width:900px),(hover:none)').matches;
    function endIntro() {
      if (introDone) return; introDone = true; clearInterval(bT);
      var ldEl = $('.intro-load'); if (ldEl) ldEl.remove();
      /* Only the top few prints fly; the buried ones just drop out, so the
         browser animates 6 layers instead of 21 and the scatter stays smooth. */
      var shown = [].slice.call(burst.querySelectorAll('img.in')), top = shown.slice(lite ? -4 : -6);
      top.forEach(function (im, k) {
        var a = (k / top.length) * Math.PI * 2 + .6;
        im.style.setProperty('--ox', Math.round(Math.cos(a) * 46) + 'vw');
        im.style.setProperty('--oy', Math.round(Math.sin(a) * 40) + 'vh');
        im.style.setProperty('--or', (k % 2 ? 1 : -1) * (10 + k * 3) + 'deg');
        im.style.setProperty('--d', (top.length - 1 - k) * 45 + 'ms');
        im.classList.add('fly');
      });
      burst.classList.add('out');
      setTimeout(function () { hero.classList.remove('is-intro'); document.documentElement.classList.remove('intro'); }, 380);
      setTimeout(function () { burst.innerHTML = ''; }, 1700);
      try { sessionStorage.setItem('gmp.intro', '1'); } catch (e) { /* ignore */ }
      if (!paused) setTimeout(function () { if (!paused) startStory(); }, 1300);
    }
    function playIntro() {
      var up = ['car', 'rocket', 'city-street', 'grad-stage', 'grad-family', 'park', 'couple-embrace', 'wedding', 'snowboard', 'street-cafe', 'couple-walk'];
      var names = up.concat(up.slice(0, -1).reverse());
      var rot = [], dx = [], dy = [];
      names.forEach(function (n, k) {
        var last = k === names.length - 1;
        rot.push(last ? -2 : Math.round(Math.sin(k * 2.4) * 9));
        dx.push(last ? 0 : Math.round(Math.sin(k * 1.7 + 1) * 7));
        dy.push(last ? 0 : Math.round(Math.cos(k * 2.9) * 5));
      });
      hero.classList.add('is-intro');
      /* Nothing plays until every photo is downloaded AND decoded, so the burst
         never shows half-loaded or with one photo. A thin loading line appears
         only if that takes longer than a moment. If the photos still aren't in
         after LIMIT, the intro is skipped and the site opens normally. */
      var LIMIT = 12000, got = 0, gaveUp = false;
      var ld = document.createElement('div'); ld.className = 'intro-load'; ld.setAttribute('aria-hidden', 'true');
      ld.innerHTML = '<span class="intro-load-t">Loading</span><span class="intro-load-bar"><i></i></span>';
      hero.appendChild(ld);
      var showLd = setTimeout(function () { ld.classList.add('on'); }, 450);
      function bar() { ld.querySelector('i').style.transform = 'scaleX(' + (got / up.length) + ')'; }
      function fetchOne(n) {
        return new Promise(function (res, rej) {
          var im = new Image(); im.decoding = 'async';
          im.onload = function () { (im.decode ? im.decode() : Promise.resolve()).then(function () { got++; bar(); res(); }, function () { got++; bar(); res(); }); };
          im.onerror = rej; im.src = IMG + n + '.webp';
        });
      }
      function dropLoader() { clearTimeout(showLd); ld.classList.remove('on'); setTimeout(function () { ld.remove(); }, 400); }
      var limitT = setTimeout(function () { gaveUp = true; dropLoader(); skipIntro(); }, LIMIT);
      Promise.all(up.map(fetchOne)).then(function () {
        if (gaveUp || introDone) return;
        var cards = names.map(function (n, i) {
          var im = new Image(); im.alt = ''; im.src = IMG + n + '.webp';
          im.style.setProperty('--r', rot[i] + 'deg'); im.style.setProperty('--x', dx[i] + 'vw'); im.style.setProperty('--y', dy[i] + 'vh');
          burst.appendChild(im); return im;
        });
        return Promise.all(cards.map(function (c) { return c.decode ? c.decode().catch(function () { }) : null; })).then(function () {
          if (gaveUp || introDone) return;
          clearTimeout(limitT); dropLoader();
          var i = 0, KEEP = lite ? 5 : 9;
          setTimeout(function () {
            bT = setInterval(function () {
              if (i >= cards.length) { clearInterval(bT); setTimeout(endIntro, 900); return; }
              cards[i].classList.add('in'); if (i >= KEEP) cards[i - KEEP].classList.add('under'); i++;
            }, 75);
          }, ld.classList.contains('on') ? 350 : 0);
        });
      }, function () { if (!gaveUp && !introDone) { clearTimeout(limitT); gaveUp = true; dropLoader(); skipIntro(); } });
    }
    /* slow or failed connection: open the site without the burst, and let the
       next visit try again (the photos will be cached by then) */
    function skipIntro() {
      if (introDone) return; introDone = true; clearInterval(bT); burst.innerHTML = '';
      var ldEl = $('.intro-load'); if (ldEl) ldEl.remove();
      hero.classList.remove('is-intro'); document.documentElement.classList.remove('intro');
      if (!paused) startStory();
    }
    var seen = false; try { seen = sessionStorage.getItem('gmp.intro') === '1'; } catch (e) { /* ignore */ }
    if (paused || seen) document.documentElement.classList.remove('intro');
    if (paused) { introDone = true; }
    else if (seen) { introDone = true; startStory(); }
    else playIntro();
    hero.addEventListener('click', function (e) { if (!introDone && !e.target.closest('a')) { if (burst.children.length) endIntro(); else skipIntro(); } });
    motionSubs.push(function (p) { if (!introDone) { endIntro(); } if (p) stopStory(); else startStory(); });
    document.addEventListener('visibilitychange', function () { if (!introDone) return; if (document.hidden) stopStory(); else if (!paused) startStory(); });
  }

  /* ---------- drifting background photos ---------- */
  var ghosts = $$('[data-par]');
  if (ghosts.length && !window.matchMedia('(max-width:900px),(hover:none)').matches) {
    var tick = false;
    var par = function () {
      tick = false; if (paused) return;
      var vh = window.innerHeight;
      ghosts.forEach(function (g) {
        var r = g.parentNode.getBoundingClientRect();
        if (r.bottom < -200 || r.top > vh + 200) return;
        g.style.setProperty('--py', ((r.top + r.height / 2 - vh / 2) * -Number(g.dataset.par)).toFixed(1) + 'px');
      });
    };
    window.addEventListener('scroll', function () { if (!tick) { tick = true; requestAnimationFrame(par); } }, { passive: true });
    par();
  }

  /* ---------- scroll reveal ---------- */
  var targets = $$('.rv, .g, .rv-img');
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    targets.forEach(function (t) { io.observe(t); });
    $$('.g').forEach(function (g, i) { g.style.setProperty('--rd', (i % 3) * 0.09 + 's'); });
  } else { targets.forEach(function (t) { t.classList.add('in'); }); }

  /* current section in nav */
  var navLinks = $$('.nav a');
  if (navLinks.length && 'IntersectionObserver' in window) {
    var so = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) navLinks.forEach(function (a) { a.classList.toggle('is-cur', a.getAttribute('href') === '#' + e.target.id); }); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    $$('main section[id]').forEach(function (s) { so.observe(s); });
  }

  /* ---------- gallery viewer ---------- */
  var lb = $('#lb'), items = $$('#gallery .g');
  if (lb && items.length) {
    var li = 0, lastFocus = null;
    function showLb(n) {
      li = (n + items.length) % items.length; var it = items[li];
      $('#lbImg').src = it.dataset.full; $('#lbImg').alt = $('img', it).alt;
      $('#lbCap').textContent = it.dataset.cap;
      $('#lbCount').textContent = String(li + 1).padStart(2, '0') + ' / ' + String(items.length).padStart(2, '0');
    }
    function openLb(n) { lastFocus = document.activeElement; lb.hidden = false; document.body.style.overflow = 'hidden'; showLb(n); $('#lbClose').focus(); }
    function closeLb() { lb.hidden = true; document.body.style.overflow = ''; $('#lbImg').removeAttribute('src'); if (lastFocus) lastFocus.focus(); }
    items.forEach(function (it, i) { it.setAttribute('aria-label', 'View photo: ' + it.dataset.cap); it.addEventListener('click', function () { openLb(i); }); });
    $('#lbClose').addEventListener('click', closeLb);
    $('#lbPrev').addEventListener('click', function () { showLb(li - 1); });
    $('#lbNext').addEventListener('click', function () { showLb(li + 1); });
    lb.addEventListener('click', function (e) { if (e.target === lb) closeLb(); });
    document.addEventListener('keydown', function (e) {
      if (lb.hidden) return;
      if (e.key === 'Escape') closeLb();
      else if (e.key === 'ArrowLeft') showLb(li - 1);
      else if (e.key === 'ArrowRight') showLb(li + 1);
      else if (e.key === 'Tab') { /* keep focus inside the viewer */
        var f = $$('button', lb), first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    var sx = null;
    lb.addEventListener('touchstart', function (e) { sx = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener('touchend', function (e) { if (sx === null) return; var dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) showLb(li + (dx < 0 ? 1 : -1)); sx = null; });
  }

  /* ---------- booking form ---------- */
  var form = $('#bookForm');
  if (!form) return;

  var svcSel = $('#svcSel');
  C.services.forEach(function (s) { var o = document.createElement('option'); o.textContent = s; svcSel.appendChild(o); });

  $$('input[name=pref]', form).forEach(function (r) {
    r.addEventListener('change', function () { $('#igField').hidden = form.pref.value !== 'instagram'; });
  });

  var avail = { hours: store.DEFAULT_SETTINGS.hours, blocked: [], booked: [], leadDays: 2 };
  var calEl = $('#cal'), view = new Date(), selected = '';
  view.setDate(1);
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

  function dayOpen(d) {
    var min = new Date(); min.setHours(0, 0, 0, 0); min.setDate(min.getDate() + (avail.leadDays || 0));
    if (d < min) return false;
    var h = avail.hours[d.getDay()]; if (!h || !h.on) return false;
    var k = fmt.ymd(d);
    return avail.blocked.indexOf(k) < 0 && avail.booked.indexOf(k) < 0;
  }
  function drawCal() {
    var y = view.getFullYear(), m = view.getMonth(), now = new Date();
    var atStart = y === now.getFullYear() && m === now.getMonth();
    var atEnd = (y - now.getFullYear()) * 12 + m - now.getMonth() >= 12;
    var h = '<div class="cal-top"><button type="button" data-nav="-1" aria-label="Previous month"' + (atStart ? ' disabled' : '') + '>←</button><strong aria-live="polite">' + MONTHS[m] + ' ' + y + '</strong><button type="button" data-nav="1" aria-label="Next month"' + (atEnd ? ' disabled' : '') + '>→</button></div><div class="cal-grid">';
    ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].forEach(function (d) { h += '<span class="cal-dow" aria-hidden="true">' + d + '</span>'; });
    var first = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), tk = fmt.ymd(now);
    for (var i = 0; i < first; i++) h += '<span class="cal-d" aria-hidden="true"></span>';
    for (var d = 1; d <= days; d++) {
      var dt = new Date(y, m, d), k = fmt.ymd(dt), open = dayOpen(dt);
      h += '<button type="button" class="cal-d' + (k === selected ? ' is-sel' : '') + (k === tk ? ' is-today' : '') + '" data-d="' + k + '"' + (open ? '' : ' disabled') +
        ' aria-label="' + fmt.date(k, { weekday: 'long', month: 'long', day: 'numeric' }) + (open ? '' : ', unavailable') + '"' + (k === selected ? ' aria-pressed="true"' : '') + '>' + d + '</button>';
    }
    h += '</div><div class="cal-key"><span><i></i>Open</span><span><i class="k-sel"></i>Selected</span><span><i class="k-off"></i>Unavailable</span></div>';
    calEl.innerHTML = h;
  }
  function fillTimes() {
    var sel = $('#timeSel'); sel.innerHTML = '';
    if (!selected) { sel.disabled = true; sel.innerHTML = '<option value="">Choose a date first</option>'; return; }
    var h = avail.hours[new Date(selected + 'T12:00:00').getDay()];
    sel.disabled = false; sel.innerHTML = '<option value="">Flexible</option>';
    var a = h.start.split(':'), b = h.end.split(':'), t = +a[0] * 60 + +a[1], end = +b[0] * 60 + +b[1];
    for (; t <= end - 60; t += 30) {
      var v = String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
      var o = document.createElement('option'); o.value = v; o.textContent = fmt.time(v); sel.appendChild(o);
    }
  }
  calEl.addEventListener('click', function (e) {
    var nav = e.target.closest('[data-nav]'), day = e.target.closest('[data-d]');
    if (nav) { view.setMonth(view.getMonth() + +nav.dataset.nav); drawCal(); var b = $('[data-nav="' + nav.dataset.nav + '"]', calEl); if (b && !b.disabled) b.focus(); }
    if (day) {
      selected = selected === day.dataset.d ? '' : day.dataset.d;
      $('#dateVal').value = selected;
      $('#dateHint').textContent = selected ? 'Selected: ' + fmt.date(selected, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) + '. Tap again to clear.' : 'No date selected. You can also leave this open.';
      drawCal(); fillTimes();
      var again = $('[data-d="' + day.dataset.d + '"]', calEl); if (again) again.focus();
    }
  });
  drawCal();
  store.availability().then(function (a) { avail = a; drawCal(); }).catch(function () { /* fall back to default hours */ });

  var errEl = $('#formErr');
  function fail(msg, field) {
    errEl.textContent = msg; errEl.hidden = false;
    if (field) { field.classList.add('is-bad'); field.setAttribute('aria-invalid', 'true'); field.focus(); }
  }
  form.addEventListener('input', function (e) { e.target.classList.remove('is-bad'); e.target.removeAttribute('aria-invalid'); });
  form.addEventListener('submit', function (e) {
    e.preventDefault(); errEl.hidden = true;
    if (form.website.value) return; /* spam trap */
    var f = form;
    if (!f.name.value.trim()) return fail('Please enter your name.', f.name);
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(f.email.value.trim())) return fail('Please enter a valid email address.', f.email);
    if ((f.pref.value === 'text' || f.pref.value === 'call') && f.phone.value.replace(/\D/g, '').length < 10) return fail('Please add a phone number so we can ' + f.pref.value + ' you.', f.phone);
    if (f.pref.value === 'instagram' && !f.instagram.value.trim()) return fail('Please add your Instagram handle.', f.instagram);
    if (!f.service.value) return fail('Please choose a service.', f.service);
    if (f.message.value.trim().length < 10) return fail('Please tell us a little about the shoot.', f.message);
    if (!f.consent.checked) return fail('Please agree to the terms to send your request.', f.consent);

    var btn = $('button[type=submit]', f); btn.disabled = true; btn.firstChild.textContent = 'Sending… ';
    store.submitInquiry({
      name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), pref: f.pref.value,
      instagram: f.instagram.value.trim(), service: f.service.value, budget: f.budget.value,
      location: f.location.value.trim(), date: f.date.value, time: f.time.value, message: f.message.value.trim()
    }).then(function (r) {
      $('#okNum').textContent = r.num; $('#formBody').hidden = true; $('#formOk').hidden = false; $('#formOk').focus();
      f.reset(); selected = ''; $('#dateVal').value = ''; drawCal(); fillTimes(); $('#igField').hidden = true;
    }).catch(function () {
      fail('Something went wrong sending your request. Please try again, or call or text (802) 777-9972.');
    }).then(function () { btn.disabled = false; btn.firstChild.textContent = 'Send booking request '; });
  });
  $('#okAgain').addEventListener('click', function () { $('#formOk').hidden = true; $('#formBody').hidden = false; form.name.focus(); });
})();
