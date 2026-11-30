// 5/6：取消訂單、通知信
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
