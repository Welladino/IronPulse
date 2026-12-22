/**
 * IronPulse bridge — runs inside your own Google Sheet.
 *
 * It is the only thing that can read your IronPulse sheet or use your AI key (Gemini or OpenRouter):
 *  - Sign-in: only the sheet's owner gets a session (12 hours), checked by Google itself.
 *  - Every other request must carry that session.
 *  - Your AI key stays in Script Properties and is never sent to the browser.
 *
 * Deploy: Deploy → New deployment → Web app → Execute as: Me, Who has access: Anyone.
 * Script Properties (Project Settings → Script properties):
 *  GEMINI_API_KEY   your key from Google AI Studio (for AI features)
 *  GEMINI_MODEL     optional, overrides DEFAULT_MODEL below
 *  OPENROUTER_API_KEY  optional, your key from openrouter.ai. When set, AI goes through OpenRouter instead of
 *                      Google, and GEMINI_API_KEY isn't needed. Delete it to go back to Gemini.
 *  OPENROUTER_MODEL    optional, an OpenRouter model id (e.g. google/gemini-3.8-flash), overrides DEFAULT_OPENROUTER_MODEL
 *  AI_PER_HOUR      optional, AI calls allowed per hour (default 60)
 *  ALLOWED_ORIGIN   optional, extra app addresses allowed to sign in, comma-separated (e.g. http://localhost:3000)
 *  SESSION_SECRET   created automatically; never share it. Delete it to sign out everywhere.
 *  OWNER_EMAIL      saved on the owner's first sign-in; only this account can sign in. Delete it after changing owner.
 *  SHORTCUT_KEY     made when you turn on the Watch shortcut in IronPulse Settings. It only lets the Watch shortcut run a
 *                   session (the "watch" steps below); it can't read or change anything else. Delete it to stop the shortcut.
 *
 * Tabs it keeps:
 *  Profiles, Workouts, Chat   your data. The app reads only the hidden columns on the right (ids and json);
 *                             the columns you see are a readable copy, rewritten on every save.
 *  Sets, Routine, Injuries    readable copies, rebuilt from your data on every save.
 *  Access                     sign-ins and refused requests, newest first (the last 500).
 *  Watch                      sets saved from the Watch shortcut, newest first. WatchState (hidden) keeps the session going.
 * Edit your data in the app: edits in the sheet are replaced on the next save.
 */

var BRIDGE_VERSION = 5;
/** The IronPulse website. Sign-in only ever sends a session back to this address (plus ALLOWED_ORIGIN). */
var APP_ORIGIN = 'https://ironpulse.ironpulse-b51.workers.dev';
var SESSION_HOURS = 12;
var DEFAULT_MODEL = 'gemini-4-hydrogen';
var DEFAULT_OPENROUTER_MODEL = 'google/gemini-3.8-flash';
var AI_PER_HOUR_DEFAULT = 60;
var SYNC_PER_HOUR = 600;
/** Watch shortcut steps per hour: a few per set, so plenty for a long session. */
var WATCH_PER_HOUR = 400;
/** Answer and thinking together, for Gemini and OpenRouter alike. */
var MAX_OUTPUT_TOKENS = 100000;
var MAX_REQUEST_CHARS = 400000;
/** Google Sheets cells hold 50,000 characters; long JSON is split across cells below that. */
var CELL_CHARS = 45000;

var TAB_PROFILES = 'Profiles';
var TAB_WORKOUTS = 'Workouts';
var TAB_CHAT = 'Chat';
var TAB_SETS = 'Sets';
var TAB_ROUTINE = 'Routine';
var TAB_INJURIES = 'Injuries';
var TAB_ACCESS = 'Access';
var MAX_ACCESS_ROWS = 500;
var TAB_WATCH = 'Watch';
var TAB_WATCH_STATE = 'WatchState';
var MAX_WATCH_ROWS = 1000;

/**
 * Columns of each tab: [header, kind]. Kinds: t = plain text, n = number, b = true/false, d = date and time.
 * The app finds columns by header name, so older sheets are converted on the next save.
 */
var COLS = {
  Profiles: [['Name', 't'], ['Age', 'n'], ['Level', 't'], ['Unit', 't'], ['Goals', 't'], ['Equipment', 't'], ['Injuries', 't'],
    ['Plan', 't'], ['Week', 'n'], ['Start date', 't'], ['Workouts', 'n'], ['Updated', 'd'], ['Deleted', 'b'],
    ['profileId', 't'], ['parts', 'n'], ['json', 't']],
  Workouts: [['Date', 'd'], ['Profile', 't'], ['Day', 't'], ['Week', 'n'], ['Minutes', 'n'], ['Volume', 'n'], ['Unit', 't'],
    ['Exercises', 'n'], ['Sets done', 'n'], ['Joints', 't'], ['Deleted', 'b'], ['Updated', 'd'],
    ['workoutId', 't'], ['profileId', 't'], ['json', 't']],
  Chat: [['At', 'd'], ['Profile', 't'], ['Role', 't'], ['Text', 't'], ['Deleted', 'b'], ['messageId', 't'], ['profileId', 't'], ['timestamp', 't']],
  Sets: [['Date', 'd'], ['Profile', 't'], ['Workout', 't'], ['Week', 'n'], ['#', 'n'], ['Exercise', 't'], ['Block', 't'], ['Set', 'n'],
    ['Weight', 'n'], ['Unit', 't'], ['Reps', 'n'], ['Seconds', 'n'], ['RPE', 'n'], ['Done', 'b'], ['workoutId', 't']],
  Routine: [['Profile', 't'], ['Phase', 't'], ['Weeks', 't'], ['Day', 't'], ['Weekday', 't'], ['#', 'n'], ['Section', 't'], ['Exercise', 't'],
    ['Block', 't'], ['Sets', 'n'], ['Reps', 't'], ['Rest (s)', 'n'], ['Track', 't'], ['Notes', 't']],
  Injuries: [['Profile', 't'], ['Area', 't'], ['Severity', 't'], ['Active', 'b'], ['Notes', 't'], ['Details', 't']],
  Access: [['At', 'd'], ['Event', 't'], ['Details', 't']],
};
/** Where the columns the app reads begin; they're hidden. */
var RECORD_FROM = { Profiles: 'profileId', Workouts: 'workoutId', Chat: 'messageId' };
var NOTE_DATA = 'Saved by IronPulse. The app reads the hidden columns on the right (ids and json). The rest is a readable copy, rewritten on every save. Make changes in the app.';
var NOTE_COPY = 'Built by IronPulse from your data on every save. Edits here are replaced.';
var NOTE_ACCESS = 'Sign-ins and refused requests, newest first. The last ' + MAX_ACCESS_ROWS + ' are kept.';
var WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

/* ======================= Entry points ======================= */

function doGet(e) {
  var params = (e && e.parameter) || {};
  if (params.mode === 'signin') return signInPage_(params);
  return json_(ping_());
}

function doPost(e) {
  var body;
  try {
    body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
  } catch (err) {
    return json_({ ok: false, error: 'bad-request' });
  }
  if (!body || typeof body !== 'object') return json_({ ok: false, error: 'bad-request' });
  if (body.action === 'ping') return json_(ping_());
  // The Watch shortcut can't sign in, so it carries the shortcut key instead. The key allows only these steps.
  if (body.action === 'watch') {
    try {
      return json_(watch_(body));
    } catch (err) {
      return json_(watchSay_('Something went wrong', String(err && err.message || err).slice(0, 120)));
    }
  }

  var session = checkSession_(body.session);
  if (!session) {
    var action = /^[a-z]{1,20}$/.test(String(body.action)) ? body.action : 'other';
    logAccess_('Request refused', sessionProblem_(body.session) + ' · ' + action);
    return json_({ ok: false, error: 'not-signed-in' });
  }

  try {
    switch (body.action) {
      case 'whoami':
        return json_({ ok: true, version: BRIDGE_VERSION, expiresAt: new Date(session.exp).toISOString(), sheet: sheetInfo_() });
      case 'pull':
        if (!allow_('sync', SYNC_PER_HOUR)) return json_({ ok: false, error: 'rate-limited' });
        return json_(pull_());
      case 'push':
        if (!allow_('sync', SYNC_PER_HOUR)) return json_({ ok: false, error: 'rate-limited' });
        return json_(push_(body));
      case 'watchkey':
        return json_(watchKey_(body.reset === true));
      case 'ai':
        var limit = Number(props_().getProperty('AI_PER_HOUR')) || AI_PER_HOUR_DEFAULT;
        if (!allow_('ai', limit)) return json_({ ok: false, error: 'rate-limited', message: 'AI limit reached (' + limit + ' an hour). Try again later.' });
        return json_(ai_(body.request));
      default:
        return json_({ ok: false, error: 'unknown-action' });
    }
  } catch (err) {
    return json_({ ok: false, error: 'script-error', message: String(err && err.message || err).slice(0, 200) });
  }
}

