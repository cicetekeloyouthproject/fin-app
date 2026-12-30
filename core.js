/* ===== CYP FIN: the rules of the shared database =====
   The same text runs in three places: inside the Google script (Code.gs), inside the app
   (to show a change at once and to work on one phone without a database), and in the tests.
   It never talks to Google directly: everything it needs comes through "store". */
/* the nature the reviewer gives a request: Normal is shown as Routine; Emergency added for Clement, 1/12 */
var FIN_NATURES = ['Normal', 'Exceptional', 'Emergency'];
var FIN_STATUSES = ['Review', 'Waiting', 'To revise', 'Approved', 'Next week', 'Not approved', 'Paid', 'Cancelled'];
var FIN_ROLES = ['head', 'director', 'accountant', 'viewer', 'vouchers'];
var FIN_TZ_MINUTES = 120; /* Zambia, UTC+2 */
/* departments that ask but are not a section of the budget. The part says who reviews: S social (the Administrator), C commercial */
var FIN_DEPTS = [['TRA', 'Transport', 'S'], ['MEW', 'Mechanics workshop', 'S'], ['MNT', 'Maintenance', 'S'], ['HRS', 'Human Resources', 'S'], ['MCP', 'Mary Christine', 'S'], ['HFH', 'Holy Family', 'S'],
  /* beta 1.31: the other projects of APG23 in Ndola and Mansa (Vadia, 9/12; Elisabeth: all of the association but Rainbow). They use the social account until Mauro says otherwise.
     beta 1.57.1 (Mauro, 28/12): eight of them are out of the app for now: without 'old' they are back */
  ['HFS', 'Holy Family Special School', 'S'], ['OPP', 'Old People project', 'S', 'old'], ['APS', 'APJ23 Secretariat', 'S', 'old'], ['APA', 'APJ23 Administration', 'S', 'old'], ['DCL', 'Daisy Clement', 'S', 'old'], ['FAT', 'Fatima Home', 'S', 'old'], ['ABN', 'ABA Ndola', 'S', 'old'], ['ABM', 'ABA Mansa', 'S', 'old'], ['KBT', 'Kantu Bantungwa', 'S', 'old'],
  ['GIG', 'Gigi Bonta', 'C'], ['AGR', 'Agriculture', 'C'], ['IGA', 'IGA', 'C'], ['MML', 'Mealie Meal', 'C'], ['PIG', 'Piggery', 'C'],
  /* the two departments of before the accounts: the requests already made keep them, nobody chooses them for a new one */
  ['ELE', 'Electrical works', 'C', 'old'], ['CPP', 'Carpentry production', 'C', 'old']];
/* the bank accounts read on the statements every Monday (Chiwele, 1/12): one for the social part, five for the commercial one.
   Each department pays from one account; the commercial departments are the accounts themselves. */
var FIN_ACCTS = [['SOC', 'Social', 'S'], ['AGR', 'Agriculture', 'C'], ['GIG', 'Gigi Bonta', 'C'], ['IGA', 'IGA', 'C'], ['MML', 'Mealie Meal', 'C'], ['PIG', 'Piggery', 'C']];
var FIN_ACCT_OF = { ELE: 'IGA', CPP: 'IGA' };
/* beta 1.42 (Chiwele, 21/12): more account lines, social or commercial, added in the app (settings.acctLines); FIN_ACCTS holds them after finAcctsLoad */
var FIN_ACCTS0 = FIN_ACCTS.slice();
function finAcctsLoad(s) {
  finDeptsLoad(s);
  FIN_ACCTS.length = 0; for (var i = 0; i < FIN_ACCTS0.length; i++) FIN_ACCTS.push(FIN_ACCTS0[i]);
  ((s && s.newDepts) || []).forEach(function (x) { if (!x.off && x.part === 'C') FIN_ACCTS.push([x.code, x.name, 'C']); });
  var L = s && s.acctLines; if (L && L.length) for (var j = 0; j < L.length; j++) if (L[j] && L[j].id && L[j].name && !L[j].off) FIN_ACCTS.push([L[j].id, L[j].name, L[j].part === 'C' ? 'C' : 'S']);
  return FIN_ACCTS;
}
/* beta 1.52 (Ana, 24/12): departments added in the app (settings.newDepts); a commercial one has its own account line */
var FIN_DEPTS0 = null, FIN_EDU0 = null, FIN_COM0 = null;
function finDeptsLoad(s) {
  if (!FIN_DEPTS0) { FIN_DEPTS0 = FIN_DEPTS.slice(); FIN_EDU0 = FIN_EDU.slice(); FIN_COM0 = FIN_COM_CODES.slice(); }
  var put = function (L, L0) { L.length = 0; for (var i = 0; i < L0.length; i++) L.push(L0[i]); };
  put(FIN_DEPTS, FIN_DEPTS0); put(FIN_EDU, FIN_EDU0); put(FIN_COM_CODES, FIN_COM0);
  ((s && s.newDepts) || []).forEach(function (x) { if (x.off) return; FIN_DEPTS.push([x.code, x.name, x.part === 'C' ? 'C' : 'S']); if (x.part === 'C') FIN_COM_CODES.push(x.code); else if (x.edu) FIN_EDU.push(x.code); });
}
function finAcctName(id) { for (var i = 0; i < FIN_ACCTS.length; i++) if (FIN_ACCTS[i][0] === id) return FIN_ACCTS[i][1]; return id; }
function finIsAcct(id) { for (var i = 0; i < FIN_ACCTS.length; i++) if (FIN_ACCTS[i][0] === id) return true; return false; }
function finOldDept(code) { for (var i = 0; i < FIN_DEPTS.length; i++) if (FIN_DEPTS[i][0] === code) return FIN_DEPTS[i][3] === 'old'; return false; }
/* the account a department pays from: the social part has one account, the commercial part one for each activity */
function finAcct(code) { if (finPart(code) !== 'C') return 'SOC'; var a = FIN_ACCT_OF[String(code)]; return a || (finIsAcct(String(code)) ? String(code) : 'SOC'); }
/* where the balances of an account are kept: the social account is the cash counted of before, kept as it was */
function finAcctList(s, id) { if (id === 'SOC') return s.cash || (s.cash = []); if (!s.bank) s.bank = {}; return s.bank[id] || (s.bank[id] = []); }
function finPart(code) { for (var i = 0; i < FIN_DEPTS.length; i++) if (FIN_DEPTS[i][0] === code) return FIN_DEPTS[i][2]; return 'S'; }
/* a request is reviewed before the Director sees it: the reviewer gives it its budget lines */
function finReviewOn(s) { return !s || s.review !== false; }
function finRevParts(u) { var p = (u.reviews || []).slice(); if (u.role === 'accountant' && !p.length) p.push('C'); return p; }
/* the education departments (centres, skills, sport, family, school): the Head of Department (part E) reviews them first,
   then the social reviewer, then the Director (Mauro, 25/11) */
var FIN_EDU = ['LUI', 'NKW', 'CSC', 'MIN', 'UCC', 'FAM', 'SCH', 'MEC', 'COM', 'CAR', 'SKA', 'TEN', 'FOO', 'BAS', 'GOL'];
/* beta 1.45 (Mauro, 21/12 16:35): the farm Agriculture takes the code AGR, Skills Agriculture becomes SKA. finCodeMove changes the
   old codes everywhere in the records, once (settings.codeV2), and in what an older app still sends */
var FIN_CODE_MOVE = { AGR: 'SKA', FRM: 'AGR' };
function finCodeStr(s) { if (FIN_CODE_MOVE[s]) return FIN_CODE_MOVE[s]; var m = /^(AGR|FRM)-(N?\d{1,3})$/.exec(s); return m ? FIN_CODE_MOVE[m[1]] + '-' + m[2] : s; }
function finCodeMove(x) {
  if (typeof x === 'string') return finCodeStr(x);
  if (Array.isArray(x)) { for (var i = 0; i < x.length; i++) x[i] = finCodeMove(x[i]); return x; }
  if (x && typeof x === 'object') { var ks = Object.keys(x), o = {}, k; for (var j = 0; j < ks.length; j++) { k = ks[j]; o[finCodeStr(k)] = finCodeMove(x[k]); delete x[k]; } for (k in o) x[k] = o[k]; }
  return x;
}
function finEdu(code) { return FIN_EDU.indexOf(String(code)) >= 0; }
/* the reviewer who sends the department's requests to the Director */
function finFinal(u, code) { return finRevParts(u).indexOf(finPart(code)) >= 0; }
/* reviews the department at one of the two steps, or the department is sent straight to this reviewer */
function finReviews(u, code) { return finFinal(u, code) || (finRevParts(u).indexOf('E') >= 0 && finEdu(code)) || (u.revDepts || []).indexOf(String(code)) >= 0; }
/* the reviewer a department is sent to, set on the reviewer's profile (Mauro, 1/12): one reviewer for each department */
function finAssigned(users, code, exceptId) {
  for (var i = 0; i < users.length; i++) { var x = users[i]; if (x.active !== false && !x.deleted && x.id !== exceptId && finRevParts(x).length && (x.revDepts || []).indexOf(String(code)) >= 0) return x; }
  return null;
}
/* can review this request now: the stage names the part whose reviewer has it (E education, S social, C commercial);
   requests saved before the stages go to the reviewer of the department's part */
/* beta 1.44 (Mauro, 21/12): who asks chooses the reviewer. Education goes first to an education reviewer (Clement, Vadia); a reviewer
   who is not a finance reviewer passes the request on; only a finance reviewer (Mulenga, Chiwele) sends it to the Director */
function finIsRev(u) { return !!u && u.active !== false && !u.deleted && u.role === 'accountant'; }
function finIsFin(u) { var p = finRevParts(u); return p.indexOf('S') >= 0 || p.indexOf('C') >= 0; }
function finIsEduRev(u) { return finRevParts(u).indexOf('E') >= 0; }
/* beta 1.47 (Mauro, 23/12): Chiwele reviews nothing of the social part. A reviewer with only the commercial tick is offered for the
   commercial departments only; a reviewer with no tick reviews what is sent to him, as before */
function finTakes(x, code) { var p = x.reviews || []; return !(p.indexOf('S') >= 0 || p.indexOf('C') >= 0 || p.indexOf('E') >= 0) || p.indexOf('S') >= 0 || (finPart(code) === 'C' && p.indexOf('C') >= 0) || (finEdu(code) && p.indexOf('E') >= 0); }
function finRevChoices(users, asker, code) { return (users || []).filter(function (x) { return finIsRev(x) && x.id !== asker.id && (finEdu(code) && !finIsEduRev(asker) ? finIsEduRev(x) : finTakes(x, code)); }); }
function finRevStage(x, code) { var p = finRevParts(x); if (finEdu(code) && p.indexOf('E') >= 0) return 'E'; if (p.indexOf(finPart(code)) >= 0) return finPart(code); return p.indexOf('S') >= 0 ? 'S' : p.indexOf('C') >= 0 ? 'C' : 'R'; }
/* the Director decides; who has the tick decides the commercial requests too when he is away, never one he asked or reviewed (Mauro, 21/12) */
/* beta 1.51: who writes the plan of the month: the Director, the administrator and who reviews the department */
function finMonthWrites(u, code) {
  if (u.role === 'director' || u.admin) return true; if (u.role !== 'accountant') return false;
  var p = finRevParts(u); return p.indexOf(finPart(code)) >= 0 || (p.indexOf('E') >= 0 && finEdu(code));
}
function finCanDecide(u, r) { if (u.role === 'director') return true; return Array.isArray(u.depDir) && u.depDir.indexOf(r.section) >= 0 && finIsRev(u) && finPart(r.section) === 'C' && r.by !== u.id && r.revBy !== u.name && !(r.checkBy && r.checkBy.by === u.name); }
/* the share of a request on an account: each item can be taken from its own account (Chiwele, 21/12) */
function finSetPay(r, p) { if ((p === 'bank' || p === 'cash') && p !== r.pay) { var was = r.pay || 'bank'; r.pay = p; if (p === 'cash') r.friday = false; return 'from ' + was + ' to ' + p; } return ''; }
/* a budget line added in the review (Chiwele, 21/12): at K 0 in the budget of the year, so the request shows over the line; the amount is written in Budget */
/* beta 1.61 (Mauro, 29/12): why an expense is not in the budget, one tap; it can stay empty */
var FIN_CAUSES = [['missing', 'No line fits'], ['oneoff', 'One-off'], ['unsure', 'I don\u2019t know which line']];
function finCause(x) { return FIN_CAUSES.some(function (c) { return c[0] === x; }) ? String(x) : ''; }
/* the yearly amount written with a new line; 0 when it is not written */
function finLineAmt(x) { var n = Math.round(Number(x) * 100) / 100; return n > 0 && n <= 1e9 ? n : 0; }
/* amt: the amount of the year, only from a finance reviewer. A line that is already there keeps its own, unless it was added in this same step without one */
function finAddLine(s, sec, name, u, r, at, amt) {
  amt = finLineAdds(u) ? finLineAmt(amt) : 0;
  var ask = amt && finBudAsks(s, at) ? amt : 0; if (ask) amt = 0;
  var c0 = finAddLine0(s, sec, name, u, r, at, amt);
  if (c0 && ask) {
    /* an amount of zero asked again for a line that is already there changes nothing; only the first time, on a line added in this same step */
    var a0 = (s.lineAdds || []).filter(function (a) { return a.code === c0 && a.year === finYear(s); })[0], mid = 'nl-' + finYear(s) + '-' + c0;
    if (a0 && a0.at === at && !finFind(s.budMoves || [], mid)) finBudPush(s, { id: mid, from: '', fromName: '', fromSec: '', to: c0, toName: a0.name, toSec: sec, amount: ask, why: 'New budget line' + (r && r.no ? ', from request ' + r.no : ''), isNew: true }, u, at);
  }
  return c0;
}
function finAddLine0(s, sec, name, u, r, at, amt) {
  var y = finYear(s), b = s.budgets && s.budgets[y], adds = (s.lineAdds || []).filter(function (a) { return a.sec === sec && a.year === y; }); if (!name) return '';
  var was = adds.filter(function (a) { return a.name.toLowerCase() === name.toLowerCase(); })[0];
  if (was && amt && was.at === at && !was.total) { was.total = amt; if (was.inBudget) (b ? b.sections : []).forEach(function (x) { x.lines.forEach(function (l) { if (l[0] === was.code) l[5] = amt; }); }); }
  if (was) return was.code;
  var sc = null; if (b) (b.sections || []).forEach(function (x) { if (x.code === sec) sc = x; });
  if (!sc) {
    /* no budget written in the app for this department: the line is kept apart, with a code of its own (the budget of the file is not here) */
    if (adds.length >= 99) return '';
    var c2 = sec + '-N' + (adds.length + 1 < 10 ? '0' : '') + (adds.length + 1);
    if (!s.lineAdds) s.lineAdds = []; s.lineAdds.push({ code: c2, name: name, sec: sec, year: y, by: u.name, at: at, req: r.no }); if (amt) s.lineAdds[s.lineAdds.length - 1].total = amt;
    return c2;
  }
  var same = sc.lines.filter(function (l) { return String(l[1]).toLowerCase() === name.toLowerCase(); })[0]; if (same) return same[0];
  var pre = sc.lines.length ? String(sc.lines[0][0]).split('-')[0] : sec, n = 0;
  sc.lines.forEach(function (l) { var m = String(l[0]).split('-'); if (m[0] === pre) n = Math.max(n, Number(m[1]) || 0); });
  if (n >= 999) return '';
  var code = pre + '-' + (n + 1 < 10 ? '0' : '') + (n + 1);
  sc.lines.push([code, name, 0, 0, 0, amt]);
  if (!s.lineAdds) s.lineAdds = []; s.lineAdds.push({ code: code, name: name, sec: sec, year: y, by: u.name, at: at, req: r.no, inBudget: true }); if (amt) s.lineAdds[s.lineAdds.length - 1].total = amt;
  return code;
}
/* beta 1.60 (Mauro, 29/12): a finance reviewer (Mulenga, Chiwele) can always add a budget line, for every department */
function finLineAdds(u) { return !!u && u.role === 'accountant' && finIsFin(u); }
/* beta 1.62 (Mauro, 29/12): changes of the budget during the year. A finance reviewer asks, the Director decides, and the budget changes only then.
   s.budStart[year] = the budget at the start of the year, kept as it was: { at, by, lines: [[line, name, amount, department]] }
   s.budMoves = [{ id, year, from, to, amount, why ... , status: Waiting, Approved, Not approved or Cancelled }]; from '' = extra money.
   fromIn, toIn: the amount is already in the budget written after the approval */
function finBudAsks(s, at) { var y = finYear(s); return !!(s.budStart && s.budStart[y]) || finToday(at) >= y + '-01-01'; }
function finBudPush(s, m, u, at) { m.year = finYear(s); m.by = u.id; m.byName = u.name; m.at = at; m.status = 'Waiting'; if (!s.budMoves) s.budMoves = []; s.budMoves.push(m); return m; }
/* a budget written again has the approved changes in its figures already. has(line, department): what was written */
function finBudIn(s, y, has) {
  (s.budMoves || []).forEach(function (m) { if (m.year !== y || m.status !== 'Approved') return; if (m.from && has(m.from, m.fromSec)) m.fromIn = true; if (has(m.to, m.toSec)) m.toIn = true; });
}
/* a request never stops because a budget line is missing: what has no line is Not in the budget */
function finNoLine(items) { (items || []).forEach(function (it) { if (!it.line) { it.line = 'none'; it.lineName = 'Not in the budget'; } }); }
/* the budget lines written as "new:" and a name in a request are added now, and the request takes their codes. It gives what was added */
function finNewLines(s, u, r, at) {
  var out = [], hit = false;
  (r.items || [r]).forEach(function (it) {
    var amt = it.newTotal; delete it.newTotal;
    if (String(it.line).indexOf('new:') !== 0) return; hit = true;
    var n = finText(String(it.line).slice(4), 120), k = (s.lineAdds || []).length, c = finLineAdds(u) ? finAddLine(s, r.section, n, u, r, at, amt) : '';
    if (c) { it.line = c; it.lineName = n; if ((s.lineAdds || []).length > k) out.push(c + ' ' + n + (finLineAmt(amt) ? ', K' + finLineAmt(amt) + ' a year' : '')); } else { it.line = 'none'; it.lineName = 'Not in the budget'; }
  });
  if (hit && r.items && r.line) { var o = {}; finItemLine({ items: r.items }, o); r.line = o.line; r.lineName = o.lineName; }
  return out;
}
/* beta 1.58 (Ana, 28/12): the salaries are paid from the salaries account, whatever department asks them; without that account, from the one of the department */
function finSalAcct() { for (var i = 0; i < FIN_ACCTS.length; i++) if (/^AC/.test(FIN_ACCTS[i][0]) && /\bsalar(y|ies)\b/i.test(FIN_ACCTS[i][1])) return FIN_ACCTS[i][0]; return ''; }
function finReqAcct(q) { return (q.salary && finSalAcct()) || finAcct(q.section); }
/* beta 1.64 (Mauro, 30/12): one expense can be paid by two accounts (Gigi Bonta has two). On an item, or on a request without items:
   acct = the one account that pays it, when it is not the usual one; accts = [{ a: account, k: amount }, { ... }] when two accounts share it.
   The amounts are a proportion: they still hold when the Director approves less or the exchange rate changes */
function finAcctSet(o, x, base, amt) {
  delete o.acct; delete o.accts; x = x || {};
  var L = Array.isArray(x.accts) ? x.accts : [], R = function (n) { return Math.round(n * 100) / 100; };
  if (L.length) {
    var a = String((L[0] || {}).a || ''), b = String((L[1] || {}).a || ''), k = Number((L[0] || {}).k), k2 = Number((L[1] || {}).k);
    if (L.length !== 2 || a === b || !finIsAcct(a) || !finIsAcct(b) || !(k > 0) || !(k2 > 0) || !isFinite(k + k2)) return false;
    if (amt > 0) { k = R(amt * k / (k + k2)); k2 = R(amt - k); if (!(k > 0) || !(k2 > 0)) return false; }
    o.accts = [{ a: a, k: k }, { a: b, k: k2 }];
  } else if (x.acct && String(x.acct) !== base && finIsAcct(String(x.acct))) o.acct = String(x.acct);
  return true;
}
/* the accounts a finance reviewer wrote in a request, item by item; from anyone else they are not read */
function finAcctsIn(u, r, list) {
  if (r.month) return true; var ok = finLineAdds(u) && finTakes(u, r.section), base = finReqAcct(r);
  return (r.items || [r]).every(function (it, i) { return finAcctSet(it, ok ? (list || [])[i] : null, base, it.amount); });
}
function finHasAccts(q) { return (q.items || [q]).some(function (it) { return !!it.acct || !!it.accts; }); }
/* the accounts that pay a request and how much each one pays of amt (all of it when it is not given). The last one takes the rounding */
function finReqAccts(q, amt) {
  var base = finReqAcct(q), A = amt == null ? q.amount : amt, m = {}, o = [], tot = 0, run = 0;
  var add = function (a, k) { if (!(k > 0)) return; if (!(a in m)) { m[a] = 0; o.push(a); } m[a] += k; tot += k; };
  (q.items || [q]).forEach(function (it) {
    var x = Number(it.amount) || 0; if (!it.accts) return add(it.acct || base, x);
    var s = it.accts[0].k + it.accts[1].k; it.accts.forEach(function (y) { add(y.a, x * y.k / s); });
  });
  if (!o.length) return [{ a: base, k: A }];
  return o.map(function (a, i) { var k = i < o.length - 1 ? Math.round(A * m[a] / tot * 100) / 100 : Math.round((A - run) * 100) / 100; run += k; return { a: a, k: k }; });
}
function finReqShare(q, acct) {
  if (!finHasAccts(q)) return finReqAcct(q) === acct ? 1 : 0;
  var x = finReqAccts(q, 1e8).filter(function (y) { return y.a === acct; })[0]; return x ? x.k / 1e8 : 0;
}
/* beta 1.46 (Ana, 22/12): a payment on a voucher comes out of the bank account written on the voucher, also when the request is of another
   department (chicken feed of Agriculture paid from Piggery). Without a voucher, or without its account: the account of the department */
function finVBank(db, id) { var v = id ? finFind(db.vouchers || [], id) : null; return v && !v.cancelled && v.bank ? v.bank : ''; }
function finPayShare(db, q, p, acct) { var b = finVBank(db, p.v); return b ? (b === acct ? 1 : 0) : finReqShare(q, acct); }
function finOwedOn(db, q, acct) {
  if (q.status !== 'Approved' || q.closed) return 0;
  var rest = Math.max(0, q.amount - finPaid(q)), out = 0;
  if (q.voucherId) finVParts(db, q.id).forEach(function (x) { if (!x.v.bank) return; var l = Math.min(rest, Math.max(0, x.amount - finGivenOn(db, q, x.v))); rest -= l; if (x.v.bank === acct) out += l; });
  if (!(rest > 0) || !finHasAccts(q)) return out + rest * finReqShare(q, acct);
  /* what is not on a voucher is owed by the account that still has to pay its part */
  var L = finAcctLeft(db, q), t = L.reduce(function (n, x) { return n + x.k; }, 0), me = L.filter(function (x) { return x.a === acct; })[0];
  return out + rest * (t > 0 ? (me ? me.k / t : 0) : finReqShare(q, acct));
}
/* what each account of a request has not paid yet and has not on a voucher; skip: the voucher being written */
function finAcctLeft(db, q, skip) {
  var P = finVParts(db, q.id, skip);
  return finReqAccts(q, finFull(q)).map(function (x) {
    var k = x.k; P.forEach(function (y) { if (y.v.bank === x.a) k -= Math.max(y.amount, finGivenOn(db, q, y.v)); else if (!y.v.bank) k -= y.amount * finReqShare(q, x.a); });
    if (!P.length && q.status !== 'Paid') k -= finPaid(q) * finReqShare(q, x.a);
    return { a: x.a, k: Math.max(0, Math.round(k * 100) / 100) };
  });
}
/* beta 1.55 (Ana, 28/12): a request can wait for more than one reviewer by name (r.tos): the first who reviews it sends it on */
function finNamed(r) { return r.to ? [r.to] : r.tos || []; }
/* has this request at its step: by name, or because the step is of his part */
function finAtStep(u, r, any) { return finNamed(r).indexOf(u.id) >= 0 || (r.stage ? finRevParts(u).indexOf(r.stage) >= 0 : any ? finReviews(u, r.section) : finFinal(u, r.section)); }
/* beta 1.63: another reviewer takes a review over when the one who has it is away: a finance reviewer of the department, or, in the first
   review, the other education reviewer. Never one's own request; Chiwele never a social one */
function finCanTake(u, r) { return r.status === 'Review' && !!r.items && r.by !== u.id && finIsRev(u) && !finCanRev(u, r) && (r.stage === 'E' ? finIsEduRev(u) : finIsFin(u) && finTakesReq(u, r)); }
function finCanRev(u, r) { if (r.by === u.id) return false; if (finNamed(r).length) return finNamed(r).indexOf(u.id) >= 0; if (r.stage) return finRevParts(u).indexOf(r.stage) >= 0; return finFinal(u, r.section); }
/* who reviews a new request (Mauro, 25/11). Nobody reviews his own request: Mulenga's requests go to Chiwele, Chiwele's to
   Mulenga, the education reviewer's to the social reviewer. Then the department goes to the reviewer it is set on (Mauro, 1/12).
   A department set on nobody goes to the reviewer set on the requester (Social, Commercial, Education), or else by department:
   education departments to the education reviewer, the others to their part.
   Education is reviewed in two steps: the education reviewer, then the social reviewer. '' = nobody: the old rule */
/* beta 1.40 (Mauro, 20/12): every request goes to the social reviewer (Mulenga), the commercial ones too; his own go to the
   commercial reviewer (Chiwele), who reviews nothing else */
/* beta 1.63 (Mauro, 29/12): Mulenga reviews every request except Agriculture, Mealie Meal, Piggery, IGA, the salaries, the taxes and Italian
   Ice Cream Limited: those are of the reviewer of the commercial part only (Chiwele). What Mulenga asks goes straight to the Directors, unless
   it is commercial and of Chiwele's list; what Chiwele asks of his own list goes straight to the Directors */
var FIN_COM_LIST = ['AGR', 'MML', 'PIG', 'IGA'];
function finComOnly(users, exceptId) { return (users || []).filter(function (x) { var p = finRevParts(x); return finIsRev(x) && x.id !== exceptId && p.indexOf('C') >= 0 && p.indexOf('S') < 0; }); }
/* a department of the commercial reviewer: ticked for him in Settings, or set on his profile; with nothing set, the four of the list */
function finComDept(users, code, s) {
  if (finPart(code) !== 'C') return false;
  var only = finComOnly(users, '').map(function (x) { return x.id; }), m = s && s.revMap && s.revMap[code], t = m ? finTickIds(m.F).filter(function (id) { return finIsRev(finFind(users, id)); }) : [];
  if (t.length) return t.every(function (id) { return only.indexOf(id) >= 0; });
  var a = finAssigned(users, code, ''); return a ? only.indexOf(a.id) >= 0 : FIN_COM_LIST.indexOf(String(code)) >= 0;
}
/* salaries, taxes and Italian Ice Cream, read from the words of the request; a price that includes the VAT is not a tax to pay, nor is the road tax */
function finKindText(t, code) {
  t = String(t || '').toLowerCase().replace(/\b(road|carbon)\s+tax(es)?\b/g, ' ').replace(/\btax\s+invoices?\b/g, ' ')
    .replace(/\b(vat|tax(es)?)\s*(incl|excl)[a-z]*/g, ' ').replace(/\b(incl|excl)[a-z.]*\s*(of\s+)?(the\s+)?(\d+\s*%\s*)?(vat|tax(es)?)\b/g, ' ').replace(/(\b(plus|with|without)|\+)\s*(\d+\s*%\s*)?(vat|tax(es)?)\b/g, ' ');
  if (/\b(salary|salaries|wages?|payroll|napsa|nhima|paye|vat|tax|taxes|skills (development )?levy|workers.{0,2} compensation)\b/.test(t)) return true;
  if (/\bitalian\s+ice[\s-]?cream/.test(t)) return true;
  return /\bquarterly\b/.test(t) && (finPart(code) === 'C' || /\b(return|returns|provisional)\b/.test(t));
}
function finKind(r, code) {
  code = code || r.section; if (r.salary) return true;
  return [r.what, r.lineName, r.forAct && r.forAct.n].concat([].concat.apply([], (r.items || []).map(function (i) { return [i.what, i.lineName]; }))).some(function (t) { return finKindText(t, code); });
}
/* can review this request: the department, or its kind (Chiwele has the salaries and the taxes of the social part too) */
function finTakesReq(x, r) { return finTakes(x, r.section) || (finIsRev(x) && finIsFin(x) && finKind(r)); }
/* who asks is a finance reviewer and nobody has to review it: it goes straight to the Directors */
function finStraight(users, u, code, kind, s) { return !!code && (finFinal(u, code) || (finIsRev(u) && finIsFin(u) && (!!kind || finComDept(users, code, s)))) && !finRoute(users, u, code, kind, s); }
function finRoute(users, u, code, kind, s) {
  var pp = finRevParts(u), isS = pp.indexOf('S') >= 0, isC = pp.indexOf('C') >= 0, com = finComOnly(users, u.id), mine = !!kind || finComDept(users, code, s);
  if (isS && isC) return finPart(code) === 'C' && mine && com.length ? 'C' : '';
  if (isS && finPart(code) !== 'C') return '';      /* his own social requests never go to the commercial reviewer, whatever is ticked for him in People */
  if (isC && mine) return '';
  var w = finRoute0(users, u, code);
  if (w && w !== 'E' && mine && com.length) return 'C';
  if (w !== 'C' || finRevParts(u).indexOf('S') >= 0) return w;
  /* beta 1.47: a commercial department set on a reviewer of the commercial part only (Chiwele) stays with him */
  var a = finAssigned(users, code, u.id), ap = a ? finRevParts(a) : [];
  if (finPart(code) === 'C' && ap.indexOf('C') >= 0 && ap.indexOf('S') < 0) return 'C';
  for (var i = 0; i < users.length; i++) { var x = users[i]; if (x.active !== false && !x.deleted && x.id !== u.id && finRevParts(x).indexOf('S') >= 0) return 'S'; }
  return w;
}
function finRoute0(users, u, code) {
  var p = finRevParts(u), has = function (part) { for (var i = 0; i < users.length; i++) { var x = users[i]; if (x.active !== false && x.id !== u.id && finRevParts(x).indexOf(part) >= 0) return true; } return false; };
  var s = p.indexOf('S') >= 0, c = p.indexOf('C') >= 0;
  if (s || c) return has(s ? 'C' : 'S') ? (s ? 'C' : 'S') : '';
  if (p.indexOf('E') >= 0) return has('S') ? 'S' : '';
  var a = finAssigned(users, code, u.id);
  if (a) { var ap = finRevParts(a), nat = finEdu(code) ? 'E' : finPart(code); return ap.indexOf(nat) >= 0 ? nat : ap[0]; }
  var w = ['S', 'C', 'E'].indexOf(u.revBy) >= 0 ? u.revBy : finEdu(code) ? 'E' : finPart(code);
  if (w === 'E' && !has('E')) w = 'S';
  return has(w) ? w : '';
}
/* beta 1.40 (Mauro, 20/12): the commercial departments buy every week, the notice rule is for the social part only */
function finNotice(s, code) { return finPart(code) === 'C' ? 0 : s.noticeDays; }
/* beta 1.40 (Mauro, 20/12): other currencies. The prices are written in the currency, the app keeps Kwacha at a rate; the reviewer writes the rate of the day */
var FIN_CURS = [['ZAR', 'South African rand', 'R'], ['USD', 'US dollar', '$'], ['EUR', 'Euro', '€']];
var FIN_DOCS = 4;
function finQuotes(q) { return (q.quoteFile ? [q.quoteFile] : []).concat(q.quoteMore || []); }
/* beta 1.58 (Mauro, 28/12): the rate of the day, read once a day by the Google sheet (settings.fxDay: on = the day, k = Kwacha for 1 of each currency) */
function finDayRate(s, c) { var f = (s || {}).fxDay; return f && f.k && Number(f.k[c]) > 0 ? { k: Number(f.k[c]), on: f.on } : null; }
function finCur(c) { for (var i = 0; i < FIN_CURS.length; i++) if (FIN_CURS[i][0] === c) return FIN_CURS[i]; return null; }
/* the Kwacha of a request in another currency at a new rate: every amount times k, the total is the sum of the items */
function finScale(r, k) {
  var R = function (x) { return Math.round(x * 100) / 100; };
  if (r.items) { var sm = 0; r.items.forEach(function (it) { if (it.price != null) { it.price = R(it.price * k); it.amount = R((it.qty == null ? 1 : it.qty) * it.price); } else it.amount = R(it.amount * k); sm += it.amount; }); r.amount = R(sm); }
  else r.amount = R(r.amount * k);
  if (r.food) r.food.price = R(r.food.price * k);
  if (r.parts) { var ps = 0; r.parts.forEach(function (x, i) { x.amount = i < r.parts.length - 1 ? R(x.amount * k) : R(r.amount - ps); ps += x.amount; }); }
}
/* beta 1.52 (Ana, 24/12): who reviews what, ticked in Settings: settings.revMap[department] = {E, F, acts: {part or budget line: {E, F}}}.
   E is the first review, of the education reviewers, F the review of the finance. A tick on a line wins over its part, the part over the department.
   beta 1.55 (Ana, 28/12): every reviewer has a box on every line, and a step can have more than one: E and F are an id, or a list of ids */
