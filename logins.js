/* Logins, 21 Dec 2026: Thulaib asked for a password builder inside the Leads System. Passwords are built on this device
   with the browser's own secure random numbers and kept only in this box until the page is left. The rules live in the
   leads-logins function, so hiding a button here is never the lock. */
(function(){
const WORDS=('amber anchor apple arrow autumn bagel bamboo banjo barley basil basket beacon bench berry bicycle birch biscuit blanket blossom boulder bracket branch brass bread breeze brick bridge bronze brook bucket butter button cabin cactus camera canal candle canoe canvas canyon caramel carbon cargo carpet carrot castle cedar cello cement chalk cherry chess chimney cinnamon circle citrus clay cliff clock clover coast cobalt cocoa coconut comet compass copper coral cotton cradle crane crater cricket crystal curtain cushion cypress daisy dolphin domino donkey dragon drum eagle easel echo ember engine falcon feather fennel fern ferry fiddle field flame flint flute forest fossil fountain fox galaxy garden garlic gecko ginger glacier globe goose granite grape gravel guitar hammer harbour harvest hazel helmet heron hickory honey horizon igloo indigo island ivory jacket jaguar jasmine jigsaw jungle kayak kettle kitten koala ladder lagoon lantern laptop lavender lemon lentil lily linen lion lizard lobster lotus magnet mango maple marble meadow melon meteor mirror monsoon mosaic mountain muffin mustard napkin nectar needle nickel noodle nutmeg oasis ocean olive onion orange orbit orchid otter oven oyster paddle palace palm panda papaya paper parcel parrot pebble pencil pepper piano pigeon pillow pine planet plum pocket pony poplar potato prairie prism pumpkin puzzle quartz quill rabbit radish rain raven reef ribbon river robin rocket saddle saffron sail salmon sandal sapphire scarf shadow shell silver sketch slate snow spark spice spoon spring squirrel stable starfish stone summit sunset swan tamarind teapot temple thistle thunder tiger timber toffee topaz tractor tulip tunnel turtle umbrella valley vanilla velvet violet walnut water whistle willow window winter yellow zebra').split(' ');
const CHARS='ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789',MARKS='!@#%*?';
function pick(n){const max=Math.floor(4294967296/n)*n,a=new Uint32Array(1);do{crypto.getRandomValues(a);}while(a[0]>=max);return a[0]%n;}
const S={kind:'words',size:1,pw:'',who:'',people:null,state:'idle',err:'',saved:'',ask:'',busy:false};
function build(){
 if(S.kind==='digits'){let d;do{d=Array.from({length:6},()=>pick(10)).join('');}while(/^(\d)\1+$/.test(d)||'0123456789'.includes(d)||'9876543210'.includes(d));return d;}
 if(S.kind==='words'){const out=[];while(out.length<[4,5,6][S.size]){const w=WORDS[pick(WORDS.length)];if(!out.includes(w))out.push(w);}return out.map(w=>w[0].toUpperCase()+w.slice(1)).join('-')+'-'+(10+pick(90));}
 const n=[14,18,24][S.size];let a;do{a=Array.from({length:n-1},()=>CHARS[pick(CHARS.length)]);a.splice(1+pick(n-2),0,MARKS[pick(MARKS.length)]);a=a.join('');}while(!/[A-Z]/.test(a)||!/[a-z]/.test(a)||!/\d/.test(a));return a;
}
/* 6 digits is for staff logins only, Thulaib asked for it on 21 Dec 2026. The function holds the same rule. */
const okPw=(pw,p)=>(pw.length>=12&&pw===pw.trim())||(!!p&&!!p.six&&/^\d{6}$/.test(pw));
const founder=()=>!!currentUser&&(currentUser.role==='CEO'||currentUser.role==='COO');
const DEMO=[['th','Thulaib','open',1,0,0],['sh','Shiara','open',0,0,0],['nv','Nirvana','open',0,0,1],['my','Maiyantha','none',1,0,0],['nz','Nuwaizer','open',1,1,0],['pv','Pavith','closed',0,1,0]].map(a=>({code:a[0],name:a[1],state:a[2],last:null,can_set:!!a[3],can_close:!!a[4],shared:!!a[5],six:a[0]==='my'||a[0]==='nz'}));
async function api(body){await ensureFreshToken();let r;try{r=await fetch(SB_URL_BASE+'/functions/v1/leads-logins',{method:'POST',headers:getHeaders(),body:JSON.stringify(body)});}catch(e){throw new Error('Cannot reach the login service. Check your connection.');}
 const j=await r.json().catch(()=>({}));if(!r.ok)throw new Error(j.error||'The login service is not switched on yet.');return j;}
async function load(){S.state='loading';paint();try{S.people=isDemoMode?DEMO:(await api({action:'list'})).people;S.state='ready';}catch(e){S.state='failed';S.err=e.message;}paint();}
const person=()=>(S.people||[]).find(p=>p.code===S.who);
function lastSeen(p){return p.last?'last signed in '+new Date(p.last).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric'}):'not signed in yet';}
function line(p){return p.state==='none'?'No login yet':p.state==='closed'?'Closed':'Open, '+lastSeen(p);}
function seg(label,opts,cur,fn){return `<div class="lg-opt"><span class="lg-lab">${label}</span><div class="pf-seg" role="group" aria-label="${label}">${opts.map(([v,t])=>`<button type="button" aria-pressed="${String(cur)===String(v)}" onclick="BBLogins.${fn}('${v}')">${t}</button>`).join('')}</div></div>`;}
function note(){const p=person();return `Business Booster Leads System\nhttps://businessboosterlk.github.io/bb-leads-system/\nTap your name: ${p?p.name:''}\nPassword: ${S.pw}`;}
function paint(){
 const pg=document.getElementById('page-logins');if(!pg||!pg.classList.contains('active'))return;
 const p=person(),can=(S.people||[]).filter(x=>x.can_set&&x.state!=='closed'),mine=p&&currentUser&&p.code===currentUser.code,ok=okPw(S.pw,p);
 pg.innerHTML=`<div class="page-header"><div class="page-label">System</div><h1>Logins</h1><div class="page-sub">Build a password, then save it as someone's login.</div></div>
<div class="lg-grid"><section class="lg-card" id="lgBuilder"><h2>Password builder</h2>
${seg('Style',[['words','Easy to type'],['random','Random'],['digits','6 digits']],S.kind,'kind')}
${S.kind==='digits'?'<p class="lg-note">Easier to guess than the other two. For staff logins only.</p>':seg('Length',S.kind==='words'?[[0,'4 words'],[1,'5 words'],[2,'6 words']]:[[0,'14'],[1,'18'],[2,'24']],S.size,'size')}
<label class="lg-lab" for="lgPw">Password</label><textarea id="lgPw" class="lg-pw" rows="2" spellcheck="false" autocomplete="off" autocapitalize="off" oninput="BBLogins.typed(this)">${esc(S.pw)}</textarea>
<div class="lg-acts"><button type="button" class="btn btn-secondary" onclick="BBLogins.fresh()">New one</button><button type="button" class="btn btn-secondary" onclick="BBLogins.copy()">Copy password</button></div>
<label class="lg-lab" for="lgWho">Save as the login for</label><select id="lgWho" onchange="BBLogins.who(this.value)"${S.state==='ready'?'':' disabled'}><option value="">${S.state==='ready'?'Choose a person':'People not loaded'}</option>${can.map(x=>`<option value="${x.code}"${x.code===S.who?' selected':''}>${esc(x.name)}</option>`).join('')}</select>
${p&&!p.six&&/^\d{6}$/.test(S.pw)?'<p class="lg-note">Your own password needs 12 or more. Pick another style.</p>':''}
${mine?'<p class="lg-note">This changes your own password. It is the same one you use for the Command Centre.</p>':p&&p.state==='open'?`<p class="lg-note">${esc(p.name)}'s old password stops working.</p>`:''}
<button type="button" class="btn btn-primary lg-save${S.busy?' loading':''}" id="lgSave" onclick="BBLogins.save()"${p&&ok&&!S.busy?'':' disabled'}>${p?'Save for '+esc(p.name):'Save login'}</button>
${S.saved&&S.saved===S.who?`<div class="lg-done" role="status"><b>Saved. ${esc(p?p.name:'')} can sign in now.</b><span>Copy it before you leave this page. It is not kept anywhere.</span><button type="button" class="btn btn-secondary" onclick="BBLogins.copyNote()">Copy sign-in message</button></div>`:''}</section>
<section class="lg-card"><h2>People</h2>${S.state==='ready'?S.people.map(x=>`<div class="lg-row" data-code="${x.code}"><div class="lg-who"><b>${esc(x.name)}</b><span>${line(x)}${x.shared?'. Also used by other BB systems, so it is not changed here.':''}</span></div><div class="lg-btns">${S.ask===x.code?`<span class="lg-ask">Close this login?</span><button type="button" class="btn btn-danger" onclick="BBLogins.flip('${x.code}','close')">Yes, close</button><button type="button" class="btn btn-secondary" onclick="BBLogins.ask('')">Keep</button>`:`${x.can_set&&x.state!=='closed'?`<button type="button" class="btn btn-secondary" onclick="BBLogins.start('${x.code}')">${x.state==='none'?'Make login':'New password'}</button>`:''}${x.can_close?(x.state==='closed'?`<button type="button" class="btn btn-secondary" onclick="BBLogins.flip('${x.code}','reopen')">Reopen</button>`:`<button type="button" class="btn btn-danger" onclick="BBLogins.ask('${x.code}')">Close</button>`):''}`}</div></div>`).join(''):S.state==='failed'?`<p class="lg-note">${esc(S.err)}</p><button type="button" class="btn btn-secondary" onclick="BBLogins.load()">Try again</button>`:'<p class="lg-note">Loading the logins</p>'}</section></div>`;
}
async function put(text,msg){try{await navigator.clipboard.writeText(text);toast(msg);}catch(e){const t=document.getElementById('lgPw');if(t){t.focus();t.select();}toast('Copy was blocked. The password is selected, copy it by hand.','error');}}
window.BBLogins={
 render(){if(!founder()){nav('dashboard');return;}if(!S.pw)S.pw=build();paint();if(S.state!=='loading')load();},
 leave(){S.pw='';S.who='';S.saved='';S.ask='';S.people=null;S.state='idle';const pg=document.getElementById('page-logins');if(pg)pg.innerHTML='';},
 load,build,
 kind(v){S.kind=v;S.pw=build();S.saved='';paint();},size(v){S.size=+v;S.pw=build();S.saved='';paint();},fresh(){S.pw=build();S.saved='';paint();},
 typed(t){S.pw=t.value.replace(/[\r\n]/g,'');if(t.value!==S.pw)t.value=S.pw;const b=document.getElementById('lgSave');if(b)b.disabled=!(person()&&okPw(S.pw,person()));const d=document.querySelector('.lg-done');if(d)d.remove();S.saved='';},
 who(v){S.who=v;S.saved='';paint();},start(c){S.who=c;S.pw=build();S.saved='';paint();document.getElementById('lgBuilder').scrollIntoView({behavior:'smooth',block:'start'});},
 copy(){put(S.pw,'Password copied');},copyNote(){put(note(),'Sign-in message copied');},ask(c){S.ask=c;paint();},
 async save(){const p=person();if(!p||S.busy||demoGuard())return;const code=p.code,pw=S.pw;S.busy=true;paint();try{await api({action:'set',code,password:pw});auditLog('LOGIN_SET',p.name);if(S.pw===pw&&S.who===code)S.saved=code;toast('Login saved for '+p.name);const r=await api({action:'list'}).catch(()=>null);if(r)S.people=r.people;}catch(e){toast(e.message,'error');}S.busy=false;paint();},
 async flip(c,action){if(S.busy||demoGuard())return;S.busy=true;const p=S.people.find(x=>x.code===c);try{await api({action,code:c});auditLog('LOGIN_'+action.toUpperCase(),p.name);toast(p.name+(action==='close'?"'s login is closed":"'s login is open again"));const r=await api({action:'list'}).catch(()=>null);if(r)S.people=r.people;}catch(e){toast(e.message,'error');}S.ask='';S.busy=false;paint();}
};
const st=document.createElement('style');st.textContent=`
.lg-grid{display:grid;grid-template-columns:minmax(0,5fr) minmax(0,6fr);gap:20px;align-items:start}
.lg-card{background:var(--surface);border:1px solid var(--border);border-radius:16px;padding:22px}.lg-card h2{font-size:16px;font-weight:700;margin:0 0 16px}
.lg-opt{margin-bottom:14px}.lg-lab{display:block;font-size:13px;font-weight:600;color:var(--text-2);margin:0 0 6px}
.lg-pw{font-size:17px;font-weight:600;line-height:1.45;padding:12px 14px;resize:none;overflow-wrap:anywhere;letter-spacing:.01em}
.lg-acts{display:flex;gap:10px;margin:10px 0 18px}.lg-acts .btn{flex:1}.lg-card .btn{min-height:44px}.lg-card select{min-height:44px;font-size:16px}
.lg-note{font-size:13px;line-height:1.5;color:var(--text-2);margin:10px 0}.lg-save{width:100%;margin-top:12px}
.lg-done{display:flex;flex-direction:column;gap:8px;margin-top:14px;padding:14px;border-radius:12px;background:var(--green-soft);font-size:13px;line-height:1.5;color:var(--text)}
.lg-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:12px 0;border-top:1px solid var(--border)}.lg-row:first-of-type{border-top:0;padding-top:0}
.lg-who{min-width:0}.lg-who b{display:block;font-size:14px}.lg-who span{font-size:13px;line-height:1.45;color:var(--text-2)}
.lg-btns{display:flex;align-items:center;gap:8px;flex-shrink:0}.lg-ask{font-size:13px;color:var(--text-2)}
@media(max-width:900px){.lg-grid{grid-template-columns:minmax(0,1fr);gap:14px}.lg-card{padding:16px}.lg-row{flex-wrap:wrap}.lg-btns{width:100%;flex-wrap:wrap}.lg-btns .btn{flex:1}.lg-ask{width:100%}.pf-seg button{min-height:44px}}
`;document.head.appendChild(st);
})();
