/**
 * PUMA F1 27SS 現貨接單：收單程式（Google Apps Script，綁在 Google 試算表上）
 *
 * 現貨規則（先送出先占）：每個色碼 SKU＋尺寸的可訂量＝STOCK 的可接單量－其他有效訂單（狀態不是作廢）已訂的數量。
 * 送單／業務修改時用 LockService 排隊後再檢查一次，超過就回 over_stock:[...]，網頁會自動調降並請客人確認。
 * 網頁用 action=avail 讀剩餘可訂量（只有數字，不含客戶資料）。要改成「每張單只限可接單量、不跨單扣」：LIMIT_ACROSS_ORDERS 改 false。
 * 可接單量更新：重跑 tools/build_data.py，把下面 STOCK 換成 tools/stock_for_codegs.json 的內容，STOCK_DATE 一起改，再部署新版本。
 *
 * 安裝（照 DSTC／WAAC：系統帳號 emerswhlsystem.marc@gmail.com 名下，逐步說明見 upl9/2xu_as/STEPS.md）：
 * 1. 系統帳號新增 Google 試算表「PUMA F1 27SS 現貨接單 線上訂單」→ 選單「擴充功能」→「Apps Script」
 * 2. 把這個檔案的內容整份貼上取代原本的程式碼，儲存
 * 3. 右上「部署」→「新增部署作業」→ 類型選「網頁應用程式」
 *    執行身分：我；誰可以存取：所有人 → 部署 → 依畫面授權
 * 4. 複製「網頁應用程式網址」（…/exec），貼到網站的 config.js 的 SUBMIT_URL
 * 指令碼屬性：都不用手動設（同 DSTC／WAAC）。AUTH_SECRET 第一次寄驗證碼時自動產生；
 *   PREORDER_SSO_SECRET 沒設時訂單彙整票券改請 Early Buy 收單程式代驗（SSO_PROXY_URL）；ADMIN_KEY 沒設＝舊的 key 管理入口關閉。
 *   測試期間可加 NOTIFY_TO_TEST（例：系統信箱），內部通知信改寄這裡、不寄會員群組；測完刪掉這個屬性即恢復寄 NOTIFY_TO。
 *
 * 每張訂單會寫入兩個分頁：
 * - 訂單：一張單一列（同一個訂單編號再次送出會覆蓋舊資料）
 * - 明細：每個款色尺寸一列（連鎖分店會分店分開列）
 * - 另外每張訂單自動開一個分頁，分頁名＝經銷商／店名，款色一列、尺寸橫排
 *   （舊訂單要補分頁：編輯器選 rebuildOrderTabs 執行一次）
 *
 * 刪除／作廢訂單：
 * - 直接刪掉「訂單」分頁裡那一列（明細可一起刪），或把「狀態」改成「作廢」
 * - 之後客人就算從「我的訂單」修改再送出，也不會再寫進來，網頁會請客人重新下新單
 * - 隱藏分頁「_紀錄」記錄收過的訂單編號，請不要刪除
 *
 * 管理者檢視：訂單彙整只從內部站帶會員票券（網址 hash #admin=，不進伺服器紀錄）開啟。ADMIN_KEY 仍可在後端驗證舊的 key，前台不再提供輸入
 * 管理者編輯：訂單彙整按「編輯訂單」→ 改數量／分店／經銷商資料 → 送出。保留原下單帳號與狀態，
 *   「最後修改」欄記錄「業務 時間」；可選擇是否寄「訂單已由業務調整」信給客人
 * 客人刪除：「我的訂單」按刪除 → 從 訂單／明細 移除、刪掉該訂單分頁、寄「訂單取消」信
 *
 * 登入：客人用 Email 收驗證碼登入後才能送單；每張單記錄「帳號 Email」，只有同一個帳號能修改／刪除
 * 客人通知：送出／修改會寄確認信＋Excel 訂單本到客人的帳號 Email；刪除會寄取消通知
 *
 * Email 通知：每張新訂單／修改都會寄信到 NOTIFY_TO（多個收件人用逗號分隔，留空就不寄）
 */

