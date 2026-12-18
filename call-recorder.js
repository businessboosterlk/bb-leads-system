/* CALL RECORDER for the BB Leads System (16 Dec 2026). Laptop: Record listens to a phone on speaker.
   Phone or laptop: Add recording takes the file the iPhone's own call recorder saved from Notes.
   One person sees it (code 'th'); the database enforces that, this file only hides the button.
   Audio: private bucket call-recordings. Row: lead_call_notes. No yes from the caller, no upload. 
   Call notes (16 Dec 2026): after a save the function bb-call-notes listens to the recording and writes the notes
   into lead_call_notes and one line of the lead's history. The recording is never touched by it. */
(function(){
const BUCKET='call-recordings',TABLE='lead_call_notes',MAX=3600,LINE='This call is recorded so I can keep proper notes. Is that okay?';
const cache=new Map();let rec=null,url=null;
const mine=()=>typeof currentUser!=='undefined'&&!!currentUser&&currentUser.code==='th'&&!isDemoMode;
const clock=s=>Math.floor(s/60)+':'+String(Math.floor(s%60)).padStart(2,'0');
const MIC='<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19v3"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><rect x="9" y="2" width="6" height="13" rx="3"/></svg>';
const ic=d=>'<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">'+d+'</svg>',PLUS=ic('<path d="M5 12h14"/><path d="M12 5v14"/>'),CHEV=ic('<path d="m9 18 6-6-6-6"/>');
const label=id=>!rec?'Record':rec.lead===id&&!rec.file?'Recording':'Busy';
const css=document.createElement('style');css.textContent=`
.rc-card{border:1px solid var(--border);border-radius:14px;background:var(--surface);padding:14px 16px;margin:0 0 16px}
.rc-top{display:flex;align-items:center;justify-content:space-between;gap:12px}
.rc-t{font-size:14px;font-weight:700;color:var(--text)}.rc-s{font-size:12px;line-height:1.5;color:var(--text-2);margin-top:2px}
.rc-btn{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text);font:inherit;font-size:13px;font-weight:600;white-space:nowrap;cursor:pointer}
.rc-btn:hover{background:var(--surface-3)}.rc-btn:focus-visible{outline:2px solid var(--accent);outline-offset:2px}.rc-btn:disabled{opacity:.5;cursor:default}
.rc-btn.go{background:#b91c1c;border-color:#b91c1c;color:#fff}.rc-btn.go:hover{background:#991b1b}
.rc-btn.yes{background:#15803d;border-color:#15803d;color:#fff}.rc-btn.yes:hover{background:#166534}
.rc-row{border-top:1px solid var(--border);margin-top:12px;padding-top:12px}
.rc-line{display:flex;align-items:center;gap:8px}.rc-line .rc-when{flex:1;min-width:0;font-size:13px;color:var(--text)}
.rc-row audio{width:100%;height:40px;margin-top:10px;display:block}
.rc-phone{display:none}.rc-btns{display:flex;gap:8px;flex:none}
.rc-how{margin-top:10px;font-size:12px;line-height:1.5;color:var(--text-2)}.rc-how summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600;color:var(--text)}.rc-how summary::-webkit-details-marker{display:none}
.rc-how summary svg{margin-left:6px;transition:transform .15s}.rc-how[open] summary svg{transform:rotate(90deg)}.rc-how ol{margin:0;padding-left:18px}.rc-how li{margin:0 0 6px}
@media(max-width:820px){.rc-desk{display:none!important}.rc-phone{display:block}.rc-top{display:block}.rc-btns{margin-top:12px}.rc-btns .rc-btn{flex:1}}
#rcBar{position:fixed;left:24px;bottom:24px;width:400px;max-width:calc(100vw - 48px);z-index:250;background:var(--surface);color:var(--text);border:1px solid var(--border-strong);border-radius:16px;padding:16px;box-shadow:0 18px 50px rgba(0,0,0,.35)}
@media(max-width:820px){#rcBar{bottom:calc(env(safe-area-inset-bottom,0px) + 16px)}body:has(#rcBar) .toast{bottom:auto;top:calc(env(safe-area-inset-top,0px) + 12px)}}
#rcBar .rc-head{display:flex;align-items:center;gap:10px;font-size:14px;font-weight:700}
#rcBar .rc-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rcBar .rc-time{font-variant-numeric:tabular-nums}
#rcBar .rc-dot{width:10px;height:10px;border-radius:50%;background:#ef4444;flex:none}
#rcBar .rc-say{font-size:15px;line-height:1.5;margin:12px 0 0}
#rcBar .rc-note{font-size:13px;line-height:1.5;color:var(--text-2);margin:10px 0 0}
#rcBar .rc-meter{height:6px;border-radius:3px;background:var(--surface-3);margin-top:12px;overflow:hidden}
#rcBar .rc-meter i{display:block;height:100%;width:100%;background:#22c55e;transform:scaleX(0);transform-origin:left}
#rcBar .rc-acts{display:flex;gap:8px;margin-top:14px}#rcBar .rc-acts .rc-btn{flex:1}
body:has(#rcBar) #bbpush-pill{display:none!important}
.tl-sum{white-space:pre-line}
.rc-notes{margin-top:10px;font-size:13px;line-height:1.55;color:var(--text)}.rc-notes p{margin:0}
.rc-notes summary{cursor:pointer;min-height:44px;display:flex;align-items:center;font-weight:600}.rc-notes summary::-webkit-details-marker{display:none}.rc-notes summary:focus-visible{outline:2px solid var(--accent);outline-offset:2px;border-radius:6px}
.rc-notes summary svg{margin-left:6px;transition:transform .15s}.rc-notes details[open] summary svg{transform:rotate(90deg)}
.rc-notes ol{margin:10px 0 0;padding-left:20px}.rc-notes li{margin:0 0 6px}
.rc-notes dl{margin:12px 0 0;display:grid;grid-template-columns:104px minmax(0,1fr);gap:8px 12px}.rc-notes dt{color:var(--text-2)}.rc-notes dd{margin:0;overflow-wrap:anywhere}
.rc-notes .rc-acts{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.rc-warn{margin-top:12px!important;color:var(--text-2)}
.rc-wait{display:flex;align-items:center;gap:10px;min-height:44px;color:var(--text-2)}.rc-wait i{width:16px;height:16px;flex:none;border-radius:50%;border:2px solid var(--border-strong);border-top-color:var(--text);animation:rcspin .9s linear infinite}@keyframes rcspin{to{transform:rotate(360deg)}}@media(prefers-reduced-motion:reduce){.rc-wait i{animation:none}}
.rc-edit label{display:block;margin-top:12px;font-size:12px;font-weight:600;color:var(--text-2)}.rc-edit textarea,.rc-edit input{display:block;width:100%;box-sizing:border-box;margin-top:4px;padding:10px 12px;border-radius:10px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text);font:inherit;font-size:14px;line-height:1.5}.rc-edit textarea{resize:vertical;field-sizing:content;min-height:44px}.rc-two{display:grid;grid-template-columns:1fr 1fr;gap:12px}
@media(max-width:820px){.rc-notes dl{grid-template-columns:1fr;gap:2px}.rc-notes dd{margin-bottom:8px}.rc-edit textarea,.rc-edit input{font-size:16px}.rc-notes .rc-acts .rc-btn{flex:1 1 auto}}`;document.head.appendChild(css);

/* ---------- the card on the lead ---------- */
/* Record can sit in the panel's header row instead (18 Dec 2026): recStartBtn draws the one start button, and
   recCard(lead,true) then leaves it out, so there is never a second. cardBtn finds it by id wherever it sits. */
const startBtn=lead=>`<button class="rc-btn go rc-desk" id="rcStart" onclick="recStart(${lead.id})" title="Record this call"${rec?' disabled':''}>${MIC} ${label(lead.id)}</button>`;
window.recStartBtn=function(lead){if(!mine())return '';return startBtn(lead);};
window.recCard=function(lead,startElsewhere){if(!mine())return '';load(lead.id);
return `<div class="rc-card" id="rcCard" data-lead="${lead.id}"><div class="rc-top"><div><div class="rc-t">Call recording</div><div class="rc-s rc-desk">Put the phone on speaker beside this laptop. Only you can open these.</div><div class="rc-s rc-phone">Record the call with your iPhone, then add it here. Only you can open these.</div></div><div class="rc-btns">${startElsewhere?'':startBtn(lead)}<button class="rc-btn" id="rcAdd" onclick="recAdd(${lead.id})"${rec?' disabled':''}>${PLUS} Add recording</button></div></div><details class="rc-how"><summary>How to record on the iPhone ${CHEV}</summary><ol><li>On the call, tap More, then Call Recording. Both of you hear a notice.</li><li>After the call, open Notes, then Call Recordings. Open the recording, tap More, then Save Audio Files.</li><li>Come back to this lead and tap Add recording.</li></ol></details><div id="rcList">${list(lead.id)}</div></div>`;};
function list(id){const c=cache.get(id);if(!c)return '';if(c.err)return `<div class="rc-row rc-s">Could not load the recordings. <button class="rc-btn" onclick="recReload(${id})">Try again</button></div>`;
return c.rows.map(r=>`<div class="rc-row" data-rec="${r.id}"><div class="rc-line"><div class="rc-when">${fmtDateTime(r.created_at)} · ${clock(r.seconds)}</div><button class="rc-btn" onclick="recPlay('${r.id}')">Listen</button><button class="rc-btn" onclick="recDelete('${r.id}')">Delete</button></div><div class="rc-notes" data-notes="${r.id}" aria-live="polite">${notes(r,id)}</div></div>`).join('');}
function paint(id){const card=document.getElementById('rcCard');if(card&&+card.dataset.lead===id)document.getElementById('rcList').innerHTML=list(id);}
function cardBtn(){const b=document.getElementById('rcStart'),c=document.getElementById('rcCard');if(!b||!c)return;b.disabled=document.getElementById('rcAdd').disabled=!!rec;b.innerHTML=MIC+' '+label(+c.dataset.lead);}
async function load(id,force){if(cache.has(id)&&!force)return;const had=cache.get(id);if(!had)cache.set(id,{rows:[]});
try{const{data,error}=await sbClient.from(TABLE).select(COLS).eq('pipeline_id',id).order('created_at',{ascending:false});if(error)throw error;cache.set(id,{rows:data||[]});(data||[]).forEach(r=>{if(r.notes_status==='writing')watch(r.id);});}catch(e){console.warn('recordings',e);cache.set(id,{rows:[],err:true});}paint(id);}
window.recReload=id=>load(id,true);
function find(rid){for(const[id,c]of cache){const r=c.rows.find(x=>x.id===rid);if(r)return{id,r};}return null;}
window.recPlay=async function(rid){const f=find(rid),row=document.querySelector(`[data-rec="${rid}"]`);if(!f||!row)return;const btn=row.querySelector('button'),old=row.querySelector('audio');
if(old){old.remove();btn.textContent='Listen';return;}
btn.disabled=true;btn.textContent='Opening';
const{data,error}=await sbClient.storage.from(BUCKET).download(f.r.audio_path);btn.disabled=false;
if(error||!data){btn.textContent='Listen';toast('Could not open the recording. Try again','error');return;}
document.querySelectorAll('#rcList audio').forEach(a=>{a.closest('.rc-row').querySelector('button').textContent='Listen';a.remove();});
if(url)URL.revokeObjectURL(url);url=URL.createObjectURL(data);
const a=document.createElement('audio');a.controls=true;a.setAttribute('controlsList','nodownload');a.src=url;btn.textContent='Close';row.appendChild(a);
/* Chrome writes no length into a recording, so the slider is dead until the end is visited once */
a.addEventListener('loadedmetadata',()=>{if(a.duration===Infinity){a.addEventListener('timeupdate',()=>{a.currentTime=0;a.play().catch(()=>{});},{once:true});a.currentTime=1e101;}else a.play().catch(()=>{});},{once:true});};
window.recDelete=async function(rid){const f=find(rid);if(!f||!confirm('Delete this recording for good? It cannot be brought back. Notes already in the history stay there.'))return;
const s=await sbClient.storage.from(BUCKET).remove([f.r.audio_path]);if(s.error){toast('Could not delete it. Try again','error');return;}
const d=await sbClient.from(TABLE).delete().eq('id',rid).select('id');if(d.error||!d.data.length){toast('The sound is gone but the line stayed. Press Delete again','error');return;}
cache.get(f.id).rows=cache.get(f.id).rows.filter(x=>x.id!==rid);paint(f.id);toast('Recording deleted');};

/* ---------- the notes of a call ---------- */
const COLS='id,audio_path,seconds,created_at,notes_status,notes_started_at,notes_error,notes,activity_id',FN='bb-call-notes',STUCK=8*60e3,FIELDS=[['their_problem','Problem'],['what_they_need','Needs'],['worries','Worries'],['budget','Budget'],['we_promised','We promised'],['next_step','Next step']];
const watching=new Map();let opened=null;
const day=d=>new Date(d+'T00:00:00').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'});
const isStuck=r=>r.notes_status==='writing'&&Date.now()-Date.parse(r.notes_started_at||0)>STUCK;
const has=v=>v&&!/^(not mentioned|none)\.?$/i.test(v);
function notes(r,id){const s=isStuck(r)?'failed':r.notes_status||'none';
if(r.editing)return form(r);
if(s==='none')return `<button class="rc-btn" onclick="recNotes('${r.id}')">Write notes</button>`;
if(s==='writing')return '<div class="rc-wait"><i></i><span>Writing notes. This can take a few minutes. You can leave this page.</span></div>';
if(s==='failed')return `<p>No notes yet. ${esc(r.notes_error||'It took too long.')} The recording is safe.</p><div class="rc-acts"><button class="rc-btn" onclick="recNotes('${r.id}')">Try again</button></div>`;
const n=r.notes||{},d=n.next_step_date,first=cache.get(id)&&cache.get(id).rows.find(x=>x.notes_status==='done')===r;
const booked=d&&allFollowUps.some(f=>f.pipeline_id===id&&f.due_date===d),can=d&&d>=today();
return `<details${opened===r.id||first?' open':''}><summary>Call notes${has(n.company_name)?': '+esc(n.company_name):''} ${CHEV}</summary><p>${esc(n.summary||'')}</p>${(n.main_points||[]).length?`<ol>${n.main_points.map(p=>`<li>${esc(p)}</li>`).join('')}</ol>`:''}<dl>${FIELDS.map(([k,t])=>`<dt>${t}</dt><dd>${esc(has(n[k])?n[k]:'Not mentioned')}</dd>`).join('')}</dl>${n.heard_lead===false?'<p class="rc-warn">Only your side could be heard. Turn the phone up next time.</p>':''}${has(n.unclear)?`<p class="rc-warn">Check these: ${esc(n.unclear)}</p>`:''}<div class="rc-acts"><button class="rc-btn" onclick="recEdit('${r.id}')">Edit notes</button>${booked?'<button class="rc-btn" disabled>Follow-up booked</button>':can?`<button class="rc-btn" onclick="recBook('${r.id}')">Book follow-up ${day(d)}</button>`:''}</div></details>`;}
function form(r){const n=r.notes||{},v=x=>esc(has(x)?x:''),area=(k,t,x)=>`<label>${t}<textarea data-f="${k}" rows="2" maxlength="1500">${x}</textarea></label>`;
return `<div class="rc-edit"><label>Company<input data-f="company_name" maxlength="200" value="${v(n.company_name)}"></label>${area('summary','Summary',v(n.summary))}${area('main_points','Main points, one on each line, up to five',esc((n.main_points||[]).join('\n')))}${FIELDS.map(([k,t])=>area(k,t,v(n[k]))).join('')}<div class="rc-two"><label>Next date<input type="date" data-f="next_step_date" value="${esc(n.next_step_date||'')}"></label><label>Time<input type="time" data-f="next_step_time" value="${esc(n.next_step_time||'')}"></label></div><div class="rc-acts"><button class="rc-btn yes" onclick="recEditSave('${r.id}',this)">Save notes</button><button class="rc-btn" onclick="recEditStop('${r.id}')">Cancel</button></div></div>`;}
function draw(rid){const f=find(rid),b=document.querySelector(`[data-notes="${rid}"]`);if(f&&b)b.innerHTML=notes(f.r,f.id);}
async function ask(body){const{data,error}=await sbClient.functions.invoke(FN,{body});if(error)throw error;return data;}
window.recNotes=async function(rid){const f=find(rid);if(!f||!mine()||f.r.asking)return;const r=f.r;r.asking=true;Object.assign(r,{notes_status:'writing',notes_started_at:new Date().toISOString(),notes_error:null});draw(rid);
try{await ask({id:rid});r.asking=false;watch(rid);}catch(e){console.warn('call notes',e);r.asking=false;r.notes_status='failed';r.notes_error='The notes service did not answer.';draw(rid);}};
function watch(rid){if(watching.has(rid))return;watching.set(rid,setInterval(()=>look(rid),4000));}
function rest(rid){clearInterval(watching.get(rid));watching.delete(rid);}
async function look(rid){const f=find(rid);if(!f||!mine()){rest(rid);return;}
const{data,error}=await sbClient.from(TABLE).select(COLS).eq('id',rid).maybeSingle();if(error){if(isStuck(f.r)){rest(rid);draw(rid);}return;}
const now=find(rid);if(!now)return;if(!data){rest(rid);return;}if(data.notes_status==='writing'&&!isStuck(data))return;
rest(rid);Object.assign(now.r,data);draw(rid);if(data.notes_status!=='done')return;
toast('Call notes are ready');await intoHistory(now.id,data.activity_id);}
/* the new log line joins the page's own list. The lead is redrawn only when nothing is playing, typed or open on top of it */
async function intoHistory(id,aid){if(!aid)return;const{data}=await sbClient.from('lead_activities').select('*').eq('id',aid).maybeSingle();if(!data)return;
const i=allActivities.findIndex(a=>a.id===data.id);if(i<0)allActivities.unshift(data);else allActivities[i]=data;
const l=allLeads.find(x=>x.id===id);if(l&&(!l.last_contact_at||new Date(l.last_contact_at)<new Date(data.created_at)))l.last_contact_at=data.created_at;
const c=cache.get(id),busy=rec||document.querySelector('#rcList audio')||(c&&c.rows.some(r=>r.editing))||document.querySelector('[id$="Modal"].open');
if(currentDetailId===id&&!busy&&document.getElementById('rcCard'))openDetail(id);}
window.recEdit=rid=>{const f=find(rid);if(!f)return;f.r.editing=true;draw(rid);const b=document.querySelector(`[data-notes="${rid}"] input`);if(b)b.focus();};
window.recEditStop=rid=>{const f=find(rid);if(!f)return;f.r.editing=false;opened=rid;draw(rid);};
window.recEditSave=async function(rid,btn){const f=find(rid),box=document.querySelector(`[data-notes="${rid}"]`);if(!f||!box)return;const n={...f.r.notes};
box.querySelectorAll('[data-f]').forEach(e=>{n[e.dataset.f]=e.dataset.f==='main_points'?e.value.split('\n').map(x=>x.trim()).filter(Boolean):e.value.trim();});
if(!n.summary){toast('Write a short summary first','error');return;}if(n.main_points.length>5){toast('Keep it to five main points','error');return;}
btn.disabled=true;btn.textContent='Saving';try{const d=await ask({id:rid,action:'edit',notes:n});f.r.notes=d.notes;f.r.editing=false;opened=rid;draw(rid);toast('Notes saved');await intoHistory(f.id,f.r.activity_id);}
catch(e){console.warn('edit notes',e);btn.disabled=false;btn.textContent='Save notes';toast('Could not save. Your changes are still here, try again','error');}};
/* fills the normal follow-up sheet. Nothing is booked until he presses Schedule */
window.recBook=rid=>{const f=find(rid);if(!f)return;const n=f.r.notes;openScheduleFU(f.id);const set=(i,v)=>{document.getElementById(i).value=v;};set('fu_date',n.next_step_date);set('fu_time',n.next_step_time||'10:00');set('fu_note',has(n.next_step)?n.next_step:'');fuSync();};

/* ---------- add a file the iPhone recorded ---------- */
const BIG=50*1024*1024;
window.recAdd=function(id){if(rec||!mine())return;const lead=allLeads.find(l=>l.id===id);if(!lead)return;
let i=document.getElementById('rcFile');if(i)i.remove();i=document.createElement('input');i.type='file';i.id='rcFile';i.accept='.m4a';i.hidden=true;
i.onchange=()=>{const f=i.files[0];i.remove();if(f)addFile(lead,f);};document.body.appendChild(i);i.click();};
async function addFile(lead,f){if(rec||!mine())return;
if(!/^audio\/(mp4|x-m4a|m4a|aac-?.*)$/.test(f.type)&&!/\.m4a$/i.test(f.name)){toast('That is not a call recording. Pick the m4a file you saved from Notes','error');return;}
if(f.size>BIG){toast('That file is over 50 MB, too big to add','error');return;}
const me=rec={lead:lead.id,name:lead.name||'',file:true,state:'reading',yes:null,secs:0,chunks:[]};me.tick=setInterval(()=>{if(rec===me&&!mine())recDrop();},500);cardBtn();bar();
let s=0;try{me.blob=new Blob([await f.arrayBuffer()],{type:'audio/mp4'});s=await lengthOf(me.blob);}catch(e){console.warn('read recording',e);}
if(rec!==me)return;
if(!s||s>3700){off(me);end();toast(s?'That recording is over an hour, too long to add':'That file would not open. Save it from Notes again, then try once more','error');return;}
document.getElementById('toast').classList.remove('show');me.secs=Math.max(1,Math.round(s));me.state='agree';bar();}
function lengthOf(blob){return new Promise((ok,no)=>{const a=document.createElement('audio'),u=URL.createObjectURL(blob),done=(f,v)=>{clearTimeout(t);a.onloadedmetadata=a.onerror=null;a.removeAttribute('src');URL.revokeObjectURL(u);f(v);},t=setTimeout(()=>done(no,new Error('slow')),15000);
a.preload='metadata';a.onloadedmetadata=()=>isFinite(a.duration)&&a.duration>0?done(ok,a.duration):done(no,new Error('no length'));a.onerror=()=>done(no,new Error('not sound'));a.src=u;a.load();});}
window.recAgree=function(){const me=rec;if(!me||me.state!=='agree')return;if(!mine()){recDrop();return;}me.yes=new Date().toISOString();off(me);save(me);};
window.recRefuse=function(){if(!rec||rec.state!=='agree')return;recDrop();toast('Not saved. Delete it from Notes too');};

/* ---------- recording ---------- */
window.recStart=async function(id){if(rec||!mine())return;const lead=allLeads.find(l=>l.id===id);if(!lead)return;
if(!navigator.mediaDevices||!window.MediaRecorder){toast('This browser cannot record. Use Chrome','error');return;}
if(typeof micStop==='function')micStop();
const me=rec={lead:id,name:lead.name||'',state:'asking',chunks:[],yes:null,secs:0,peak:0,quiet:0};cardBtn();bar();
let stream;try{stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:true}});}
catch(e){if(rec===me)end();toast(e&&e.name==='NotFoundError'?'No microphone found on this computer':'The microphone is blocked. Allow it beside the web address, then press Record again','error');return;}
if(rec!==me){stream.getTracks().forEach(t=>t.stop());return;}
const type=['audio/webm;codecs=opus','audio/mp4','audio/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';
try{me.mr=new MediaRecorder(stream,Object.assign({audioBitsPerSecond:32000},type?{mimeType:type}:{}));
me.stream=stream;me.mr.ondataavailable=e=>{if(e.data&&e.data.size)me.chunks.push(e.data);};
stream.getAudioTracks()[0].onended=()=>{if(rec===me&&me.state==='live'){if(me.yes)recStop();else{recDrop();toast('The microphone was unplugged. Nothing was saved','error');}}};
me.mr.start(1000);}catch(e){stream.getTracks().forEach(t=>t.stop());end();toast('Could not start recording. Try again','error');return;}
me.t0=performance.now();me.state='live';
try{me.ctx=new AudioContext();me.ctx.resume().catch(()=>{});me.an=me.ctx.createAnalyser();me.an.fftSize=8192;me.ctx.createMediaStreamSource(stream).connect(me.an);me.buf=new Float32Array(8192);}catch(e){}
me.tick=setInterval(()=>tick(me),200);try{me.lock=await navigator.wakeLock.request('screen');if(rec!==me)me.lock.release();}catch(e){}bar();};
function tick(me){if(rec!==me||me.state!=='live')return;if(!mine()){recDrop();return;}
me.secs=(performance.now()-me.t0)/1000;const t=document.getElementById('rcTime');if(t)t.textContent=clock(me.secs);
if(me.an){me.an.getFloatTimeDomainData(me.buf);let s=0;for(const v of me.buf)s+=v*v;const lv=Math.sqrt(s/me.buf.length);const m=document.getElementById('rcLevel');if(m)m.style.transform=`scaleX(${Math.min(1,lv*8).toFixed(2)})`;
if(lv>.004){me.heard=me.secs;}const q=me.secs-(me.heard||0)>10;if(q!==me.quiet){me.quiet=q;const n=document.getElementById('rcQuiet');if(n)n.hidden=!q;}}
if(me.secs>=MAX){if(me.yes)recStop();else{recDrop();toast('An hour passed with no yes, so nothing was saved','error');}}}
window.recYes=function(){if(!rec||rec.state!=='live'||rec.yes)return;rec.yes=new Date().toISOString();bar();};
window.recNo=function(){recDrop();toast('Thrown away. Nothing was saved');};
window.recBin=function(){if(rec&&confirm('Throw this recording away? Nothing will be saved.'))recDrop();};
window.recStop=function(){const me=rec;if(!me||me.state!=='live'||!me.yes)return;me.secs=Math.min(MAX,Math.max(1,Math.round((performance.now()-me.t0)/1000)));me.state='saving';clearInterval(me.tick);bar();
const done=()=>{off(me);me.blob=new Blob(me.chunks,{type:(me.mr.mimeType||'audio/webm').split(';')[0]});me.chunks=[];save(me);};
if(me.mr.state==='inactive')done();else{me.mr.onstop=done;me.mr.stop();}};
async function save(me){me.state='saving';bar();try{
if(!me.blob.size)throw new Error('empty');
if(!me.path){const p=me.lead+'/'+crypto.randomUUID()+({'audio/mp4':'.m4a','audio/ogg':'.ogg'}[me.blob.type]||'.webm');const u=await sbClient.storage.from(BUCKET).upload(p,me.blob,{contentType:me.blob.type});if(u.error)throw u.error;me.path=p;}
const r=await sbClient.from(TABLE).insert({pipeline_id:me.lead,lead_name:me.name,audio_path:me.path,consent_said:true,consent_at:me.yes,seconds:me.secs,...(me.file?{source:'iphone'}:{})});if(r.error)throw r.error;
if(rec===me)end();toast('Call saved on '+(me.name||'the lead'));load(me.lead,true).then(()=>{const c=cache.get(me.lead),n=c&&c.rows.find(x=>x.audio_path===me.path);if(n)recNotes(n.id);});
}catch(e){console.warn('save recording',e);if(rec===me){me.state='failed';bar();}}}
window.recRetry=()=>{if(rec&&rec.state==='failed')save(rec);};
function off(me){clearInterval(me.tick);if(me.stream)me.stream.getTracks().forEach(t=>{t.onended=null;t.stop();});if(me.ctx)me.ctx.close().catch(()=>{});if(me.lock)me.lock.release().catch(()=>{});me.ctx=me.lock=me.an=null;}
function recDrop(){const me=rec;if(!me)return;if(me.mr&&me.mr.state!=='inactive'){me.mr.onstop=null;me.mr.ondataavailable=null;me.mr.stop();}off(me);me.chunks=[];me.blob=null;
if(me.path)sbClient.storage.from(BUCKET).remove([me.path]);end();}
function end(){rec=null;cardBtn();bar();}
function bar(){let b=document.getElementById('rcBar');if(!rec){if(b)b.remove();return;}
if(!b){b=document.createElement('div');b.id='rcBar';b.setAttribute('role','region');b.setAttribute('aria-label','Call recording');document.body.appendChild(b);}
const live=rec.state==='live',head=`<div class="rc-head">${live?'<span class="rc-dot"></span>':''}<span class="rc-name">${esc(rec.name||'This lead')}</span><span class="rc-time" id="rcTime">${clock(rec.secs)}</span></div>`;
const meter=`<div class="rc-meter" aria-hidden="true"><i id="rcLevel"></i></div><p class="rc-note" id="rcQuiet"${rec.quiet?'':' hidden'}>I cannot hear anything. Turn the phone's speaker up or move it closer.</p>`;
b.innerHTML=head+(rec.state==='asking'?'<p class="rc-note">Press Allow if the browser asks for the microphone.</p>':
live&&!rec.yes?`<p class="rc-say">Say: "${LINE}"</p>${meter}<div class="rc-acts"><button class="rc-btn yes" onclick="recYes()">They said yes</button><button class="rc-btn" onclick="recNo()">They said no</button></div>`:
live?`<p class="rc-note">They said yes. Recording.</p>${meter}<div class="rc-acts"><button class="rc-btn go" onclick="recStop()">Stop and save</button><button class="rc-btn" onclick="recBin()">Throw away</button></div>`:
rec.state==='reading'?'<p class="rc-note">Opening the recording.</p>':
rec.state==='agree'?'<p class="rc-say">Did they agree to being recorded?</p><div class="rc-acts"><button class="rc-btn yes" onclick="recAgree()">Yes, save it</button><button class="rc-btn" onclick="recRefuse()">No, do not save</button></div>':
rec.state==='saving'?'<p class="rc-note">Saving. Keep this page open.</p>':
'<p class="rc-say">Not saved yet. Keep this page open and check the internet.</p><div class="rc-acts"><button class="rc-btn go" onclick="recRetry()">Try again</button><button class="rc-btn" onclick="recBin()">Throw away</button></div>');}
window.addEventListener('beforeunload',e=>{if(rec&&!['asking','reading','agree'].includes(rec.state)){e.preventDefault();e.returnValue='';}});
})();