/** Run once from the editor (select setup → Run) to create the tabs and grant permissions. Safe to run again. */
function setup() {
  secret_();
  try { pinOwner_(String(Session.getEffectiveUser().getEmail() || '').toLowerCase()); } catch (err) {}
  accessTab_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try { save_(load_(), true); } finally { lock.releaseLock(); }
}

/* ======================= Helpers ======================= */

function props_() {
  return PropertiesService.getScriptProperties();
}

function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function ping_() {
  var p = aiProvider_();
  var all = aiProviders_();
  return {
    ok: true, app: 'ironpulse', version: BRIDGE_VERSION, hasKey: !!p.key, ai: p.name, model: p.model,
    providers: {
      gemini: { hasKey: !!all.gemini.key, model: all.gemini.model },
      openrouter: { hasKey: !!all.openrouter.key, model: all.openrouter.model },
    },
  };
}

function sheetInfo_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss ? { id: ss.getId(), name: ss.getName() } : null;
}

function esc_(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
  });
}

/* ======================= Sessions ======================= */

function secret_() {
  var p = props_();
  var s = p.getProperty('SESSION_SECRET');
  if (!s) {
    s = Utilities.getUuid() + Utilities.getUuid();
    p.setProperty('SESSION_SECRET', s);
  }
  return s;
}

function b64_(bytes) {
  return Utilities.base64EncodeWebSafe(bytes).replace(/=+$/, '');
}

function unb64_(s) {
  while (s.length % 4) s += '=';
  return Utilities.newBlob(Utilities.base64DecodeWebSafe(s)).getDataAsString();
}

function hmac_(text) {
  return b64_(Utilities.computeHmacSha256Signature(text, secret_()));
}

/** Compare without stopping at the first different character. */
function same_(a, b) {
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

function makeSession_() {
  var now = Date.now();
  var body = b64_(Utilities.newBlob(JSON.stringify({ v: 1, iat: now, exp: now + SESSION_HOURS * 3600 * 1000 })).getBytes());
  return body + '.' + hmac_(body);
}

function checkSession_(token) {
  if (typeof token !== 'string' || token.length > 500) return null;
  var parts = token.split('.');
  if (parts.length !== 2) return null;
  if (!same_(hmac_(parts[0]), parts[1])) return null;
  try {
    var p = JSON.parse(unb64_(parts[0]));
    return p && p.exp > Date.now() ? p : null;
  } catch (err) {
    return null;
  }
}

/** Why a session was refused, for the Access tab. */
function sessionProblem_(token) {
  if (typeof token !== 'string' || !token) return 'no session';
  var parts = token.split('.');
  if (token.length > 500 || parts.length !== 2 || !same_(hmac_(parts[0]), parts[1])) return 'invalid session (made up, or from before the secret changed)';
  return 'expired session';
}

/**
 * Who is looking at the sign-in page, as Google tells the script.
 *  email     the viewer's Google account, or '' when Google doesn't say (not signed in, or another person's account)
 *  isOwner   true only when the viewer is the account the script runs as (Execute as: Me) and, once one is
 *            pinned, the OWNER_EMAIL account. The pin stops a deployment changed to "User accessing the web app"
 *            from letting anyone in.
 *  problem   why not: 'no-account', 'other-account' or 'not-pinned-owner'
 */
function visitor_() {
  var active = '';
  var effective = '';
  try { active = String(Session.getActiveUser().getEmail() || '').toLowerCase(); } catch (err) {}
  try { effective = String(Session.getEffectiveUser().getEmail() || '').toLowerCase(); } catch (err) {}
  var pinned = String(props_().getProperty('OWNER_EMAIL') || '').trim().toLowerCase();
  var problem = '';
  if (!active) problem = 'no-account';
  else if (active !== effective) problem = 'other-account';
  else if (pinned && pinned !== active) problem = 'not-pinned-owner';
  return { email: active, isOwner: problem === '', problem: problem };
}

/** Remember the owner's account, so a later change to "Execute as" can't hand sign-in to someone else. */
function pinOwner_(email) {
  if (email && !props_().getProperty('OWNER_EMAIL')) props_().setProperty('OWNER_EMAIL', email);
}

function allowedOrigins_() {
  var list = [APP_ORIGIN];
  var extra = props_().getProperty('ALLOWED_ORIGIN') || '';
  extra.split(',').forEach(function (o) { if (o.trim()) list.push(o.trim()); });
  return list.map(function (o) { return o.replace(/\/+$/, ''); });
}

function page_(title, html) {
  return HtmlService.createHtmlOutput(
    '<base target="_top"><div style="font:16px/1.5 system-ui,sans-serif;max-width:520px;margin:48px auto;padding:0 20px;color:#111">' +
      '<p style="font-weight:800;letter-spacing:.08em;font-size:12px;color:#666;margin:0 0 8px">IRONPULSE</p>' +
      '<h2 style="margin:0 0 12px">' + esc_(title) + '</h2>' + html + '</div>'
  ).setTitle('IronPulse sign-in');
}

/** Just the site part of an address, safe to write in the sheet. */
function originOf_(s) {
  var m = /^(https?:\/\/[a-z0-9.\-]+(:\d{1,5})?)/i.exec(String(s || ''));
  return m ? m[1].toLowerCase() : '(no web address)';
}

var REFUSED_WHY = {
  'no-account': 'no Google account seen',
  'other-account': 'another account',
  'not-pinned-owner': 'not the OWNER_EMAIL account',
};

/** The refusal page: what Google saw, and how the owner gets in. Never shows the owner's address. */
function notOwnerPage_(who, appOrigin) {
  var fix =
    '<ol style="padding-left:20px">' +
      '<li>Open a private (incognito) window.</li>' +
      '<li>Sign in to Google there with <b>only</b> the account that owns this sheet.</li>' +
      '<li>In that window, open ' + (appOrigin ? '<a href="' + esc_(appOrigin) + '/">IronPulse</a>' : 'IronPulse') +
        ', paste your web app URL on the setup page, and press <b>Sign in</b>.</li>' +
    '</ol>' +
    '<p style="color:#555">A browser profile with only that account works too. So does signing out of every Google account and signing in to the owner\'s first.</p>';
  var check = '<p style="color:#555">Still refused? In Apps Script, open <b>Deploy → Manage deployments</b>. ' +
    '<b>Execute as</b> must be <b>Me</b> and <b>Who has access</b> must be <b>Anyone</b>.</p>';
  if (who.problem === 'no-account') {
    return page_('Sign in with the account that owns this sheet',
      '<p>Google didn\'t tell this sheet which account is looking. That happens when this browser isn\'t signed in to Google, ' +
      'or is signed in to several accounts and the first one isn\'t the sheet\'s owner.</p>' + fix + check);
  }
  if (who.problem === 'other-account') {
    return page_('This isn\'t your IronPulse sheet',
      '<p>Google says you\'re signed in as <b>' + esc_(who.email) + '</b>. Only the account that owns this sheet can sign in.</p>' +
      '<p>If the sheet is yours:</p>' + fix + check);
  }
  return page_('This sheet is set up for another account',
    '<p>Google says you\'re signed in as <b>' + esc_(who.email) + '</b>, but this sheet\'s script was first signed in to by a different account.</p>' +
    '<p style="color:#555">If you own the sheet and changed accounts on purpose: in Apps Script, open <b>Project Settings → Script properties</b>, ' +
    'delete <code>OWNER_EMAIL</code>, and sign in again.</p>' + check);
}

function signInPage_(params) {
  var from = originOf_(params['return']);
  var ret = String(params['return'] || '');
  var ok = allowedOrigins_().some(function (o) { return ret.indexOf(o + '/') === 0; });
  var who = visitor_();
  if (!who.isOwner) {
    logAccess_('Sign-in refused: not the owner', REFUSED_WHY[who.problem] + (who.email ? ' (' + who.email + ')' : '') + ' · to ' + from);
    return notOwnerPage_(who, ok ? from : '');
  }
  if (!ok) {
    logAccess_('Sign-in refused: unknown site', 'to ' + from);
    return page_('Unknown app address',
      '<p>This sheet only signs in to ' + allowedOrigins_().map(function (o) { return '<code>' + esc_(o) + '</code>'; }).join(', ') + '.</p>' +
      '<p style="color:#555">To allow another address, add it to the <code>ALLOWED_ORIGIN</code> script property.</p>');
  }
  pinOwner_(who.email);
  var url = ret.split('#')[0] + '#ip_session=' + encodeURIComponent(makeSession_());
  var info = sheetInfo_();
  logAccess_('Signed in', 'to ' + from);
  return page_('You\'re signed in',
    '<p>IronPulse can use <b>' + esc_(info ? info.name : 'your sheet') + '</b> for the next ' + SESSION_HOURS + ' hours.</p>' +
    '<p><a href="' + esc_(url) + '" style="display:inline-block;padding:12px 18px;background:#111;color:#fff;border-radius:6px;text-decoration:none;font-weight:700">Continue to IronPulse</a></p>');
}

/* ======================= Rate limits ======================= */

function allow_(bucket, perHour) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return false;
  try {
    var cache = CacheService.getScriptCache();
    var key = 'rl:' + bucket + ':' + Math.floor(Date.now() / 3600000);
    var n = Number(cache.get(key)) || 0;
    if (n >= perHour) return false;
    cache.put(key, String(n + 1), 3700);
    return true;
  } finally {
    lock.releaseLock();
  }
}

