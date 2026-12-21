/* LIVE REFRESH, 21 Dec 2026 (Thulaib: "a reload ... when I just tell you to add like this, that automatically gets updated").
   The app read the leads once at sign-in, so a lead added from a chat, a form import or another person's screen stayed hidden
   until the whole page was reloaded. This asks the database a tiny "anything new?" every 15 seconds while the tab is in front,
   and at once on coming back to it. Only a real change reads the leads again.
   THE RULES: never redraw under a drag, an open sheet, select mode or an open Campaign box (it waits, then redraws). Never put a
   failed read on screen: the old leads stay. Never let a read that started before a save land after it (writeSeq). A failed
   background check says nothing and never signs anyone out; only the button does that.
   Reads as the signed-in person, so each one still sees only the leads they are allowed to see. */
const LR=(function(){
const EVERY=15000,MAX_WAIT=12000;
let lastSig=null,reading=false,pending=false,writes=0,writeSeq=0,lastTry=0,lastOk=0,lastTouch=0,down=false,who=null;
const byId=id=>document.getElementById(id);
const page=()=>(document.querySelector('.page.active')?.id||'').replace('page-','');
const signedIn=()=>!!currentUser&&!isDemoMode;

/* every save and delete is counted, so a read that overlaps one is thrown away and done again */
['sbPost','sbPatch','deleteLead'].forEach(n=>{const f=window[n];if(typeof f!=='function')return;window[n]=async function(){writes++;writeSeq++;try{return await f.apply(this,arguments);}finally{writes--;writeSeq++;}};});

async function get(path,head){
 const c=new AbortController(),t=setTimeout(()=>c.abort(),MAX_WAIT);
 try{const r=await fetch(`${SB_URL}/${path}`,{headers:{...getHeaders(),...head},signal:c.signal,cache:'no-store'});
  if(!r.ok){const e=new Error('HTTP '+r.status);e.status=r.status;throw e;}
  return{rows:await r.json(),total:(r.headers.get('content-range')||'').split('/')[1]||''};
 }finally{clearTimeout(t);}
}
/* the tiny question: how many leads and the newest edit, how many log entries and the newest, and the open follow-ups */
async function askSig(){
 const n={Prefer:'count=exact'};
 const[p,a,f]=await Promise.all([
  get('pipeline?select=updated_at&order=updated_at.desc.nullslast&limit=1',n),
  get('lead_activities?select=id&order=id.desc&limit=1',n),
  get('lead_follow_ups?select=id,due_date,due_time&is_done=eq.false&order=id.asc')]);
 return JSON.stringify([p.total,p.rows[0]?.updated_at||'',a.total,a.rows[0]?.id||0,f.rows.map(x=>[x.id,x.due_date,x.due_time])]);
}
/* the same answer worked out from what is already on screen, for the first check after sign-in */
function screenSig(){
 const up=allLeads.map(l=>l.updated_at||'').sort().pop()||'';
 return JSON.stringify([String(allLeads.length),up,String(allActivities.length),allActivities.reduce((m,a)=>Math.max(m,a.id),0),
  allFollowUps.filter(f=>!f.is_done).sort((a,b)=>a.id-b.id).map(x=>[x.id,x.due_date,x.due_time])]);
}
function busy(){
 if(writes||(down&&Date.now()-lastTouch<10000)||(window.__pipeDrag&&window.__pipeDrag.active)||pipeSelectOn)return true;
 if(document.querySelector('.modal-overlay.open,.detail-overlay.open,.cmd-overlay.open,.sidebar.open'))return true;
 const a=document.activeElement;
 if(!a||!a.closest('.page.active'))return false;
 if(a.tagName==='SELECT')return Date.now()-lastTouch<10000;/* it may be open; it keeps focus long after the pick */
 return /^(INPUT|TEXTAREA)$/.test(a.tagName)&&!/^(pipeSearch|leadSearch)$/.test(a.id);
}
/* redraw only the part that shows leads: the search words, filters, tabs and scroll all stay */
function redraw(){
 const pg=page(),main=document.querySelector('.main'),top=main?main.scrollTop:0;
 const camp=!!document.activeElement?.matches?.('.page.active .lv-camp');
 updateFUBadge();
 if(pg==='pipeline'&&byId('pipeBody'))renderPipeBody();
 else if(pg==='leads'&&byId('leadsBody')){filterLeadsTable();const n=document.querySelector('#page-leads h1 span');if(n)n.textContent=visibleLeads().length;}
 else if(pg==='dashboard')renderDashboard();
 else if(pg==='revenue')renderRevenue();
 else if(pg==='analytics')renderAnalytics();
 if(camp)document.querySelector('.page.active .lv-camp')?.focus({preventScroll:true});
 if(main&&main.scrollTop!==top){const b=main.style.scrollBehavior;main.style.scrollBehavior='auto';main.scrollTop=top;main.style.scrollBehavior=b;}
}
/* read everything, then swap it in. 'ok', 'wait' (someone is mid-action or a save overlapped) */
async function readAll(force){
 const seq=writeSeq,me=currentUser;
 const[l,a,f]=await Promise.all([get('pipeline?select=*&order=created_at.desc'),get('lead_activities?select=*&order=created_at.desc'),get('lead_follow_ups?select=*&order=due_date.asc,due_time.asc')]);
 if(currentUser!==me)return{state:'gone'};
 /* an empty answer over a full board is a lost sign-in or a fault, never 'every lead is gone': keep what is on screen */
 if(!l.rows.length&&allLeads.length)throw new Error('empty read');
 if(seq!==writeSeq||writes||(!force&&busy()))return{state:'wait'};
 const had=new Set(allLeads.map(x=>x.id));
 allLeads=l.rows;allActivities=a.rows;allFollowUps=f.rows;normaliseStages(allLeads);
 todayActCount=allActivities.filter(x=>x.created_at&&x.created_at.startsWith(today())).length;
 redraw();
 return{state:'ok',fresh:allLeads.filter(x=>!had.has(x.id)&&!x.archived_at)};
}
function sayNew(fresh){if(fresh.length)toast(fresh.length===1?'New lead: '+(fresh[0].name||fresh[0].contact_name||'no name'):fresh.length+' new leads','info');}
function paint(state){
 const t=lastOk?new Date(lastOk).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'}):'';
 document.querySelectorAll('.lr-btn').forEach(b=>{b.classList.toggle('lr-spin',state==='spin');b.setAttribute('aria-busy',String(state==='spin'));b.title=t?'Reload leads. Last checked '+t:'Reload leads';});
 const s=byId('lrWhen');if(s){s.textContent=state==='off'?'Not updating, check connection':t?'Updated '+t:'';s.classList.toggle('lr-off',state==='off');}
}
async function check(){
 if(!signedIn()||reading||document.hidden)return;
 if(who!==currentUser){who=currentUser;lastSig=null;pending=false;}
 reading=true;lastTry=Date.now();
 try{
  await ensureFreshToken();
  const sig=await askSig();
  if(!signedIn())return;
  if(sig!==(lastSig||screenSig())){
   if(busy()){pending=true;}
   else{const r=await readAll(false);if(r.state==='ok'){lastSig=sig;pending=false;sayNew(r.fresh);}else pending=r.state==='wait';}
  }else{lastSig=sig;pending=false;}
  if(!pending)lastOk=Date.now();paint();
 }catch(e){paint('off');}
 finally{reading=false;}
}
/* the button: always reads, on every page */
async function now(){
 if(demoGuard()||!currentUser)return;
 for(let i=0;reading&&i<60;i++)await new Promise(r=>setTimeout(r,100));
 if(reading)return;
 reading=true;paint('spin');const t0=Date.now();
 try{
  await ensureFreshToken();
  const sig=await askSig();let r=await readAll(true);
  if(r.state==='wait'){await new Promise(x=>setTimeout(x,600));r=await readAll(true);}
  if(r.state==='gone')return;
  if(r.state==='ok'){lastSig=sig;pending=false;lastOk=Date.now();loadPfLinks();loadPkgViews();if(r.fresh.length)sayNew(r.fresh);else toast('Leads are up to date');}
  else toast('Still saving, try again in a moment','info');
  await new Promise(x=>setTimeout(x,Math.max(0,500-(Date.now()-t0))));
  paint();
 }catch(e){
  paint('off');
  if(e.status===401||e.status===403)forceRelogin('HTTP '+e.status);else toast('Could not reload - check connection','error');
 }finally{reading=false;}
}
const touch=()=>{lastTouch=Date.now();};
document.addEventListener('pointerdown',()=>{down=true;touch();},true);
['pointerup','pointercancel'].forEach(e=>document.addEventListener(e,()=>{down=false;touch();},true));
['keydown','change'].forEach(e=>document.addEventListener(e,touch,true));
setInterval(()=>{if(pending?!busy():Date.now()-lastTry>=EVERY)check();},1000);
const back=()=>{if(!document.hidden&&Date.now()-lastTry>2000)check();};
document.addEventListener('visibilitychange',back);window.addEventListener('focus',back);window.addEventListener('online',back);
return{now,check,get state(){return{lastSig,pending,reading,lastOk};}};
})();