function finTickOk(x, code, step) { return finIsRev(x) && (step === 'E' ? finIsEduRev(x) : finIsFin(x)); }
function finTickIds(v) { return Array.isArray(v) ? v : v ? [v] : []; }
/* own: only the ticks on the part or on the line, not the one of the whole department (salaries and taxes have their reviewer) */
function finTicks(s, users, askId, code, act, step, own) {
  var m = s && s.revMap && s.revMap[code]; if (!m) return [];
  var A = m.acts || {}, L = act ? [A[act.k], A[act.p]] : []; if (!own) L.push(m);
  for (var i = 0; i < L.length; i++) if (L[i]) { var o = finTickIds(L[i][step]).map(function (id) { return finFind(users, id); }).filter(function (x) { return x && x.id !== askId && finTickOk(x, code, step); }); if (o.length) return o; }
  return [];
}
/* a department set on the profile of a reviewer before the ticks: who gets its requests today, as the boxes show it */
function finTickSeed(users, code) {
  if (!finAssigned(users, code, '')) return {};
  var w = finRoute(users, { id: '', reviews: [], revBy: '' }, code), o = {}, l = users.filter(function (x) { return finIsRev(x) && finRevParts(x).indexOf(w) >= 0; }).map(function (x) { return x.id; });
  if (w === 'C' && finComDept(users, code)) l = finComOnly(users, '').map(function (x) { return x.id; });
  if (l.length) o[w === 'E' ? 'E' : 'F'] = l.length === 1 ? l[0] : l; return o;
}
/* where the ticks send a request that waits at a step: the step and the reviewers. A first review ticked on a department outside the
   education comes before the finance too; an education reviewer who asks skips it, as before */
function finTickPlan(s, users, asker, code, act, stage, done1, kind) {
  var e = done1 || finIsEduRev(asker) ? [] : finTicks(s, users, asker.id, code, act, 'E'); if (e.length && stage) return { stage: 'E', who: e };
  return { stage: stage, who: !stage || stage === 'E' ? [] : finTicks(s, users, asker.id, code, act, 'F', kind) };
}
/* the request goes to the reviewers ticked; with no tick it stays with the usual reviewers */
function finTickTo(s, users, r) {
  if (finNamed(r).length || !r.stage) return;
  var P = finTickPlan(s, users, finFind(users, r.by) || { id: r.by, role: '', reviews: [] }, r.section, r.forAct, r.stage, !!r.rev1, finKind(r)), w = P.who;
  /* beta 1.63: what is of the commercial reviewer has his name on it */
  if (!w.length && P.stage !== 'E' && (finKind(r) || finComDept(users, r.section, s))) { w = finComOnly(users, r.by); if (w.length) { if (w.length === 1) r.to = w[0].id; else r.tos = w.map(function (x) { return x.id; }); r.stage = r.rev1 ? 'S' : 'C'; return; } }
  if (!w.length) return;
  if (w.length === 1) r.to = w[0].id; else r.tos = w.map(function (x) { return x.id; });
  r.stage = P.stage === 'E' ? 'E' : !r.rev1 && w.some(function (x) { return finRevParts(x).indexOf(finPart(r.section)) >= 0; }) ? finPart(r.section) : 'S';
}
function finForAct(a) { var k = a && typeof a === 'object' ? finText(a.k, 60) : ''; return k ? { k: k, p: finText(a.p, 60), n: finText(a.n, 120) || k } : null; }
function finOpenLines(items) { for (var i = 0; i < (items || []).length; i++) if (!items[i].line) return true; return false; }

function finNewDb() {
  return { v: 1, rev: 0, seq: 0, users: [], requests: [], deadlines: [], comments: [], vouchers: [],
    settings: { rev: 0, noticeDays: 5, approvalDay: 1, dayV2: true, codeV2: '2026-12-21', codeRev: 0, countFrom: '2026-12-01', weeks: {}, weeksExp: {}, weeksDate: {}, plan: {}, monthly: ['SCH', 'FAM'] }, opIds: [] };
}

/* ---- dates: plain yyyy-mm-dd strings, no time zones inside ---- */
function finIsDate(s) { return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !isNaN(Date.parse(s + 'T00:00:00Z')); }
function finDayNum(s) { return Math.round(Date.parse(s + 'T00:00:00Z') / 86400000); }
function finDayStr(n) { return new Date(n * 86400000).toISOString().slice(0, 10); }
function finAddDays(s, n) { return finDayStr(finDayNum(s) + n); }
function finWeekday(s) { return new Date(Date.parse(s + 'T00:00:00Z')).getUTCDay(); } /* 0 Sunday */
function finToday(nowIso) { return new Date(Date.parse(nowIso) + FIN_TZ_MINUTES * 60000).toISOString().slice(0, 10); }
/* working days after "from", up to and including "to" */
function finWorkDays(from, to) {
  var a = finDayNum(from), b = finDayNum(to), n = 0;
  if (b - a > 800) b = a + 800;
  for (var d = a + 1; d <= b; d++) { var w = (((d + 4) % 7) + 7) % 7; if (w !== 0 && w !== 6) n++; }
  return n;
}
/* the last day on which asking still gives "days" working days of notice */
function finAskBy(needed, days) {
  var d = finDayNum(needed), left = days, guard = 0;
  while (left > 0 && guard < 90) { var w = (((d + 4) % 7) + 7) % 7; if (w !== 0 && w !== 6) left--; d--; guard++; }
  return finDayStr(d);
}
/* the Monday of the week of a day: the name of that week */
function finWeekKey(s) { var w = finWeekday(s); return finAddDays(s, -((w + 6) % 7)); }
function finAddMonth(s) {
  var y = Number(s.slice(0, 4)), m = Number(s.slice(5, 7)), d = Number(s.slice(8, 10));
  m++; if (m > 12) { m = 1; y++; }
  var last = new Date(Date.UTC(y, m, 0)).getUTCDate(); if (d > last) d = last;
  return y + '-' + (m < 10 ? '0' : '') + m + '-' + (d < 10 ? '0' : '') + d;
}

/* ---- people ---- */
/* the money of the project (funding, tranches, cash) goes only to who sees everything (24/11) */
var FIN_FIXED = [['salaries', 'Salaries'], ['statutory', 'NAPSA, PAYE, NHIMA'], ['vat', 'VAT'], ['profit', 'Tax on profit'], ['other', 'Another fixed payment']];
/* beta 1.28 (Mauro, 14/12): the day of the month each fixed payment has to be paid by; Chiwele can change it */
var FIN_FIX_DAY = { salaries: 27, statutory: 10, vat: 15, profit: 15 };
function finFixDay(f) { var d = Number(f && f.day); return d >= 1 && d <= 31 ? d : FIN_FIX_DAY[f && f.kind] || 28; }
var FIN_MONEY_KEYS = ['weeks', 'weeksDate', 'weeksExp', 'monthExp', 'monthEur', 'monthLog', 'tranche', 'cash', 'bank', 'monthSoc', 'deposits', 'fixed', 'fixedPaid', 'closed'];
/* the year of the budget that is open (Mauro, 15/12: January to December; 2027 is the first real year) */
function finYear(s) { var y = Number(s && s.year); return y >= 2026 && y <= 2099 ? y : 2027; }
/* a budget written from the Excel of the Director: sections of the social part, and of the commercial departments that have one */
var FIN_COM_CODES = ['GIG', 'AGR', 'IGA', 'MML', 'PIG'];
function finBudgetOk(b) {
  if (!b || !Array.isArray(b.sections) || !b.sections.length || b.sections.length > 80) return 'sections';
  var codes = {}, ids = {}, n = 0;
  for (var i = 0; i < b.sections.length; i++) {
    var sc = b.sections[i];
    if (!sc || !/^[A-Z]{2,4}$/.test(String(sc.code)) || codes[sc.code] || !finText(sc.name, 60)) return 'section';
    codes[sc.code] = 1;
    if (!Array.isArray(sc.lines) || !sc.lines.length || sc.lines.length > 400) return 'lines';
    for (var j = 0; j < sc.lines.length; j++) {
      var l = sc.lines[j]; n++;
      if (!Array.isArray(l) || l.length < 6 || !/^[A-Z]{2,4}-N?\d{2,3}$/.test(String(l[0])) || ids[l[0]] || !finText(l[1], 120)) return 'line';
      ids[l[0]] = 1;
      for (var k = 2; k <= 5; k++) if (typeof l[k] !== 'number' || !(l[k] >= 0) || l[k] > 1e9) return 'number';
    }
  }
  return n > 3000 ? 'lines' : '';
}
function finPubSettings(s, all, u) {
  /* the plan of the month is for who decides and who reviews */
  if (s && s.monthPlan && !u.admin && ['director', 'viewer', 'accountant'].indexOf(u.role) < 0) { var cm = {}; for (var km in s) if (s.hasOwnProperty(km) && km !== 'monthPlan') cm[km] = s[km]; s = cm; }
  if (s && s.deptAccts && !finAcctSee(u)) { var c = {}; for (var k0 in s) if (s.hasOwnProperty(k0)) c[k0] = s[k0]; var tt = {}; for (var k1 in s.deptAccts) if (s.deptAccts.hasOwnProperty(k1)) tt[k1] = finDeptTotal(s.deptAccts[k1]); c.deptAccts = null; c.deptTotals = tt; s = c; }
  /* who asks for a department sees its budget as it is now, without who asked for a change and why */
  if (s && (s.budMoves || s.budStart) && !u.admin && u.role !== 'director' && u.role !== 'viewer' && !finLineAdds(u)) {
    var cb = {}; for (var kb in s) if (s.hasOwnProperty(kb) && kb !== 'budStart') cb[kb] = s[kb];
    cb.budMoves = (s.budMoves || []).filter(function (m) { return m.status === 'Approved'; }).map(function (m) { return { id: m.id, year: m.year, from: m.from, fromSec: m.fromSec, to: m.to, toSec: m.toSec, amount: m.amount, status: m.status, fromIn: m.fromIn, toIn: m.toIn }; }); s = cb;
  }
  if (all) return s;
  var o = {}; for (var k in s) if (s.hasOwnProperty(k)) o[k] = s[k];
  for (var i = 0; i < FIN_MONEY_KEYS.length; i++) o[FIN_MONEY_KEYS[i]] = FIN_MONEY_KEYS[i] === 'cash' || FIN_MONEY_KEYS[i] === 'deposits' || FIN_MONEY_KEYS[i] === 'fixed' || FIN_MONEY_KEYS[i] === 'fixedPaid' ? [] : {};
  o.accts = true;
  return o;
}
/* a request approved for less than asked keeps what was asked; the parts in which it is needed follow the new amount */
function finRestore(r) {
  if (r.asked == null) return;
  r.amount = r.asked; if (r.parts0) r.parts = r.parts0;
  delete r.asked; delete r.parts0;
}
function finLower(r, a) {
  var orig = r.amount; if (!(a < orig - 0.004)) return;
  r.asked = orig;
  if (r.parts && r.parts.length) {
    r.parts0 = r.parts; var acc = 0, k = a / orig;
    r.parts = r.parts.map(function (p, i, l) { var x = i < l.length - 1 ? Math.round(p.amount * k * 100) / 100 : Math.round((a - acc) * 100) / 100; acc += x; return { date: p.date, amount: x }; });
  }
  r.amount = a;
}
function finPublicUser(u) {
  return { id: u.id, name: u.name, title: u.title || '', role: u.role, sections: u.sections || [], reviews: u.reviews || [], revBy: u.revBy || '', revDepts: u.revDepts || [], deleted: !!u.deleted, admin: !!u.admin, bankGo: !!u.bankGo, transfers: !!u.transfers, stmt: !!u.stmt, acctSee: u.acctSee, depDir: Array.isArray(u.depDir) ? u.depDir : [], active: u.active !== false, salt: u.salt, rev: u.rev || 0, sig: u.sig || '' };
}
function finFind(list, id) { for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i]; return null; }
function finHasSection(u, code) { return (u.sections || []).indexOf(code) >= 0; }
function finSeesAll(u) { return u.role === 'director' || u.role === 'accountant' || u.role === 'viewer' || u.role === 'vouchers' || !!u.admin; }
/* who fills the payment vouchers (beta 1.20, Mauro 8/12: today Elisabeth): the person with that role, the Accountant, the administrator */
/* beta 1.25 (Vadia, 11/12): the steps of the money (voucher, giving out, storing) are for the reviewers of the social and the commercial
   part, Mulenga and Chiwele; the reviewers of education only review */
function finPays(u) { return !!u.admin || (u.role === 'accountant' && finRevParts(u).some(function (p) { return p === 'S' || p === 'C'; })); }
/* beta 1.26 (Elisabeth, 14/12): who goes to the bank (takes money out, puts money in) and who makes the bank transfers (only Gloria)
   is a tick on the person. Until someone has the tick, the rule of before holds: the Director goes to the bank, the reviewers pay */
function finAnyTick(db, k) { return (db.users || []).some(function (x) { return !!x[k] && x.active !== false && !x.deleted; }); }
/* beta 1.32 (Mauro, 16/12): the bank statements are Chiwele's, first thing on Monday. The tick "Writes the bank statements" on the person;
   until someone has it, the reviewers of the commercial part. Only they and the administrator have From the bank */
function finStmt(db, u) { return !!u.admin || !!u.stmt || (!finAnyTick(db, 'stmt') && u.role === 'accountant' && finRevParts(u).indexOf('C') >= 0); }
function finBankGo(db, u) { return !!u.admin || !!u.bankGo || finStmt(db, u) || finIsKeeper(u, db.users) || (!finAnyTick(db, 'bankGo') && u.role === 'director'); }
function finTransfers(db, u) { return !!u.admin || !!u.transfers; }
/* beta 1.65 (Mauro, 30/12): the proofs of payment and the receipts reach Mulenga too, not only who makes the transfers.
   A finance reviewer adds the proof of a transfer; a transfer not written yet is written by its proof, on a final voucher */
function finProves(db, u) { return finTransfers(db, u) || (u.role === 'accountant' && finPays(u)); }
function finByTransfer(db, q) { return q.pay === 'bank' && finAnyTick(db, 'transfers'); }
/* beta 1.46 (Mauro, 22/12): the requests asked or reviewed by who writes the bank statements (Chiwele) are followed by that person to the end:
   transfer with its proof, or cash with the withdrawal; the receipts of the cash; the check before printing and storing.
   A transfer closes with its proof, only cash needs a receipt. The other requests stay with Elisabeth, as before */
function finPlainName(n) { return String(n || '').replace(/ \(entered by .*\)$/, ''); }
/* beta 1.48.1: a person's name can be completed in People (Chiwele, now Chiwele Mutambu) while the requests keep the name of the day.
   The old name is still that person when it is the first word of the new one and nobody else has it */
function finSameName(users, n, x) {
  var p = finPlainName(n), a = finPlainName(x.name); if (!p) return false; if (p === a) return true;
  if (a.indexOf(p + ' ') !== 0) return false;
  for (var i = 0; i < (users || []).length; i++) { var o = users[i], b = finPlainName(o.name); if (o.id !== x.id && o.active !== false && !o.deleted && (b === p || b.indexOf(p + ' ') === 0)) return false; }
  return true;
}
/* beta 1.65 (Mauro, 30/12, "for now take off Elisabeth from the equation"): once somebody follows the vouchers, every finance reviewer does. Mulenga
   has the steps of Chiwele: proof of payment, withdrawal slip, receipts with their tick, store. To give Elisabeth her step again: true here */
var FIN_ELI_CHECKS = false;
function finIsStmtKeeper(u) { return !!u && u.active !== false && !u.deleted && u.role === 'accountant' && !!u.stmt && finPays(u); }
function finIsKeeper(u, users) { return finIsStmtKeeper(u) || (!FIN_ELI_CHECKS && !!u && u.active !== false && !u.deleted && u.role === 'accountant' && finPays(u) && (users || []).some(finIsStmtKeeper)); }
function finKeeperIn(users, q, L) {
  for (var i = 0; q && i < L.length; i++) { var x = L[i]; if (q.by === x.id || finSameName(users, q.revBy, x) || (q.checkBy && finSameName(users, q.checkBy.by, x))) return x; }
  return null;
}
/* the requests of Chiwele stay hers; every other one goes to the finance reviewer who sent or reviewed it, or who reviews that part */
function finKeeper(users, q, own) {
  if (!q) return null;
  var k = finKeeperIn(users, q, (users || []).filter(finIsStmtKeeper)); if (k || own) return k;
  var L = (users || []).filter(function (x) { return finIsKeeper(x, users) && !x.stmt; }), p = finPart(q.section);
  return finKeeperIn(users, q, L) || L.filter(function (x) { return finRevParts(x).indexOf(p) >= 0; })[0] || L[0] || null;
}
function finVKeeper(users, reqs, v) { for (var n = 0; n < 2; n++) for (var i = 0; i < (v.lines || []).length; i++) { var k = finKeeper(users, finFind(reqs, v.lines[i].id), !n); if (k) return k; } return null; }
/* who ticks the receipt of this request, and who closes this voucher */
/* beta 1.65: who reviews both parts (Mulenga) can tick any receipt, also of a voucher that Chiwele follows */
function finRcptOf(users, u, q) { var k = finKeeper(users, q), P = finRevParts(u); return !!u.admin || (k ? k.id === u.id : u.role === 'vouchers') || (finIsKeeper(u, users) && P.indexOf('S') >= 0 && P.indexOf('C') >= 0); }
function finCloses(users, reqs, u, v) { var k = finVKeeper(users, reqs, v); return !!u.admin || (k ? k.id === u.id : u.role === 'vouchers'); }
function finCashPaid(q) { var p = (q.pays || []).filter(function (x) { return x.amount > 0; }); return p.length ? p.some(function (x) { return (x.pay || q.pay) === 'cash'; }) : q.pay === 'cash'; }
/* beta 1.65 (Mauro, 30/12 13:18 and 13:27): the same rule for everybody, also for what was paid before. Cash needs the withdrawal slip and the receipts,
   a transfer its proof and the receipt. (From 22/12 to 30/12 a transfer that Chiwele followed closed with its proof) */
function finNeedsRcpt() { return true; }
/* beta 1.49 (Chiwele, 24/12): a transfer that needs no receipt counts with its proof of payment */
function finProofIn(users, q) { var p = (q.pays || []).filter(function (x) { return x.amount > 0; }); return !finNeedsRcpt(users, q) && p.length > 0 && p.every(function (x) { return !!x.photo; }); }
/* what a line of a voucher still misses: the money given or the transfer, its proof, the receipt; '' when nothing */
function finLineLack(db, v, l) {
  var q = finFind(db.requests, l.id); if (!q) return 'request';
  if (q.status !== 'Paid' && finGivenOn(db, q, v) < l.amount - 0.005) return 'given';
  var k = finKeeper(db.users, q), p = finVParts(db, q.id), first = p.length ? p[0].v.id : v.id;
  if (k && (q.pays || []).some(function (x) { return x.amount > 0 && (x.v ? x.v === v.id : v.id === first) && (x.pay || q.pay) === 'bank' && !x.photo; })) return 'proof';
  var last = finVLast(db, q); if (last && last.id === v.id && !q.receipt && finNeedsRcpt(db.users, q)) return 'receipt';
  return '';
}
/* the cash of a voucher: what is taken out of the bank for it; the transfers are not in it */
function finVCash(db, v) {
  var bank = 0, cash = 0; (v.lines || []).forEach(function (l) { var q = finFind(db.requests, l.id); if (q && finByTransfer(db, q)) bank += l.amount; else cash += l.amount; });
  return bank && cash ? Math.round(cash * 100) / 100 : v.actual != null ? v.actual : v.total || 0;
}
/* beta 1.26 (Elisabeth, 14/12): a request can be paid with more vouchers, half at the start of the month and half at the end.
   Each line of a voucher carries its part; the receipt of the whole request goes with the voucher of the last part */
function finVParts(db, id, skip) { var o = []; (db.vouchers || []).forEach(function (v) { if (v.cancelled || v.id === skip) return; (v.lines || []).forEach(function (l) { if (l.id === id) o.push({ v: v, amount: l.amount }); }); }); return o.sort(function (a, b) { return (a.v.date || '') < (b.v.date || '') ? -1 : (a.v.date || '') > (b.v.date || '') ? 1 : (Number(a.v.no) || 0) - (Number(b.v.no) || 0); }); }
/* beta 1.50 (Chiwele, 24/12): the items of a request go on vouchers one by one. The items of a request already on a voucher: { item: number of the voucher } */
function finVItems(db, id, skip) { var o = {}; (db.vouchers || []).forEach(function (v) { if (v.cancelled || v.id === skip) return; (v.lines || []).forEach(function (l) { if (l.id === id) (l.items || []).forEach(function (i) { o[i] = v.no; }); }); }); return o; }
function finFull(q) { return q.status === 'Paid' ? finPaid(q) : q.amount; }
function finVRest(db, q, skip) { return Math.round((finFull(q) - finVParts(db, q.id, skip).reduce(function (n, x) { return n + x.amount; }, 0)) * 100) / 100; }
function finVLast(db, q) { var p = finVParts(db, q.id); return p.length && finVRest(db, q) <= 0.005 ? p[p.length - 1].v : null; }
/* what was given out of a request with one voucher: the payments written with that voucher; a payment written without one goes with the first */
function finGivenOn(db, q, v) {
  var p = finVParts(db, q.id), first = p.length ? p[0].v.id : q.voucherId;
  return Math.round((q.pays || []).filter(function (x) { return x.amount > 0 && (x.v ? x.v === v.id : v.id === first); }).reduce(function (n, x) { return n + x.amount; }, 0) * 100) / 100;
}
/* the request carries the number of its last voucher, and all of them when there is more than one */
function finVSet(db, q) {
  var p = finVParts(db, q.id);
  if (!p.length) { delete q.voucher; delete q.voucherId; delete q.voucherDraft; delete q.vids; return; }
  var v = p[p.length - 1].v; q.voucher = v.no; q.voucherId = v.id; if (v.status === 'draft') q.voucherDraft = true; else delete q.voucherDraft;
  if (p.length > 1) q.vids = p.map(function (x) { return x.v.id; }); else delete q.vids;
}
function finVouch(u) { return u.role === 'vouchers' || !!u.admin || (u.role === 'accountant' && finPays(u)); }
/* beta 1.25 (Gloria and Stefano, 11/12): nothing is approved without the money. The money of the account of a request: the last balance
   read on its statement (for the social part also the money received after it), less what was paid after it and what is approved and not paid */
/* beta 1.27 (Mauro, 14/12): the payments of every month that do not come from a requisition. Chiwele writes an estimate for each account,
   then the real amount when it is paid: until then the estimate is set aside from the money free for approvals.
   Salaries are a request of Elena or Mulenga each month: their estimate is set aside until that request is approved */
function finArr(x) { return Array.isArray(x) ? x : []; }
/* beta 1.36 (Chiwele, 18/12): a fixed payment repeats like a meeting in Outlook: every 1 to 12 months, from a first month.
   Without a repeat of its own, tax on profit is due in April, August and December, the others every month */
function finFixDue(f, ym) {
  var kind = typeof f === 'string' ? f : f && f.kind, ev = f && typeof f === 'object' ? Number(f.every) || 0 : 0, from = f && typeof f === 'object' ? String(f.from || '') : '';
  if (ev >= 1) {
    if (!/^\d{4}-\d{2}$/.test(from)) return ev === 1;
    var mo = function (x) { return Number(String(x).slice(0, 4)) * 12 + Number(String(x).slice(5, 7)) - 1; }, k = mo(ym) - mo(from);
    return k >= 0 && k % ev === 0;
  }
  return kind !== 'profit' || ['04', '08', '12'].indexOf(String(ym).slice(5, 7)) >= 0;
}
function finFixPaid(s, id, ym) { return finArr(s.fixedPaid).filter(function (x) { return x.item === id && x.month === ym; })[0] || null; }
function finSalReqs(db, acct, ym) { return (db.requests || []).filter(function (q) { return q.salary === ym && (finAcct(q.section) === acct || finReqAcct(q) === acct) && (q.status === 'Approved' || q.status === 'Paid'); }); }
function finFixLeft(db, f, ym) {
  var s = db.settings || {};
  if (!finFixDue(f, ym) || finFixPaid(s, f.id, ym)) return 0;
  if (f.kind !== 'salaries') return f.est || 0;
  var q = finSalReqs(db, f.acct, ym); if (q.some(function (x) { return x.status === 'Paid'; })) return 0;
  return Math.max(0, Math.round(((f.est || 0) - q.reduce(function (n, x) { return n + x.amount; }, 0)) * 100) / 100);
}
function finAside(db, acct, ym) { return Math.round(finArr((db.settings || {}).fixed).filter(function (f) { return f.acct === acct; }).reduce(function (n, f) { return n + finFixLeft(db, f, ym); }, 0) * 100) / 100; }
function finAvail(db, code, ym) {
  var acct = finAcct(code), v = finAvailA(db, acct, ym);
  if (acct === 'SOC') for (var i = 0; i < FIN_ACCTS.length; i++) if (FIN_ACCTS[i][2] === 'S' && FIN_ACCTS[i][0] !== 'SOC') { var x = finAvailA(db, FIN_ACCTS[i][0], ym); if (x != null) v = Math.round(((v || 0) + x) * 100) / 100; }
  return v;
}
function finAvailA(db, acct, ym) {
  var s = db.settings || {}, list = acct === 'SOC' ? (s.cash || []) : ((s.bank || {})[acct] || []), last = list.length ? list[list.length - 1] : null;
  var keys = acct === 'SOC' ? Object.keys(s.weeks || {}).sort() : [];
  if (!last && !keys.length) return null;
  var sum = last ? last.amount : 0;
  keys.forEach(function (k) { var dd = (s.weeksDate || {})[k] || k; if (!last || dd > last.day) sum += s.weeks[k]; });
  /* beta 1.26: the money put in the bank after the balance */
  (s.deposits || []).forEach(function (x) { if (x.acct === acct && (last ? (x.at && last.at ? x.at >= last.at : x.date >= last.day) : finWeekKey(x.date) >= keys[0])) sum += x.amount; });
  (db.requests || []).forEach(function (q) {
    var ps = q.pays ? q.pays : (q.status === 'Paid' ? [{ at: q.paidAt, date: finToday(q.paidAt), amount: q.amount }] : []);
    ps.forEach(function (p) { if (last ? (p.at ? p.at > last.at : p.date > last.day) : finWeekKey(p.date) >= keys[0]) sum -= p.amount * finPayShare(db, q, p, acct); });
    sum -= finOwedOn(db, q, acct);
  });
  /* beta 1.27: the fixed payments paid after the balance, and those still to pay this month */
  finArr(s.fixedPaid).forEach(function (x) { if (x.acct === acct && x.amount > 0 && (last ? (x.at && last.at ? x.at >= last.at : x.date >= last.day) : finWeekKey(x.date) >= keys[0])) sum -= x.amount; });
  if (ym) sum -= finAside(db, acct, ym);
  return Math.round(sum * 100) / 100;
}
/* the paid requests of a section whose receipt is not in yet, paid before the month of today (Gloria, 9/12) */
function finMissing(reqs, sec, today, s, who, users) {
  var rule = finRcptRule(s, sec);
  if (rule.block === 'none') return [];
  return (reqs || []).filter(function (q) { return q.section === sec && q.status === 'Paid' && !q.receipt && finPaid(q) > 0 && finNeedsRcpt(users, q) && today > finRcptDue(s, q) && (rule.block !== 'person' || !who || q.by === who || q.behalfId === who); });
}
/* beta 1.34 (Mauro, 17/12): the rule of the receipts of each department, changed in the Rules. Due: at the end of the month the money was given
   (days 0, as before) or a number of days after; when it is late: the department cannot ask, only the person who asked, or nobody is stopped */
var FIN_RCPT_DAYS = [0, 7, 14, 30], FIN_RCPT_BLOCK = ['person', 'dept', 'none'];      /* beta 1.35: only the person who asked is stopped, unless the Rules say the department */
function finRcptRule(s, sec) { var x = ((s && s.rcptRules) || {})[sec] || {}; return { days: FIN_RCPT_DAYS.indexOf(x.days) >= 0 ? x.days : 0, block: FIN_RCPT_BLOCK.indexOf(x.block) >= 0 ? x.block : 'person' }; }
function finPayDay(q) { var p = q.pays || [], i; for (i = p.length - 1; i >= 0; i--) if (p[i].amount > 0 && p[i].date) return p[i].date; return finToday(q.paidAt || q.decidedAt || q.received || '2026-01-01T00:00:00Z'); }
function finRcptDue(s, q) {
  var d = finPayDay(q), days = finRcptRule(s, q.section).days;
  if (days) return finAddDays(d, days);
  return finAddDays(finAddMonth(d.slice(0, 7) + '-01'), -1);
}
/* beta 1.34 (Mauro, 17/12): the accounts of each department are read in full only by the reviewers who pay (Chiwele, Mulenga) */
function finAcctSee(u) { if (!u) return false; if (u.acctSee === true || u.acctSee === false) return u.acctSee && (u.role === 'accountant' || u.role === 'director' || !!u.admin); return u.role === 'accountant' && finRevParts(u).some(function (p) { return p === 'S' || p === 'C'; }); }
/* beta 1.50 (Chiwele, 24/12): the real accounts are kept under a department or under an account line; the line of either */
function finAcctKey(k) { return finIsAcct(String(k)) ? String(k) : finAcct(k); }
var FIN_ACCT_CATS = ['Social', 'Gigi Bonta', 'Piggery', 'Salaries', 'Agriculture', 'IGA', 'Mealie Meal', 'Other'];
/* the balance of a line is the total of its real accounts. With keep, nothing new was read at the bank (an account was moved or taken off),
   so the balance keeps the day and the time it had, and what was paid after it is still taken off */