/* ======================= Sheet storage ======================= */

function heads_(name) {
  return COLS[name].map(function (c) { return c[0]; });
}

function tab_(name) {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  return ss.getSheetByName(name) || ss.insertSheet(name);
}

/** A tab's rows, with its columns found by header name (any case). */
function table_(name) {
  var sh = tab_(name);
  var n = sh.getLastRow();
  var c = sh.getLastColumn();
  var t = { sh: sh, at: {}, rows: [] };
  if (n < 1 || c < 1) return t;
  var all = sh.getRange(1, 1, n, c).getValues();
  all[0].forEach(function (h, i) {
    var k = String(h).trim().toLowerCase();
    if (k && !(k in t.at)) t.at[k] = i;
  });
  t.rows = all.slice(1);
  return t;
}

function cell_(t, row, name) {
  var i = t.at[name.toLowerCase()];
  return i === undefined ? '' : row[i];
}

function isDate_(v) {
  return Object.prototype.toString.call(v) === '[object Date]';
}

/** A time read from the sheet, as ISO text. */
function iso_(v) {
  if (isDate_(v)) return isNaN(v.getTime()) ? '' : v.toISOString();
  return String(v == null ? '' : v);
}

/** A time to show in the sheet (in the sheet's own time zone). */
function date_(v) {
  if (isDate_(v)) return v;
  if (!v) return '';
  var d = new Date(v);
  return isNaN(d.getTime()) ? str_(v, 40) : d;
}

function num_(v) {
  if (v === '' || v == null || typeof v === 'boolean') return '';
  var n = Number(v);
  return isFinite(n) ? n : '';
}

function list_(a) {
  return Array.isArray(a) ? a.slice(0, 40).map(function (x) { return str_(x, 60); }).join(', ') : '';
}

function chunks_(text) {
  var out = [];
  for (var i = 0; i < text.length; i += CELL_CHARS) out.push(text.slice(i, i + CELL_CHARS));
  return out.length ? out : [''];
}

function isTrue_(v) {
  return v === true || v === 'TRUE' || v === 'true';
}

function str_(v, max) {
  return String(v == null ? '' : v).slice(0, max || 200);
}

/** Everything saved in the sheet. Rows that no longer parse are kept as they are. */
function load_() {
  var P = table_(TAB_PROFILES);
  var W = table_(TAB_WORKOUTS);
  var C = table_(TAB_CHAT);
  var d = { profiles: [], workouts: [], chat: [] };
  P.rows.forEach(function (r) {
    var id = str_(cell_(P, r, 'profileId'), 100);
    var j = P.at.json;
    if (!id || j === undefined) return;
    var parts = Math.max(1, Number(cell_(P, r, 'parts')) || 1);
    var text = r.slice(j, j + parts).join('');
    var core = null;
    try { core = JSON.parse(text); } catch (err) {}
    d.profiles.push({ id: id, core: core && typeof core === 'object' ? core : null, text: text, deleted: isTrue_(cell_(P, r, 'deleted')), updated: iso_(cell_(P, r, 'updated') || cell_(P, r, 'updatedAt')) });
  });
  W.rows.forEach(function (r) {
    var id = str_(cell_(W, r, 'workoutId'), 100);
    if (!id) return;
    var text = String(cell_(W, r, 'json'));
    var w = null;
    try { w = JSON.parse(text); } catch (err) {}
    d.workouts.push({ id: id, profileId: str_(cell_(W, r, 'profileId'), 100), w: w && typeof w === 'object' ? w : null, text: text, deleted: isTrue_(cell_(W, r, 'deleted')), updated: iso_(cell_(W, r, 'updated') || cell_(W, r, 'updatedAt')) });
  });
  C.rows.forEach(function (r) {
    var id = str_(cell_(C, r, 'messageId'), 100);
    if (!id) return;
    d.chat.push({ id: id, profileId: str_(cell_(C, r, 'profileId'), 100), ts: iso_(cell_(C, r, 'timestamp') || cell_(C, r, 'at')), role: cell_(C, r, 'role') === 'model' ? 'model' : 'user', text: String(cell_(C, r, 'text')), deleted: isTrue_(cell_(C, r, 'deleted')) });
  });
  return d;
}

function pull_() {
  var d = load_();
  var byProfile = {};
  var profiles = [];
  d.profiles.forEach(function (p) {
    if (p.deleted || !p.core) return;
    var core = p.core;
    core.id = p.id;
    core.workoutHistory = [];
    core.chatHistory = [];
    byProfile[p.id] = core;
    profiles.push(core);
  });
  d.workouts.forEach(function (w) {
    var p = byProfile[w.profileId];
    if (p && !w.deleted && w.w) p.workoutHistory.push(w.w);
  });
  d.chat.forEach(function (m) {
    var p = byProfile[m.profileId];
    if (p && !m.deleted) p.chatHistory.push({ id: m.id, role: m.role, text: m.text, timestamp: m.ts });
  });
  profiles.forEach(function (p) {
    p.workoutHistory.sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    p.chatHistory.sort(function (a, b) { return String(a.timestamp).localeCompare(String(b.timestamp)); });
    p.chatHistory = p.chatHistory.slice(-100);
  });
  return { ok: true, profiles: profiles, sheet: sheetInfo_(), syncedAt: new Date().toISOString() };
}

/**
 * body.profiles: [{ id, name, core, workouts: [changed or new], workoutIds: [all current], chat: [new messages], clearChat }]
 * Rows are never removed: a workout or profile missing from the request is marked deleted, so it can be restored.
 */
