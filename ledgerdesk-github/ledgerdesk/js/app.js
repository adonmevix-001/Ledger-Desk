/*
  LedgerDesk — invoices, quotations, bills and credit & debit for several companies.
  Storage and sign-in live in js/store.js; settings in config.js.
*/
'use strict';
{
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
function status(d){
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

/* ---------- rail + top ---------- */
function renderRail(){
 const sel=$('#coSel');const cs=[...S.companies].sort(byName);
 sel.innerHTML=cs.length?cs.map(c=>`<option value="${esc(c.id)}"${c.id===S.cid?' selected':''}>${esc(c.name)}</option>`).join(''):'<option value="">No company yet</option>';
 const nv=S.view==='doc'||S.view==='edit'?'documents':S.view==='party'?'parties':S.view;
 document.querySelectorAll('.nav').forEach(a=>a.classList.toggle('on',a.dataset.nav===nv));
 const m=S.me;$('#who').innerHTML=m.id||m.name?`<div class="av" aria-hidden="true">${esc(initials(m.name))}</div><div style="flex:1">${esc(m.name||'You')}<small>${esc(S.mode==='local'?'Local mode':role())}</small></div>${S.mode==='firebase'?'<button class="btn sm ghost" data-act="signout" style="color:#C3CEDD;padding:0 8px">Sign out</button>':''}`:'';
}
const role=()=>S.me.owner?'Owner':S.me.admin?'Editor · accountant':S.me.write?'Contributor · sales & staff':'Viewer';
function renderTop(){
 const c=co();const synced=S.mode==='local'||(S.got.companies&&S.got.docs&&!S.slow);
 const w=S.me.write&&c,a=S.me.admin&&c;
 $('#top').innerHTML=`<div class="co">${c?`<b>${esc(c.name)}</b> · ${c.gstRegistered&&c.gstin?'GSTIN '+esc(c.gstin):'Not GST registered'}`:'LedgerDesk'}</div>
 <span class="sync${synced?'':' wait'}"><i></i>${S.mode==='local'?'Saved in this browser only':synced?'Synced':S.slow?'Can’t reach the server yet':'Connecting…'}</span>
 ${w?`<button class="btn sm" data-act="new" data-type="quotation">+ Quotation</button>`:''}
 ${a?`<button class="btn sm" data-act="pay" data-dir="in">Money In</button><button class="btn sm" data-act="pay" data-dir="out">Money Out</button>`:''}
 ${w?`<button class="btn sm pri" data-act="new" data-type="invoice">+ New invoice</button>`:''}`;
}

/* ---------- views ---------- */
function render(){
 renderRail();renderTop();
 const v=$('#view');const a=document.activeElement;const keep=a&&a.id&&v.contains(a)?{id:a.id,s:a.selectionStart,e:a.selectionEnd}:null;
 v.innerHTML=body();
 if(keep){const el=document.getElementById(keep.id);if(el){el.focus();try{el.setSelectionRange(keep.s,keep.e)}catch(e){}}}
 if(S.view==='edit')updateTotals();
}
function body(){
 if(S.state==='signin')return `<div class="card empty" style="padding:56px 20px"><div class="mark" style="width:56px;height:56px;font-size:28px;border-radius:14px" aria-hidden="true">L</div><h2 style="font:600 26px 'Space Grotesk',sans-serif">Sign in to LedgerDesk</h2><p>Use the Google account the owner added to the team.</p><button class="btn pri" data-act="signin">Sign in with Google</button></div>`;
 if(S.state==='noaccess')return `<div class="card empty"><h2>You don’t have access yet</h2><p>You’re signed in as <b>${esc(S.me.email)}</b>. Ask the owner to add this email under Companies &amp; team. ${S.me.email&&!(window.LEDGERDESK_CONFIG||{}).ownerEmail?'(If you are the owner: put your email in config.js and firestore.rules. See README.)':''}</p><button class="btn" data-act="signout">Sign out</button></div>`;
 if(S.state==='failed')return `<div class="card empty"><h2>LedgerDesk couldn’t start</h2><p>Check config.js and your internet connection, then reload the page. README.md has the setup steps.</p></div>`;
 if(S.state==='loading')return `<div class="card empty"><h2>Opening your books…</h2>${S.slow?'<p>The server is taking a while to answer. Your data will appear as soon as it connects.</p>':''}</div>`;
 const banner=!S.me.write?`<div class="banner">You can look but not change anything. Ask the owner to share this page with you as a Contributor (sales &amp; staff) or Editor (accountant).</div>`:'';
 if(!S.companies.length)return banner+vOnboard();
 if(!co()){S.cid=S.companies.slice().sort(byName)[0].id;remember()}
 if(S.view==='edit'&&!S.edit)S.view='documents';
 const V={dashboard:vDash,documents:vDocs,edit:vEditor,doc:vDoc,parties:vParties,party:vParty,ledger:vLedger,reports:vReports,companies:vCompanies}[S.view]||vDash;
 return banner+V();
}
function vOnboard(){
 if(!S.me.write)return `<div class="card empty"><h2>You can’t open these books yet</h2><p>Ask the owner to share LedgerDesk with you as a Contributor (sales &amp; staff) or an Editor (accountant).</p></div>`;
 if(!S.me.admin)return `<div class="card empty"><h2>No company has been set up yet</h2><p>The owner or an Editor needs to add the first company. Once they do, you can start making invoices, quotations and bills here.</p></div>`;
 return `<div class="card" style="padding:clamp(22px,4vw,40px)"><div class="stack" style="max-width:640px">
 <h1>Welcome to LedgerDesk</h1><p class="mut">Set up your first company. Its name, GSTIN, address and bank details go on every invoice, quotation and bill you make.</p>
 <div class="grid2" style="margin:8px 0">
 <div class="box"><b>1 · Add a company</b><p class="small mut">GSTIN, state, bank and UPI. You can add more companies later.</p></div>
 <div class="box"><b>2 · Add customers</b><p class="small mut">Or add them while you make the first invoice.</p></div>
 <div class="box"><b>3 · Make an invoice</b><p class="small mut">GST is worked out for you. Download the PDF or send it on WhatsApp.</p></div></div>
 <div class="btns"><button class="btn pri" data-act="co-new">Add your company</button>${S.mode==='local'?'<label class="btn">Restore a backup<input type="file" id="restoreIn" accept="application/json,.json" hidden></label>':''}</div></div></div>`;
}
function docRow(d){
 const [l,cls]=status(d);
 return `<tr class="click" data-act="open" data-id="${esc(d.id)}"><td class="b nw">${esc(d.number)}</td><td class="nw">${esc(TYPE[d.type]?TYPE[d.type].label:d.type)}</td><td>${esc(d.party&&d.party.name||'—')}</td><td class="nw mut">${fdate(d.date)}</td><td class="r">${money(d.total)}</td><td><span class="pill ${cls}">${l}</span></td></tr>`;
}
function vDash(){
 const c=co(),D=cDocs().filter(posted),A=S.me.admin,t=today(),m=mkey(t),pm=shiftMonth(m,-1);
 const sales=D.filter(isSale),recv=sales.filter(d=>bal(d)>0.009),over=recv.filter(d=>d.due&&d.due<t);
 const pay=D.filter(d=>d.type==='purchase'&&bal(d)>0.009);
 const sm=sum(sales.filter(d=>mkey(d.date)===m),'total'),spm=sum(sales.filter(d=>mkey(d.date)===pm),'total');
 const ch=spm>0?Math.round((sm-spm)/spm*100):null;
 const ab=A?acctBal(c):[];const quotes=D.filter(d=>d.type==='quotation'&&status(d)[0]==='Sent');
 const months=[...Array(6)].map((_,i)=>shiftMonth(m,i-5));
 const series=months.map(k=>A?[sum(cPays().filter(p=>p.dir==='in'&&mkey(p.date)===k),'amount'),sum(cPays().filter(p=>p.dir==='out'&&mkey(p.date)===k),'amount')]:[sum(sales.filter(d=>mkey(d.date)===k),'total'),sum(D.filter(d=>d.type==='purchase'&&mkey(d.date)===k),'total')]);
 const mx=Math.max(1,...series.flat());const L=A?['Money In','Money Out']:['Sales','Purchases'];
 const recent=[...cDocs()].sort((a,b)=>(b.createdAt||0)-(a.createdAt||0)).slice(0,8);
 const overList=[...over].sort((a,b)=>a.due<b.due?-1:1).slice(0,5);
 const days=d=>Math.round((new Date(t)-new Date(d.due))/864e5);
 return `<div class="head"><div><h1>Dashboard</h1><p>${esc(c.name)} · ${fdate(t)}</p></div></div>
 <div class="row">
 <div class="card stat"><div class="k">To receive</div><div class="v">${money(sum(recv,bal))}</div><div class="s">${recv.length} open ${recv.length===1?'invoice':'invoices'}${over.length?` · <span class="badA">${over.length} overdue</span>`:''}</div></div>
 <div class="card stat"><div class="k">To pay</div><div class="v">${money(sum(pay,bal))}</div><div class="s">${pay.length} unpaid purchase ${pay.length===1?'bill':'bills'}</div></div>
 ${A?`<div class="card stat"><div class="k">Cash &amp; bank balance</div><div class="v">${money(sum(ab,'bal'))}</div><div class="s">${ab.map(a=>esc(a.name)).join(' · ')}</div></div>`:`<div class="card stat"><div class="k">Open quotations</div><div class="v">${money(sum(quotes,'total'))}</div><div class="s">${quotes.length} waiting for a reply</div></div>`}
 <div class="card stat"><div class="k">Sales this month</div><div class="v">${money(sm)}</div><div class="s">${ch===null?'First month with sales data':`<span class="${ch>=0?'inA':'outA'}">${ch>=0?'+':''}${ch}%</span> vs ${mlabel(pm).split(' ')[0]}`}</div></div>
 </div>
 ${S.me.write?`<div class="stack"><h2>Quick create</h2><div class="tiles">
 <button class="tile" data-act="new" data-type="invoice"><span class="ic c-acc">${ICON.inv}</span>New invoice</button>
 <button class="tile" data-act="new" data-type="quotation"><span class="ic c-acc">${ICON.qt}</span>New quotation</button>
 <button class="tile" data-act="new" data-type="bill"><span class="ic c-mut">${ICON.bill}</span>New bill</button>
 <button class="tile" data-act="new" data-type="purchase"><span class="ic c-mut">${ICON.buy}</span>Purchase bill</button>
 ${A?`<button class="tile" data-act="pay" data-dir="in"><span class="ic c-in">${ICON.in}</span>Money In</button><button class="tile" data-act="pay" data-dir="out"><span class="ic c-out">${ICON.out}</span>Money Out</button>`:''}
 </div></div>`:''}
 <div class="row top-al">
 <section class="card stack" style="flex:2 1 440px"><div class="row" style="justify-content:space-between;gap:10px"><div><h2>${L[0]} vs ${L[1]}</h2><p class="small mut">Last 6 months${A?' · from your Credit &amp; Debit book':''}</p></div>
 <div class="legend"><span><i style="background:var(--in)"></i>${L[0]}</span><span><i style="background:var(--out)"></i>${L[1]}</span></div></div>
 <div class="bars" role="img" aria-label="${L[0]} and ${L[1]} for the last six months">${months.map((k,i)=>`<div class="bar"><div class="pair"><div title="${L[0]} ${money(series[i][0])}" style="height:${(series[i][0]/mx*100).toFixed(1)}%;background:var(--in)"></div><div title="${L[1]} ${money(series[i][1])}" style="height:${(series[i][1]/mx*100).toFixed(1)}%;background:var(--out)"></div></div><span class="small ${k===m?'b':'mut'}">${mlabel(k).split(' ')[0]}</span></div>`).join('')}</div>
 <p class="small mut">This month: ${L[0]} ${money(series[5][0])} · ${L[1]} ${money(series[5][1])}</p></section>
 <section class="card stack" style="flex:1 1 300px"><div><h2>Payment reminders</h2><p class="small mut">${over.length?`${over.length} overdue · <span class="badA">${money(sum(over,bal))}</span>`:'Nothing overdue right now.'}</p></div>
 ${overList.map(d=>`<div class="row" style="gap:12px;align-items:center;flex-wrap:nowrap"><div class="av" style="background:var(--line2);color:var(--mut)" aria-hidden="true">${esc(initials(d.party&&d.party.name))}</div><div style="flex:1"><div class="b">${esc(d.party&&d.party.name||'—')}</div><div class="small badA" style="font-weight:500">${esc(d.number)} · ${days(d)} ${days(d)===1?'day':'days'} overdue</div></div><div class="r b">${money(bal(d))}</div><a class="btn sm" href="${esc(waLink(d.party&&d.party.phone,shareText(d,c)))}" target="_blank" rel="noopener">Remind</a></div>`).join('')}
 </section></div>
 <section class="card stack"><div class="row" style="justify-content:space-between;align-items:center"><h2>Recent documents</h2><a class="btn sm" href="#documents">See all</a></div>
 ${recent.length?`<div class="scroll"><table><thead><tr><th>Number</th><th>Type</th><th>Party</th><th>Date</th><th class="r">Amount</th><th>Status</th></tr></thead><tbody>${recent.map(docRow).join('')}</tbody></table></div>`:`<div class="empty"><h2>No documents yet</h2><p>Your first invoice is one click away.</p>${S.me.write?'<button class="btn pri" data-act="new" data-type="invoice">Make an invoice</button>':''}</div>`}</section>`;
}
function docRows(){
 const q=S.f.q.trim().toLowerCase();
 const L=cDocs().filter(d=>(S.f.dt==='all'||d.type===S.f.dt)&&(!q||[d.number,d.party&&d.party.name,d.total].join(' ').toLowerCase().includes(q))).sort((a,b)=>(b.date||'').localeCompare(a.date||'')||(b.createdAt||0)-(a.createdAt||0));
 if(!L.length)return `<tr><td colspan="9"><div class="empty"><p>${q?'Nothing matches that search.':'Nothing here yet.'}</p></div></td></tr>`;
 return L.map(d=>{const [l,cls]=status(d);return `<tr class="click" data-act="open" data-id="${esc(d.id)}"><td class="b nw">${esc(d.number)}</td><td class="nw">${esc(TYPE[d.type]?TYPE[d.type].label:'')}</td><td>${esc(d.party&&d.party.name||'—')}</td><td class="nw mut">${fdate(d.date)}</td><td class="nw mut">${d.due?fdate(d.due):'—'}</td><td class="r">${money(d.total)}</td><td class="r">${d.type==='quotation'?'—':money(bal(d))}</td><td><span class="pill ${cls}">${l}</span></td><td class="small mut nw">${esc(byWho(d))}</td></tr>`}).join('');
}
function vDocs(){
 const tabs=[['all','All'],['invoice','Invoices'],['quotation','Quotations'],['bill','Bills'],['purchase','Purchase bills']];
 return `<div class="head"><div><h1>Invoices, quotations &amp; bills</h1><p>Everything you’ve made for ${esc(co().name)}, newest first.</p></div>
 ${S.me.write?`<div class="btns"><button class="btn" data-act="new" data-type="bill">+ Bill</button><button class="btn" data-act="new" data-type="purchase">+ Purchase bill</button><button class="btn pri" data-act="new" data-type="invoice">+ Invoice</button></div>`:''}</div>
 <section class="card stack"><div class="row" style="justify-content:space-between;align-items:center">
 <div class="seg" role="group" aria-label="Document type">${tabs.map(t=>`<button type="button" data-act="f" data-k="dt" data-v="${t[0]}" aria-pressed="${S.f.dt===t[0]}">${t[1]}</button>`).join('')}</div>
 <label style="flex:0 1 300px"><span class="small mut" style="position:absolute;left:-9999px">Search</span><input id="docQ" type="search" data-f="q" placeholder="Search number, party, amount" value="${esc(S.f.q)}"></label></div>
 <div class="scroll"><table><thead><tr><th>Number</th><th>Type</th><th>Party</th><th>Date</th><th>Due / valid till</th><th class="r">Total</th><th class="r">Balance</th><th>Status</th><th>Made by</th></tr></thead><tbody id="docRows">${docRows()}</tbody></table></div></section>`;
}
function newDoc(type,preset){
 preset=preset||{};const c=co();const p=cParties().find(x=>x.id===preset.partyId);
 return {type,number:nextNo(type,c),date:today(),due:type==='bill'?today():addDays(today(),num(c.dueDays)||15),partyId:preset.partyId||'',pos:(p&&p.state)||c.state||'',
  lines:preset.lines||[{desc:'',hsn:'',qty:1,rate:'',gst:18}],discount:preset.discount||0,notes:preset.notes||'',terms:preset.terms??(type==='purchase'?'':c.terms||''),status:'draft',paid:0,paidNow:false,paidAcct:accts(c)[0]?accts(c)[0].name:'Bank',fromQuote:preset.fromQuote||''};
}
function known(){const k={};cDocs().forEach(d=>(d.lines||[]).forEach(l=>{if(l.desc)k[l.desc]={hsn:l.hsn||'',rate:l.rate,gst:l.gst}}));return k}
function vEditor(){
 const e=S.edit,c=co(),t=calc(e,c),T=TYPE[e.type],kind=T.kind;
 const ps=cParties().filter(p=>p.kind===kind).sort(byName),p=ps.find(x=>x.id===e.partyId);
 const kn=Object.keys(known()).slice(0,300);
 const tip=e.type==='quotation'?'When the customer says yes, open the quotation and press “Convert to invoice”. Every line, tax and term is copied across.':e.type==='bill'?'A simple bill without GST, for cash sales, small jobs, or companies that are not GST registered.':e.type==='purchase'?'Record a bill a vendor sent you. It shows in “To pay” until you record Money Out against it.':t.gst?'GST is split as CGST + SGST when the place of supply is your own state, and charged as IGST when it is another state.':'This company is not GST registered, so no GST is added.';
 return `<div class="head"><div><h1>${e.id?'Edit '+esc(e.number):'New '+docTitle(e,c).toLowerCase()}</h1><p>${esc(c.name)}</p></div>
 ${e.id?'':`<div class="seg" role="group" aria-label="Document type">${Object.keys(TYPE).map(k=>`<button type="button" data-act="etype" data-type="${k}" aria-pressed="${k===e.type}">${TYPE[k].label}</button>`).join('')}</div>`}</div>
 <div class="row top-al">
 <section class="card stack" style="flex:1 1 560px;gap:20px">
 <div class="row">
 <div class="box grow"><div class="lbl">${e.type==='purchase'?'TO (YOU)':'FROM'}</div><div class="b" style="margin-top:6px">${esc(c.name)}</div><div class="small mut">${c.gstRegistered&&c.gstin?'GSTIN '+esc(c.gstin)+'<br>':''}${stName(c.state)}</div></div>
 <div class="box dash grow stack" style="gap:8px"><label class="f">${T.party}<select data-e="partyId"><option value="">${e.type==='bill'?'Cash sale (no customer)':'Choose a '+kind+'…'}</option>${ps.map(x=>`<option value="${esc(x.id)}"${x.id===e.partyId?' selected':''}>${esc(x.name)}</option>`).join('')}</select></label>
 ${p?`<div class="small mut">${p.gstin?'GSTIN '+esc(p.gstin)+' · ':''}${stName(p.state)}${p.phone?' · '+esc(p.phone):''}</div>`:''}
 <div><button type="button" class="btn sm" data-act="party-new" data-kind="${kind}">+ New ${kind}</button></div></div></div>
 <div class="grid2">
 <label class="f">Number<input data-e="number" value="${esc(e.number)}"></label>
 <label class="f">Date<input type="date" data-e="date" value="${esc(e.date)}"></label>
 <label class="f">${T.due}<input type="date" data-e="due" value="${esc(e.due)}"></label>
 ${t.gst?`<label class="f">Place of supply<select data-e="pos">${stOpts(e.pos,'Choose state')}</select></label>`:''}</div>
 <div class="stack" style="gap:8px"><div class="row" style="justify-content:space-between;align-items:baseline"><h2>Items</h2><span class="small mut">Start typing to reuse an item you’ve billed before</span></div>
 <div class="scroll"><table class="lines"><thead><tr><th>#</th><th>Item or service</th><th style="width:96px">HSN/SAC</th><th style="width:80px">Qty</th><th style="width:110px">Rate ₹</th>${t.gst?'<th style="width:84px">GST</th>':''}<th class="r" style="width:110px">Amount</th><th></th></tr></thead><tbody>
 ${e.lines.map((l,i)=>`<tr><td class="mut">${i+1}</td><td><input data-l="${i}" data-k="desc" list="itemList" value="${esc(l.desc)}" placeholder="Item or service" aria-label="Item ${i+1}"></td><td><input data-l="${i}" data-k="hsn" value="${esc(l.hsn)}" aria-label="HSN or SAC ${i+1}"></td><td><input data-l="${i}" data-k="qty" inputmode="decimal" value="${esc(l.qty)}" aria-label="Quantity ${i+1}"></td><td><input data-l="${i}" data-k="rate" inputmode="decimal" value="${esc(l.rate)}" aria-label="Rate ${i+1}"></td>${t.gst?`<td><select data-l="${i}" data-k="gst" aria-label="GST rate ${i+1}">${[0,5,12,18,28].map(g=>`<option value="${g}"${num(l.gst)===g?' selected':''}>${g}%</option>`).join('')}</select></td>`:''}<td class="r b" data-amt="${i}"></td><td><button type="button" class="btn sm ghost" data-act="line-del" data-i="${i}" aria-label="Remove line ${i+1}"${e.lines.length<2?' disabled':''}>✕</button></td></tr>`).join('')}
 </tbody></table></div><div><button type="button" class="btn sm" data-act="line-add">+ Add line</button></div></div>
 <div class="row"><label class="f grow">Notes (printed on the PDF)<textarea data-e="notes" rows="3">${esc(e.notes)}</textarea></label><label class="f grow">Terms<textarea data-e="terms" rows="3">${esc(e.terms)}</textarea></label></div>
 </section>
 <aside class="stack side" style="gap:16px">
 <section class="card stack sum"><h2>Summary</h2>
 <div class="l"><span class="mut">Subtotal</span><span id="tSub" class="r"></span></div>
 <div class="l" style="align-items:center"><label for="disc" class="mut">Discount ₹</label><input id="disc" data-e="discount" inputmode="decimal" value="${esc(e.discount||'')}" placeholder="0" style="width:120px;text-align:right"></div>
 <div class="l" id="rC"><span class="mut">CGST</span><span id="tC" class="r"></span></div>
 <div class="l" id="rS"><span class="mut">SGST</span><span id="tS" class="r"></span></div>
 <div class="l" id="rI"><span class="mut">IGST</span><span id="tI" class="r"></span></div>
 <div class="l"><span class="mut">Round off</span><span id="tR" class="r"></span></div>
 <div class="l tot"><span class="b">Total</span><b id="tT"></b></div>
 <p class="small mut" id="tW"></p>
 ${S.me.admin&&e.type!=='quotation'&&!num(e.paid)?`<label class="check box"><input type="checkbox" data-e="paidNow"${e.paidNow?' checked':''}>${e.type==='purchase'?'Paid now — record Money Out':'Paid now — record Money In'}</label>
 <label class="f" id="paidAcctBox"${e.paidNow?'':' hidden'}>Into / from account<select data-e="paidAcct">${accts(c).map(a=>`<option${a.name===e.paidAcct?' selected':''}>${esc(a.name)}</option>`).join('')}</select></label>`:''}
 <button type="button" class="btn pri" data-act="save-doc" data-final="1">${e.type==='quotation'?'Save quotation':e.type==='purchase'?'Save purchase bill':'Save '+TYPE[e.type].label.toLowerCase()}</button>
 <div class="btns"><button type="button" class="btn" style="flex:1" data-act="save-doc">Save as draft</button><button type="button" class="btn ghost" style="flex:1" data-act="cancel-edit">Cancel</button></div>
 </section><div class="tip">${tip}</div></aside></div>
 <datalist id="itemList">${kn.map(k=>`<option value="${esc(k)}"></option>`).join('')}</datalist>`;
}
function updateTotals(){
 if(!S.edit)return;const t=calc(S.edit,co());const set=(id,v)=>{const el=document.getElementById(id);if(el)el.textContent=v};
 set('tSub',money(t.sub,true));set('tC',money(t.cgst,true));set('tS',money(t.sgst,true));set('tI',money(t.igst,true));set('tR',money(t.round,true));set('tT',money(t.total));set('tW',words(t.total));
 const sh=(id,on)=>{const el=document.getElementById(id);if(el)el.hidden=!on};sh('rC',t.gst&&!t.inter);sh('rS',t.gst&&!t.inter);sh('rI',t.gst&&t.inter);
 if(t.gst&&!t.inter){const g=t.hsn.length===1?t.hsn[0].rate/2:null;const lc=$('#rC .mut'),ls=$('#rS .mut');if(lc)lc.textContent=g!==null?`CGST ${g}%`:'CGST';if(ls)ls.textContent=g!==null?`SGST ${g}%`:'SGST'}
 if(t.gst&&t.inter){const li=$('#rI .mut');if(li)li.textContent=t.hsn.length===1?`IGST ${t.hsn[0].rate}%`:'IGST'}
 document.querySelectorAll('[data-amt]').forEach(el=>{const l=t.lines[+el.dataset.amt];el.textContent=l?money(l.amt,true):''});
}
function paperHTML(d,c){
 const t=calc(d,c),T=TYPE[d.type]||TYPE.invoice,b=bal(d),gst=t.gst;
 const head=okLogo(c.logo)?`<img class="pp-logo" src="${c.logo}" alt="">`:`<div class="pp-mark">${esc(initials(c.name))}</div>`;
 const pa=d.party||{};
 let qr='';
 if((d.type==='invoice'||d.type==='bill')&&b>0.009&&/^[\w.\-]{2,}@[\w.\-]{2,}$/.test(c.upi||'')&&window.qrcode){
  try{const q=qrcode(0,'M');q.addData(`upi://pay?pa=${encodeURIComponent(c.upi)}&pn=${encodeURIComponent(c.name)}&am=${b.toFixed(2)}&cu=INR&tn=${encodeURIComponent(d.number)}`);q.make();qr=q.createDataURL(4,0)}catch(e){qr=''}
 }
 const showPay=(d.type==='invoice'||d.type==='bill')&&(c.bankName||c.accNo||c.upi);
 return `<div class="pp-h"><div style="display:flex;gap:14px">${head}<div><div class="pp-name">${esc(c.name)}</div><div class="pp-g">${[esc(c.address),c.gstRegistered&&c.gstin?'GSTIN '+esc(c.gstin):'',esc([c.phone,c.email].filter(Boolean).join(' · '))].filter(Boolean).join('\n')}</div></div></div>
 <div><div class="pp-title">${esc(docTitle(d,c).toUpperCase())}</div><div class="pp-meta"><span>${d.type==='quotation'?'Quotation no.':'Number'}</span><b>${esc(d.number)}</b><span>Date</span><b>${fdate(d.date)}</b>${d.due&&d.type!=='bill'?`<span>${T.due}</span><b>${fdate(d.due)}</b>`:''}${gst&&d.pos?`<span>Place of supply</span><b>${esc(d.pos)} – ${stName(d.pos)}</b>`:''}</div>
 ${d.type!=='quotation'&&b<=0.009&&posted(d)?'<div style="text-align:right"><span class="pp-stamp">PAID</span></div>':''}</div></div>
 <div class="pp-two"><div class="pp-box"><div class="pp-lbl">${esc(T.party.toUpperCase())}</div><div style="margin-top:4px;font-size:14px;font-weight:700">${esc(pa.name||'Cash sale')}</div><div class="pp-g">${[esc(pa.address||''),pa.gstin?'GSTIN '+esc(pa.gstin):'',pa.state?stName(pa.state):''].filter(Boolean).join('\n')}</div></div>
 ${pa.phone||pa.email?`<div class="pp-box"><div class="pp-lbl">CONTACT</div><div class="pp-g" style="margin-top:4px">${esc([pa.phone,pa.email].filter(Boolean).join('\n'))}</div></div>`:''}</div>
 <table><thead><tr><th>#</th><th>ITEM &amp; DESCRIPTION</th><th>HSN/SAC</th><th class="r">QTY</th><th class="r">RATE ₹</th>${gst?'<th class="r">GST</th>':''}<th class="r">AMOUNT ₹</th></tr></thead><tbody>
 ${t.lines.map((l,i)=>`<tr><td style="color:#5B6678">${i+1}</td><td><b>${esc(l.desc)}</b></td><td>${esc(l.hsn||'')}</td><td class="r">${F2.format(l.qty).replace(/\.00$/,'')}</td><td class="r">${F2.format(l.rate)}</td>${gst?`<td class="r">${l.gst}%</td>`:''}<td class="r" style="font-weight:600">${F2.format(l.amt)}</td></tr>`).join('')}</tbody></table>
 <div style="display:flex;gap:28px;align-items:flex-start"><div style="flex:1;display:flex;flex-direction:column;gap:12px"><div><div class="pp-lbl">AMOUNT IN WORDS</div><div style="font-weight:600">${words(t.total)}</div></div>
 ${gst&&t.tax>0?`<table class="small-t"><thead><tr><th>HSN/SAC</th><th class="r">Taxable ₹</th>${t.inter?'<th class="r">IGST</th>':'<th class="r">CGST</th><th class="r">SGST</th>'}</tr></thead><tbody>${t.hsn.map(h=>`<tr><td>${esc(h.hsn)} @ ${h.rate}%</td><td class="r">${F2.format(h.taxable)}</td>${t.inter?`<td class="r">${F2.format(h.tax)}</td>`:`<td class="r">${F2.format(h.tax/2)}</td><td class="r">${F2.format(h.tax/2)}</td>`}</tr>`).join('')}</tbody></table>`:''}</div>
 <div class="pp-tot"><div><span>Subtotal</span><b>${money(t.sub,true)}</b></div>${t.disc?`<div><span>Discount</span><b>−${money(t.disc,true)}</b></div>`:''}${gst?(t.inter?`<div><span>IGST</span><b>${money(t.igst,true)}</b></div>`:`<div><span>CGST</span><b>${money(t.cgst,true)}</b></div><div><span>SGST</span><b>${money(t.sgst,true)}</b></div>`):''}${t.round?`<div><span>Round off</span><b>${money(t.round,true)}</b></div>`:''}
 <div class="pp-grand"><b style="font:600 13px Inter,sans-serif">Total</b><b>${money(t.total,true)}</b></div>
 ${d.type!=='quotation'&&num(d.paid)>0?`<div><span>Received</span><b>${money(d.paid,true)}</b></div><div><b>Balance due</b><b>${money(Math.max(b,0),true)}</b></div>`:''}</div></div>
 ${showPay?`<div class="pp-pay"><div style="flex:1"><div class="pp-lbl">PAY BY BANK TRANSFER</div><div class="pp-kv">${c.bankName?`<span>Bank</span><b>${esc(c.bankName)}</b>`:''}${c.accName?`<span>A/c name</span><b>${esc(c.accName)}</b>`:''}${c.accNo?`<span>A/c no.</span><b>${esc(c.accNo)}</b>`:''}${c.ifsc?`<span>IFSC</span><b>${esc(c.ifsc)}</b>`:''}</div></div>
 ${c.upi?`<div style="display:flex;align-items:center;gap:12px"><div style="text-align:right"><div class="pp-lbl">${qr?'OR SCAN TO PAY':'UPI'}</div><div style="font-weight:600">${esc(c.upi)}</div><div style="color:#5B6678">GPay · PhonePe · Paytm</div></div>${qr?`<img class="pp-qr" src="${qr}" alt="UPI QR code">`:''}</div>`:''}</div>`:''}
 <div style="display:flex;gap:24px;align-items:flex-end"><div style="flex:1">${d.notes?`<div class="pp-lbl">NOTES</div><div class="pp-g" style="margin-bottom:8px">${esc(d.notes)}</div>`:''}${d.terms?`<div class="pp-lbl">TERMS</div><div class="pp-g">${esc(d.terms)}</div>`:''}</div>
 <div style="width:220px;text-align:center"><div style="font-weight:600">For ${esc(c.name)}</div><div style="height:44px"></div><div style="border-top:1px solid #9AA5B5;padding-top:4px;color:#5B6678">Authorised signatory</div></div></div>
 <div class="pp-foot"><span>This is a computer-generated ${esc(docTitle(d,c).toLowerCase())}.</span><span>Made with LedgerDesk</span></div>`;
}
function vDoc(){
 const d=cDocs().find(x=>x.id===S.docId),c=co();
 if(!d)return `<div class="card empty"><h2>This document isn’t here</h2><p>It may have been deleted, or it belongs to another company.</p><a class="btn" href="#documents">Back to the list</a></div>`;
 const [l,cls]=status(d),A=S.me.admin,W=S.me.write,b=bal(d);
 const pays=S.pays.filter(p=>p.docId===d.id).sort((a,b2)=>(a.date||'').localeCompare(b2.date||''));
 const canPay=A&&posted(d)&&d.type!=='quotation'&&b>0.009;
 const src=d.fromQuote&&S.docs.find(x=>x.id===d.fromQuote),conv=d.convertedTo&&S.docs.find(x=>x.id===d.convertedTo);
 return `<div class="head"><div><h1>${esc(docTitle(d,c))} ${esc(d.number)} <span class="pill ${cls}" style="vertical-align:middle">${l}</span></h1><p>${esc(d.party&&d.party.name||'Cash sale')} · ${money(d.total,true)}${d.type!=='quotation'&&posted(d)?` · balance ${money(Math.max(b,0),true)}`:''}${byWho(d)!=='—'?' · made by '+esc(byWho(d)):''}</p></div>
 <div class="btns"><a class="btn" href="#documents">Back</a>${W&&d.status!=='cancelled'?'<button class="btn" data-act="edit">Edit</button>':''}<button class="btn pri" data-act="pdf">Download PDF</button></div></div>
 <div class="row top-al"><section class="card stack" style="flex:1 1 100%">
 <div class="btns">
 <a class="btn" href="${esc(waLink(d.party&&d.party.phone,shareText(d,c)))}" target="_blank" rel="noopener">Send on WhatsApp</a>
 <button class="btn" data-act="copy">Copy message</button>
 ${canPay?`<button class="btn ${d.type==='purchase'?'out':'in'}" data-act="pay" data-dir="${d.type==='purchase'?'out':'in'}" data-doc="${esc(d.id)}">${d.type==='purchase'?'Record payment out':'Record payment received'}</button>`:''}
 ${W&&d.type==='quotation'&&d.status!=='accepted'&&posted(d)?'<button class="btn pri" data-act="convert">Convert to invoice</button>':''}
 ${W&&d.type==='quotation'&&d.status==='sent'?'<button class="btn" data-act="qstat" data-v="declined">Mark declined</button>':''}
 ${W&&d.status==='draft'?'<button class="btn" data-act="finalise">Finalise</button>':''}
 ${W?'<button class="btn" data-act="dup">Duplicate</button>':''}
 ${A&&posted(d)&&!num(d.paid)?'<button class="btn bad" data-act="cancel-doc">Cancel document</button>':''}
 ${W&&(d.status==='draft'||A)&&!num(d.paid)?'<button class="btn bad" data-act="del-doc">Delete</button>':''}
 </div>
 <p class="small mut">WhatsApp opens with a ready message. Download the PDF first, then attach it in the chat.${src?` Made from quotation ${esc(src.number)}.`:''}${conv?` Converted to invoice ${esc(conv.number)}.`:''}</p>
 ${A&&pays.length?`<div class="scroll"><table><thead><tr><th>Payment date</th><th>Account</th><th>Mode</th><th class="r">Amount</th></tr></thead><tbody>${pays.map(p=>`<tr><td>${fdate(p.date)}</td><td>${esc(p.account)}</td><td>${esc(p.mode)}</td><td class="r ${p.dir==='in'?'inA':'outA'}">${money(p.amount,true)}</td></tr>`).join('')}</tbody></table></div>`:''}
 </section></div>
 <div class="paperbox"><div class="paper" id="paper" style="--pc:${hex(c.color)}">${paperHTML(d,c)}</div></div>`;
}
function partyRows(){
 const q=S.f.pq.trim().toLowerCase();
 const L=cParties().filter(p=>p.kind===S.f.pk&&(!q||[p.name,p.gstin,p.phone].join(' ').toLowerCase().includes(q))).sort(byName);
 if(!L.length)return `<tr><td colspan="5"><div class="empty"><p>${q?'Nothing matches that search.':`No ${S.f.pk==='customer'?'customers':'vendors'} yet.`}</p></div></td></tr>`;
 return L.map(p=>{const b=partyBal(p);return `<tr class="click" data-act="party" data-id="${esc(p.id)}"><td><div class="b">${esc(p.name)}</div><div class="small mut">${p.gstin?'GSTIN '+esc(p.gstin):'No GSTIN'}</div></td><td>${stName(p.state)}</td><td class="nw">${esc(p.phone||'—')}</td><td class="r ${b>0.009?(p.kind==='vendor'?'outA':'inA'):''}">${money(Math.abs(b))}${b>0.009?(p.kind==='vendor'?' you owe':' due'):b<-0.009?' advance':''}</td></tr>`}).join('');
}
function vParties(){
 return `<div class="head"><div><h1>Customers &amp; vendors</h1><p>Everyone you bill or buy from, with what’s still due.</p></div>${S.me.write?`<button class="btn pri" data-act="party-new" data-kind="${S.f.pk}">+ Add ${S.f.pk}</button>`:''}</div>
 <section class="card stack"><div class="row" style="justify-content:space-between;align-items:center"><div class="seg" role="group" aria-label="Party type"><button type="button" data-act="f" data-k="pk" data-v="customer" aria-pressed="${S.f.pk==='customer'}">Customers</button><button type="button" data-act="f" data-k="pk" data-v="vendor" aria-pressed="${S.f.pk==='vendor'}">Vendors</button></div>
 <label style="flex:0 1 300px"><span style="position:absolute;left:-9999px">Search</span><input id="partyQ" type="search" data-f="pq" placeholder="Search name, GSTIN, phone" value="${esc(S.f.pq)}"></label></div>
 <div class="scroll"><table><thead><tr><th>Name</th><th>State</th><th>Phone</th><th class="r">Balance</th></tr></thead><tbody id="partyRows">${partyRows()}</tbody></table></div></section>`;
}
function vParty(){
 const p=cParties().find(x=>x.id===S.partyId),c=co();
 if(!p)return `<div class="card empty"><h2>This party isn’t here</h2><a class="btn" href="#parties">Back</a></div>`;
 const V=p.kind==='vendor',A=S.me.admin;
 const E=[];
 cDocs().filter(d=>d.partyId===p.id&&posted(d)&&(V?d.type==='purchase':isSale(d))).forEach(d=>{
  E.push({date:d.date,at:d.createdAt||0,txt:`${TYPE[d.type].label} ${d.number}`,id:d.id,dr:V?0:num(d.total),cr:V?num(d.total):0});
  if(!A&&num(d.paid)>0)E.push({date:d.date,at:(d.createdAt||0)+1,txt:`Paid against ${d.number}`,dr:V?num(d.paid):0,cr:V?0:num(d.paid)});
 });
 if(A)cPays().filter(x=>x.partyId===p.id).forEach(x=>E.push({date:x.date,at:x.createdAt||0,txt:(x.dir==='in'?'Received':'Paid')+(x.docNo?` against ${x.docNo}`:x.category?` · ${x.category}`:'')+` · ${x.mode||x.account}`,dr:x.dir==='out'?num(x.amount):0,cr:x.dir==='in'?num(x.amount):0}));
 E.sort((a,b)=>(a.date||'').localeCompare(b.date||'')||a.at-b.at);
 let run=0;const rows=E.map(e=>{run=r2(run+e.dr-e.cr);return `<tr${e.id?` class="click" data-act="open" data-id="${esc(e.id)}"`:''}><td class="nw mut">${fdate(e.date)}</td><td>${esc(e.txt)}</td><td class="r">${e.dr?money(e.dr,true):''}</td><td class="r">${e.cr?money(e.cr,true):''}</td><td class="r b">${money(Math.abs(run),true)} ${run>0.009?'Dr':run<-0.009?'Cr':''}</td></tr>`}).join('');
 const b=partyBal(p);
 return `<div class="head"><div><h1>${esc(p.name)}</h1><p>${V?'Vendor':'Customer'} · ${p.gstin?'GSTIN '+esc(p.gstin)+' · ':''}${stName(p.state)}${p.phone?' · '+esc(p.phone):''}${p.email?' · '+esc(p.email):''}</p></div>
 <div class="btns"><a class="btn" href="#parties">Back</a>${S.me.write?`<button class="btn" data-act="party-edit" data-id="${esc(p.id)}">Edit</button><button class="btn pri" data-act="new" data-type="${V?'purchase':'invoice'}" data-party="${esc(p.id)}">${V?'+ Purchase bill':'+ Invoice'}</button>`:''}${A?`<button class="btn ${V?'out':'in'}" data-act="pay" data-dir="${V?'out':'in'}" data-party="${esc(p.id)}">${V?'Money Out':'Money In'}</button>`:''}</div></div>
 <div class="row"><div class="card stat"><div class="k">${V?'You owe them':'They owe you'}</div><div class="v ${b>0.009?(V?'outA':'inA'):''}">${money(Math.max(b,0),true)}</div><div class="s">${b<-0.009?`Advance of ${money(-b,true)} held`:'From posted documents and payments'}</div></div>
 <div class="card stat"><div class="k">How to read this</div><p class="small mut" style="margin-top:6px">${V?'Their bill is a Credit (you owe them). Your payment to them is a Debit.':'Your invoice is a Debit (they owe you). Their payment is a Credit.'} The balance column shows Dr when they owe you and Cr when you owe them.</p></div></div>
 <section class="card stack"><h2>Statement</h2>${E.length?`<div class="scroll"><table><thead><tr><th>Date</th><th>Particulars</th><th class="r">Debit</th><th class="r">Credit</th><th class="r">Balance</th></tr></thead><tbody>${rows}</tbody></table></div>`:'<div class="empty"><p>No entries yet.</p></div>'}</section>`;
}
function vLedger(){
 if(!S.me.admin)return `<div class="head"><div><h1>Credit &amp; Debit</h1></div></div><div class="card empty"><h2>Only the owner and Editors can see this book</h2><p>Credit &amp; Debit holds your bank and cash balances, so it’s kept for the owner and Editors (your accountant). You can still make invoices, quotations and bills.</p></div>`;
 const c=co(),AC=accts(c),k=S.f.month,acct=S.f.acct;
 const P=cPays().filter(p=>acct==='all'||p.account===acct).sort((a,b)=>(a.date||'').localeCompare(b.date||'')||(a.createdAt||0)-(b.createdAt||0));
 const open0=sum(AC.filter(a=>acct==='all'||a.name===acct),'opening');
 const opening=r2(open0+P.filter(p=>(p.date||'')<k+'-01').reduce((s,p)=>s+(p.dir==='in'?1:-1)*num(p.amount),0));
 const M=P.filter(p=>mkey(p.date)===k),tin=sum(M.filter(p=>p.dir==='in'),'amount'),tout=sum(M.filter(p=>p.dir==='out'),'amount');
 let run=opening;const rowsAll=M.map(p=>{run=r2(run+(p.dir==='in'?1:-1)*num(p.amount));return {p,run}});
 const vis=rowsAll.filter(x=>S.f.led==='all'||x.p.dir===S.f.led);
 const ab=acctBal(c);
 const custs=cParties().filter(p=>p.kind==='customer').map(p=>({p,b:partyBal(p)})).filter(x=>x.b>0.009).sort((a,b)=>b.b-a.b).slice(0,5);
 const vends=cParties().filter(p=>p.kind==='vendor').map(p=>({p,b:partyBal(p)})).filter(x=>x.b>0.009).sort((a,b)=>b.b-a.b).slice(0,5);
 return `<div class="head"><div><h1>Credit &amp; Debit</h1><p>Cash &amp; bank book · every rupee in and out, with a running balance</p></div><div class="btns"><button class="btn" data-act="csv-cash">Export CSV</button><button class="btn in" data-act="pay" data-dir="in">Money In</button><button class="btn out" data-act="pay" data-dir="out">Money Out</button></div></div>
 <div class="row">${ab.map(a=>`<div class="card stat"><div class="k">${esc(a.name)}</div><div class="v">${money(a.bal)}</div><div class="s">Balance today</div></div>`).join('')}${S.me.admin?'<button class="btn" data-act="co-edit" style="flex:0 1 180px;min-height:96px;border-style:dashed;white-space:normal;text-align:center">Edit accounts &amp; opening balances</button>':''}</div>
 <div class="strip"><div><small>Opening · 1 ${mlabel(k)}</small><b>${money(opening)}</b></div><div><small>Debit · Money In</small><b style="color:#6EE7B7">+ ${money(tin)}</b></div><div><small>Credit · Money Out</small><b style="color:#FDBA74">− ${money(tout)}</b></div><div><small>Closing</small><b>${money(r2(opening+tin-tout))}</b></div></div>
 <div class="row top-al"><section class="card stack" style="flex:3 1 600px">
 <div class="row" style="justify-content:space-between;align-items:center"><div class="seg" role="group" aria-label="Show entries">${[['all','All entries'],['in','Money In'],['out','Money Out']].map(t=>`<button type="button" data-act="f" data-k="led" data-v="${t[0]}" aria-pressed="${S.f.led===t[0]}">${t[1]}</button>`).join('')}</div>
 <div class="btns"><label><span style="position:absolute;left:-9999px">Month</span><input type="month" data-f="month" value="${esc(k)}" style="width:170px"></label><label><span style="position:absolute;left:-9999px">Account</span><select data-f="acct" style="width:170px"><option value="all">All accounts</option>${AC.map(a=>`<option${a.name===acct?' selected':''}>${esc(a.name)}</option>`).join('')}</select></label></div></div>
 ${vis.length?`<div class="scroll"><table><thead><tr><th>Date</th><th>Particulars</th><th>Account · mode</th><th class="r">Debit · in</th><th class="r">Credit · out</th><th class="r">Balance</th><th></th></tr></thead><tbody>
 ${vis.map(({p,run})=>`<tr><td class="nw mut">${fdate(p.date)}</td><td><div class="b">${esc(p.partyName||p.category||(p.dir==='in'?'Money in':'Money out'))}</div><div class="small mut">${esc([p.docNo?'Against '+p.docNo:p.partyName&&p.category?p.category:'',p.note].filter(Boolean).join(' · '))}</div></td><td class="small">${esc(p.account)}${p.mode&&p.mode!==p.account?' · '+esc(p.mode):''}</td><td class="r inA">${p.dir==='in'?'+ '+money(p.amount,true):''}</td><td class="r outA">${p.dir==='out'?'− '+money(p.amount,true):''}</td><td class="r">${money(run,true)}</td><td><button class="btn sm ghost" data-act="del-pay" data-id="${esc(p.id)}" aria-label="Delete this entry">✕</button></td></tr>`).join('')}
 </tbody></table></div>`:`<div class="empty"><p>No entries in ${mlabel(k)}${S.f.led!=='all'?' for this filter':''}.</p><p class="small">Press Money In when a customer pays you, and Money Out when you pay a vendor or an expense.</p></div>`}
 </section>
 <aside class="stack" style="flex:1 1 280px;gap:16px"><section class="card stack" style="gap:10px"><h2>Party balances</h2>
 <div class="lbl" style="color:var(--in)">THEY OWE YOU · Dr</div>${custs.length?custs.map(x=>`<button class="row" data-act="party" data-id="${esc(x.p.id)}" style="justify-content:space-between;border:0;background:none;padding:4px 0;cursor:pointer;text-align:left;flex-wrap:nowrap"><span>${esc(x.p.name)}</span><b class="nw">${money(x.b)}</b></button>`).join(''):'<p class="small mut">Nobody owes you right now.</p>'}
 <div class="lbl" style="color:var(--out);margin-top:6px">YOU OWE THEM · Cr</div>${vends.length?vends.map(x=>`<button class="row" data-act="party" data-id="${esc(x.p.id)}" style="justify-content:space-between;border:0;background:none;padding:4px 0;cursor:pointer;text-align:left;flex-wrap:nowrap"><span>${esc(x.p.name)}</span><b class="nw">${money(x.b)}</b></button>`).join(''):'<p class="small mut">You don’t owe any vendor right now.</p>'}</section>
 <div class="tip"><b>How Credit &amp; Debit works here.</b> In the cash &amp; bank book, money coming in is a Debit and money going out is a Credit. In a customer’s statement, your invoice is a Debit and their payment is a Credit. You only press Money In or Money Out; LedgerDesk posts both sides.</div></aside></div>`;
}
function gstSum(L){return {n:L.length,taxable:sum(L,'taxable'),cgst:sum(L,'cgst'),sgst:sum(L,'sgst'),igst:sum(L,'igst'),total:sum(L,'total')}}
function vReports(){
 const k=S.f.rep,D=cDocs().filter(d=>posted(d)&&mkey(d.date)===k);
 const s=gstSum(D.filter(isSale)),p=gstSum(D.filter(d=>d.type==='purchase'));
 const net={c:r2(s.cgst-p.cgst),s:r2(s.sgst-p.sgst),i:r2(s.igst-p.igst)};const tot=r2(net.c+net.s+net.i);
 const byP={};D.filter(isSale).forEach(d=>{const n=d.party&&d.party.name||'Cash sale';byP[n]=(byP[n]||0)+num(d.total)});
 const top=Object.entries(byP).sort((a,b)=>b[1]-a[1]).slice(0,6);
 const blk=(t,x)=>`<section class="card stack grow" style="flex:1 1 300px"><h2>${t}</h2><table><tbody><tr><td class="mut">Documents</td><td class="r">${x.n}</td></tr><tr><td class="mut">Taxable value</td><td class="r">${money(x.taxable,true)}</td></tr><tr><td class="mut">CGST</td><td class="r">${money(x.cgst,true)}</td></tr><tr><td class="mut">SGST</td><td class="r">${money(x.sgst,true)}</td></tr><tr><td class="mut">IGST</td><td class="r">${money(x.igst,true)}</td></tr><tr><td class="b">Total</td><td class="r b">${money(x.total,true)}</td></tr></tbody></table></section>`;
 return `<div class="head"><div><h1>Reports &amp; GST</h1><p>${esc(co().name)} · ${mlabel(k)}</p></div><div class="btns"><label><span style="position:absolute;left:-9999px">Month</span><input type="month" data-f="rep" value="${esc(k)}" style="width:180px"></label><button class="btn" data-act="csv-sales">Sales register CSV</button><button class="btn" data-act="csv-purch">Purchase register CSV</button></div></div>
 <div class="row">${blk('Sales (invoices &amp; bills)',s)}${blk('Purchases',p)}
 <section class="card stack" style="flex:1 1 300px"><h2>GST to pay this month</h2><table><tbody><tr><td class="mut">CGST (output − input)</td><td class="r">${money(net.c,true)}</td></tr><tr><td class="mut">SGST (output − input)</td><td class="r">${money(net.s,true)}</td></tr><tr><td class="mut">IGST (output − input)</td><td class="r">${money(net.i,true)}</td></tr><tr><td class="b">${tot>=0?'Net GST payable':'Input credit left over'}</td><td class="r b ${tot>=0?'outA':'inA'}">${money(Math.abs(tot),true)}</td></tr></tbody></table>
 <p class="small mut">A simple estimate from the documents in LedgerDesk. It doesn’t apply the official order for using input credit across heads, so check with your CA before you file GSTR-1 or GSTR-3B.</p></section></div>
 <section class="card stack"><h2>Top customers in ${mlabel(k)}</h2>${top.length?`<table><tbody>${top.map(([n,v])=>`<tr><td>${esc(n)}</td><td class="r b">${money(v,true)}</td></tr>`).join('')}</tbody></table>`:'<p class="mut">No sales this month yet.</p>'}</section>`;
}
function vCompanies(){
 const A=S.me.admin;
 const card=c=>{const D=S.docs.filter(d=>d.companyId===c.id&&posted(d));const rv=sum(D.filter(d=>isSale(d)&&bal(d)>0),bal),py=sum(D.filter(d=>d.type==='purchase'&&bal(d)>0),bal);const cur=c.id===S.cid;
  return `<article class="card co-card${cur?' cur':''}"><div class="row" style="gap:12px;align-items:center;flex-wrap:nowrap">${okLogo(c.logo)?`<div class="logo"><img src="${c.logo}" alt=""></div>`:`<div class="logo" style="background:${hex(c.color)}">${esc(initials(c.name))}</div>`}<div style="flex:1"><h2>${esc(c.name)}</h2><div class="small mut">${stName(c.state)}</div></div></div>
  <div class="small mut">${c.gstRegistered&&c.gstin?'GSTIN '+esc(c.gstin):'Not GST registered'}<br>${S.docs.filter(d=>d.companyId===c.id).length} documents</div>
  <div class="row" style="gap:8px"><div class="box grow" style="padding:10px"><div class="small mut">To receive</div><div class="b inA">${money(rv)}</div></div><div class="box grow" style="padding:10px"><div class="small mut">To pay</div><div class="b outA">${money(py)}</div></div></div>
  <div class="btns">${cur?'<span class="pill p-sent" style="align-self:center">Current</span>':`<button class="btn sm" data-act="co-switch" data-id="${esc(c.id)}">Switch to this</button>`}${A?`<button class="btn sm" data-act="co-edit" data-id="${esc(c.id)}">Edit details</button>`:''}</div></article>`};
 return `<div class="head"><div><h1>Companies &amp; team</h1><p>One login, many businesses. Each keeps its own GSTIN, logo, numbering, bank accounts and books.</p></div>${A?'<button class="btn pri" data-act="co-new">+ Add company</button>':''}</div>
 <div class="cardgrid">${[...S.companies].sort(byName).map(card).join('')}</div>
 ${vTeam()}`;
}
function vTeam(){
 const roles=`<div class="scroll"><table><thead><tr><th>Role</th><th>Give it to</th><th>Can do</th></tr></thead><tbody>
 <tr><td class="b">Owner</td><td>You (the email in config.js and firestore.rules)</td><td>Everything, including adding and removing team members.</td></tr>
 <tr><td class="b">Editor</td><td>Your accountant or partner</td><td>Everything with the books: Credit &amp; Debit, bank balances, company settings and reports.</td></tr>
 <tr><td class="b">Contributor</td><td>Sales staff and team</td><td>Make and send invoices, quotations, bills and purchase bills; add customers and vendors. They can’t see Credit &amp; Debit or bank balances, or change company settings.</td></tr></tbody></table></div>`;
 if(S.mode==='local')return `<section class="card stack"><h2>Team &amp; backups</h2><p class="mut">LedgerDesk is in <b>local mode</b>: everything is saved in this browser only, with no sign-in. To share it with your team and keep it safe online, connect Firebase (README.md, step 3).</p>${roles}<div class="btns"><button class="btn" data-act="backup">Download backup</button><label class="btn">Restore backup<input type="file" id="restoreIn" accept="application/json,.json" hidden></label></div></section>`;
 const M=[...S.members].sort((a,b)=>String(a.id).localeCompare(String(b.id)));
 return `<section class="card stack"><h2>Team &amp; who can do what</h2><p class="mut">You’re signed in as <b>${esc(S.me.email||S.me.name)}</b> · ${esc(role())}.</p>${roles}
 ${S.me.owner?`<div class="row" style="align-items:flex-end"><label class="f grow">Their Google email<input id="tmEmail" type="email" placeholder="name@gmail.com"></label><label class="f" style="flex:0 1 200px">Role<select id="tmRole"><option value="contributor">Contributor</option><option value="editor">Editor</option></select></label><button type="button" class="btn pri" data-act="tm-add">Add to team</button></div><p class="small mut">They open this website, press Sign in with Google and pick that email.</p>`:''}
 ${S.me.admin?(M.length?`<div class="scroll"><table><thead><tr><th>Email</th><th>Role</th><th></th></tr></thead><tbody>${M.map(m=>`<tr><td>${esc(m.id)}</td><td>${m.role==='editor'?'Editor':'Contributor'}</td><td class="r">${S.me.owner?`<button class="btn sm ghost bad" data-act="tm-del" data-id="${esc(m.id)}">Remove</button>`:''}</td></tr>`).join('')}</tbody></table></div>`:'<p class="small mut">No team members added yet.</p>'):''}
 ${S.me.admin?'<div class="btns"><button class="btn" data-act="backup">Download backup</button></div>':''}</section>`;
}

/* ---------- modals ---------- */
let MS=null;
function openModal(title,html,submit,opts){
 MS={submit,data:opts||{}};const f=$('#mForm');
 f.innerHTML=`<div class="mh"><h2 id="mTitle" style="font:600 20px 'Space Grotesk',sans-serif">${title}</h2><button type="button" class="btn sm ghost" data-act="m-close" aria-label="Close">✕</button></div>${html}`;
 $('#modal').hidden=false;const first=f.querySelector('input:not([type=hidden]),select,textarea');if(first)setTimeout(()=>first.focus(),30);
}
function closeModal(){$('#modal').hidden=true;$('#mForm').innerHTML='';MS=null}
function confirmBox(title,text,yes,fn){openModal(esc(title),`<p>${esc(text)}</p><div class="btns" style="justify-content:flex-end"><button type="button" class="btn" data-act="m-close">Keep it</button><button class="btn pri" type="submit">${esc(yes)}</button></div>`,async()=>{await fn();closeModal()})}
function coForm(c){
 c=c||{gstRegistered:true,state:'',accounts:[{name:'Bank',opening:0},{name:'Cash',opening:0},{name:'UPI',opening:0}],prefixes:{invoice:'INV-',quotation:'QT-',bill:'BL-',purchase:'PB-'},color:'#0F1B2D',dueDays:15};
 const AC=accts(c).concat([{name:'',opening:''}]).slice(0,5);const pf=c.prefixes||{};
 return `<div class="grid2"><label class="f" style="grid-column:1/-1">Company name *<input name="name" required value="${esc(c.name)}" placeholder="As it should appear on invoices"></label>
 <label class="check" style="grid-column:1/-1"><input type="checkbox" name="gstRegistered"${c.gstRegistered?' checked':''}>GST registered (adds GST to invoices and quotations)</label>
 <label class="f">GSTIN<input name="gstin" value="${esc(c.gstin)}" placeholder="27ABCDE1234F1Z5" style="text-transform:uppercase"></label>
 <label class="f">State *<select name="state" required>${stOpts(c.state,'Choose state')}</select></label>
 <label class="f" style="grid-column:1/-1">Address<textarea name="address" rows="2" placeholder="Street, city, PIN">${esc(c.address)}</textarea></label>
 <label class="f">Phone<input name="phone" value="${esc(c.phone)}" inputmode="tel"></label><label class="f">Email<input name="email" type="email" value="${esc(c.email)}"></label></div>
 <h3 style="font-size:15px">Getting paid</h3><div class="grid2">
 <label class="f">Bank name<input name="bankName" value="${esc(c.bankName)}"></label><label class="f">Account name<input name="accName" value="${esc(c.accName)}"></label>
 <label class="f">Account number<input name="accNo" value="${esc(c.accNo)}" inputmode="numeric"></label><label class="f">IFSC<input name="ifsc" value="${esc(c.ifsc)}" style="text-transform:uppercase"></label>
 <label class="f" style="grid-column:1/-1">UPI ID (puts a pay-by-UPI QR code on invoices)<input name="upi" value="${esc(c.upi)}" placeholder="yourname@bank"></label></div>
 <h3 style="font-size:15px">Cash &amp; bank accounts</h3><p class="small mut" style="margin-top:-8px">Opening balance is what each account held when you started using LedgerDesk.</p>
 ${AC.map((a,i)=>`<div class="row" style="gap:10px"><label class="f grow">Account ${i+1}<input name="acN${i}" value="${esc(a.name)}" placeholder="${i===AC.length-1?'Add another (optional)':''}"></label><label class="f" style="flex:0 1 180px">Opening ₹<input name="acO${i}" inputmode="decimal" value="${esc(a.opening)}"></label></div>`).join('')}
 <h3 style="font-size:15px">Numbering &amp; look</h3><div class="grid2">
 ${Object.keys(TYPE).map(k=>`<label class="f">${TYPE[k].label} prefix<input name="pf_${k}" value="${esc(pf[k]??TYPE[k].pre)}"></label>`).join('')}
 <label class="f">Payment due after (days)<input name="dueDays" inputmode="numeric" value="${esc(c.dueDays??15)}"></label>
 <label class="f">Brand colour<input type="color" name="color" value="${hex(c.color)}" style="width:100%;height:44px;border:1px solid var(--line);border-radius:10px;background:var(--card)"></label>
 <label class="f" style="grid-column:1/-1">Logo (PNG or JPG, shown on PDFs)<input type="file" id="logoIn" accept="image/png,image/jpeg,image/webp"></label>
 <div id="logoPrev" style="grid-column:1/-1" class="row">${okLogo(c.logo)?`<img src="${c.logo}" alt="Current logo" style="max-height:56px;max-width:160px;object-fit:contain;background:#fff;border-radius:8px;padding:4px"><button type="button" class="btn sm ghost" data-act="logo-clear">Remove logo</button>`:''}</div>
 <label class="f" style="grid-column:1/-1">Default terms (printed on invoices)<textarea name="terms" rows="3">${esc(c.terms)}</textarea></label></div>
 <div class="btns" style="justify-content:flex-end"><button type="button" class="btn" data-act="m-close">Cancel</button><button class="btn pri" type="submit">Save company</button></div>`;
}
function openCo(id){
 const c=id?S.companies.find(x=>x.id===id):null;
 openModal(c?'Edit company':'Add a company',coForm(c),async fd=>{
  const name=String(fd.get('name')||'').trim(),state=fd.get('state')||'',gstin=String(fd.get('gstin')||'').trim().toUpperCase(),reg=!!fd.get('gstRegistered');
  if(!name)return toast('Give the company a name.');if(!state)return toast('Choose the company’s state.');
  if(gstin&&!GSTIN_RE.test(gstin))return toast('That GSTIN doesn’t look right. It has 15 characters, like 27ABCDE1234F1Z5.');
  if(gstin&&gstin.slice(0,2)!==state)return toast(`This GSTIN is from state ${gstin.slice(0,2)}, but the company state is ${state}.`);
  const accounts=[];for(let i=0;i<5;i++){const n=String(fd.get('acN'+i)||'').trim();if(n)accounts.push({name:n.slice(0,40),opening:r2(num(fd.get('acO'+i)))})}
  if(!accounts.length)accounts.push({name:'Bank',opening:0});
  const prefixes={};Object.keys(TYPE).forEach(k=>prefixes[k]=String(fd.get('pf_'+k)??'').trim().slice(0,12));
  const logo=MS.data.logo!==undefined?MS.data.logo:(c&&c.logo)||'';
  const bodyC={name,gstRegistered:reg,gstin,state,address:String(fd.get('address')||'').trim(),phone:String(fd.get('phone')||'').trim(),email:String(fd.get('email')||'').trim(),bankName:String(fd.get('bankName')||'').trim(),accName:String(fd.get('accName')||'').trim(),accNo:String(fd.get('accNo')||'').trim(),ifsc:String(fd.get('ifsc')||'').trim().toUpperCase(),upi:String(fd.get('upi')||'').trim(),accounts,prefixes,dueDays:Math.max(0,Math.round(num(fd.get('dueDays')))),color:hex(fd.get('color')),logo:okLogo(logo)?logo:'',terms:String(fd.get('terms')||'').trim(),createdAt:(c&&c.createdAt)||Date.now(),createdBy:(c&&c.createdBy)||S.me.id||'',createdByName:(c&&c.createdByName)||S.me.name||''};
  const id2=await put('companies',c?c.id:null,bodyC);
  if(!S.companies.some(x=>x.id===id2))S.companies=[...S.companies,Object.assign({id:id2},bodyC)];
  if(!c){S.cid=id2;remember()}closeModal();toast(c?'Company updated':'Company added');render();
 });
}
function partyForm(p,kind){
 p=p||{kind};
 return `<div class="seg" role="group" aria-label="Party type"><button type="button" data-act="pkind" data-v="customer" aria-pressed="${p.kind==='customer'}">Customer</button><button type="button" data-act="pkind" data-v="vendor" aria-pressed="${p.kind==='vendor'}">Vendor</button></div>
 <input type="hidden" name="kind" value="${esc(p.kind)}">
 <div class="grid2"><label class="f" style="grid-column:1/-1">Name *<input name="name" required value="${esc(p.name)}"></label>
 <label class="f">GSTIN<input name="gstin" value="${esc(p.gstin)}" placeholder="Leave blank if they have none" style="text-transform:uppercase"></label>
 <label class="f">State<select name="state">${stOpts(p.state||(co()&&co().state)||'','Choose state')}</select></label>
 <label class="f">Phone (for WhatsApp)<input name="phone" inputmode="tel" value="${esc(p.phone)}"></label><label class="f">Email<input name="email" type="email" value="${esc(p.email)}"></label>
 <label class="f" style="grid-column:1/-1">Address<textarea name="address" rows="2">${esc(p.address)}</textarea></label></div>
 <div class="btns" style="justify-content:${p.id?'space-between':'flex-end'}">${p.id?'<button type="button" class="btn bad" data-act="party-del">Delete</button>':''}<div class="btns"><button type="button" class="btn" data-act="m-close">Cancel</button><button class="btn pri" type="submit">Save</button></div></div>`;
}
function openParty(id,kind,fromEditor){
 const p=id?cParties().find(x=>x.id===id):null;
 openModal(p?'Edit '+p.kind:'Add a '+(kind||'customer'),partyForm(p,kind||'customer'),async fd=>{
  const name=String(fd.get('name')||'').trim(),gstin=String(fd.get('gstin')||'').trim().toUpperCase();let state=fd.get('state')||'';
  if(!name)return toast('Add a name.');if(gstin&&!GSTIN_RE.test(gstin))return toast('That GSTIN doesn’t look right. It has 15 characters, like 27ABCDE1234F1Z5.');
  if(gstin)state=gstin.slice(0,2);
  const b={companyId:S.cid,kind:fd.get('kind')==='vendor'?'vendor':'customer',name,gstin,state,phone:String(fd.get('phone')||'').trim(),email:String(fd.get('email')||'').trim(),address:String(fd.get('address')||'').trim(),createdBy:(p&&p.createdBy)||S.me.id||'',createdByName:(p&&p.createdByName)||S.me.name||'',createdAt:(p&&p.createdAt)||Date.now()};
  const nid=await put('parties',p?p.id:null,b);if(!S.parties.some(x=>x.id===nid))S.parties=[...S.parties,Object.assign({id:nid},b)];closeModal();toast(p?'Saved':'Added '+name);
  if(fromEditor&&S.edit){S.edit.partyId=nid;S.edit.pos=state||S.edit.pos;delete S.edit.inter;render()}else render();
 },{id:p&&p.id});
}
function payForm(dir,pre){
 const c=co(),AC=accts(c),ps=cParties().sort(byName),pid=pre.partyId||'';
 return `<div class="seg" role="group" aria-label="Direction"><button type="button" data-act="pdir" data-v="in" aria-pressed="${dir==='in'}">Money In</button><button type="button" data-act="pdir" data-v="out" aria-pressed="${dir==='out'}">Money Out</button></div>
 <input type="hidden" name="dir" value="${dir}">
 <div class="grid2"><label class="f">Amount ₹ *<input name="amount" inputmode="decimal" required value="${pre.amount?esc(pre.amount):''}" placeholder="0"></label>
 <label class="f">Date<input type="date" name="date" value="${today()}"></label>
 <label class="f">${dir==='in'?'Into account':'From account'}<select name="account">${AC.map(a=>`<option>${esc(a.name)}</option>`).join('')}</select></label>
 <label class="f">Mode<select name="mode">${MODES.map(m=>`<option>${m}</option>`).join('')}</select></label>
 <label class="f">${dir==='in'?'Received from':'Paid to'}<select name="partyId" data-m="party"><option value="">— No party (expense or other) —</option>${ps.map(p=>`<option value="${esc(p.id)}"${p.id===pid?' selected':''}>${esc(p.name)} (${p.kind})</option>`).join('')}</select></label>
 <label class="f">Against<select name="docId" data-m="doc">${docOpts(dir,pid,pre.docId)}</select></label>
 <label class="f" id="catBox">Category<select name="category"><option value="">—</option>${(dir==='in'?INCATS:OUTCATS).map(x=>`<option>${x}</option>`).join('')}</select></label>
 <label class="f">Note<input name="note" placeholder="Optional"></label></div>
 <div class="btns" style="justify-content:flex-end"><button type="button" class="btn" data-act="m-close">Cancel</button><button class="btn ${dir==='in'?'in':'out'}" type="submit">Save ${dir==='in'?'Money In':'Money Out'}</button></div>`;
}
function docOpts(dir,pid,sel){
 const L=cDocs().filter(d=>posted(d)&&bal(d)>0.009&&(dir==='in'?isSale(d):d.type==='purchase')&&(!pid||d.partyId===pid)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 return `<option value="">${pid?'On account / advance':'Nothing specific'}</option>`+L.map(d=>`<option value="${esc(d.id)}"${d.id===sel?' selected':''}>${esc(d.number)} · ${esc(d.party&&d.party.name||'')} · ${money(bal(d))} due</option>`).join('');
}
function openPay(dir,pre){
 pre=pre||{};
 openModal(dir==='in'?'Money In':'Money Out',payForm(dir,pre),async fd=>{
  const d2=fd.get('dir')==='out'?'out':'in',amount=r2(num(fd.get('amount')));if(amount<=0)return toast('Enter an amount.');
  const p=cParties().find(x=>x.id===fd.get('partyId')),doc=cDocs().find(x=>x.id===fd.get('docId'));
  const b={companyId:S.cid,dir:d2,date:fd.get('date')||today(),amount,account:String(fd.get('account')||''),mode:String(fd.get('mode')||''),partyId:p?p.id:(doc?doc.partyId:''),partyName:p?p.name:(doc&&doc.party?doc.party.name:''),docId:doc?doc.id:'',docNo:doc?doc.number:'',category:doc?'':String(fd.get('category')||''),note:String(fd.get('note')||'').trim().slice(0,200),createdBy:S.me.id||'',createdByName:S.me.name||'',createdAt:Date.now()};
  await put('payments',null,b);
  if(doc)await patch('docs',doc.id,{paid:r2(num(doc.paid)+amount)});
  closeModal();toast(`${d2==='in'?'Money In':'Money Out'} of ${money(amount,true)} saved`);render();
 },{dir,pre});
}

/* ---------- actions ---------- */
function remember(){try{localStorage.setItem('ld.cid',S.cid)}catch(e){}}
function go(v){S.view=v;render();window.scrollTo(0,0);if(location.hash!=='#'+v)location.hash=v}
function startNew(type,preset){if(!co())return;S.edit=newDoc(type,preset);go('edit')}
async function saveDoc(final){
 const e=S.edit,c=co();if(!e||!c)return;
 const t=calc(e,c),T=TYPE[e.type];const p=cParties().find(x=>x.id===e.partyId);
 if(!p&&e.type!=='bill')return toast(`Choose a ${T.kind} first.`);
 const lines=t.lines.filter(l=>String(l.desc||'').trim()||l.amt);
 if(!lines.length||t.total<=0)return toast('Add at least one item with a price.');
 if(lines.some(l=>!String(l.desc||'').trim()))return toast('Every line needs a description.');
 const no=String(e.number||'').trim();if(!no)return toast('Give it a number.');
 if(cDocs().some(d=>d.type===e.type&&d.id!==e.id&&String(d.number).trim().toLowerCase()===no.toLowerCase()))return toast(`${no} is already used. Pick another number.`);
 if(t.gst&&!e.pos)return toast('Choose the place of supply.');
 const st=final?(e.type==='quotation'?(e.status==='accepted'||e.status==='declined'?e.status:'sent'):'final'):(e.status&&e.status!=='draft'?e.status:'draft');
 const body={companyId:c.id,type:e.type,number:no,date:e.date||today(),due:e.due||'',partyId:p?p.id:'',
  party:p?{name:p.name,gstin:p.gstin||'',state:p.state||'',address:p.address||'',phone:p.phone||'',email:p.email||''}:{name:'Cash sale',gstin:'',state:'',address:'',phone:'',email:''},
  pos:t.gst?e.pos:'',lines:lines.map(l=>({desc:String(l.desc).trim().slice(0,200),hsn:String(l.hsn||'').trim().slice(0,12),qty:l.qty,rate:l.rate,gst:l.gst})),
  discount:t.disc,notes:String(e.notes||'').slice(0,1000),terms:String(e.terms||'').slice(0,1500),sub:t.sub,taxable:t.taxable,cgst:t.cgst,sgst:t.sgst,igst:t.igst,round:t.round,total:t.total,gstApplied:t.gst,inter:t.inter,
  status:st,paid:num(e.paid),fromQuote:e.fromQuote||'',convertedTo:e.convertedTo||'',createdBy:e.createdBy||S.me.id||'',createdByName:e.createdByName||S.me.name||'',createdAt:e.createdAt||Date.now(),updatedAt:Date.now()};
 const btns=document.querySelectorAll('[data-act=save-doc]');btns.forEach(b=>b.disabled=true);
 try{
  const id=await put('docs',e.id||null,body);
  if(e.fromQuote&&final)await patch('docs',e.fromQuote,{status:'accepted',convertedTo:id}).catch(()=>{});
  if(final&&e.paidNow&&S.me.admin&&e.type!=='quotation'&&!num(e.paid)){
   const dir=e.type==='purchase'?'out':'in';
   await put('payments',null,{companyId:c.id,dir,date:body.date,amount:t.total,account:e.paidAcct||accts(c)[0].name,mode:'',partyId:body.partyId,partyName:body.party.name,docId:id,docNo:no,category:'',note:'Paid when the '+T.label.toLowerCase()+' was made',createdBy:S.me.id||'',createdByName:S.me.name||'',createdAt:Date.now()});
   await patch('docs',id,{paid:t.total});
  }
  S.edit=null;S.docId=id;go('doc');toast(final?`${T.label} ${no} saved`:'Draft saved');
 }catch(err){btns.forEach(b=>b.disabled=false)}
}
async function makePdf(){
 const d=cDocs().find(x=>x.id===S.docId),el=$('#paper');if(!d||!el)return;
 toast('Preparing the PDF…');
 try{await loadScript(H2C);await loadScript(JSPDF)}catch(e){return toast('Couldn’t load the PDF tools. Check your connection and try again.')}
 try{
  const cv=await window.html2canvas(el,{scale:2,backgroundColor:'#ffffff',logging:false,useCORS:true});
  const pdf=new window.jspdf.jsPDF({unit:'mm',format:'a4',compress:true});
  const pw=210,ph=297,ppm=cv.width/pw,pageH=Math.floor(ph*ppm);let y=0,first=true;
  while(y<cv.height){if(!first&&cv.height-y<ppm*4)break;const h=Math.min(pageH,cv.height-y);const pc=document.createElement('canvas');pc.width=cv.width;pc.height=h;pc.getContext('2d').drawImage(cv,0,y,cv.width,h,0,0,cv.width,h);if(!first)pdf.addPage();pdf.addImage(pc.toDataURL('image/jpeg',0.92),'JPEG',0,0,pw,h/ppm);y+=h;first=false}
  await saveFile(fileSafe(d.number)+'.pdf',pdf.output('arraybuffer'));
 }catch(e){toast('The PDF could not be made. Try again.')}
}
function regCsv(types){
 const k=S.f.rep,L=cDocs().filter(d=>posted(d)&&mkey(d.date)===k&&types.includes(d.type)).sort((a,b)=>(a.date||'').localeCompare(b.date||''));
 return csv([['Date','Number','Type','Party','Party GSTIN','Place of supply','Taxable','CGST','SGST','IGST','Total','Paid','Balance','Status'],...L.map(d=>[d.date,d.number,TYPE[d.type].label,d.party&&d.party.name,d.party&&d.party.gstin,d.pos,d.taxable,d.cgst,d.sgst,d.igst,d.total,num(d.paid),bal(d),status(d)[0]])]);
}
const ACT={
 async new(el){startNew(el.dataset.type,{partyId:el.dataset.party||''})},
 open(el){S.docId=el.dataset.id;go('doc')},
 party(el){S.partyId=el.dataset.id;go('party')},
 f(el){S.f[el.dataset.k]=el.dataset.v;render()},
 etype(el){const e=S.edit,k=el.dataset.type;if(e.type===k)return;const kindChange=TYPE[k].kind!==TYPE[e.type].kind;e.type=k;e.number=nextNo(k);if(kindChange){e.partyId='';e.terms=k==='purchase'?'':(co().terms||'')}delete e.gstApplied;delete e.inter;e.due=k==='bill'?e.date:addDays(e.date,num(co().dueDays)||15);render()},
 'line-add'(){S.edit.lines.push({desc:'',hsn:'',qty:1,rate:'',gst:S.edit.lines.length?S.edit.lines[S.edit.lines.length-1].gst:18});render();const ins=document.querySelectorAll('[data-k=desc]');if(ins.length)ins[ins.length-1].focus()},
 'line-del'(el){S.edit.lines.splice(+el.dataset.i,1);render()},
 'save-doc'(el){saveDoc(!!el.dataset.final)},
 'cancel-edit'(){const id=S.edit&&S.edit.id;S.edit=null;if(id){S.docId=id;go('doc')}else go('documents')},
 edit(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;S.edit=JSON.parse(JSON.stringify(d));S.edit.paidNow=false;S.edit.paidAcct=accts(co())[0].name;go('edit')},
 dup(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;startNew(d.type,{partyId:d.partyId,lines:JSON.parse(JSON.stringify(d.lines||[])),discount:d.discount,notes:d.notes,terms:d.terms})},
 convert(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;startNew('invoice',{partyId:d.partyId,lines:JSON.parse(JSON.stringify(d.lines||[])),discount:d.discount,notes:d.notes,terms:d.terms,fromQuote:d.id});S.edit.pos=d.pos||S.edit.pos;render();toast('Check the details, then save the invoice.')},
 async qstat(el){await patch('docs',S.docId,{status:el.dataset.v,updatedAt:Date.now()});toast('Updated')},
 async finalise(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;await patch('docs',d.id,{status:d.type==='quotation'?'sent':'final',updatedAt:Date.now()});toast('Finalised')},
 'cancel-doc'(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;confirmBox('Cancel '+d.number+'?','It stays in your records marked Cancelled, and stops counting in balances and reports. Its number is not reused.','Cancel document',()=>patch('docs',d.id,{status:'cancelled',updatedAt:Date.now()}))},
 'del-doc'(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;confirmBox('Delete '+d.number+'?','This removes it for everyone and can’t be undone.','Delete',async()=>{await del('docs',d.id);S.docId='';go('documents');toast('Deleted')})},
 pdf(){makePdf()},
 async copy(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;try{await navigator.clipboard.writeText(shareText(d,co()));toast('Message copied. Paste it into email or chat.')}catch(e){toast('Copy was blocked here. Use Send on WhatsApp instead.')}},
 pay(el){const pre={partyId:el.dataset.party||''};if(el.dataset.doc){const d=cDocs().find(x=>x.id===el.dataset.doc);if(d){pre.docId=d.id;pre.partyId=d.partyId;pre.amount=bal(d)}}openPay(el.dataset.dir==='out'?'out':'in',pre)},
 pdir(el){const pre={partyId:($('#mForm [name=partyId]')||{}).value||''};openPay(el.dataset.v,pre)},
 'del-pay'(el){const p=cPays().find(x=>x.id===el.dataset.id);if(!p)return;confirmBox('Delete this entry?',`${p.dir==='in'?'Money In':'Money Out'} of ${money(p.amount,true)} on ${fdate(p.date)}${p.docNo?`, against ${p.docNo}`:''}. ${p.docNo?'That document will show this amount as unpaid again. ':''}This can’t be undone.`,'Delete entry',async()=>{await del('payments',p.id);const d=p.docId&&S.docs.find(x=>x.id===p.docId);if(d)await patch('docs',d.id,{paid:Math.max(0,r2(num(d.paid)-num(p.amount)))});toast('Entry deleted')})},
 'party-new'(el){openParty(null,el.dataset.kind,S.view==='edit')},
 'party-edit'(el){openParty(el.dataset.id)},
 pkind(el){const f=$('#mForm');f.querySelector('[name=kind]').value=el.dataset.v;f.querySelectorAll('[data-act=pkind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===el.dataset.v))},
 'party-del'(){const id=MS&&MS.data.id;if(!id)return;if(S.docs.some(d=>d.partyId===id)||S.pays.some(p=>p.partyId===id))return toast('This party has documents or payments, so it can’t be deleted.');closeModal();confirmBox('Delete this party?','This can’t be undone.','Delete',async()=>{await del('parties',id);if(S.view==='party')go('parties');toast('Deleted')})},
 'co-new'(){openCo(null)},
 'co-edit'(el){openCo(el.dataset.id||S.cid)},
 'co-switch'(el){S.cid=el.dataset.id;remember();toast('Switched company');render()},
 'logo-clear'(){if(MS){MS.data.logo='';$('#logoPrev').innerHTML='<span class="small mut">Logo will be removed when you save.</span>'}},
 'm-close'(){closeModal()},
 async signin(){try{await CONN.signIn()}catch(e){const c=e&&e.code||'';if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;toast(c==='auth/unauthorized-domain'?'This website isn’t on Firebase’s authorised domains list yet. See README, step 3.':c==='auth/popup-blocked'?'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.':'Sign-in failed. Try again.')}},
 async signout(){if(!CONN||CONN.mode!=='firebase')return;S.edit=null;await CONN.signOut()},
 async 'tm-add'(){const em=String(($('#tmEmail')||{}).value||'').trim().toLowerCase(),ro=($('#tmRole')||{}).value==='editor'?'editor':'contributor';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return toast('Enter a valid email address.');await put('members',em,{role:ro,addedBy:S.me.email||'',addedAt:Date.now()});toast(em+' added as '+(ro==='editor'?'Editor':'Contributor'))},
 'tm-del'(el){const id=el.dataset.id;confirmBox('Remove '+id+'?','They lose access to LedgerDesk straight away.','Remove',async()=>{await del('members',id);toast('Removed')})},
 backup(){saveFile(`ledgerdesk-backup-${today()}.json`,JSON.stringify({app:'LedgerDesk',exportedAt:new Date().toISOString(),companies:S.companies,parties:S.parties,docs:S.docs,payments:S.pays},null,2))},
 'csv-sales'(){saveFile(`sales-register-${S.f.rep}.csv`,regCsv(['invoice','bill']))},
 'csv-purch'(){saveFile(`purchase-register-${S.f.rep}.csv`,regCsv(['purchase']))},
 'csv-cash'(){const P=cPays().filter(p=>mkey(p.date)===S.f.month).sort((a,b)=>(a.date||'').localeCompare(b.date||''));saveFile(`cash-book-${S.f.month}.csv`,csv([['Date','Direction','Amount','Account','Mode','Party','Against','Category','Note'],...P.map(p=>[p.date,p.dir==='in'?'Money In (Debit)':'Money Out (Credit)',p.amount,p.account,p.mode,p.partyName,p.docNo,p.category,p.note])]))}
};
document.addEventListener('click',ev=>{
 const el=ev.target.closest('[data-act]');if(!el)return;
 if(el.closest('#modal')&&!el.closest('.sheet'))return;
 const fn=ACT[el.dataset.act];if(!fn)return;ev.preventDefault();
 Promise.resolve(fn(el)).catch(()=>{});
});
$('#modal').addEventListener('click',ev=>{if(ev.target.id==='modal')closeModal()});
document.addEventListener('keydown',ev=>{if(ev.key==='Escape'&&!$('#modal').hidden)closeModal()});
$('#mForm').addEventListener('submit',async ev=>{ev.preventDefault();if(!MS)return;const btn=ev.submitter;if(btn)btn.disabled=true;try{await MS.submit(new FormData(ev.target))}catch(e){}finally{if(btn&&btn.isConnected)btn.disabled=false}});
function onField(ev){
 const el=ev.target;const isSel=el.tagName==='SELECT'||el.type==='checkbox'||el.type==='file';
 if(ev.type==='input'&&isSel)return;if(ev.type==='change'&&!isSel)return;
 if(el.id==='coSel'){if(!el.value)return;S.cid=el.value;remember();S.edit=null;if(['doc','party','edit'].includes(S.view))go('dashboard');else render();return}
 if(el.id==='restoreIn'){const file=el.files&&el.files[0];el.value='';if(!file)return;file.text().then(t=>{const d=JSON.parse(t);if(!d||d.app!=='LedgerDesk')throw 0;const out={};[['companies','companies'],['parties','parties'],['docs','docs'],['payments','payments']].forEach(([k,c])=>{out[c]={};(d[k]||[]).forEach(x=>{if(x&&x.id){const r=Object.assign({},x);delete r.id;out[c][x.id]=r}})});confirmBox('Restore this backup?','It replaces everything saved in this browser.','Restore',async()=>{CONN.importAll(out);toast('Backup restored')})}).catch(()=>toast('That file isn’t a LedgerDesk backup.'));return}
 if(el.id==='logoIn'){const file=el.files&&el.files[0];if(!file||!MS)return;readLogo(file).then(u=>{MS.data.logo=u;$('#logoPrev').innerHTML=`<img src="${u}" alt="New logo" style="max-height:56px;max-width:160px;object-fit:contain;background:#fff;border-radius:8px;padding:4px">`}).catch(()=>toast('That image couldn’t be read. Try a PNG or JPG.'));return}
 if(el.dataset.m==='party'){const f=$('#mForm');const dir=f.querySelector('[name=dir]').value;f.querySelector('[name=docId]').innerHTML=docOpts(dir,el.value,'');return}
 if(el.dataset.m==='doc'){const d=cDocs().find(x=>x.id===el.value);const a=$('#mForm [name=amount]');if(d&&a&&!num(a.value))a.value=bal(d);return}
 if(el.dataset.f){S.f[el.dataset.f]=el.value;if(el.dataset.f==='q'){const tb=$('#docRows');if(tb)tb.innerHTML=docRows()}else if(el.dataset.f==='pq'){const tb=$('#partyRows');if(tb)tb.innerHTML=partyRows()}else render();return}
 const e=S.edit;if(!e||S.view!=='edit')return;
 if(el.dataset.e){const k=el.dataset.e;e[k]=el.type==='checkbox'?el.checked:el.value;
  if(k==='partyId'){const p=cParties().find(x=>x.id===el.value);if(p&&p.state)e.pos=p.state;delete e.inter;render();return}
  if(k==='pos')delete e.inter;
  if(k==='paidNow'){const b=$('#paidAcctBox');if(b)b.hidden=!el.checked}
  if(k==='date'&&e.type==='bill')e.due=el.value;
  updateTotals();return}
 if(el.dataset.l!==undefined){const i=+el.dataset.l,k=el.dataset.k,l=e.lines[i];if(!l)return;l[k]=el.value;
  if(k==='desc'){const kn=known()[el.value];if(kn&&!num(l.rate)){l.hsn=kn.hsn;l.rate=kn.rate;l.gst=kn.gst;const row=el.closest('tr');const s=(kk,v)=>{const x=row.querySelector(`[data-k=${kk}]`);if(x)x.value=v};s('hsn',kn.hsn);s('rate',kn.rate);s('gst',String(num(kn.gst)))}}
  updateTotals()}
}
document.addEventListener('input',onField);document.addEventListener('change',onField);
function readLogo(file){return new Promise((res,rej)=>{const fr=new FileReader();fr.onerror=rej;fr.onload=()=>{const img=new Image();img.onerror=rej;img.onload=()=>{const s=Math.min(1,320/Math.max(img.width,img.height));const cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(img.width*s));cv.height=Math.max(1,Math.round(img.height*s));cv.getContext('2d').drawImage(img,0,0,cv.width,cv.height);let u=cv.toDataURL('image/png');if(u.length>180000)u=cv.toDataURL('image/jpeg',0.85);okLogo(u)?res(u):rej()};img.src=fr.result};fr.readAsDataURL(file)})}
const VIEWS=['dashboard','documents','edit','doc','parties','party','ledger','reports','companies'];
function fromHash(){
 let v=location.hash.slice(1);if(!VIEWS.includes(v))v='dashboard';
 if(v==='edit'&&!S.edit)v='documents';if(v==='doc'&&!S.docId)v='documents';if(v==='party'&&!S.partyId)v='parties';
 if('#'+v!==location.hash)history.replaceState(null,'','#'+v);
 if(v===S.view&&S.state==='ready')return;S.view=v;render();window.scrollTo(0,0);
}
window.addEventListener('hashchange',()=>{if(S.view==='edit'&&location.hash!=='#edit')S.edit=null;fromHash()});

/* ---------- data ---------- */
function onData(){
 if(S.state==='loading'&&(S.got.companies||S.seenCo))S.state='ready';
 if(S.state!=='ready'){render();return}
 if(!co()&&S.companies.length){S.cid=[...S.companies].sort(byName)[0].id;remember()}
 if(S.view==='edit'&&S.edit){renderRail();renderTop();return}
 render();
}
function listen(col,key){
 return S.db.collection(col).onSnapshot(snap=>{S[key]=snap.docs.map(d=>Object.assign({id:d.id},d.data()));if(!snap.metadata.fromCache)S.got[key]=true;if(key==='companies'&&snap.docs.length)S.seenCo=true;onData()},err=>{S.got[key]=true;if(err&&err.code!=='revoked')toast('Some data could not be loaded. Reload the page to try again.');onData()});
}
let CONN=null,UNSUB=[];
function stopListeners(){UNSUB.forEach(u=>{try{u()}catch(e){}});UNSUB=[]}
function listenMembers(){return S.db.collection('members').onSnapshot(s=>{S.members=s.docs.map(d=>Object.assign({id:d.id},d.data()));onData()},()=>{})}
function startListeners(){
 stopListeners();S.got={companies:false,parties:false,docs:false,pays:false};S.seenCo=false;
 UNSUB.push(listen('companies','companies'),listen('parties','parties'),listen('docs','docs'));
 if(S.me.admin)UNSUB.push(listen('payments','pays'));else S.got.pays=true;
 if(S.me.admin&&S.mode==='firebase')UNSUB.push(listenMembers());
}
async function onUser(u){
 stopListeners();S.companies=[];S.parties=[];S.docs=[];S.pays=[];S.members=[];S.edit=null;closeModal();
 if(!u){S.me={id:'',name:'',email:'',owner:false,admin:false,write:false};S.state='signin';render();return}
 if(u.local){S.me={id:'local',name:'You',email:'',owner:true,admin:true,write:true}}
 else{
  const cfg=window.LEDGERDESK_CONFIG||{};const owner=!!cfg.ownerEmail&&u.email===String(cfg.ownerEmail).trim().toLowerCase();
  let r=owner?'owner':'';
  if(!owner){try{const m=await S.db.collection('members').doc(u.email).get();r=m.exists?String((m.data()||{}).role||''):''}catch(e){r=''}}
  if(r!=='owner'&&r!=='editor'&&r!=='contributor'){S.me={id:u.uid,name:u.name,email:u.email,owner:false,admin:false,write:false};S.state='noaccess';render();return}
  S.me={id:u.uid,name:u.name,email:u.email,owner,admin:owner||r==='editor',write:true};
 }
 S.state='loading';S.slow=false;clearTimeout(S.slowT);S.slowT=setTimeout(()=>{if(!(S.got.companies&&S.got.docs)){S.slow=true;render()}},10000);render();startListeners();
}
(async()=>{
 try{CONN=await window.LedgerStore.connect(window.LEDGERDESK_CONFIG||{})}catch(e){S.state='failed';render();return}
 S.db=CONN.db;S.mode=CONN.mode;
 fromHash();
 CONN.onUser(u=>{onUser(u).catch(()=>{S.state='failed';render()})});
 setInterval(()=>{if(S.slow&&S.got.companies&&S.got.docs){S.slow=false;render()}},1000);
})();
}