function finAcctSum(s, line, day, by, at, keep) {
  var sum = 0, any = false;
  for (var k in s.deptAccts) if (s.deptAccts.hasOwnProperty(k) && finAcctKey(k) === line) s.deptAccts[k].forEach(function (a) { if (a.amt != null) { sum += a.amt; any = true; } });
  var l = finAcctList(s, line), last = l.length ? l[l.length - 1] : null;
  if (!any && !(last && last.from === 'accounts')) return;
  if (keep && last) { day = last.day; at = last.at; }
  l.push({ amount: Math.round(sum * 100) / 100, at: at, day: day, by: by, from: 'accounts' }); if (l.length > 60) l.splice(0, l.length - 60);
}
function finDeptTotal(list) { var t2 = 0, n = 0; (list || []).forEach(function (a) { if (a.amt != null) { t2 += a.amt; n++; } }); return { total: Math.round(t2 * 100) / 100, n: n, accts: (list || []).length }; }
/* who ticks the receipt as given: Elisabeth, who collects them (Mauro, 9/12) */
function finRcpt(u) { return u.role === 'vouchers' || !!u.admin; }
/* a draft is seen by who writes it (and by the administrator), until it is sent (beta 1.47) */
function finSeesRequest(u, r) { if (r.draft) return r.by === u.id || r.behalfId === u.id || !!u.admin; return finSeesAll(u) || finHasSection(u, r.section) || r.by === u.id || r.behalfId === u.id || (r.was || []).indexOf(u.id) >= 0 || finReviews(u, r.section); }
/* steps whose detail is the reviewers' or the Director's note between them: who asked does not get it */
var FIN_PRIVATE_STEPS = ['Reviewed', 'Reviewed by the education office', 'Taken back by the reviewer', 'Sent back to the reviewer', 'Review draft'];
function finPrivate(u, r) { return !(finSeesAll(u) || finReviews(u, r.section) || finAtStep(u, r)); }
/* the copy of a request for who asked: no justification, comments or drafts of the review */
function finForUser(u, r) {
  if (!finPrivate(u, r)) return r;
  var c = {}, k;
  for (k in r) if (Object.prototype.hasOwnProperty.call(r, k) && ['revJust', 'revNote', 'rvDraft', 'rev1'].indexOf(k) < 0) c[k] = r[k];
  if (r.noteBy === 'director' && r.status === 'Review') c.note = '';
  if (r.trail) c.trail = r.trail.map(function (x) { return FIN_PRIVATE_STEPS.indexOf(x.what) >= 0 ? { at: x.at, by: x.by, what: x.what, detail: '' } : x; });
  return c;
}
/* where a request is now, since when, and if it waits too long (more than 7 days with a reviewer or back with who asked) */
var FIN_LATE_DAYS = 7;
function finWhere(users, r, today) {
  function last(names, dflt) { var t = r.trail || [], i; for (i = t.length - 1; i >= 0; i--) if (names.indexOf(t[i].what) >= 0) return String(t[i].at).slice(0, 10); return String(dflt || r.received || r.created || today).slice(0, 10); }
  function revs() {
    var out = [], i, x;
    /* beta 1.49 (Gloria, 24/12): sent to one reviewer by name, it is with that person only */
    out = finNamed(r).map(function (id) { return finFind(users, id); }).filter(function (y) { return y && y.active !== false && !y.deleted; }).map(function (y) { return y.name; }); if (out.length) return out;
    for (i = 0; i < users.length; i++) { x = users[i]; if (x.active === false || x.deleted || x.id === r.by) continue; if (r.stage ? finRevParts(x).indexOf(r.stage) >= 0 : finFinal(x, r.section)) out.push(x.name); }
    return out;
  }
  var w = { place: '', who: [], since: '', until: '', note: '' };
  if (r.status === 'Review') {
    w.place = r.revLater && r.revLater > today ? 'later' : 'review'; w.who = revs(); w.until = w.place === 'later' ? r.revLater : ''; w.note = w.place === 'later' ? (r.revLaterNote || '') : ''; w.check = r.stage === 'S' && !!r.rev1;
    w.since = last(['New request, to review', 'New request', 'Sent again after revision', 'Sent back to the reviewer', 'Taken back by the reviewer', 'Decision undone', 'Reviewed by the education office', 'Sent back to the education review']);
  } else if (r.status === 'To revise') { w.place = 'back'; w.since = last(['Sent back by the reviewer', 'Sent back to a different person', 'To revise'], r.decidedAt); }
  else if (r.status === 'Waiting' || r.status === 'Next week') { w.place = r.status === 'Next week' ? 'next' : 'director'; w.since = last(['Reviewed', 'New request', 'Next week', 'Decision undone'], r.revAt || r.received); }
  else { w.place = 'done'; w.since = String(r.decidedAt || r.received || r.created || today).slice(0, 10); }
  w.days = Math.max(0, finDayNum(today) - finDayNum(w.since));
  w.late = (w.place === 'review' || w.place === 'later' || w.place === 'back') && w.days > FIN_LATE_DAYS;
  return w;
}
/* a Section head with no department set on the person asks for any department and says which one on the request */
function finCanAskFor(u, code) { return finHasSection(u, code) || u.role === 'accountant' || (u.role === 'head' && !(u.sections || []).length); }
/* beta 1.49 (Mauro, 24/12): everyone can send a request; who is not a Collector of requisitions sends it on behalf of a department.
   It is a right to ask only: the requests of the others are changed as before by who has the department (finCanAskFor) */
function finAsks(u, code) { return finCanAskFor(u, code) || u.role === 'director' || u.role === 'viewer' || u.role === 'vouchers'; }
/* the dates of the agenda are kept by the Accountant, the Director and the administrator; a section head sees them and asks */
function finCanDeadline(u, code) { return u.role === 'director' || u.role === 'accountant' || !!u.admin; }
/* The comments a version answered. Each line: what to write on the comment, who wrote it ('' = anyone), its first words ('' = any),
   written after this time, written before this time ('' = no limit). The times are those of the database (UTC).
   At every sync the database closes the open comments that match. A comment the administrator opens again stays open. */
