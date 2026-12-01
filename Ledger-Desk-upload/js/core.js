/* LedgerDesk · core.js — Helpers, app state, GST calculation, saving helpers. */
'use strict';
const H2C='https://cdnjs.cloudflare.com/ajax/libs/html2canvas/1.4.1/html2canvas.min.js';
const JSPDF='https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
const $=(s,r=document)=>r.querySelector(s);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const num=v=>{const n=parseFloat(String(v??'').replace(/[,₹\s]/g,''));return isFinite(n)?n:0};
const r2=n=>Math.round((n+Number.EPSILON)*100)/100;
const F0=new Intl.NumberFormat('en-IN',{maximumFractionDigits:0});
const F2=new Intl.NumberFormat('en-IN',{minimumFractionDigits:2,maximumFractionDigits:2});
const money=(n,dec)=>{n=r2(num(n));const s=(dec||Math.abs(n%1)>0.001?F2:F0).format(Math.abs(n));return (n<0?'−₹':'₹')+s};
const iso=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
const today=()=>iso(new Date());
const addDays=(s,n)=>{const p=String(s||today()).split('-').map(Number);return iso(new Date(p[0],p[1]-1,p[2]+n))};
const MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const fdate=s=>{const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(s||'');return m?`${+m[3]} ${MON[m[2]-1]} ${m[1]}`:esc(s||'—')};
const mkey=s=>String(s||'').slice(0,7);
const mlabel=k=>{const m=/^(\d{4})-(\d{2})$/.exec(k||'');return m?`${MON[m[2]-1]} ${m[1]}`:esc(k)};
const shiftMonth=(k,n)=>{const p=k.split('-').map(Number);return iso(new Date(p[0],p[1]-1+n,1)).slice(0,7)};
const initials=s=>String(s||'?').trim().split(/\s+/).slice(0,2).map(w=>w[0]||'').join('').toUpperCase()||'?';
const hex=c=>/^#[0-9a-fA-F]{6}$/.test(c||'')?c:'#0F1B2D';
const okLogo=s=>typeof s==='string'&&s.length<300000&&/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(s);
const byName=(a,b)=>String(a.name||'').localeCompare(String(b.name||''));
const sum=(arr,f)=>r2(arr.reduce((a,x)=>a+num(typeof f==='function'?f(x):x[f]),0));
const STATES=[['01','Jammu & Kashmir'],['02','Himachal Pradesh'],['03','Punjab'],['04','Chandigarh'],['05','Uttarakhand'],['06','Haryana'],['07','Delhi'],['08','Rajasthan'],['09','Uttar Pradesh'],['10','Bihar'],['11','Sikkim'],['12','Arunachal Pradesh'],['13','Nagaland'],['14','Manipur'],['15','Mizoram'],['16','Tripura'],['17','Meghalaya'],['18','Assam'],['19','West Bengal'],['20','Jharkhand'],['21','Odisha'],['22','Chhattisgarh'],['23','Madhya Pradesh'],['24','Gujarat'],['26','Dadra & Nagar Haveli and Daman & Diu'],['27','Maharashtra'],['29','Karnataka'],['30','Goa'],['31','Lakshadweep'],['32','Kerala'],['33','Tamil Nadu'],['34','Puducherry'],['35','Andaman & Nicobar Islands'],['36','Telangana'],['37','Andhra Pradesh'],['38','Ladakh'],['97','Other territory'],['96','Outside India']];
const stName=c=>{const s=STATES.find(x=>x[0]===c);return s?s[1]:esc(c||'—')};
const stOpts=(sel,blank)=>(blank?`<option value="">${blank}</option>`:'')+STATES.map(s=>`<option value="${s[0]}"${s[0]===sel?' selected':''}>${s[0]} – ${s[1]}</option>`).join('');
const GSTIN_RE=/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;
const ONES=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Eleven','Twelve','Thirteen','Fourteen','Fifteen','Sixteen','Seventeen','Eighteen','Nineteen'];
const TENS=['','','Twenty','Thirty','Forty','Fifty','Sixty','Seventy','Eighty','Ninety'];
const w2=n=>n<20?ONES[n]:TENS[Math.floor(n/10)]+(n%10?'-'+ONES[n%10]:'');
const w3=n=>{const h=Math.floor(n/100),r=n%100;return (h?ONES[h]+' Hundred'+(r?' ':''):'')+(r?w2(r):'')};
const iw=n=>{if(!n)return '';const p=[];const cr=Math.floor(n/1e7);if(cr){p.push(iw(cr)+' Crore');n%=1e7}const l=Math.floor(n/1e5);if(l){p.push(w2(l)+' Lakh');n%=1e5}const t=Math.floor(n/1e3);if(t){p.push(w2(t)+' Thousand');n%=1e3}if(n)p.push(w3(n));return p.join(' ')};
const words=x=>{x=Math.abs(r2(x));const r=Math.floor(x+1e-9),ps=Math.round((x-r)*100);return 'Rupees '+(iw(r)||'Zero')+(ps?' and '+w2(ps)+' Paise':'')+' Only'};
const TYPE={
 invoice:{label:'Invoice',plural:'Invoices',pre:'INV-',due:'Due date',party:'Bill to',kind:'customer'},
 quotation:{label:'Quotation',plural:'Quotations',pre:'QT-',due:'Valid till',party:'Quotation for',kind:'customer'},
 bill:{label:'Bill',plural:'Bills',pre:'BL-',due:'Due date',party:'Bill to',kind:'customer'},
 purchase:{label:'Purchase bill',plural:'Purchase bills',pre:'PB-',due:'Due date',party:'Bill from',kind:'vendor'}};