const LOGO_URL = 'https://emerswhl-restock.surge.sh/brand/logo-full.png';
const LIMIT_ACROSS_ORDERS = true;   // true＝先送出先占（扣掉其他有效訂單）；false＝每張訂單只限可接單量
const STOCK_DATE = '2026-12-01';
// '色碼 SKU|尺寸': [款號-色號-尺寸, 可接單量]（Excel「未分配數量」）
const STOCK = {"701243704-001|S": ["701243704-001-S", 4], "701243704-001|M": ["701243704-001-M", 6], "701243704-001|L": ["701243704-001-L", 6], "701243704-001|XL": ["701243704-001-XL", 4], "701243704-001|XXL": ["701243704-001-XXL", 2], "701243721-001|XL": ["701243721-001-XL", 1], "701243724-003|S": ["701243724-003-S", 32], "701243724-003|M": ["701243724-003-M", 63], "701243724-003|L": ["701243724-003-L", 69], "701243724-003|XL": ["701243724-003-XL", 46], "701243724-003|XXL": ["701243724-003-XXL", 10], "701243731-001|S": ["701243731-001-S", 40], "701243731-001|M": ["701243731-001-M", 60], "701243731-001|L": ["701243731-001-L", 61], "701243731-001|XL": ["701243731-001-XL", 51], "701243731-001|XXL": ["701243731-001-XXL", 12], "701243732-001|L": ["701243732-001-L", 1], "701243732-001|XL": ["701243732-001-XL", 1], "701243738-001|S": ["701243738-001-S", 5], "701243738-001|M": ["701243738-001-M", 9], "701243738-001|L": ["701243738-001-L", 9], "701243738-001|XL": ["701243738-001-XL", 8], "701243738-001|XXL": ["701243738-001-XXL", 2], "701243741-001|S": ["701243741-001-S", 10], "701243741-001|M": ["701243741-001-M", 20], "701243741-001|L": ["701243741-001-L", 30], "701243741-001|XL": ["701243741-001-XL", 20], "701243741-001|XXL": ["701243741-001-XXL", 5], "701243743-001|S": ["701243743-001-S", 57], "701243743-001|M": ["701243743-001-M", 86], "701243743-001|L": ["701243743-001-L", 87], "701243743-001|XL": ["701243743-001-XL", 69], "701243743-001|XXL": ["701243743-001-XXL", 10], "701243747-001|S": ["701243747-001-S", 1], "701243747-001|M": ["701243747-001-M", 1], "701245161-001|S": ["701245161-001-S", 3], "701245161-001|M": ["701245161-001-M", 5], "701245161-001|L": ["701245161-001-L", 5], "701245161-001|XL": ["701245161-001-XL", 5], "701245161-001|XXL": ["701245161-001-XXL", 2], "701243496-001|ONE SIZE": ["701243496-001-ONE SIZE", 2230], "701243497-001|ONE SIZE": ["701243497-001-ONE SIZE", 2980], "701243502-001|ONE SIZE": ["701243502-001-ONE SIZE", 297], "701243713-001|ONE SIZE": ["701243713-001-ONE SIZE", 145], "701243722-001|ONE SIZE": ["701243722-001-ONE SIZE", 225], "701238415-001|S": ["701238415-001-S", 20], "701238415-001|M": ["701238415-001-M", 30], "701238415-001|L": ["701238415-001-L", 30], "701238415-001|XL": ["701238415-001-XL", 20], "701238415-002|S": ["701238415-002-S", 20], "701238415-002|M": ["701238415-002-M", 30], "701238415-002|L": ["701238415-002-L", 30], "701238415-002|XL": ["701238415-002-XL", 20], "701238416-001|S": ["701238416-001-S", 10], "701238416-001|M": ["701238416-001-M", 15], "701238416-001|L": ["701238416-001-L", 15], "701238416-001|XL": ["701238416-001-XL", 10], "701238416-002|S": ["701238416-002-S", 10], "701238416-002|M": ["701238416-002-M", 15], "701238416-002|L": ["701238416-002-L", 15], "701238416-002|XL": ["701238416-002-XL", 10], "701238059-001|500ML": ["701238059-001-500ML", 10], "701238060-001|600ML": ["701238060-001-600ML", 8], "701238061-001|ONE SIZE": ["701238061-001-ONE SIZE", 28], "701238062-001|ONE SIZE": ["701238062-001-ONE SIZE", 18], "701243665-001|ONE SIZE": ["701243665-001-ONE SIZE", 198], "701243665-002|ONE SIZE": ["701243665-002-ONE SIZE", 148], "701243666-001|ONE SIZE": ["701243666-001-ONE SIZE", 30], "701243666-002|ONE SIZE": ["701243666-002-ONE SIZE", 30], "701243674-001|ONE SIZE": ["701243674-001-ONE SIZE", 395], "701243674-002|ONE SIZE": ["701243674-002-ONE SIZE", 898], "701243707-001|S": ["701243707-001-S", 27], "701243707-001|M": ["701243707-001-M", 27], "701243707-001|L": ["701243707-001-L", 47], "701243707-001|XL": ["701243707-001-XL", 39], "701243707-001|XXL": ["701243707-001-XXL", 10], "701246518-001|S": ["701246518-001-S", 29], "701246518-001|M": ["701246518-001-M", 29], "701246518-001|L": ["701246518-001-L", 50], "701246518-001|XL": ["701246518-001-XL", 40], "701246518-001|XXL": ["701246518-001-XXL", 10], "701243705-001|ONE SIZE": ["701243705-001-ONE SIZE", 1980], "701243706-001|ONE SIZE": ["701243706-001-ONE SIZE", 1480], "701243723-001|ONE SIZE": ["701243723-001-ONE SIZE", 295], "701243726-001|ONE SIZE": ["701243726-001-ONE SIZE", 445], "701243736-001|ONE SIZE": ["701243736-001-ONE SIZE", 1440], "701243744-001|ONE SIZE": ["701243744-001-ONE SIZE", 20], "701243277-001|S": ["701243277-001-S", 10], "701243277-001|M": ["701243277-001-M", 20], "701243277-001|L": ["701243277-001-L", 20], "701243277-001|XL": ["701243277-001-XL", 10], "701243284-001|S": ["701243284-001-S", 2], "701243284-001|M": ["701243284-001-M", 3], "701243284-001|L": ["701243284-001-L", 3], "701243284-001|XL": ["701243284-001-XL", 3], "701243284-001|XXL": ["701243284-001-XXL", 2], "701243286-001|L": ["701243286-001-L", 1], "701243286-001|XL": ["701243286-001-XL", 1], "701243286-001|XXL": ["701243286-001-XXL", 1], "701243287-001|S": ["701243287-001-S", 9], "701243287-001|M": ["701243287-001-M", 16], "701243287-001|L": ["701243287-001-L", 19], "701243287-001|XL": ["701243287-001-XL", 11], "701243287-001|XXL": ["701243287-001-XXL", 2], "701243288-001|XS": ["701243288-001-XS", 2], "701243288-001|S": ["701243288-001-S", 2], "701243288-001|M": ["701243288-001-M", 2], "701243292-001|S": ["701243292-001-S", 10], "701243292-001|M": ["701243292-001-M", 20], "701243292-001|L": ["701243292-001-L", 20], "701243292-001|XL": ["701243292-001-XL", 10], "701243293-001|S": ["701243293-001-S", 10], "701243293-001|M": ["701243293-001-M", 20], "701243293-001|L": ["701243293-001-L", 20], "701243293-001|XL": ["701243293-001-XL", 10], "701243298-001|S": ["701243298-001-S", 14], "701243298-001|M": ["701243298-001-M", 24], "701243298-001|L": ["701243298-001-L", 24], "701243298-001|XL": ["701243298-001-XL", 14], "701243298-001|XXL": ["701243298-001-XXL", 2], "701243298-002|S": ["701243298-002-S", 7], "701243298-002|M": ["701243298-002-M", 12], "701243298-002|L": ["701243298-002-L", 13], "701243298-002|XL": ["701243298-002-XL", 8], "701243298-002|XXL": ["701243298-002-XXL", 2], "701243254-001|ONE SIZE": ["701243254-001-ONE SIZE", 90], "701243262-001|ONE SIZE": ["701243262-001-ONE SIZE", 76], "701243262-002|ONE SIZE": ["701243262-002-ONE SIZE", 38], "701243274-001|ONE SIZE": ["701243274-001-ONE SIZE", 76], "701243274-002|ONE SIZE": ["701243274-002-ONE SIZE", 38], "701243309-001|ONE SIZE": ["701243309-001-ONE SIZE", 30], "701243310-001|ONE SIZE": ["701243310-001-ONE SIZE", 30], "701247204-001|ONE SIZE": ["701247204-001-ONE SIZE", 30], "701245015-001|S": ["701245015-001-S", 10], "701245015-001|M": ["701245015-001-M", 15], "701245015-001|L": ["701245015-001-L", 15], "701245015-001|XL": ["701245015-001-XL", 10], "701243379-001|ONE SIZE": ["701243379-001-ONE SIZE", 38], "701243379-002|ONE SIZE": ["701243379-002-ONE SIZE", 38], "701243379-003|ONE SIZE": ["701243379-003-ONE SIZE", 98], "701246463-001|ONE SIZE": ["701246463-001-ONE SIZE", 55], "701243845-001|ONE SIZE": ["701243845-001-ONE SIZE", 50], "701243613-001|S": ["701243613-001-S", 4], "701243613-001|M": ["701243613-001-M", 6], "701243613-001|L": ["701243613-001-L", 6], "701243613-001|XL": ["701243613-001-XL", 5], "701243613-001|XXL": ["701243613-001-XXL", 2], "701243618-001|S": ["701243618-001-S", 15], "701243618-001|M": ["701243618-001-M", 23], "701243618-001|L": ["701243618-001-L", 30], "701243618-001|XL": ["701243618-001-XL", 20], "701243618-001|XXL": ["701243618-001-XXL", 2], "701243628-001|S": ["701243628-001-S", 7], "701243628-001|M": ["701243628-001-M", 13], "701243628-001|L": ["701243628-001-L", 15], "701243628-001|XL": ["701243628-001-XL", 10], "701243628-001|XXL": ["701243628-001-XXL", 2], "701243610-001|ONE SIZE": ["701243610-001-ONE SIZE", 50], "701243829-001|ONE SIZE": ["701243829-001-ONE SIZE", 50], "701238143-001|ONE SIZE": ["701238143-001-ONE SIZE", 15], "701246451-001|ONE SIZE": ["701246451-001-ONE SIZE", 20], "701246374-001|ONE SIZE": ["701246374-001-ONE SIZE", 30], "701243622-001|ONE SIZE": ["701243622-001-ONE SIZE", 24], "701232121-001|S": ["701232121-001-S", 2], "701232121-001|M": ["701232121-001-M", 2], "701232121-001|L": ["701232121-001-L", 2], "701232121-001|XL": ["701232121-001-XL", 2]};

