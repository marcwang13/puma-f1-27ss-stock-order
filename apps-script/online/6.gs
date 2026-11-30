// 6/6：Email 驗證碼登入
// ── Email 驗證碼登入 ─────────────────────────────────────────
function authSecret_() {
const pr = PropertiesService.getScriptProperties();
let k = pr.getProperty('AUTH_SECRET');
if (!k) { k = Utilities.getUuid() + Utilities.getUuid(); pr.setProperty('AUTH_SECRET', k); }
return k;
}
function normEmail_(e) {
const s = String(e || '').trim().toLowerCase();
return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s) ? s : '';
}
function tokenFor_(email) {
return Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(email, authSecret_()));
}
function authEmail_(a) {
if (!a) return '';
const em = normEmail_(a.email);
return em && a.token && String(a.token) === tokenFor_(em) ? em : '';
}
function otpSend_(email) {
const em = normEmail_(email);
if (!em) return 'invalid_email';
const c = CacheService.getScriptCache();
if (c.get('otpwait:' + em)) return 'wait';
const code = String(Math.floor(100000 + Math.random() * 900000));
c.put('otp:' + em, code, 600);
c.put('otptry:' + em, '0', 600);
c.put('otpwait:' + em, '1', 60);
MailApp.sendEmail({ to: em, subject: `PUMA F1 27SS 現貨接單 登入驗證碼：${code}`, name: 'PUMA F1 台灣',
htmlBody: `<div style="font-family:Arial,'Microsoft JhengHei',sans-serif;font-size:14px;color:#222"><div style="background:#15181c;padding:18px 22px"><img src="https://emerswhl-restock.surge.sh/brand/logo-full.png" alt="EMERS-WHL TW" width="220" style="height:auto;width:220px;display:block;border:0"></div><h2 style="color:#c8102e;margin:0 0 8px">PUMA F1 27SS 現貨接單</h2><p>您的登入驗證碼是：</p><p style="font-size:28px;font-weight:bold;letter-spacing:6px;margin:8px 0">${code}</p><p style="color:#666">10 分鐘內有效。如果不是您本人要登入，請忽略這封信。</p></div>` });
return 'ok';
}
function otpVerify_(email, code) {
const em = normEmail_(email);
if (!em) return { error: 'invalid_email' };
const c = CacheService.getScriptCache();
const want = c.get('otp:' + em);
if (!want) return { error: 'expired' };
const tries = Number(c.get('otptry:' + em) || 0) + 1;
c.put('otptry:' + em, String(tries), 600);
if (tries > 5) { c.remove('otp:' + em); return { error: 'too_many' }; }
if (String(code || '').trim() !== want) return { error: 'bad_code' };
c.remove('otp:' + em);
return { email: em, token: tokenFor_(em) };
}

function out_(s) {
return ContentService.createTextOutput(s);
}
