/* LedgerDesk · views.js — Screens: side menu, dashboard, documents list, invoice editor, the invoice/PDF sheet. */
'use strict';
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
 const [l,cls]=docStatus(d);
 return `<tr class="click" data-act="open" data-id="${esc(d.id)}"><td class="b nw">${esc(d.number)}</td><td class="nw">${esc(TYPE[d.type]?TYPE[d.type].label:d.type)}</td><td>${esc(d.party&&d.party.name||'—')}</td><td class="nw mut">${fdate(d.date)}</td><td class="r">${money(d.total)}</td><td><span class="pill ${cls}">${l}</span></td></tr>`;
}
function vDash(){
 const c=co(),D=cDocs().filter(posted),A=S.me.admin,t=today(),m=mkey(t),pm=shiftMonth(m,-1);
 const sales=D.filter(isSale),recv=sales.filter(d=>bal(d)>0.009),over=recv.filter(d=>d.due&&d.due<t);
 const pay=D.filter(d=>d.type==='purchase'&&bal(d)>0.009);
 const sm=sum(sales.filter(d=>mkey(d.date)===m),'total'),spm=sum(sales.filter(d=>mkey(d.date)===pm),'total');
 const ch=spm>0?Math.round((sm-spm)/spm*100):null;
 const ab=A?acctBal(c):[];const quotes=D.filter(d=>d.type==='quotation'&&docStatus(d)[0]==='Sent');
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
 return L.map(d=>{const [l,cls]=docStatus(d);return `<tr class="click" data-act="open" data-id="${esc(d.id)}"><td class="b nw">${esc(d.number)}</td><td class="nw">${esc(TYPE[d.type]?TYPE[d.type].label:'')}</td><td>${esc(d.party&&d.party.name||'—')}</td><td class="nw mut">${fdate(d.date)}</td><td class="nw mut">${d.due?fdate(d.due):'—'}</td><td class="r">${money(d.total)}</td><td class="r">${d.type==='quotation'?'—':money(bal(d))}</td><td><span class="pill ${cls}">${l}</span></td><td class="small mut nw">${esc(byWho(d))}</td></tr>`}).join('');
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
  lines:preset.lines||[{desc:'',hsn:'',qty:1,rate:'',gst:18}],discount:preset.discount||0,notes:preset.notes||'',terms:preset.terms??(type==='purchase'?'':c.terms||''),status:'draft',paid:0,autoNumber:true,paidNow:false,paidAcct:accts(c)[0]?accts(c)[0].name:'Bank',fromQuote:preset.fromQuote||''};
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
 <label class="f">Number<input data-e="number" value="${esc(e.number)}"${e.id&&!S.me.admin?' readonly':''}></label>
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
 ${S.me.admin&&!e.id&&e.type!=='quotation'&&!num(e.paid)?`<label class="check box"><input type="checkbox" data-e="paidNow"${e.paidNow?' checked':''}>${e.type==='purchase'?'Paid now — record Money Out':'Paid now — record Money In'}</label>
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