function push_(body) {
  var list = Array.isArray(body.profiles) ? body.profiles.slice(0, 20) : null;
  if (!list) return { ok: false, error: 'bad-request' };
  var now = new Date().toISOString();

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return { ok: false, error: 'busy' };
  try {
    var d = load_();
    var setsChanged = false;
    var pIndex = {};
    d.profiles.forEach(function (p, i) { pIndex[p.id] = i; });
    var wIndex = {};
    d.workouts.forEach(function (w, i) { wIndex[w.id] = i; });
    var cIndex = {};
    d.chat.forEach(function (m, i) { cIndex[m.id] = i; });
    var sentIds = {};

    list.forEach(function (p) {
      if (!p || typeof p.id !== 'string' || !p.id || !p.core || typeof p.core !== 'object') return;
      var id = str_(p.id, 100);
      sentIds[id] = true;
      var rec = { id: id, core: p.core, text: JSON.stringify(p.core), deleted: false, updated: now };
      var old = id in pIndex ? d.profiles[pIndex[id]] : null;
      if (!old || old.deleted || !old.core || old.core.name !== p.core.name || old.core.unit !== p.core.unit) setsChanged = true;
      if (old) d.profiles[pIndex[id]] = rec;
      else { pIndex[id] = d.profiles.length; d.profiles.push(rec); }

      (Array.isArray(p.workouts) ? p.workouts : []).forEach(function (w) {
        if (!w || typeof w.id !== 'string' || !w.id) return;
        var text = JSON.stringify(w);
        if (text.length > CELL_CHARS) return; // a single workout this big is not real data
        var wrec = { id: str_(w.id, 100), profileId: id, w: w, text: text, deleted: false, updated: now };
        if (wrec.id in wIndex) d.workouts[wIndex[wrec.id]] = wrec;
        else { wIndex[wrec.id] = d.workouts.length; d.workouts.push(wrec); }
        setsChanged = true;
      });
      if (Array.isArray(p.workoutIds)) {
        var keep = {};
        p.workoutIds.forEach(function (x) { keep[x] = true; });
        d.workouts.forEach(function (w) {
          if (w.profileId === id && !keep[w.id] && !w.deleted && !freshFromWatch_(w)) { w.deleted = true; w.updated = now; setsChanged = true; }
        });
      }

      if (p.clearChat) d.chat.forEach(function (m) { if (m.profileId === id) m.deleted = true; });
      (Array.isArray(p.chat) ? p.chat : []).forEach(function (m) {
        if (!m || typeof m.id !== 'string' || !m.id) return;
        var crec = { id: str_(m.id, 100), profileId: id, ts: str_(m.timestamp, 40), role: m.role === 'model' ? 'model' : 'user', text: str_(m.text, CELL_CHARS), deleted: false };
        if (crec.id in cIndex) d.chat[cIndex[crec.id]] = crec;
        else { cIndex[crec.id] = d.chat.length; d.chat.push(crec); }
      });
    });

    if (body.allProfiles === true) {
      d.profiles.forEach(function (p) {
        if (!sentIds[p.id] && !p.deleted) { p.deleted = true; p.updated = now; setsChanged = true; }
      });
    }

    save_(d, setsChanged);
    return { ok: true, syncedAt: now, sheet: sheetInfo_() };
  } finally {
    lock.releaseLock();
  }
}

/** A session just finished on the Watch: a device that synced before it arrived doesn't know it yet, so it isn't deleted. */
function freshFromWatch_(w) {
  return !!(w.w && w.w.source === 'watch') && Date.now() - new Date(w.updated).getTime() < 15 * 60000;
}

/** Write the data tabs and rebuild the readable ones. The Sets tab is only rebuilt when workouts changed. */
function save_(d, rebuildSets) {
  var names = {};
  var units = {};
  var live = [];
  d.profiles.forEach(function (p) {
    if (p.deleted || !p.core) return;
    names[p.id] = str_(p.core.name, 100);
    units[p.id] = p.core.unit === 'lbs' ? 'lbs' : 'kg';
    live.push(p);
  });
  var counts = {};
  d.workouts.forEach(function (w) { if (!w.deleted) counts[w.profileId] = (counts[w.profileId] || 0) + 1; });
  var byDate = function (a, b) { return String(b.w ? b.w.date : '').localeCompare(String(a.w ? a.w.date : '')); };
  var workouts = d.workouts.slice().sort(byDate);

  write_(TAB_PROFILES, d.profiles.map(function (p) {
    var c = p.core || {};
    var plan = c.quarterPlan && typeof c.quarterPlan === 'object' ? c.quarterPlan : {};
    var injuries = Array.isArray(c.injuries) ? c.injuries.filter(function (x) { return x && x.active !== false; }).map(function (x) { return str_(x.area, 60); }).join(', ') : '';
    var parts = chunks_(p.text);
    return [str_(c.name, 100), num_(c.age), str_(c.experienceLevel, 40), str_(c.unit, 10), list_(c.goals), list_(c.equipment), injuries,
      str_(plan.title, 200), num_(plan.currentWeek), str_(plan.startDate, 20), counts[p.id] || 0, date_(p.updated), p.deleted,
      p.id, parts.length].concat(parts);
  }));

  write_(TAB_WORKOUTS, workouts.map(function (r) {
    var w = r.w || {};
    var ex = Array.isArray(w.exercises) ? w.exercises : [];
    var done = 0;
    ex.forEach(function (e) { (Array.isArray(e && e.sets) ? e.sets : []).forEach(function (s) { if (s && s.completed) done++; }); });
    return [date_(w.date), names[r.profileId] || '', str_(w.dayName, 100), num_(w.weekNumber), num_(w.durationMinutes), num_(w.totalVolume),
      units[r.profileId] || '', ex.length, done, str_(w.jointComfort, 30), r.deleted, date_(r.updated), r.id, r.profileId, r.text];
  }));

  write_(TAB_CHAT, d.chat.slice().sort(function (a, b) { return a.ts.localeCompare(b.ts); }).map(function (m) {
    return [date_(m.ts), names[m.profileId] || '', m.role, m.text, m.deleted, m.id, m.profileId, m.ts];
  }));

  if (rebuildSets || !sameHead_(TAB_SETS)) {
    var sets = [];
    workouts.forEach(function (r) {
      if (r.deleted || !r.w || !(r.profileId in names)) return;
      var w = r.w;
      (Array.isArray(w.exercises) ? w.exercises : []).forEach(function (e, i) {
        if (!e) return;
        (Array.isArray(e.sets) ? e.sets : []).forEach(function (s, k) {
          if (!s) return;
          sets.push([date_(w.date), names[r.profileId], str_(w.dayName, 100), num_(w.weekNumber), i + 1, str_(e.exerciseName, 120), str_(e.block, 40), k + 1,
            num_(s.weight), units[r.profileId], num_(s.reps), num_(s.seconds), num_(s.rpe), !!s.completed, r.id]);
        });
      });
    });
    write_(TAB_SETS, sets);
  }

  var routine = [];
  var injuries = [];
  live.forEach(function (p) {
    var c = p.core;
    var plan = c.quarterPlan && typeof c.quarterPlan === 'object' ? c.quarterPlan : {};
    var byPhase = plan.phaseRoutines && typeof plan.phaseRoutines === 'object' ? plan.phaseRoutines : {};
    var weekdays = plan.dayWeekdays && typeof plan.dayWeekdays === 'object' ? plan.dayWeekdays : {};
    var groups = (Array.isArray(plan.phases) ? plan.phases : []).filter(function (ph) {
      return ph && Array.isArray(byPhase[ph.id]) && byPhase[ph.id].length;
    }).map(function (ph) {
      return { phase: str_(ph.name, 100), weeks: num_(ph.startWeek) + '–' + num_(ph.endWeek), days: byPhase[ph.id] };
    });
    if (!groups.length) groups = [{ phase: '', weeks: '', days: Array.isArray(c.routineDays) ? c.routineDays : [] }];
    groups.forEach(function (g) {
      g.days.forEach(function (day) {
        if (!day) return;
        var wd = typeof day.weekday === 'number' ? day.weekday : weekdays[day.id];
        (Array.isArray(day.exercises) ? day.exercises : []).forEach(function (e, i) {
          if (!e) return;
          routine.push([names[p.id], g.phase, g.weeks, str_(day.dayName, 100), WEEKDAYS[wd] || '', i + 1, str_(e.section, 20), str_(e.exerciseName, 120),
            str_(e.block, 40), num_(e.targetSets), str_(e.targetReps, 20), num_(e.restSeconds), str_(e.track, 60), str_(e.notes, 500)]);
        });
      });
    });
    (Array.isArray(c.injuries) ? c.injuries : []).forEach(function (x) {
      if (x) injuries.push([names[p.id], str_(x.area, 100), str_(x.severity, 20), x.active !== false, str_(x.notes, 500), str_(x.details, 2000)]);
    });
  });
  write_(TAB_ROUTINE, routine);
  write_(TAB_INJURIES, injuries);
}

