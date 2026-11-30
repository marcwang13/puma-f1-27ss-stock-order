# 把 2XU H2-27 的 index.html（DSTC 架構，tools/index.html.base）改成 PUMA F1 27SS 現貨接單版。
# 現貨扣量邏輯照 WAAC FW26 現貨站（capOf／capAll／avail／over_stock），這套改成「先送出先占」：可訂量＝可接單量－其他有效訂單已訂量。
# 失敗會停在那一條取代，印出找不到的字串。之後 2XU／DSTC 範本有新功能要同步時，換掉 base 再跑一次。
import re, sys, os
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__))) + '/'
s = open(R + 'tools/index.html.base').read()
def rep(a, b, cnt=None):
    global s
    n = s.count(a)
    if n == 0 or (cnt is not None and n != cnt):
        print('!! count', n, 'for', a[:100]); sys.exit(1)
    s = s.replace(a, b)
def rex(a, b, cnt=None):
    global s
    n = len(re.findall(a, s))
    if n == 0 or (cnt is not None and n != cnt):
        print('!! regex count', n, 'for', a[:100]); sys.exit(1)
    s = re.sub(a, b, s)
def between(start, end, new):
    global s
    i = s.index(start); j = s.index(end, i) + len(end); s = s[:i] + new + s[j:]

# ---------- 標題、品牌、配色 ----------
rep('<title>2XU H2-27 正式訂貨</title>', '<title>PUMA F1 27SS 現貨訂貨</title>', 1)
rep('<b>2XU</b><span>H2-27 正式訂貨</span><em>台灣經銷線上訂貨</em>', '<b>PUMA F1</b><span>27SS 現貨接單</span><em>台灣經銷線上訂貨</em>', 1)
rep('--acc:#1a1a1a; --acc-ink:#ffffff; --acc-soft:#ececec;', '--acc:#c8102e; --acc-ink:#ffffff; --acc-soft:#fbe8ea;', 1)
rep('--acc:#e6e6e6; --acc-ink:#111111; --acc-soft:#2a2a2a;', '--acc:#ff6b6b; --acc-ink:#111111; --acc-soft:#3a1c1f;', 2)
rep(':root{--heat:#333333;--btn-pri:#111111;--btn-sec-bg:#f2f2f2;--btn-sec-bd:#111111;--btn-sec-fg:#111111}',
    ':root{--heat:#c8102e;--btn-pri:#c8102e;--btn-sec-bg:#fbe8ea;--btn-sec-bd:#c8102e;--btn-sec-fg:#a10d25}', 1)
rep('--heat:#9a9a9a;--btn-pri:#3a3a3a;--btn-sec-bg:#2a2a2a;--btn-sec-bd:#9a9a9a;--btn-sec-fg:#eeeeee',
    '--heat:#ff6b6b;--btn-pri:#b3122b;--btn-sec-bg:#3a1c1f;--btn-sec-bd:#ff6b6b;--btn-sec-fg:#ffd9dc', 2)
rep("const OV_COL=['#111111','#555555','#8a8a8a','#c4c4c4',", "const OV_COL=['#c8102e','#111111','#e87a8a','#7a7a7a',", 1)

# ---------- 字串、key、前綴 ----------
rep('2xu-h227-', 'pf1-27ss-')
rep("'2xu-", "'pf1-")
rep('2XU27-', 'PF1S27-')
rep('2XU_H2-27', 'PUMA_F1_27SS_現貨')
s = s.replace('2XU H2-27 正式訂貨', 'PUMA F1 27SS 現貨訂貨')
rep('2XU H2-27', 'PUMA F1 27SS 現貨')
rep('2XU 業務', 'PUMA F1 業務')
s = s.replace('傳給 PUMA F1 業務即可', '傳給業務即可')

# ---------- 資料檔 ----------
rep('<script src="of.js?v=20261123h"></script>\n', '', 1)
rex(r'(data|imgs|rp)\.js\?v=\w+', r'\1.js?v=20261201a')
rex(r'config\.js\?v=\w+', 'config.js?v=20261201a')
rep("const IMG = window.SDR_IMG || {};\n", "const IMG = window.SDR_IMG || {};\nconst STOCK_DATE=window.PF1_STOCK_DATE||'';  // 可接單量的資料日期\nlet AVAIL=null;  // 後台即時剩餘可訂量（action=avail）\n", 1)
rep("const ttl=it=>esc(it.en||it.zh), sub2=it=>esc(it.zh||'');", "const ttl=it=>esc(it.zh||it.en), sub2=it=>esc(it.zh?it.en:'');", 1)
rep("const whenOf=it=>it.drop||'';  // 只顯示 Drop 1／2／3，不換算月份", "const whenOf=it=>it.launch||'';  // 原廠上市月份（Excel Launch Date），實際到貨以業務通知為準", 1)