var FIN_ANSWERED = [
  ['test comment', 'Claude (test)', 'Test comment from the demo', '', ''],
  ['answered in alpha 0.5', '', '', '2026-11-16T08:30:00.000Z', '2026-11-16T13:00:00.000Z'],
  ['answered in alpha 0.9', '', '', '2026-11-16T13:00:00.000Z', '2026-11-17T09:00:00.000Z'],
  ['answered in alpha 0.12', '', '', '2026-11-17T09:00:00.000Z', '2026-11-17T13:00:00.000Z'],
  ['answered in alpha 0.14', '', '', '2026-11-17T13:00:00.000Z', '2026-11-17T13:20:00.000Z'],
  ['answered in alpha 0.23', 'Ana', 'I want only 4 roles', '2026-11-23T00:00:00.000Z', '2026-11-24T00:00:00.000Z'],
  ['answered in alpha 0.23', 'Ana', 'Instead of accountant', '2026-11-23T00:00:00.000Z', '2026-11-24T00:00:00.000Z'],
  ['answered in alpha 0.24', 'Ana', 'I don', '2026-11-23T11:30:00.000Z', '2026-11-23T13:30:00.000Z'],
  ['answered in alpha 0.24', 'Ana', 'there is an issue, of when i create a user', '2026-11-23T11:30:00.000Z', '2026-11-23T13:30:00.000Z'],
  ['answered in alpha 0.24', 'Ana', 'administrator should be able to see all', '2026-11-23T11:30:00.000Z', '2026-11-23T13:30:00.000Z'],
  ['answered in beta 1.3', 'Ana', 'take out the :', '2026-11-24T06:00:00.000Z', '2026-11-24T08:00:00.000Z'],
  ['answered in beta 1.3', 'Mr. Chiwele', 'When clicking on back', '2026-11-24T06:00:00.000Z', '2026-11-24T08:00:00.000Z'],
  ['answered in beta 1.3', 'Mr. Chiwele', 'Expected in euros', '2026-11-24T06:00:00.000Z', '2026-11-24T08:00:00.000Z'],
  ['answered in beta 1.3', 'Mr. Chiwele', 'This zone has too many text', '2026-11-24T06:00:00.000Z', '2026-11-24T08:00:00.000Z'],
  ['answered in beta 1.6', 'Madame Chisha', 'When I click on the different priorities', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.6', 'Christoph', 'There should a choice', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.6', 'Christoph', 'I think the prirority', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.6', 'Christoph', 'The department should be here', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.6', 'Ana', 'Here the roles should be', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.6', 'Ana', 'Pay and other should be added after', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.6', 'Madame Chisha', 'Say: Uplaod', '2026-11-24T07:00:00.000Z', '2026-11-24T13:00:00.000Z'],
  ['answered in beta 1.10', 'Mauro Bifulco', 'In the reviwers there are three roles', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mauro Bifulco', 'In the administration of users', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mauro Bifulco', 'take out the option', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mauro Bifulco', 'For each user can plus', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mulenga', 'the sending to the director', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mulenga', 'Add the option of', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mulenga', 'this is asked directly by mulenga', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Mulenga', 'Add a category: nature', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Stefano Maradini', 'Sould be expected in euros', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Christoph', 'It’s quite slow', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Christoph', 'There is a bug. I have to click', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Christoph', 'In all the screens make an option', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Christoph', 'The box to enter the date', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Christoph', 'Take out the budget breakdown', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.10', 'Ana', 'Can you put the', '2026-11-24T00:00:00.000Z', '2026-11-26T00:00:00.000Z'],
  ['answered in beta 1.12', 'Clement', 'This page is also very confusing', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Clement', 'I feel justification and comments', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Stefano Maradini', 'Stefano/Director can put an emergency', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Stefano Maradini', 'There should be an indication of the week', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Stefano Maradini', 'Add a column with the day', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Stefano Maradini', 'add a columns for the number', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Stefano Maradini', 'In generall this page has too much', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Mauro Bifulco', 'Can we add a sepereation', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Mauro Bifulco', 'When editing the profile', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Mauro Bifulco', 'Instead of Head of section', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Mauro Bifulco', 'What does left represent', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Vadia', 'even If i didn', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.12', 'Vadia', 'put again the sing out', '2026-11-25T00:00:00.000Z', '2026-12-01T00:00:00.000Z'],
  ['answered in beta 1.13', 'Vadia', 'visualisation of the history is not nice', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Vadia', 'put icon sign out top right', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'che significa group request', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'the history is nice but', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'posisble duplicate with what', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'better if written approved', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'Take out the postpone button', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'When they choose the activity', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Christopher Mulenga', 'Put the option of not being part', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Stefano Maradini', 'Can you put the left column', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Mauro Bifulco', 'istead of opening the whole request', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Mauro Bifulco', 'This has to be clearer', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Mauro Bifulco', 'put a filter on the request category', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.13', 'Mauro Bifulco', 'The director should be able to revise', '2026-11-30T00:00:00.000Z', '2026-12-03T00:00:00.000Z'],
  ['answered in beta 1.14', 'Mauro Bifulco', 'When deciding the role of the reviwer', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Vadia', 'Delete this part of reviwed', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Clement', 'It would be interesting to help make', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Clement', 'I think there should be another category', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Clement', 'Make the visual coherent and aligned', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Clement', 'There should also be a history of the reviewed', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Clement', 'The reviwer of the social part should also have', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Christopher Mulenga', 'Take out this option of linking requests', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Christopher Mulenga', 'The reviewer doesn', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Stefano Maradini', 'Nice but can be even more clear visually', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Stefano Maradini', 'Back to reviwer, and ask to revise is the same', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Stefano Maradini', 'This page should be only of Weekly decisions', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Stefano Maradini', 'For the whole app whenever there is a page', '2026-12-01T00:00:00.000Z', '2026-12-05T00:00:00.000Z'],
  ['answered in beta 1.14', 'Clement', 'it', '2026-12-01T09:05:00.000Z', '2026-12-01T09:12:00.000Z'],
  ['answered in beta 1.17', 'Stefano Maradini', 'I think it would be nice to have an overview', '2026-12-02T00:00:00.000Z', '2026-12-06T00:00:00.000Z'],
  ['answered in beta 1.17', 'Stefano Maradini', 'take out reviwed', '2026-12-02T00:00:00.000Z', '2026-12-06T00:00:00.000Z'],
  ['answered in beta 1.17', 'Stefano Maradini', 'we know , we are in the director page', '2026-12-02T00:00:00.000Z', '2026-12-06T00:00:00.000Z'],
  ['answered in beta 1.17', 'Stefano Maradini', 'What does this mean', '2026-12-02T00:00:00.000Z', '2026-12-06T00:00:00.000Z'],
  ['answered in beta 1.17', 'Stefano Maradini', 'i would like to seperate the social from the commercial', '2026-12-02T00:00:00.000Z', '2026-12-06T00:00:00.000Z'],
  ['answered in beta 1.17', 'Stefano Maradini', 'It', '2026-12-02T10:00:00.000Z', '2026-12-02T12:00:00.000Z'],
  ['answered in beta 1.18', 'Stefano Maradini', 'In general this platform', '2026-12-04T00:00:00.000Z', '2026-12-08T00:00:00.000Z'],
  ['answered in beta 1.18', 'Stefano Maradini', 'we also have to see', '2026-12-04T00:00:00.000Z', '2026-12-08T00:00:00.000Z'],
  ['answered in beta 1.18', 'Stefano Maradini', 'if we undo an approved', '2026-12-04T00:00:00.000Z', '2026-12-08T00:00:00.000Z'],
  ['answered in beta 1.18', 'Stefano Maradini', 'Make it standardised', '2026-12-04T00:00:00.000Z', '2026-12-08T00:00:00.000Z'],
  ['answered in beta 1.18', 'Chiwele', 'I don', '2026-12-04T05:00:00.000Z', '2026-12-04T08:00:00.000Z'],
  ['answered in beta 1.19', 'Stefano Maradini', 'Put the buttons in a logical', '2026-12-04T11:00:00.000Z', '2026-12-04T12:00:00.000Z'],
  ['answered in beta 1.19', 'Stefano Maradini', 'In fact put send back', '2026-12-04T11:00:00.000Z', '2026-12-04T12:00:00.000Z'],
  ['answered in beta 1.19', 'Stefano Maradini', 'Adjust UI', '2026-12-04T11:00:00.000Z', '2026-12-04T12:00:00.000Z'],
  ['answered in beta 1.19', 'Stefano Maradini', 'The visualisation of this page', '2026-12-04T11:00:00.000Z', '2026-12-04T12:00:00.000Z'],
  ['answered in beta 1.19', 'Mauro', 'The hyperlink here goes back up', '2026-12-04T11:00:00.000Z', '2026-12-04T12:00:00.000Z'],
  ['answered in beta 1.19', 'Mauro', 'Put the option to also install units', '2026-12-04T11:00:00.000Z', '2026-12-04T12:00:00.000Z'],
  /* beta 1.21: the comments of 8/12 (Elisabeth, Mauro Bifulco); the names are left out, the words and the hours are enough */
  ['answered in beta 1.21', '', 'I think it should be subsequent', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'Can this whole editing of the page', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'Any information here should be able to be revised', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'Should be able to save the draft', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'here its should be two seperate parts', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'Here the paid requisitions should be a list', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'even if a requisistions is outside a budget line', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', "'funding and cash' is a duplication", '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', '‘funding and cash’ is a duplication', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'there are three tranches', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'I think the decisions approved and pay', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z'],
  ['answered in beta 1.21', '', 'I don', '2026-12-08T08:00:00.000Z', '2026-12-08T13:00:00.000Z']
  /* beta 1.29: the comments of 9/12 and 11/12 answered in betas 1.24 and 1.25, and those of 15/12 */,
  ['answered in beta 1.24', '', 'i think there should be another tab called draft', '2026-12-09T05:00:00.000Z', '2026-12-09T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'in the tab where the drafts', '2026-12-09T05:00:00.000Z', '2026-12-09T13:00:00.000Z'],
  ['answered in beta 1.24', '', 'can this be visual', '2026-12-09T05:00:00.000Z', '2026-12-09T13:00:00.000Z'],
  ['answered in beta 1.24', '', 'the reviwer can', '2026-12-09T05:00:00.000Z', '2026-12-09T13:00:00.000Z'],
  ['answered in beta 1.24', '', 'this part of the money of december', '2026-12-09T05:00:00.000Z', '2026-12-09T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'the options to store, to voucher', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'When something is sent back by the director', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'The tab shoul only be', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'This part is good for the to add', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'here i made p1 and p2 approved', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'This should be the place where Gloria', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'Here for each request present in the voucher', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'Each finalised payment voucher', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.25', '', 'When there has been a banck statement', '2026-12-11T09:00:00.000Z', '2026-12-11T13:00:00.000Z'],
  ['answered in beta 1.29', '', 'This section should be put on the bank section', '2026-12-15T07:00:00.000Z', '2026-12-15T10:00:00.000Z'],
  ['answered in beta 1.29', '', 'take out this, its a duplication', '2026-12-15T07:00:00.000Z', '2026-12-15T10:00:00.000Z'],
  ['answered in beta 1.29', '', 'Instead of this which is a duplication', '2026-12-15T07:00:00.000Z', '2026-12-15T10:00:00.000Z'],
  ['answered in beta 1.29', '', 'This page should go as from top to bottom', '2026-12-15T07:00:00.000Z', '2026-12-15T10:00:00.000Z'],
  ['answered in beta 1.29', '', 'It should be Back with you for revision', '2026-12-15T07:00:00.000Z', '2026-12-15T10:00:00.000Z'],
  ['answered in beta 1.29', '', 'In the overview there should be an indication of the receipts', '2026-12-15T07:00:00.000Z', '2026-12-15T10:00:00.000Z'],
  ['answered in beta 1.31', '', 'This overviez is not sexu', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'There should be a tab with the receipts', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'the viw is very small', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'why is the view of the vouchers so small', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'I really like this progression bar', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'There should be the initials of the person', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'make it easy for the person reviweing', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'This i very uggly', '2026-12-15T11:00:00.000Z', '2026-12-15T13:00:00.000Z'],
  ['answered in beta 1.31', '', 'dobbiamo aggiungere', '2026-12-09T18:00:00.000Z', '2026-12-09T19:30:00.000Z'],
  ['answered in beta 1.31', '', 'a forse anche', '2026-12-09T18:00:00.000Z', '2026-12-09T19:30:00.000Z'],
  ['answered in beta 1.32', '', 'take a way the tab', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'In the overview part of the approval profile', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'Change the brown colour', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'take away the tab from the bank to stefano', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'When i click on the name', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'recipts should be for elisa', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'the receipts, should be available', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'When you print a requisition', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'The receipts tab should be a repostoiry', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'The receipt option should only be available', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  ['answered in beta 1.32', '', 'you have the process wrong', '2026-12-16T07:00:00.000Z', '2026-12-16T09:00:00.000Z'],
  /* beta 1.34: the 23 comments of the test of the roles, 17/12 10:50 to 12:01 in Lusaka */
  ['answered in beta 1.34', '', '', '2026-12-17T08:45:00.000Z', '2026-12-17T10:05:00.000Z'],
  /* beta 1.36: the three comments of Chiwele, 17/12 15:02 and 18/12 09:54 and 10:02 in Lusaka */
  ['answered in beta 1.36', '', 'the information here should be feeding', '2026-12-17T12:00:00.000Z', ''],
  ['answered in beta 1.36', '', 'There are duplications', '2026-12-17T12:00:00.000Z', ''],
  ['answered in beta 1.36', '', 'Here it should recurrence', '2026-12-17T12:00:00.000Z', ''],
  /* beta 1.37: Elisabeth and Chiwele, 18/12 10:48 to 11:03 in Lusaka */
  ['answered in beta 1.37', '', 'remove the options to add to drafts', '2026-12-18T08:00:00.000Z', ''],
  ['answered in beta 1.37', '', 'I would like a sub banner in the payment vouchers', '2026-12-18T08:00:00.000Z', ''],
  ['answered in beta 1.37', '', 'I want a sub banner with other options for from the bank', '2026-12-18T08:00:00.000Z', ''],
  ['answered in beta 1.37', '', 'Here also put the filter to see the budgets', '2026-12-18T08:00:00.000Z', ''],
  /* solved in 1.42 and 1.45, left open because they were not written here; then the 8 of 22/12. Every version writes here what it answers */
  ['answered in beta 1.42', '', 'Why is there always this bug', '2026-12-18T07:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'if there are no requests this is', '2026-12-18T07:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'The message should be the reviwer', '2026-12-21T05:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'there should be a dropdown menu of which department', '2026-12-21T05:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'in the case of the commercial parts, they should also fill', '2026-12-21T05:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'in the social part Chiwele should also be able', '2026-12-21T05:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'The second account chiwele added', '2026-12-21T05:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.42', '', 'From which account should this be taken', '2026-12-21T05:00:00.000Z', '2026-12-21T09:00:00.000Z'],
  ['answered in beta 1.45', '', 'Can you these buttons smaller', '2026-12-21T11:00:00.000Z', '2026-12-21T15:30:00.000Z'],
  ['answered in beta 1.45', '', 'Instead of word replace by Search', '2026-12-21T11:00:00.000Z', '2026-12-21T15:30:00.000Z'],
  ['answered in beta 1.45', '', 'Supplier should be at the top', '2026-12-21T11:00:00.000Z', '2026-12-21T15:30:00.000Z'],
  ['answered in beta 1.45', '', 'Plan fixed amounts should be in the monthly plan', '2026-12-21T11:00:00.000Z', '2026-12-21T15:30:00.000Z'],
  ['answered in beta 1.45', '', 'I like the status money taken out', '2026-12-21T11:00:00.000Z', '2026-12-21T15:30:00.000Z'],
  ['answered in beta 1.46', '', 'This should be cash or transfer', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'should be able to put commas and dot', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'If it\'s a commercial request', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'Can you make the visualisation of the pictures easier', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'Chiwele put the proof of payments', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'Here add \'item\' as a unit choice', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'here it should be automatically \'myself\'', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46', '', 'I don\'t like that these sub categories', '2026-12-22T11:00:00.000Z', '2026-12-22T14:00:00.000Z'],
  ['answered in beta 1.46.1', '', 'When I click on the review with the director', '2026-12-22T14:00:00.000Z', '2026-12-22T22:00:00.000Z'],
  ['answered in beta 1.47', '', 'There is a lag in the requests appearing', '2026-12-23T13:00:00.000Z', '2026-12-24T06:00:00.000Z'],
  ['answered in beta 1.47', '', 'I should be able to edit this message', '2026-12-23T13:00:00.000Z', '2026-12-24T06:00:00.000Z'],
  ['answered in beta 1.47', '', 'This requisition has to be revised because', '2026-12-23T13:00:00.000Z', '2026-12-24T06:00:00.000Z'],
  ['answered in beta 1.47', '', 'Add \'item\' as a category to unit', '2026-12-23T13:00:00.000Z', '2026-12-24T06:00:00.000Z'],
  ['answered in beta 1.49', '', 'With should know which reviewer', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'I mean mulenga', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'We need to jnow also when', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'things are slow to appear', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'Here it should show the same', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'multiple receipts for the same voucher', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'The print all together', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'I want the proof of payment to count', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.49', '', 'Elisabeth does not interfere', '2026-12-24T06:30:00.000Z', '2026-12-24T08:00:00.000Z'],
  ['answered in beta 1.50', '', 'Here, chiwele is not able to see', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.50', '', 'Take away the tag this week', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.50', '', 'This should only one big table', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.50', '', 'Why here i can\'t add an account', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.50', '', 'Make this table bigger', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.50', '', 'Accross the app it should be', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.51', '', 'I feel this table is adublication', '2026-12-24T08:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.52', '', 'I want a tab where i can physically tic', '2026-12-24T06:30:00.000Z', '2026-12-24T09:37:00.000Z'],
  ['answered in beta 1.53', '', 'This tqble is very hard to read', '2026-12-28T05:00:00.000Z', '2026-12-28T08:00:00.000Z'],
  ['answered in beta 1.55', '', 'The should be 4 boxes for each line', '2026-12-28T05:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.55', '', 'not important to see the non approved ones', '2026-12-28T05:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.55', '', 'decided this week should only relate', '2026-12-28T05:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.55', '', 'Here is want it to be written salaries', '2026-12-28T05:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.55.1', '', 'If is not in the budget doesn', '2026-12-28T08:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.58', '', 'Here it says short of 88 thousands', '2026-12-28T08:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.58', '', 'the directors should not see this of choosing', '2026-12-28T08:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.58', '', 'Ok for this Mulenga reviewed it', '2026-12-28T08:00:00.000Z', '2026-12-28T09:00:00.000Z'],
  ['answered in beta 1.58', '', 'The title doesn', '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z'],
  ['answered in beta 1.58', '', 'Same error as cyp edu sometimes', '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z'],
  ['answered in beta 1.58', '', 'Please be more clear if this is a reimbursement', '2026-12-28T09:00:00.000Z', '2026-12-28T10:00:00.000Z'],
  ['answered in beta 1.58', '', 'What', '2026-12-28T10:30:00.000Z', '2026-12-28T10:50:00.000Z'],
  ['answered in beta 1.58', '', 'nn chiaro, voglio', '2026-12-28T11:50:00.000Z', '2026-12-28T12:05:00.000Z'],
  ['answered in beta 1.58', '', 'non capisco. metti un convertitore', '2026-12-28T11:50:00.000Z', '2026-12-28T12:05:00.000Z'],
  ['answered in beta 1.58', '', 'Can you make this page easier to navigate', '2026-12-28T12:00:00.000Z', '2026-12-28T12:15:00.000Z'],
  ['answered in beta 1.58', '', 'A problem i noticed is that', '2026-12-28T12:05:00.000Z', '2026-12-28T12:20:00.000Z'],
  ['answered in beta 1.58', '', "I don't like in the app overall", '2026-12-28T12:15:00.000Z', '2026-12-28T12:30:00.000Z']
];
function finAnswer(db, nowIso) {
  var out = [], cs = db.comments || [], i, j;
  function low(x) { return String(x || '').replace(/\s+/g, ' ').replace(/^ | $/g, '').toLowerCase(); }
  for (i = 0; i < cs.length; i++) {
    var c = cs[i]; if (c.done || c.ans) continue;
    for (j = 0; j < FIN_ANSWERED.length; j++) {
      var a = FIN_ANSWERED[j];
      if (!a[1] && !a[2] && !a[3] && !a[4]) continue;
      if (a[1] && low(c.byName) !== low(a[1])) continue;
      if (a[2] && low(c.text).indexOf(low(a[2])) !== 0) continue;
      if (a[3] && !(String(c.time) >= a[3])) continue;
      if (a[4] && !(String(c.time) < a[4])) continue;
      c.done = true; c.doneBy = 'CYP FIN: ' + a[0]; c.doneAt = nowIso; c.ans = a[0]; out.push(c); break;
    }
  }
  return out;
}
/* a comment on the app itself: which screen, which word, what the person says */
function finCommentRec(d, nowIso, by, byName, demo) {
  return { id: String(d.id), time: nowIso, by: by, byName: byName, demo: !!demo, page: finText(d.page, 40), target: finText(d.target, 160), text: finText(d.text, 600),
    version: finText(d.version, 20), phone: !!d.phone, done: false, doneBy: '', doneAt: '' };
}
/* the lines of a monthly request: budget line, name, amount */
/* the quantities and unit costs the reviewer recommends, one for each item of the request; the request keeps its own */
function finRecItems(list, items) {
  if (!list || !items || list.length !== items.length) return null;
  var out = [];
  for (var i = 0; i < list.length; i++) {
    var q = Math.round(Number(list[i].qty) * 1000) / 1000, p = Math.round(Number(list[i].price) * 100) / 100;
    if (!(q >= 0) || !(p >= 0) || q > 1000000 || p > 100000000 || isNaN(q) || isNaN(p)) return null;
    out.push({ qty: q, price: p, amount: Math.round(q * p * 100) / 100 });
  }
  return out;
}
/* what is written with the line of an expense: why it is not in the budget, or the yearly amount of a new line */
function finWhyLine(x, it) {
  delete it.cause; delete it.newTotal;
  if (it.line === 'none' && finCause(x.cause)) it.cause = finCause(x.cause);
  if (String(it.line).indexOf('new:') === 0 && finLineAmt(x.newTotal)) it.newTotal = finLineAmt(x.newTotal);
}
function finItems(list, rich, open) {
  if (!list || !list.length || list.length > (rich ? 12 : 80)) return null;
  var out = [], sum = 0;
  for (var i = 0; i < list.length; i++) {
    var x = list[i], a = Number(x.amount), it;
    if (!x.line && !(open && rich)) return null;
    it = { line: String(x.line || ''), lineName: x.line ? finText(x.lineName, 120) : '', amount: 0 };
    if (rich) {
      /* an item of a request, as a row of the paper form: what, how many, the cost of one. The amount is quantity x unit cost */
      var w = finText(x.what, 120), q = x.qty === '' || x.qty == null ? 1 : Math.round(Number(x.qty) * 100) / 100, p = Math.round(Number(x.price) * 100) / 100;
      if (!w || !(q > 0 && q <= 1000000) || !(p > 0 && p <= 100000000)) return null;
      a = q * p; it.what = w; it.qty = q; it.price = p;
      if (finText(x.unit, 12)) it.unit = finText(x.unit, 12);
      if (x.stock !== '' && x.stock != null) { var st = Number(x.stock); if (!(st >= 0 && st <= 1000000)) return null; it.stock = Math.round(st * 100) / 100; }
    }
    if (!(a > 0) || a > 100000000) return null;
    finWhyLine(x, it);
    a = Math.round(a * 100) / 100; sum += a; it.amount = a;
    out.push(it);
  }
  return { items: out, sum: Math.round(sum * 100) / 100 };
}
/* a request with items: the one budget line they share, or how many lines they touch */
function finItemLine(b, d) {
  var seen = {}, n = 0;
  for (var i = 0; i < b.items.length; i++) if (!seen[b.items[i].line]) { seen[b.items[i].line] = 1; n++; }
  d.line = n === 1 ? b.items[0].line : 'several'; d.lineName = n === 1 ? b.items[0].lineName : n + ' budget lines';
}
function finPeople(x) { if (x === '' || x == null) return 0; var p = Math.round(Number(x)); return p >= 1 && p <= 100000 ? p : -1; }
/* beta 1.47 (Mauro, 23/12): the urgency is the reviewer's, with the nature of the request, no longer counted from the days of notice */
function finUrgent(r, u) { r.emergency = r.nature === 'Emergency'; r.reason = r.emergency ? finText('Marked by ' + u.name, 60) : ''; if (!r.emergency) r.why = ''; }
/* the items of a draft: a quantity or a cost may still be missing (0) */
function finDraftItems(list) {
  if (!Array.isArray(list) || !list.length || list.length > 12) return null;
  var out = [], sum = 0;
  for (var i = 0; i < list.length; i++) {
    var x = list[i] || {}, q = Math.round(Number(x.qty || 0) * 100) / 100, p = Math.round(Number(x.price || 0) * 100) / 100, it;
    if (!(q >= 0 && q <= 1000000) || !(p >= 0 && p <= 100000000)) return null;
    it = { line: String(x.line || ''), lineName: x.line ? finText(x.lineName, 120) : '', amount: Math.round(q * p * 100) / 100, what: finText(x.what, 120), qty: q, price: p };
    if (finText(x.unit, 12)) it.unit = finText(x.unit, 12);
    if (x.stock !== '' && x.stock != null && Number(x.stock) >= 0) it.stock = Math.round(Number(x.stock) * 100) / 100;
    finWhyLine(x, it); sum += it.amount; out.push(it);
  }
  return { items: out, sum: Math.round(sum * 100) / 100 };
}
/* the name a request takes from its items: "Diesel and 3 more" */
function finCanName(u, r) { return !!u && r.status !== 'Cancelled' && (r.by === u.id || r.behalfId === u.id || !!u.admin || u.role === 'accountant' || u.role === 'vouchers' || finCanRev(u, r)); }
function finAutoName(items) { return finText(items[0].what + (items.length > 1 ? ' and ' + (items.length - 1) + ' more' : ''), 160); }
/* a food request: for how many people, how much, at which price, and what is still in the store */
function finFood(x) {
  if (!x) return null;
  var p = Math.round(Number(x.people)), q = Number(x.qty), pr = Number(x.price), st = x.stock === '' || x.stock == null ? -1 : Number(x.stock);
  if (!(p >= 1 && p <= 100000) || !(q > 0 && q <= 1000000) || !(pr > 0 && pr <= 100000000) || !(st >= 0 && st <= 1000000)) return false;
  return { people: p, qty: Math.round(q * 100) / 100, unit: finText(x.unit, 12) || 'kg', price: Math.round(pr * 100) / 100, stock: Math.round(st * 100) / 100 };
}
/* the parts of a request: on which day each part of the money is needed */
function finParts(list, amount) {
  if (!list || !list.length || list.length < 2 || list.length > 12) return null;
  var out = [], sum = 0;
  for (var i = 0; i < list.length; i++) {
    var a = Math.round(Number(list[i].amount) * 100) / 100;
    if (!finIsDate(list[i].date) || !(a > 0)) return null;
    sum += a; out.push({ date: String(list[i].date), amount: a });
  }
  if (Math.abs(sum - amount) > 0.05) return null;
  out.sort(function (x, y) { return x.date < y.date ? -1 : x.date > y.date ? 1 : 0; });
  return out;
}
/* how much of a request is paid so far */
function finPaid(r) {
  if (!r.pays) return r.status === 'Paid' ? r.amount : 0;
  var s = 0; for (var i = 0; i < r.pays.length; i++) s += r.pays[i].amount;
  return Math.round(s * 100) / 100;
}
function finMonthlySecs(s) { return s.monthly || ['SCH', 'FAM']; }
/* beta 1.66 (Mauro, 30/12): a request approved by mistake, like a double, is cancelled by the finance reviewer who follows it, with the reason.
   Not when money was given, nor while it is on a voucher. The Directors and who asked are told until each of them has seen it */
function finCanDrop(u, r) { return !!u && !!r && r.status === 'Approved' && !(finPaid(r) > 0) && finPays(u) && (!!u.admin || r.by === u.id || r.revBy === u.name || finReviews(u, r.section)); }
function finDropTold(u, r) { return !!u && !!r.dropped && r.dropped.byId !== u.id && (r.dropped.seen || []).indexOf(u.id) < 0 && ((u.role === 'director' && !r.dropped.rev) || r.by === u.id || r.behalfId === u.id); }
/* beta 1.67 (Mauro, 30/12): a request sent with the name of another person. The education reviewers (Clement, Vadya) send it back to the right
   person, or cancel it, while it is in their review or after they sent it back. Never their own request */
function finCanTurn(u, r) { return finIsRev(u) && finIsEduRev(u) && !!r && !r.draft && !!r.items && r.stage === 'E' && r.by !== u.id && ((r.status === 'Review' && finCanRev(u, r)) || (r.status === 'To revise' && r.noteBy === 'review')); }
/* ... or delete it (Mauro, 30/12 19:32): in the same cases, and when it is cancelled already in their part. It leaves every page of every person;
   the row stays in the database as cancelled, with "erased" (who, when), and in the log */
function finCanErase(u, r) { return finCanTurn(u, r) || (finIsRev(u) && finIsEduRev(u) && !!r && !r.draft && !r.erased && !!r.items && r.stage === 'E' && r.by !== u.id && r.status === 'Cancelled'); }
/* who can get it: everybody who makes requests, first who asks for that department */
function finTurnTo(users, u, r) {
  var l = (users || []).filter(function (x) { return x.active !== false && !x.deleted && x.role !== 'director' && x.id !== u.id && x.id !== r.by; }), k = function (x) { return finHasSection(x, r.section) ? 0 : 1; };
  return l.sort(function (a, b) { return k(a) - k(b) || String(a.name).localeCompare(String(b.name)); });
}
function finPlanned(x) { return ['yes', 'no', 'unsure'].indexOf(String(x)) >= 0 ? String(x) : ''; }
function finText(x, max) { return String(x == null ? '' : x).replace(/\s+/g, ' ').trim().slice(0, max || 200); }

/* ---- one change. Returns {ok:true} or {ok:false, error:'...'}; "info" collects what the store must write ---- */
function finApply(db, u, op, nowIso, store, info) {
  var d = op.d || {}, t = op.t, today = finToday(nowIso), s = db.settings, r, x;
  function bump(rec) { db.rev++; rec.rev = db.rev; }
  function fail(e) { return { ok: false, error: e }; }
  function touched(rec, what, detail, quiet) {
    bump(rec);
    if (!quiet) { if (!rec.trail) rec.trail = []; rec.trail.push({ at: nowIso, by: u.name, what: what, detail: finText(detail, 200) }); if (rec.trail.length > 80) rec.trail.splice(0, rec.trail.length - 80); }
    if (info) { if (info.requests.indexOf(rec) < 0) info.requests.push(rec); info.audit.push({ time: nowIso, user: u.name, action: what, no: rec.no || '', detail: detail || '' }); }
  }
  function audit(what, detail) { if (info) info.audit.push({ time: nowIso, user: u.name, action: what, no: '', detail: detail || '' }); }
  function saveFile(photo, name) {
    if (!photo || !photo.b64) return '';
    if (String(photo.b64).length > 1500000) return '';
    return store && store.saveFile ? store.saveFile(name, photo.mime || 'image/jpeg', photo.b64) : 'pending';
  }

  /* beta 1.58 (Mauro, 28/12): more than one supporting document. d.photo and d.more are added after the ones already there, d.drop takes some away */
  function putDocs(q, name) {
    var drop = finArr(d.drop).map(String), L = finQuotes(q).filter(function (x) { return drop.indexOf(x) < 0; });
    [d.photo].concat(finArr(d.more)).forEach(function (p) { if (!p || L.length >= FIN_DOCS) return; var x = saveFile(p, name + (L.length ? '-' + (L.length + 1) : '')); if (x) L.push(x); });
    q.quoteFile = L[0] || ''; if (L.length > 1) q.quoteMore = L.slice(1); else delete q.quoteMore;
  }

  if (t === 'req_new') {
    /* why the money is needed and whether it was planned: asked on the form of 24/11 (beta 1.5); both optional here */
    if (!finAsks(u, d.section) || !/^[A-Z]{3}$/.test(String(d.section))) return fail('section');
    if (!d.id || finFind(db.requests, d.id)) return fail('id');
    var what = finText(d.what, 160), amount = Number(d.amount), bundle = null, month = '', ppl = 0, toRev = false;
    if (d.items && !d.month) {
      /* several items in one request, each on its budget line; without the lines the request goes to the reviewer */
      bundle = finItems(d.items, true, finReviewOn(s)); if (!bundle) return fail('items');
      toRev = finOpenLines(bundle.items) || (!!d.rv && finReviewOn(s));
      var kd = finKind({ what: d.what, items: bundle.items, forAct: finForAct(d.forAct), salary: d.salary }, String(d.section));
      if (finIsRev(u) && finReviewOn(s) && !d.now && !d.plan && !d.deadline && finRoute(db.users, u, String(d.section), kd, s)) toRev = true;
      if (toRev && finStraight(db.users, u, String(d.section), kd, s)) { toRev = false; finNoLine(bundle.items); }
      amount = bundle.sum; if (toRev) { d.line = ''; d.lineName = ''; } else finItemLine(bundle, d);
      ppl = finPeople(d.people); if (ppl < 0) return fail('food');
    } else if (d.items) {
      /* one request for the whole month of a section */
      month = String(d.month || '');
      if (!/^\d{4}-\d{2}$/.test(month) || finMonthlySecs(s).indexOf(String(d.section)) < 0) return fail('section');
      for (var mi = 0; mi < db.requests.length; mi++) if (db.requests[mi].month === month && db.requests[mi].section === String(d.section) && db.requests[mi].status !== 'Cancelled' && db.requests[mi].status !== 'Not approved') return fail('again');
      bundle = finItems(d.items); if (!bundle) return fail('amount');
      amount = bundle.sum; d.line = 'monthly'; d.lineName = bundle.items.length + (bundle.items.length === 1 ? ' budget line' : ' budget lines');
    }
    var food = bundle ? null : finFood(d.food);
    if (food === false) return fail('food');
    if (food) amount = Math.round(food.qty * food.price * 100) / 100;
    if (!what) return fail('what');
    if (!(amount > 0) || amount > 100000000) return fail('amount');
    if (!d.line && !toRev) { d.line = 'none'; d.lineName = 'Not in the budget'; }
    /* a request that goes to the review may come without a priority: the reviewer sets it (beta 1.6) */
    if (['P1', 'P2', 'P3'].indexOf(d.prio) < 0 && !(toRev && !d.prio)) return fail('prio');
    if (!finIsDate(d.needed)) return fail('date');
    var created = finIsDate(d.created) && d.created <= today && finDayNum(today) - finDayNum(d.created) <= 30 ? d.created : today;
    var notice = finWorkDays(created, d.needed), emergency = notice < finNotice(s, String(d.section));
    /* a planned expense sent by the management is known from the plan: it is not an Emergency */
    var planKey = finText(d.plan, 60);
    if (planKey && (u.role === 'accountant' || u.role === 'director')) emergency = false;
    /* the Director's emergency request: approved as it is sent, no review (Stefano, 30/11) */
    var now = !!d.now && u.role === 'director';
    if (now) { if (toRev || !finText(d.why)) return fail('reason'); emergency = true; d.reason = 'Emergency by the Director'; }
    if (emergency && (!finText(d.reason) || !finText(d.why))) return fail('reason');
    /* no new request while receipts of earlier months are missing (Gloria, 9/12); the Director's emergency goes through */
    if (!now && !planKey && finMissing(db.requests, String(d.section), today, s, d.behalfId || u.id, db.users).length) return fail('receipts');
    if (now) { var av0 = finAvail(db, String(d.section), today.slice(0, 7)); if (av0 !== null && Math.round(amount * 100) / 100 > av0 + 0.005) return fail('money'); }
    var toU = null;
    if (toRev && d.to) { toU = finFind(db.users, String(d.to)); if (!toU || !finRevChoices(db.users, u, String(d.section)).some(function (x) { return x.id === toU.id; })) return fail('to'); }
    db.seq++;
    r = { id: String(d.id), no: 'R' + ('000' + db.seq).slice(-4), section: String(d.section), what: what, amount: Math.round(amount * 100) / 100,
      line: String(d.line || ''), lineName: finText(d.lineName, 120), prio: d.prio || '', needed: d.needed, pay: d.pay === 'cash' ? 'cash' : 'bank',
      salary: d.salary ? today.slice(0, 7) : '', created: created, received: nowIso, notice: notice, emergency: emergency, reason: emergency ? finText(d.reason, 60) : '', why: emergency ? finText(d.why, 200) : '', purpose: finText(d.purpose, 300), planned: finPlanned(d.planned), ends: finIsDate(d.ends) ? d.ends : '', banana: '', supplier: finText(d.supplier, 80), friday: d.pay !== 'cash' && !!d.friday, cur: '', curAmount: 0, rate: 0, rateBy: '',
      by: u.id, byName: u.name, byRole: u.role, status: toRev ? 'Review' : 'Waiting', selfRev: !toRev && finReviewOn(s) && (finFinal(u, d.section) || (!!bundle && !month && finStraight(db.users, u, String(d.section), kd, s))) && !planKey, decidedBy: '', decidedAt: '', note: '', week: '', paidBy: '', paidAt: '',
      receipt: false, receiptBy: '', receiptAt: '', stmt: false, stmtBy: '', stmtAt: '', quoteFile: '', receiptFile: '', deadline: d.deadline ? String(d.deadline) : '', plan: planKey, month: month, people: ppl, items: bundle ? bundle.items : null, food: food || null, parts: bundle ? null : finParts(d.parts, Math.round(amount * 100) / 100) };
    if (d.cur) { if (!finCur(d.cur) || !(Number(d.rate) > 0) || !(Number(d.curAmount) > 0) || month) return fail('rate'); r.cur = d.cur; r.rate = Math.round(Number(d.rate) * 10000) / 10000; r.curAmount = Math.round(Number(d.curAmount) * 100) / 100; }
    if (!finAcctsIn(u, r, r.items ? d.items : [d])) return fail('accts');
    putDocs(r, 'quotation-' + r.id); if (d.reimb) r.reimb = true;
    if (toRev) { var st0 = finRoute(db.users, u, r.section, kd, s); if (st0) r.stage = st0; }
    if (toRev && toU) { r.to = toU.id; r.stage = finRevStage(toU, r.section); }
    if (toRev) { var fa = finForAct(d.forAct); if (fa) r.forAct = fa; finTickTo(s, db.users, r); }
    if (now) { r.status = 'Approved'; r.selfRev = false; r.decidedBy = u.name; r.decidedAt = nowIso; r.week = finWeekKey(today); }
    /* a reviewer asks on behalf of a section head (Mulenga, 25/11): the head sees it as his; the review follows who typed it */
    if (d.behalf && u.role !== 'head') { var bh = finFind(db.users, String(d.behalf)); if (bh && bh.role === 'head' && bh.active !== false) { r.behalf = bh.name; r.behalfId = bh.id; } }
    if (!r.items) finWhyLine(d, r);
    db.requests.push(r); var nl1 = month ? [] : finNewLines(s, u, r, nowIso);
    touched(r, now ? 'Emergency approved by the Director' : toRev ? 'New request, to review' : 'New request', what + ' K' + r.amount + (emergency ? ' EMERGENCY' : ''));
    if (nl1.length) { bump(s); touched(r, 'New budget line', nl1.join(', ') + ', added by ' + u.name + ' in the request'); }
    if (r.deadline) {
      x = finFind(db.deadlines, r.deadline);
      if (x && !x.deleted) { if (x.repeat === 'monthly') x.date = finAddMonth(x.date); else x.asked = r.id; bump(x); }
    }
    return { ok: true };
  }

  /* beta 1.47 (Ana and Mauro, 23/12): a request not finished is kept as a draft. It is 'To revise' with draft = 'new': only who writes it
     sees it; it takes its number and its day when it is sent, with req_edit */
  if (t === 'req_draft') {
    if (!finAsks(u, d.section) || !/^[A-Z]{3}$/.test(String(d.section))) return fail('section');
    var db1 = finDraftItems(d.items); if (!db1) return fail('items');
    if (!db1.items.some(function (y) { return !!y.what; })) return fail('what');
    if (d.cur && (!finCur(d.cur) || !(Number(d.rate) > 0))) return fail('rate');
    r = d.id ? finFind(db.requests, d.id) : null; if (!d.id) return fail('id');
    if (r && (!r.draft || r.status !== 'To revise')) return fail('status');
    if (r && r.by !== u.id && r.behalfId !== u.id) return fail('role');
    if (!r) {
      r = { id: String(d.id), no: '', section: '', what: '', amount: 0, line: '', lineName: '', prio: '', needed: '', pay: 'bank', salary: '', created: today, received: nowIso, notice: 0, emergency: false, reason: '', why: '', purpose: '', planned: '', ends: '', banana: '', supplier: '', friday: false, cur: '', curAmount: 0, rate: 0, rateBy: '',
        by: u.id, byName: u.name, byRole: u.role, status: 'To revise', draft: 'new', selfRev: false, decidedBy: '', decidedAt: '', note: '', noteBy: 'draft', week: '', paidBy: '', paidAt: '', receipt: false, receiptBy: '', receiptAt: '', stmt: false, stmtBy: '', stmtAt: '', quoteFile: '', receiptFile: '', deadline: '', plan: '', month: '', people: 0, items: null, food: null, parts: null };
      if (d.behalf && u.role !== 'head') { var bh1 = finFind(db.users, String(d.behalf)); if (bh1 && bh1.role === 'head' && bh1.active !== false) { r.behalf = bh1.name; r.behalfId = bh1.id; } }
      db.requests.push(r);
    }
    r.section = String(d.section); r.items = db1.items; r.amount = db1.sum; r.what = finText(d.what, 160) || finAutoName(db1.items) || 'Draft'; r.people = Math.max(0, finPeople(d.people));
    r.needed = finIsDate(d.needed) ? d.needed : ''; r.ends = finIsDate(d.ends) ? d.ends : ''; r.pay = d.pay === 'cash' ? 'cash' : 'bank'; r.supplier = finText(d.supplier, 80); r.purpose = finText(d.purpose, 300); r.planned = finPlanned(d.planned); r.prio = ['P1', 'P2', 'P3'].indexOf(d.prio) >= 0 ? d.prio : ''; r.friday = r.pay === 'bank' && !!d.friday; r.salary = d.salary ? today.slice(0, 7) : '';
    if (d.cur) { r.cur = d.cur; r.rate = Math.round(Number(d.rate) * 10000) / 10000; r.curAmount = Math.round(r.amount / r.rate * 100) / 100; } else { r.cur = ''; r.rate = 0; r.curAmount = 0; }
    finAcctsIn(u, r, d.items);
    putDocs(r, 'quotation-' + r.id); if (d.reimb) r.reimb = true; else if (d.reimb !== undefined) delete r.reimb;
    touched(r, 'Draft saved', '', r.trail && r.trail.length > 0 && r.trail[r.trail.length - 1].what === 'Draft saved');
    return { ok: true };
  }

  if (t === 'dl_save') {
    if (!finCanDeadline(u, d.section)) return fail('section');
    var w2 = finText(d.what, 160), am2 = Number(d.amount);
    if (!d.id || !w2 || !(am2 > 0) || !finIsDate(d.date)) return fail('fields');
    x = finFind(db.deadlines, d.id);
    if (x && !finCanDeadline(u, x.section)) return fail('section');
    if (!x) { x = { id: String(d.id), asked: '' }; db.deadlines.push(x); }
    x.section = String(d.section); x.what = w2; x.amount = am2; x.line = String(d.line || ''); x.lineName = finText(d.lineName, 120);
    x.date = d.date; x.repeat = d.repeat === 'monthly' ? 'monthly' : ''; x.pay = d.pay === 'cash' ? 'cash' : 'bank'; x.deleted = false;
    if (x.asked && d.reopen) x.asked = '';
    bump(x); audit('Deadline saved', w2 + ' ' + d.date);
    return { ok: true };
  }
  if (t === 'dl_del') {
    x = finFind(db.deadlines, d.id);
    if (!x) return fail('id');
    if (!finCanDeadline(u, x.section)) return fail('section');
    x.deleted = true; bump(x); audit('Deadline removed', x.what);
    return { ok: true };
  }

  if (t === 'set') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    if (d.noticeDays != null) { var nd = Math.round(Number(d.noticeDays)); if (!(nd >= 0 && nd <= 30)) return fail('fields'); s.noticeDays = nd; }
    if (d.approvalDay != null) { var ad = Math.round(Number(d.approvalDay)); if (!(ad >= 1 && ad <= 5)) return fail('fields'); s.approvalDay = ad; }
    if (d.countFrom != null) { if (!finIsDate(d.countFrom)) return fail('fields'); s.countFrom = d.countFrom; }
    if (d.review != null) s.review = d.review === true || d.review === 'yes';
    if (d.depts != null) s.depts = d.depts === true || d.depts === 'yes';
    bump(s); audit('Rules changed', JSON.stringify({ noticeDays: s.noticeDays, approvalDay: s.approvalDay, countFrom: s.countFrom, review: finReviewOn(s) }));
    return { ok: true };
  }
  /* the spending plan comes from the budget; here the management changes the rule of one line, or says which sections send a monthly request */
  if (t === 'plan_set') {
    if (u.role !== 'accountant' && u.role !== 'director' && !u.admin) return fail('role');
    if (!s.plan) s.plan = {};
    if (d.monthly) {
      if (!d.monthly.length && d.monthly.length !== 0 || d.monthly.length > 40) return fail('fields');
      s.monthly = d.monthly.map(String); bump(s); audit('Monthly request', s.monthly.join(', ') || 'no section');
      return { ok: true };
    }
    var ln = finText(d.line, 20); if (!ln) return fail('fields');
    /* the Accountant prepares the plan, the Director confirms it: a change by the Accountant waits in planDraft */
    var prop = u.role === 'accountant' && !u.admin;
    if (!s.planDraft) s.planDraft = {};
    if (d.rule === null) {
      if (prop) { s.planDraft[ln] = { reset: true, by: u.name, at: nowIso }; bump(s); audit('Spending plan', ln + ': proposed, back to the budget rule'); return { ok: true }; }
      delete s.plan[ln]; delete s.planDraft[ln]; bump(s); audit('Spending plan', ln + ' back to the budget rule'); return { ok: true };
    }
    var q = d.rule || {}, ms = [], k;
    for (k = 0; k < (q.months || []).length; k++) { var mo = Math.round(Number(q.months[k])); if (!(mo >= 1 && mo <= 12)) return fail('fields'); if (ms.indexOf(mo) < 0) ms.push(mo); }
    var tm = Math.round(Number(q.times)), am = Number(q.amount);
    if (['w1', 'w2', 'w3', 'w4', 'spread'].indexOf(q.when) < 0 || !(tm >= 1 && tm <= 8) || !(am >= 0) || am > 100000000 || ['P1', 'P2', 'P3'].indexOf(q.prio) < 0) return fail('fields');
    var nr = { months: ms.sort(function (a, b) { return a - b; }), when: q.when, times: tm, amount: Math.round(am * 100) / 100, prio: q.prio };
    /* fixed: paid by the management, the section does not ask for it */
    if (q.fixed != null) nr.fixed = !!q.fixed;
    /* food: the request says people, quantity, price and what is left in the store */
    if (q.food != null) nr.food = !!q.food;
    if (prop) { nr.by = u.name; nr.at = nowIso; s.planDraft[ln] = nr; bump(s); audit('Spending plan', ln + ': proposed, ' + ms.length + ' months, ' + q.when + ', ' + tm + ' x K' + nr.amount); return { ok: true }; }
    s.plan[ln] = nr; delete s.planDraft[ln];
    bump(s); audit('Spending plan', ln + ': ' + ms.length + ' months, ' + q.when + ', ' + tm + ' x K' + s.plan[ln].amount);
    return { ok: true };
  }
  /* the Director confirms or refuses a change proposed by the Accountant; the Accountant can take a proposal back */
  if (t === 'plan_decide') {
    var yes = !!d.ok;
    if (yes ? (u.role !== 'director' && !u.admin) : (u.role !== 'director' && u.role !== 'accountant' && !u.admin)) return fail('role');
    var pl = finText(d.line, 20), dr = s.planDraft && s.planDraft[pl];
    if (!dr) return { ok: true };
    if (!s.plan) s.plan = {};
    if (yes) {
      if (dr.reset) delete s.plan[pl];
      else { s.plan[pl] = { months: dr.months, when: dr.when, times: dr.times, amount: dr.amount, prio: dr.prio }; if (dr.fixed != null) s.plan[pl].fixed = !!dr.fixed; if (dr.food != null) s.plan[pl].food = !!dr.food; }
    }
    delete s.planDraft[pl]; bump(s); audit('Spending plan', pl + ': change ' + (yes ? 'confirmed' : 'not confirmed'));
    return { ok: true };
  }
  if (t === 'week_money') {
    if (u.role !== 'accountant' && u.role !== 'director' && !u.admin) return fail('role');
    /* beta 1.24 (Christopher Mulenga, 9/12): the money of the month (expected, tranches, social budget) is written by the Director only;
       the accountants keep the balances read on the bank statements */
    if (d.kind !== 'cash' && d.kind !== 'bank' && u.role !== 'director' && !u.admin) return fail('role');
    /* beta 1.26 (Elisabeth, 14/12): Gloria tells the balances, Mulenga and Chiwele write them */
    if ((d.kind === 'cash' || d.kind === 'bank') && !finStmt(db, u)) return fail('role');
    /* two numbers for each week: the money expected, and the money received with its date */
    /* the money comes in the first, the second and the last week of the month: an indicative amount for each */
    if (d.kind === 'indicative') {
      if (['w1', 'w2', 'last'].indexOf(d.slot) < 0) return fail('fields');
      if (!s.tranche) s.tranche = {};
      if (d.amount === null || d.amount === '') delete s.tranche[d.slot];
      else { var ia = Number(d.amount); if (!(ia >= 0) || ia > 1000000000) return fail('fields'); s.tranche[d.slot] = ia; }
      bump(s); audit('Indicative money', d.slot + ' ' + (s.tranche[d.slot] != null ? 'K' + s.tranche[d.slot] : 'removed'));
      return { ok: true };
    }
    /* the social budget of the month, made every month by the office (Mauro, 8/12): one figure, with who wrote it and its revisions */
    if (d.kind === 'socbud') {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(d.month))) return fail('fields');
      if (!s.monthSoc) s.monthSoc = {};
      if (d.amount === null || d.amount === '') delete s.monthSoc[d.month];
      else {
        var sa = Math.round(Number(d.amount) * 100) / 100; if (!(sa >= 0) || sa > 1000000000) return fail('fields');
        var prev = s.monthSoc[d.month], lg = prev && prev.log ? prev.log.slice(-29) : [];
        lg.push({ amount: sa, at: nowIso, by: u.name });
        s.monthSoc[d.month] = { amount: sa, by: u.name, at: nowIso, log: lg };
      }
      bump(s); audit('Social budget of the month', d.month + ' ' + (s.monthSoc[d.month] ? 'K' + s.monthSoc[d.month].amount : 'removed'));
      return { ok: true };
    }
    /* one number for each month: the money expected in the month */
    if (d.kind === 'month') {
      if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(String(d.month))) return fail('fields');
      if (!s.monthExp) s.monthExp = {};
      if (!s.monthEur) s.monthEur = {};
      /* the money comes in euros: the euros and the exchange rate are kept, the Kwacha are euros x rate */
      var me = d.eur === null || d.eur === '' || d.eur == null ? null : Number(d.eur), mr = d.rate === null || d.rate === '' || d.rate == null ? null : Number(d.rate);
      if (me !== null && !(me >= 0 && me <= 100000000)) return fail('fields');
      if (mr !== null && !(mr > 0 && mr <= 10000)) return fail('fields');
      if (d.amount === null || d.amount === '') { delete s.monthExp[d.month]; delete s.monthEur[d.month]; }
      else {
        var ma = me !== null && mr !== null ? Math.round(me * mr * 100) / 100 : Number(d.amount);
        if (!(ma >= 0) || ma > 1000000000) return fail('fields');
        s.monthExp[d.month] = ma;
        if (me !== null && mr !== null) s.monthEur[d.month] = { eur: me, rate: mr }; else delete s.monthEur[d.month];
      }
      /* every change of the money expected in a month is kept: the first figure and its revisions */
      if (!s.monthLog) s.monthLog = {};
      var ml = s.monthLog[d.month] || (s.monthLog[d.month] = []);
      ml.push({ amount: s.monthExp[d.month] != null ? s.monthExp[d.month] : null, at: nowIso, by: u.name }); if (ml.length > 30) ml.splice(0, ml.length - 30);
      bump(s); audit('Money for the month', d.month + ' ' + (s.monthExp[d.month] != null ? 'expected K' + s.monthExp[d.month] + (s.monthEur[d.month] ? ' (EUR ' + s.monthEur[d.month].eur + ' x ' + s.monthEur[d.month].rate + ')' : '') : 'removed'));
      return { ok: true };
    }
    /* the cash counted in the bank and in the box: from that moment the cash is counted from this figure.
       Since the accounts (Chiwele, 1/12) it is the balance of an account: 'cash' alone is the social account */
    if (d.kind === 'cash' || d.kind === 'bank') {
      var aid = d.kind === 'cash' ? 'SOC' : String(d.acct || '');
      if (!finIsAcct(aid)) return fail('fields');
      var al = finAcctList(s, aid), an = '';
      for (var ai = 0; ai < FIN_ACCTS.length; ai++) if (FIN_ACCTS[ai][0] === aid) an = FIN_ACCTS[ai][1];
      if (d.amount === null || d.amount === '') { if (!al.length) return fail('fields'); al.pop(); bump(s); audit('Balance of an account', an + ': last one removed'); return { ok: true }; }
      var ca = Math.round(Number(d.amount) * 100) / 100;
      if (!(ca >= -1000000000 && ca <= 1000000000) || isNaN(ca)) return fail('fields');
      var cday = finIsDate(d.day) && d.day <= today ? d.day : today;
      al.push({ amount: ca, at: nowIso, day: cday, by: u.name }); if (al.length > 60) al.splice(0, al.length - 60);
      bump(s); audit('Balance of an account', an + ': K' + ca + ' on ' + cday);
      return { ok: true };
    }
    if (!finIsDate(d.week)) return fail('fields');
    var wk = finWeekKey(d.week), kind = d.kind === 'expected' ? 'expected' : 'received';
    if (!s.weeksExp) s.weeksExp = {};
    if (!s.weeksDate) s.weeksDate = {};
    if (d.amount === null || d.amount === '') {
      if (kind === 'expected') delete s.weeksExp[wk]; else { delete s.weeks[wk]; delete s.weeksDate[wk]; }
      bump(s); audit('Money for the week', wk + ' ' + kind + ' removed');
      return { ok: true };
    }
    var wm = Number(d.amount);
    if (!(wm >= 0)) return fail('fields');
    if (kind === 'expected') { s.weeksExp[wk] = wm; audit('Money for the week', wk + ' expected K' + wm); }
    else {
      var got = finIsDate(d.date) && d.date <= finAddDays(today, 1) ? d.date : today;
      s.weeks[wk] = wm; s.weeksDate[wk] = got; audit('Money for the week', wk + ' received K' + wm + ' on ' + got);
    }
    bump(s);
    return { ok: true };
  }

  if (t === 'user_save') {
    if (!u.admin) return fail('role');
    var nm = finText(d.name, 60);
    if (!d.id || !nm || FIN_ROLES.indexOf(d.role) < 0) return fail('fields');
    /* beta 1.38: the Gmail of the person, for the sign-in with Google; one person for each address */
    if (d.email !== undefined && String(d.email).trim()) { var dem = finMails(d.email); if (!dem) return fail('email'); for (var ei = 0; ei < db.users.length; ei++) if (db.users[ei].id !== String(d.id) && !db.users[ei].deleted && (finMails(db.users[ei].email) || []).some(function (y) { return y !== FIN_ADMIN_MAIL && dem.indexOf(y) >= 0; })) return fail('email_taken'); if (dem.indexOf(FIN_ADMIN_MAIL) >= 0 && !d.admin && !d.deleted) return fail('email_admin'); }
    x = finFind(db.users, d.id);
    if (!x) { if (!d.salt || !d.cred) return fail('pin'); x = { id: String(d.id), fails: 0, lockUntil: '' }; db.users.push(x); }
    if (d.deleted && x.id === u.id) return fail('self');
    var wasAdmin = !!x.admin && x.active !== false, willAdmin = !!d.admin && d.active !== false && !d.deleted;
    if (wasAdmin && !willAdmin) {
      var others = 0; for (var i = 0; i < db.users.length; i++) if (db.users[i] !== x && db.users[i].admin && db.users[i].active !== false) others++;
      if (!others) return fail('last_admin');
    }
    var was0 = { rev: finIsRev(x), parts: finRevParts(x).join() };
    x.name = nm; x.title = finText(d.title, 40); x.role = d.role; x.sections = (d.sections || []).map(String); x.reviews = (d.reviews || []).map(String).filter(function (p) { return p === 'S' || p === 'C' || p === 'E'; }); if (x.role === 'accountant' && !x.reviews.length && (d.reviews || []).indexOf('R') >= 0) x.reviews = ['R']; if (d.acctSee !== undefined) x.acctSee = !!d.acctSee; x.depDir = x.role === 'accountant' && Array.isArray(d.depDir) ? d.depDir.map(String).filter(function (k) { return finPart(k) === 'C'; }) : []; x.admin = !!d.admin; x.bankGo = !!d.bankGo; x.stmt = !!d.stmt; x.transfers = !!d.transfers; x.revBy = x.role === 'head' && ['S', 'C', 'E'].indexOf(d.revBy) >= 0 ? d.revBy : ''; x.active = d.active !== false && !d.deleted; if (d.deleted) x.deleted = true; else delete x.deleted;
    if (d.salt && d.cred) { x.salt = String(d.salt); x.cred = String(d.cred); x.fails = 0; x.lockUntil = ''; }
    if (d.email !== undefined) x.email = (finMails(d.email) || []).join(', ');
    /* the departments sent straight to a reviewer: one reviewer for each department, so a department ticked here leaves the others */
    var rd = []; (d.revDepts || []).slice(0, 80).forEach(function (c) { c = String(c); if (/^[A-Z]{3}$/.test(c) && rd.indexOf(c) < 0) rd.push(c); });
    x.revDepts = x.reviews.length && x.active ? rd : [];
    if (x.revDepts.length) for (var oi = 0; oi < db.users.length; oi++) {
      var ou = db.users[oi]; if (ou === x || !(ou.revDepts || []).length) continue;
      var kept = ou.revDepts.filter(function (c) { return x.revDepts.indexOf(c) < 0; });
      if (kept.length !== ou.revDepts.length) { audit('Departments moved', ou.revDepts.filter(function (c) { return kept.indexOf(c) < 0; }).join(', ') + ': from ' + ou.name + ' to ' + nm); ou.revDepts = kept; bump(ou); }
    }
    /* beta 1.63: the requests that waited for a reviewer who is switched off, or does not review any more, go to who reviews now */
    if (was0.rev && (!finIsRev(x) || was0.parts !== finRevParts(x).join())) db.requests.forEach(function (q) {
      if (q.status !== 'Review') return;
      var nd = finNamed(q), named = nd.indexOf(x.id) >= 0, can = finIsRev(x) && (q.stage === 'E' ? finIsEduRev(x) : finIsFin(x) && finTakesReq(x, q));
      if (named && can) return;
      var left = nd.filter(function (id) { return id !== x.id && finIsRev(finFind(db.users, id)); }), has = function (p) { return db.users.some(function (y) { return finIsRev(y) && y.id !== q.by && finRevParts(y).indexOf(p) >= 0; }); };
      if (!named && (nd.length || !q.stage || has(q.stage))) return;
      delete q.to; delete q.tos;
      if (left.length) { if (left.length === 1) q.to = left[0]; else q.tos = left; }
      else { if (q.stage && !has(q.stage)) q.stage = q.stage !== 'S' && has('S') ? 'S' : q.stage; else if (!q.stage && has('S')) q.stage = 'S'; finTickTo(s, db.users, q); }
      /* a request of a reviewer that nobody else can review goes to the Directors */
      if (!finNamed(q).length && !db.users.some(function (y) { return finCanRev(y, q) && finIsRev(y); })) { var qa = finFind(db.users, q.by); if (qa && finIsFin(qa) && finStraight(db.users, qa, q.section, finKind(q), s)) { delete q.stage; delete q.rvDraft; delete q.revLater; q.status = 'Waiting'; q.selfRev = true; finNoLine(q.items); if (!q.line) { q.line = 'none'; q.lineName = 'Not in the budget'; } } }
      touched(q, q.status === 'Waiting' ? 'Moved to the Director' : 'Moved to another reviewer', nm + ' does not review it any more');
    });
    bump(x); audit(d.deleted ? 'Person deleted' : 'Person saved', nm + ' (' + x.role + ')' + (x.revDepts.length ? ', reviews ' + x.revDepts.join(', ') : ''));
    return { ok: true };
  }
  if (t === 'pin') {
    if (!d.salt || !d.cred) return fail('fields');
    u.salt = String(d.salt); u.cred = String(d.cred); bump(u); audit('PIN changed', '');
    return { ok: true };
  }

  /* beta 1.34 (Mauro, 17/12): each person adds their signature once, in their settings; it is printed on the papers they sign */
  if (t === 'sig') {
    var sg = String(d.sig || '');
    if (sg && (!/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(sg) || sg.length > 40000)) return fail('fields');
    u.sig = sg; bump(u); audit(sg ? 'Signature added' : 'Signature taken off', '');
    return { ok: true };
  }
  /* the rule of the receipts of a department: Director or administrator */
  if (t === 'rcpt_rule') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var rsec = String(d.section || ''), rdays = Number(d.days);
    if (!/^[A-Z]{2,4}$/.test(rsec) || FIN_RCPT_DAYS.indexOf(rdays) < 0 || FIN_RCPT_BLOCK.indexOf(d.block) < 0) return fail('fields');
    if (!s.rcptRules) s.rcptRules = {};
    if (rdays === 0 && d.block === 'person') delete s.rcptRules[rsec]; else s.rcptRules[rsec] = { days: rdays, block: String(d.block) };
    bump(s); audit('Rule of the receipts', rsec + ': ' + (rdays ? rdays + ' days' : 'end of the month') + ', ' + d.block);
    return { ok: true };
  }
  /* the bank accounts of a department, with the money on Monday morning (Chiwele, 17/12). For a department of the commercial part the
     total becomes the balance of its account, so the approvals count it */
  if (t === 'dept_acct') {
    if (!finAcctSee(u)) return fail('role');
    var dsec = String(d.section || ''), dok = function (k) { return finIsAcct(k) || FIN_DEPTS.some(function (x) { return x[0] === k; }); }; if (!dok(dsec)) return fail('fields');
    /* beta 1.50: the account goes under another line */
    var dto = d.to ? String(d.to) : dsec; if (!dok(dto)) return fail('fields');
    if (!s.deptAccts) s.deptAccts = {};
    var dl = s.deptAccts[dsec] || (s.deptAccts[dsec] = []), da = finFind(dl, String(d.id || ''));
    if (d.clear) { if (!da) return fail('id'); dl.splice(dl.indexOf(da), 1); if (!dl.length) delete s.deptAccts[dsec]; if (da.amt != null) finAcctSum(s, finAcctKey(dsec), da.day || today, u.name, da.at || nowIso, true); bump(s); audit('Account of a department taken off', dsec + ' ' + da.name); return { ok: true }; }
    var dname = finText(d.name, 60), dno = finText(d.no, 40), dbank = finText(d.bank, 60);
    if (!d.id || !dname) return fail('fields');
    var damt = d.amt === '' || d.amt == null ? null : Math.round(Number(d.amt) * 100) / 100;
    if (damt !== null && (isNaN(damt) || !(damt >= -1000000000 && damt <= 1000000000))) return fail('amount');
    /* beta 1.54: the first account of a line that already had a balance. The same number of the same day is not a new reading */
    var held = !da && dto === dsec && damt !== null && !Object.keys(s.deptAccts).some(function (k) { return finAcctKey(k) === finAcctKey(dsec) && s.deptAccts[k].length; }) ? finAcctList(s, finAcctKey(dsec)).slice(-1)[0] : null;
    if (held && !(held.amount === damt && held.day === d.day)) held = null;
    if (!da) { if (dl.length >= 20) return fail('fields'); da = { id: String(d.id) }; dl.push(da); }
    /* beta 1.53: the same balance read on a later day is a new reading too */
    var later = finIsDate(d.day) && d.day <= today && !!da.day && d.day > da.day, moved = damt !== null && (damt !== da.amt || later);
    da.name = dname; da.no = dno; da.bank = dbank; if (d.cat != null) { if (FIN_ACCT_CATS.indexOf(d.cat) >= 0) da.cat = d.cat; else delete da.cat; }
    if (moved) { da.amt = damt; da.day = finIsDate(d.day) && d.day <= today ? d.day : today; da.by = u.name; da.at = nowIso; }
    var dfrom = finAcctKey(dsec), dline = finAcctKey(dto);
    if (dto !== dsec) { dl.splice(dl.indexOf(da), 1); if (!dl.length) delete s.deptAccts[dsec]; (s.deptAccts[dto] || (s.deptAccts[dto] = [])).push(da); }
    if (dfrom !== dline && da.amt != null) { finAcctSum(s, dfrom, da.day || today, u.name, da.at || nowIso, true); finAcctSum(s, dline, da.day || today, u.name, moved ? nowIso : da.at || nowIso, !moved); }
    else if (held) { da.by = held.by; da.at = held.at; held.from = 'accounts'; }
    else if (moved) finAcctSum(s, dline, da.day, u.name, nowIso);
    bump(s); audit('Account of a department', dsec + (dto !== dsec ? ' to ' + dto : '') + ' ' + dname + (moved ? ': K' + damt + ' on ' + da.day : ''));
    return { ok: true };
  }

  if (t === 'comment_new') {
    if (!db.comments) db.comments = [];
    if (!d.id || finFind(db.comments, d.id)) return fail('id');
    if (!finText(d.text)) return fail('comment');
    if (db.comments.length >= 3000) return fail('full');
    x = finCommentRec(d, nowIso, u.id, u.name, false);
    db.comments.push(x); bump(x);
    if (info) { info.comments.push(x); }
    audit('Comment on the app', x.page + ': ' + x.text.slice(0, 80));
    return { ok: true };
  }
  if (t === 'comment_done') {
    if (!u.admin) return fail('role');
    x = finFind(db.comments || [], d.id);
    if (!x) return fail('id');
    x.done = d.done !== false; x.doneBy = x.done ? u.name : ''; x.doneAt = x.done ? nowIso : '';
    if (!x.done && !x.ans) x.ans = 'opened again';
    bump(x); if (info) info.comments.push(x);
    return { ok: true };
  }

  /* the budget of a year, uploaded from Excel by the Director (Mauro, 15/12) */
  if (t === 'budget_save') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var by = Number(d.year);
    if (!(by >= finYear(s) && by <= finYear(s) + 1)) return fail('year');
    var bb = { sections: d.sections }, be = finBudgetOk(bb); if (be) return fail('budget');
    if (!s.budgets) s.budgets = {};
    s.budgets[by] = { year: by, sections: d.sections, by: u.name, at: nowIso, file: finText(d.file, 80) };
    /* the provision written in the file is newer than the one written in the app */
    if (s.provs && s.provs[by]) d.sections.forEach(function (x) { if (x.lines.some(function (l) { return /-00$/.test(String(l[0])); })) delete s.provs[by][x.code]; });
    for (var bk in s.budgets) if (s.budgets.hasOwnProperty(bk) && Number(bk) < finYear(s)) delete s.budgets[bk];
    finBudIn(s, by, function (l) { return d.sections.some(function (x) { return x.lines.some(function (z) { return z[0] === l; }); }); });
    bump(s); audit('Budget written', by + ': ' + d.sections.length + ' sections');
    return { ok: true };
  }
  /* beta 1.52 (Ana, 24/12): the budget of one department, written in the app, for the open year or the next one. The first time the open
     year is written, the app sends its budget (base), which until then is only in the app */
  if (t === 'dept_budget') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var ey = Number(d.year), ec = String(d.code), eb = null; if (!(ey >= finYear(s) && ey <= finYear(s) + 1)) return fail('year');
    if (!/^[A-Z]{3}$/.test(ec)) return fail('fields');
    if (s.budgets && s.budgets[ey]) eb = s.budgets[ey].sections.slice(); else if (ey === finYear(s)) { if (!Array.isArray(d.base)) return fail('fields'); eb = d.base.slice(); } else eb = [];
    var es = { code: ec, name: finText(d.name, 60), lines: d.lines }, ei2 = -1; eb.forEach(function (x, i) { if (x && x.code === ec) ei2 = i; }); if (ei2 >= 0) eb[ei2] = es; else eb.push(es);
    if (finBudgetOk({ sections: eb })) return fail('budget');
    if (!s.budgets) s.budgets = {}; var ew = s.budgets[ey];
    s.budgets[ey] = { year: ey, sections: eb, by: u.name, at: nowIso, file: ew && ew.file || '' };
    if (s.provs && s.provs[ey] && d.lines.some(function (l) { return /-00$/.test(String(l[0])); })) delete s.provs[ey][ec];
    finBudIn(s, ey, function (l) { return d.lines.some(function (z) { return z[0] === l; }); });
    bump(s); audit('Budget of a department', ey + ' ' + es.name + ': K' + Math.round(d.lines.reduce(function (n, l) { return n + l[5]; }, 0)));
    return { ok: true };
  }
  /* beta 1.60 (Mauro, 29/12): a finance reviewer adds a budget line from Budget, without a request. It starts at K 0 */
  if (t === 'line_add') {
    if (!finLineAdds(u)) return fail('role');
    var lc = String(d.section), ln = finText(d.name, 120); if (!/^[A-Z]{3}$/.test(lc)) return fail('section'); if (!ln) return fail('fields');
    var lk1 = finAddLine(s, lc, ln, u, { no: '' }, nowIso, d.total); if (!lk1) return fail('newline');
    bump(s); audit('New budget line', lk1 + ' ' + ln + (finLineAmt(d.total) ? ', K' + finLineAmt(d.total) + ' a year' : ''));
    return { ok: true };
  }
  /* beta 1.62: money moved from a budget line to another, or extra money for a line. Nothing changes until the Director approves */
  if (t === 'bud_ask') {
    if (!finLineAdds(u)) return fail('role');
    var mre = /^[A-Z]{2,4}-N?\d{2,3}$/, mf0 = String(d.from || ''), mt0 = String(d.to || ''), ma0 = finLineAmt(d.amount);
    if (!d.id || !ma0 || !finText(d.why, 200) || !mre.test(mt0) || !/^[A-Z]{2,4}$/.test(String(d.toSec)) || !finText(d.toName, 120)) return fail('fields');
    if (finFind(s.budMoves || [], String(d.id))) return fail('fields');
    if (mf0) {
      if (!mre.test(mf0) || !/^[A-Z]{2,4}$/.test(String(d.fromSec)) || !finText(d.fromName, 120)) return fail('fields');
      if (mf0 === mt0) return fail('bud_same'); if (finPart(d.fromSec) !== finPart(d.toSec)) return fail('bud_part');
    }
    finBudPush(s, { id: String(d.id), from: mf0, fromName: mf0 ? finText(d.fromName, 120) : '', fromSec: mf0 ? String(d.fromSec) : '', to: mt0, toName: finText(d.toName, 120), toSec: String(d.toSec), amount: ma0, why: finText(d.why, 200) }, u, nowIso);
    bump(s); audit('Budget change asked', (mf0 || 'extra money') + ' to ' + mt0 + ', K' + ma0);
    return { ok: true };
  }
  if (t === 'bud_decide' || t === 'bud_cancel') {
    var mo = finFind(s.budMoves || [], String(d.id)); if (!mo) return fail('id');
    if (t === 'bud_decide' ? u.role !== 'director' : !(mo.by === u.id || u.admin)) return fail('role');
    if (mo.status !== 'Waiting' || mo.year !== finYear(s)) return fail('bud_done');
    mo.status = t === 'bud_cancel' ? 'Cancelled' : d.ok ? 'Approved' : 'Not approved'; mo.decidedBy = u.name; mo.decidedAt = nowIso; if (finText(d.note, 200)) mo.note = finText(d.note, 200);
    bump(s); audit('Budget change: ' + mo.status, (mo.from || 'extra money') + ' to ' + mo.to + ', K' + mo.amount);
    return { ok: true };
  }
  /* the budget at the start of the year, saved once its amounts are complete. It can be saved again until a change is approved */
  if (t === 'bud_start') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var sy0 = finYear(s), sl = d.lines, sx = {}; if (Number(d.year) !== sy0) return fail('year');
    if (!Array.isArray(sl) || !sl.length || sl.length > 3000) return fail('fields');
    for (var si = 0; si < sl.length; si++) { var sr = sl[si]; if (!Array.isArray(sr) || !/^[A-Z]{2,4}-N?\d{2,3}$/.test(String(sr[0])) || sx[sr[0]] || typeof sr[2] !== 'number' || !(sr[2] >= 0) || sr[2] > 1e9 || !/^[A-Z]{2,4}$/.test(String(sr[3]))) return fail('fields'); sx[sr[0]] = 1; }
    var s00 = s.budStart && s.budStart[sy0]; if (s00 && (s.budMoves || []).some(function (m) { return m.year === sy0 && m.status === 'Approved' && m.decidedAt > s00.at; })) return fail('bud_moved');
    if (!s.budStart) s.budStart = {};
    s.budStart[sy0] = { at: nowIso, by: u.name, lines: sl.map(function (x) { return [String(x[0]), finText(x[1], 120), Math.round(x[2] * 100) / 100, String(x[3])]; }) };
    bump(s); audit('Starting budget saved', sy0 + ': K' + Math.round(sl.reduce(function (n, x) { return n + x[2]; }, 0)));
    return { ok: true };
  }
  if (t === 'dept_save') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var dc = String(d.code), dn = finText(d.name, 60), dx = null; if (!/^[A-Z]{3}$/.test(dc)) return fail('fields');
    (s.newDepts || []).forEach(function (x) { if (x.code === dc) dx = x; });
    if (d.off) {
      if (!dx || dx.off) return fail('id'); if (db.requests.some(function (q) { return q.section === dc && q.status !== 'Cancelled'; }) || (s.bank && s.bank[dc] && s.bank[dc].length) || (s.budgets && Object.keys(s.budgets).some(function (y) { return s.budgets[y].sections.some(function (z) { return z.code === dc; }); }))) return fail('dept_used');
      dx.off = true; if (s.revMap) delete s.revMap[dc]; bump(s); audit('Department taken off', dx.name); finAcctsLoad(s); return { ok: true };
    }
    if (!dn) return fail('fields');
    var dlow = dn.toLowerCase(); if (FIN_DEPTS.some(function (x) { return x[0] !== dc && x[1].toLowerCase() === dlow; })) return fail('dept_name');
    if (dx && !dx.off) { dx.name = dn; if (dx.part !== 'C') { if (d.edu) dx.edu = true; else delete dx.edu; } }
    else {
      if (FIN_DEPTS.some(function (x) { return x[0] === dc; }) || FIN_EDU.indexOf(dc) >= 0 || finIsAcct(dc) || db.requests.some(function (q) { return q.section === dc; })) return fail('dept_code');
      if ((s.newDepts || []).length >= 60) return fail('fields');
      s.newDepts = (s.newDepts || []).filter(function (x) { return x.code !== dc; }); dx = { code: dc, name: dn, part: d.part === 'C' ? 'C' : 'S', by: u.name, at: nowIso }; if (dx.part === 'S' && d.edu) dx.edu = true; s.newDepts.push(dx);
    }
    bump(s); audit('Department', dn + ' (' + dc + (dx.part === 'C' ? ', commercial' : dx.edu ? ', education' : ', social') + ')'); finAcctsLoad(s);
    return { ok: true };
  }
  if (t === 'rev_map') {
    if (!u.admin) return fail('role');
    var rc = String(d.code), rk = finText(d.k, 60), rs = d.step === 'E' ? 'E' : 'F', rx = d.id ? finFind(db.users, String(d.id)) : null;
    if (!/^[A-Z]{3}$/.test(rc) || rk === '__proto__') return fail('fields');
    if (d.id && (!rx || !finTickOk(rx, rc, rs))) return fail('to');
    if (!s.revMap) s.revMap = {};
    /* a department set before on the profile of a reviewer moves here, on its step */
    var ro = finAssigned(db.users, rc, ''), rm = s.revMap[rc] || {};
    if (ro) { var rsd = finTickSeed(db.users, rc); for (var rst in rsd) if (!rm[rst]) rm[rst] = rsd[rst]; db.users.forEach(function (x) { if ((x.revDepts || []).indexOf(rc) >= 0) { x.revDepts = x.revDepts.filter(function (c) { return c !== rc; }); bump(x); } }); }
    var rt = rm; if (rk) { if (!rm.acts) rm.acts = {}; rt = rm.acts[rk] || (rm.acts[rk] = {}); if (d.n) rt.n = finText(d.n, 120); if (d.p) rt.p = finText(d.p, 60); }
    /* beta 1.55: d.on puts one reviewer in or out and leaves the others; without it (an app of before) the reviewer is the only one */
    var rl0 = finTickIds(rt[rs]).filter(function (id) { var y = finFind(db.users, id); return y && finTickOk(y, rc, rs); }), ron = d.on === undefined ? (rx ? [rx.id] : []) : rl0.filter(function (id) { return !rx || id !== rx.id; }).concat(rx && d.on ? [rx.id] : []);
    if (ron.length) rt[rs] = ron.length === 1 ? ron[0] : ron; else delete rt[rs];
    if (rk && !rt.E && !rt.F) delete rm.acts[rk]; if (rm.acts && !Object.keys(rm.acts).length) delete rm.acts;
    if (!rm.E && !rm.F && !rm.acts) delete s.revMap[rc]; else s.revMap[rc] = rm;
    bump(s); audit('Who reviews', rc + (rk ? ' ' + (rt.n || rk) : '') + (rs === 'E' ? ', first review: ' : ', review: ') + (ron.map(function (id) { return finFind(db.users, id).name; }).join(' or ') || 'the usual reviewer'));
    return { ok: true };
  }
  /* beta 1.48 (Mauro, 23/12): each department of the budget has a provision line (code -00) for unplanned expenses, at K 0 until its amount is written */
  /* beta 1.51 (Chiwele, 24/12): the money planned in a month on each budget line; what is outside the budget has the line SEC-none */
  if (t === 'month_plan') {
    if (!/^20\d\d-(0[1-9]|1[0-2])$/.test(String(d.ym)) || !d.lines || typeof d.lines !== 'object') return fail('fields');
    var mk, mn = 0, mo = {}, me;
    for (mk in d.lines) if (d.lines.hasOwnProperty(mk)) {
      mn++; me = d.lines[mk]; if (!/^[A-Z]{2,4}-[A-Za-z0-9]{1,8}$/.test(mk) || !me || typeof me !== 'object') return fail('fields');
      if (!finMonthWrites(u, mk.split('-')[0])) return fail('role');
      if (me.a != null && (typeof me.a !== 'number' || !(me.a >= 0) || me.a > 1e9)) return fail('amount');
      mo[mk] = { a: me.a == null ? null : Math.round(me.a * 100) / 100, n: finText(me.n, 200) };
    }
    if (!mn || mn > 200) return fail('fields');
    if (!s.monthPlan) s.monthPlan = {};
    var mm = s.monthPlan[d.ym] || (s.monthPlan[d.ym] = {});
    for (mk in mo) if (mo.hasOwnProperty(mk)) { if (mo[mk].a == null && !mo[mk].n) { delete mm[mk]; continue; } mm[mk] = { by: u.name }; if (mo[mk].a != null) mm[mk].a = mo[mk].a; if (mo[mk].n) mm[mk].n = mo[mk].n; }
    if (!Object.keys(mm).length) delete s.monthPlan[d.ym];
    var mks = Object.keys(s.monthPlan).sort(); while (mks.length > 24) delete s.monthPlan[mks.shift()];
    bump(s); audit('Plan of the month', d.ym + ': ' + (mn === 1 ? Object.keys(mo)[0] + (mo[Object.keys(mo)[0]].a != null ? ' K' + mo[Object.keys(mo)[0]].a : '') : mn + ' lines'));
    return { ok: true };
  }
  if (t === 'prov_set') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var py = finYear(s), pk, pn = 0;
    if (Number(d.year) !== py) return fail('year');
    if (!d.amounts || typeof d.amounts !== 'object') return fail('fields');
    for (pk in d.amounts) if (d.amounts.hasOwnProperty(pk)) { pn++; if (!/^[A-Z]{2,4}$/.test(pk) || typeof d.amounts[pk] !== 'number' || !(d.amounts[pk] >= 0) || d.amounts[pk] > 1e9) return fail('amount'); }
    if (!pn || pn > 80) return fail('fields');
    if (!s.provs) s.provs = {}; if (!s.provs[py]) s.provs[py] = {};
    for (pk in d.amounts) if (d.amounts.hasOwnProperty(pk)) s.provs[py][pk] = Math.round(d.amounts[pk] * 100) / 100;
    finBudIn(s, py, function (l, c) { return /-00$/.test(l) && d.amounts.hasOwnProperty(c); });
    bump(s); audit('Provision written', py + ': ' + Object.keys(d.amounts).map(function (k) { return k + ' K' + d.amounts[k]; }).join(', '));
    return { ok: true };
  }
  /* closing the year: its figures are kept, the approved requests not paid go to the new year, the new budget opens */
  if (t === 'year_close') {
    if (u.role !== 'director' && !u.admin) return fail('role');
    var cy = finYear(s);
    if (Number(d.year) !== cy) return fail('year');
    if (!s.budgets || !s.budgets[cy + 1]) return fail('nobudget');
    if (!d.report || typeof d.report !== 'object' || JSON.stringify(d.report).length > 300000) return fail('fields');
    var car = Array.isArray(d.carried) ? d.carried.filter(function (id) { return !!finFind(db.requests, id); }).slice(0, 3000) : [];
    if (!s.closed) s.closed = {};
    s.closed[cy] = { year: cy, by: u.name, at: nowIso, report: d.report, carried: car.length };
    s.carried = car; s.year = cy + 1; s.countFrom = (cy + 1) + '-01-01';
    delete s.budgets[cy]; if (s.provs) delete s.provs[cy];
    /* the start and the changes of the year are in the report just kept */
    if (s.budStart) delete s.budStart[cy]; if (s.budMoves) s.budMoves = s.budMoves.filter(function (m) { return m.year !== cy; });
    bump(s); audit('Year closed', cy + ': ' + car.length + ' approved requests not paid go to ' + (cy + 1));
    return { ok: true };
  }
  if (t === 'req_wipe') {
    if (!u.admin) return fail('role');
    if (d.confirm !== 'DELETE') return fail('fields');
    var gone = db.requests; db.requests = []; db.seq = 0;
    /* beta 1.30, start clean (Mauro, 15/12): the vouchers and the money written while testing go too; people, PINs, rules, plan, budgets and comments stay */
    if (d.all) {
      gone = { requests: gone, vouchers: db.vouchers || [], settings: {} };
      db.vouchers = [];
      ['weeks', 'weeksDate', 'weeksExp', 'monthExp', 'monthEur', 'monthLog', 'tranche', 'cash', 'bank', 'monthSoc', 'deposits', 'fixedPaid', 'carried', 'deptAccts', 'deptTotals'].forEach(function (k) { if (s[k] != null) { gone.settings[k] = s[k]; delete s[k]; } });
      s.countFrom = finYear(s) + '-01-01';
    }
    else if ((db.vouchers || []).length) { gone = { requests: gone, vouchers: db.vouchers, settings: {} }; db.vouchers = []; }      /* beta 1.63: a voucher without its requests stays nowhere */
    for (var wi = 0; wi < db.deadlines.length; wi++) if (db.deadlines[wi].asked) { db.deadlines[wi].asked = ''; bump(db.deadlines[wi]); }
    bump(s); s.wipeRev = db.rev;
    if (info) info.wipe = gone;
    var gn = Array.isArray(gone) ? gone.length : gone.requests.length;
    audit(d.all ? 'Started clean' : 'All requests deleted', gn + (gn === 1 ? ' request' : ' requests') + (d.all ? ', ' + gone.vouchers.length + ' vouchers and the money written' : ''));
    return { ok: true };
  }

  /* everything below changes one request */
  /* the reviewer groups requests that are one need: each request keeps its record and amounts */
  if (t === 'req_group') {
    var gl = (d.ids || []).map(function (id) { return finFind(db.requests, id); });
    if (!gl.length || gl.some(function (x) { return !x; })) return fail('fields');
    if (gl.some(function (x) { return !finAtStep(u, x, true) || ['Review', 'Waiting', 'Next week'].indexOf(x.status) < 0; })) return fail('role');
    var gn = d.name == null ? '' : finText(d.name, 60);
    if (d.name != null && (!gn || gl.length < 2)) return fail('fields');
    var gid = gn ? 'g' + gl[0].id : '';
    gl.forEach(function (x) { if (gn) x.grp = { id: gid, name: gn }; else delete x.grp; touched(x, gn ? 'Grouped as one need' : 'Taken out of the group', gn); });
    return { ok: true };
  }
  /* the payment voucher of the dossier (beta 1.20): after the payment, several paid requests on one voucher, as on paper */
  /* beta 1.27: the fixed payments of each account (Chiwele): an estimate, then the real amount when paid */
  if (t === 'acct_line') {
    if (!finPays(u) && u.role !== 'director' && !u.admin) return fail('role');
    if (!db.settings) db.settings = {};
    var aL = db.settings.acctLines || (db.settings.acctLines = []), aid2 = String(d.id || ''), ax = finFind(aL, aid2);
    if (d.clear) { if (!ax) return fail('id'); ax.off = true; bump(db.settings); audit('Account line taken off', ax.name); finAcctsLoad(db.settings); return { ok: true }; }
    var aname = finText(d.name, 40); if (!aname) return fail('fields');
    for (var ai2 = 0; ai2 < FIN_ACCTS.length; ai2++) if (FIN_ACCTS[ai2][1].toLowerCase() === aname.toLowerCase() && FIN_ACCTS[ai2][0] !== aid2) return fail('id');
    if (!ax) { if (!/^AC[0-9a-z]{3,14}$/.test(aid2) || finIsAcct(aid2)) return fail('fields'); ax = { id: aid2, part: d.part === 'C' ? 'C' : 'S' }; aL.push(ax); }
    ax.name = aname; if (d.no != null) ax.no = finText(d.no, 40); if (d.bank != null) ax.bank = finText(d.bank, 60); ax.by = u.name; ax.at = nowIso;
    bump(db.settings); audit('Account line', aname + (ax.part === 'C' ? ', commercial' : ', social')); finAcctsLoad(db.settings);
    return { ok: true };
  }
  if (t === 'fixed_save' || t === 'fixed_paid') {
    if (!finPays(u) && u.role !== 'director' && !u.admin) return fail('role');
    if (!db.settings) db.settings = {};
    var fs = db.settings, fl = fs.fixed || (fs.fixed = []), fp = fs.fixedPaid || (fs.fixedPaid = []);
    if (t === 'fixed_save') {
      var fx = finFind(fl, d.id);
      if (d.clear) { if (!fx) return fail('id'); fl.splice(fl.indexOf(fx), 1); bump(fs); audit('Fixed payment taken off', fx.acct + ' ' + fx.kind); return { ok: true }; }
      if (!d.id || !finIsAcct(String(d.acct || '')) || !FIN_FIXED.some(function (k) { return k[0] === d.kind; })) return fail('fields');
      if ((d.kind === 'vat' || d.kind === 'profit') && String(d.acct) === 'SOC') return fail('fields');
      var fe = Math.round(Number(d.est) * 100) / 100; if (!(fe >= 0 && fe <= 1000000000)) return fail('amount');
      if (!fx && d.kind !== 'other' && fl.some(function (f) { return f.acct === String(d.acct) && f.kind === d.kind; })) return fail('id');
      /* beta 1.34 (Chiwele, 17/12): another payment that comes back every month (rent, a loan), with its name */
      if ((fx ? fx.kind : d.kind) === 'other' && !finText(d.name, 60) && !(fx && fx.name)) return fail('fields');
      if (!fx) { fx = { id: String(d.id), acct: String(d.acct), kind: d.kind }; fl.push(fx); }
      else if (String(d.acct) !== fx.acct) { if ((fx.kind === 'vat' || fx.kind === 'profit') && String(d.acct) === 'SOC') return fail('fields'); if (fx.kind !== 'other' && fl.some(function (f) { return f !== fx && f.acct === String(d.acct) && f.kind === fx.kind; })) return fail('id'); audit('Fixed payment account', fx.kind + ' ' + fx.acct + ' to ' + d.acct); fx.acct = String(d.acct); }
      if (fx.kind === 'other' && finText(d.name, 60)) fx.name = finText(d.name, 60);
      if (d.day != null && d.day !== '') { var fdy = Number(d.day); if (!(fdy >= 1 && fdy <= 31 && fdy === Math.floor(fdy))) return fail('fields'); fx.day = fdy; }
      if (d.every != null && d.every !== '') { var fev = Number(d.every); if (!(fev >= 1 && fev <= 12 && fev === Math.floor(fev))) return fail('fields'); fx.every = fev; }
      if (d.from != null && d.from !== '') { if (!/^\d{4}-\d{2}$/.test(String(d.from)) || Number(String(d.from).slice(5, 7)) < 1 || Number(String(d.from).slice(5, 7)) > 12) return fail('fields'); fx.from = String(d.from); }
      fx.est = fe; fx.by = u.name; fx.at = nowIso; bump(fs); audit('Fixed payment estimate', fx.acct + ' ' + fx.kind + ' K' + fe);
      return { ok: true };
    }
    var fi = finFind(fl, d.item); if (!fi) return fail('id');
    var fm = /^\d{4}-\d{2}$/.test(String(d.month || '')) ? String(d.month) : today.slice(0, 7), fo = finFixPaid(fs, fi.id, fm);
    if (d.clear) { if (!fo) return fail('id'); fp.splice(fp.indexOf(fo), 1); bump(fs); audit('Fixed payment not paid', fi.acct + ' ' + fi.kind + ' ' + fm); return { ok: true }; }
    if (fo) return fail('id');
    var fa = Math.round(Number(d.amount) * 100) / 100; if (!(fa >= 0 && fa <= 1000000000)) return fail('amount');
    if (d.date && (!finIsDate(d.date) || d.date > today)) return fail('date');
    fp.push({ item: fi.id, acct: fi.acct, kind: fi.kind, month: fm, amount: fa, date: d.date || today, by: u.name, at: nowIso });
    if (fp.length > 600) fp.splice(0, fp.length - 600);
    bump(fs); audit('Fixed payment paid', fi.acct + ' ' + fi.kind + ' ' + fm + ' K' + fa);
    return { ok: true };
  }
  /* beta 1.26 (Elisabeth, 14/12): who goes to the bank also puts money in; it adds to the balance of the account */
  if (t === 'deposit') {
    if (!finBankGo(db, u)) return fail('role');
    if (!db.settings) db.settings = {};
    var ds = db.settings, dps = ds.deposits || (ds.deposits = []);
    if (d.clear) { var dx = finFind(dps, d.id); if (!dx) return fail('id'); if (dx.byId !== u.id && !u.admin) return fail('role'); dps.splice(dps.indexOf(dx), 1); bump(ds); audit('Money put in the bank taken back', dx.acct + ' K' + dx.amount); return { ok: true }; }
    if (!d.id || finFind(dps, d.id)) return fail('id');
    if (!finIsAcct(String(d.acct || ''))) return fail('fields');
    var dpa = Math.round(Number(d.amount) * 100) / 100; if (!(dpa > 0 && dpa <= 1000000000)) return fail('amount');
    if (d.date && (!finIsDate(d.date) || d.date > today)) return fail('date');
    var dpf = saveFile(d.photo, 'deposit-' + d.id);
    dps.push({ id: String(d.id), acct: String(d.acct), amount: dpa, date: d.date || today, note: finText(d.note, 200), photo: dpf || '', by: u.name, byId: u.id, at: nowIso });
    if (dps.length > 300) dps.splice(0, dps.length - 300);
    bump(ds); audit('Money put in the bank', String(d.acct) + ' K' + dpa + ' on ' + (d.date || today));
    return { ok: true };
  }
  if (t === 'voucher_new') {
    if (!finVouch(u)) return fail('role');
    if (!db.vouchers) db.vouchers = [];
    if (!d.id || finFind(db.vouchers, d.id)) return fail('id');
    var vno = finText(d.no, 12), vl = d.lines || [], vlines = [], vtot = 0;
    if (!vno) return fail('no');
    for (var vi = 0; vi < db.vouchers.length; vi++) if (db.vouchers[vi].no === vno && !db.vouchers[vi].cancelled) return fail('again');
    if (!vl.length || vl.length > 20) return fail('fields');
    if (d.date && !finIsDate(d.date)) return fail('fields');
    for (vi = 0; vi < vl.length; vi++) {
      var vr = vl[vi] ? finFind(db.requests, vl[vi].id) : null;
      if (!vr || vr.status !== 'Paid' || vr.voucher || vlines.some(function (x) { return x.id === vr.id; })) return fail('status');
      var va = finPaid(vr); if (!(va > 0)) return fail('amount');
      vlines.push({ id: vr.id, no: vr.no || '', acct: finText(vl[vi].acct, 24) || 'CYP', what: finText(vl[vi].what, 80) || finText(vr.what, 80), amount: va, receipt: !!vr.receipt || !!vl[vi].receipt });
      vtot += va;
    }
    var kind = d.kind === 'assoc' || d.kind === 'cond' ? d.kind : '';
    /* the actual total, written by hand when the cash is rounded (Mauro, 8/12): optional, next to the total of the lines */
    var vact = d.actual === '' || d.actual == null ? null : Math.round(Number(d.actual) * 100) / 100;
    if (vact !== null && !(vact > 0 && vact <= 100000000)) return fail('amount');
    var vo = { id: String(d.id), no: vno, date: d.date || today, project: finText(d.project, 40), cheque: finText(d.cheque, 30), transfer: finText(d.transfer, 40), payee: finText(d.payee, 60), recBy: finText(d.recBy, 60), kind: kind,
      lines: vlines, total: Math.round(vtot * 100) / 100, actual: vact, by: u.id, byName: u.name, at: nowIso, cancelled: null };
    db.vouchers.push(vo); bump(vo);
    vlines.forEach(function (x) { var q = finFind(db.requests, x.id); q.voucher = vno; q.voucherId = vo.id; if (x.receipt && !q.receipt) { q.receipt = true; q.receiptBy = u.name; q.receiptAt = nowIso; q.receiptTick = true; } touched(q, 'Payment voucher', 'nr ' + vno + (x.receipt ? ', receipt checked' : '')); });
    audit('Payment voucher', 'nr ' + vno + ', K' + vo.total);
    return { ok: true };
  }
  /* the two marks of the paper (Elisabeth, 8/12): the red R by a line, receipt checked; the red R on top, recorded in her Excel file */
  if (t === 'voucher_tick') {
    if (!finVouch(u)) return fail('role');
    var tv = finFind(db.vouchers || [], d.id), on2 = !!d.on;
    if (!tv || tv.cancelled) return fail('id');
    if (d.what === 'actual') {
      var na = d.value === '' || d.value == null ? null : Math.round(Number(d.value) * 100) / 100;
      if (na !== null && !(na > 0 && na <= 100000000)) return fail('amount');
      tv.actual = na; bump(tv); audit('Voucher actual total', 'nr ' + tv.no + ': ' + (na === null ? 'none' : 'K' + na)); return { ok: true };
    }
    if (d.what === 'recorded') { tv.recorded = on2; tv.recordedBy = on2 ? u.name : ''; tv.recordedAt = on2 ? nowIso : ''; bump(tv); audit(on2 ? 'Voucher recorded in the Excel file' : 'Voucher not recorded', 'nr ' + tv.no); return { ok: true }; }
    if (d.what !== 'receipt') return fail('fields');
    var tl = null; for (var ti = 0; ti < tv.lines.length; ti++) if (tv.lines[ti].id === d.req) tl = tv.lines[ti];
    var tq = tl ? finFind(db.requests, tl.id) : null; if (!tl || !tq) return fail('id');
    if (!finRcptOf(db.users, u, tq)) return fail('role');
    if (tq.status !== 'Paid') return fail('status');
    tl.receipt = on2; bump(tv);
    tq.receipt = on2; tq.receiptBy = on2 ? u.name : ''; tq.receiptAt = on2 ? nowIso : ''; if (on2) tq.receiptTick = true; else delete tq.receiptTick;
    touched(tq, on2 ? 'Receipt checked' : 'Receipt not checked', 'voucher nr ' + tv.no);
    return { ok: true };
  }
  if (t === 'voucher_save') {
    if (!finVouch(u)) return fail('role');
    if (!db.vouchers) db.vouchers = [];
    if (!d.id) return fail('id');
    var sv = finFind(db.vouchers, d.id), sno = finText(d.no, 12), sl = d.lines || [], slines = [], stot = 0;
    if (sv && sv.cancelled) return fail('status');
    /* the same name for every voucher: the number alone, digits (Elisabeth, 8/12) */
    if (!/^\d{1,8}$/.test(sno)) return fail('no');
    sno = String(Number(sno));
    for (var si = 0; si < db.vouchers.length; si++) { var ov = db.vouchers[si]; if (ov.id !== d.id && !ov.cancelled && String(Number(ov.no)) === sno) return fail('again'); }
    var fin = !!d.final || !!(sv && sv.status !== 'draft');
    if (sl.length > 30 || (fin && !sl.length)) return fail('fields');
    /* one bank account for each voucher (Mauro, 9/12) */
    var sbank = d.bank == null ? (sv && sv.bank) || '' : String(d.bank);
    if (sbank && !FIN_ACCTS.some(function (a) { return a[0] === sbank; })) return fail('fields');
    if (fin && !sbank) return fail('bank');
    if (d.date && !finIsDate(d.date)) return fail('fields');
    var sact = d.actual === '' || d.actual == null ? null : Math.round(Number(d.actual) * 100) / 100;
    if (sact !== null && !(sact > 0 && sact <= 100000000)) return fail('amount');
    for (si = 0; si < sl.length; si++) {
      var sr = sl[si] ? finFind(db.requests, sl[si].id) : null;
      /* beta 1.22 (Mauro, 9/12): the voucher is made after the approval, before the money is taken from the bank */
      if (!sr || (sr.status !== 'Paid' && sr.status !== 'Approved') || slines.some(function (x) { return x.id === sr.id; })) return fail('status');
      /* beta 1.26: the part of the request on this voucher; what is left goes on another voucher */
      var srest = finVRest(db, sr, d.id); if (!(srest > 0.005)) return fail('status');
      var sa2 = sl[si].amount === '' || sl[si].amount == null ? srest : Math.round(Number(sl[si].amount) * 100) / 100;
      if (!(sa2 > 0) || sa2 > srest + 0.005) return fail('part');
      /* beta 1.50: the items on this voucher; without them the line is a part of the whole request, as before */
      var sn = (sr.items || []).length, sit = null, stk = finVItems(db, sr.id, d.id), sold = sv ? sv.lines.filter(function (x) { return x.id === sr.id; })[0] : null, sx;
      if (sn > 1) {
        if (Array.isArray(sl[si].items)) {
          sit = []; for (sx = 0; sx < sl[si].items.length; sx++) { var six = Number(sl[si].items[sx]); if (!(six >= 0 && six < sn) || six !== Math.floor(six) || sit.indexOf(six) >= 0) return fail('fields'); if (stk[six]) return fail('item'); sit.push(six); }
          if (!sit.length) return fail('fields');
          sit.sort(function (a, b) { return a - b; });
        } else if (sold && sold.items && Math.abs(sold.amount - sa2) < 0.005) sit = sold.items;
        else if (Object.keys(stk).length) { sit = []; for (sx = 0; sx < sn; sx++) if (!stk[sx]) sit.push(sx); }
        if (sit && (!sit.length || sit.length === sn)) sit = null;
      }
      /* the receipt is Elisabeth's tick (Mauro, 9/12): others keep what is there */
      var srec = sr.status === 'Paid' && (finRcptOf(db.users, u, sr) ? !!sl[si].receipt : !!sr.receipt);
      slines.push({ id: sr.id, no: sr.no || '', acct: finText(sl[si].acct, 24) || 'CYP', what: finText(sl[si].what, 80) || finText(sr.what, 80), amount: sa2, receipt: srec });
      if (sit) slines[slines.length - 1].items = sit;
      stot += sa2;
    }
    var before = sv ? sv.lines.map(function (x) { return x.id; }) : [];
    if (!sv) { sv = { id: String(d.id), by: u.id, byName: u.name, at: nowIso, cancelled: null, lines: [] }; db.vouchers.push(sv); }
    var wasFinal = sv.status !== 'draft' && before.length > 0 && !!sv.no;
    sv.no = sno; sv.date = d.date || sv.date || today; sv.project = finText(d.project, 40); sv.cheque = finText(d.cheque, 30); sv.transfer = finText(d.transfer, 40); sv.payee = finText(d.payee, 60); sv.recBy = finText(d.recBy, 60);
    sv.kind = d.kind === 'assoc' || d.kind === 'cond' ? d.kind : ''; sv.bank = sbank; sv.actual = sact; sv.recorded = !!d.recorded; sv.lines = slines; sv.total = Math.round(stot * 100) / 100;
    sv.status = fin ? 'final' : 'draft'; sv.editBy = u.name; sv.editAt = nowIso; bump(sv);
    /* the requests: the ones taken off are free again; the ones on it carry its number and, with R, their receipt */
    db.requests.forEach(function (q) {
      var on = slines.filter(function (x) { return x.id === q.id; })[0];
      if (before.indexOf(q.id) >= 0 && !on) { finVSet(db, q); touched(q, 'Taken off a payment voucher', 'nr ' + sno); return; }
      if (!on) return;
      var isNew = before.indexOf(q.id) < 0, ch = isNew || !!q.voucherDraft !== !fin;
      finVSet(db, q);
      /* a part before the last: the receipt stays with the request, on the voucher of the last part */
      var lastV = finVLast(db, q);
      if (finVParts(db, q.id).length > 1 && (!lastV || lastV.id !== sv.id)) { on.receipt = !!q.receipt; return void ((isNew || ch) && touched(q, fin ? 'Payment voucher' : 'Payment voucher, draft', 'nr ' + sno + ', K' + on.amount + ' of K' + finFull(q))); }
      if (!!q.receipt !== on.receipt) { q.receipt = on.receipt; q.receiptBy = on.receipt ? u.name : ''; q.receiptAt = on.receipt ? nowIso : ''; if (on.receipt) q.receiptTick = true; else delete q.receiptTick; touched(q, on.receipt ? 'Receipt checked' : 'Receipt not checked', 'voucher nr ' + sno); }
      if (isNew || ch) touched(q, fin ? 'Payment voucher' : 'Payment voucher, draft', 'nr ' + sno + (on.amount < finFull(q) - 0.005 ? ', K' + on.amount + ' of K' + finFull(q) : ''));
    });
    audit(fin ? (wasFinal ? 'Payment voucher changed' : 'Payment voucher') : 'Payment voucher, draft', 'nr ' + sno + ', K' + sv.total);
    return { ok: true };
  }
  /* beta 1.22 (Mauro, 9/12): Stefano or Gloria take the money of a voucher from the bank and keep the bank's paper;
     Elisabeth puts the dossier together; Mulenga or Chiwele check it before it is stored */
  if (t === 'voucher_withdraw') {
    if (!finBankGo(db, u)) return fail('role');
    var wv = finFind(db.vouchers || [], d.id);
    if (!wv || wv.cancelled) return fail('id');
    if (wv.status === 'draft') return fail('status');
    if (d.clear) { if (wv.dossier) return fail('status'); delete wv.withdraw; bump(wv); audit('Withdrawal taken back', 'voucher nr ' + wv.no); return { ok: true }; }
    var wa = d.amount === '' || d.amount == null ? finVCash(db, wv) : Math.round(Number(d.amount) * 100) / 100;
    if (!(wa > 0 && wa <= 100000000)) return fail('amount');
    if (d.date && (!finIsDate(d.date) || d.date > finAddDays(today, 1))) return fail('date');
    var wf = saveFile(d.photo, 'withdrawal-' + wv.id);
    wv.withdraw = { date: d.date || today, amount: wa, by: u.name, at: nowIso, note: finText(d.note, 200), photo: wf || (wv.withdraw && wv.withdraw.photo) || '' };
    bump(wv);
    db.requests.forEach(function (q) { if (q.voucherId === wv.id && !finByTransfer(db, q)) touched(q, 'Money taken from the bank', 'voucher nr ' + wv.no); });
    audit('Money taken from the bank', 'voucher nr ' + wv.no + ', K' + wa);
    return { ok: true };
  }
  if (t === 'voucher_dossier') {
    var dv = finFind(db.vouchers || [], d.id), dw = d.what, don = !!d.on;
    if (!dv || dv.cancelled) return fail('id');
    if (dw === 'dossier') {
      if (!finCloses(db.users, db.requests, u, dv) && (d.on || !finPays(u))) return fail('role');
      if (don) {
        if (dv.status === 'draft') return fail('status');
        /* beta 1.26: the money of the transfers does not go through a withdrawal; the receipt goes with the voucher of the last part */
        if (!dv.withdraw && dv.lines.some(function (l) { var lq = finFind(db.requests, l.id); return !lq || !finByTransfer(db, lq); })) return fail('status');
        for (var di = 0; di < dv.lines.length; di++) { var dk = finLineLack(db, dv, dv.lines[di]); if (dk) return fail(dk === 'proof' ? 'proof' : 'receipts'); }
        /* beta 1.35 (Mauro, 17/12): one end step. Elisabeth closes the dossier, and it is stored with it */
        dv.dossier = { by: u.name, at: nowIso }; dv.stored = { by: u.name, at: nowIso, auto: true };
      } else { if (dv.stored && !dv.stored.auto && !finPays(u)) return fail('status'); delete dv.dossier; delete dv.stored; }
    } else if (dw === 'stored') {
      if (!finPays(u)) return fail('role');
      if (don) { if (!dv.dossier) return fail('status'); dv.stored = { by: u.name, at: nowIso }; } else delete dv.stored;
    } else return fail('fields');
    bump(dv);
    audit(dw === 'dossier' ? (don ? 'Dossier complete' : 'Dossier not complete') : (don ? 'Dossier checked and stored' : 'Dossier not stored'), 'voucher nr ' + dv.no);
    return { ok: true };
  }
  /* beta 1.37 (Elisabeth, 18/12): a final voucher goes back to the drafts, until its money is taken from the bank */
  if (t === 'voucher_reopen') {
    if (!finVouch(u)) return fail('role');
    var ov2 = finFind(db.vouchers || [], d.id);
    if (!ov2 || ov2.cancelled || ov2.status === 'draft') return fail('status');
    if (ov2.withdraw) return fail('withdrawn');
    ov2.status = 'draft'; ov2.editBy = u.name; ov2.editAt = nowIso; bump(ov2);
    ov2.lines.forEach(function (l) { var q = finFind(db.requests, l.id); if (q) { finVSet(db, q); touched(q, 'Payment voucher, back to draft', 'nr ' + ov2.no); } });
    audit('Payment voucher back to draft', 'nr ' + ov2.no);
    return { ok: true };
  }
  /* beta 1.46 (Mauro, 22/12): the bank could not send the transfer, so the requests of a voucher go on another one, for one withdrawal.
     The first voucher stays in the list as cancelled, with where its requests went */
  if (t === 'voucher_join') {
    if (!finVouch(u)) return fail('role');
    var ja = finFind(db.vouchers || [], d.id), jb = finFind(db.vouchers || [], d.to), jn = finText(d.note, 200);
    if (!ja || !jb || ja === jb || ja.cancelled || jb.cancelled || !ja.lines.length) return fail('id');
    if (!jn) return fail('reason');
    if (ja.dossier || jb.dossier) return fail('stored');
    if (ja.withdraw) return fail('withdrawn');
    var jq = ja.lines.map(function (l) { return finFind(db.requests, l.id); }).filter(function (q) { return !!q; });
    if (jq.some(function (q) { return finGivenOn(db, q, ja) > 0.005; })) return fail('given');
    if (jq.length !== ja.lines.length) return fail('id');
    var jl = jb.lines.slice(), jw = null;
    ja.lines.forEach(function (l) { var on = jl.filter(function (x) { return x.id === l.id; })[0], c = {}, k; if (on) { c = {}; for (k in on) c[k] = on[k]; c.amount = Math.round((on.amount + l.amount) * 100) / 100; if (on.items && l.items) c.items = on.items.concat(l.items).sort(function (a, b) { return a - b; }); else delete c.items; jl[jl.indexOf(on)] = c; } else jl.push(l); });
    if (jl.length > 30) return fail('many');
    if (jb.withdraw && d.amount != null && d.amount !== '') { jw = Math.round(Number(d.amount) * 100) / 100; if (!(jw > 0 && jw <= 100000000)) return fail('amount'); }
    if (ja.actual != null || jb.actual != null) jb.actual = Math.round(((jb.actual != null ? jb.actual : jb.total || 0) + (ja.actual != null ? ja.actual : ja.total || 0)) * 100) / 100;
    jb.lines = jl; jb.total = Math.round(jl.reduce(function (n, x) { return n + x.amount; }, 0) * 100) / 100; jb.editBy = u.name; jb.editAt = nowIso;
    if (jw) jb.withdraw.amount = jw;
    ja.cancelled = { by: u.name, at: nowIso, note: 'Added to voucher nr ' + jb.no + ': ' + jn, to: jb.id }; bump(ja); bump(jb);
    jq.forEach(function (q) {
      var way = d.cash && q.pay === 'bank' && !(q.pays || []).some(function (p) { return p.amount > 0; }) ? finSetPay(q, 'cash') : '';
      finVSet(db, q); touched(q, 'Moved to another payment voucher', 'nr ' + ja.no + ' to nr ' + jb.no + (way ? ', ' + way : '') + ': ' + jn);
    });
    audit('Payment voucher added to another', 'nr ' + ja.no + ' to nr ' + jb.no + ', K' + jb.total + ': ' + jn);
    return { ok: true };
  }
  if (t === 'voucher_cancel') {
    if (!finVouch(u)) return fail('role');
    var cv = finFind(db.vouchers || [], d.id), cn = finText(d.note, 200);
    if (!cv || cv.cancelled) return fail('id');
    if (!cn) return fail('fields');
    if (cv.withdraw) return fail('withdrawn');
    cv.cancelled = { by: u.name, at: nowIso, note: cn }; bump(cv);
    cv.lines.forEach(function (l) { var q = finFind(db.requests, l.id); if (q) { finVSet(db, q); touched(q, 'Payment voucher cancelled', 'nr ' + cv.no + ': ' + cn); } });
    audit('Payment voucher cancelled', 'nr ' + cv.no + ': ' + cn);
    return { ok: true };
  }
  r = finFind(db.requests, d.id);
  if (!r) return fail('id');
  if (t === 'req_drop') {
    if (!finPays(u)) return fail('role');
    if (r.status !== 'Approved' || finPaid(r) > 0) return fail('status');
    if (!finCanDrop(u, r)) return fail('role');
    if (finVParts(db, r.id).length) return fail('drop_v');
    var dn = finText(d.note, 200); if (!dn) return fail('reason2');
    r.status = 'Cancelled'; r.dropped = { byId: u.id, by: u.name, at: nowIso, note: dn, amount: r.amount, seen: [] };
    touched(r, 'Cancelled after the approval', dn);
    if (r.deadline) { x = finFind(db.deadlines, r.deadline); if (x && x.asked === r.id) { x.asked = ''; bump(x); } }
    return { ok: true };
  }
  if (t === 'rev_turn') {
    if (!finCanTurn(u, r)) return fail(finIsEduRev(u) && r.by !== u.id ? 'status' : 'role');
    var tu = finFind(db.users, String(d.who || '')); if (!tu || !finTurnTo(db.users, u, r).some(function (y) { return y.id === tu.id; })) return fail('who');
    var tn = finText(d.note, 200); if (!tn) return fail('note');
    var tf = r.byName; r.was = (r.was || []).filter(function (y) { return y !== tu.id && y !== r.by; }).concat([r.by]); r.turned = { from: tf, by: u.name, at: nowIso };
    r.by = tu.id; r.byName = tu.name; r.byRole = tu.role; delete r.behalf; delete r.behalfId;
    r.status = 'To revise'; r.note = tn; r.noteBy = 'review'; r.decidedBy = u.name; r.decidedAt = nowIso; delete r.revLater;
    touched(r, 'Sent back to a different person', tf + ' to ' + tu.name + ': ' + tn);
    return { ok: true };
  }
  if (t === 'rev_cancel') {
    if (!finCanTurn(u, r)) return fail(finIsEduRev(u) && r.by !== u.id ? 'status' : 'role');
    var vn = finText(d.note, 200); if (!vn) return fail('reason2');
    r.status = 'Cancelled'; r.dropped = { byId: u.id, by: u.name, at: nowIso, note: vn, amount: r.amount, seen: [], rev: true }; delete r.revLater;
    touched(r, 'Cancelled by the reviewer', vn);
    if (r.deadline) { x = finFind(db.deadlines, r.deadline); if (x && x.asked === r.id) { x.asked = ''; bump(x); } }
    return { ok: true };
  }
  if (t === 'rev_delete') {
    if (!finCanErase(u, r)) return fail(finIsEduRev(u) && r.by !== u.id ? 'status' : 'role');
    var ew = r.status; r.status = 'Cancelled'; r.erased = { byId: u.id, by: u.name, at: nowIso, was: ew }; delete r.revLater;
    touched(r, 'Deleted by the reviewer', '');
    if (r.deadline) { x = finFind(db.deadlines, r.deadline); if (x && x.asked === r.id) { x.asked = ''; bump(x); } }
    return { ok: true };
  }
  if (t === 'drop_seen') {
    if (!finDropTold(u, r)) return fail('status');
    r.dropped.seen = (r.dropped.seen || []).concat([u.id]); bump(r);
    return { ok: true };
  }
  if (r.draft && ['req_edit', 'req_split', 'req_cancel', 'quote_add'].indexOf(t) < 0) return fail('status');
  /* beta 1.47 (Ana and Mauro, 23/12): items of a request go to a request of their own, with their department and their way to pay.
     Who asked does it on a request to change: the new one is a draft, sent when it is ready. The reviewer does it in the review: the
     new one stays in the review, or goes first to the education reviewer when its department is of education */
  if (t === 'req_split') {
    if (!d.newId || finFind(db.requests, d.newId)) return fail('id');
    var ow = r.status === 'To revise'; if (r.month || (!(ow && d.keep) && (!r.items || r.rev1))) return fail('split');
    var sec3 = String(d.section || r.section), keepI, moveI, k3i;
    if (!/^[A-Z]{3}$/.test(sec3)) return fail('section');
    if (ow) { if (r.by !== u.id && r.behalfId !== u.id && !finCanAskFor(u, r.section)) return fail('role'); if (!finAsks(u, sec3)) return fail('section'); }
    else if (r.status !== 'Review') return fail('status');
    else if (!finCanRev(u, r)) return fail('role');
    if (ow && d.keep) { var kb = finDraftItems(d.keep), mb = finDraftItems(d.move); if (!kb || !mb) return fail('split'); keepI = kb.items; moveI = mb.items; finAcctsIn(u, { section: r.section, salary: r.salary, items: keepI }, d.keep); finAcctsIn(u, { section: r.section, salary: r.salary, items: moveI }, d.move); }
    else {
      var ix = {}; (Array.isArray(d.idx) ? d.idx : []).forEach(function (y) { ix[Number(y)] = 1; });
      keepI = r.items.filter(function (y, i) { return !ix[i]; }); moveI = r.items.filter(function (y, i) { return ix[i]; });
      k3i = r.items.map(function (y, i) { return i; }).filter(function (i) { return !ix[i]; });
    }
    if (!keepI.length || !moveI.length) return fail('split');
    var sumI = function (l) { return Math.round(l.reduce(function (n, y) { return n + y.amount; }, 0) * 100) / 100; };
    var nq = JSON.parse(JSON.stringify(r)), autoWas = !!r.items && r.what === finAutoName(r.items);
    ['stage', 'to', 'tos', 'path', 'rev1', 'rec', 'rvItems', 'rvDraft', 'revRec', 'revJust', 'nature', 'revLater', 'revLaterNote', 'revLaterBy', 'versions', 'undone', 'skipRev', 'asked', 'checkBackBy'].forEach(function (y) { delete nq[y]; });
    if (!r.draft) { if (!r.versions) r.versions = []; r.versions.push({ at: r.revisedAt || r.created, what: r.what, amount: r.amount, items: r.items ? JSON.parse(JSON.stringify(r.items)) : null, purpose: r.purpose || '', needed: r.needed, quoteFile: r.quoteFile || '' }); if (r.versions.length > 10) r.versions.splice(0, r.versions.length - 10); }
    if (sec3 !== r.section) moveI.forEach(function (y) { y.line = ''; y.lineName = ''; delete y.acct; delete y.accts; delete y.act; delete y.actName; delete y.cause; delete y.newTotal; delete y.moved; });
    var setI = function (q, l) { q.items = l; q.food = null; q.parts = null; q.amount = sumI(l); var lx = {}; if (finOpenLines(l)) { q.line = ''; q.lineName = ''; } else { finItemLine({ items: l }, lx); q.line = lx.line; q.lineName = lx.lineName; } if (q.cur && q.rate > 0) q.curAmount = Math.round(q.amount / q.rate * 100) / 100; };
    setI(r, keepI); if (autoWas) r.what = finAutoName(keepI) || r.what;
    setI(nq, moveI); nq.what = finAutoName(moveI) || r.what; nq.id = String(d.newId); nq.section = sec3; nq.pay = d.pay === 'cash' || d.pay === 'bank' ? d.pay : r.pay; if (nq.pay === 'cash') nq.friday = false;
    nq.splitFrom = r.id; nq.deadline = ''; nq.plan = ''; nq.received = nowIso; nq.trail = []; nq.revised = 0; nq.revisedAt = ''; nq.askedNote = ''; nq.askedBy = ''; nq.decidedBy = ''; nq.decidedAt = ''; nq.revBy = ''; nq.revAt = ''; nq.revNote = '';
    var was3 = r.no || 'a draft', nm = nq.what + ' K' + nq.amount;
    if (ow) { nq.no = ''; nq.status = 'To revise'; nq.draft = r.draft === 'new' ? 'new' : 'split'; nq.note = ''; nq.noteBy = 'draft'; }
    else {
      db.seq++; nq.no = 'R' + ('000' + db.seq).slice(-4); nq.note = ''; nq.noteBy = '';
      var asker = finFind(db.users, r.by) || { id: r.by, reviews: [], revBy: '' }, st3 = finRoute(db.users, asker, sec3, finKind(nq), s);
      if (sec3 === r.section) { if (r.stage) nq.stage = r.stage; if (r.to) nq.to = r.to; if (r.tos) nq.tos = r.tos.slice(); }
      else if (st3 === 'E' && !finIsEduRev(u)) nq.stage = 'E';
      else { nq.stage = finRevStage(u, sec3); nq.to = u.id; }
      var dq = r.rvDraft; if (dq && k3i) ['lines', 'accts', 'splits', 'newNames', 'causes', 'newTotals', 'items'].forEach(function (y) { if (dq[y]) dq[y] = k3i.map(function (i) { return dq[y][i]; }); });
      if (dq && dq.items) dq.items = finRecItems(dq.items, r.items);
    }
    db.requests.push(nq);
    touched(nq, ow ? 'Draft taken out of a request' : 'Made from a request', 'from ' + was3 + (sec3 !== r.section ? ', ' + r.section + ' to ' + sec3 : ''));
    touched(r, 'Items taken out', nm + ', now ' + (nq.no || 'a draft of its own'));
    return { ok: true };
  }
  if (t === 'req_cancel') {
    if (r.by !== u.id && !finHasSection(u, r.section)) return fail('role');
    if (r.draft) { if (r.status !== 'To revise') return fail('status'); r.status = 'Cancelled'; touched(r, 'Draft deleted', ''); return { ok: true }; }
    /* beta 1.24 (Christopher Mulenga, 9/12): a reviewer cannot cancel a request; the decision is the Director's */
    if (u.role === 'accountant') return fail('role');
    if (r.status !== 'Waiting' && r.status !== 'Next week' && r.status !== 'To revise' && r.status !== 'Review') return fail('status');
    r.status = 'Cancelled'; touched(r, 'Cancelled', '');
    if (r.deadline) { x = finFind(db.deadlines, r.deadline); if (x && x.asked === r.id) { x.asked = ''; bump(x); } }
    return { ok: true };
  }
  /* the reviewer checks a request, gives each item its budget line (or says it is not in the budget) and sends it to the Director; or sends it back */
  if (t === 'req_review' && d.take) {
    if (r.status !== 'Review') return fail('status');
    if (!finCanTake(u, r)) return fail('role');
    var tw = finNamed(r).map(function (id) { return (finFind(db.users, id) || {}).name; }).filter(Boolean).join(', ');
    r.to = u.id; delete r.tos; if (r.stage !== 'E' && !r.rev1) r.stage = finRevStage(u, r.section);
    touched(r, 'Review taken over', u.name + (tw ? ', from ' + tw : ''));
    return { ok: true };
  }
  if (t === 'req_review') {
    if (r.by === u.id || (finNamed(r).length ? finNamed(r).indexOf(u.id) < 0 && !d.reopen : !finReviews(u, r.section) && !finAtStep(u, r))) return fail('role');
    /* a request already with the Director comes back to the review, before the Director decides: only the reviewer who sent it there */
    if (d.reopen) {
      if (!finAtStep(u, r)) return fail('role');
      if ((r.status !== 'Waiting' && r.status !== 'Next week') || !r.items || !r.revAt) return fail('status');
      r.rvDraft = { lines: r.items.map(function (it) { return it.line || ''; }), prio: r.prio || '', nature: r.nature || '', recommend: r.revRec || '', just: r.revJust || '', note: r.revNote || '', items: r.rvItems || null };
      r.status = 'Review'; r.note = ''; r.noteBy = ''; r.decidedBy = ''; r.decidedAt = ''; r.week = ''; delete r.revLater;
      touched(r, 'Taken back by the reviewer', finText(d.note, 200));
      return { ok: true };
    }
    if (r.status !== 'Review' || !r.items) return fail('status');
    if (!finCanRev(u, r)) return fail('role');
    /* beta 1.58 (Mauro, 28/12): the reviewer says that a request is the salaries of the month, not who asks */
    if (d.salary !== undefined) {
      r.salary = d.salary ? String(r.created || today).slice(0, 7) : '';
      touched(r, d.salary ? 'Marked as salaries' : 'Not salaries', '');
      return { ok: true };
    }
    var pu = null;
    if (d.pass) {
      pu = finFind(db.users, String(d.pass));
      if (!finIsRev(pu) || pu.id === u.id || pu.id === r.by || (r.stage === 'E' ? !finIsEduRev(pu) : !finTakesReq(pu, r))) return fail('to');
    }
    if (d.draft || d.pass) {
      var dr0 = d.draft || {};
      r.rvDraft = { lines: (dr0.lines || []).slice(0, r.items.length).map(function (x) { return finText(x, 20); }), prio: ['P1', 'P2', 'P3'].indexOf(dr0.prio) >= 0 ? dr0.prio : '', nature: FIN_NATURES.indexOf(dr0.nature) >= 0 ? dr0.nature : '', recommend: dr0.recommend === 'no' || dr0.recommend === 'yes' ? dr0.recommend : '', just: finText(dr0.just, 300), note: finText(dr0.note, 200), banana: finText(dr0.banana, 40), items: finRecItems(dr0.items, r.items) || null, by: u.name, at: nowIso };
      r.rvDraft.accts = (dr0.accts || []).slice(0, r.items.length).map(function (x) { return FIN_ACCTS.some(function (a) { return a[0] === String(x); }) ? String(x) : ''; });
      if (Array.isArray(dr0.splits)) r.rvDraft.splits = r.items.map(function (it, i) { var o = {}; return finAcctSet(o, { accts: dr0.splits[i] }, '', 0) && o.accts || null; });
      r.rvDraft.newNames = (dr0.newNames || []).slice(0, r.items.length).map(function (x) { return finText(x, 120); });
      r.rvDraft.causes = (dr0.causes || []).slice(0, r.items.length).map(finCause);
      r.rvDraft.newTotals = (dr0.newTotals || []).slice(0, r.items.length).map(function (x) { return finLineAmt(x) || ''; });
      if (!d.pass) { touched(r, 'Review draft', '', true); return { ok: true }; }
      var pw = finSetPay(r, d.pay); if (pw) touched(r, 'Pay by changed', pw + ', by ' + u.name);
      r.rvDraft.first = true; r.path = (r.path || []).concat([u.name]); r.to = pu.id; delete r.tos; if (r.stage !== 'E') r.stage = finRevStage(pu, r.section); delete r.revLater;
      touched(r, 'Passed to another reviewer', u.name + ' to ' + pu.name + (r.rvDraft.note ? ': ' + r.rvDraft.note : ''));
      return { ok: true };
    }
    if (d.later) {
      if (!finIsDate(d.later) || d.later <= today) return fail('date');
      r.revLater = d.later; r.revLaterNote = finText(d.note, 200); r.revLaterBy = u.name;
      touched(r, 'Postponed by the reviewer', 'to ' + d.later + (r.revLaterNote ? ': ' + r.revLaterNote : ''));
      return { ok: true };
    }
    if (d.now) { if (!r.revLater) return fail('status'); delete r.revLater; touched(r, 'Back to the review', ''); return { ok: true }; }
    if (d.back) {
      if (!finText(d.note)) return fail('note');
      r.status = 'To revise'; r.note = finText(d.note, 200); r.noteBy = 'review'; r.decidedBy = u.name; r.decidedAt = nowIso; delete r.revLater;
      touched(r, 'Sent back by the reviewer', r.note);
      return { ok: true };
    }
    /* beta 1.44: the education reviewer names the finance reviewer who checks it; only a finance reviewer sends to the Director */
    var nx = null;
    if (r.stage === 'E' && d.next) { nx = finFind(db.users, String(d.next)); if (!finIsRev(nx) || !finIsFin(nx) || !finTakesReq(nx, r) || nx.id === r.by || nx.id === u.id) return fail('to'); }
    if (r.stage !== 'E' && finNamed(r).length && !finIsFin(u)) return fail('role');
    /* beta 1.40: a request in another currency gets the rate of the day from the reviewer who sends it to the Director; the Kwacha follow it */
    var keep = null, nr = 0;
    var f2 = function (e) { if (keep) { var o = JSON.parse(keep); r.amount = o.amount; r.items = o.items; r.food = o.food; r.parts = o.parts; } return fail(e); };
    if (r.cur && r.stage !== 'E') {
      nr = Math.round(Number(d.rate) * 10000) / 10000; if (!(nr > 0)) return fail('rate');
      if (Math.abs(nr - r.rate) > 0.00001) { keep = JSON.stringify({ amount: r.amount, items: r.items, food: r.food, parts: r.parts }); finScale(r, nr / r.rate); }
    }
    var ls = JSON.parse(JSON.stringify(d.lines || [])), rec = d.rec === '' || d.rec == null ? null : Math.round(Number(d.rec) * 100) / 100;
    var rvi = d.items ? finRecItems(d.items, r.items) : null;
    if (d.items && !rvi) return f2('rec');
    if (rvi) { rec = Math.round(rvi.reduce(function (n, x) { return n + x.amount; }, 0) * 100) / 100; if (Math.abs(rec - r.amount) < 0.005) { rvi = null; rec = null; } }
    if (rec !== null && !(rec > 0 && rec <= r.amount)) return f2('rec');
    var nat = FIN_NATURES.indexOf(d.nature) >= 0 ? d.nature : '', recm = d.recommend === 'no' ? 'no' : 'yes', just = finText(d.just, 300);
    /* a justification for: exceptional or emergency, not recommended, amount lowered, outside the budget or over a budget line */
    var extra = false; for (var lx = 0; lx < ls.length; lx++) if (ls[lx] && ls[lx].line === 'none') extra = true;
    if (!just && (nat === 'Exceptional' || nat === 'Emergency' || recm === 'no' || (rec !== null && rec < r.amount - 0.004) || extra || d.over)) return f2('just');
    if (['P1', 'P2', 'P3'].indexOf(d.prio) < 0 && !r.prio) return f2('prio');
    if (ls.length !== r.items.length) return f2('line');
    for (var li = 0; li < ls.length; li++) if (!ls[li] || !ls[li].line) return f2('line');
    for (li = 0; li < ls.length; li++) if (!finAcctSet({}, ls[li], '', r.items[li].amount)) return f2('accts');
    /* an expense outside the budget gets its activity in the review (Mauro, 9/12); a department without a budget has no activity to choose (Mauro, 29/12) */
    if (!d.noBud) for (li = 0; li < ls.length; li++) if (String(ls[li].line) === 'none' && finPart(r.section) === 'S' && !finText(ls[li].act, 40) && !r.items[li].act) return f2('act');
    for (li = 0; li < ls.length; li++) {
      if (String(ls[li].line).indexOf('new:') === 0) {
        var nlName = finText(String(ls[li].line).slice(4), 120), nl = finAddLine(s, r.section, nlName, u, r, nowIso, ls[li].newTotal), nlAmt = finLineAdds(u) ? finLineAmt(ls[li].newTotal) : 0;
        if (!nl) return f2('newline');
        bump(s); ls[li] = { line: nl, lineName: nlName, acct: ls[li].acct, accts: ls[li].accts }; touched(r, 'New budget line', nl + ' ' + nlName + (nlAmt ? ', K' + nlAmt + ' a year' : '') + ', added by ' + u.name + ' in the review');
      }
      finAcctSet(r.items[li], ls[li], finReqAcct(r), r.items[li].amount);
      r.items[li].line = String(ls[li].line); r.items[li].lineName = finText(ls[li].lineName, 120);
      delete r.items[li].moved; if (ls[li].cause !== undefined || r.items[li].line !== 'none') finWhyLine(ls[li], r.items[li]);
      if (r.items[li].line !== 'none') { delete r.items[li].act; delete r.items[li].actName; }
      else if (finText(ls[li].act, 40)) { r.items[li].act = finText(ls[li].act, 40); r.items[li].actName = finText(ls[li].actName, 120); }
    }
    var rl = {}; finItemLine({ items: r.items }, rl); r.line = rl.line; r.lineName = rl.lineName;
    if (['P1', 'P2', 'P3'].indexOf(d.prio) >= 0) r.prio = d.prio;
    if (rec !== null && rec < r.amount - 0.004) r.rec = rec; else delete r.rec;
    if (rvi && r.rec != null) r.rvItems = rvi; else delete r.rvItems;
    if (nat) { r.nature = nat; if (r.stage !== 'E') finUrgent(r, u); }
    r.revRec = recm; r.revJust = just; if (r.emergency && nat === 'Emergency') r.why = finText(just, 200); r.banana = finText(d.banana, 40); delete r.rvDraft; delete r.revLater;
    var pw2 = finSetPay(r, d.pay); if (pw2) touched(r, 'Pay by changed', pw2 + ', by ' + u.name);
    if (r.stage === 'E') {
      /* the education review is done: the request stays in the review, for the social reviewer, who starts from it */
      var n1 = finText(d.note, 200);
      r.rev1 = { by: u.name, byId: u.id, at: nowIso, rec: r.rec != null ? r.rec : null, recommend: recm, nature: nat, just: just, note: n1 };
      r.rvDraft = { lines: r.items.map(function (it) { return it.line || ''; }), prio: r.prio || '', nature: nat, recommend: recm, just: just, note: n1, items: r.rvItems || null, by: u.name, at: nowIso, first: true };
      r.stage = 'S'; delete r.tos; if (nx) r.to = nx.id; else { delete r.to; finTickTo(s, db.users, r); } delete r.rec; delete r.rvItems; delete r.revRec; delete r.revJust; delete r.nature;
      touched(r, 'Reviewed by the education office', r.lineName + (r.rvDraft.items ? ', recommended K' + rec : '') + (recm === 'no' ? ', not recommended' : '') + (nat ? ', ' + nat : '') + (just ? '. Why: ' + just : '') + (n1 ? '. ' + n1 : ''));
      return { ok: true };
    }
    if (nr) { r.rate = nr; r.rateBy = u.name; if (!s.fx) s.fx = {}; s.fx[r.cur] = nr; bump(s); touched(r, 'Exchange rate', '1 ' + r.cur + ' = K' + nr); }
    r.revBy = u.name; r.revAt = nowIso; r.revNote = finText(d.note, 200);
    r.status = 'Waiting'; r.note = ''; r.noteBy = ''; r.decidedBy = ''; r.decidedAt = '';
    touched(r, 'Reviewed', r.lineName + (r.rec != null ? ', recommended K' + r.rec : '') + (recm === 'no' ? ', not recommended' : '') + (nat ? ', ' + nat : '') + (just ? '. Why: ' + just : '') + (r.revNote ? '. ' + r.revNote : ''));
    return { ok: true };
  }
  /* beta 1.35 (Mauro, 17/12): after the education review the social reviewer only checks the money. Checked: the request goes to the
     Director with the education review as it is. Or it goes back to the education review, with what to change */
  if (t === 'req_check') {
    if (r.status !== 'Review' || r.stage !== 'S' || !r.rev1 || !r.items) return fail('status');
    if (r.by === u.id || (finNamed(r).length ? finNamed(r).indexOf(u.id) < 0 : finRevParts(u).indexOf('S') < 0)) return fail('role');
    var cd = r.rvDraft || {};
    if (d.back) {
      if (!finText(d.note)) return fail('note');
      r.stage = 'E'; delete r.tos; if (r.rev1.byId) r.to = r.rev1.byId; else delete r.to; r.note = finText(d.note, 200); r.noteBy = 'check'; r.checkBackBy = u.name;
      r.rvDraft = { lines: cd.lines || r.items.map(function (it) { return it.line || ''; }), prio: r.prio || '', nature: r.rev1.nature || '', recommend: r.rev1.recommend || '', just: r.rev1.just || '', note: r.rev1.note || '', items: cd.items || null, by: r.rev1.by, at: r.rev1.at };
      touched(r, 'Sent back to the education review', r.note);
      return { ok: true };
    }
    if (!r.prio) return fail('prio');
    if (r.cur) {
      var nr3 = Math.round(Number(d.rate) * 10000) / 10000; if (!(nr3 > 0)) return fail('rate');
      var k3 = nr3 / r.rate; if (Math.abs(k3 - 1) > 0.000001) { finScale(r, k3); if (cd.items) cd.items.forEach(function (x) { x.price = Math.round(x.price * k3 * 100) / 100; x.amount = Math.round(x.qty * x.price * 100) / 100; }); }
      r.rate = nr3; r.rateBy = u.name; if (!s.fx) s.fx = {}; s.fx[r.cur] = nr3; bump(s); touched(r, 'Exchange rate', '1 ' + r.cur + ' = K' + nr3);
    }
    r.rvItems = cd.items || null; if (r.rvItems) { r.rec = Math.round(r.rvItems.reduce(function (n, x) { return n + x.amount; }, 0) * 100) / 100; if (Math.abs(r.rec - r.amount) < 0.005) { delete r.rec; delete r.rvItems; } } else delete r.rvItems;
    if (r.rev1.nature) { r.nature = r.rev1.nature; finUrgent(r, { name: r.rev1.by }); if (r.emergency) r.why = finText(r.rev1.just, 200); }
    r.revRec = r.rev1.recommend || 'yes'; r.revJust = r.rev1.just || ''; r.revNote = finText(d.note, 200) || r.rev1.note || '';
    r.revBy = r.rev1.by; r.revAt = nowIso; r.checkBy = { by: u.name, at: nowIso }; delete r.rvDraft; delete r.revLater;
    r.status = 'Waiting'; r.note = ''; r.noteBy = ''; r.decidedBy = ''; r.decidedAt = '';
    touched(r, 'Money checked', u.name + (r.revNote && r.revNote !== r.rev1.note ? '. ' + r.revNote : ''));
    return { ok: true };
  }
  /* the Director changes the priority of a request still to decide (Mauro, 30/11); so does the reviewer who sent it to him,
     to fit the requests to the money of the week (Clement, 1/12) */
  /* an expense outside the budget stays outside, but it is linked to the activity of the budget it serves (Stefano, 2/12) */
  if (t === 'extra_act') {
    if (u.role !== 'director' && !u.admin && !finReviews(u, r.section)) return fail('role');
    /* a request with no expenses listed and its one line outside the budget: the activity goes on the request (beta 1.21) */
    var xi = Number(d.idx) === -1 && !r.items && r.line === 'none' ? r : r.items && r.items[Number(d.idx)];
    if (!xi || xi.line !== 'none') return fail('line');
    var xa = finText(d.act, 40);
    if (xa) { xi.act = xa; xi.actName = finText(d.actName, 120); } else { delete xi.act; delete xi.actName; }
    touched(r, xa ? 'Linked to an activity' : 'Activity removed', xa ? (xi.actName || xa) + ': ' + xi.what : xi.what);
    return { ok: true };
  }
  /* beta 1.61 (Mauro, 29/12): after the approval a finance reviewer moves an expense from Not in the budget to a budget line. The amount, the
     approval and the voucher stay as they are. d.back: a move made by mistake goes back to Not in the budget */
  if (t === 'extra_line') {
    if (!finLineAdds(u)) return fail('role');
    if (r.status !== 'Approved' && r.status !== 'Paid') return fail('status');
    var ml = Number(d.idx) === -1 && !r.items ? r : r.items && r.items[Number(d.idx)], mw = ml && ml.moved; if (!ml) return fail('line');
    if (d.back) {
      if (!mw) return fail('line');
      var mf = ml.line + ' ' + ml.lineName; ml.line = 'none'; ml.lineName = 'Not in the budget'; ['cause', 'act', 'actName'].forEach(function (y) { if (mw[y]) ml[y] = mw[y]; }); delete ml.moved;
      if (r.items) finItemLine({ items: r.items }, r);
      touched(r, 'Put back to Not in the budget', ml.what + ', from ' + mf);
      return { ok: true };
    }
    if (ml.line !== 'none') return fail('line');
    var mc = String(d.line || ''), mn = finText(d.lineName, 120), ma = 0;
    if (mc.indexOf('new:') === 0) {
      mn = finText(mc.slice(4), 120); if (!mn) return fail('fields'); ma = finLineAmt(d.newTotal);
      mc = finAddLine(s, r.section, mn, u, r, nowIso, ma); if (!mc) return fail('newline'); bump(s);
      touched(r, 'New budget line', mc + ' ' + mn + (ma ? ', K' + ma + ' a year' : '') + ', added by ' + u.name);
    } else if (!/^[A-Z]{2,4}-N?\d{2,3}$/.test(mc) || !mn) return fail('line');
    ml.moved = { by: u.name, at: nowIso }; ['cause', 'act', 'actName'].forEach(function (y) { if (ml[y]) ml.moved[y] = ml[y]; delete ml[y]; });
    ml.line = mc; ml.lineName = mn; if (r.items) finItemLine({ items: r.items }, r);
    touched(r, 'Moved to a budget line', ml.what + ', to ' + mc + ' ' + mn);
    return { ok: true };
  }
  /* beta 1.64 (Mauro, 30/12): a finance reviewer writes which account pays, or splits an expense between two accounts, also after the approval.
     The amount and the approval stay. Not after the money was given, or while the request is on a voucher (a voucher has one bank account) */
  if (t === 'req_acct') {
    if (!finLineAdds(u) || !finTakes(u, r.section)) return fail('role');
    if (['Waiting', 'Next week', 'Approved'].indexOf(r.status) < 0 || r.month || r.closed || finPaid(r) > 0) return fail('status');
    if (finVParts(db, r.id).length) return fail('acct_v');
    var aL = r.items || [r], aW = Array.isArray(d.list) ? d.list : [], aT = function () { return finReqAccts(r).map(function (x) { return finAcctName(x.a) + ' K' + x.k; }).join(', '); }, a0 = aT();
    if (aW.length !== aL.length || !aL.every(function (it, i) { return finAcctSet({}, aW[i], '', it.amount); })) return fail('accts');
    finAcctsIn(u, r, aW);
    if (aT() !== a0) touched(r, 'Paid from', aT() + '. Before: ' + a0);
    return { ok: true };
  }
  if (t === 'undone_seen') {
    if (r.by !== u.id && !finHasSection(u, r.section)) return fail('role');
    if (!r.undone) return fail('status');
    r.undone.seen = nowIso; bump(r);
    return { ok: true };
  }
  if (t === 'req_prio') {
    var pdir = u.role === 'director';
    var prev = !pdir && r.by !== u.id && !!r.revAt && (r.status === 'Waiting' || r.status === 'Next week') && finAtStep(u, r);
    if (!pdir && !prev) return fail('role');
    if (['P1', 'P2', 'P3'].indexOf(d.prio) < 0) return fail('prio');
    if (['Review', 'Waiting', 'Next week'].indexOf(r.status) < 0) return fail('status');
    if (r.prio === d.prio) return { ok: true };
    var pold = r.prio || 'none';
    r.prio = d.prio;
    touched(r, pdir ? 'Priority changed by the Director' : 'Priority changed by the reviewer', pold + ' to ' + d.prio);
    return { ok: true };
  }
  if (t === 'decide') {
    if (!finCanDecide(u, r)) return fail('role');
    if (u.role !== 'director' && r.status !== 'Waiting' && r.status !== 'Next week' && !(d.status === 'Waiting' && r.decidedBy === u.name)) return fail('status');
    /* a request still with a reviewer: the Director can decide it himself, and the review is skipped */
    var skip = r.status === 'Review' && r.noteBy !== 'director';
    if (r.status === 'Review' && (!skip || ['Approved', 'To revise', 'Not approved'].indexOf(d.status) < 0)) return fail('status');
    if (['Approved', 'Next week', 'Not approved', 'Waiting', 'To revise', 'Review'].indexOf(d.status) < 0) return fail('fields');
    if (r.status === 'Paid' || r.status === 'Cancelled') return fail('status');
    /* beta 1.63: two Directors on the same request. The first decision stays: the second is stopped when it was made without seeing the first */
    if (r.decidedBy && r.decidedBy !== u.name && r.status !== 'Review' && (d.seen !== undefined ? String(d.seen) !== r.status + '|' + r.decidedBy : d.status === r.status)) return fail('decided');
    if (r.pays && r.pays.length) return fail('status');      /* a part is already paid: the decision stays */
    if ((d.status === 'To revise' || d.status === 'Review') && !finText(d.note)) return fail('note');
    /* back to the reviewer: only a request that a reviewer saw, still to decide */
    if (d.status === 'Review' && (!r.items || !r.revAt || (r.status !== 'Waiting' && r.status !== 'Next week'))) return fail('status');
    var orig = r.asked != null ? r.asked : r.amount, appr = null;
    if (d.status === 'Approved' && d.amount != null && d.amount !== '') {
      appr = Math.round(Number(d.amount) * 100) / 100;
      if (!(appr > 0 && appr <= orig)) return fail('amount');
    }
    if (d.status === 'Approved' && r.status !== 'Approved') {
      var ym1 = today.slice(0, 7), av1 = r.salary && finSalAcct() ? finAvailA(db, finSalAcct(), ym1) : finAvail(db, r.section, ym1);
      /* the salaries of the month use the money set aside for them */
      if (av1 !== null && r.salary) { var sf = finArr((db.settings || {}).fixed).filter(function (f) { return f.kind === 'salaries' && f.acct === finReqAcct(r); }); av1 += sf.reduce(function (n, f) { return n + Math.min(finFixLeft(db, f, r.salary), appr !== null ? appr : r.amount); }, 0); }
      /* beta 1.64: with an account of its own, or two, each account must have its part */
      if (finHasAccts(r)) {
        var dep1 = r.salary && finSalAcct() ? '' : finAcct(r.section);
        if (finReqAccts(r, appr !== null ? appr : r.amount).some(function (x) { var f = x.a === dep1 || x.a === finReqAcct(r) ? av1 : finAvailA(db, x.a, ym1); return f !== null && x.k > f + 0.005; })) return fail('money');
      } else if (av1 !== null && (appr !== null ? appr : r.amount) > av1 + 0.005) return fail('money');
    }
    /* an approval taken back is told to who asked, with the reason, until he has seen it (Stefano, 4/12) */
    /* a tap by mistake, taken back within 15 minutes from the banner, is not told to who asked */
    var oops = !!d.mistake && r.decidedAt && (new Date(nowIso) - new Date(r.decidedAt)) <= 15 * 60000;
    /* an approved request on a payment voucher: taken off it, unless the money is already out of the bank (beta 1.22) */
    var uvs = r.status === 'Approved' && d.status !== 'Approved' ? finVParts(db, r.id).map(function (y) { return y.v; }) : [];      /* beta 1.63: all its vouchers, not the last one only */
    if (uvs.some(function (v) { return !!v.withdraw; })) return fail('withdrawn');
    uvs.forEach(function (uv) { uv.lines = uv.lines.filter(function (x) { return x.id !== r.id; }); uv.total = Math.round(uv.lines.reduce(function (n, x) { return n + x.amount; }, 0) * 100) / 100; bump(uv); touched(r, 'Taken off a payment voucher', 'nr ' + uv.no); });
    if (r.voucherId && r.status === 'Approved' && d.status !== 'Approved') { delete r.voucher; delete r.voucherId; delete r.voucherDraft; delete r.vids; }
    if (d.status === 'Waiting' && r.status === 'Approved' && !oops) r.undone = { by: u.name, at: nowIso, note: finText(d.note, 200), amount: r.amount, seen: '' };
    finRestore(r);
    if (appr !== null) finLower(r, appr);
    var undoSkip = d.status === 'Waiting' && !!r.skipRev, nst = undoSkip ? 'Review' : d.status;      /* Undo of a decision without the review: back to the reviewer */
    if (skip) { r.skipRev = { stage: r.stage || '', at: nowIso }; delete r.stage; delete r.revLater; delete r.revLaterNote; }
    if (undoSkip) { if (r.skipRev.stage) r.stage = r.skipRev.stage; delete r.skipRev; }
    r.status = nst; r.note = finText(d.note, 200); r.noteBy = nst === 'Review' && !undoSkip ? 'director' : '';
    if (nst !== 'Approved') r.payOn = '';
    r.decidedBy = d.status === 'Waiting' ? '' : u.name; r.decidedAt = d.status === 'Waiting' ? '' : nowIso;
    r.week = nst === 'Approved' ? finWeekKey(today) : '';
    touched(r, d.status === 'Waiting' ? 'Decision undone' : nst === 'Review' ? 'Sent back to the reviewer' : skip ? nst + ' without the review' : nst, (r.asked != null ? 'K' + r.amount + ' of K' + r.asked + (r.note ? '. ' : '') : '') + r.note);
    return { ok: true };
  }
  /* the section changes a request the Director sent back, and it goes to the Director again */
  if (t === 'req_edit') {
    if (r.by !== u.id && !finCanAskFor(u, r.section)) return fail('role');
    if (r.status !== 'To revise') return fail('status');
    /* beta 1.42 (Elena, 21/12): the department can be chosen again; the request is reviewed again on its new road */
    var sec2 = d.section != null && String(d.section) !== r.section && !r.month ? String(d.section) : '';
    if (sec2 && (!/^[A-Z]{3}$/.test(sec2) || !finAsks(u, sec2))) return fail('section');
    var what2 = finText(d.what, 160), amount2 = Number(d.amount), bundle2 = null, ppl2 = 0, toRev2 = false, kd2 = false;
    if (r.month) { bundle2 = finItems(d.items); if (!bundle2) return fail('amount'); amount2 = bundle2.sum; d.line = 'monthly'; d.lineName = bundle2.items.length + (bundle2.items.length === 1 ? ' budget line' : ' budget lines'); }
    else if (d.items) { bundle2 = finItems(d.items, true, finReviewOn(s)); if (!bundle2) return fail('items'); amount2 = bundle2.sum; toRev2 = finOpenLines(bundle2.items) || (!!d.rv && finReviewOn(s)); kd2 = finKind({ what: d.what, items: bundle2.items, forAct: d.forAct !== undefined ? finForAct(d.forAct) : r.forAct, salary: d.salary !== undefined ? d.salary : r.salary }, sec2 || r.section); if (finIsRev(u) && r.by === u.id && finReviewOn(s) && !r.plan && !r.deadline && !(r.revBy && !r.draft) && finRoute(db.users, u, sec2 || r.section, kd2, s)) toRev2 = true; if (toRev2 && finStraight(db.users, u, sec2 || r.section, kd2, s)) { toRev2 = false; finNoLine(bundle2.items); } if (toRev2) { d.line = ''; d.lineName = ''; } else finItemLine(bundle2, d); ppl2 = finPeople(d.people); if (ppl2 < 0) return fail('food'); }
    var food2 = bundle2 ? null : finFood(d.food);
    if (food2 === false) return fail('food');
    if (food2) amount2 = Math.round(food2.qty * food2.price * 100) / 100;
    if (!what2) return fail('what');
    if (!(amount2 > 0) || amount2 > 100000000) return fail('amount');
    if (!d.line && !toRev2) { d.line = 'none'; d.lineName = 'Not in the budget'; }
    if (['P1', 'P2', 'P3'].indexOf(d.prio) < 0 && !(toRev2 && !d.prio)) return fail('prio');
    if (!finIsDate(d.needed)) return fail('date');
    var notice2 = finWorkDays(r.created, d.needed), em2 = notice2 < finNotice(s, r.section);
    var reason2 = finText(d.reason, 60) || r.reason, why2 = finText(d.why, 200) || r.why;
    if (em2 && (!reason2 || !why2)) return fail('reason');
    /* a draft sent now is a new request: its day is today, it takes its number, and the rule of the missing receipts holds */
    var dr2 = r.draft || '';
    if (dr2 === 'new' && finMissing(db.requests, sec2 || r.section, today, s, r.behalfId || r.by, db.users).length) return fail('receipts');
    if (!r.versions) r.versions = [];
    if (!dr2) r.versions.push({ at: r.revisedAt || r.created, what: r.what, amount: r.amount, items: r.items ? JSON.parse(JSON.stringify(r.items)) : null, purpose: r.purpose || '', needed: r.needed, quoteFile: r.quoteFile || '' }); if (r.versions.length > 10) r.versions.splice(0, r.versions.length - 10);
    r.items = bundle2 ? bundle2.items : null; r.people = ppl2;
    r.food = food2 || null; r.parts = bundle2 ? null : finParts(d.parts, Math.round(amount2 * 100) / 100);
    r.what = what2; r.amount = Math.round(amount2 * 100) / 100; r.line = String(d.line || ''); r.lineName = finText(d.lineName, 120); r.prio = d.prio || ''; r.needed = d.needed;
    r.pay = d.pay === 'cash' ? 'cash' : 'bank'; if (d.supplier != null) r.supplier = finText(d.supplier, 80); r.friday = r.pay === 'bank' && !!d.friday; r.notice = notice2; r.emergency = em2; r.reason = em2 ? reason2 : ''; r.why = em2 ? why2 : '';
    if (d.purpose != null) r.purpose = finText(d.purpose, 300);
    if (d.cur !== undefined && !r.month) { if (d.cur) { if (!finCur(d.cur) || !(Number(d.rate) > 0) || !(Number(d.curAmount) > 0)) return fail('rate'); r.cur = d.cur; r.rate = Math.round(Number(d.rate) * 10000) / 10000; r.curAmount = Math.round(Number(d.curAmount) * 100) / 100; r.rateBy = ''; } else { r.cur = ''; r.rate = 0; r.curAmount = 0; r.rateBy = ''; } }
    if (d.ends != null) r.ends = finIsDate(d.ends) ? d.ends : '';       /* the ending date of the paper form (Mauro, 2/12) */
    if (d.planned != null) r.planned = finPlanned(d.planned);
    putDocs(r, 'quotation-' + r.id + '-' + ((r.revised || 0) + 1)); if (d.reimb) r.reimb = true; else if (d.reimb !== undefined) delete r.reimb;
    if (sec2) { touched(r, 'Department changed', r.section + ' to ' + sec2); r.section = sec2; if (finReviewOn(s) && !finStraight(db.users, u, sec2, kd2, s)) toRev2 = true; }
    if (dr2) { delete r.draft; if (d.salary !== undefined) r.salary = d.salary ? today.slice(0, 7) : ''; if (dr2 === 'new') { r.created = today; r.notice = finWorkDays(today, d.needed); } r.received = nowIso; if (!r.no) { db.seq++; r.no = 'R' + ('000' + db.seq).slice(-4); } }
    r.status = toRev2 ? 'Review' : 'Waiting'; if (!dr2) { r.revised = (r.revised || 0) + 1; r.revisedAt = nowIso; } r.askedNote = r.note; r.askedBy = r.noteBy === 'review' ? r.decidedBy : ''; r.decidedBy = ''; r.decidedAt = ''; r.week = '';
    /* it waited for a reviewer before; now nobody has to review it */
    if (!toRev2 && !r.revBy && !r.month && r.by === u.id && (r.stage || finNamed(r).length) && finStraight(db.users, u, r.section, kd2, s)) { delete r.stage; delete r.to; delete r.tos; r.selfRev = finReviewOn(s); }
    if (toRev2) { r.revBy = ''; r.revAt = ''; r.revNote = ''; delete r.rec; delete r.rvItems; delete r.revRec; delete r.revJust; delete r.rev1; delete r.rvDraft; var st2 = finRoute(db.users, u, r.section, kd2, s); if (st2) r.stage = st2; else delete r.stage; delete r.to; delete r.tos; delete r.path;
      if (d.to) { var toU2 = finFind(db.users, String(d.to)); if (toU2 && finRevChoices(db.users, u, r.section).some(function (x) { return x.id === toU2.id; })) { r.to = toU2.id; r.stage = finRevStage(toU2, r.section); } }
      if (d.forAct !== undefined || sec2) { var fa2 = finForAct(d.forAct); if (fa2) r.forAct = fa2; else delete r.forAct; } finTickTo(s, db.users, r); }
    if (!finAcctsIn(u, r, r.items ? d.items : [d])) finAcctsIn(u, r, []);
    if (dr2) { r.selfRev = !toRev2 && finReviewOn(s) && (finFinal(u, r.section) || finStraight(db.users, u, r.section, kd2, s)); r.note = ''; r.noteBy = ''; }
    delete r.moved; if (!r.items) finWhyLine(d, r); else { delete r.cause; delete r.newTotal; }
    var nl2 = r.month ? [] : finNewLines(s, u, r, nowIso);
    touched(r, dr2 ? (toRev2 ? 'New request, to review' : 'New request') : 'Sent again after revision', what2 + ' K' + r.amount);
    if (nl2.length) { bump(s); touched(r, 'New budget line', nl2.join(', ') + ', added by ' + u.name + ' in the request'); }
    return { ok: true };
  }
  /* beta 1.40 (Gigi Bonta test, 20/12): who asked takes the request back to change it, until the Director decides; the change shows in the steps */
  if (t === 'req_take') {
    if (r.by !== u.id && r.behalfId !== u.id && !finCanAskFor(u, r.section)) return fail('role');
    if (['Review', 'Waiting', 'Next week'].indexOf(r.status) < 0) return fail('status');
    r.status = 'To revise'; r.note = 'Taken back by ' + u.name + ' to change it'; r.noteBy = 'self'; r.decidedBy = ''; r.decidedAt = ''; r.week = '';
    touched(r, 'Taken back to change', '');
    return { ok: true };
  }
  /* the Accountant says on which day an approved request will be paid */
  if (t === 'pay_date') {
    if (u.role !== 'accountant') return fail('role');
    if (r.status !== 'Approved') return fail('status');
    if (d.date && !finIsDate(d.date)) return fail('date');
    r.payOn = d.date ? String(d.date) : '';
    touched(r, 'Pay date', r.payOn || 'removed');
    return { ok: true };
  }
  /* a request is paid in one go or in parts, according to the need */
  if (t === 'pay') {
    /* beta 1.26 (Elisabeth, 14/12): the bank transfers are Gloria's, the cash the reviewers' */
    var pkind = d.pay === 'cash' || d.pay === 'bank' ? d.pay : r.pay;
    var trf = pkind === 'bank' && finAnyTick(db, 'transfers'), byProof = trf && !finTransfers(db, u);
    if (trf ? byProof && (!finProves(db, u) || !d.photo) : (u.role !== 'accountant' || !finPays(u))) return fail('role');
    if (r.status !== 'Approved') return fail('status');
    var rest = Math.round((r.amount - finPaid(r)) * 100) / 100, close = !!d.close;
    /* given out with a voucher: no more than its part */
    var pv = d.v ? finFind(db.vouchers || [], d.v) : null;
    if (d.v && (!pv || pv.cancelled || !(pv.lines || []).some(function (l) { return l.id === r.id; }))) return fail('id');
    if (byProof && (!pv || pv.status === 'draft')) return fail('status');
    /* beta 1.32 (Elisabeth, 16/12): on a voucher, cash is given out once the voucher is final and its money is out of the bank */
    if (pv && pkind === 'cash' && (pv.status === 'draft' || !pv.withdraw)) return fail('status');
    var pvLeft = pv ? Math.round(((pv.lines.filter(function (l) { return l.id === r.id; })[0] || {}).amount - finGivenOn(db, r, pv)) * 100) / 100 : rest;
    var pa = d.amount == null || d.amount === '' ? (close ? 0 : Math.min(rest, pvLeft)) : Math.round(Number(d.amount) * 100) / 100;
    if (!(pa >= 0) || (!(pa > 0) && !close)) return fail('amount');
    if (pa > rest + 0.005 || pa > pvLeft + 0.005) return fail('over');
    if (!r.pays) r.pays = [];
    /* the reviewer marks who received the money (Mauro, 9/12) */
    var pto = finText(d.to, 60), pph = pa > 0 ? saveFile(d.photo, 'transfer-' + r.id + '-' + (r.pays.length + 1)) : '';
    if (byProof && !pph) return fail('photo');
    if (pa > 0) { var prec = { at: nowIso, date: finIsDate(d.date) && d.date <= finAddDays(today, 1) ? d.date : today, amount: pa, by: u.name, pay: pkind, to: pto }; if (pv) prec.v = pv.id; if (pph) prec.photo = pph;
      /* beta 1.34 (Chiwele, 17/12): an item given to another person than the others */
      var pit = (Array.isArray(d.items) ? d.items : []).filter(function (x) { return x && Number(x.i) >= 0 && Number(x.i) < (r.items || []).length && finText(x.to, 60) && finText(x.to, 60) !== pto; }).map(function (x) { return { i: Number(x.i), to: finText(x.to, 60) }; });
      if (pit.length) prec.items = pit;
      r.pays.push(prec); }
    var all = finPaid(r) >= r.amount - 0.005;
    if (all || close) { r.status = 'Paid'; r.paidBy = u.name; r.paidAt = nowIso; r.closed = !all; if (!r.week) r.week = finWeekKey(today); }
    touched(r, all ? 'Paid' : close ? 'Closed, not all paid' : 'Part paid', 'K' + pa + ' of K' + r.amount + ' ' + r.pay + (pto ? ', given to ' + pto : ''));
    return { ok: true };
  }
  /* beta 1.46 (Mauro, 22/12): the bank had a problem and the money was taken in cash (or the other way), after the approval. Only who follows the
     request, with the reason. What was already proved stays as it is */
  if (t === 'pay_way') {
    var kw1 = finKeeper(db.users, r), wn = finText(d.note, 200);
    if (!u.admin && !(kw1 && kw1.id === u.id)) return fail('role');
    if (r.status !== 'Approved' && r.status !== 'Paid') return fail('status');
    if ((d.pay !== 'bank' && d.pay !== 'cash') || d.pay === r.pay) return fail('fields');
    if (!wn) return fail('reason');
    var wvs = finVParts(db, r.id).map(function (x) { return x.v; }), wps = (r.pays || []).filter(function (x) { return x.amount > 0; });
    if (wvs.some(function (v) { return !!v.dossier; })) return fail('stored');
    if (r.receipt) return fail('receipt_in');
    if (wps.some(function (x) { return !!x.photo; })) return fail('proof_in');
    if (d.pay === 'bank' && wvs.some(function (v) { return !!v.withdraw; })) return fail('withdrawn');
    wps.forEach(function (x) { x.pay = d.pay; });
    touched(r, 'Paid by changed', finSetPay(r, d.pay) + ': ' + wn);
    return { ok: true };
  }
  /* the proof of a transfer already written: added after, or changed, until the voucher is stored */
  if (t === 'pay_proof') {
    var kp = finKeeper(db.users, r), pp = (r.pays || [])[Number(d.i)];
    if (!finProves(db, u) && !(kp && kp.id === u.id)) return fail('role');
    if (!pp || !(pp.amount > 0) || (pp.pay || r.pay) !== 'bank') return fail('id');
    if (finVParts(db, r.id).some(function (x) { return !!x.v.dossier && (!pp.v || pp.v === x.v.id); })) return fail('stored');
    var pf = saveFile(d.photo, 'transfer-' + r.id + '-' + (Number(d.i) + 1)); if (!pf) return fail('photo');
    touched(r, pp.photo ? 'Proof of payment changed' : 'Proof of payment added', ''); pp.photo = pf;
    return { ok: true };
  }
  /* takes back the last payment, or opens again a request that was closed */
  if (t === 'unpay') {
    if ((u.role !== 'accountant' || !finPays(u)) && !finTransfers(db, u)) return fail('role');
    if (r.voucher) return fail('voucher');
    var np = r.pays ? r.pays.length : 0;
    if (r.status !== 'Paid' && !(r.status === 'Approved' && np)) return fail('status');
    if (!r.pays) r.pays = []; else if (!r.closed && np) r.pays.pop();
    r.status = 'Approved'; r.closed = false; r.paidBy = ''; r.paidAt = ''; r.receipt = false; r.receiptBy = ''; r.receiptAt = ''; r.stmt = false; r.stmtBy = ''; r.stmtAt = ''; delete r.receiptTick; r.spent = null;
    touched(r, 'Payment undone', '');
    return { ok: true };
  }
  /* after the payment the head of the section writes what was spent and can add a quotation or a supporting document.
     Not the receipt: since beta 1.16 the receipt is a tick of the Accountant (Mauro, 2/12) */
  if (t === 'receipt') {
    if (u.role !== 'accountant' && r.by !== u.id && !finHasSection(u, r.section)) return fail('role');
    if (r.status !== 'Paid') return fail('status');
    /* how much of the money was really spent: what is not spent comes back */
    var sp = d.spent === '' || d.spent == null ? null : Number(d.spent);
    if (sp !== null && (!(sp >= 0) || sp > 100000000)) return fail('amount');
    if (sp !== null) r.spent = Math.round(sp * 100) / 100;
    x = saveFile(d.photo, 'document-' + r.id); if (x) r.docFile = x;
    r.docBy = u.name; r.docAt = nowIso;
    touched(r, x ? 'Supporting document added' : 'Amount spent', r.spent != null ? 'spent K' + r.spent : '');
    return { ok: true };
  }
  /* the Accountant ticks what is there to file with the printed request: the bank statement, the receipt */
  if (t === 'filed') {
    if (d.what !== 'stmt' && d.what !== 'receipt') return fail('fields');
    if (d.what === 'receipt' ? !finRcptOf(db.users, u, r) : u.role !== 'accountant') return fail('role');
    if (r.status !== 'Paid') return fail('status');
    var fk = d.what, on = !!d.on, nit = (r.items || []).length;
    /* beta 1.34 (Chiwele, 17/12): the receipt of one item; the request has its receipt when every item has one */
    if (fk === 'receipt' && d.item != null && d.item !== '') {
      var ii = Number(d.item); if (!(ii >= 0 && ii < nit && ii === Math.floor(ii))) return fail('fields');
      if (!Array.isArray(r.rcItems) || r.rcItems.length !== nit) r.rcItems = (r.items || []).map(function () { return !!r.receipt; });
      r.rcItems[ii] = on; touched(r, 'Receipt of ' + finText(r.items[ii].what || ('item ' + (ii + 1)), 60) + (on ? ' available' : ' not available'), '', true);
      on = r.rcItems.every(function (b) { return b; });
      if (on === !!r.receipt) return { ok: true };
    } else if (fk === 'receipt' && nit) r.rcItems = (r.items || []).map(function () { return on; });
    r[fk] = on; r[fk + 'By'] = on ? u.name : ''; r[fk + 'At'] = on ? nowIso : '';
    /* a receipt marked before beta 1.16 was the step of the head of the section; receiptTick tells the tick of the Accountant from it */
    if (fk === 'receipt') { if (on) r.receiptTick = true; else delete r.receiptTick; }
    if (fk === 'receipt') finVParts(db, r.id).forEach(function (x) { x.v.lines.forEach(function (l) { if (l.id === r.id) l.receipt = on; }); bump(x.v); });
    touched(r, (fk === 'stmt' ? 'Bank statement' : 'Receipt') + (on ? ' available' : ' not available'), '');
    return { ok: true };
  }
  /* the photo of the receipt, a scan or the digital order of the supplier, sent by who asked; Elisabeth checks it and ticks the receipt (Christopher, 15/12) */
  if (t === 'rcpt_photo') {
    /* beta 1.66 (Mauro, 30/12): one receipt can be for several items, also of different requests on the same voucher: on = [{ id, items }].
       Sent by who checks the receipts of a request (tick), the items it is for are ticked at once */
    var many = Array.isArray(d.on) && d.on.length > 0, rcT = [], rcSeen = {};
    (many ? d.on.slice(0, 60) : [{ id: r.id, items: d.items }]).forEach(function (o) {
      var q = o && finFind(db.requests, o.id); if (!q || rcSeen[q.id]) return void rcT.push(null); rcSeen[q.id] = 1;
      rcT.push({ q: q, items: (Array.isArray(o.items) ? o.items : []).map(Number).filter(function (i, k, L) { return i >= 0 && i < (q.items || []).length && L.indexOf(i) === k; }) });
    });
    if (rcT.some(function (o) { return !o; })) return fail('fields');
    if (rcT.length > 1 && !(db.vouchers || []).some(function (v) { return !v.cancelled && rcT.every(function (o) { return (v.lines || []).some(function (l) { return l.id === o.q.id; }); }); })) return fail('fields');
    for (var rk = 0; rk < rcT.length; rk++) {
      var rq = rcT[rk].q;
      if (u.role !== 'accountant' && rq.by !== u.id && rq.behalfId !== u.id && !finHasSection(u, rq.section)) return fail('role');
      if (rq.status === 'Cancelled' || !(finPaid(rq) > 0) || (rq.receipt && !finRcptOf(db.users, u, rq))) return fail('status');
      /* beta 1.49 (Chiwele, 24/12): several receipts for one voucher; one more can come after the tick, until the voucher is stored */
      if (rq.receipt) { var rcv = finVLast(db, rq); if (rcv && rcv.dossier) return fail('stored'); }
      if (!rq.rcpts) rq.rcpts = rq.rcptFile ? [{ file: rq.rcptFile, by: rq.rcptBy || '', at: rq.rcptAt || nowIso }] : [];
      if (rq.rcpts.length >= 40) return fail('fields');
    }
    x = saveFile(d.photo, 'receipt-' + rcT[0].q.id + (rcT[0].q.rcpts.length ? '-' + (rcT[0].q.rcpts.length + 1) : '')); if (!x) return fail('photo');
    rcT.forEach(function (o) {
      var q = o.q, n = (q.items || []).length, rcr = { file: x, by: u.name, at: nowIso }; if (o.items.length) rcr.items = o.items; q.rcpts.push(rcr);
      q.rcptFile = x; q.rcptBy = u.name; q.rcptAt = nowIso;
      touched(q, 'Receipt sent', (o.items.length ? 'for ' + o.items.map(function (i) { return q.items[i].what; }).join(', ') + '. ' : '') + (d.note ? finText(d.note, 120) : ''));
      if (!d.tick || q.receipt || !finRcptOf(db.users, u, q)) return;
      if (n) {
        if (!Array.isArray(q.rcItems) || q.rcItems.length !== n) q.rcItems = q.items.map(function () { return false; });
        q.rcItems = q.rcItems.map(function (b, i) { return b || !o.items.length || o.items.indexOf(i) >= 0; });
      }
      if (q.status !== 'Paid' || (n && !q.rcItems.every(function (b) { return b; }))) return;
      q.receipt = true; q.receiptBy = u.name; q.receiptAt = nowIso; q.receiptTick = true;
      finVParts(db, q.id).forEach(function (y) { y.v.lines.forEach(function (l) { if (l.id === q.id) l.receipt = true; }); bump(y.v); });
      touched(q, 'Receipt available', '');
    });
    return { ok: true };
  }
  /* beta 1.34 (Elena, 17/12): paid in cash, who asked says the paper receipt has been brought to Elisabeth; she still ticks it */
  if (t === 'rcpt_brought') {
    if (u.role !== 'accountant' && r.by !== u.id && r.behalfId !== u.id && !finHasSection(u, r.section)) return fail('role');
    if (!(finPaid(r) > 0) || r.receipt) return fail('status');
    if (d.on === false) { delete r.brought; touched(r, 'Receipt not brought', ''); return { ok: true }; }
    r.brought = { by: u.name, at: nowIso }; touched(r, 'Receipt brought to ' + finPlainName((finKeeper(db.users, r) || { name: 'Elisabeth' }).name), '');
    return { ok: true };
  }
  if (t === 'quote_add') {
    if (u.role !== 'accountant' && r.by !== u.id && !finHasSection(u, r.section)) return fail('role');
    x = finQuotes(r).length; putDocs(r, 'quotation-' + r.id); if (finQuotes(r).length === x) return fail('photo');
    touched(r, 'Quotation added', '');
    return { ok: true };
  }
  /* beta 1.58 (Christopher Mulenga, 28/12): a request with several items gets a name of its own, also after it was sent */
  if (t === 'req_name') {
    if (!finCanName(u, r)) return fail('role');
    x = finText(d.what, 120); if (!x || !r.items || r.items.length < 2 || r.month) return fail('fields');
    var was = r.what; r.what = x; touched(r, 'Name of the request', was + ' > ' + x);
    return { ok: true };
  }
  return fail('action');
}

