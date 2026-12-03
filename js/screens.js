/* LedgerDesk · screens.js — Screens: document view, customers & vendors, statements, Credit & Debit, reports, companies & team. */
'use strict';
function vDoc(){
 const d=cDocs().find(x=>x.id===S.docId),c=co();
 if(!d)return `<div class="card empty"><h2>This document isn’t here</h2><p>It may have been deleted, or it belongs to another company.</p><a class="btn" href="#documents">Back to the list</a></div>`;
 const [l,cls]=docStatus(d),A=S.me.admin,W=S.me.write,b=bal(d);
 const pays=S.pays.filter(p=>p.docId===d.id).sort((a,b2)=>(a.date||'').localeCompare(b2.date||''));
 const canPay=A&&posted(d)&&d.type!=='quotation'&&b>0.009;
 const src=d.fromQuote&&S.docs.find(x=>x.id===d.fromQuote),conv=d.convertedTo&&S.docs.find(x=>x.id===d.convertedTo);
 return `<div class="head"><div><h1>${esc(docTitle(d,c))} ${esc(d.number)} <span class="pill ${cls}" style="vertical-align:middle">${l}</span></h1><p>${esc(d.party&&d.party.name||'Cash sale')} · ${money(d.total,true)}${d.type!=='quotation'&&posted(d)?` · balance ${money(Math.max(b,0),true)}`:''}${byWho(d)!=='—'?' · made by '+esc(byWho(d)):''}</p></div>
 <div class="btns"><a class="btn" href="#documents">Back</a>${W&&(A||d.status==='draft')&&d.status!=='cancelled'?'<button class="btn" data-act="edit">Edit</button>':''}<button class="btn pri" data-act="pdf">Download PDF</button></div></div>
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
 ${vis.map(({p,run})=>`<tr><td class="nw mut">${fdate(p.date)}</td><td style="min-width:140px"><div class="b">${esc(p.partyName||p.category||(p.dir==='in'?'Money in':'Money out'))}</div><div class="small mut">${esc([p.docNo?'Against '+p.docNo:p.partyName&&p.category?p.category:'',p.note].filter(Boolean).join(' · '))}</div></td><td class="small nw">${esc(p.account)}${p.mode&&p.mode!==p.account?'<div class="mut">'+esc(p.mode)+'</div>':''}</td><td class="r inA">${p.dir==='in'?'+ '+money(p.amount,true):''}</td><td class="r outA">${p.dir==='out'?'− '+money(p.amount,true):''}</td><td class="r">${money(run,true)}</td><td><button class="btn sm ghost" data-act="del-pay" data-id="${esc(p.id)}" aria-label="Delete this entry">✕</button></td></tr>`).join('')}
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