# ---------- 資料待更新說明 ----------
i = s.index('function dataNotes(web){'); j = s.index('\n}\n', i) + 3
s = s[:i] + r'''function dataNotes(web){
  const nSt=new Set(ITEMS.map(i=>i.style)).size, nNote=ITEMS.filter(i=>i.note).length, units=ITEMS.reduce((t,i)=>t+(i.stockTotal||0),0);
  const L=[`現貨接單：${ITEMS.length} 款色／${nSt} 款，可接單 ${units.toLocaleString()} 件（${STOCK_DATE?STOCK_DATE.replace(/-/g,'/'):''} 數量）。尺寸下方「可訂 N」是目前還能下的數量，其他經銷商送出的訂單會即時扣掉，先送出先占`,
    '價格：顯示台灣建議售價（NT$），金額＝建議售價 × 件數',
    '到貨：卡片上的月份是原廠上市月份，實際出貨時間以業務通知為準',
    `商品說明：原廠型錄英文已翻成繁體中文（點「看商品細節與材質」${web?'，原廠英文可在細節區展開':''}）；品名、顏色中文為艾盟仕暫譯`,
    `圖片：取自原廠型錄（Ferrari、McLaren、Aston Martin、Porsche 27SS）；點「型錄頁」看整頁說明與背面、細節圖${nNote?`。${nNote} 款色原廠只給模糊保密圖或線稿，卡片上有註明`:''}`];
  return L;
}
''' + s[j:]

# ---------- 分頁＝車隊、大類、性別 ----------
rep("const SHEETS = ['Aero','Light Speed','Aero Trail','X Core','Form','Force','Ignition','Signature','Recovery','Vectr','Fluid','Basics','Propel'];",
    "const SHEETS = [...new Set(ITEMS.map(i=>i.sheet))];", 1)
rep("const MONTH_ORDER = ['Drop 1','Drop 2','Drop 3'];", "const MONTH_ORDER = [...new Set(ITEMS.map(i=>i.mon))].sort();", 1)
rep("const CG_ORDER=['上身','下身','配件']; const GEN_ORDER=['男','女','中性'];", "const CG_ORDER=['上身','配件']; const GEN_ORDER=['男','女','中性','兒童'];", 1)
rep("const AN_GROUPS=[['上身',[]],['下身',[]],['配件',[]]];", "const AN_GROUPS=[['上身',[]],['配件',[]]];", 1)
rep('<div class="lv lv-sr"><span class="lv-l">系列</span><div class="tabs" id="tabs" role="toolbar" aria-label="系列"></div></div>',
    '<div class="lv lv-sr"><span class="lv-l">車隊</span><div class="tabs" id="tabs" role="toolbar" aria-label="車隊"></div></div>', 1)
rep("let S = {sheet:'Aero',", "let S = {sheet:'Scuderia Ferrari',", 1)