/* ---- one call from a phone ---- */
/* beta 1.38 (Mauro, 18/12): sign-in with Google on our own script, as in CYP EDU. On when the script has a Google client (googleOn).
   The page gets an ID token from Google; the script checks it (store.googleCheck) and finds the person by the Gmail written on the person.
   A Gmail not written yet is linked once with the PIN of that person. The session lasts 30 days, signed with a secret of the script (store.hmac).
   An administrator can enter as another person: the records then carry "<person> (entered by <administrator>)". */
var FIN_SESS_DAYS = 30;
function finGoogle(store) { var g = store && store.gauth ? store.gauth() : null; return g && g.client ? g : null; }
function finMail(e) { e = String(e || '').trim().toLowerCase(); return /^[^\s@|]+@[^\s@|]+\.[^\s@|]+$/.test(e) && e.length <= 120 ? e : ''; }
/* beta 1.46 (Mauro, 23/12): a person can have more than one Google address (the Gmail and the one of cicetekelo.org), written with a comma between them.
   Every one opens the same person. null when one of them is not an address, or they are more than 5 */
function finMails(e) {
  var o = [], bad = false; String(e || '').split(/[\s,;]+/).forEach(function (x) { if (!x) return; var m = finMail(x); if (!m) bad = true; else if (o.indexOf(m) < 0) o.push(m); });
  return bad || o.length > 5 ? null : o;
}
/* beta 1.58 (Mauro, 28/12): the address of the administration is used by more than one person, so it can be written on more than one administrator, and opens
   only administrators. Every other address stays on one person */
