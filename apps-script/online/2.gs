// 2/6：會員票券、doGet／doPost、訂單彙整
const SSO_PROXY_URL = 'https://script.google.com/macros/s/AKfycbzsqRbmJYu8EsA6bD4E7uGDt8gIIdAiMv0ifNaPvfeZN_iuPxt4hNYyo0M0y-_UGbK_ng/exec';
function memberViaProxy_(ticket){
const c = CacheService.getScriptCache(), ck = 'sso:' + Utilities.base64EncodeWebSafe(Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, ticket));
if (c.get(ck) === '1') return true;
try {
const r = UrlFetchApp.fetch(SSO_PROXY_URL, { method: 'post', contentType: 'text/plain;charset=utf-8', payload: JSON.stringify({ action: 'member', ticket: ticket }), muteHttpExceptions: true, followRedirects: true });
const ok = !!(JSON.parse(r.getContentText()) || {}).ok;
if (ok) c.put(ck, '1', 300);
return ok;
} catch (err) { return false; }
}
function memberOk_(ticket){
const secret = PropertiesService.getScriptProperties().getProperty('PREORDER_SSO_SECRET');
if (!secret && ticket) return memberViaProxy_(String(ticket));
ticket = String(ticket || '');
const i = ticket.lastIndexOf('.');
if (!secret || i < 1) return false;
const body = ticket.slice(0, i), sig = ticket.slice(i + 1);
const expect = ssoB64_(Utilities.computeHmacSha256Signature(body, secret));
if (expect.length !== sig.length) return false;
let diff = 0;
for (let n = 0; n < expect.length; n++) diff |= expect.charCodeAt(n) ^ sig.charCodeAt(n);
if (diff) return false;
try {
const p = JSON.parse(Utilities.newBlob(Utilities.base64DecodeWebSafe(ssoPad_(body))).getDataAsString());
return !!(p && p.e && Number(p.x) > Date.now());
} catch (err) { return false; }
}
function staffOk_(d){ return adminOk_(d && d.key) || memberOk_(d && d.ticket); }


function doGet(e) {
const p = (e && e.parameter) || {};
if (p.action === 'list') {
if (!adminOk_(p.key)) return json_({ error: 'forbidden' });
return json_({ orders: listOrders_(SpreadsheetApp.getActiveSpreadsheet()) });
}
if (p.action === 'avail') return json_({ avail: avail_(SpreadsheetApp.getActiveSpreadsheet(), ''), date: STOCK_DATE });
return ContentService.createTextOutput('PUMA F1 27SS 現貨接單 收單程式 v3 運作中');
}

function json_(o) {
return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// 給網站「訂單彙整」用：訂單＋明細
function listOrders_(ss) {
const os = sheet_(ss, '訂單', ORDER_HEAD), ls = sheet_(ss, '明細', LINE_HEAD);
const on = os.getLastRow(), ln = ls.getLastRow();
if (on < 2) return [];
const H = h => ORDER_HEAD.indexOf(h);
const iso = v => v instanceof Date ? v.toISOString() : String(v || '');
const byOid = {};
(ln < 2 ? [] : ls.getRange(2, 1, ln - 1, LINE_HEAD.length).getValues()).forEach(r => {
(byOid[String(r[1])] = byOid[String(r[1])] || []).push({ branch: String(r[3] || ''), sheet: r[4], mon: r[5], style: r[6], sku: r[7], en: r[8], zh: r[9],
color: r[10], size: String(r[11]), qty: Number(r[12] || 0), price: Number(r[13] || 0) });
});
return os.getRange(2, 1, on - 1, ORDER_HEAD.length).getValues().filter(o => o[1]).map(o => ({
oid: String(o[1]), submittedAt: iso(o[0]), store: String(o[2] || ''), contact: String(o[3] || ''), phone: String(o[4] || ''),
email: String(o[5] || ''), note: String(o[6] || ''), styles: Number(o[H('款色數')] || 0), qty: Number(o[H('件數')] || 0),
amount: Number(o[H('零售金額')] || 0), status: String(o[H('狀態')] || '已送出'), account: String(o[H('帳號 Email')] || '').toLowerCase(),
edited: String(o[H('最後修改')] || ''), lines: byOid[String(o[1])] || []
}));
}

// 管理者在網站改狀態（例如「已確認」）
function setStatus_(ss, oid, status) {
const os = sheet_(ss, '訂單', ORDER_HEAD);
const row = findOid_(os, oid);
if (!row) return 'deleted';
os.getRange(row, ORDER_HEAD.indexOf('狀態') + 1).setValue(status);
const log = logSheet_(ss), n = log.getLastRow();
if (n) log.getRange(1, 1, n, 3).getValues().forEach(v => {
if (String(v[0]) === oid && v[2] && ss.getSheetByName(String(v[2]))) ss.getSheetByName(String(v[2])).getRange(9, 2).setValue(status);
});
return 'ok';
}

function doPost(e) {
const lock = LockService.getScriptLock();
lock.waitLock(30000);
try {
const d = JSON.parse(e.postData.contents);
if (d && d.action === 'avail') return out_(JSON.stringify({ avail: avail_(SpreadsheetApp.getActiveSpreadsheet(), ''), date: STOCK_DATE }));
if (d && d.action === 'otp_send') return out_(otpSend_(d.email));
if (d && d.action === 'otp_verify') return out_(JSON.stringify(otpVerify_(d.email, d.code)));
const acct = authEmail_(d && d.auth);
if (d && d.action === 'mine') {
if (!acct) return out_(JSON.stringify({ error: 'login_required' }));
return out_(JSON.stringify({ orders: listOrders_(SpreadsheetApp.getActiveSpreadsheet()).filter(o => o.account === acct) }));
}
if (d && d.action === 'cancel' && d.oid) {
if (!acct) return out_('login_required');
return out_(cancel_(SpreadsheetApp.getActiveSpreadsheet(), String(d.oid), acct));
}
if (d && d.action === 'member') return out_(JSON.stringify(memberOk_(d.ticket) ? { ok: true } : { error: 'forbidden' }));
if (d && d.action === 'list') { if (!staffOk_(d)) return out_(JSON.stringify({ error: 'forbidden' })); return out_(JSON.stringify({ orders: listOrders_(SpreadsheetApp.getActiveSpreadsheet()) })); }
if (d && d.action === 'admin_delete' && d.oid) return out_(staffOk_(d) ? cancel_(SpreadsheetApp.getActiveSpreadsheet(), String(d.oid), '', true) : 'forbidden');
if (d && d.action === 'status' && d.oid) return out_(staffOk_(d) ? setStatus_(SpreadsheetApp.getActiveSpreadsheet(), String(d.oid), String(d.status || '已確認')) : 'forbidden');
if (d && d.action === 'admin_save') {
if (!staffOk_(d)) return out_('forbidden');
if (!d.oid || !Array.isArray(d.lines)) return out_('invalid');
return out_(saveOrder_(SpreadsheetApp.getActiveSpreadsheet(), d, '', true));
}
if (!d || !d.oid || !Array.isArray(d.lines)) return out_('invalid');
if (!acct) return out_('login_required');
return out_(saveOrder_(SpreadsheetApp.getActiveSpreadsheet(), d, acct, false));
} catch (err) {
return out_('error: ' + err);
} finally {
lock.releaseLock();
}
}