# 車隊介紹（取代 2XU Story 介紹）
between("const SHEET_INTRO={", "\n};\n", r"""const SHEET_INTRO={
 'Scuderia Ferrari':{t:'Scuderia Ferrari HP 車隊 2027 官方商品。車隊複刻（Replica）是車隊與車手在賽道上穿的同款，黑到紅的漸層是今年的設計主軸；車迷系列（Fanwear）是日常好穿的盾徽 T 恤、POLO、棒球帽與周邊；特別版跟著分站推出，上海站、邁阿密站、摩納哥站、英國站各有限定款。',k:'Leclerc／Hamilton 車手帽、車隊 POLO 與 T 恤、上海站特別版'},
 'McLaren':{t:'McLaren Mastercard F1 車隊 2027 官方商品。招牌木瓜橘配深灰，車隊 T 恤、POLO 與飛行外套大多用回收材質；Norris、Piastri 車手帽與車手 T 恤，另有 Arrow McLaren INDYCAR 車隊帽，以及澳洲站、英國站特別版。',k:'Norris／Piastri 車手帽、車隊 T 恤、飛行外套'},
 'Aston Martin':{t:'Aston Martin Aramco F1 車隊 2027 官方商品，車隊綠配螢光黃。車隊連帽衫、POLO、T 恤（DryCELL 吸濕排汗），Alonso 車手帽，以及日本站、沙烏地站、英國站特別版棒球帽。',k:'車隊 POLO 與 T 恤、Alonso 車手帽'},
 'Porsche':{t:'Porsche Motorsport 車隊商品，男款車隊 POLO（延續款）。',k:''}
};
// 系列（各車隊內分組）說明：特別版取自原廠型錄 Race Pack 故事，艾盟仕翻譯整理
const GRP_INFO={
 '車隊複刻 Replica':'車隊與車手在賽道上實際穿戴的官方複刻款。',
 '車迷系列 Fanwear':'日常穿搭的車迷款與周邊，多為延續款。',
 '特別版・上海站':'法拉利第一部在中國銷售的量產車週年紀念，靈感來自為上海 Tailor Made 中心開幕打造的 F12 Berlinetta 特別車。鈷藍色帶一點法拉利紅，車手會在上海站穿戴。',
 '特別版・邁阿密站':'邁阿密站推出的另一套配色，整個比賽週末都會穿戴，之後在部分分站也會出現。',
 '特別版・摩納哥站':'Leclerc 主場特別版，取材摩納哥海濱生活，輕鬆但講究的航海風細節，米白與藍色系。',
 '特別版・英國站':'車手銀石主場特別款，法拉利 Hamilton 款靈感來自倫敦街頭 grime 風格。',
 '特別版・日本站':'鈴鹿的藝術文化：伊勢型紙（Ise Katagami）是用來印染布料圖案的手刻紙型，這頂帽子的圖樣由此而來。',
 '特別版・沙烏地站':'吉達站特別版，帽身印英文與阿拉伯文「Jeddah」，頂扣下方是棕櫚樹與阿拉伯彎刀圖案。',
 '特別版・澳洲站':'Piastri 主場特別款。'
};
const GRP_RANK=g=>g.startsWith('車隊')?0:g.startsWith('車迷')?1:2;""" + "\n")
rep("<h2>${esc(S.sheet)}<span>系列介紹（PUMA F1 27SS 現貨 Story，中文說明由艾盟仕整理）</span></h2>", "<h2>${esc(S.sheet)}<span>車隊介紹（中文說明由艾盟仕整理）</span></h2>", 1)

# 清單分組：車隊（分頁）內依系列分組（車隊複刻／車迷系列／各站特別版）
rep("const ord=it=>(S.only?TAB_ORDER.indexOf(it.sheet)*10:0)+CG_ORDER.indexOf(cgOf(it)); arr.sort((a,b)=>ord(a)-ord(b)||(S.hot?refScore(b)-refScore(a):0));",
    "arr.sort((a,b)=>(S.only?TAB_ORDER.indexOf(a.sheet)-TAB_ORDER.indexOf(b.sheet):0)||GRP_RANK(a.grp)-GRP_RANK(b.grp)||(a.no-b.no));", 1)
rep("const k=(S.only?it.sheet+' · ':'')+cgOf(it);", "const k=(S.only?it.sheet+' · ':'')+it.grp;", 1)
rep("<div class=\"ghead\"><h2>${esc(g.k)}</h2><span>${g.items.length} 款色${themes.length?' ・ '+esc(themes.join('、')):''}</span></div>",
    "<div class=\"ghead\"><h2>${esc(g.k)}</h2><span>${g.items.length} 款色 ・ 可訂 ${fmt(g.items.reduce((t,i)=>t+leftOf(i),0))} 件</span></div>${GRP_INFO[g.items[0].grp]?`<p class=\"ginfo\">${esc(GRP_INFO[g.items[0].grp])}</p>`:''}", 1)

# ---------- 卡片 ----------
# 材質與版型（取代 2XU 的產地）
rep("${it.fab?`<div><h4>產地</h4><p>${esc(String(it.fab).replace(/^產地：/,''))}</p></div>`:''}", "${it.fab?`<div><h4>材質與版型</h4><p>${esc(it.fab)}</p></div>`:''}", 2)
# 新款／延續、上市月份、可訂量標籤
rep("${it.season==='新款'?'<span class=\"tag eb\">新款</span>':'<span class=\"tag\">延續款</span>'}${it.act?`<span class=\"tag\">${esc(it.act)}</span>`:''}${whenOf(it)?`<span class=\"tag\">${esc(whenOf(it))}</span>`:''}",
    "${it.season==='新款'?'<span class=\"tag eb\">新款</span>':'<span class=\"tag\">延續款</span>'}${whenOf(it)?`<span class=\"tag\">${esc(whenOf(it))}</span>`:''}${stkTag(it)}", 1)
rep("<div class=\"meta\"><span class=\"tag c\">${esc(it.cc||'')}</span>${it.season==='新款'?'<span class=\"tag eb\">新款</span>':'<span class=\"tag\">延續款</span>'}",
    "<div class=\"meta\"><span class=\"tag c\">${esc(it.cc||'')}</span>${stkTag(it)}${it.season==='新款'?'<span class=\"tag eb\">新款</span>':'<span class=\"tag\">延續款</span>'}", 1)