const NOTIFY_TO = 'emerswhl-members@googlegroups.com';   // 11/11 起寄 EMERS WHL 會員群組（所有會員，排除只有體系權限）
const REPLY_TO = 'emerswhlsystem.marc@gmail.com';   // 客人回信寄到系統信箱（群組只有系統能發文，不能當回信地址）

const ORDER_HEAD = ['送出時間', '訂單編號', '經銷商／店名', '聯絡人', '電話', 'Email', '訂單備註', '款色數', '件數', '零售金額', '分店數', '分店', '狀態', '帳號 Email', '最後修改'];
const LINE_HEAD = ['送出時間', '訂單編號', '經銷商／店名', '分店', '車隊', '上市', '款號', '色碼 SKU', '英文品名', '中文品名', '顏色', '尺寸', '數量', '建議售價(NT$)', '零售金額'];

// 管理者金鑰存在「專案設定 → 指令碼屬性」的 ADMIN_KEY（不寫在程式裡）
function adminOk_(key) {
  const k = PropertiesService.getScriptProperties().getProperty('ADMIN_KEY');
  return !!k && String(key || '') === k;
}
// 會員票券（內部站核發）。密鑰只在指令碼屬性 PREORDER_SSO_SECRET，與帳號後台同一組，不寫在這裡。
function ssoPad_(s){ const m = s.length % 4; return m ? s + '===='.slice(m) : s; }
function ssoB64_(data){ return Utilities.base64EncodeWebSafe(data).replace(/=+$/, ''); }
// 沒設 PREORDER_SSO_SECRET 時，改請 Early Buy 收單程式（同一組密鑰）代為驗票，密鑰不用複製到這裡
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

