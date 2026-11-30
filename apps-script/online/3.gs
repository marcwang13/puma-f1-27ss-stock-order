// 3/6：寫入訂單、現貨庫存檢查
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