function sameHead_(name) {
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(name);
  if (!sh || sh.getLastColumn() < 1) return false;
  var head = heads_(name);
  return sh.getRange(1, 1, 1, head.length).getValues()[0].join('|') === head.join('|');
}

/** Make room for rows × cols of data (new sheets have 1,000 rows and 26 columns). */
function fit_(sh, rows, cols) {
  var maxR = sh.getMaxRows();
  var maxC = sh.getMaxColumns();
  if (maxR < rows) sh.insertRowsAfter(maxR, rows - maxR);
  if (maxC < cols) sh.insertColumnsAfter(maxC, cols - maxC);
  return maxC < cols;
}

/** Replace a tab's contents with these rows, in the layout from COLS. */
function write_(name, rows) {
  var cols = COLS[name];
  var head = heads_(name);
  var fresh = !sameHead_(name);
  var sh = tab_(name);
  var width = head.length;
  rows.forEach(function (r) { if (r.length > width) width = r.length; });
  var grew = fit_(sh, rows.length + 1, width);
  var lastR = sh.getLastRow();
  var lastC = sh.getLastColumn();
  if (lastR > 0 && lastC > 0) sh.getRange(1, 1, lastR, lastC).clearContent();
  sh.getRange(1, 1, 1, head.length).setValues([head]);
  if (rows.length) {
    var padded = rows.map(function (r) {
      var out = r.slice();
      while (out.length < width) out.push('');
      return out;
    });
    // Text columns stay text (so "8-12" isn't read as a date or "=…" as a formula); times show as dates.
    var start = 0;
    for (var i = 1; i <= width; i++) {
      var kind = i < width ? (i < cols.length ? cols[i][1] : 't') : null;
      var prev = start < cols.length ? cols[start][1] : 't';
      if (kind === prev) continue;
      if (prev === 't' || prev === 'd') sh.getRange(2, start + 1, rows.length, i - start).setNumberFormat(prev === 't' ? '@' : 'yyyy-mm-dd hh:mm');
      start = i;
    }
    sh.getRange(2, 1, padded.length, width).setValues(padded);
  }
  if (fresh) dress_(sh, name);
  else if (grew && RECORD_FROM[name]) hideRecord_(sh, name);
}

function hideRecord_(sh, name) {
  var i = heads_(name).indexOf(RECORD_FROM[name]);
  sh.hideColumns(i + 1, sh.getMaxColumns() - i);
}

/** Header, note, hidden columns, and a warning before anyone edits the tab by hand. */
function dress_(sh, name) {
  var head = heads_(name);
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, head.length).setFontWeight('bold');
  sh.getRange(1, 1).setNote(RECORD_FROM[name] ? NOTE_DATA : name === TAB_ACCESS ? NOTE_ACCESS : NOTE_COPY);
  sh.showColumns(1, sh.getMaxColumns());
  if (RECORD_FROM[name]) hideRecord_(sh, name);
  if (!sh.getProtections(SpreadsheetApp.ProtectionType.SHEET).length) sh.protect().setDescription('IronPulse').setWarningOnly(true);
}

/* ======================= Watch shortcut ======================= */
/*
 * The Watch shortcut is a thin loop: it sends { action: 'watch', key, choice, value } and shows what comes back:
 *   { kind: 'menu', prompt, options }   a list to pick from; the picked label comes back as `choice`
 *   { kind: 'number', prompt, default } a number to type; it comes back as `value`
 *   { kind: 'done', prompt }            a message, and the shortcut stops
 * Each tap of the shortcut is one short run (start, one set, finish), so the Watch never runs it for long.
 * What's planned comes from the app: it saves the next sessions in the profile (watchPlan). The session in
 * progress lives in the hidden WatchState tab; each set is also written to the Watch tab as it's saved. A finished
 * session becomes a normal workout (source: 'watch') in the Workouts tab, which the app reads on its next sync.
 */

var EFFORT_RPE = { easy: 6, normal: 7.5, hard: 9 };

/** The shortcut key, made on first use. `reset` makes a new one, so the old one stops working. */
function watchKey_(reset) {
  var p = props_();
  var k = p.getProperty('SHORTCUT_KEY');
  if (!k || reset) {
    k = 'ipk_' + (Utilities.getUuid() + Utilities.getUuid()).replace(/-/g, '');
    p.setProperty('SHORTCUT_KEY', k);
  }
  return { ok: true, key: k };
}

function watchAuthed_(key) {
  var k = props_().getProperty('SHORTCUT_KEY');
  return !!k && typeof key === 'string' && key.length <= 200 && same_(key, k);
}

function watch_(body) {
  if (!watchAuthed_(body.key)) {
    logAccess_('Request refused', (body.key ? 'wrong shortcut key' : 'no shortcut key') + ' · watch');
    var r = watchSay_('Shortcut not set up', 'Open IronPulse, Settings, Watch shortcut, and add the shortcut again.');
    r.ok = false;
    r.error = 'bad-key';
    return r;
  }
  if (!allow_('watch', WATCH_PER_HOUR)) return watchSay_('Too many taps', 'Try again in a few minutes.');
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(20000)) return watchSay_('Busy', 'Your sheet is saving. Try again.');
  try {
    var st = watchState_();
    var ask = st.ask;
    st.ask = null;
    var choice = typeof body.choice === 'string' ? body.choice.slice(0, 120) : '';
    var value = body.value;
    var reply;
    if (ask && ask.kind === 'menu' && choice && ask.map && Object.prototype.hasOwnProperty.call(ask.map, choice)) reply = watchDo_(st, ask.map[choice]);
    else if (ask && ask.kind === 'number' && value !== '' && value != null) reply = watchNumber_(st, ask, value);
    else reply = watchHome_(st);
    watchSetState_(st);
    return reply;
  } finally {
    lock.releaseLock();
  }
}

/* ---------- Replies ---------- */

function watchSay_(title, text) {
  return { ok: true, kind: 'done', prompt: title + (text ? '\n' + text : '') };
}

function watchMenu_(st, title, text, items) {
  var map = {};
  items.forEach(function (it) { map[it[0]] = it[1]; });
  st.ask = { kind: 'menu', map: map };
  return { ok: true, kind: 'menu', prompt: title + (text ? '\n' + text : ''), options: items.map(function (it) { return it[0]; }) };
}

function watchAsk_(st, title, text, def, field, tmp) {
  st.ask = { kind: 'number', field: field, tmp: tmp || null };
  return { ok: true, kind: 'number', prompt: title + (text ? '\n' + text : ''), 'default': def };
}

/* ---------- Words ---------- */

function watchNum_(n) {
  n = Number(n) || 0;
  return String(Math.round(n * 100) / 100);
}

/** "40 kg × 8", "60 s", "8 reps". */
function watchTarget_(s, ex, unit) {
  if (ex.timed) return watchNum_(s.sec) + ' s' + (s.w ? ' · ' + watchNum_(s.w) + ' ' + unit : '');
  return (s.w ? watchNum_(s.w) + ' ' + unit + ' × ' : '') + watchNum_(s.r) + ' reps';
}

