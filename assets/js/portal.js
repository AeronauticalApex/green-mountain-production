/* Green Mountain Production — staff portal */
(function () {
  'use strict';
  var G = window.GMP, store = G.store, docs = G.docs, fmt = G.fmt, esc = fmt.esc, money = fmt.money, C = window.GMP_CONFIG, B = C.biz;
  var app = document.getElementById('app');
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var S = { view: 'inbox', jobId: null, jobs: [], settings: null, docs: {}, filter: 'all', calMonth: null, calDay: null, preview: null, adding: false };
  var STATUS = { new: 'New inquiry', replied: 'Replied', quoted: 'Quote sent', accepted: 'Quote accepted', booked: 'Booked', completed: 'Completed', declined: 'Declined', cancelled: 'Cancelled' };
  var ACTIVE = ['new', 'replied', 'quoted', 'accepted', 'booked'];
  var STEPS = ['new', 'replied', 'quoted', 'accepted', 'booked', 'completed'];
  var PREF = { email: 'Email', text: 'Text', call: 'Phone call', instagram: 'Instagram DM' };
  var todayYmd = function () { return fmt.ymd(new Date()); };
  var addDays = function (n) { var d = new Date(); d.setDate(d.getDate() + n); return fmt.ymd(d); };

  function toast(t) { var el = $('#toast'); el.textContent = t; el.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(function () { el.hidden = true; }, 3200); }
  function job() { return S.jobs.find(function (j) { return j.id === S.jobId; }); }
  function log(j, text) { j.log = j.log || []; j.log.push({ at: new Date().toISOString(), text: text }); }
  function save(j) { return store.saveJob(j).catch(function () { toast('Could not save. Check your connection.'); }); }
  function jobTotals(j) { return j.quote ? docs.totals(j.quote) : { sub: 0, tax: 0, total: 0, deposit: 0, balance: 0 }; }
  function first(j) { return (j.client.name || '').split(' ')[0] || 'there'; }

  /* =====================================================  PIN screen  */
  function pinScreen(mode, firstPin) {
    var entered = '', busy = false;
    var titles = { login: 'Enter your code', create: 'Create a 4-digit code', confirm: 'Enter it again to confirm' };
    app.innerHTML = '<main class="pin enter"><a class="pin-back mono" href="index.html">← Back to site</a>' +
      '<div class="pin-box"><img src="assets/img/logo-180.png" width="64" height="64" alt="">' +
      '<p class="mono idx">Staff access</p><h1 id="pinT">' + titles[mode] + '</h1>' +
      '<div class="pin-dots" id="dots" role="img" aria-label="0 of 4 digits entered"><i></i><i></i><i></i><i></i></div>' +
      '<p class="pin-msg mono" id="pinMsg" role="alert">' + (mode === 'create' ? 'This code unlocks the staff area on this device.' : '&nbsp;') + '</p>' +
      '<div class="pin-pad" id="pad">' + [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (n) { return '<button type="button" data-k="' + n + '">' + n + '</button>'; }).join('') +
      '<span></span><button type="button" data-k="0">0</button><button type="button" data-k="del" aria-label="Delete last digit">⌫</button></div></div></main>';
    function paint() {
      $$('#dots i').forEach(function (d, i) { d.classList.toggle('on', i < entered.length); });
      $('#dots').setAttribute('aria-label', entered.length + ' of 4 digits entered');
    }
    function bad(msg) { entered = ''; paint(); $('#pinMsg').textContent = msg; $('#dots').classList.remove('shake'); void $('#dots').offsetWidth; $('#dots').classList.add('shake'); busy = false; }
    function done() {
      busy = true;
      if (mode === 'create') return pinScreen('confirm', entered);
      if (mode === 'confirm') {
        if (entered !== firstPin) { pinScreen('create'); $('#pinMsg').textContent = 'Those didn’t match. Try again.'; return; }
        return store.createPin(entered).then(boot);
      }
      store.login(entered).then(function (r) {
        if (r.ok) return boot();
        bad(r.wait ? 'Too many tries. Locked for ' + Math.ceil(r.wait / 60) + ' min.' : 'Incorrect code.');
      }).catch(function () { bad('Could not reach the server.'); });
    }
    function key(k) {
      if (busy) return;
      if (k === 'del') entered = entered.slice(0, -1); else if (entered.length < 4) entered += k;
      paint(); if (entered.length === 4) setTimeout(done, 140);
    }
    $('#pad').addEventListener('click', function (e) { var b = e.target.closest('[data-k]'); if (b) key(b.dataset.k); });
    document.onkeydown = function (e) { if (/^\d$/.test(e.key)) key(e.key); else if (e.key === 'Backspace') key('del'); };
  }

  /* =====================================================  boot + data  */
  function boot() {
    document.onkeydown = null;
    app.innerHTML = '<p class="loading mono">Loading…</p>';
    return store.load().then(function (d) {
      S.jobs = d.jobs; S.settings = d.settings; S.docs = d.docs || {};
      reconcile(); render();
    }).catch(function () { store.logout(); pinScreen('login'); });
  }
  /* Pick up client signatures recorded against sent documents. */
  function reconcile() {
    S.jobs.forEach(function (j) {
      var ch = false, q = j.quote, c = j.contract;
      if (q && q.token && !q.acceptedAt && S.docs[q.token] && S.docs[q.token].signature) {
        var s = S.docs[q.token].signature; q.acceptedAt = s.at; q.acceptedBy = s.name;
        if (j.status === 'quoted' || j.status === 'replied' || j.status === 'new') j.status = 'accepted';
        log(j, 'Quote accepted online by ' + s.name); ch = true;
      }
      if (c && c.token && !c.signedAt && S.docs[c.token] && S.docs[c.token].signature) {
        var s2 = S.docs[c.token].signature; c.signedAt = s2.at; c.signedBy = s2.name;
        log(j, 'Agreement signed online by ' + s2.name); ch = true;
      }
      if (ch) save(j);
    });
  }

  /* =====================================================  shell  */
  function render() {
    var n = S.jobs.filter(function (j) { return j.status === 'new'; }).length;
    var tabs = [['inbox', 'Inbox', n], ['calendar', 'Calendar'], ['jobs', 'Jobs'], ['log', 'Job log'], ['availability', 'Availability'], ['settings', 'Settings']];
    var cur = S.view === 'job' ? (job() && ACTIVE.indexOf(job().status) < 0 ? 'log' : 'jobs') : S.view;
    var body = { inbox: vInbox, calendar: vCalendar, jobs: vJobs, log: vLog, availability: vAvail, settings: vSettings, job: vJob }[S.view]();
    app.innerHTML = '<div class="shell"><aside class="side"><a class="brand" href="index.html" title="View site"><img src="assets/img/logo-180.png" width="36" height="36" alt=""><span class="brand-t">Green Mountain<br>Production</span></a>' +
      '<nav class="side-nav" aria-label="Staff">' + tabs.map(function (t) {
        return '<button data-act="nav" data-v="' + t[0] + '"' + (cur === t[0] ? ' aria-current="page"' : '') + '>' + t[1] + (t[2] ? '<b>' + t[2] + '</b>' : '') + '</button>';
      }).join('') + '</nav>' +
      '<div class="side-foot"><span class="mono mode">' + (store.remote ? 'Live' : 'Preview mode') + '</span><button class="mono" data-act="lock">Lock ↗</button></div></aside>' +
      '<main class="main' + (entering ? ' enter' : '') + '" id="main">' + body + '</main></div>';
    if (firstShell) { firstShell = false; app.firstChild.classList.add('boot'); }
    entering = false;
    if (S.view === 'job') bindQuoteLive();
  }
  var entering = true, firstShell = true;
  function go(v, id) { entering = true; S.view = v; S.jobId = id || null; S.preview = null; S.adding = false; render(); window.scrollTo(0, 0); }
  function head(kicker, title, right) { return '<header class="pg-head"><div><p class="mono idx">' + kicker + '</p><h1>' + title + '</h1></div>' + (right || '') + '</header>'; }
  function tag(s) { return '<span class="tag tag-' + s + '">' + STATUS[s] + '</span>'; }
  function when(j) { return j.date ? fmt.date(j.date, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + (j.time ? ' · ' + fmt.time(j.time) : '') : 'Date open'; }
  function rows(list, empty) {
    if (!list.length) return '<p class="empty">' + empty + '</p>';
    return '<div class="tbl" role="list">' + list.map(function (j) {
      var T = jobTotals(j);
      return '<button class="tr" role="listitem" data-act="open" data-id="' + j.id + '"><span class="c-num mono">' + esc(j.num) + '</span><span class="c-who"><strong>' + esc(j.client.name) + '</strong><small>' + esc(j.service) + '</small></span><span class="c-when">' + when(j) + '</span><span class="c-amt">' + (T.total ? money(T.total) : '—') + '</span><span class="c-st">' + tag(j.status) + '</span></button>';
    }).join('') + '</div>';
  }
  var byNewest = function (a, b) { return a.createdAt < b.createdAt ? 1 : -1; };
  var byDate = function (a, b) { return (a.date || '9') < (b.date || '9') ? -1 : 1; };

  /* =====================================================  Inbox  */
  function vInbox() {
    var J = S.jobs, t = todayYmd(), yr = String(new Date().getFullYear());
    var fresh = J.filter(function (j) { return j.status === 'new'; }).sort(byNewest);
    var act = J.filter(function (j) { return j.status === 'accepted' || (j.status === 'booked' && j.date && j.date < t); }).sort(byDate);
    var waiting = J.filter(function (j) { return j.status === 'quoted' || j.status === 'replied'; }).sort(byNewest);
    var up = J.filter(function (j) { return j.status === 'booked' && (!j.date || j.date >= t); }).sort(byDate);
    var rev = J.filter(function (j) { return j.status === 'completed' && (j.completedAt || '').slice(0, 4) === yr; }).reduce(function (s, j) { return s + jobTotals(j).total; }, 0);
    return head('Overview', 'Inbox') +
      '<div class="stats"><div><span class="mono">New inquiries</span><strong>' + fresh.length + '</strong></div><div><span class="mono">Waiting on client</span><strong>' + waiting.length + '</strong></div><div><span class="mono">Upcoming shoots</span><strong>' + up.length + '</strong></div><div><span class="mono">Completed ' + yr + '</span><strong>' + money(rev) + '</strong></div></div>' +
      '<section class="blk"><h2 class="mono">New inquiries</h2>' + rows(fresh, 'No new inquiries. Requests sent from the website’s booking form appear here.') + '</section>' +
      (act.length ? '<section class="blk"><h2 class="mono">Needs your action</h2>' + rows(act, '') + '</section>' : '') +
      '<section class="blk"><h2 class="mono">Upcoming shoots</h2>' + rows(up, 'Nothing booked yet.') + '</section>' +
      (waiting.length ? '<section class="blk"><h2 class="mono">Waiting on client</h2>' + rows(waiting, '') + '</section>' : '');
  }

  /* =====================================================  Jobs + Log  */
  function addForm() {
    return '<form class="card" data-form="add"><h2 class="mono">New job</h2><div class="f2"><label class="f"><span>Client name *</span><input name="name" required></label><label class="f"><span>Email</span><input name="email" type="email"></label></div>' +
      '<div class="f2"><label class="f"><span>Phone</span><input name="phone" type="tel"></label><label class="f"><span>Preferred contact</span><select name="pref">' + Object.keys(PREF).map(function (k) { return '<option value="' + k + '">' + PREF[k] + '</option>'; }).join('') + '</select></label></div>' +
      '<div class="f2"><label class="f"><span>Service</span><select name="service">' + C.services.map(function (s) { return '<option>' + esc(s) + '</option>'; }).join('') + '</select></label><label class="f"><span>Location</span><input name="location"></label></div>' +
      '<div class="f2"><label class="f"><span>Date</span><input name="date" type="date" value="' + esc(S.calDay || '') + '"></label><label class="f"><span>Start time</span><input name="time" type="time"></label></div>' +
      '<label class="f"><span>Notes</span><textarea name="message" rows="3"></textarea></label><div class="btns"><button class="btn btn-sm" type="submit">Add job</button><button class="btn btn-sm btn-ghost" type="button" data-act="add-cancel">Cancel</button></div></form>';
  }
  function vJobs() {
    var list = S.jobs.filter(function (j) { return ACTIVE.indexOf(j.status) >= 0 && (S.filter === 'all' || j.status === S.filter); }).sort(byNewest);
    var chips = ['all'].concat(ACTIVE).map(function (f) {
      var c = f === 'all' ? S.jobs.filter(function (j) { return ACTIVE.indexOf(j.status) >= 0; }).length : S.jobs.filter(function (j) { return j.status === f; }).length;
      return '<button data-act="filter" data-f="' + f + '"' + (S.filter === f ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + (f === 'all' ? 'All active' : STATUS[f]) + ' <b>' + c + '</b></button>';
    }).join('');
    return head('Pipeline', 'Jobs', '<button class="btn btn-sm" data-act="add">+ New job</button>') + (S.adding ? addForm() : '') +
      '<div class="chips">' + chips + '</div>' + rows(list, 'No jobs here yet.');
  }
  function vLog() {
    var list = S.jobs.filter(function (j) { return ACTIVE.indexOf(j.status) < 0; }).sort(function (a, b) { return (a.completedAt || a.createdAt) < (b.completedAt || b.createdAt) ? 1 : -1; });
    var done = list.filter(function (j) { return j.status === 'completed'; });
    var rev = done.reduce(function (s, j) { return s + jobTotals(j).total; }, 0);
    return head('History', 'Job log', '<button class="btn btn-sm btn-ghost" data-act="csv">Export CSV</button>') +
      '<div class="stats"><div><span class="mono">Jobs completed</span><strong>' + done.length + '</strong></div><div><span class="mono">Total billed</span><strong>' + money(rev) + '</strong></div><div><span class="mono">Average job</span><strong>' + money(done.length ? rev / done.length : 0) + '</strong></div><div><span class="mono">Declined / cancelled</span><strong>' + (list.length - done.length) + '</strong></div></div>' +
      rows(list, 'Completed, declined and cancelled jobs are kept here permanently.');
  }

  /* =====================================================  Calendar  */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  function vCalendar() {
    if (!S.calMonth) { var n = new Date(); S.calMonth = [n.getFullYear(), n.getMonth()]; }
    var y = S.calMonth[0], m = S.calMonth[1], firstDow = new Date(y, m, 1).getDay(), days = new Date(y, m + 1, 0).getDate(), t = todayYmd();
    var byDay = {}; S.jobs.forEach(function (j) { if (j.date && j.status !== 'declined' && j.status !== 'cancelled') (byDay[j.date] = byDay[j.date] || []).push(j); });
    var h = '<div class="bcal"><div class="bcal-top"><button data-act="cal-nav" data-n="-1" aria-label="Previous month">←</button><strong>' + MONTHS[m] + ' ' + y + '</strong><button data-act="cal-nav" data-n="1" aria-label="Next month">→</button><button class="mono" data-act="cal-today">Today</button></div><div class="bcal-grid">';
    ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].forEach(function (d) { h += '<span class="bcal-dow mono">' + d + '</span>'; });
    for (var i = 0; i < firstDow; i++) h += '<span class="bcal-d is-pad"></span>';
    for (var d = 1; d <= days; d++) {
      var k = fmt.ymd(new Date(y, m, d)), js = byDay[k] || [], blocked = S.settings.blocked.indexOf(k) >= 0, off = !S.settings.hours[new Date(y, m, d).getDay()].on;
      h += '<button class="bcal-d' + (k === t ? ' is-today' : '') + (k === S.calDay ? ' is-sel' : '') + (blocked ? ' is-blocked' : '') + (off ? ' is-off' : '') + '" data-act="cal-day" data-d="' + k + '" aria-label="' + fmt.date(k) + ', ' + js.length + ' jobs' + (blocked ? ', blocked' : '') + '"><span class="n">' + d + '</span>' +
        js.slice(0, 3).map(function (j) { return '<span class="ev ev-' + j.status + '">' + esc(j.client.name.split(' ')[0]) + '<i> · ' + esc(j.service.split(' ')[0]) + '</i></span>'; }).join('') + (js.length > 3 ? '<span class="ev-more mono">+' + (js.length - 3) + '</span>' : '') + (blocked ? '<span class="ev-more mono">Blocked</span>' : '') + '</button>';
    }
    h += '</div><div class="bcal-key mono"><span><i class="ev-new"></i>Inquiry</span><span><i class="ev-quoted"></i>Quoted</span><span><i class="ev-booked"></i>Booked</span><span><i class="ev-completed"></i>Completed</span><span><i class="k-blocked"></i>Blocked</span></div></div>';
    var day = '';
    if (S.calDay) {
      var dj = byDay[S.calDay] || [], bl = S.settings.blocked.indexOf(S.calDay) >= 0;
      day = '<section class="blk"><header class="blk-h"><h2 class="mono">' + fmt.date(S.calDay, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' }) + '</h2><div class="btns"><button class="btn btn-sm btn-ghost" data-act="block">' + (bl ? 'Unblock this day' : 'Block this day') + '</button><button class="btn btn-sm" data-act="add">+ Add job</button></div></header>' +
        (S.adding ? addForm() : '') + rows(dj, bl ? 'This day is blocked. Clients can’t request it.' : 'Nothing scheduled.') + '</section>';
    } else day = '<p class="empty">Select a day to see its jobs, add one, or block it off.</p>';
    return head('Schedule', 'Calendar') + h + day;
  }

  /* =====================================================  Availability  */
  function vAvail() {
    var D = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'], s = S.settings;
    var rowsH = D.map(function (n, i) {
      var h = s.hours[i];
      return '<div class="av-row"><label class="sw"><input type="checkbox" name="on' + i + '"' + (h.on ? ' checked' : '') + '><span>' + n + '</span></label><label><span class="vh">' + n + ' opens</span><input type="time" name="s' + i + '" value="' + esc(h.start) + '"></label><span class="mono">to</span><label><span class="vh">' + n + ' closes</span><input type="time" name="e' + i + '" value="' + esc(h.end) + '"></label></div>';
    }).join('');
    var bl = s.blocked.slice().sort().filter(function (d) { return d >= todayYmd(); });
    return head('Schedule', 'Availability') +
      '<form class="card" data-form="avail"><h2 class="mono">Weekly booking hours</h2><p class="note">Clients can only request dates and start times inside these hours. Booked and blocked days are removed from the public calendar automatically.</p>' + rowsH +
      '<label class="f f-in"><span>Minimum notice (days before a client can book)</span><input type="number" name="lead" min="0" max="60" value="' + esc(s.leadDays) + '"></label><div class="btns"><button class="btn btn-sm" type="submit">Save hours</button></div></form>' +
      '<form class="card" data-form="block"><h2 class="mono">Blocked dates</h2><p class="note">Days off, travel, or anything else. You can also block days from the Calendar.</p><div class="inline"><label class="f"><span>From</span><input type="date" name="from" required min="' + todayYmd() + '"></label><label class="f"><span>To (optional)</span><input type="date" name="to" min="' + todayYmd() + '"></label><button class="btn btn-sm" type="submit">Block</button></div>' +
      (bl.length ? '<ul class="pills">' + bl.map(function (d) { return '<li>' + fmt.date(d, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' }) + '<button type="button" data-act="unblock" data-d="' + d + '" aria-label="Unblock ' + fmt.date(d) + '">✕</button></li>'; }).join('') + '</ul>' : '<p class="empty">No upcoming blocked dates.</p>') + '</form>';
  }

  /* =====================================================  Settings  */
  function vSettings() {
    var s = S.settings;
    return head('Configuration', 'Settings') +
      '<form class="card" data-form="settings"><h2 class="mono">Quote &amp; invoice defaults</h2><div class="f4"><label class="f"><span>Retainer %</span><input type="number" name="depositPct" min="0" max="100" value="' + esc(s.depositPct) + '"></label><label class="f"><span>Sales tax %</span><input type="number" name="taxRate" min="0" max="20" step="0.01" value="' + esc(s.taxRate) + '"></label><label class="f"><span>Quote valid (days)</span><input type="number" name="quoteValidDays" min="1" max="90" value="' + esc(s.quoteValidDays) + '"></label><label class="f"><span>Invoice due (days)</span><input type="number" name="invoiceDueDays" min="0" max="90" value="' + esc(s.invoiceDueDays) + '"></label></div>' +
      '<label class="f"><span>How clients pay (printed on every invoice)</span><textarea name="payment" rows="3">' + esc(s.payment) + '</textarea></label><label class="f"><span>Online payment link (optional — PayPal.me, Venmo, Stripe or Square link)</span><input name="payLink" type="url" placeholder="https://" value="' + esc(s.payLink) + '"></label><div class="btns"><button class="btn btn-sm" type="submit">Save settings</button></div></form>' +
      '<form class="card" data-form="pin"><h2 class="mono">Change access code</h2><div class="f4"><label class="f"><span>Current code</span><input name="old" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="off" required></label><label class="f"><span>New 4-digit code</span><input name="neu" type="password" inputmode="numeric" pattern="\\d{4}" maxlength="4" autocomplete="off" required></label></div><div class="btns"><button class="btn btn-sm" type="submit">Change code</button></div></form>' +
      '<div class="card"><h2 class="mono">Data</h2>' + (store.remote ? '<p class="note">Live mode. Jobs, documents and settings are stored in your database and sync across devices.</p>' :
        '<p class="note"><strong>Preview mode.</strong> Everything is stored in this browser only, so inquiries sent from other devices will not arrive here yet. Connect the database (see README) to go live. Until then, keep a backup.</p><div class="btns"><button class="btn btn-sm btn-ghost" data-act="export">Download backup</button><label class="btn btn-sm btn-ghost">Restore backup<input type="file" accept="application/json" data-act="import" class="vh"></label></div>') + '</div>';
  }

  /* =====================================================  Job detail  */
  function contactBtns(j) {
    var c = j.client, h = '';
    if (c.email) h += '<a class="btn btn-sm btn-ghost" href="mailto:' + esc(c.email) + '">Email</a>';
    if (c.phone) h += '<a class="btn btn-sm btn-ghost" href="sms:' + esc(c.phone.replace(/[^\d+]/g, '')) + '">Text</a><a class="btn btn-sm btn-ghost" href="tel:' + esc(c.phone.replace(/[^\d+]/g, '')) + '">Call</a>';
    if (c.instagram) h += '<a class="btn btn-sm btn-ghost" target="_blank" rel="noopener" href="https://ig.me/m/' + encodeURIComponent(c.instagram) + '">Instagram</a>';
    return h;
  }
  /* Send buttons: preferred method first. */
  function sendBtns(j, kind, label) {
    var c = j.client, ms = [];
    if (c.email) ms.push('email'); if (c.phone) ms.push('text'); if (c.instagram) ms.push('instagram');
    var pref = c.pref === 'call' ? (c.phone ? 'text' : 'email') : c.pref;
    ms.sort(function (a, b) { return (a === pref ? -1 : 0) - (b === pref ? -1 : 0); });
    return '<div class="btns">' + ms.map(function (m, i) {
      return '<button class="btn btn-sm' + (i ? ' btn-ghost' : '') + '" data-act="send" data-kind="' + kind + '" data-m="' + m + '">' + (i ? 'by ' + PREF[m] : label + ' by ' + PREF[m] + ' →') + '</button>';
    }).join('') + '<button class="btn btn-sm btn-ghost" data-act="send" data-kind="' + kind + '" data-m="copy">Copy message</button></div>';
  }
  var SIGN = '\n\n' + B.owner + '\n' + B.name + '\n' + B.phoneDisplay;
  var TEMPLATES = {
    thanks: ['Thanks — got it', function (j) { return 'Hi ' + first(j) + ',\n\nThanks for reaching out to ' + B.name + '. I’ve got your request for ' + (j.service || 'a shoot').toLowerCase() + (j.date ? ' on ' + fmt.date(j.date) : '') + ' and I’d love to help. I’m putting a quote together and will send it over shortly.' + SIGN; }],
    info: ['Need more details', function (j) { return 'Hi ' + first(j) + ',\n\nThanks for your message. Before I put a quote together, could you tell me a little more about:\n\n- The location and how long you’d like coverage\n- Roughly how many people are involved\n- How you plan to use the photos or video\n\nOnce I have that I’ll send a quote right over.' + SIGN; }],
    busy: ['Date unavailable', function (j) { return 'Hi ' + first(j) + ',\n\nThanks for reaching out. Unfortunately I’m already committed on ' + (j.date ? fmt.date(j.date) : 'that date') + '. If you have any flexibility, I’d be glad to look at another day. Let me know what could work.' + SIGN; }],
    decline: ['Politely decline', function (j) { return 'Hi ' + first(j) + ',\n\nThank you for thinking of ' + B.name + '. I’m not able to take this one on, but I appreciate you reaching out and wish you the best with it.' + SIGN; }]
  };

  function quoteEditor(j) {
    var q = j.quote || { items: [[j.service || 'Photography session', 1, 0]], tax: S.settings.taxRate, dep: S.settings.depositPct, valid: addDays(S.settings.quoteValidDays), notes: '' };
    var T = docs.totals(q);
    return '<form data-form="quote" class="qf"><div class="qi-head mono"><span>Description</span><span>Qty</span><span>Rate $</span><span></span></div><div id="qItems">' +
      q.items.map(function (i, n) { return '<div class="qi"><label><span class="vh">Description</span><input name="d" value="' + esc(i[0]) + '" placeholder="Description"></label><label><span class="vh">Quantity</span><input name="q" type="number" min="0" step="0.5" value="' + esc(i[1]) + '"></label><label><span class="vh">Rate</span><input name="r" type="number" min="0" step="0.01" value="' + esc(i[2]) + '"></label><button type="button" data-act="q-del" data-n="' + n + '" aria-label="Remove line">✕</button></div>'; }).join('') +
      '</div><button type="button" class="lnk" data-act="q-add">+ Add line</button>' +
      '<div class="f4"><label class="f"><span>Sales tax %</span><input name="tax" type="number" min="0" step="0.01" value="' + esc(q.tax) + '"></label><label class="f"><span>Retainer %</span><input name="dep" type="number" min="0" max="100" value="' + esc(q.dep) + '"></label><label class="f"><span>Valid until</span><input name="valid" type="date" value="' + esc(q.valid) + '"></label></div>' +
      '<label class="f"><span>Notes shown on the quote (what’s included, deliverables)</span><textarea name="notes" rows="3">' + esc(q.notes) + '</textarea></label>' +
      '<div class="qt" id="qTotals">' + totalsLine(T) + '</div>' +
      '<div class="btns"><button class="btn btn-sm btn-ghost" type="submit">Save &amp; preview</button></div></form>';
  }
  function totalsLine(T) { return '<span>Subtotal <b>' + money(T.sub) + '</b></span><span>Tax <b>' + money(T.tax) + '</b></span><span>Retainer <b>' + money(T.deposit) + '</b></span><span class="big">Total <b>' + money(T.total) + '</b></span>'; }
  function readQuote(j) {
    var f = $('[data-form=quote]'); if (!f) return j.quote;
    var items = $$('.qi', f).map(function (r) { return [$('[name=d]', r).value.trim(), Number($('[name=q]', r).value) || 0, Number($('[name=r]', r).value) || 0]; });
    var q = j.quote || {};
    q.items = items; q.tax = Number(f.tax.value) || 0; q.dep = Number(f.dep.value) || 0; q.valid = f.valid.value; q.notes = f.notes.value.trim();
    q.n = q.n || 'Q-' + j.num.replace('GMP-', '');
    j.quote = q; return q;
  }
  function bindQuoteLive() {
    var f = $('[data-form=quote]'); if (!f) return;
    f.addEventListener('input', function () {
      var items = $$('.qi', f).map(function (r) { return ['', Number($('[name=q]', r).value) || 0, Number($('[name=r]', r).value) || 0]; });
      $('#qTotals').innerHTML = totalsLine(docs.totals({ items: items, tax: f.tax.value, dep: f.dep.value }));
    });
  }
  function payload(j, t, extra) {
    var q = j.quote, p = { t: t, job: j.num, d: todayYmd(), c: { name: j.client.name, email: j.client.email, phone: j.client.phone }, s: j.service, dt: j.date, tm: j.time, loc: j.location, items: q.items.filter(function (i) { return i[0]; }), tax: q.tax, dep: q.dep };
    Object.keys(extra).forEach(function (k) { p[k] = extra[k]; });
    return p;
  }

  function vJob() {
    var j = job(); if (!j) { S.view = 'jobs'; return vJobs(); }
    var c = j.client, q = j.quote, T = jobTotals(j), closed = ACTIVE.indexOf(j.status) < 0;
    var si = STEPS.indexOf(j.status);
    var steps = '<ol class="steps">' + STEPS.map(function (s, i) { return '<li class="' + (si >= 0 && i < si ? 'done' : i === si ? 'cur' : '') + '"><span class="mono">0' + (i + 1) + '</span>' + STATUS[s].replace(' inquiry', '') + '</li>'; }).join('') + '</ol>';

    /* request */
    var req = '<section class="card"><header class="blk-h"><h2 class="mono">The request</h2><button class="lnk" data-act="edit-toggle">' + (S.editing ? 'Cancel' : 'Edit details') + '</button></header>' +
      (S.editing ? '<form data-form="details"><div class="f2"><label class="f"><span>Service</span><input name="service" value="' + esc(j.service) + '"></label><label class="f"><span>Location</span><input name="location" value="' + esc(j.location) + '"></label></div><div class="f2"><label class="f"><span>Date</span><input type="date" name="date" value="' + esc(j.date) + '"></label><label class="f"><span>Start time</span><input type="time" name="time" value="' + esc(j.time) + '"></label></div><div class="f2"><label class="f"><span>Client name</span><input name="name" value="' + esc(c.name) + '"></label><label class="f"><span>Email</span><input name="email" type="email" value="' + esc(c.email) + '"></label></div><div class="f2"><label class="f"><span>Phone</span><input name="phone" value="' + esc(c.phone) + '"></label><label class="f"><span>Instagram</span><input name="instagram" value="' + esc(c.instagram) + '"></label></div><div class="btns"><button class="btn btn-sm" type="submit">Save details</button></div></form>' :
        '<dl class="kv"><div><dt>Service</dt><dd>' + esc(j.service || '—') + '</dd></div><div><dt>When</dt><dd>' + when(j) + '</dd></div><div><dt>Where</dt><dd>' + esc(j.location || '—') + '</dd></div><div><dt>Budget</dt><dd>' + esc(j.budget || '—') + '</dd></div></dl>' + (j.message ? '<blockquote class="msg">' + esc(j.message).replace(/\n/g, '<br>') + '</blockquote>' : '')) + '</section>';

    /* reply */
    var reply = closed ? '' : '<section class="card"><h2 class="mono">Reply to ' + esc(first(j)) + '</h2><p class="note">Prefers <strong>' + PREF[c.pref] + '</strong>. Pick a starting point, edit if you like, then send. It opens in your own mail or messages app, ready to go.</p>' +
      '<div class="chips">' + Object.keys(TEMPLATES).map(function (k) { return '<button data-act="tpl" data-k="' + k + '" aria-pressed="false">' + TEMPLATES[k][0] + '</button>'; }).join('') + '</div>' +
      '<label class="f"><span class="vh">Message</span><textarea id="replyText" rows="8">' + esc(TEMPLATES.thanks[1](j)) + '</textarea></label>' + sendBtns(j, 'reply', 'Send') + '</section>';

    /* quote */
    var quote = '';
    if (!closed || q) {
      var qStatus = !q ? 'Not started' : q.acceptedAt ? 'Accepted ' + fmt.date(q.acceptedAt) + (q.acceptedBy ? ' by ' + esc(q.acceptedBy) : '') : q.sentAt ? 'Sent ' + fmt.date(q.sentAt) + ' · awaiting client' : 'Draft';
      quote = '<section class="card"><header class="blk-h"><h2 class="mono">Quote ' + (q && q.n ? esc(q.n) : '') + '</h2><span class="mono dim">' + qStatus + '</span></header>';
      if (q && q.acceptedAt) quote += '<div class="qt">' + totalsLine(T) + '</div><div class="btns"><button class="btn btn-sm btn-ghost" data-act="preview" data-t="quote">View quote</button></div>';
      else if (!closed) {
        quote += quoteEditor(j);
        if (q && q.items && T.total > 0) quote += '<div class="sendbar"><p class="note">Sends ' + esc(first(j)) + ' a link to the branded quote. They can accept it online with one click.</p>' + sendBtns(j, 'quote', q.sentAt ? 'Resend quote' : 'Send quote') + (q.sentAt ? '<div class="btns"><button class="btn btn-sm btn-ghost" data-act="accept">Mark accepted manually</button></div>' : '') + '</div>';
      }
      quote += '</section>';
    }

    /* booking docs */
    var book = '';
    if (q && q.acceptedAt) {
      var ct = j.contract || {}, paid = j.paid || {};
      var invs = (j.invoices || []).map(function (i, n) { return '<li><span class="mono">' + esc(i.n) + '</span><span>' + { deposit: 'Retainer', full: 'Full payment', balance: 'Balance' }[i.kind] + ' · ' + money(i.amount) + '</span><span class="dim">Sent ' + fmt.date(i.sentAt, { month: 'short', day: 'numeric' }) + '</span><button class="lnk" data-act="preview" data-t="invoice" data-n="' + n + '">View</button></li>'; }).join('');
      book = '<section class="card"><header class="blk-h"><h2 class="mono">Agreement &amp; payment</h2><span class="mono dim">' + (ct.signedAt ? 'Signed ' + fmt.date(ct.signedAt) : ct.sentAt ? 'Agreement sent · awaiting signature' : 'Not sent') + '</span></header>' +
        (closed ? '' : '<div class="f2"><label class="f"><span>Estimated delivery (printed on agreement)</span><input id="ctDeliver" value="' + esc(ct.deliver || 'Within 3 weeks of the shoot') + '"></label><label class="f"><span>Invoice due date</span><input id="invDue" type="date" value="' + addDays(S.settings.invoiceDueDays) + '"></label></div>' +
          '<div class="pkg"><div><h3>Agreement + retainer invoice</h3><p class="note">Services Agreement to sign and an invoice for the ' + money(T.deposit) + ' retainer.</p>' + sendBtns(j, 'pkg-deposit', 'Send') + '</div>' +
          '<div><h3>Agreement + payment in full</h3><p class="note">Services Agreement to sign and an invoice for the full ' + money(T.total) + '.</p>' + sendBtns(j, 'pkg-full', 'Send') + '</div></div>' +
          '<details class="more"><summary class="mono">Send one document on its own</summary><div class="btns"><button class="btn btn-sm btn-ghost" data-act="send" data-kind="contract" data-m="auto">Agreement only</button><button class="btn btn-sm btn-ghost" data-act="send" data-kind="inv-deposit" data-m="auto">Retainer invoice</button><button class="btn btn-sm btn-ghost" data-act="send" data-kind="inv-balance" data-m="auto">Balance invoice (' + money(T.balance) + ')</button><button class="btn btn-sm btn-ghost" data-act="send" data-kind="inv-full" data-m="auto">Full invoice</button><button class="btn btn-sm btn-ghost" data-act="preview" data-t="contract">Preview agreement</button></div></details>') +
        (invs ? '<ul class="invs">' + invs + '</ul>' : '') +
        '<div class="checks"><label class="sw"><input type="checkbox" data-act="flag" data-k="signed"' + (ct.signedAt ? ' checked' : '') + '><span>Agreement signed</span></label><label class="sw"><input type="checkbox" data-act="flag" data-k="deposit"' + (paid.deposit ? ' checked' : '') + '><span>Retainer received</span></label><label class="sw"><input type="checkbox" data-act="flag" data-k="full"' + (paid.full ? ' checked' : '') + '><span>Paid in full</span></label></div>' +
        (j.status === 'accepted' ? '<div class="sendbar"><p class="note">' + (ct.signedAt && (paid.deposit || paid.full) ? 'Signed and paid. Confirm to lock the date on the public calendar.' : 'Confirm once the agreement is signed and the retainer is in.') + '</p><div class="btns"><button class="btn btn-sm" data-act="book">Confirm booking ✓</button></div></div>' : '') + '</section>';
    }

    var preview = S.preview ? '<section class="card pv" id="pv"><header class="blk-h"><h2 class="mono">Preview — ' + docs.TITLES[S.preview.t] + '</h2><div class="btns"><button class="lnk" data-act="pv-print">Print / PDF</button><button class="lnk" data-act="pv-close">Close preview</button></div></header><article class="paper">' + docs.render(S.preview) + '</article></section>' : '';

    var hist = '<section class="card"><h2 class="mono">Activity</h2><ol class="hist">' + (j.log || []).slice().reverse().map(function (l) { return '<li><time class="mono">' + new Date(l.at).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }) + '</time><span>' + esc(l.text) + '</span></li>'; }).join('') + '</ol></section>';

    var side = '<aside class="jside"><section class="card"><h2 class="mono">Client</h2><p class="who">' + esc(c.name) + '</p><dl class="kv kv-1">' +
      (c.email ? '<div><dt>Email</dt><dd>' + esc(c.email) + '</dd></div>' : '') + (c.phone ? '<div><dt>Phone</dt><dd>' + esc(c.phone) + '</dd></div>' : '') + (c.instagram ? '<div><dt>Instagram</dt><dd>@' + esc(c.instagram) + '</dd></div>' : '') +
      '<div><dt>Prefers</dt><dd>' + PREF[c.pref] + '</dd></div><div><dt>Received</dt><dd>' + fmt.date(j.createdAt) + '</dd></div></dl><div class="btns">' + contactBtns(j) + '</div></section>' +
      '<section class="card"><h2 class="mono">Job status</h2><div class="stack">' +
      (j.status === 'booked' ? '<button class="btn btn-sm" data-act="complete">Mark job completed ✓</button>' : '') +
      (j.status === 'new' ? '<button class="btn btn-sm btn-ghost" data-act="status" data-s="replied">Mark as replied</button>' : '') +
      (!closed && j.status !== 'booked' ? '<button class="btn btn-sm btn-ghost" data-act="status" data-s="declined">Decline inquiry</button>' : '') +
      (j.status === 'booked' ? '<button class="btn btn-sm btn-ghost" data-act="status" data-s="cancelled">Client cancelled</button>' : '') +
      (closed ? '<button class="btn btn-sm btn-ghost" data-act="reopen">Reopen job</button>' : '') +
      '<button class="lnk danger" data-act="delete">Delete permanently</button></div></section>' +
      '<section class="card"><h2 class="mono">Private notes</h2><label class="f"><span class="vh">Private notes</span><textarea id="notes" rows="5" placeholder="Only you see these.">' + esc(j.notes) + '</textarea></label><div class="btns"><button class="btn btn-sm btn-ghost" data-act="notes">Save notes</button></div></section></aside>';

    return '<button class="back mono" data-act="nav" data-v="' + (closed ? 'log' : 'jobs') + '">← ' + (closed ? 'Job log' : 'All jobs') + '</button>' +
      head(esc(j.num), esc(c.name), tag(j.status)) + steps + '<div class="jgrid"><div class="jmain">' + req + reply + quote + book + preview + hist + '</div>' + side + '</div>';
  }

  /* =====================================================  sending  */
  function docLink(p) {
    var tokn = store.uid(20); p.k = tokn;
    var base = new URL('doc.html', location.href).href;
    return store.putDoc(tokn, p).then(function () {
      if (store.remote) return { url: base + '?k=' + tokn, token: tokn };
      return store.pack(p).then(function (s) { return { url: base + '#' + s, token: tokn }; });
    });
  }
  function nextInv(j) { return 'INV-' + j.num.replace('GMP-', '') + '-' + ((j.invoices || []).length + 1); }
  function mkInvoice(j, kind, due) {
    var T = jobTotals(j), paid = j.paid || {};
    var amount = kind === 'deposit' ? T.deposit : kind === 'balance' ? T.balance : T.total;
    var p = payload(j, 'invoice', { n: nextInv(j), kind: kind, amount: amount, due: due, pay: S.settings.payment, link: S.settings.payLink, paidAmt: kind === 'balance' && paid.deposit ? T.deposit : 0 });
    return docLink(p).then(function (l) {
      j.invoices = j.invoices || []; j.invoices.push({ n: p.n, kind: kind, amount: amount, due: due, sentAt: new Date().toISOString(), token: l.token, p: p });
      return { url: l.url, n: p.n, amount: amount };
    });
  }
  function mkContract(j, deliver) {
    var q = j.quote, n = 'SA-' + j.num.replace('GMP-', '');
    var p = payload(j, 'contract', { n: n, deliver: deliver, notes: q.notes });
    return docLink(p).then(function (l) {
      j.contract = { n: n, deliver: deliver, sentAt: new Date().toISOString(), token: l.token, signedAt: null, p: p };
      return { url: l.url, n: n };
    });
  }
  function deliver(j, method, subject, body) {
    var c = j.client;
    if (method === 'auto') method = c.pref === 'call' ? (c.phone ? 'text' : 'email') : c.pref;
    if (method === 'email' && !c.email) method = 'copy';
    if (method === 'text' && !c.phone) method = 'copy';
    if (method === 'instagram' && !c.instagram) method = 'copy';
    var copy = function () { return navigator.clipboard ? navigator.clipboard.writeText(body).catch(function () { }) : Promise.resolve(); };
    if (method === 'email') location.href = 'mailto:' + c.email.replace(/[\s?&]/g, '') + '?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
    else if (method === 'text') location.href = 'sms:' + c.phone.replace(/[^\d+]/g, '') + '?&body=' + encodeURIComponent(body);
    else if (method === 'instagram') { copy().then(function () { toast('Message copied. Paste it into the Instagram chat.'); }); window.open('https://ig.me/m/' + encodeURIComponent(c.instagram), '_blank', 'noopener'); }
    else { copy(); toast('Message copied to clipboard.'); }
    return method === 'copy' ? 'copied' : 'sent by ' + PREF[method].toLowerCase();
  }
  function doSend(kind, method) {
    var j = job(), T, how, due = ($('#invDue') || {}).value || addDays(S.settings.invoiceDueDays), del = ($('#ctDeliver') || {}).value || '';
    var hi = 'Hi ' + first(j) + ',\n\n';
    if (kind === 'reply') {
      how = deliver(j, method, 'Your inquiry with ' + B.name + ' (' + j.num + ')', $('#replyText').value);
      log(j, 'Reply ' + how); if (j.status === 'new') j.status = 'replied';
      return save(j).then(render);
    }
    if (kind === 'quote') {
      var q = readQuote(j); T = docs.totals(q);
      if (!T.total) return toast('Add at least one line with a price first.');
      return docLink(payload(j, 'quote', { n: q.n, valid: q.valid, notes: q.notes })).then(function (l) {
        q.token = l.token; q.sentAt = new Date().toISOString();
        how = deliver(j, method, 'Your quote from ' + B.name + ' — ' + q.n,
          hi + 'Thanks for reaching out. Your quote for ' + (j.service || 'your shoot').toLowerCase() + (j.date ? ' on ' + fmt.date(j.date) : '') + ' is ready:\n\n' + l.url + '\n\nTotal: ' + money(T.total) + '. You can review everything and accept it online. The quote is valid until ' + fmt.date(q.valid) + '. Once you accept, I’ll send the agreement and retainer invoice to lock in your date.' + SIGN);
        log(j, 'Quote ' + q.n + ' (' + money(T.total) + ') ' + how);
        if (j.status === 'new' || j.status === 'replied') j.status = 'quoted';
        return save(j).then(render);
      });
    }
    T = jobTotals(j);
    var jobs = [], wantC = kind === 'contract' || kind.indexOf('pkg') === 0, invKind = { 'pkg-deposit': 'deposit', 'pkg-full': 'full', 'inv-deposit': 'deposit', 'inv-full': 'full', 'inv-balance': 'balance' }[kind];
    return (wantC ? mkContract(j, del) : Promise.resolve(null)).then(function (ct) {
      return (invKind ? mkInvoice(j, invKind, due) : Promise.resolve(null)).then(function (inv) {
        var body = hi, subj;
        if (ct && inv) {
          subj = 'Your agreement and invoice from ' + B.name;
          body += 'Thank you for accepting the quote. Two quick steps lock in your date:\n\n1. Review and sign the Services Agreement:\n' + ct.url + '\n\n2. ' + (invKind === 'full' ? 'Payment in full' : 'Retainer') + ' invoice ' + inv.n + ' for ' + money(inv.amount) + ', due ' + fmt.date(due) + ':\n' + inv.url + '\n\nYour date is confirmed as soon as both are done. Any questions, just reply here.';
        } else if (ct) {
          subj = 'Your Services Agreement from ' + B.name;
          body += 'Here is your Services Agreement to review and sign online:\n\n' + ct.url + '\n\nIt only takes a minute. Let me know if you have any questions.';
        } else {
          subj = 'Invoice ' + inv.n + ' from ' + B.name;
          body += 'Here is invoice ' + inv.n + ' for ' + money(inv.amount) + ', due ' + fmt.date(due) + ':\n\n' + inv.url + '\n\nPayment details are on the invoice. Thank you!';
        }
        how = deliver(j, method, subj, body + SIGN);
        log(j, (ct ? 'Agreement ' + ct.n : '') + (ct && inv ? ' and ' : '') + (inv ? 'invoice ' + inv.n + ' (' + money(inv.amount) + ')' : '') + ' ' + how);
        return save(j).then(render);
      });
    });
  }

  /* =====================================================  actions  */
  var ACT = {
    nav: function (el) { go(el.dataset.v); },
    open: function (el) { S.editing = false; go('job', el.dataset.id); },
    lock: function () { store.logout(); pinScreen('login'); },
    filter: function (el) { S.filter = el.dataset.f; render(); },
    add: function () { S.adding = true; render(); var f = $('[data-form=add] input'); if (f) f.focus(); },
    'add-cancel': function () { S.adding = false; render(); },
    'cal-nav': function (el) { var d = new Date(S.calMonth[0], S.calMonth[1] + Number(el.dataset.n), 1); S.calMonth = [d.getFullYear(), d.getMonth()]; render(); },
    'cal-today': function () { S.calMonth = null; S.calDay = todayYmd(); render(); },
    'cal-day': function (el) { S.calDay = el.dataset.d; S.adding = false; render(); },
    block: function () { toggleBlock(S.calDay); },
    unblock: function (el) { toggleBlock(el.dataset.d); },
    'edit-toggle': function () { S.editing = !S.editing; render(); },
    tpl: function (el) { $('#replyText').value = TEMPLATES[el.dataset.k][1](job()); $$('[data-act=tpl]').forEach(function (b) { b.setAttribute('aria-pressed', String(b === el)); }); },
    'q-add': function () { var q = readQuote(job()); q.items.push(['', 1, 0]); render(); var r = $$('.qi [name=d]'); r[r.length - 1].focus(); },
    'q-del': function (el) { var q = readQuote(job()); q.items.splice(Number(el.dataset.n), 1); if (!q.items.length) q.items.push(['', 1, 0]); render(); },
    send: function (el) { el.disabled = true; var r = doSend(el.dataset.kind, el.dataset.m); if (r && r.catch) r.catch(function () { toast('Could not prepare the document.'); render(); }); },
    accept: function () { var j = job(); j.quote.acceptedAt = new Date().toISOString(); j.quote.acceptedBy = j.client.name; j.status = 'accepted'; log(j, 'Quote marked accepted'); save(j).then(render); },
    book: function () { var j = job(); j.status = 'booked'; log(j, 'Booking confirmed' + (j.date ? ' for ' + fmt.date(j.date) : '')); save(j).then(render); toast('Booked. The date is now closed on the public calendar.'); },
    complete: function () { var j = job(); j.status = 'completed'; j.completedAt = new Date().toISOString(); log(j, 'Job completed'); save(j).then(function () { go('log'); toast(j.num + ' moved to the job log.'); }); },
    status: function (el) { var j = job(), s = el.dataset.s; if ((s === 'declined' || s === 'cancelled') && !confirm('Move this job to the log as ' + STATUS[s].toLowerCase() + '?')) return; j.status = s; if (s !== 'replied') j.completedAt = new Date().toISOString(); log(j, 'Status set to ' + STATUS[s].toLowerCase()); save(j).then(render); },
    reopen: function () { var j = job(); j.status = j.quote && j.quote.acceptedAt ? 'accepted' : j.quote && j.quote.sentAt ? 'quoted' : 'replied'; j.completedAt = null; log(j, 'Job reopened'); save(j).then(render); },
    'delete': function () { var j = job(); if (!confirm('Permanently delete ' + j.num + ' (' + j.client.name + ')? This cannot be undone.')) return; store.deleteJob(j.id).then(function () { S.jobs = S.jobs.filter(function (x) { return x.id !== j.id; }); go('jobs'); toast('Job deleted.'); }); },
    notes: function () { var j = job(); j.notes = $('#notes').value; save(j).then(function () { toast('Notes saved.'); }); },
    preview: function (el) {
      var j = job(), t = el.dataset.t;
      if (t === 'quote') S.preview = payload(j, 'quote', { n: j.quote.n, valid: j.quote.valid, notes: j.quote.notes, signature: j.quote.acceptedAt ? { name: j.quote.acceptedBy || j.client.name, at: j.quote.acceptedAt } : null });
      else if (t === 'invoice') S.preview = j.invoices[Number(el.dataset.n)].p;
      else { var ct = j.contract; S.preview = ct && ct.p ? JSON.parse(JSON.stringify(ct.p)) : payload(j, 'contract', { n: 'SA-' + j.num.replace('GMP-', ''), deliver: ($('#ctDeliver') || {}).value || '', notes: j.quote.notes }); if (ct && ct.signedAt) S.preview.signature = { name: ct.signedBy || j.client.name, at: ct.signedAt }; }
      render(); $('#pv').scrollIntoView({ behavior: 'smooth' });
    },
    'pv-close': function () { S.preview = null; render(); },
    'pv-print': function () { document.body.classList.add('print-pv'); window.print(); document.body.classList.remove('print-pv'); },
    csv: function () {
      var q = function (v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; };
      var lines = [['Job', 'Status', 'Client', 'Email', 'Phone', 'Service', 'Shoot date', 'Location', 'Total', 'Received', 'Closed'].join(',')];
      S.jobs.forEach(function (j) { lines.push([j.num, STATUS[j.status], j.client.name, j.client.email, j.client.phone, j.service, j.date, j.location, jobTotals(j).total, j.createdAt.slice(0, 10), (j.completedAt || '').slice(0, 10)].map(q).join(',')); });
      download('gmp-job-log-' + todayYmd() + '.csv', lines.join('\n'), 'text/csv');
    },
    'export': function () { download('gmp-backup-' + todayYmd() + '.json', JSON.stringify(store.exportAll()), 'application/json'); }
  };
  function download(name, text, type) { var a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type: type })); a.download = name; document.body.appendChild(a); a.click(); a.remove(); }
  function toggleBlock(d) {
    var b = S.settings.blocked, i = b.indexOf(d); if (i >= 0) b.splice(i, 1); else b.push(d);
    store.saveSettings(S.settings).then(render);
  }

  app.addEventListener('click', function (e) {
    var el = e.target.closest('[data-act]'); if (!el || el.tagName === 'INPUT') return;
    var fn = ACT[el.dataset.act]; if (fn) { e.preventDefault(); fn(el); }
  });
  app.addEventListener('change', function (e) {
    var el = e.target;
    if (el.dataset.act === 'flag') {
      var j = job(), k = el.dataset.k; j.paid = j.paid || {};
      if (k === 'signed') { j.contract = j.contract || {}; j.contract.signedAt = el.checked ? new Date().toISOString() : null; log(j, 'Agreement marked ' + (el.checked ? 'signed' : 'not signed')); }
      else { j.paid[k] = el.checked; log(j, (k === 'deposit' ? 'Retainer' : 'Full payment') + (el.checked ? ' received' : ' unmarked')); }
      save(j).then(render);
    }
    if (el.dataset.act === 'import' && el.files[0]) {
      var r = new FileReader();
      r.onload = function () { try { var o = JSON.parse(r.result); if (!Array.isArray(o.jobs)) throw 0; if (confirm('Replace everything in this browser with the backup (' + o.jobs.length + ' jobs)?')) { store.importAll(o); boot(); toast('Backup restored.'); } } catch (x) { toast('That file is not a valid backup.'); } };
      r.readAsText(el.files[0]);
    }
  });
  app.addEventListener('submit', function (e) {
    var f = e.target, kind = f.dataset.form; if (!kind) return; e.preventDefault();
    var j = job();
    if (kind === 'add') {
      if (!f.name.value.trim()) return f.name.focus();
      store.createJob({ name: f.name.value.trim(), email: f.email.value.trim(), phone: f.phone.value.trim(), pref: f.pref.value, service: f.service.value, location: f.location.value, date: f.date.value, time: f.time.value, message: f.message.value })
        .then(function (nj) { nj.status = 'replied'; S.jobs.push(nj); return save(nj).then(function () { go('job', nj.id); }); });
    } else if (kind === 'details') {
      j.service = f.service.value; j.location = f.location.value; j.date = f.date.value; j.time = f.time.value;
      j.client.name = f.name.value; j.client.email = f.email.value; j.client.phone = f.phone.value; j.client.instagram = f.instagram.value.replace(/^@/, '');
      S.editing = false; log(j, 'Details updated'); save(j).then(render);
    } else if (kind === 'quote') {
      var q = readQuote(j); save(j).then(function () { S.preview = payload(j, 'quote', { n: q.n, valid: q.valid, notes: q.notes }); render(); $('#pv').scrollIntoView({ behavior: 'smooth' }); });
    } else if (kind === 'avail') {
      for (var i = 0; i < 7; i++) S.settings.hours[i] = { on: f['on' + i].checked, start: f['s' + i].value || '09:00', end: f['e' + i].value || '17:00' };
      S.settings.leadDays = Number(f.lead.value) || 0;
      store.saveSettings(S.settings).then(function () { toast('Availability saved. The public calendar is updated.'); });
    } else if (kind === 'block') {
      var a = f.from.value, b = f.to.value || a; if (!a) return;
      for (var d = new Date(a + 'T12:00:00'), end = new Date(b + 'T12:00:00'), n = 0; d <= end && n < 120; d.setDate(d.getDate() + 1), n++) { var k = fmt.ymd(d); if (S.settings.blocked.indexOf(k) < 0) S.settings.blocked.push(k); }
      store.saveSettings(S.settings).then(render);
    } else if (kind === 'settings') {
      ['depositPct', 'taxRate', 'quoteValidDays', 'invoiceDueDays'].forEach(function (k) { S.settings[k] = Number(f[k].value) || 0; });
      S.settings.payment = f.payment.value.trim(); S.settings.payLink = /^https:\/\//.test(f.payLink.value.trim()) ? f.payLink.value.trim() : '';
      store.saveSettings(S.settings).then(function () { toast('Settings saved.'); });
    } else if (kind === 'pin') {
      if (!/^\d{4}$/.test(f.neu.value) || !/^\d{4}$/.test(f.old.value)) return toast('Codes are exactly 4 digits.');
      store.changePin(f.old.value, f.neu.value).then(function (r) { toast(r && r.ok ? 'Access code changed.' : 'Current code is incorrect.'); if (r && r.ok) f.reset(); }).catch(function () { toast('Could not change the code.'); });
    }
  });

  /* =====================================================  start  */
  if (store.authed()) boot();
  else store.pinState().then(function (s) { pinScreen(s === 'unset' ? 'create' : 'login'); });
})();