rep("<div class=\"code\">${esc(it.style||'')}・${esc(it.sheet)}・${esc(it.act||'')}", "<div class=\"code\">${esc(it.style||'')}・${esc(it.sheet)}・${esc(it.grp||'')}", 1)
rep("<div class=\"code\">${esc(it.style||'')}${it.sku?' ／ '+esc(it.sku):''}${it.theme&&it.theme!=='CORE'?' ／ '+esc(it.theme)+(it.drop?' '+esc(it.drop):''):''}</div>",
    "<div class=\"code\">${esc(it.sku||it.style||'')} ／ ${esc(it.grp||'')}</div>", 1)
# 圖片按鈕：實體圖 → 型錄頁
rep("<button data-pic=\"photo\"${ph.length?'':' disabled title=\"實體圖待更新\"'}${it.rpBorrow?` title=\"${esc(it.rpBorrow)}\"`:''}>${it.rpBorrowOnly?'同款實體圖':'實體圖'}${ph.length>1?' '+ph.length:''}</button>",
    "<button data-pic=\"photo\"${ph.length?'':' disabled title=\"沒有型錄頁\"'}>型錄頁</button>", 1)
rep("const sw = `<div class=\"sw\">${it.doll?'<button data-pic=\"doll\">款式圖</button>':''}", "const sw = `<div class=\"sw\">${it.doll?'<button data-pic=\"doll\">商品圖</button>':''}", 1)
rep("const kinds=[['doll','款式圖'],['prod','商品圖'],['photo','實體圖']]", "const kinds=[['doll','商品圖'],['prod','官網圖'],['photo','型錄頁']]", 1)

# ---------- 現貨可訂量 ----------
# 尺寸格：沒有可訂量的尺寸變灰；輸入上限＝可訂量
rep("if(!it.sizes.includes(z)) return `<td><input class=\"na\" disabled tabindex=\"-1\" aria-label=\"無此尺寸\"></td>`;",
    "if(!it.sizes.includes(z)||capOf(it.id,z)<=0) return `<td><input class=\"na\" disabled tabindex=\"-1\" aria-label=\"無此尺寸或已訂完\"></td>`;", 1)
rep("if(!it.sizes.includes(sz)) return `<label class=\"sz na\"><span>${SZL(sz,it)}</span><input disabled tabindex=\"-1\" aria-label=\"${esc(sz)} 無此尺寸\"></label>`;",
    "if(!it.sizes.includes(sz)||capOf(it.id,sz)<=0) return `<label class=\"sz na\"><span>${SZL(sz,it)}</span><input disabled tabindex=\"-1\" aria-label=\"${esc(sz)} 無現貨或已訂完\"></label>`;", 2)
rex(r'(<input class="\$\{v\?\'on\':\'\'\}" type="number" min="0") (step="1" inputmode="numeric" id="q-\$\{esc\(it\.id\)\}-\$\{esc\((sz|z)\)\})',
    lambda m: m.group(1) + ' max="${capOf(it.id,' + m.group(3) + ')}" ' + m.group(2))
# 輸入時壓回可訂量（連鎖：各分店合計不能超過）
rep("  let v=parseInt(inp.value,10); if(!(v>0)) v=0; if(v>9999) v=9999;\n",
    "  let v=parseInt(inp.value,10); if(!(v>0)) v=0; if(v>9999) v=9999;\n"
    "  { const others=inp.dataset.brq?S.br.reduce((t,b)=>t+(b.id===inp.dataset.brq?0:((((S.bq[b.id]||{})[id]||{})[sz])||0)),0):0; const cap=Math.max(0,capOf(id,sz)-others);\n"
    "    if(v>cap){ v=cap; inp.value=v||''; stkMsg(`${BY[id].zh||BY[id].en} ${BY[id].color} ${sz} 目前最多可訂 ${cap} 件${inp.dataset.brq?'（各分店合計）':''}，已自動調整。`); } }\n", 1)