var FIN_ADMIN_MAIL = 'admin@cicetekelo.org';
function finByMail(db, em) { var o = []; for (var i = 0; i < db.users.length; i++) { var x = db.users[i]; if (x.active !== false && !x.deleted && em && (em !== FIN_ADMIN_MAIL || x.admin) && (finMails(x.email) || []).indexOf(em) >= 0) o.push(x); } return o; }
/* what Google says of this sign-in: null when it is not for this app, not verified or too old */
function finGToken(req, store, g, now) {
  var t = store.googleCheck(String(req.idToken || '').slice(0, 4000));
  if (!t || t.aud !== g.client || !t.verified || !(Number(t.exp) * 1000 > Date.parse(now)) || !finMail(t.email)) return null;
  return { mail: finMail(t.email), hd: String(t.hd || '').toLowerCase() };
}
function finGOpen(em, hits, store, now) {
  var until = Date.parse(now) + FIN_SESS_DAYS * 86400000, body = em + '|' + until;
  return { ok: true, session: 'g:' + body + '|' + store.hmac(body), email: em, ids: hits.map(function (h) { return h.id; }), until: until };
}
/* beta 1.56 (Mauro, 28/12): on a new device an account of cicetekelo.org opens the app without the link. The only call without the key of the link:
   Google must confirm that the account belongs to our Workspace (hd) and the address must be in People. Everybody else gets an error and no data */
