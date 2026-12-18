/* Client-facing document page: view, print, accept a quote, sign the agreement. */
(function () {
  'use strict';
  var G = window.GMP, store = G.store, docs = G.docs, fmt = G.fmt, esc = fmt.esc, B = window.GMP_CONFIG.biz;
  var $ = function (s) { return document.querySelector(s); };
  var token = new URLSearchParams(location.search).get('k');
  var packed = location.hash.slice(1);
  var doc = null, fp = '';

  function fail(title, text) {
    $('#msg').innerHTML = '<p class="mono idx">Green Mountain Production</p><h1>' + title + '</h1><p>' + text + '</p><p><a class="btn btn-ghost" href="mailto:' + esc(B.email) + '">Email ' + esc(B.owner) + '</a></p>';
  }
  function fingerprint(p) {
    var c = JSON.parse(JSON.stringify(p)); delete c.signature;
    return store.sha(JSON.stringify(c)).then(function (h) { return h.slice(0, 12).toUpperCase(); });
  }

  var load = token ? store.getDoc(token) : packed ? store.unpack(packed) : Promise.resolve(null);
  load.then(function (p) {
    if (!p || !p.t) return fail('This link isn’t working.', 'The document could not be found. It may have been replaced by a newer version. Please contact us and we’ll send a fresh link.');
    doc = p;
    return fingerprint(p).then(function (f) {
      fp = f;
      if (!doc.signature) { try { var s = localStorage.getItem('gmp.sig.' + fp); if (s) doc.signature = JSON.parse(s); } catch (e) { /* ignore */ } }
      show();
    });
  }).catch(function () { fail('This link isn’t working.', 'The document could not be opened. Please contact us and we’ll send a fresh link.'); });

  function show() {
    document.title = docs.TITLES[doc.t] + ' ' + doc.n + ' — ' + B.name;
    $('#paper').innerHTML = docs.render(doc);
    $('#msg').hidden = true; $('#wrap').hidden = false; $('#printBtn').hidden = false;
    action();
  }
  $('#printBtn').addEventListener('click', function () { window.print(); });
  window.addEventListener('hashchange', function () { location.reload(); });

  function confirmMail() {
    var T = docs.totals(doc), what = docs.TITLES[doc.t] + ' No. ' + doc.n;
    var verb = doc.t === 'quote' ? 'accept' : 'have electronically signed';
    var body = 'I, ' + doc.signature.name + ', ' + verb + ' ' + what + ' (Job ' + doc.job + ') from ' + B.name + '.\n\n' +
      'Total: ' + fmt.money(T.total) + '\nRetainer: ' + fmt.money(T.deposit) + '\n' +
      'Signed: ' + new Date(doc.signature.at).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' }) + '\n' +
      'Document fingerprint: ' + fp + '\n\nI agree that this email and my electronic signature are legally binding.';
    return 'mailto:' + B.email + '?subject=' + encodeURIComponent((doc.t === 'quote' ? 'Quote accepted — ' : 'Agreement signed — ') + doc.n) + '&body=' + encodeURIComponent(body);
  }

  function action() {
    var a = $('#act');
    if (doc.t === 'invoice') { a.hidden = true; return; }
    a.hidden = false;
    var isQ = doc.t === 'quote';
    if (doc.signature) {
      a.innerHTML = '<p class="mono idx">' + (isQ ? 'Quote accepted' : 'Agreement signed') + '</p><h2>Thank you, ' + esc(doc.signature.name.split(' ')[0]) + '. ' + (isQ ? 'Your acceptance is recorded.' : 'Your signature is recorded.') + '</h2>' +
        '<p>' + (isQ ? 'Next you’ll receive the Services Agreement and the retainer invoice. Your date is held once both are complete.' : 'Keep a copy for your records using “Print / save PDF” above. Your date is confirmed once the retainer is received.') + '</p>' +
        '<p>Please send the confirmation email so ' + esc(B.owner) + ' has your signed record. It opens in your email app, already filled in.</p>' +
        '<div class="row"><a class="btn" id="mailBtn" href="' + confirmMail() + '">Send confirmation email <span aria-hidden="true">→</span></a><button class="btn btn-ghost" type="button" id="p2">Print / save PDF</button></div>';
      $('#p2').addEventListener('click', function () { window.print(); });
      return;
    }
    if (isQ && doc.valid && doc.valid < fmt.ymd(new Date())) {
      a.innerHTML = '<p class="mono idx">Quote expired</p><h2>This quote was valid until ' + fmt.date(doc.valid) + '.</h2><p>Please get in touch for an updated quote.</p><div class="row"><a class="btn" href="mailto:' + esc(B.email) + '?subject=' + encodeURIComponent('Updated quote request — ' + doc.n) + '">Request an updated quote</a></div>';
      return;
    }
    a.innerHTML = '<p class="mono idx">' + (isQ ? 'Accept this quote' : 'Sign this agreement') + '</p>' +
      '<h2>' + (isQ ? 'Happy with the quote? Accept it here.' : 'Ready to book? Sign below.') + '</h2>' +
      '<p>' + (isQ ? 'Accepting tells us to prepare your Services Agreement and retainer invoice. Your date is reserved once the agreement is signed and the retainer is paid.' : 'Please read the full agreement above. Type your full legal name to sign. If the person being photographed is under 18, a parent or legal guardian must sign.') + '</p>' +
      '<form id="sigForm" novalidate>' +
      '<label class="f"><span>Full legal name <b>*</b></span><input name="name" autocomplete="name" required maxlength="120" value="' + esc(doc.c.name) + '"></label>' +
      '<div class="sig-prev" id="sigPrev" aria-hidden="true"></div>' +
      '<label class="chk" style="margin:1.1rem 0"><input type="checkbox" name="ok" required><span>' +
      (isQ ? 'I accept this quote and its terms.' : 'I have read and agree to this Services Agreement, including the non-refundable retainer, cancellation terms, copyright and release, and limitation of liability.') +
      ' I consent to use electronic records and signatures, and I understand my typed name is my legal signature. <b>*</b></span></label>' +
      '<p class="form-err" id="sigErr" role="alert" hidden></p>' +
      '<div class="row"><button class="btn" type="submit">' + (isQ ? 'I accept this quote' : 'I sign') + ' <span aria-hidden="true">→</span></button></div></form>';
    var f = $('#sigForm'), prev = $('#sigPrev');
    function paint() { prev.textContent = f.name.value; } paint();
    f.name.addEventListener('input', paint);
    f.addEventListener('submit', function (e) {
      e.preventDefault(); var err = $('#sigErr'); err.hidden = true;
      var name = f.name.value.trim();
      if (name.split(/\s+/).length < 2) { err.textContent = 'Please type your full legal name (first and last).'; err.hidden = false; f.name.focus(); return; }
      if (!f.ok.checked) { err.textContent = 'Please tick the box to confirm you agree.'; err.hidden = false; f.ok.focus(); return; }
      var sig = { name: name, at: new Date().toISOString(), fp: fp, ua: navigator.userAgent.slice(0, 160), tz: Intl.DateTimeFormat().resolvedOptions().timeZone };
      var btn = f.querySelector('button'); btn.disabled = true;
      (token ? store.signDoc(token, sig) : Promise.resolve()).then(function () {
        doc.signature = sig;
        try { localStorage.setItem('gmp.sig.' + fp, JSON.stringify(sig)); } catch (x) { /* private mode */ }
        if (!token && packed) { store.signDoc(doc.k || '', sig); }
        $('#paper').innerHTML = docs.render(doc); action();
        $('#act').scrollIntoView({ block: 'center' });
        var m = $('#mailBtn'); if (m) m.focus();
      }).catch(function () { btn.disabled = false; err.textContent = 'We couldn’t record your signature. Please try again or contact us.'; err.hidden = false; });
    });
  }
})();