# 庫存工具函式（放在 SZL 前面）
rep("function SZL(z,it){ const t=(SZ_NUM[it&&it.run]||{})[(it&&it.part)||'top']||{}; const n=t[z]; return esc(z)+(n!=null?`<small class=\"szn\">${n}</small>`:''); }",
r"""// ---------- 現貨可訂量 ----------
// it.stock＝可接單量（原廠已下單數量扣掉已分配給其他客戶的量）。AVAIL＝後台即時剩餘量（扣掉其他有效訂單），先送出先占。
// 修改自己的舊單時，把這張單原本的數量加回去（S.orig）。
function stockOf(id,z){ const it=BY[id]; return it&&it.stock?(Number(it.stock[z])||0):0; }
function capOf(id,z){ const st=stockOf(id,z), it=BY[id]; if(!AVAIL||!it) return st; const k=it.sku+'|'+z; if(!(k in AVAIL)) return st; const back=S.editing?((((S.orig||{})[id]||{})[z])||0):0; return Math.max(0,Math.min(st,(Number(AVAIL[k])||0)+back)); }
function leftOf(it){ return it.sizes.reduce((t,z)=>t+capOf(it.id,z),0); }
function stkTag(it){ const n=leftOf(it); return n?`<span class="tag stk">可訂 <b>${fmt(n)}</b> 件</span>`:'<span class="tag stk out">已訂完</span>'; }
function stkMsg(t){ const el=document.getElementById('stkmsg'); if(!el) return; el.textContent=t; el.hidden=false; clearTimeout(stkMsg.t); stkMsg.t=setTimeout(()=>{ el.hidden=true; },6000); }
// 把目前填的數量壓回可訂量以內；回傳被調整的清單
function capAll(){ const cut=[];
  if(S.chain){ for(const it of ITEMS) for(const z of it.sizes){ let tot=0; S.br.forEach(b=>{ tot+=((((S.bq[b.id]||{})[it.id]||{})[z])||0); }); const cap=capOf(it.id,z); if(tot<=cap) continue; let over=tot-cap; for(const b of [...S.br].reverse()){ const m=(S.bq[b.id]||{})[it.id]; if(!m||!m[z]) continue; const d=Math.min(m[z],over); m[z]-=d; over-=d; if(!m[z]) delete m[z]; if(!Object.keys(m).length) delete S.bq[b.id][it.id]; if(!over) break; } cut.push(`${it.zh||it.en} ${it.color} ${z}：${tot}→${cap}`); } recalcAgg(); }
  else { for(const id in S.qty){ const it=BY[id]; if(!it) continue; for(const z in S.qty[id]){ const cap=capOf(id,z); if(S.qty[id][z]>cap){ cut.push(`${it.zh||it.en} ${it.color} ${z}：${S.qty[id][z]}→${cap}`); if(cap) S.qty[id][z]=cap; else delete S.qty[id][z]; } } if(!Object.keys(S.qty[id]).length) delete S.qty[id]; } }
  return cut; }
async function refreshAvail(){ const j=window.SDR_STOCK?await window.SDR_STOCK.avail():null; if(j&&j.avail) AVAIL=j.avail; return j; }
function SZL(z,it){ if(!it||!it.stock) return esc(z); if(!it.sizes.includes(z)) return esc(z)+'<small class="szn stk out">無現貨</small>'; const c=capOf(it.id,z); return esc(z)+`<small class="szn stk${c===0?' out':c<=3?' low':''}" title="目前可訂 ${c} 件">${c?'可訂 '+fmt(c):'已訂完'}</small>`; }""", 1)
rep("const SZ_ORDER=['XXS','XS','S','M','M1','M2','L','L1','L2','XL','XXL','XXXL','XST','ST','MT','LT','XLT','XXLT','OSFA'];",
    "const SZ_ORDER=['XXS','XS','S','M','L','XL','XXL','3XL','ONE SIZE','500ML','600ML'];", 1)
rep("const RUNS={}; ITEMS.forEach(i=>{ const r=RUNS[i.run]=RUNS[i.run]||[]; i.sizes.forEach(z=>{",
    "const RUNS={}; ITEMS.forEach(i=>{ const r=RUNS[i.run]=RUNS[i.run]||[]; (i.allsizes||i.sizes).forEach(z=>{", 1)
rep("// 2XU 尺寸：一般尺寸 → 襪子 M1/M2/L1/L2 → 加長版（T＝Tall）→ 單一尺寸。每款各自一組（run＝款號），同款各色共用格子",
    "// 尺寸：每個款色一組（run＝款號-色號），列出原廠全部尺寸，沒有現貨的尺寸灰格", 1)

# 修改舊單時記住原本數量（可訂量要加回）
rep("  S.editing=o.oid; return miss;\n}", "  S.editing=o.oid; S.orig=JSON.parse(JSON.stringify(S.qty)); return miss;\n}", 1)