var FIN_DOMAIN = 'cicetekelo.org';
function finGStart(req, store) {
  if (!store.key()) return { ok: false, error: 'key' };
  var mv = store.moved ? store.moved() : ''; if (mv) return { ok: false, error: 'moved', url: mv };
  var g = finGoogle(store), now = store.now(); if (!g) return { ok: false, error: 'action' };
  var t = finGToken(req, store, g, now); if (!t) return { ok: false, error: 'google' };
  if (t.hd !== FIN_DOMAIN || t.mail.split('@')[1] !== FIN_DOMAIN) return { ok: false, error: 'domain' };
  var hits = finByMail(store.load() || finNewDb(), t.mail); if (!hits.length) return { ok: false, error: 'not_linked', email: t.mail };
  var r = finGOpen(t.mail, hits, store, now); r.key = store.key(); return r;
}
function finGSignin(db, req, store, g, now) {
  if (!g) return { ok: false, error: 'action' };
  var t = finGToken(req, store, g, now); if (!t) return { ok: false, error: 'google' };
  var em = t.mail;
  var hits = finByMail(db, em);
  if (!hits.length && req.user) {
    var x = finFind(db.users, req.user);
    if (!x || x.active === false || x.deleted) return { ok: false, error: 'user' };
    if (x.email) return { ok: false, error: 'taken' };
    if (x.lockUntil && now < x.lockUntil) return { ok: false, error: 'locked', until: x.lockUntil };
    if (!req.cred || x.cred !== req.cred) return { ok: false, error: 'pin' };
    db.rev++; x.email = em; x.rev = db.rev;
    store.save(db, { requests: [], audit: [{ time: now, user: x.name, action: 'Google address linked', no: '', detail: em }] });
    hits = [x];
  }
  if (!hits.length) return { ok: false, error: 'not_linked', email: em };
  return finGOpen(em, hits, store, now);
}
/* the people this sign-in opens: one, or the administrators of the shared address */
function finGSession(cred, store, db, now) {
  var t = String(cred || '').slice(2).split('|'); if (t.length !== 3) return [];
  var body = t[0] + '|' + t[1]; if (store.hmac(body) !== t[2] || !(Number(t[1]) > Date.parse(now))) return [];
  return finByMail(db, finMail(t[0]));
}
function finHandle(req, store) {
  if (req && req.action === 'gstart') return finGStart(req, store);
  if (!req || !store.key() || req.key !== store.key()) return { ok: false, error: 'key' };
  /* beta 1.33: the database was copied to the script of the project's Google account; every phone learns the new address here and goes on there by itself */
  var mv = store.moved ? store.moved() : ''; if (mv) return { ok: false, error: 'moved', url: mv };
  var db = store.load() || finNewDb(), now = store.now(), a = req.action, i;
  finAcctsLoad(db.settings);
  function pub() { var out = []; for (var k = 0; k < db.users.length; k++) out.push(finPublicUser(db.users[k])); return out; }

  var g = finGoogle(store);
  if (a === 'hello') return { ok: true, empty: db.users.length === 0, users: pub(), settings: finPubSettings(db.settings, false, null), rev: db.rev, now: now, signin: g ? 'google' : '', client: g ? g.client : '' };
  if (a === 'first_admin') {
    if (db.users.length) return { ok: false, error: 'not_empty' };
    var nm = finText(req.name, 60);
    if (!req.id || !nm || !req.salt || !req.cred || FIN_ROLES.indexOf(req.role) < 0) return { ok: false, error: 'fields' };
    db.rev++;
    db.users.push({ id: String(req.id), name: nm, role: req.role, sections: [], admin: true, active: true, salt: String(req.salt), cred: String(req.cred), fails: 0, lockUntil: '', rev: db.rev });
    store.save(db, { requests: [], audit: [{ time: now, user: nm, action: 'First administrator', no: '', detail: '' }] });
    return { ok: true, users: pub() };
  }

  if (!db.comments) db.comments = [];
  if (!db.vouchers) db.vouchers = [];
  /* a comment from the demo: the link is enough, the person writes a name */
  if (a === 'comment') {
    var who = finText(req.name, 60);
    if (!req.id || !who || !finText(req.text)) return { ok: false, error: 'fields' };
    if (finFind(db.comments, req.id)) return { ok: true, again: true };
    if (db.comments.length >= 3000) return { ok: false, error: 'full' };
    var cm = finCommentRec(req, now, '', who, !req.signin);      /* from the demo, or from the first screen before signing in */
    db.rev++; cm.rev = db.rev; db.comments.push(cm);
    store.save(db, { requests: [], comments: [cm], audit: [{ time: now, user: who + (req.signin ? ' (not signed in)' : ' (demo)'), action: 'Comment on the app', no: '', detail: cm.page + ': ' + cm.text.slice(0, 80) }] });
    return { ok: true };
  }

  /* after the stream the person writes the PIN: the app asks which of the people of that stream have it */
  if (a === 'who') {
    var wh = db.who || (db.who = { fails: 0, lock: '' }), cands = req.cands || [], hits = [];
    if (wh.lock && now < wh.lock) return { ok: false, error: 'locked', until: wh.lock };
    if (!cands.length || cands.length > 80) return { ok: false, error: 'fields' };
    for (i = 0; i < cands.length; i++) { var cu = cands[i] ? finFind(db.users, cands[i].id) : null; if (cu && cu.active !== false && cands[i].cred && cu.cred === cands[i].cred && !(cu.lockUntil && now < cu.lockUntil)) hits.push(cu.id); }
    if (!hits.length) {
      wh.fails = (wh.fails || 0) + 1;
      if (wh.fails >= 5) { wh.fails = 0; wh.lock = new Date(Date.parse(now) + 60000).toISOString(); }
      store.save(db, { requests: [], audit: [] });
      return { ok: false, error: 'pin' };
    }
    if (wh.fails || wh.lock) { wh.fails = 0; wh.lock = ''; store.save(db, { requests: [], audit: [] }); }
    return { ok: true, ids: hits };
  }

  if (a === 'gsignin') return finGSignin(db, req, store, g, now);
  var u = null, real = null, dirty = false;
  if (g && String(req.cred || '').indexOf('g:') === 0) {
    var sl = finGSession(req.cred, store, db, now), sx = finFind(sl, req.user) || finFind(sl, req.real) || sl[0];      /* real: who is entering as another person */
    if (!sx) return { ok: false, error: 'signin' };
    if (sx.id === req.user) u = sx;
    else if (sx.admin && req.as && req.as === req.user) {
      var tg = finFind(db.users, req.user);
      if (!tg || tg.active === false || tg.deleted) return { ok: false, error: 'user' };
      real = sx; u = Object.create(tg); u.name = tg.name + ' (entered by ' + sx.name + ')';
    } else return { ok: false, error: 'signin' };
  } else if (g) return { ok: false, error: 'signin' };
  else {
    u = finFind(db.users, req.user);
    if (!u || u.active === false) return { ok: false, error: 'user' };
    if (u.lockUntil && now < u.lockUntil) return { ok: false, error: 'locked', until: u.lockUntil };
    if (!req.cred || u.cred !== req.cred) {
      u.fails = (u.fails || 0) + 1;
      if (u.fails >= 5) { u.fails = 0; u.lockUntil = new Date(Date.parse(now) + 60000).toISOString(); }
      store.save(db, { requests: [], audit: [] });
      return { ok: false, error: 'pin' };
    }
    if (u.fails || u.lockUntil) { u.fails = 0; u.lockUntil = ''; dirty = true; }
  }

  if (a === 'login') { if (dirty) store.save(db, { requests: [], audit: [] }); return { ok: true, me: finPublicUser(u), now: now }; }
  if (a === 'file_get') {
    var owner = null;
    for (i = 0; i < db.requests.length; i++) if (finQuotes(db.requests[i]).indexOf(req.id) >= 0 || db.requests[i].receiptFile === req.id || db.requests[i].docFile === req.id || db.requests[i].rcptFile === req.id) owner = db.requests[i];
    /* beta 1.34: the receipts sent one by one, the photos of the payments, and for who sees everything the bank papers of the vouchers and deposits */
    for (i = 0; !owner && i < db.requests.length; i++) if ((db.requests[i].rcpts || []).some(function (x) { return x.file === req.id; }) || (db.requests[i].pays || []).some(function (x) { return x.photo === req.id; })) owner = db.requests[i];
    if (!owner && finSeesAll(u) && ((db.vouchers || []).some(function (v) { return v.withdraw && v.withdraw.photo === req.id; }) || ((db.settings || {}).deposits || []).some(function (x) { return x.photo === req.id; }))) owner = { all: true };
    /* beta 1.66: a receipt can be on several requests: enough to see one of them */
    if (owner && !owner.all && !finSeesRequest(u, owner)) owner = db.requests.filter(function (q) { return (q.rcpts || []).some(function (x) { return x.file === req.id; }) && finSeesRequest(u, q); })[0] || owner;
    if (!owner || (!owner.all && !finSeesRequest(u, owner))) return { ok: false, error: 'id' };
    var f = store.getFile(req.id);
    return f ? { ok: true, mime: f.mime, b64: f.b64 } : { ok: false, error: 'id' };
  }
  if (a !== 'sync') return { ok: false, error: 'action' };

  var results = [], info = { requests: [], audit: [], comments: [] }, ops = req.ops || [];
  /* once: the day of the decisions moves from Thursday, the first default, to Monday, as asked on 16 November 2026 */
  if (!db.settings.dayV2) {
    var wasThu = db.settings.approvalDay === 4;
    if (wasThu) db.settings.approvalDay = 1;
    db.settings.dayV2 = true; db.rev++; db.settings.rev = db.rev; dirty = true;
    if (wasThu) info.audit.push({ time: now, user: 'CYP FIN', action: 'Rules changed', no: '', detail: 'Day of the decisions: Monday' });
  }
  if (!db.settings.codeV2) {
    if (store.keep) store.keep('cyp-fin-before-codes.json', JSON.stringify(db));
    for (var ck in db) if (ck !== 'opIds' && ck !== 'rev' && Object.prototype.hasOwnProperty.call(db, ck)) db[ck] = finCodeMove(db[ck]);
    db.rev++; db.settings.codeV2 = now; db.settings.codeRev = db.rev; db.settings.rev = db.rev; db.settings.wipeRev = db.rev; dirty = true;
    for (i = 0; i < db.requests.length; i++) { db.requests[i].rev = db.rev; info.requests.push(db.requests[i]); }
    info.audit.push({ time: now, user: 'CYP FIN', action: 'Rules changed', no: '', detail: 'Codes: Agriculture (farm) FRM to AGR, Skills Agriculture AGR to SKA' });
  }
  var ans = finAnswer(db, now);
  for (i = 0; i < ans.length; i++) {
    db.rev++; ans[i].rev = db.rev; info.comments.push(ans[i]); dirty = true;
    info.audit.push({ time: now, user: 'CYP FIN', action: 'Comment closed', no: '', detail: ans[i].ans + ': ' + ans[i].text.slice(0, 80) });
  }
  /* the rate of the day: asked once a day, and again after an hour when Google did not give it */
  var fd = db.settings.fxDay || {}, fday = finToday(now);
  if (store.rates && fd.on !== fday && fd.tried !== now.slice(0, 13)) {
    var fk = store.rates(); db.settings.fxDay = fk ? { on: fday, k: fk } : { on: fd.on || '', k: fd.k || null, tried: now.slice(0, 13) }; dirty = true;
    if (fk) { db.rev++; db.settings.rev = db.rev; }
  }
  for (i = 0; i < ops.length; i++) {
    var op = ops[i];
    if (!op || !op.id) { results.push({ id: '', ok: false, error: 'op' }); continue; }
    if (db.opIds.indexOf(op.id) >= 0) { results.push({ id: op.id, ok: true, again: true }); continue; }
    var res;
    if (req.codes !== 2 && (Number(req.since) || 0) < (db.settings.codeRev || 0)) op.d = finCodeMove(op.d);      /* an older app that has not read the new codes yet (beta 1.45 changes its own queue once) */
    if (real && (op.t === 'pin' || op.t === 'sig')) { results.push({ id: op.id, ok: false, error: 'as' }); continue; }
    try { res = finApply(db, u, op, now, store, info); } catch (err) { res = { ok: false, error: 'server', detail: String(err) }; }
    res.id = op.id; results.push(res);
    if (res.ok) db.opIds.push(op.id);      /* beta 1.63: a refused change sent again, because the answer was lost, is refused again and not taken as done */
    if (db.opIds.length > 3000) db.opIds.splice(0, db.opIds.length - 3000);
    dirty = true;
    if (u.active === false) break;
  }
  if (dirty) store.save(db, info);

  var since = Number(req.since) || 0, full = since === 0 || (u.rev || 0) > since || (db.settings.wipeRev || 0) > since, out = { ok: true, results: results, rev: db.rev, full: full, now: now, me: finPublicUser(u) };
  if (full) since = 0;
  out.users = []; out.requests = []; out.deadlines = []; out.comments = []; out.vouchers = [];
  for (i = 0; i < db.users.length; i++) if ((db.users[i].rev || 0) > since) out.users.push(finPublicUser(db.users[i]));
  for (i = 0; i < db.requests.length; i++) if (db.requests[i].rev > since && finSeesRequest(u, db.requests[i])) out.requests.push(finForUser(u, db.requests[i]));
  for (i = 0; i < db.deadlines.length; i++) if (db.deadlines[i].rev > since && (finSeesAll(u) || finHasSection(u, db.deadlines[i].section))) out.deadlines.push(db.deadlines[i]);
  if (u.admin && !real) { out.emails = {}; for (i = 0; i < db.users.length; i++) if (db.users[i].email) out.emails[db.users[i].id] = db.users[i].email; }
  if (finSeesAll(u)) for (i = 0; i < db.vouchers.length; i++) if ((db.vouchers[i].rev || 0) > since) out.vouchers.push(db.vouchers[i]);
  /* the administrator reads all the comments; the others get back their own */
  for (i = 0; i < db.comments.length; i++) if (db.comments[i].rev > since && (u.admin || db.comments[i].by === u.id)) out.comments.push(db.comments[i]);
  if ((db.settings.rev || 0) > since || full) out.settings = finPubSettings(db.settings, finSeesAll(u) || finRevParts(u).indexOf('S') >= 0 || finRevParts(u).indexOf('E') >= 0, u);
  return out;
}

