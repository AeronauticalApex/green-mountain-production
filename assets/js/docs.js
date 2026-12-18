/* Quote, invoice and contract templates. Used by the staff portal (preview)
   and by doc.html (what the client sees). */
(function () {
  'use strict';
  var C = window.GMP_CONFIG, B = C.biz, fmt = window.GMP.fmt, esc = fmt.esc, money = fmt.money;

  function totals(p) {
    var sub = (p.items || []).reduce(function (s, i) { return s + (Number(i[1]) || 0) * (Number(i[2]) || 0); }, 0);
    var tax = Math.round(sub * (Number(p.tax) || 0)) / 100;
    var total = Math.round((sub + tax) * 100) / 100;
    var deposit = Math.round(total * (Number(p.dep) || 0)) / 100;
    return { sub: sub, tax: tax, total: total, deposit: deposit, balance: Math.round((total - deposit) * 100) / 100 };
  }

  function head(p, title) {
    return '<header class="d-head">' +
      '<div class="d-brand"><img src="assets/img/logo-180.png" width="72" height="72" alt="Green Mountain Production logo">' +
      '<div><strong>' + esc(B.name) + '</strong><span>' + esc(B.owner) + '</span><span>' + esc(B.city) + '</span><span>' + esc(B.phoneDisplay) + '</span><span>' + esc(B.email) + '</span></div></div>' +
      '<div class="d-title"><h1>' + title + '</h1><dl>' +
      '<div><dt>No.</dt><dd>' + esc(p.n) + '</dd></div>' +
      '<div><dt>Issued</dt><dd>' + fmt.date(p.d) + '</dd></div>' +
      (p.t === 'quote' && p.valid ? '<div><dt>Valid until</dt><dd>' + fmt.date(p.valid) + '</dd></div>' : '') +
      (p.t === 'invoice' && p.due ? '<div><dt>Due</dt><dd>' + fmt.date(p.due) + '</dd></div>' : '') +
      '<div><dt>Job ref.</dt><dd>' + esc(p.job) + '</dd></div>' +
      '</dl></div></header>';
  }
  function parties(p) {
    return '<section class="d-meta"><div><h2>Prepared for</h2><p><strong>' + esc(p.c.name) + '</strong>' +
      (p.c.email ? '<br>' + esc(p.c.email) : '') + (p.c.phone ? '<br>' + esc(p.c.phone) : '') + '</p></div>' +
      '<div><h2>Project</h2><p><strong>' + esc(p.s || 'Photography services') + '</strong>' +
      '<br>' + (p.dt ? fmt.date(p.dt, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' }) : 'Date to be confirmed') + (p.tm ? ' at ' + fmt.time(p.tm) : '') +
      (p.loc ? '<br>' + esc(p.loc) : '') + '</p></div></section>';
  }
  function itemsTable(p, T) {
    var rows = (p.items || []).map(function (i) {
      return '<tr><td>' + esc(i[0]) + '</td><td class="r">' + esc(i[1]) + '</td><td class="r">' + money(i[2]) + '</td><td class="r">' + money(i[1] * i[2]) + '</td></tr>';
    }).join('');
    return '<table class="d-items"><thead><tr><th>Description</th><th class="r">Qty</th><th class="r">Rate</th><th class="r">Amount</th></tr></thead><tbody>' + rows + '</tbody>' +
      '<tfoot><tr><td colspan="3" class="r">Subtotal</td><td class="r">' + money(T.sub) + '</td></tr>' +
      (T.tax ? '<tr><td colspan="3" class="r">Sales tax (' + esc(p.tax) + '%)</td><td class="r">' + money(T.tax) + '</td></tr>' : '') +
      '<tr class="tot"><td colspan="3" class="r">Total</td><td class="r">' + money(T.total) + '</td></tr></tfoot></table>';
  }
  function sigBlock(p, verb) {
    if (!p.signature) return '';
    return '<div class="d-signed"><span class="d-sig">' + esc(p.signature.name) + '</span>' +
      '<small>' + verb + ' electronically by ' + esc(p.signature.name) + ' on ' + esc(new Date(p.signature.at).toLocaleString('en-US', { dateStyle: 'long', timeStyle: 'short' })) +
      (p.signature.fp ? ' · Document fingerprint ' + esc(p.signature.fp) : '') + '</small></div>';
  }

  /* ---------- QUOTE ---------- */
  function quote(p) {
    var T = totals(p);
    return head(p, 'Quote') + parties(p) + itemsTable(p, T) +
      '<section class="d-sum"><div><h2>To reserve your date</h2><p>A signed Services Agreement and a non-refundable retainer of <strong>' + money(T.deposit) + '</strong> (' + esc(p.dep) + '% of the total). The balance of ' + money(T.balance) + ' is due on or before the day of the shoot unless your invoice states otherwise.</p></div>' +
      (p.notes ? '<div><h2>Notes</h2><p>' + esc(p.notes).replace(/\n/g, '<br>') + '</p></div>' : '') + '</section>' +
      '<section class="d-fine"><h2>Quote terms</h2><ol>' +
      '<li>This quote is an estimate based on the details provided and is valid until the date shown above. It is not a booking and does not hold your date.</li>' +
      '<li>Your date is reserved only when the Services Agreement is signed and the retainer is received. Until then the date remains open to other clients.</li>' +
      '<li>Changes to the date, hours, location or scope may change the price. Travel, permits, venue fees and licensed music are extra unless listed above.</li>' +
      '<li>All work is governed by the Green Mountain Production Services Agreement, which is sent for signature when you accept this quote. If this quote and the Agreement conflict, the Agreement controls.</li>' +
      '</ol></section>' + sigBlock(p, 'Accepted');
  }

  /* ---------- INVOICE ---------- */
  function invoice(p) {
    var T = totals(p);
    var label = { deposit: 'Retainer (' + p.dep + '% of total)', full: 'Payment in full', balance: 'Remaining balance' }[p.kind] || 'Amount due';
    return head(p, 'Invoice') + parties(p) + itemsTable(p, T) +
      '<section class="d-due"><div><span>' + esc(label) + '</span>' + (p.paidAmt ? '<small>Less payments received: ' + money(p.paidAmt) + '</small>' : '') + '</div><strong>' + money(p.amount) + '</strong></section>' +
      '<section class="d-sum"><div><h2>How to pay</h2><p>' + esc(p.pay || '').replace(/\n/g, '<br>') + '</p>' +
      (p.link ? '<p><a class="d-pay" href="' + esc(p.link) + '" target="_blank" rel="noopener">Pay ' + money(p.amount) + ' online</a></p>' : '') +
      '<p>Please include invoice number <strong>' + esc(p.n) + '</strong> with your payment.</p></div></section>' +
      '<section class="d-fine"><h2>Payment terms</h2><ol>' +
      (p.kind === 'deposit' ? '<li>The retainer is non-refundable. It reserves your date and compensates Green Mountain Production for turning away other work.</li><li>Your date is not held until this retainer is received and the Services Agreement is signed.</li>' : '') +
      '<li>Payment is due by the date shown above. Overdue balances accrue a late charge of 1% per month (12% per year) or the highest rate permitted by law, whichever is less.</li>' +
      '<li>Final images and films are released only after the account is paid in full. A $25 fee applies to returned payments.</li>' +
      '<li>This invoice is subject to the signed Green Mountain Production Services Agreement.</li>' +
      '</ol></section>';
  }

  /* ---------- CONTRACT ---------- */
  function clauses(p, T) {
    var co = 'Micah Bathrick, doing business as Green Mountain Production';
    return [
      ['Parties and agreement', '<p>This Services Agreement (the “Agreement”) is between ' + co + ' (“Company,” “we,” “us”), of ' + esc(B.city) + ', and <strong>' + esc(p.c.name) + '</strong> (“Client,” “you”). It takes effect on the date the Client signs it (the “Effective Date”). The accepted quote for Job ' + esc(p.job) + ' and the Project Summary above are part of this Agreement. If more than one person signs as Client, each is jointly and individually responsible for every Client obligation.</p>'],
      ['Services', '<p>Company will provide the photography and/or video services described in the Project Summary (the “Services”). Anything not listed there is outside the scope and may be quoted separately. Additional time on the day of the shoot is subject to Company’s availability and is billed at Company’s then-current hourly rate, in half-hour increments, whether or not it was requested in writing.</p>'],
      ['Retainer and reservation of date', '<p>A retainer of <strong>' + money(T.deposit) + '</strong> and a signed copy of this Agreement are both required to reserve the date. No date is held until both are received. The retainer is <strong>non-refundable and non-transferable</strong>. It is earned when paid, in exchange for Company reserving the date, declining other work, and beginning administrative and creative preparation. The parties agree the retainer is a reasonable estimate of Company’s loss if the Client cancels and is liquidated damages, not a penalty. The retainer is credited toward the total fee.</p>'],
      ['Fees and payment', '<p>The total fee is <strong>' + money(T.total) + '</strong>. The balance of ' + money(T.balance) + ' is due on or before the date of the shoot, or the due date on the invoice if earlier. Company is not required to begin or continue the Services while any amount is overdue, and a shoot that does not proceed because of non-payment is treated as a cancellation by the Client. Overdue amounts accrue a late charge of 1% per month (12% per year) or the highest rate permitted by law, whichever is less. A $25 fee applies to any returned or reversed payment. The Client is responsible for any sales or use tax that applies. The Client will pay Company’s reasonable costs of collecting overdue amounts, including reasonable attorney’s fees and court costs, to the extent permitted by law.</p><p>The Client agrees not to dispute or reverse a charge for Services that were performed or for amounts that are non-refundable under this Agreement, and to raise any billing concern with Company in writing first.</p>'],
      ['Rescheduling', '<p>The Client may request one change of date by written notice at least 30 days before the scheduled date. A new date depends on Company’s availability and must fall within 12 months of the original date. If Company is available, payments made are transferred to the new date and Company’s current pricing may apply. If Company is not available on the new date, or the request is made fewer than 30 days before the shoot, the request is treated as a cancellation by the Client.</p>'],
      ['Cancellation by the Client', '<p>Cancellation must be in writing (email is sufficient) and takes effect when Company receives it. If the Client cancels for any reason: (a) the retainer is kept by Company in every case; (b) if notice is received 30 days or fewer before the shoot date, the Client also owes 50% of the total fee; and (c) if notice is received 14 days or fewer before the shoot date, or the Client does not appear, the Client owes 100% of the total fee. These amounts reflect the difficulty of rebooking a reserved date on short notice and are liquidated damages, not a penalty. Amounts already paid are applied to what is owed.</p>'],
      ['Cancellation by the Company; substitute', '<p>If Company cannot perform because of illness, injury, emergency or another cause beyond its reasonable control, Company will make reasonable efforts to reschedule or to provide a qualified substitute acceptable to the Client. If neither is possible, Company will refund all amounts the Client has paid for Services not performed, including the retainer. <strong>That refund is the Client’s sole and exclusive remedy</strong> and Company has no further liability.</p>'],
      ['Weather and events beyond control', '<p>Neither party is liable for delay or failure to perform caused by events beyond reasonable control, including severe weather, natural disaster, fire, government order, public-health emergency, power or venue failure, road closure or accident. Outdoor shoots proceed in ordinary weather. If conditions make a shoot unsafe or would put equipment at risk, as determined by Company in its reasonable judgment, the parties will reschedule in good faith. Payments made are applied to the rescheduled date and are not refunded.</p>'],
      ['Client responsibilities', '<p>The Client will: (a) provide accurate dates, times, addresses and a schedule; (b) obtain and pay for every permission, permit, licence, location fee and insurance certificate required by any venue, landowner, track, team, league or authority; (c) name one point of contact for the day; (d) make sure the people to be photographed are present, ready and cooperative at the agreed times; and (e) for coverage longer than five consecutive hours, provide a meal and a reasonable break. Company is not responsible for images or footage missed because of lateness, schedule changes, lack of cooperation, restrictions set by a venue or officiant, or interference by guests or other photographers. Waiting time counts toward the booked hours.</p>'],
      ['Exclusivity', '<p>Company is the sole professional photographer and videographer for the session or event unless Company agrees otherwise in writing. Guests may take personal photographs provided they do not obstruct or interfere with Company’s work. Company is not responsible for shots compromised by other cameras, flashes or phones.</p>'],
      ['Safe working conditions and conduct', '<p>Company may stop work and leave, without refund and without liability, if Company or its crew is subjected to threats, harassment, abuse, unsafe conditions or unlawful activity, or if anyone attempts to direct Company to do something unsafe or unlawful. In that case the Services are treated as fully performed and all fees remain due.</p>'],
      ['Artistic style and discretion', '<p>The Client has reviewed Company’s portfolio and is engaging Company because of its style. Company has full creative discretion over posing, composition, lighting, locations, selection, editing, colour, retouching, music, pacing and the number of final images. Requested shots and shot lists are welcome and will be attempted in good faith, but <strong>no specific image, moment, person or number of images is guaranteed</strong>. Dissatisfaction with artistic or editorial choices is not grounds for a refund, a reshoot or a reduction in fees. Colours may appear differently on different screens and print media.</p>'],
      ['Editing, raw files and revisions', '<p>Company delivers finished, edited work only. Unedited, raw or outtake images and footage are not delivered, are not part of the Services, and remain Company’s property. Photographs receive Company’s standard colour and exposure edit; extensive retouching is billed separately. Video projects include one round of reasonable revisions requested in writing within 7 days of delivery of the first cut, limited to correcting errors and trimming content. Re-edits, new music, restructuring and further rounds are billed at Company’s then-current hourly rate.</p>'],
      ['Delivery', '<p>Delivery times given by Company are good-faith estimates, not deadlines, and run from the later of the shoot date and receipt of full payment. Work is delivered by online gallery or download link, which remains available for at least 30 days. The Client is responsible for downloading and backing up the files within that time. Company may charge a fee to restore files after the link expires and does not promise to keep any files after delivery. <strong>No deliverables are released until all amounts owed are paid in full.</strong></p>'],
      ['Acceptance', '<p>The Client must notify Company in writing of any problem with the deliverables within 14 days of delivery. After 14 days the deliverables are deemed accepted and the Services complete.</p>'],
      ['Copyright and ownership', '<p>Company is the author and sole owner of all photographs, footage, edits, project files and other work created under this Agreement (the “Work”), including all copyright, from the moment of creation. Nothing in this Agreement transfers ownership of the Work or any copyright to the Client. This is not a work made for hire.</p>'],
      ['Licence to the Client', '<p>Once all fees are paid in full, Company grants the Client a non-exclusive, non-transferable licence to use the delivered Work for <strong>personal, non-commercial purposes</strong>: sharing with family and friends, posting to personal social media, and making prints for personal display. Where the quote states that the Work is for a business, team or brand, the licence instead covers that organisation’s own marketing and social media. Any other use, including resale, licensing to third parties, advertising for another party, publication, broadcast, contest entry or merchandise, requires Company’s written permission and may require an additional fee.</p><p>The Client will not alter the Work, including by applying filters, re-editing, cropping out a watermark or using it to train or prompt any artificial-intelligence system, and will credit “Green Mountain Production” or tag @' + esc(B.instagram) + ' when posting publicly where reasonably possible. The licence ends automatically if the Client breaches this Agreement or any payment is reversed.</p>'],
      ['Portfolio and promotional use; release', '<p>The Client grants Company the perpetual, royalty-free right to use the Work, including the Client’s name and likeness as it appears in the Work, to display and promote Company’s services in any media, including its website, social media, advertising, print, competitions and publications. The Client confirms that it has authority to grant this release for itself and for any minor children in its care who are photographed, and will let other participants and guests know that photography and filming will take place. The Client waives any right to inspect or approve the finished Work or its use and any claim for payment arising from that use. A Client who needs privacy restrictions must request them in writing <em>before</em> signing; restrictions apply only if Company agrees to them in writing.</p>'],
      ['Music and third-party material', '<p>Video is delivered with music licensed by Company for the intended use. If the Client supplies or requests specific music, logos, footage or other material, the Client confirms it has the right to use it and is responsible for any claim, takedown, muting or fee that results. Company is not responsible for the actions of social-media platforms, including removal, muting or reduced reach of any content.</p>'],
      ['Drone and aerial work', '<p>Any aerial work is at Company’s sole discretion and depends on weather, airspace rules, safety and the permission of the property owner. If aerial work cannot be flown safely and lawfully, no refund or reduction is due.</p>'],
      ['Travel and expenses', '<p>Unless the quote says otherwise, the Client will reimburse reasonable out-of-pocket costs incurred for the Client’s project, such as mileage beyond 30 miles from Springfield, Vermont, tolls, parking, lodging, admission and permit fees. Expenses are invoiced at cost.</p>'],
      ['Sports, automotive and action shoots; assumption of risk', '<p>The Client acknowledges that sports, motorsport, automotive, outdoor and similar shoots involve inherent risks, including risk of injury and of damage to vehicles and property. The Client takes part voluntarily and <strong>assumes all such risks</strong> for itself and for the people, vehicles and property it brings. The Client is solely responsible for the lawful and safe operation of any vehicle, for holding valid licences, registration and insurance, and for obtaining permission to use any road, track or property. Company will not ask for, and is not responsible for, any unlawful or unsafe driving or conduct. To the fullest extent permitted by law, the Client releases Company from claims for injury, loss or damage arising from these activities, except to the extent caused by Company’s gross negligence or wilful misconduct.</p>'],
      ['Minors', '<p>If any person to be photographed is under 18, a parent or legal guardian must sign this Agreement, must be present or designate a responsible adult for the session, and agrees to all terms, including the release above, on the minor’s behalf.</p>'],
      ['Equipment failure and loss of images', '<p>Company uses professional equipment and takes reasonable care to back up its work. If images or footage are nevertheless lost, damaged or unusable because of equipment or media failure, theft, corruption or any other cause, Company’s entire liability is limited to a refund of the fees paid for the affected portion of the Services, in proportion to the coverage lost.</p>'],
      ['Limitation of liability', '<p>To the fullest extent permitted by law: (a) Company’s total liability for any and all claims arising from or relating to this Agreement or the Services, whatever the legal theory, <strong>will not exceed the total amount the Client has actually paid to Company under this Agreement</strong>; and (b) Company is not liable for any indirect, incidental, special, consequential, punitive or emotional-distress damages, or for the cost of re-staging any event, travel, attire, venue or substitute services. The Client agrees these limits are a fair allocation of risk and are reflected in the price. Nothing in this Agreement limits liability that cannot lawfully be limited.</p>'],
      ['No warranties', '<p>Except as expressly stated in this Agreement, the Services and deliverables are provided “as is” and Company disclaims all other warranties, express or implied, including any implied warranties of merchantability and fitness for a particular purpose, to the extent the law allows.</p>'],
      ['Indemnification', '<p>The Client will defend, indemnify and hold harmless Company and its crew from any claim, loss, liability, damage and expense (including reasonable attorney’s fees) arising from: (a) the Client’s breach of this Agreement; (b) the conduct of the Client, its guests, participants, vendors or venue; (c) material supplied by the Client; (d) the Client’s use of the Work outside the licence granted; or (e) injury or property damage at the shoot not caused by Company’s gross negligence or wilful misconduct.</p>'],
      ['Concerns and reviews', '<p>If the Client is unhappy with any part of the Services, the Client agrees to tell Company in writing and allow 14 days for Company to respond and attempt to resolve the concern. Nothing in this Agreement restricts the Client’s right to post an honest review.</p>'],
      ['Governing law and disputes', '<p>This Agreement is governed by the laws of the State of ' + esc(B.state) + ', without regard to conflict-of-law rules. Before filing any claim, the parties will try in good faith to resolve the dispute by direct discussion for at least 30 days after written notice. Any lawsuit must be brought exclusively in the state courts located in ' + esc(B.county) + ', ' + esc(B.state) + ', including its small-claims court, and each party consents to that jurisdiction and venue. Claims may be brought only in an individual capacity and not as part of any class or representative action. In any action to enforce this Agreement, the prevailing party is entitled to recover its reasonable attorney’s fees and costs to the extent permitted by law.</p>'],
      ['Independent contractor; crew', '<p>Company is an independent contractor and not the Client’s employee, partner or agent. Company may use assistants, second shooters and subcontractors of its choosing and remains responsible for their work under this Agreement. The Client may not assign this Agreement without Company’s written consent.</p>'],
      ['Notices and electronic signatures', '<p>Notices under this Agreement may be given by email to the addresses shown in this document and are effective when sent, unless the sender receives a delivery-failure message. The parties agree to do business electronically. An electronic signature, typed name or click-to-sign acceptance has the same legal effect as a handwritten signature under the federal E-SIGN Act and the Vermont Uniform Electronic Transactions Act, and an electronic copy of this Agreement is an original. The Client may request a paper copy at any time.</p>'],
      ['General terms', '<p>This Agreement, with the accepted quote, is the entire agreement between the parties and replaces all earlier discussions, messages, proposals and representations. It may be changed only in a writing (email included) expressly agreed to by both parties. If any provision is found unenforceable, it will be enforced to the greatest extent permitted and the rest of the Agreement stays in effect. A failure to enforce any right is not a waiver of it. Sections that by their nature should continue after the Services end, including those on payment, copyright, releases, limitation of liability, indemnification and disputes, survive completion or termination. Headings are for convenience only. The Client confirms that it has read and understood this Agreement, had the opportunity to ask questions and to seek independent legal advice, and signs voluntarily.</p>']
    ];
  }
  function contract(p) {
    var T = totals(p);
    var cl = clauses(p, T).map(function (c, i) { return '<section class="d-clause"><h3><span>' + (i + 1) + '.</span> ' + c[0] + '</h3>' + c[1] + '</section>'; }).join('');
    return head(p, 'Services Agreement') + parties(p) +
      '<section class="d-sum d-ps"><div><h2>Project summary</h2><table class="d-kv">' +
      '<tr><th>Services</th><td>' + (p.items || []).map(function (i) { return esc(i[0]) + (i[1] > 1 ? ' × ' + esc(i[1]) : ''); }).join('; ') + '</td></tr>' +
      '<tr><th>Total fee</th><td>' + money(T.total) + (T.tax ? ' (includes ' + money(T.tax) + ' sales tax)' : '') + '</td></tr>' +
      '<tr><th>Retainer</th><td>' + money(T.deposit) + ' — non-refundable, due at signing</td></tr>' +
      '<tr><th>Balance</th><td>' + money(T.balance) + ' — due on or before the shoot date</td></tr>' +
      (p.deliver ? '<tr><th>Estimated delivery</th><td>' + esc(p.deliver) + '</td></tr>' : '') +
      (p.notes ? '<tr><th>Notes</th><td>' + esc(p.notes).replace(/\n/g, '<br>') + '</td></tr>' : '') +
      '</table></div></section>' +
      '<div class="d-clauses">' + cl + '</div>' +
      '<section class="d-sigs"><div><h2>For the Company</h2><span class="d-sig">' + esc(B.owner) + '</span><small>Signed electronically by ' + esc(B.owner) + ', ' + esc(B.name) + ', on ' + fmt.date(p.d) + '</small></div>' +
      '<div><h2>Client</h2>' + (p.signature ? sigBlock(p, 'Signed') : '<span class="d-sig d-sig-empty">&nbsp;</span><small>Awaiting signature — ' + esc(p.c.name) + '</small>') + '</div></section>';
  }

  function render(p) { return p.t === 'quote' ? quote(p) : p.t === 'invoice' ? invoice(p) : contract(p); }
  var TITLES = { quote: 'Quote', invoice: 'Invoice', contract: 'Services Agreement' };

  window.GMP.docs = { totals: totals, render: render, TITLES: TITLES };
})();