# 後台剩餘量 API（action=avail，不含客戶資料）＋送單時 over_stock
rep("  const KNOWN=['login_required','forbidden'];",
    "  const KNOWN=['login_required','forbidden'];\n"
    "  // 現貨：讀後台剩餘可訂量（先送出先占，Code.gs LIMIT_ACROSS_ORDERS=true）\n"
    "  window.SDR_STOCK={ async avail(){ if(!URL_) return null; try{ const j=JSON.parse(await post({action:'avail'})); return j&&j.avail?j:null; }catch(e){ return null; } } };\n"
    "  const overErr=res=>{ const err=new Error('over_stock'); err.code='over_stock'; try{ err.detail=JSON.parse(res.slice(11)); }catch(x){ err.detail=[]; } return err; };", 1)
rep("if(KNOWN.includes(res)){ const err=new Error(res); err.code=res; throw err; } if(res==='deleted'||res==='void'){",
    "if(KNOWN.includes(res)){ const err=new Error(res); err.code=res; throw err; } if(/^over_stock/.test(res)) throw overErr(res); if(res==='deleted'||res==='void'){", 1)
rep("    async save(body){ const res=await post({...body,action:'admin_save',ticket:ADMIN}); delete body._xlsx; delete body._xlsxName;\n      if(res==='ok'||/<html/i.test(res)) return;",
    "    async save(body){ const res=await post({...body,action:'admin_save',ticket:ADMIN}); delete body._xlsx; delete body._xlsxName;\n      if(res==='ok'||/<html/i.test(res)) return; if(/^over_stock/.test(res)) throw overErr(res);", 1)

# 送單前：重讀剩餘量、壓回可訂量；超量時提示
rep("  const btn=$('#b-submit'); btn.disabled=true; btn.textContent='送出中…';\n  await ready;\n",
    "  const btn=$('#b-submit'); btn.disabled=true; btn.textContent='確認可訂量…';\n  await ready;\n"
    "  await refreshAvail(); { const cut=capAll(); if(cut.length){ saveDraft(); renderAll(); msg('#sub-msg','err','有些數量超過目前可訂量（其他經銷商剛下單），已自動調降，請確認後再送出：'+cut.join('；')); btn.disabled=false; btn.textContent=S.editing?'更新並送出':'送出訂單'; return; } }\n"
    "  btn.textContent='送出中…';\n", 1)
rep("    if(e?.code==='order_closed'){",
    "    if(e?.code==='over_stock'){ await refreshAvail(); const cut=capAll(); saveDraft(); renderAll(); msg('#sub-msg','err','送出時有尺寸超過可訂量（其他經銷商剛下單），已自動調降，請確認後再送出一次：'+((e.detail||[]).map(x=>`${x.sku} ${x.size} 要 ${x.want} 件、剩 ${x.left} 件`).join('；')||cut.join('；'))); btn.disabled=false; btn.textContent=S.editing?'更新並送出':'送出訂單'; return; }\n"
    "    if(e?.code==='order_closed'){", 1)
rep("  }catch(e){ msg('#sub-msg','err','儲存沒有成功（'+(e?.message||e?.code||'未知錯誤')+'）。改好的數量都還在，請稍後再試。'); btn.disabled=false; btn.textContent='儲存修改'; }",
    "  }catch(e){ if(e?.code==='over_stock'){ msg('#sub-msg','err','有尺寸超過可訂量：'+(e.detail||[]).map(x=>`${x.sku} ${x.size} 要 ${x.want} 件、剩 ${x.left} 件`).join('；')+'。請調整後再儲存。'); btn.disabled=false; btn.textContent='儲存修改'; return; } msg('#sub-msg','err','儲存沒有成功（'+(e?.message||e?.code||'未知錯誤')+'）。改好的數量都還在，請稍後再試。'); btn.disabled=false; btn.textContent='儲存修改'; }", 1)

# 頁面載入、回到頁面時更新剩餘量
rep("function renderAll(){ renderBranchBar(); renderTabs(); renderList(); renderTally(); renderDsum(); renderRgs(); }",
    "function renderAll(){ renderBranchBar(); renderTabs(); renderList(); renderTally(); renderDsum(); renderRgs(); }\n"
    "refreshAvail().then(j=>{ if(!j) return; const cut=capAll(); if(cut.length) saveDraft(); renderAll(); });\n"
    "document.addEventListener('visibilitychange',()=>{ if(document.visibilityState==='visible') refreshAvail().then(j=>{ if(j) keepPos(null,()=>{ renderList(); }); }); });", 1)

# 現貨說明條＋調整提示
rep('    <div class="dnote" id="dnote"></div>\n',
    '    <div class="stknote"><b>現貨接單</b><span>尺寸下方「可訂 N」是現在還能下的數量。其他經銷商送出訂單後會即時扣掉，<b>先送出先占</b>；送出時會再確認一次，超過的數量會自動調降並提醒你。</span></div>\n'
    '    <div class="dnote" id="dnote"></div>\n', 1)
