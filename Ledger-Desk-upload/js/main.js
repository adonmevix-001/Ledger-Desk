/* LedgerDesk · main.js — Start-up: sign-in, roles and live data from the store (js/store.js). */
'use strict';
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