const docTitle=(d,c)=>d.type==='invoice'?((d.gstApplied??(c&&c.gstRegistered))?'Tax Invoice':'Invoice'):d.type==='quotation'?'Quotation':d.type==='bill'?'Bill':'Purchase Bill';
const MODES=['Bank transfer','UPI','Cash','Cheque','Card'];
const OUTCATS=['Rent','Salaries','Utilities','Supplies','Travel','Marketing','Taxes & fees','Other expense'];
const INCATS=['Advance','Other income','Capital added'];
const ICON={
 inv:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M14 3H6v18h12V7zM14 3v4h4M9 12h6M9 16h6"/></svg>',
 qt:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v2H9zM9 11h6M9 15h4"/></svg>',
 bill:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6"/></svg>',
 buy:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" aria-hidden="true"><path d="M3 4h2l2.4 11h10.2L20 7H6.2"/><circle cx="9" cy="19.5" r="1.3"/><circle cx="17" cy="19.5" r="1.3"/></svg>',
 in:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M17 7 7 17M7 9v8h8"/></svg>',
 out:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M7 17 17 7M9 7h8v8"/></svg>'};

const S={db:null,mode:'',members:[],state:'loading',slow:false,me:{id:'',name:'',owner:false,admin:false,write:true},
 companies:[],parties:[],docs:[],pays:[],got:{companies:false,parties:false,docs:false,pays:false},
 cid:'',view:'dashboard',docId:'',partyId:'',edit:null,names:{},pending:{},
 f:{dt:'all',q:'',pk:'customer',pq:'',led:'all',acct:'all',month:mkey(today()),rep:mkey(today())}};
try{S.cid=localStorage.getItem('ld.cid')||''}catch(e){}

const co=()=>S.companies.find(c=>c.id===S.cid)||null;
const cDocs=()=>S.docs.filter(d=>d.companyId===S.cid);
const cParties=()=>S.parties.filter(p=>p.companyId===S.cid);
const cPays=()=>S.pays.filter(p=>p.companyId===S.cid);
const accts=c=>(c&&Array.isArray(c.accounts)&&c.accounts.length?c.accounts:[{name:'Bank',opening:0},{name:'Cash',opening:0},{name:'UPI',opening:0}]).filter(a=>String(a.name||'').trim());
const posted=d=>d.status!=='draft'&&d.status!=='cancelled';
const bal=d=>r2(num(d.total)-num(d.paid));
const isSale=d=>d.type==='invoice'||d.type==='bill';

function calc(d,c){
 const gst=d.gstApplied??(!!(c&&c.gstRegistered)&&d.type!=='bill');
 const lines=(d.lines||[]).map(l=>{const qty=num(l.qty),rate=num(l.rate);return {...l,qty,rate,amt:r2(qty*rate),gst:gst?num(l.gst):0}});
 const sub=r2(lines.reduce((a,l)=>a+l.amt,0));
 const disc=Math.min(Math.max(num(d.discount),0),sub);
 const f=sub>0?(sub-disc)/sub:1;
 const taxable=r2(sub-disc);
 const inter=!!gst&&(d.inter??!!(d.pos&&c&&c.state&&d.pos!==c.state));
 let tax=0;const hs={};
 lines.forEach(l=>{const tv=l.amt*f,tx=tv*l.gst/100;tax+=tx;const k=(l.hsn||'—')+'|'+l.gst;hs[k]=hs[k]||{hsn:l.hsn||'—',rate:l.gst,taxable:0,tax:0};hs[k].taxable+=tv;hs[k].tax+=tx});
 tax=r2(tax);
 const cgst=inter?0:r2(tax/2),sgst=inter?0:r2(tax-cgst),igst=inter?tax:0;
 const raw=r2(taxable+tax),total=Math.round(raw),round=r2(total-raw);
 return {lines,sub,disc,taxable,tax,cgst,sgst,igst,inter,round,total,gst,hsn:Object.values(hs)};
}
function nextNo(type,c){
 c=c||co();const pre=(c&&c.prefixes&&c.prefixes[type]!=null)?String(c.prefixes[type]):TYPE[type].pre;
 let max=0;cDocs().filter(d=>d.type===type).forEach(d=>{const m=/(\d+)\D*$/.exec(String(d.number||''));if(m)max=Math.max(max,parseInt(m[1],10))});
 return pre+String(max+1).padStart(4,'0');
}
function docStatus(d){
 if(d.status==='draft')return ['Draft','p-draft'];
 if(d.status==='cancelled')return ['Cancelled','p-draft'];
 if(d.type==='quotation'){if(d.status==='accepted')return ['Accepted','p-paid'];if(d.status==='declined')return ['Declined','p-draft'];if(d.due&&d.due<today())return ['Expired','p-draft'];return ['Sent','p-sent']}
 const b=bal(d);if(b<=0.009)return ['Paid','p-paid'];if(d.due&&d.due<today())return ['Overdue','p-over'];if(num(d.paid)>0)return ['Part paid','p-due'];return [d.type==='purchase'?'To pay':'Unpaid','p-due'];
}
function partyBal(p){
 const ds=cDocs().filter(d=>d.partyId===p.id&&posted(d)&&(p.kind==='vendor'?d.type==='purchase':isSale(d)));
 const loose=cPays().filter(x=>x.partyId===p.id&&!x.docId).reduce((a,x)=>a+(p.kind==='vendor'?(x.dir==='out'?1:-1):(x.dir==='in'?1:-1))*num(x.amount),0);
 return r2(ds.reduce((a,d)=>a+bal(d),0)-loose);
}
function acctBal(c){
 const P=cPays();return accts(c).map(a=>({name:a.name,bal:r2(num(a.opening)+P.filter(p=>p.account===a.name).reduce((s,p)=>s+(p.dir==='in'?1:-1)*num(p.amount),0))}));
}
function byWho(d){return d.createdByName||(d.createdBy&&d.createdBy===S.me.id?S.me.name:'')||'—'}
function waLink(phone,text){let d=String(phone||'').replace(/\D/g,'');if(d.length===10)d='91'+d;return 'https://wa.me/'+(d.length>=11?d:'')+'?text='+encodeURIComponent(text)}
function shareText(d,c){
 const t=docTitle(d,c),b=bal(d);
 let s=`Hello ${d.party&&d.party.name||''},\n\n${t} ${d.number} from ${c.name} for ${money(d.total,true)}`;
 if(d.type==='quotation')s+=`, valid till ${fdate(d.due)}.`;else if(b>0.009&&d.type!=='purchase')s+=`${d.due?`, due on ${fdate(d.due)}`:''}. Balance: ${money(b,true)}.`;else s+='.';
 if(c.upi&&d.type!=='quotation'&&d.type!=='purchase'&&b>0.009)s+=`\nPay by UPI: ${c.upi}`;
 return s+'\n\nThank you!';
}
const toast=msg=>{const b=$('#toastBox');b.innerHTML='';const t=document.createElement('div');t.className='toast';t.textContent=msg;b.appendChild(t);clearTimeout(toast.t);toast.t=setTimeout(()=>{b.innerHTML=''},3800)};
const errMsg=e=>{const c=String(e&&e.code||'');if(/permission|invalid/.test(c))return "You don't have permission to make that change, or a field is too large. Ask the owner if you need Editor access.";if(/quota|exhausted/.test(c))return 'A storage or daily usage limit was reached. Try again later, or free up space.';return "Couldn't save. Check your connection and try again."};
async function put(col,id,body){
 try{if(id){await S.db.collection(col).doc(id).set(body);return id}const ref=await S.db.collection(col).add(body);return ref.id}
 catch(e){toast(errMsg(e));throw e}
}
async function patch(col,id,body){try{await S.db.collection(col).doc(id).update(body)}catch(e){toast(errMsg(e));throw e}}
async function del(col,id){try{await S.db.collection(col).doc(id).delete()}catch(e){toast(errMsg(e));throw e}}
function loadScript(src){return new Promise((res,rej)=>{if(document.querySelector(`script[src="${src}"]`)&&loadScript.ok[src])return res();const s=document.createElement('script');s.src=src;s.onload=()=>{loadScript.ok[src]=1;res()};s.onerror=rej;document.head.appendChild(s)})}
loadScript.ok={};
async function saveFile(name,data){
 try{
  const type=/\.pdf$/.test(name)?'application/pdf':/\.csv$/.test(name)?'text/csv;charset=utf-8':/\.json$/.test(name)?'application/json':'application/octet-stream';
  const blob=data instanceof Blob?data:new Blob(/\.csv$/.test(name)?['\ufeff',data]:[data],{type});
  const u=URL.createObjectURL(blob);const a=document.createElement('a');a.href=u;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);
 }catch(e){toast('The file could not be saved.')}
}
const csvCell=v=>{v=String(v??'');if(/^[=+@]|^-(?!\d)/.test(v))v="'"+v;return /[",\n]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v};
const csv=rows=>rows.map(r=>r.map(csvCell).join(',')).join('\r\n');
const fileSafe=s=>String(s||'file').replace(/[^\w.\-]+/g,'-').slice(0,80);