function watchRest_(sec) {
  sec = Math.max(0, Math.round(Number(sec) || 0));
  return sec >= 60 ? Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2) : sec + ' s';
}

function watchSummary_(p) {
  var sets = 0;
  (p.ex || []).forEach(function (e) { sets += (e.sets || []).length; });
  return (p.ex || []).length + ' movements · ' + sets + ' sets · ~' + (p.minutes || 0) + ' min';
}

function watchLabel_(p) {
  return (p.key ? p.key + ' · ' : '') + (WEEKDAYS[p.weekday] || '') + ' · ' + p.name;
}

/* ---------- The session ---------- */

/** The next set to do: [exercise index, set index], or null when every set is done or skipped. */
function watchNext_(s) {
  for (var i = 0; i < s.ex.length; i++) {
    for (var j = 0; j < s.ex[i].sets.length; j++) {
      var t = s.ex[i].sets[j];
      if (!t.done && !t.skip) return [i, j];
    }
  }
  return null;
}

function watchLine_(s, at) {
  var ex = s.ex[at[0]];
  return ex.name + ' · set ' + (at[1] + 1) + ' of ' + ex.sets.length + '\n' + watchTarget_(ex.sets[at[1]], ex, s.unit);
}

function watchCounts_(s) {
  var done = 0, total = 0, volume = 0;
  s.ex.forEach(function (e) {
    e.sets.forEach(function (t) {
      total++;
      if (t.done) {
        done++;
        if (!e.timed) volume += (Number(t.w) || 0) * (Number(t.r) || 0);
      }
    });
  });
  var mins = Math.max(1, Math.round((Date.now() - new Date(s.startedAt).getTime()) / 60000));
  return { done: done, total: total, volume: Math.round(volume * 10) / 10, mins: mins };
}

function watchHome_(st) {
  if (st.s) return watchSetMenu_(st);
  var src = watchPlan_();
  if (!src || !src.plan.sessions.length) return watchSay_('No plan on the Watch yet', 'Open IronPulse on your phone once, so your plan reaches your sheet.');
  var today = watchToday_();
  var left = watchLeft_(st, src, today);
  var todays = left.filter(function (p) { return p.date === today; });
  if (!todays.length) return watchOther_(st, left, 'Nothing planned today');
  var items = todays.map(function (p) { return ['Start ' + p.name, 'start:' + p.id]; });
  items.push(['Another day…', 'other'], ['Cancel', 'cancel']);
  return watchMenu_(st, 'Today · ' + (todays.length === 1 ? todays[0].name : todays.length + ' sessions'), todays.length === 1 ? watchSummary_(todays[0]) : '', items);
}

/** Sessions from today on that haven't been done on the Watch. */
function watchLeft_(st, src, today) {
  return src.plan.sessions.filter(function (p) { return st.done.indexOf(p.id) < 0 && String(p.date) >= today; });
}

function watchOther_(st, left, title) {
  if (!left.length) return watchSay_('Nothing left this week', 'Open IronPulse to plan more.');
  var items = left.slice(0, 14).map(function (p) { return [watchLabel_(p), 'start:' + p.id]; });
  items.push(['Cancel', 'cancel']);
  return watchMenu_(st, title || 'Pick a session', '', items);
}

function watchSetMenu_(st) {
  var s = st.s;
  var at = watchNext_(s);
  if (!at) return watchFinishMenu_(st, 'All sets done');
  var ex = s.ex[at[0]];
  return watchMenu_(st, ex.name, 'Set ' + (at[1] + 1) + ' of ' + ex.sets.length + ' · ' + watchTarget_(ex.sets[at[1]], ex, s.unit),
    [['Done', 'done'], ['Change…', 'change'], ['More…', 'more']]);
}

function watchFinishMenu_(st, title) {
  var c = watchCounts_(st.s);
  var items = c.done ? [['Easy', 'effort:easy'], ['Normal', 'effort:normal'], ['Hard', 'effort:hard']] : [['Discard session', 'discard']];
  if (watchNext_(st.s)) items.push(['Back', 'back']);
  return watchMenu_(st, c.done ? title + ' · how did it feel?' : title, c.done + ' of ' + c.total + ' sets · ' + c.mins + ' min', items);
}

function watchDo_(st, code) {
  var s = st.s;
  if (code === 'cancel') return watchSay_('OK', 'Nothing changed.');
  if (code === 'other') {
    var src = watchPlan_();
    return watchOther_(st, src ? watchLeft_(st, src, watchToday_()) : [], 'Pick a session');
  }
  if (code.indexOf('start:') === 0) return watchStart_(st, code.slice(6));
  if (!s) return watchHome_(st);
  var at = watchNext_(s);
  if (code === 'back') return watchSetMenu_(st);
  if (code === 'finish') return watchFinishMenu_(st, 'Finish');
  if (code === 'discard') {
    st.s = null;
    return watchSay_('Session discarded', 'Nothing was saved.');
  }
  if (code.indexOf('effort:') === 0) return watchFinish_(st, code.slice(7));
  if (!at) return watchFinishMenu_(st, 'All sets done');
  var ex = s.ex[at[0]];
  var set = ex.sets[at[1]];
  if (code === 'done') return watchSave_(st, at, set.w, set.r, set.sec);
  if (code === 'change') {
    if (ex.timed) return watchAsk_(st, ex.name, 'Seconds', Number(set.sec) || 0, 'seconds');
    return watchAsk_(st, ex.name, 'Weight (' + s.unit + ')', Number(set.w) || 0, 'weight');
  }
  if (code === 'more') {
    return watchMenu_(st, ex.name, 'Set ' + (at[1] + 1) + ' of ' + ex.sets.length,
      [['Skip this set', 'skipset'], ['Skip ' + ex.name, 'skipex'], ['Add a set', 'addset'], ['Finish session', 'finish'], ['Back', 'back']]);
  }
  if (code === 'skipset') {
    set.skip = true;
    watchLog_(s, ex, at[1], set);
    return watchAfter_(st, 'Skipped set ' + (at[1] + 1), at);
  }
  if (code === 'skipex') {
    ex.sets.forEach(function (t, k) { if (!t.done && !t.skip) { t.skip = true; watchLog_(s, ex, k, t); } });
    return watchAfter_(st, 'Skipped ' + ex.name, at);
  }
  if (code === 'addset') {
    var last = ex.sets[ex.sets.length - 1];
    ex.sets.push({ w: last.w, r: last.r, sec: last.sec, done: false, skip: false });
    return watchSay_('Added a set', ex.name + ' now has ' + ex.sets.length + ' sets.');
  }
  return watchSetMenu_(st);
}

function watchNumber_(st, ask, value) {
  var s = st.s;
  var at = s && watchNext_(s);
  if (!at) return watchHome_(st);
  var ex = s.ex[at[0]];
  var set = ex.sets[at[1]];
  var n = Number(String(value).replace(',', '.'));
  if (!isFinite(n) || n < 0 || n > 10000) {
    st.ask = ask;
    return { ok: true, kind: 'number', prompt: 'That isn\'t a number. Try again.', 'default': 0 };
  }
  if (ask.field === 'weight') return watchAsk_(st, ex.name, 'Reps', Number(set.r) || 0, 'reps', { w: n });
  if (ask.field === 'reps') return watchSave_(st, at, ask.tmp ? ask.tmp.w : set.w, Math.round(n), set.sec);
  if (ask.field === 'seconds') return watchSave_(st, at, set.w, set.r, Math.round(n));
  return watchSetMenu_(st);
}

function watchSave_(st, at, w, r, sec) {
  var s = st.s;
  var ex = s.ex[at[0]];
  var set = ex.sets[at[1]];
  set.w = Number(w) || 0;
  set.r = Number(r) || 0;
  if (ex.timed) set.sec = Number(sec) || 0;
  set.done = true;
  watchLog_(s, ex, at[1], set);
  return watchAfter_(st, 'Saved ' + watchTarget_(set, ex, s.unit), at);
}