// 寫入一張訂單（客人送出／修改，或管理者編輯）
// 管理者編輯：不看登入帳號，保留原本的「帳號 Email」「送出時間」「狀態」，最後修改記「業務」
function saveOrder_(ss, d, acct, byAdmin) {
  const os = sheet_(ss, '訂單', ORDER_HEAD);
  const ls = sheet_(ss, '明細', LINE_HEAD);
  const log = logSheet_(ss);
  const H = h => ORDER_HEAD.indexOf(h);
  const seen = log.getLastRow() > 0 && log.getRange(1, 1, log.getLastRow(), 1).getValues().some(r => String(r[0]) === String(d.oid));
  const row = findOid_(os, d.oid);
  const prev = row ? os.getRange(row, 1, 1, ORDER_HEAD.length).getValues()[0] : null;
  if (prev && String(prev[H('狀態')]).trim() === '作廢') return 'void';
  if (byAdmin) {
    if (!prev) return 'deleted';
    acct = String(prev[H('帳號 Email')] || '').toLowerCase();
  } else if (prev) {
    const owner = String(prev[H('帳號 Email')] || '').toLowerCase();
    if (owner && owner !== acct) return 'forbidden';
  }
  if (seen && !row) return 'deleted';
  const over = stockCheck_(ss, d);
  if (over.length) return 'over_stock:' + JSON.stringify(over);
  if (!seen) log.appendRow([d.oid, new Date()]);
  removeOid_(os, d.oid);
  removeOid_(ls, d.oid);

  const now = new Date();
  const t = byAdmin ? (prev[0] instanceof Date ? prev[0] : new Date(prev[0] || now)) : (d.submittedAt ? new Date(d.submittedAt) : now);
  const status = byAdmin ? (String(prev[H('狀態')] || '').trim() || '已送出') : (d.status || '已送出');
  const edited = byAdmin ? '業務 ' + Utilities.formatDate(now, 'Asia/Taipei', 'yyyy/MM/dd HH:mm') : (seen ? '客人 ' + Utilities.formatDate(now, 'Asia/Taipei', 'yyyy/MM/dd HH:mm') : '');
  const branches = Array.isArray(d.branches) ? d.branches : [];
  os.appendRow([t, d.oid, d.store || '', d.contact || '', d.phone || '', d.email || '', d.note || '',
    d.styles || 0, d.qty || 0, d.amount || 0, branches.length || '', branches.map(b => b.name).join('、'), status, acct, edited]);

  const info = {};
  d.lines.forEach(l => { info[l.k] = l; });
  const rows = [];
  const push = (branch, l, qty) => {
    const x = info[l.k] || l;
    rows.push([t, d.oid, d.store || '', branch, x.sheet || '', x.mon || '', x.style || '', x.sku || '', x.en || '', x.zh || '', x.color || '',
      l.size, qty, x.price || 0, qty * (x.price || 0)]);
  };
  if (branches.length) {
    branches.forEach(b => (b.lines || []).forEach(l => push(b.name, l, l.qty)));
  } else {
    d.lines.forEach(l => push('', l, l.qty));
  }
  if (rows.length) ls.getRange(ls.getLastRow() + 1, 1, rows.length, LINE_HEAD.length).setValues(rows);
  try {
    writeOrderTab_(ss, log, d.oid, { t: t, store: d.store, contact: d.contact, phone: d.phone, email: d.email, note: d.note,
      branches: branches.map(b => b.name).join('、'), styles: d.styles, qty: d.qty, amount: d.amount, status: status }, rows);
  } catch (err) { console.error('order tab failed: ' + err); }
  d.account = acct;
  let att = null;
  try { if (d._xlsx) att = Utilities.newBlob(Utilities.base64Decode(d._xlsx), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', String(d._xlsxName || ('PUMA_F1_27SS_現貨_訂單本_' + d.oid + '.xlsx'))); } catch (err) { console.error('xlsx decode failed: ' + err); }
  if (byAdmin) {
    try { notify_(ss, d, rows, true, '訂單修改（業務）', att); } catch (err) { console.error('notify failed: ' + err); }
    if (d.notifyCustomer !== false) { try { customerMail_(d, rows, '訂單已由業務調整', acct, att); } catch (err) { console.error('customer mail failed: ' + err); } }
  } else {
    try { notify_(ss, d, rows, seen, null, att); } catch (err) { console.error('notify failed: ' + err); }
    try { customerMail_(d, rows, seen ? '訂單已更新' : '訂單確認', acct, att); } catch (err) { console.error('customer mail failed: ' + err); }
  }
  return 'ok';
}

// ── 現貨庫存 ─────────────────────────────────────────
// 其他有效訂單（狀態不是作廢、不是 exceptOid）已訂的數量：{ 'SKU|尺寸': 件數 }
function ordered_(ss, exceptOid) {
  const os = sheet_(ss, '訂單', ORDER_HEAD), ls = sheet_(ss, '明細', LINE_HEAD);
  const on = os.getLastRow(), ln = ls.getLastRow(), live = {}, used = {};
  if (on < 2 || ln < 2) return used;
  const si = ORDER_HEAD.indexOf('狀態');
  os.getRange(2, 1, on - 1, ORDER_HEAD.length).getValues().forEach(o => { if (o[1] && String(o[si]).trim() !== '作廢') live[String(o[1])] = true; });
  ls.getRange(2, 1, ln - 1, LINE_HEAD.length).getValues().forEach(r => {
    const oid = String(r[1]);
    if (!live[oid] || oid === String(exceptOid || '')) return;
    const k = String(r[7]) + '|' + String(r[11]);
    used[k] = (used[k] || 0) + Number(r[12] || 0);
  });
  return used;
}
// 剩餘可訂量（給網頁顯示；不含客戶資料）
function avail_(ss, exceptOid) {
  const used = LIMIT_ACROSS_ORDERS ? ordered_(ss, exceptOid) : {}, out = {};
  Object.keys(STOCK).forEach(k => { out[k] = Math.max(0, STOCK[k][1] - (used[k] || 0)); });
  return out;
}
// 這張單每個 SKU＋尺寸（分店加總）不能超過庫存／剩餘可訂量
function stockCheck_(ss, d) {
  const want = {}, info = {};
  (d.lines || []).forEach(l => { info[l.k] = l; });
  const add = (l, qty) => { const x = info[l.k] || l; const k = String(x.sku || '') + '|' + String(l.size); want[k] = (want[k] || 0) + Number(qty || 0); };
  const branches = Array.isArray(d.branches) ? d.branches : [];
  if (branches.length) branches.forEach(b => (b.lines || []).forEach(l => add(l, l.qty)));
  else (d.lines || []).forEach(l => add(l, l.qty));
  const left = avail_(ss, d.oid), over = [];
  Object.keys(want).forEach(k => {
    if (!want[k]) return;
    const p = k.split('|');
    if (!STOCK[k]) { over.push({ sku: p[0], size: p[1], want: want[k], left: 0 }); return; }
    if (want[k] > left[k]) over.push({ sku: p[0], size: p[1], want: want[k], left: left[k] });
  });
  return over;
}

function sheet_(ss, name, head) {
  let sh = ss.getSheetByName(name);
  if (!sh) {
    sh = ss.insertSheet(name);
    sh.getRange(1, 1, 1, head.length).setValues([head]).setFontWeight('bold').setBackground('#c8102e').setFontColor('#ffffff');
    sh.setFrozenRows(1);
  } else if (sh.getLastColumn() < head.length) {
    const from = sh.getLastColumn() + 1;
    sh.getRange(1, from, 1, head.length - from + 1).setValues([head.slice(from - 1)]).setFontWeight('bold').setBackground('#c8102e').setFontColor('#ffffff');
  }
  return sh;
}

function logSheet_(ss) {
  let sh = ss.getSheetByName('_紀錄');
  if (!sh) { sh = ss.insertSheet('_紀錄'); sh.hideSheet(); }
  return sh;
}

function findOid_(sh, oid) {
  const n = sh.getLastRow();
  if (n < 2) return 0;
  const ids = sh.getRange(2, 2, n - 1, 1).getValues();
  for (let i = 0; i < ids.length; i++) if (String(ids[i][0]) === String(oid)) return i + 2;
  return 0;
}

function removeOid_(sh, oid) {
  const n = sh.getLastRow();
  if (n < 2) return;
  const ids = sh.getRange(2, 2, n - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(oid)) sh.deleteRow(i + 2);
  }
}

// ── 每張訂單一個分頁（分頁名＝經銷商／店名）──────────────────────────
// 尺寸順序同網站 SZ_ORDER
const SIZE_ORDER = ['XXS', 'XS', 'S', 'M', 'L', 'XL', 'XXL', '3XL', 'ONE SIZE', '500ML', '600ML'];
const RESERVED_TABS = ['訂單', '明細', '_紀錄'];

function sizeCmp_(a, b) {
  const k = s => {
    s = String(s).toUpperCase().trim();
    const i = SIZE_ORDER.indexOf(s);
    if (i >= 0) return [0, i, ''];
    const n = parseFloat(s);
    if (!isNaN(n)) return [1, n, s];
    return [2, 0, s];
  };
  const x = k(a), y = k(b);
  for (let i = 0; i < 3; i++) { if (x[i] < y[i]) return -1; if (x[i] > y[i]) return 1; }
  return 0;
}

// 找這張訂單已經用的分頁名；沒有就用店名開一個（同名就加 (2)、(3)）
function tabName_(ss, log, oid, store) {
  const n = log.getLastRow();
  const vals = n ? log.getRange(1, 1, n, 3).getValues() : [];
  let at = -1;
  for (let i = 0; i < vals.length; i++) if (String(vals[i][0]) === String(oid)) { at = i; break; }
  if (at >= 0 && vals[at][2] && ss.getSheetByName(vals[at][2])) return String(vals[at][2]);
  const used = vals.filter((v, i) => i !== at && v[2]).map(v => String(v[2]));
  const base = (String(store || '').replace(/[\[\]\*\?:\\\/]/g, '-').trim() || String(oid)).slice(0, 90);
  let name = base, k = 2;
  while (RESERVED_TABS.indexOf(name) >= 0 || used.indexOf(name) >= 0 || ss.getSheetByName(name)) name = `${base} (${k++})`;
  if (at >= 0) log.getRange(at + 1, 3).setValue(name);
  else log.appendRow([oid, new Date(), name]);
  return name;
}

// rows 欄位同 LINE_HEAD：0時間 1編號 2店名 3分店 4車隊 5上市 6款號 7SKU 8英文 9中文 10顏色 11尺寸 12數量 13售價 14金額
function writeOrderTab_(ss, log, oid, m, rows) {
  const name = tabName_(ss, log, oid, m.store);
  const sh = ss.getSheetByName(name) || ss.insertSheet(name, ss.getNumSheets());
  sh.clear();
  sh.setFrozenRows(0);

  const groups = {}, order = [], sizes = [];
  rows.forEach(r => {
    const key = [r[3], r[7], r[6], r[10]].join('|');
    if (!groups[key]) { groups[key] = { r: r, q: {}, qty: 0, amt: 0 }; order.push(key); }
    const g = groups[key], sz = String(r[11]);
    g.q[sz] = (g.q[sz] || 0) + Number(r[12] || 0);
    g.qty += Number(r[12] || 0); g.amt += Number(r[14] || 0);
    if (sizes.indexOf(sz) < 0) sizes.push(sz);
  });
  sizes.sort(sizeCmp_);
  const hasBranch = rows.some(r => r[3]);

  const info = [
    ['PUMA F1 27SS 現貨接單 訂單', ''],
    ['訂單編號', oid],
    ['送出時間', m.t || ''],
    ['經銷商／店名', m.store || ''],
    ['聯絡人', [m.contact, m.phone, m.email].filter(Boolean).join('  ')],
    ['分店', m.branches || ''],
    ['備註', m.note || ''],
    ['合計', `${m.styles || order.length} 款色、${m.qty || 0} 件、零售金額 NT$${Number(m.amount || 0).toLocaleString('en-US')}`],
    ['狀態', m.status || ''],
  ];
  sh.getRange(1, 1, info.length, 2).setValues(info);
  sh.getRange(1, 1).setFontSize(14).setFontWeight('bold').setFontColor('#c8102e');
  sh.getRange(2, 1, info.length - 1, 1).setFontColor('#666666');
  sh.getRange(8, 2).setFontWeight('bold');

  const top = info.length + 2;
  const head = (hasBranch ? ['分店'] : []).concat(['分頁', '上市', '款號', '色碼 SKU', '中文品名', '英文品名', '顏色'], sizes, ['件數', '建議售價(NT$)', '零售金額']);
  const body = order.map(k => {
    const g = groups[k], r = g.r;
    return (hasBranch ? [r[3]] : []).concat([r[4], r[5], r[6], r[7], r[9], r[8], r[10]], sizes.map(s => g.q[s] || ''), [g.qty, r[13], g.amt]);
  });
  const tq = order.reduce((s, k) => s + groups[k].qty, 0), ta = order.reduce((s, k) => s + groups[k].amt, 0);
  const foot = head.map((_, i) => '');
  foot[0] = '合計';
  sizes.forEach((s, i) => { foot[head.length - 3 - sizes.length + i] = order.reduce((t, k) => t + (groups[k].q[s] || 0), 0); });
  foot[head.length - 3] = tq; foot[head.length - 1] = ta;

  const all = [head].concat(body, [foot]);
  sh.getRange(top, 1, all.length, head.length).setValues(all);
  sh.getRange(top, 1, 1, head.length).setFontWeight('bold').setBackground('#c8102e').setFontColor('#ffffff');
  sh.getRange(top + all.length - 1, 1, 1, head.length).setFontWeight('bold').setBackground('#eeeeee');
  sh.getRange(top, 1, all.length, head.length).setBorder(true, true, true, true, true, true, '#dddddd', SpreadsheetApp.BorderStyle.SOLID);
  const firstSize = head.length - 3 - sizes.length + 1;
  sh.getRange(top, firstSize, all.length, sizes.length + 1).setHorizontalAlignment('center');
  sh.getRange(top + 1, head.length - 1, all.length - 1, 2).setNumberFormat('#,##0');
  sh.setFrozenRows(top);
  sh.autoResizeColumns(1, head.length);
}

// 用「訂單」＋「明細」把每張訂單的分頁重建一次（第一次安裝或手動整理時在編輯器執行）
function rebuildOrderTabs() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const os = sheet_(ss, '訂單', ORDER_HEAD), ls = sheet_(ss, '明細', LINE_HEAD), log = logSheet_(ss);
  const on = os.getLastRow(), ln = ls.getLastRow();
  if (on < 2) return;
  const lines = ln < 2 ? [] : ls.getRange(2, 1, ln - 1, LINE_HEAD.length).getValues();
  const H = h => ORDER_HEAD.indexOf(h);
  os.getRange(2, 1, on - 1, ORDER_HEAD.length).getValues().forEach(o => {
    const oid = String(o[1]);
    if (!oid) return;
    const rows = lines.filter(l => String(l[1]) === oid);
    writeOrderTab_(ss, log, oid, { t: o[0], store: o[2], contact: o[3], phone: o[4], email: o[5], note: o[6],
      branches: o[H('分店')], styles: o[H('款色數')], qty: o[H('件數')], amount: o[H('零售金額')], status: o[H('狀態')] }, rows);
  });
}

