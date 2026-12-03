/* LedgerDesk · forms.js — Pop-up forms (company, customer/vendor, payment), buttons and keyboard/mouse handling. */
'use strict';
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
 <div class="btns" style="justify-content:${p.id?'space-between':'flex-end'}">${p.id&&S.me.admin?'<button type="button" class="btn bad" data-act="party-del">Delete</button>':''}<div class="btns"><button type="button" class="btn" data-act="m-close">Cancel</button><button class="btn pri" type="submit">Save</button></div></div>`;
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
  try { await S.db.recordPayment(b); } catch(err) {
   if(err&&err.code==='payment-exceeds-balance')return toast('That amount is greater than the remaining balance.');
   if(err&&err.code==='payment-direction-mismatch')return toast('Use Money In for sales and Money Out for purchase bills.');
   throw err;
  }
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
 if(lines.some(l=>l.qty<=0||l.rate<0||!Number.isFinite(l.qty)||!Number.isFinite(l.rate)))
  return toast('Each item needs a positive quantity and a non-negative rate.');
 let no=String(e.number||'').trim();if(!no)return toast('Give it a number.');
 if(no.length>40)return toast('Document numbers must be 40 characters or fewer.');
 if(t.gst&&!e.pos)return toast('Choose the place of supply.');
 if(num(e.paid)>t.total)return toast('The new total cannot be lower than payments already recorded.');
 const prefix=(c.prefixes&&c.prefixes[e.type]!=null)?String(c.prefixes[e.type]):TYPE[e.type].pre;
 const minimum=cDocs().filter(d=>d.type===e.type).reduce((m,d)=>{const x=/(\d+)\D*$/.exec(String(d.number||''));return x?Math.max(m,parseInt(x[1],10)||0):m},0);
 if(!e.id||no!==(e.originalNumber||no)){
  try{
   no=await S.db.reserveNumber({companyId:c.id,type:e.type,prefix,minimum,requested:e.autoNumber?null:no,excludeId:e.id||''});
   e.number=no;
  }catch(err){
   if(err&&err.code==='duplicate-number')return toast('That document number is already in use. Choose another.');
   throw err;
  }
 }
 if(cDocs().some(d=>d.type===e.type&&d.id!==e.id&&String(d.number).trim().toLowerCase()===no.toLowerCase()))
  return toast(`${no} is already used. Pick another number.`);
 const needsReservation=!e.id||no!==(e.originalNumber||no);
 const st=final?(e.type==='quotation'?(e.status==='accepted'||e.status==='declined'?e.status:'sent'):'final'):(e.status&&e.status!=='draft'?e.status:'draft');
 const body={companyId:c.id,type:e.type,number:no,date:e.date||today(),due:e.due||'',partyId:p?p.id:'',
  party:p?{name:p.name,gstin:p.gstin||'',state:p.state||'',address:p.address||'',phone:p.phone||'',email:p.email||''}:{name:'Cash sale',gstin:'',state:'',address:'',phone:'',email:''},
  pos:t.gst?e.pos:'',lines:lines.map(l=>({desc:String(l.desc).trim().slice(0,200),hsn:String(l.hsn||'').trim().slice(0,12),qty:l.qty,rate:l.rate,gst:l.gst})),
  discount:t.disc,notes:String(e.notes||'').slice(0,1000),terms:String(e.terms||'').slice(0,1500),sub:t.sub,taxable:t.taxable,cgst:t.cgst,sgst:t.sgst,igst:t.igst,round:t.round,total:t.total,gstApplied:t.gst,inter:t.inter,
  status:st,paid:num(e.paid),fromQuote:e.fromQuote||'',convertedTo:e.convertedTo||'',createdBy:e.createdBy||S.me.id||'',createdByName:e.createdByName||S.me.name||'',createdAt:e.createdAt||Date.now(),updatedAt:Date.now()};
 const paidNow=!!(final&&e.paidNow&&S.me.admin&&e.type!=='quotation'&&!num(e.paid)&&!e.id);
 let payment=null;
 if(paidNow)payment={companyId:c.id,dir:e.type==='purchase'?'out':'in',date:body.date,amount:t.total,account:e.paidAcct||accts(c)[0].name,mode:'',partyId:body.partyId,partyName:body.party.name,docId:'',docNo:no,category:'',note:'Paid when the '+T.label.toLowerCase()+' was made',createdBy:S.me.id||'',createdByName:S.me.name||'',createdAt:Date.now()};
 if(paidNow)body.paid=t.total;
 if(needsReservation)body.numberReservationId=S.db.numberReservationId(c.id,e.type,no);
 const btns=document.querySelectorAll('[data-act=save-doc]');btns.forEach(b=>b.disabled=true);
 try{
  const id=needsReservation?await S.db.saveDocument(body,e.id||null,payment):await put('docs',e.id||null,body);
  if(e.fromQuote&&final)await patch('docs',e.fromQuote,{status:'accepted',convertedTo:id}).catch(()=>{});
  S.edit=null;S.docId=id;go('doc');toast(final?`${T.label} ${no} saved`:'Draft saved');
 }catch(err){
  if(err&&err.code==='duplicate-number')toast('That document number is already in use. Choose another.');
  else if(err&&err.code==='permission-denied')toast('You do not have permission to save this document.');
  btns.forEach(b=>b.disabled=false);
 }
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
 return csv([['Date','Number','Type','Party','Party GSTIN','Place of supply','Taxable','CGST','SGST','IGST','Total','Paid','Balance','Status'],...L.map(d=>[d.date,d.number,TYPE[d.type].label,d.party&&d.party.name,d.party&&d.party.gstin,d.pos,d.taxable,d.cgst,d.sgst,d.igst,d.total,num(d.paid),bal(d),docStatus(d)[0]])]);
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
 edit(){const d=cDocs().find(x=>x.id===S.docId);if(!d)return;S.edit=JSON.parse(JSON.stringify(d));S.edit.originalNumber=d.number;S.edit.autoNumber=false;S.edit.paidNow=false;S.edit.paidAcct=accts(co())[0].name;go('edit')},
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
 'del-pay'(el){const p=cPays().find(x=>x.id===el.dataset.id);if(!p)return;confirmBox('Delete this entry?',`${p.dir==='in'?'Money In':'Money Out'} of ${money(p.amount,true)} on ${fdate(p.date)}${p.docNo?`, against ${p.docNo}`:''}. ${p.docNo?'That document will show this amount as unpaid again. ':''}This can’t be undone.`,'Delete entry',async()=>{try{await S.db.deletePayment(p.id);toast('Entry deleted');render()}catch(err){toast('The entry could not be deleted. Check your connection and permissions.')}})},
 'party-new'(el){openParty(null,el.dataset.kind,S.view==='edit')},
 'party-edit'(el){openParty(el.dataset.id)},
 pkind(el){const f=$('#mForm');f.querySelector('[name=kind]').value=el.dataset.v;f.querySelectorAll('[data-act=pkind]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===el.dataset.v))},
 'party-del'(){if(!S.me.admin)return toast('Only the owner and Editors can delete parties.');const id=MS&&MS.data.id;if(!id)return;if(S.docs.some(d=>d.partyId===id)||S.pays.some(p=>p.partyId===id))return toast('This party has documents or payments, so it can’t be deleted.');closeModal();confirmBox('Delete this party?','This can’t be undone.','Delete',async()=>{await del('parties',id);if(S.view==='party')go('parties');toast('Deleted')})},
 'co-new'(){openCo(null)},
 'co-edit'(el){openCo(el.dataset.id||S.cid)},
 'co-switch'(el){S.cid=el.dataset.id;remember();toast('Switched company');render()},
 'logo-clear'(){if(MS){MS.data.logo='';$('#logoPrev').innerHTML='<span class="small mut">Logo will be removed when you save.</span>'}},
 'm-close'(){closeModal()},
 async signin(){try{await CONN.signIn()}catch(e){const c=e&&e.code||'';if(c==='auth/popup-closed-by-user'||c==='auth/cancelled-popup-request')return;toast(c==='auth/unauthorized-domain'?'This website isn’t on Firebase’s authorised domains list yet. See README, step 3.':c==='auth/popup-blocked'?'Your browser blocked the sign-in window. Allow pop-ups for this site and try again.':'Sign-in failed. Try again.')}},
 async signout(){if(!CONN||CONN.mode!=='firebase')return;S.edit=null;await CONN.signOut()},
 async 'tm-add'(){if(!S.me.owner)return toast('Only the owner can manage team members.');const em=String(($('#tmEmail')||{}).value||'').trim().toLowerCase(),ro=($('#tmRole')||{}).value==='editor'?'editor':'contributor';if(!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(em))return toast('Enter a valid email address.');await put('members',em,{role:ro,addedBy:S.me.email||'',addedAt:Date.now()});toast(em+' added as '+(ro==='editor'?'Editor':'Contributor'))},
 'tm-del'(el){if(!S.me.owner)return toast('Only the owner can manage team members.');const id=el.dataset.id;confirmBox('Remove '+id+'?','They lose access to LedgerDesk straight away.','Remove',async()=>{await del('members',id);toast('Removed')})},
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
 if(el.dataset.e){const k=el.dataset.e;e[k]=el.type==='checkbox'?el.checked:el.value;if(k==='number')e.autoNumber=false;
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