/** After a set: the rest and what's next, or the finish question after the last set. */
function watchAfter_(st, said, was) {
  var s = st.s;
  var next = watchNext_(s);
  if (!next) return watchFinishMenu_(st, said + ' · all sets done');
  var ex = s.ex[was[0]];
  var rest = next[0] === was[0] ? ex.rest : ex.change;
  return watchSay_(said, (rest ? 'Rest ' + watchRest_(rest) + '\n' : '') + 'Next: ' + watchLine_(s, next));
}

function watchStart_(st, id) {
  var src = watchPlan_();
  var p = src && src.plan.sessions.filter(function (x) { return x.id === id; })[0];
  if (!p) return watchSay_('Session not found', 'Open IronPulse to refresh your plan.');
  st.s = {
    id: 'wk_watch_' + Utilities.getUuid().replace(/-/g, '').slice(0, 16),
    planId: p.id,
    profileId: src.profileId,
    unit: src.unit,
    name: str_(p.name, 100),
    week: Number(p.week) || undefined,
    startedAt: new Date(Date.now()).toISOString(),
    ex: (p.ex || []).slice(0, 30).map(function (e) {
      return {
        id: str_(e.id, 100), name: str_(e.name, 100), block: e.block, muscles: Array.isArray(e.muscles) ? e.muscles.slice(0, 10) : [],
        equipment: e.equipment || null, rest: Number(e.rest) || 0, change: Number(e.change) || 0, timed: !!e.timed,
        sets: (Array.isArray(e.sets) ? e.sets : []).slice(0, 20).map(function (t) {
          return { w: Number(t[0]) || 0, r: Number(t[1]) || 0, sec: Number(t[2]) || 0, done: false, skip: false };
        }),
      };
    }).filter(function (e) { return e.sets.length; }),
  };
  var first = watchNext_(st.s);
  if (!first) {
    st.s = null;
    return watchSay_('Nothing to log', p.name + ' has no sets.');
  }
  return watchSay_(p.name + ' started', 'First: ' + watchLine_(st.s, first) + '\nTap IronPulse after each set.');
}

function watchFinish_(st, effort) {
  var s = st.s;
  var c = watchCounts_(s);
  var rpe = EFFORT_RPE[effort] || EFFORT_RPE.normal;
  var w = {
    id: s.id,
    date: new Date(Date.now()).toISOString(),
    dayName: s.name,
    weekNumber: s.week,
    durationMinutes: c.mins,
    totalVolume: c.volume,
    source: 'watch',
    exercises: s.ex.map(function (e, i) {
      var x = {
        uid: s.id + '_x' + i, exerciseId: e.id, exerciseName: e.name, block: e.block, primaryMuscles: e.muscles,
        equipment: e.equipment, restSeconds: e.rest, transitionRestSeconds: e.change,
        sets: e.sets.map(function (t, k) {
          var set = { id: s.id + '_s' + i + '_' + k, weight: t.w, reps: e.timed ? 0 : t.r, completed: !!t.done };
          if (e.timed) set.seconds = t.sec;
          if (t.done) set.rpe = rpe;
          return set;
        }),
      };
      if (e.timed) x.timed = true;
      return x;
    }),
  };
  watchSaveWorkout_(s.profileId, w);
  st.done.push(s.planId);
  st.done = st.done.slice(-40);
  st.s = null;
  return watchSay_(s.name + ' done', c.done + ' sets · ' + (c.volume ? c.volume + ' ' + s.unit + ' lifted · ' : '') + c.mins + ' min\nOpen IronPulse to see it in History.');
}

/* ---------- Storage (replaced in tests) ---------- */

/** The plan the app saved for the Watch: from the profile that has one, the most recently saved. */
function watchPlan_() {
  var best = null;
  load_().profiles.forEach(function (p) {
    if (p.deleted || !p.core || !p.core.watchPlan || !Array.isArray(p.core.watchPlan.sessions)) return;
    if (!best || String(p.updated) > String(best.updated)) best = p;
  });
  return best ? { profileId: best.id, unit: best.core.unit || 'kg', plan: best.core.watchPlan } : null;
}

function watchToday_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var tz = (ss && ss.getSpreadsheetTimeZone()) || Session.getScriptTimeZone();
  return Utilities.formatDate(new Date(), tz, 'yyyy-MM-dd');
}

function watchState_() {
  var st = null;
  var sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(TAB_WATCH_STATE);
  if (sh) {
    try { st = JSON.parse(String(sh.getRange(1, 1).getValue() || 'null')); } catch (err) {}
  }
  if (!st || typeof st !== 'object') st = {};
  if (!Array.isArray(st.done)) st.done = [];
  if (!st.s || !Array.isArray(st.s.ex)) st.s = null;
  return st;
}

function watchSetState_(st) {
  var sh = tab_(TAB_WATCH_STATE);
  sh.getRange(1, 1).setNumberFormat('@').setValue(JSON.stringify(st));
  if (!sh.isSheetHidden()) sh.hideSheet();
}

/** Each set as it's saved or skipped, newest first, so the sheet shows the session as it goes. */
function watchLog_(s, ex, k, t) {
  try {
    var sh = tab_(TAB_WATCH);
    var head = ['Time', 'Session', 'Exercise', 'Set', 'Weight', 'Reps', 'Seconds', 'Unit', 'Status'];
    if (sh.getLastRow() < 1) {
      sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold');
      sh.setFrozenRows(1);
    }
    sh.insertRowAfter(1);
    sh.getRange(2, 1, 1, head.length).setNumberFormats([['yyyy-mm-dd hh:mm', '@', '@', '0', '0.##', '0', '0', '@', '@']])
      .setValues([[new Date(), str_(s.name, 100), str_(ex.name, 100), k + 1, ex.timed ? '' : t.w, ex.timed ? '' : t.r, ex.timed ? t.sec : '', s.unit, t.done ? 'Done' : 'Skipped']]);
    var last = sh.getLastRow();
    if (last > MAX_WATCH_ROWS + 1) sh.deleteRows(MAX_WATCH_ROWS + 2, last - MAX_WATCH_ROWS - 1);
  } catch (err) {
    // The readable log must never stop a set being saved.
  }
}

function watchSaveWorkout_(profileId, w) {
  var d = load_();
  var now = new Date().toISOString();
  d.workouts.push({ id: w.id, profileId: profileId, w: w, text: JSON.stringify(w), deleted: false, updated: now });
  save_(d, true);
}

/* ======================= Access log ======================= */

function accessTab_() {
  var sh = tab_(TAB_ACCESS);
  if (!sameHead_(TAB_ACCESS)) {
    sh.getRange(1, 1, 1, 3).setValues([heads_(TAB_ACCESS)]);
    dress_(sh, TAB_ACCESS);
  }
  return sh;
}

/** Note a sign-in or a refused request. Refusals are capped at 60 an hour so nobody can flood the sheet. */
function logAccess_(event, details) {
  try {
    if (event !== 'Signed in' && !allow_('log', 60)) return;
    var sh = accessTab_();
    sh.insertRowAfter(1);
    sh.getRange(2, 1, 1, 3).setNumberFormats([['yyyy-mm-dd hh:mm:ss', '@', '@']]).setValues([[new Date(), str_(event, 80), str_(details, 200)]]);
    var last = sh.getLastRow();
    if (last > MAX_ACCESS_ROWS + 1) sh.deleteRows(MAX_ACCESS_ROWS + 2, last - MAX_ACCESS_ROWS - 1);
  } catch (err) {
    // Logging must never stop a sign-in or a request.
  }
}

/* ======================= AI: Gemini, or OpenRouter when its key is set ======================= */