if (typeof module !== 'undefined') module.exports = { finProves: finProves, finCanTurn: finCanTurn, finCanErase: finCanErase, finTurnTo: finTurnTo, finBudAsks: finBudAsks, finQuotes: finQuotes, finDayRate: finDayRate, finSalAcct: finSalAcct, finReqAcct: finReqAcct, finTicks: finTicks, finTickPlan: finTickPlan, finTickSeed: finTickSeed, finNamed: finNamed, finTickOk: finTickOk, finMonthWrites: finMonthWrites, finAsks: finAsks, finProofIn: finProofIn, finCodeMove: finCodeMove, finCodeStr: finCodeStr, finSetPay: finSetPay, finIsRev: finIsRev, finIsFin: finIsFin, finIsEduRev: finIsEduRev, finRevChoices: finRevChoices, finTakes: finTakes, finTakesReq: finTakesReq, finRevStage: finRevStage, finCanDecide: finCanDecide, finReqShare: finReqShare, finAcctSet: finAcctSet, finHasAccts: finHasAccts, finReqAccts: finReqAccts, finAcctLeft: finAcctLeft, finAcctName: finAcctName, finPayShare: finPayShare, finOwedOn: finOwedOn, finAcctSee: finAcctSee, finAddLine: finAddLine, finAcctsLoad: finAcctsLoad, FIN_ACCTS: FIN_ACCTS, finStmt: finStmt, finYear: finYear, finBudgetOk: finBudgetOk, FIN_COM_CODES: FIN_COM_CODES, FIN_FIX_DAY: FIN_FIX_DAY, finFixDay: finFixDay, FIN_FIXED: FIN_FIXED, finFixDue: finFixDue, finFixPaid: finFixPaid, finFixLeft: finFixLeft, finAside: finAside, finSalReqs: finSalReqs, finAnyTick: finAnyTick, finBankGo: finBankGo, finTransfers: finTransfers, finByTransfer: finByTransfer, finPlainName: finPlainName, finMails: finMails, finIsKeeper: finIsKeeper, finKeeper: finKeeper, finSameName: finSameName, finVKeeper: finVKeeper, finRcptOf: finRcptOf, finCloses: finCloses, finNeedsRcpt: finNeedsRcpt, finLineLack: finLineLack, finVCash: finVCash, FIN_ANSWERED: FIN_ANSWERED, finVParts: finVParts, finVItems: finVItems, finAcctKey: finAcctKey, FIN_ACCT_CATS: FIN_ACCT_CATS, finFull: finFull, finVRest: finVRest, finVLast: finVLast, finGivenOn: finGivenOn, finPays: finPays, finAvail: finAvail, finMissing: finMissing, finRcpt: finRcpt, FIN_ACCTS: FIN_ACCTS, finAcct: finAcct, finIsAcct: finIsAcct, finOldDept: finOldDept, finAssigned: finAssigned, FIN_NATURES: FIN_NATURES, finWhere: finWhere, finForUser: finForUser, finPrivate: finPrivate, FIN_PRIVATE_STEPS: FIN_PRIVATE_STEPS, FIN_LATE_DAYS: FIN_LATE_DAYS, finRoute: finRoute, finStraight: finStraight, finKind: finKind, finKindText: finKindText, finComDept: finComDept, finComOnly: finComOnly, finCanTake: finCanTake, finTickTo: finTickTo, FIN_EDU: FIN_EDU, finEdu: finEdu, finFinal: finFinal, finCanRev: finCanRev, finRecItems: finRecItems, finPubSettings: finPubSettings, finPlanned: finPlanned, finPart: finPart, finRevParts: finRevParts, finReviews: finReviews, finPaid: finPaid, finHandle: finHandle, finApply: finApply, finNewDb: finNewDb, finWorkDays: finWorkDays, finAskBy: finAskBy, finWeekKey: finWeekKey, finToday: finToday, finAddDays: finAddDays, finAddMonth: finAddMonth };
