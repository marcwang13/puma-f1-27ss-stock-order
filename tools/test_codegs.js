const fs=require('fs'),crypto=require('crypto'),vm=require('vm');
const code=fs.readFileSync(require('path').join(__dirname,'..','apps-script','Code.gs'),'utf8');
function Sheet(name){ this.name=name; this.d=[]; this.hidden=false; }
Sheet.prototype={ getLastRow(){return this.d.length}, getLastColumn(){return this.d.reduce((m,r)=>Math.max(m,r.length),0)},
 getRange(r,c,nr=1,nc=1){ const sh=this; return { setValues(v){ v.forEach((row,i)=>{ sh.d[r-1+i]=sh.d[r-1+i]||[]; row.forEach((x,j)=>sh.d[r-1+i][c-1+j]=x); }); return this; }, getValues(){ const o=[]; for(let i=0;i<nr;i++){ const row=[]; for(let j=0;j<nc;j++) row.push((sh.d[r-1+i]||[])[c-1+j]??''); o.push(row);} return o; }, setValue(x){ sh.d[r-1]=sh.d[r-1]||[]; sh.d[r-1][c-1]=x; return this; },
  setFontWeight(){return this}, setBackground(){return this}, setFontColor(){return this}, setFontSize(){return this}, setBorder(){return this}, setHorizontalAlignment(){return this}, setNumberFormat(){return this} }; },
 appendRow(r){ this.d.push(r) }, deleteRow(i){ this.d.splice(i-1,1) }, setFrozenRows(){}, hideSheet(){}, clear(){ this.d=[] }, autoResizeColumns(){} };
const sheets={};
const ss={ getSheetByName:n=>sheets[n]||null, insertSheet:n=>(sheets[n]=new Sheet(n)), getNumSheets:()=>Object.keys(sheets).length, deleteSheet:s=>{delete sheets[s.name]}, getUrl:()=>'https://x' };
const props={}, cache={}; const mails=[];
const ctx={ console, SpreadsheetApp:{getActiveSpreadsheet:()=>ss, BorderStyle:{SOLID:1}}, LockService:{getScriptLock:()=>({waitLock(){},releaseLock(){}})},
 PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
 CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v,remove:k=>delete cache[k]})},
 Utilities:{ computeHmacSha256Signature:(m,k)=>[...crypto.createHmac('sha256',k).update(m).digest()], base64EncodeWebSafe:b=>Buffer.from(b).toString('base64url')+'=', getUuid:()=>crypto.randomUUID(), formatDate:()=> '2026/12/01 01:00', newBlob:()=>({}), base64Decode:()=>[] },
 MailApp:{sendEmail:m=>mails.push(m.subject)}, ContentService:{createTextOutput:s=>({s,setMimeType(){return this}}),MimeType:{JSON:1}}, UrlFetchApp:{} };
vm.createContext(ctx); vm.runInContext(code,ctx);
const tok=ctx.tokenFor_('a@b.com'); const auth={email:'a@b.com',token:tok};
const post=b=>ctx.doPost({postData:{contents:JSON.stringify(b)}}).s;
const L=(sku,size,qty)=>({k:sku,sheet:'Scuderia Ferrari',mon:'2027/2',style:sku.slice(0,9),sku,en:'x',zh:'y',color:'紅',size,qty,price:2210});
console.log('A', post({auth,oid:'A',store:'甲',lines:[L('701243497-001','ONE SIZE',2900),L('701243732-001','L',1)],qty:2901,amount:1}));
let av=JSON.parse(post({action:'avail'})).avail; console.log('avail cap',av['701243497-001|ONE SIZE'],'jacket L',av['701243732-001|L']);
console.log('B', post({auth,oid:'B',store:'乙',lines:[L('701243497-001','ONE SIZE',100)]}));
console.log('B2', post({auth,oid:'B',store:'乙',lines:[L('701243497-001','ONE SIZE',80)]}));
console.log('A edit up to 2900 again', post({auth,oid:'A',store:'甲',lines:[L('701243497-001','ONE SIZE',2900)]}));
console.log('A edit to 2901', post({auth,oid:'A',store:'甲',lines:[L('701243497-001','ONE SIZE',2901)]}));
console.log('bad sku', post({auth,oid:'C',store:'丙',lines:[L('701243721-001','S',1)]}));
console.log('chain over', post({auth,oid:'D',store:'丁',lines:[L('701243747-001','S',2)],branches:[{name:'1',lines:[{k:'701243747-001',size:'S',qty:1}]},{name:'2',lines:[{k:'701243747-001',size:'S',qty:1}]}]}));
// void A releases
const os=sheets['訂單']; os.d.forEach(r=>{ if(r[1]==='A') r[12]='作廢'; });
av=JSON.parse(post({action:'avail'})).avail; console.log('after void cap',av['701243497-001|ONE SIZE']);
console.log('get avail', ctx.doGet({parameter:{action:'avail'}}).s.length>10, 'mails',mails.length);