// 客人在「我的訂單」按刪除：從 訂單／明細 移除、刪掉該訂單分頁、寄取消通知（信裡保留原本明細）
function cancel_(ss, oid, acct, byAdmin) {
  const os = sheet_(ss, '訂單', ORDER_HEAD), ls = sheet_(ss, '明細', LINE_HEAD), log = logSheet_(ss);
  const row = findOid_(os, oid);
  if (!row) return 'deleted';
  const o = os.getRange(row, 1, 1, ORDER_HEAD.length).getValues()[0];
  const H = h => ORDER_HEAD.indexOf(h);
  if (String(o[H('狀態')]).trim() === '作廢') return 'void';
  const owner = String(o[H('帳號 Email')] || '').toLowerCase();
  if (!byAdmin && owner && owner !== acct) return 'forbidden';
  const ln = ls.getLastRow();
  const rows = ln < 2 ? [] : ls.getRange(2, 1, ln - 1, LINE_HEAD.length).getValues().filter(r => String(r[1]) === oid);
  removeOid_(os, oid);
  removeOid_(ls, oid);
  const n = log.getLastRow();
  if (n) {
    const vals = log.getRange(1, 1, n, 3).getValues();
    for (let i = 0; i < vals.length; i++) if (String(vals[i][0]) === oid) {
      const tab = vals[i][2] && ss.getSheetByName(String(vals[i][2]));
      if (tab) ss.deleteSheet(tab);
      log.getRange(i + 1, 3).setValue('');
      break;
    }
  }
  try {
    notify_(ss, { oid: oid, store: o[2], contact: o[3], phone: o[4], email: o[5], note: o[6],
      branches: String(o[H('分店')] || '').split('、').filter(Boolean).map(x => ({ name: x })),
      styles: o[H('款色數')], qty: o[H('件數')], amount: o[H('零售金額')] }, rows, false, byAdmin ? '訂單取消（業務刪除）' : '訂單取消');
  } catch (err) { console.error('notify failed: ' + err); }
  try {
    customerMail_({ oid: oid, store: o[2], contact: o[3], phone: o[4], email: o[5], note: o[6],
      branches: String(o[H('分店')] || '').split('、').filter(Boolean).map(x => ({ name: x })),
      styles: o[H('款色數')], qty: o[H('件數')], amount: o[H('零售金額')] }, rows, byAdmin ? '訂單已由業務取消' : '訂單已取消', owner || acct, null);
  } catch (err) { console.error('customer mail failed: ' + err); }
  return 'ok';
}