rep('<div id="overlay"></div>', '<div class="stkmsg" id="stkmsg" role="status" hidden></div>\n<div id="overlay"></div>', 1)
i = s.rindex('</style>'); s = s[:i] + """/* 現貨 */
.stknote{display:flex;gap:10px;align-items:baseline;flex-wrap:wrap;margin:10px 0 0;padding:10px 12px;border:1px solid var(--acc);border-radius:8px;background:var(--acc-soft);font-size:13px;line-height:1.6}
.stknote>b{color:var(--acc);white-space:nowrap}
.tag.stk{border-color:var(--acc);color:var(--acc);font-weight:600}
.tag.stk.out{border-color:var(--line);color:var(--muted)}
.szn.stk{display:block;font-size:10.5px;color:var(--acc);font-weight:600;white-space:nowrap}
.szn.stk.low{color:#b45309}
.szn.stk.out{color:var(--muted);font-weight:400}
.ginfo{margin:-4px 0 12px;color:var(--muted);font-size:13px;line-height:1.6;max-width:80ch}
.stkmsg{position:fixed;left:50%;bottom:96px;transform:translateX(-50%);z-index:70;background:#1c1c1c;color:#fff;padding:10px 14px;border-radius:8px;font-size:13px;max-width:min(92vw,560px);box-shadow:0 6px 24px rgba(0,0,0,.25)}
""" + s[i:]

# ---------- 訂單彙整：款色彙總加可接單量／已訂／剩餘 ----------
rep("  const agg={};\n  for(const o of os){ T.qty+=o.qty||0; T.amt+=o.amount||0; for(const l of o.lines||[]){",
    "  const agg={};\n  for(const o of os){ T.qty+=o.qty||0; T.amt+=o.amount||0; if(o.status==='作廢') continue; for(const l of o.lines||[]){", 1)
rep("<th class=\"r\">店數</th><th class=\"r\">件數</th></tr></thead><tbody>${aggRows.map(a=>`<tr><td>${esc(a.l.sheet)}</td><td>${esc(a.l.zh||a.l.en)}<div class=\"code\">${esc(a.l.style)} ／ ${esc(a.l.sku)}</div></td><td>${esc(a.l.color)}</td><td class=\"num\" style=\"font-size:12px\">${Object.entries(a.sz).map(([k,v])=>esc(k)+':'+v).join(' ')}</td><td class=\"r num\">${a.stores.size}</td><td class=\"r num\">${a.qty}</td></tr>`).join('')}",
    "<th class=\"r\">店數</th><th class=\"r\">已訂件數</th><th class=\"r\">可接單量</th><th class=\"r\">剩餘</th></tr></thead><tbody>${aggRows.map(a=>{ const it=BY[a.l.k]; const st=it?it.stockTotal||0:0; const over=it&&Object.entries(a.sz).some(([z,q])=>q>stockOf(it.id,z)); return `<tr><td>${esc(a.l.sheet)}</td><td>${esc(a.l.zh||a.l.en)}<div class=\"code\">${esc(a.l.style)} ／ ${esc(a.l.sku)}</div></td><td>${esc(a.l.color)}</td><td class=\"num\" style=\"font-size:12px\">${Object.entries(a.sz).map(([k,v])=>esc(k)+':'+v+(it?'/'+stockOf(it.id,k):'')).join(' ')}</td><td class=\"r num\">${a.stores.size}</td><td class=\"r num\">${a.qty}</td><td class=\"r num\">${st}</td><td class=\"r num\">${over?'<b style=\"color:var(--red,#c8102e)\">超訂</b>':fmt(st-a.qty)}</td></tr>`; }).join('')}", 1)
rep("<div class=\"section-title\">款色彙總</div>", "<div class=\"section-title\">款色彙總（尺寸分布寫成 已訂/可接單量，作廢不計）</div>", 1)
rep("[['分頁','款號','色碼 SKU','英文品名','中文品名','顏色','店數','件數','建議售價(NT$)','零售金額(NT$)',...sizesAll],...aggRows.map(a=>[a.l.sheet,a.l.style,a.l.sku,a.l.en,a.l.zh,a.l.color,a.stores.size,a.qty,a.l.price,a.qty*a.l.price,...sizesAll.map(s=>a.sz[s]||'')])]",
    "[['車隊','款號','色碼 SKU','英文品名','中文品名','顏色','店數','已訂件數','可接單量','剩餘','建議售價(NT$)','零售金額(NT$)',...sizesAll],...aggRows.map(a=>{ const st=(BY[a.l.k]||{}).stockTotal||0; return [a.l.sheet,a.l.style,a.l.sku,a.l.en,a.l.zh,a.l.color,a.stores.size,a.qty,st,st-a.qty,a.l.price,a.qty*a.l.price,...sizesAll.map(s=>a.sz[s]||'')]; })]", 1)

