/* ═══════════════════════════════════════════════════════════════════════════
   PTO AND COVERAGE
   ═══════════════════════════════════════════════════════════════════════════
   Courtney, 29 October: "show who is out, who is covering, and whether
   coverage is ready, without me rebuilding it from email threads."

   SOURCE IS THE TRIBUTE PUBLIC CALENDAR, read SERVER-SIDE through the API
   (endpoint csm_pto). Not the request emails: their dates change, say "TBD"
   and "tentative", and an unconfirmed date shown as fact is worse than no
   date.

   It used to be read here in the browser with the signed-in person's own
   Microsoft token. That needs each CSM to hold Reviewer on the tributepublic
   mailbox or to have added the shared calendar by hand, and nobody did, so
   the panel showed a gap for everyone. The server reads it with the app
   credential instead, which works for every CSM on day one including new
   joiners. The trade is that anyone who can open this page can see who is
   off, rather than only those granted the calendar.

   TWO RULES THAT OVERRIDE CONVENIENCE:

   1. DATES ONLY. Reasons appear in subjects ("Jury Duty") and are never
      rendered. The calendar is company-wide, so this page reads things it has
      no business repeating. It shows who, when, and who is covering.

   2. NEVER GUESS WHO AN ENTRY BELONGS TO. Names on that calendar are full
      names, first names, nicknames and initials. A wrong match puts the wrong
      person's clients under the wrong cover, which is worse than an entry
      nobody matched. Unmatched entries are listed for a human, and a match
      that came from initials rather than a name says so.
   =========================================================================== */