/** Which AI the script uses, with its key and model. OpenRouter wins when its key is set. */
/** Both providers, with their keys and models. */
function aiProviders_() {
  var props = props_();
  var orModel = props.getProperty('OPENROUTER_MODEL') || DEFAULT_OPENROUTER_MODEL;
  if (!/^[a-z0-9._\-\/:]{1,100}$/i.test(orModel)) orModel = DEFAULT_OPENROUTER_MODEL;
  var model = props.getProperty('GEMINI_MODEL') || DEFAULT_MODEL;
  if (!/^[a-z0-9.\-]+$/i.test(model)) model = DEFAULT_MODEL;
  return {
    openrouter: { name: 'openrouter', key: props.getProperty('OPENROUTER_API_KEY'), model: orModel },
    gemini: { name: 'gemini', key: props.getProperty('GEMINI_API_KEY'), model: model },
  };
}

/** The provider for a request: the one the app asks for (Settings → AI provider) when its key is set,
 *  otherwise OpenRouter when its key is set, then Gemini. */
function aiProvider_(want) {
  var all = aiProviders_();
  if ((want === 'gemini' || want === 'openrouter') && all[want].key) return all[want];
  return all.openrouter.key ? all.openrouter : all.gemini;
}

function contents_(raw) {
  if (typeof raw === 'string') return [{ role: 'user', parts: [{ text: raw }] }];
  if (!Array.isArray(raw)) return null;
  var out = [];
  raw.slice(-30).forEach(function (m) {
    if (!m || !Array.isArray(m.parts)) return;
    var text = m.parts.map(function (p) { return p && typeof p.text === 'string' ? p.text : ''; }).join('');
    if (text) out.push({ role: m.role === 'model' ? 'model' : 'user', parts: [{ text: text }] });
  });
  return out.length ? out : null;
}

function ai_(req) {
  if (!req || typeof req !== 'object') return { ok: false, error: 'bad-request' };
  var provider = aiProvider_(req.provider);
  var key = provider.key;
  if (!key) return { ok: false, error: 'no-key', message: 'Add GEMINI_API_KEY (or OPENROUTER_API_KEY) in your script\'s Script Properties.' };
  var model = provider.model;

  var contents = contents_(req.contents);
  if (!contents) return { ok: false, error: 'bad-request' };
  if (provider.name === 'openrouter') return openRouter_(req, contents, key, model);
  var config = { maxOutputTokens: MAX_OUTPUT_TOKENS };
  if (typeof req.temperature === 'number') config.temperature = Math.max(0, Math.min(2, req.temperature));
  if (req.schema && typeof req.schema === 'object') {
    config.responseMimeType = 'application/json';
    config.responseSchema = req.schema;
  }
  var payload = { contents: contents, generationConfig: config };
  if (typeof req.system === 'string' && req.system) payload.systemInstruction = { parts: [{ text: req.system.slice(0, 20000) }] };
  var text = JSON.stringify(payload);
  if (text.length > MAX_REQUEST_CHARS) return { ok: false, error: 'too-large' };

  var res = UrlFetchApp.fetch('https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent', {
    method: 'post',
    contentType: 'application/json',
    headers: { 'x-goog-api-key': key },
    payload: text,
    muteHttpExceptions: true,
  });
  var code = res.getResponseCode();
  var data = {};
  try { data = JSON.parse(res.getContentText()); } catch (err) {}
  if (code !== 200) {
    var msg = (data.error && data.error.message) || ('Gemini returned ' + code);
    var kind = code === 429 ? 'quota' : code === 503 ? 'ai-busy' : (code === 400 || code === 403) && /key/i.test(msg) ? 'bad-key' : 'ai-error';
    return { ok: false, error: kind, message: String(msg).replace(key, '***').slice(0, 300) };
  }
  var cand = data.candidates && data.candidates[0];
  var out = cand && cand.content && Array.isArray(cand.content.parts)
    ? cand.content.parts.map(function (p) { return p.text || ''; }).join('')
    : '';
  // A long answer that hit the token limit is unusable (half a JSON plan): say so instead of passing it on.
  if (cand && cand.finishReason === 'MAX_TOKENS') return { ok: false, error: 'ai-cut-off', message: 'The AI\'s answer was too long and got cut off. Try again, or ask for fewer days.' };
  if (!out) return { ok: false, error: 'ai-empty', message: 'Gemini returned no answer' + (cand && cand.finishReason ? ' (' + cand.finishReason + ')' : '') + '.' };
  return { ok: true, text: out };
}

/**
 * The same request through OpenRouter (openrouter.ai), in its OpenAI-style format. Only text turns and the system
 * message are sent, as for Gemini. With a schema, OpenRouter is asked to route only to providers that can return
 * JSON in that shape.
 */
function openRouter_(req, contents, key, model) {
  var messages = [];
  if (typeof req.system === 'string' && req.system) messages.push({ role: 'system', content: req.system.slice(0, 20000) });
  contents.forEach(function (c) { messages.push({ role: c.role === 'model' ? 'assistant' : 'user', content: c.parts[0].text }); });
  var payload = { model: model, messages: messages, max_tokens: MAX_OUTPUT_TOKENS };
  if (typeof req.temperature === 'number') payload.temperature = Math.max(0, Math.min(2, req.temperature));
  if (req.schema && typeof req.schema === 'object') {
    payload.response_format = { type: 'json_schema', json_schema: { name: 'answer', strict: false, schema: jsonSchema_(req.schema, 0) } };
    payload.provider = { require_parameters: true };
  }
  var text = JSON.stringify(payload);
  if (text.length > MAX_REQUEST_CHARS) return { ok: false, error: 'too-large' };

  var res = UrlFetchApp.fetch('https://openrouter.ai/api/v1/chat/completions', {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + key, 'HTTP-Referer': APP_ORIGIN, 'X-Title': 'IronPulse' },
    payload: text,
    muteHttpExceptions: true,
  });
  var code = res.getResponseCode();
  var data = {};
  try { data = JSON.parse(res.getContentText()); } catch (err) {}
  var fail = data && data.error;
  if (code !== 200 || fail) {
    var msg = String((fail && fail.message) || ('OpenRouter returned ' + code)).split(key).join('***').slice(0, 300);
    var status = code !== 200 ? code : Number(fail && fail.code) || 0;
    var kind = status === 401 ? 'bad-key' : status === 402 ? 'no-credits' : status === 429 ? 'quota' : status === 502 || status === 503 ? 'ai-busy' : 'ai-error';
    return { ok: false, error: kind, message: msg };
  }
  var choice = data.choices && data.choices[0];
  var out = choice && choice.message && typeof choice.message.content === 'string' ? choice.message.content : '';
  if (choice && choice.finish_reason === 'length') return { ok: false, error: 'ai-cut-off', message: 'The AI\'s answer was too long and got cut off. Try again, or ask for fewer days.' };
  // Some models wrap JSON in a code fence even when asked not to.
  var fenced = /^\s*```(?:json)?\s*([\s\S]*?)\s*```\s*$/.exec(out);
  if (fenced) out = fenced[1];
  if (!out) return { ok: false, error: 'ai-empty', message: 'OpenRouter returned no answer' + (choice && choice.finish_reason ? ' (' + choice.finish_reason + ')' : '') + '.' };
  return { ok: true, text: out };
}

/** Gemini's schema format (type names in capitals) as standard JSON Schema, for OpenRouter. */
function jsonSchema_(s, depth) {
  if (!s || typeof s !== 'object' || depth > 12) return {};
  var out = {};
  if (typeof s.type === 'string') out.type = s.type.toLowerCase();
  if (typeof s.description === 'string') out.description = s.description;
  if (Array.isArray(s.required)) out.required = s.required.filter(function (r) { return typeof r === 'string'; });
  if (Array.isArray(s['enum'])) out['enum'] = s['enum'];
  if (s.items) out.items = jsonSchema_(s.items, depth + 1);
  if (s.properties && typeof s.properties === 'object') {
    out.properties = {};
    Object.keys(s.properties).forEach(function (k) { out.properties[k] = jsonSchema_(s.properties[k], depth + 1); });
  }
  return out;
}