# ---------- Excel 訂單本 ----------
rep("const FIXED=['KEY','No.','款式圖','實體圖','Story','Drop','品類','性別','款號','中文品名','英文品名','顏色','色號','色碼 SKU','新款／延續','Activity','產地','商品概述','商品細節','備註','建議售價(NT$)'];",
    "const FIXED=['KEY','No.','商品圖','型錄頁','系列','上市','品類','性別','款號','中文品名','英文品名','顏色','色號','色碼 SKU','新款／延續','可訂量','材質與版型','商品概述','商品細節','備註','建議售價(NT$)'];", 1)
rep("const vals=[it.id,it.no||'',null,null,it.sheet||'',whenOf(it),it.cat||'',it.gen||'',it.style||'',it.zh||'',it.en,it.color,it.cc||'',it.sku||'',it.season||'',it.act||'',String(it.fab||'').replace(/^產地：/,''),it.ov||'',it.dt||'',[it.note,it.rpBorrow?'【同款實體圖】'+it.rpBorrow:''].filter(Boolean).join('\\n'),it.price||null];",
    "const vals=[it.id,it.no||'',null,null,it.grp||'',whenOf(it),it.cat||'',it.gen||'',it.style||'',it.zh||'',it.en,it.color,it.cc||'',it.sku||'',it.season||'',it.sizes.map(z=>`${z}：${capOf(it.id,z)}`).join('\\n'),it.fab||'',it.ov||'',it.dt||'',it.note||'',it.price||null];", 1)
rep("if(it.sizes.includes(z)){ c.fill=fill('FFFFF2CC'); c.value=q[z]||null; c.dataValidation={type:'whole',operator:'greaterThanOrEqual',formulae:[0],allowBlank:true,showErrorMessage:true,error:'請輸入 0 以上的整數'}; }",
    "if(it.sizes.includes(z)&&capOf(it.id,z)>0){ const cap=capOf(it.id,z); c.fill=fill('FFFFF2CC'); c.value=q[z]||null; c.note=`匯出時可訂 ${cap} 件`; c.dataValidation={type:'whole',operator:'between',formulae:[0,cap],allowBlank:true,showErrorMessage:true,errorTitle:'超過可訂量',error:`${z} 匯出時可訂 ${cap} 件，請輸入 0～${cap}`}; }", 1)
rep("'Story':12,'新款／延續':9,'Activity':9,'產地':9};", "'系列':14,'上市':10,'新款／延續':9,'可訂量':14,'材質與版型':26,'商品圖':14,'型錄頁':14};", 1)
rep("黃色格填訂購數量，灰色為無此尺寸。", "黃色格填訂購數量（不能超過「可訂量」欄，那是匯出當下的數量，送出時以網站即時可訂量為準），灰色為無現貨或已訂完。", 1)
rep("｜下單截止日、商品說明等「資料待更新說明」見「總表」G 欄。", "｜資料說明見「總表」G 欄。", 1)
rep("const SKIP=/MSRP|NT\\$|Story|Activity|新款|延續|產地|", "const SKIP=/MSRP|NT\\$|可訂|上市|新款|延續|", 1)
rex(r"'系列寫成「Story｜Activity」，例如 Aero｜跑步、X Core｜團體運動。", "'系列寫成「車隊｜系列」，例如 Scuderia Ferrari｜車隊複刻 Replica。", 2)
# 匯入後壓回可訂量
rep("S.only=true; $('#only').checked=true; closeOverlay(); renderAll();", "const cut=capAll(); if(cut.length) saveDraft(); S.only=true; $('#only').checked=true; closeOverlay(); renderAll(); if(cut.length) stkMsg('有 '+cut.length+' 格超過目前可訂量，已調成上限：'+cut.join('；'));", 1)

# ---------- 交單 ----------
rep("const HO_DISC=0.5;   // 2XU 交單折數未確認，暫沿用 DSTC 5 折；可在交單檔「總表」B4 改", "const HO_DISC=0.5;   // PUMA F1 交單折數未確認，暫沿用範本 5 折；可在交單檔「總表」B4 改", 1)

open(R + 'index.html', 'w').write(s)
left = [m.start() for m in re.finditer('2XU', s)]
print('ok; 剩下的 2XU 字樣', len(left))
for p in left[:20]: print('  ', s[max(0, p - 60):p + 60].replace('\n', ' '))