function orderHtml_(d, rows, title, intro, footer) {
  const esc = v => String(v == null ? '' : v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  // 依分店、款色彙整成一行一款：M×4 L×2
  const groups = {};
  rows.forEach(r => { const key = [r[3], r[6], r[7], r[9], r[10]].join('|'); (groups[key] = groups[key] || { branch: r[3], style: r[6], sku: r[7], zh: r[9], color: r[10], sizes: [], qty: 0, amt: 0 });
    groups[key].sizes.push(`${r[11]}×${r[12]}`); groups[key].qty += Number(r[12]); groups[key].amt += Number(r[14]); });
  const list = Object.values(groups);
  const hasBranch = list.some(g => g.branch);
  const tr = list.map(g => `<tr>${hasBranch ? `<td>${esc(g.branch)}</td>` : ''}<td>${esc(g.style)}<br><span style="color:#888">${esc(g.sku)}</span></td><td>${esc(g.zh)}</td><td>${esc(g.color)}</td><td>${esc(g.sizes.join('  '))}</td><td style="text-align:right">${g.qty}</td><td style="text-align:right">${fmt(g.amt)}</td></tr>`).join('');
  const th = s => `<th style="background:#c8102e;color:#fff;padding:6px 8px;text-align:left;font-weight:600">${s}</th>`;
  return `<div style="font-family:Arial,'Microsoft JhengHei',sans-serif;font-size:14px;color:#222">
  <div style="background:#15181c;padding:18px 22px"><img src="https://emerswhl-restock.surge.sh/brand/logo-full.png" alt="EMERS-WHL TW" width="220" style="height:auto;width:220px;display:block;border:0"></div>
  <h2 style="color:#c8102e;margin:0 0 8px">PUMA F1 27SS 現貨接單 ${esc(title)}</h2>
  ${intro ? `<p style="margin:0 0 12px">${intro}</p>` : ''}
  <table style="border-collapse:collapse;margin-bottom:12px">
  <tr><td style="color:#666;padding:2px 12px 2px 0">訂單編號</td><td><b>${esc(d.oid)}</b></td></tr>
  <tr><td style="color:#666;padding:2px 12px 2px 0">經銷商／店名</td><td>${esc(d.store)}</td></tr>
  <tr><td style="color:#666;padding:2px 12px 2px 0">聯絡人</td><td>${esc(d.contact)} ${esc(d.phone)} ${esc(d.email)}</td></tr>
  ${d.account ? `<tr><td style="color:#666;padding:2px 12px 2px 0">下單帳號</td><td>${esc(d.account)}</td></tr>` : ''}
  ${d.note ? `<tr><td style="color:#666;padding:2px 12px 2px 0">備註</td><td>${esc(d.note)}</td></tr>` : ''}
  ${(d.branches || []).length ? `<tr><td style="color:#666;padding:2px 12px 2px 0">分店</td><td>${esc(d.branches.map(b => b.name).join('、'))}</td></tr>` : ''}
  <tr><td style="color:#666;padding:2px 12px 2px 0">合計</td><td><b>${fmt(d.styles)} 款色、${fmt(d.qty)} 件、零售金額 NT$${fmt(d.amount)}</b></td></tr>
  </table>
  ${list.length ? `<table style="border-collapse:collapse;font-size:13px" border="1" bordercolor="#ddd" cellpadding="6">
  <tr>${hasBranch ? th('分店') : ''}${th('款號')}${th('品名')}${th('顏色')}${th('尺寸×數量')}${th('件數')}${th('零售金額')}</tr>${tr}</table>` : ''}
  ${footer || ''}</div>`;
}

// 內部通知收件人：指令碼屬性 NOTIFY_TO_TEST 有值時（測試期間）改寄那裡，不寄會員群組
function notifyTo_() {
  const t = String(PropertiesService.getScriptProperties().getProperty('NOTIFY_TO_TEST') || '').trim();
  return t || NOTIFY_TO;
}

function notify_(ss, d, rows, isEdit, kindOverride, att) {
  const to = notifyTo_();
  if (!to) return;
  const fmt = n => Number(n || 0).toLocaleString('en-US');
  const kind = kindOverride || (isEdit ? '訂單修改' : '新訂單');
  const subject = `【PUMA F1 27SS 現貨接單 ${kind}】${d.store || '（未填店名）'}｜${fmt(d.qty)} 件｜NT$${fmt(d.amount)}`;
  const html = orderHtml_(d, rows, kind, '', `<p><a href="${ss.getUrl()}" style="color:#c8102e">開啟 Google 試算表看完整訂單</a></p>`);
  const msg = { to: to, subject: subject, htmlBody: html, name: 'PUMA F1 27SS 現貨接單' };
  if (att) msg.attachments = [att];
  MailApp.sendEmail(msg);
}

// 寄給客人（帳號 Email）：訂單確認／已更新附 Excel 訂單本；取消只寄通知
function customerMail_(d, rows, kind, to, att) {
  if (!to) return;
  const intro = kind === '訂單已由業務取消'
    ? 'PUMA F1 業務已取消這張訂單，以下是原本的內容供您留存。如有疑問請直接回覆此信。'
    : kind === '訂單已取消'
    ? '您的這張訂單已經取消，以下是原本的內容供您留存。如非本人操作，請盡快聯絡 PUMA F1 業務。'
    : kind === '訂單已由業務調整'
    ? `PUMA F1 業務已依雙方討論調整這張訂單，以下是調整後的內容。${att ? '最新的 Excel 訂單本在附件。' : ''}如有疑問請直接回覆此信。`
    : `感謝您的訂購，${kind === '訂單已更新' ? '訂單已更新為以下內容' : '我們已收到您的訂單'}。${att ? '完整的 Excel 訂單本在附件。' : ''}如需修改或刪除，請到下單網站的「我的訂單」操作。`;
  const html = orderHtml_(d, rows, kind, intro, '<p style="color:#888;font-size:12px">此信由系統自動寄出，有任何問題請直接回覆此信或聯絡 PUMA F1 業務。</p>');
  const msg = { to: to, subject: `【PUMA F1 27SS 現貨接單】${kind}｜${d.oid}`, htmlBody: html, name: 'PUMA F1 台灣', replyTo: REPLY_TO };
  if (att) msg.attachments = [att];
  MailApp.sendEmail(msg);
}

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