(function () {
  'use strict';

  var PUBLIC_UPN = 'tributepublic@tributehomecare.com';
  // The spec's own list. "Several words mean out."
  var OUT_RE = /\b(pto|ooo|offline)\b/i;
  // Only applied to the signed-in person's own calendar. See ownAway.
  var OWN_OUT_RE = /\b(vacation|annual leave|on leave|leave day|day off|out of (the )?office)\b/i;
  // "offline until 1p" is half a day. So is an explicit AM or PM.
  var PARTIAL_RE = /\b(until|til|till|am|pm|half[\s-]?day)\b/i;

  function A() { return window.TributeApp || {}; }
  function esc(s) { return String(s == null ? '' : s)
    .replace(/[&<>"]/g, function (m) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[m]; }); }
  function iso(d) { return new Date(d).toISOString().slice(0, 10); }
  function addDays(s, n) { var d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return iso(d); }

  /* ── reading the calendar ────────────────────────────────────────────────
     One call to the API, which holds the credential that can actually read
     Tribute Public. Nothing here falls back to an empty list: an unreadable
     calendar and a calendar with nobody off look identical on screen, and the
     second one quietly tells a CSM that everybody is in. A failure throws and
     the panel says gap. */
  function api() { var a = A(); return (typeof a.vivProxy === 'string' && a.vivProxy) || ''; }

  async function read(fromISO, toISO) {
    var tried = [];
    var h = {};
    try { h = (typeof window.dataHeaders === 'function') ? await window.dataHeaders() : {}; } catch (e) {}
    var url = api() + '?endpoint=csm_pto&from=' + encodeURIComponent(fromISO) + '&to=' + encodeURIComponent(toISO);
    var r, j;
    try {
      r = await fetch(url, { headers: h });
    } catch (e) {
      tried.push('csm_pto: ' + (e.message || 'the request failed'));
      var ne = new Error('Tribute Public could not be read'); ne.tried = tried; throw ne;
    }
    j = await r.json().catch(function () { return {}; });
    if (!r.ok) {
      // The endpoint says WHY, including which Graph permission is missing.
      // Carried through so the panel shows the fix, not just the symptom.
      tried.push('csm_pto: HTTP ' + r.status + (j.error ? ' — ' + j.error : ''));
      if (j.graphStatus) tried.push('Graph replied ' + j.graphStatus);
      if (j.hint) tried.push(j.hint);
      var e2 = new Error('Tribute Public could not be read'); e2.tried = tried; throw e2;
    }
    var events = (j && j.events) || [];
    tried.push('csm_pto: ' + events.length + ' events');
    return { events: events, via: j.via || 'csm_pto', tried: tried };
  }

  /* ── reading a subject ───────────────────────────────────────────────────
     Returns the NAME PART only. Everything else in the subject, including any
     reason, is discarded here rather than carried along and filtered later:
     data you never hold cannot leak into a render. */
  function nameOf(subject) {
    var s = String(subject || '');
    if (!OUT_RE.test(s)) return null;
    // Drop the keyword and anything after a separator that usually introduces
    // a reason ("Julia Hanna PTO - Jury Duty").
    var name = s.replace(OUT_RE, ' ')
      .split(/[-–—:(\/]/)[0]
      .replace(PARTIAL_RE, ' ')
      .replace(/\b(\d{1,2}(:\d{2})?)\b/g, ' ')
      .replace(/[^A-Za-z.’' ]+/g, ' ')
      .replace(/\s+/g, ' ').trim();
    /* A time leaves a stray letter behind: "Rach offline until 1p" cleans
       down to "Rach p", because the 1 and the p are one token and only the
       digit is stripped. Single-letter tokens are dropped, which costs
       nothing real — the shortest genuine entry is initials, and those are
       two characters in one token. */
    name = name.split(' ').filter(function (w) { return w.replace(/[.\u2019']/g, '').length > 1; }).join(' ');
    return (name && name.length >= 2) ? name : null;
  }

  function isPartial(ev) {
    if (ev.isAllDay) return false;
    return true;   // a timed entry is part of a day by definition
  }

  /* ── matching a name to a profile ────────────────────────────────────────
     Conservative on purpose, in this order: an explicit alias, then an exact
     full name, then a first name or initials ONLY where they are unique
     across the roster. Anything else is unmatched and says so. A derived
     match is marked, the same way a derived family relationship is on the
     weekly email, because "probably Jen" is not the same as "Jen". */
  function roster() {
    var a = A(), profiles = (a.profiles || []).filter(function (p) { return !!p.name; });
    var alias = {};
    try {
      var cfg = ((a.data || {}).shared || {}).settings || {};
      Object.keys(cfg.ptoAliases || {}).forEach(function (k) {
        alias[k.toLowerCase().trim()] = cfg.ptoAliases[k];
      });
    } catch (e) {}
    return { profiles: profiles, alias: alias };
  }

  function matchName(raw, R) {
    var n = String(raw || '').toLowerCase().replace(/[.’']/g, '').replace(/\s+/g, ' ').trim();
    if (!n) return null;
    if (R.alias[n]) {
      var byId = R.profiles.filter(function (p) { return p.id === R.alias[n]; })[0];
      if (byId) return { profile: byId, how: 'alias' };
    }
    var full = R.profiles.filter(function (p) { return p.name.toLowerCase() === n; });
    if (full.length === 1) return { profile: full[0], how: 'name' };
    var first = R.profiles.filter(function (p) { return p.name.toLowerCase().split(' ')[0] === n; });
    if (first.length === 1) return { profile: first[0], how: 'first name' };
    var init = R.profiles.filter(function (p) {
      return p.name.split(/\s+/).map(function (w) { return w[0]; }).join('').toLowerCase() === n;
    });
    if (init.length === 1) return { profile: init[0], how: 'initials' };
    return null;
  }

  /* ── the model ─────────────────────────────────────────────────────────── */
  /* ── AND YOUR OWN CALENDAR ────────────────────────────────────────────
     Courtney, 3 Dec: "it should also go on their calendars too. So you could
     pull it per CSM, not just Tribute Public." Andrew confirmed the access
     is there.

     Done with the SIGNED-IN PERSON'S OWN delegated token, against /me, not
     with the app credential against everybody. Three reasons, and the first
     is the one that decided it:

       1. A personal Outlook calendar holds medical appointments, interviews
          and private matters. Reading everyone's server-side would pull all
          of that through the API and into a cache to find the handful of
          days somebody is off. Reading /me means each CSM's own calendar is
          read by them, for a warning shown to them, and never travels.
       2. It needs no new permission. The Hub already mints
          Calendars.ReadWrite for logging a visit to Outlook, so reading is
          already consented.
       3. No server change, so this does not wait on a deploy.

     The trade is that it only fills in the signed-in person's own absence.
     The team view keeps coming from Tribute Public, which is the right
     source for "who else is out" and is already company-visible.

     SILENT TOKEN ONLY. Home renders this in the background; throwing a
     Microsoft popup at somebody who was reading their caseload would be
     indefensible. No consent, no rows, exactly as before.

     SUBJECTS ARE READ AND NEVER RENDERED. The subject is how "PTO" is told
     from a dentist appointment, and it is the reader's own calendar, so
     reading it discloses nothing to anybody. Out-of-office status counts on
     its own, because plenty of people book leave without writing PTO in the
     title. */
  async function ownAway(fromISO, toISO) {
    var out = [];
    try {
      var gate = window.tributeKsfGate;
      if (!gate || !gate.getGraphToken) return out;
      /* WHOSE calendar this is: the account signed in, not the profile
         currently open. A manager viewing as somebody else must not have
         their own holiday shown as that person's. */
      var me = null;
      try { var a = A(); me = a.profileForAccount ? a.profileForAccount(a.account) : null; } catch (e) {}
      if (!me || !me.id) return out;
      /* Calendars.Read is the honest ask for a read. It is not necessarily
         what has been consented: the Hub asks for Calendars.ReadWrite to put
         a logged visit on the calendar, and that is the grant most people
         already carry. So try the narrow scope first and fall back to the
         one already in hand, both SILENT. Neither can raise a popup, so the
         worst case is no rows. */
      var tok = await gate.getGraphToken(['Calendars.Read'], true);
      if (!tok) tok = await gate.getGraphToken(['Calendars.ReadWrite'], true);
      if (!tok) return out;
      var url = 'https://graph.microsoft.com/v1.0/me/calendarView' +
        '?startDateTime=' + fromISO + 'T00:00:00&endDateTime=' + toISO + 'T23:59:59' +
        '&$select=subject,start,end,isAllDay,showAs&$top=250';
      var r = await fetch(url, { headers: { Authorization: 'Bearer ' + tok,
        // Eastern wall-clock, so an all-day entry does not slide a day.
        Prefer: 'outlook.timezone="Eastern Standard Time"' } });
      if (!r.ok) return out;
      var j = await r.json().catch(function () { return {}; });
      (j.value || []).forEach(function (ev) {
        /* A WIDER NET THAN THE SHARED CALENDAR, deliberately. OUT_RE is the
           agreed convention on Tribute Public ("several words mean out"),
           and on a company-wide calendar a false positive is visible to
           everyone, so it stays narrow there. Here the only reader is the
           person whose calendar it is, so the cost of catching one extra
           day is that they see their own reminder a week early.

           The cost of MISSING one is the whole feature. Measured against a
           real mailbox on 3 Dec: Outlook defaults an all-day event to
           showAs 'free', not 'oof', so an all-day entry titled "Vacation"
           is caught by neither the status test nor OUT_RE. "Holiday" is
           left out on purpose: it collides with Tribute's own holiday
           coverage work, which is meetings about other people's leave. */
        var oof = String(ev.showAs || '').toLowerCase() === 'oof';
        var subj = String(ev.subject || '');
        if (!oof && !OUT_RE.test(subj) && !OWN_OUT_RE.test(subj)) return;
        var startD = iso((ev.start && ev.start.dateTime) || (ev.start && ev.start.date) || new Date());
        var endRaw = (ev.end && ev.end.dateTime) || (ev.end && ev.end.date) || null;
        // Graph's all-day end is EXCLUSIVE, the same trap the shared
        // calendar has: without this a Friday off reads as covering the
        // weekend.
        var endD = endRaw ? (ev.isAllDay ? addDays(iso(endRaw), -1) : iso(endRaw)) : startD;
        if (endD < startD) endD = startD;
        out.push({ start: startD, end: endD, partial: !oof && isPartial(ev),
                   profileId: me.id, who: me.name, market: me.market || '',
                   derived: false, how: 'own calendar', own: true });
      });
    } catch (e) { /* a calendar that cannot be read is not an absence of leave */ }
    return out;
  }

  async function build(weeksAhead) {
    var R = roster();
    var from = iso(new Date());
    var to = addDays(from, 7 * (weeksAhead || 8));
    var got = await read(from, to);
    var out = [], unmatched = [], skipped = 0;

    got.events.forEach(function (ev) {
      var raw = nameOf(ev.subject);
      // Not a time-off entry at all: an on-call shift, a client meeting.
      // Skipped silently, because the calendar is company-wide and most of it
      // is none of this page's business.
      if (!raw) { skipped++; return; }
      var m = matchName(raw, R);
      var startD = iso((ev.start && ev.start.dateTime) || (ev.start && ev.start.date) || new Date());
      var endRaw = (ev.end && ev.end.dateTime) || (ev.end && ev.end.date) || null;
      // Graph's all-day end is EXCLUSIVE. Without this every full day runs one
      // day long and a Friday off reads as covering the weekend.
      var endD = endRaw ? (ev.isAllDay ? addDays(iso(endRaw), -1) : iso(endRaw)) : startD;
      if (endD < startD) endD = startD;
      var row = { start: startD, end: endD, partial: isPartial(ev) };
      if (!m) { unmatched.push({ name: raw, start: startD, end: endD }); return; }
      row.profileId = m.profile.id;
      row.who = m.profile.name;
      row.market = m.profile.market || '';
      row.derived = (m.how === 'initials' || m.how === 'first name');
      row.how = m.how;
      out.push(row);
    });

    /* The same leave is often on both calendars. Keep the shared-calendar
       copy, because that is the one the rest of the team can see, and add
       only what Tribute Public does not already have for this person. */
    var mine = await ownAway(from, to);
    var seen = {};
    out.forEach(function (r) { seen[r.profileId + '|' + r.start + '|' + r.end] = 1; });
    mine.forEach(function (r) {
      var k = r.profileId + '|' + r.start + '|' + r.end;
      if (seen[k]) return;
      seen[k] = 1; out.push(r);
    });
    if (mine.length) got.tried.push('own calendar: ' + mine.length + ' entries');

    out.sort(function (a, b) { return a.start < b.start ? -1 : a.start > b.start ? 1 : 0; });
    return { from: from, to: to, via: got.via, tried: got.tried,
             away: out, unmatched: unmatched, skipped: skipped,
             overlaps: overlaps(out), generatedAt: new Date().toISOString() };
  }

  /* Two or more CSMs in the same market out for overlapping FULL weeks. The
     spec is specific about full weeks: two people taking a Friday off in the
     same market is normal and flagging it would train everyone to ignore the
     flag. */
  function overlaps(rows) {
    var full = rows.filter(function (r) { return !r.partial && days(r) >= 5; });
    var hits = [];
    for (var i = 0; i < full.length; i++) {
      for (var j = i + 1; j < full.length; j++) {
        var a = full[i], b = full[j];
        if (a.market !== b.market || !a.market) continue;
        if (a.profileId === b.profileId) continue;
        if (a.start > b.end || b.start > a.end) continue;
        hits.push({ market: a.market, who: [a.who, b.who],
          from: a.start > b.start ? a.start : b.start,
          to: a.end < b.end ? a.end : b.end });
      }
    }
    return hits;
  }
  function days(r) { return Math.round((new Date(r.end) - new Date(r.start)) / 864e5) + 1; }

  /* ── coverage readiness ──────────────────────────────────────────────────
     "Covering CSM named on each client, and coverage notes done. Flag 5
      business days before PTO starts if either is missing."
     The vacation field on a client is the Hub's own "Covering for Vacation",
     so this reads what CSMs already fill in rather than asking for it twice. */
  function readiness(away) {
    var a = A(), DATA = a.data;
    if (!DATA || !DATA.profiles) return [];
    var cov = ((DATA.shared || {}).coverage) || [];
    var today = iso(new Date());
    var horizon = addDays(today, 7);   // ~5 business days
    return away.filter(function (r) { return r.start > today && r.start <= horizon; })
      .map(function (r) {
        var clients = ((DATA.profiles[r.profileId] || {}).clients || [])
          .filter(function (c) { return !c.isOffice; });
        var noCover = clients.filter(function (c) { return !String(c.vacation || '').trim(); });
        var hasNotes = cov.some(function (n) {
          return String(n.profileId || n.csm || '') === r.profileId ||
                 String(n.csm || '') === r.who;
        });
        return { who: r.who, market: r.market, start: r.start, end: r.end,
                 clients: clients.length, missingCover: noCover.length,
                 coverageNotes: hasNotes,
                 ready: noCover.length === 0 && hasNotes };
      }).filter(function (x) { return !x.ready; });
  }

  window.TributePTO = { build: build, readiness: readiness, ownAway: ownAway,
    // exported for tests
    _nameOf: nameOf, _matchName: matchName, _overlaps: overlaps, _days: days };
}());
