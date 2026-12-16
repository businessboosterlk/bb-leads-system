/* BB Leads System: the CALL SCREEN, 16 Dec 2026.
   One step of the approved call flow on screen at a time, with the lead's own words filled in.
   Words and prices come only from call-screen-data.js (built by build.py from flow.json,
   flow-social.json, answer-map.json, website_quote.py and ladder.py). Nothing is typed here.
   Saves one 'note' activity per call (never a 'call', so the scoreboard does not count it twice).
   Recipe: call-screen/RECIPE.md. Never edit index.html for this: install.py makes the edits. */
(function(){
'use strict';
var D=window.CS_DATA;if(!D)return;
var CS={id:null,lead:null,line:'web',kind:'first',step:0,help:false,a:null};
var TEACH_KEY='bb-call-teach',DRAFT='bb-call-';
var QKEYS=['Why','Today','Hurts','Cost','Goal','Blocker','Who'];

function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function teachOn(){try{return localStorage.getItem(TEACH_KEY)!=='off';}catch(e){return true;}}
function blankA(){return{w:{},k:{},hurts:[],weak:'',good:'',bad:'',liked:'',explain:'',missing:'',seen:'',out:'',next:''};}
function flow(){return CS.line==='social'?D.social:D.web;}
function qmap(k){return D.map.questions[k]||{};}
function kindsFor(k){var q=qmap(k);if(q.kinds_from)return(flow().help.fixes||[]).map(function(r){return{k:r[0]};});
 var ks=q.kinds;if(!ks)return[];return Array.isArray(ks)?ks:(ks[CS.line]||[]);}
function kindObj(k){var v=CS.a.k[k];if(!v)return null;var ks=kindsFor(k);for(var i=0;i<ks.length;i++)if(ks[i].k===v)return ks[i];return null;}
function firstName(n){return String(n||'').trim().split(/\s+/)[0]||'';}
function pkg(){var g=kindObj('Goal');return g&&g.pkg?D.ladder[g.pkg]:null;}
function lcFirst(s){s=String(s||'');return s?s.charAt(0).toLowerCase()+s.slice(1):s;}
function ourFix(t){return lcFirst(String(t||'').replace(/^We\s+/,''));}

/* The value behind each blank. Empty means the blank stays a marked chip. */
function val(tok,ctx){var a=CS.a,L=CS.lead||{},t=tok.toLowerCase(),ko,p;
 switch(t){
 case 'name':return firstName(L.contact_name);
 case 'type of business':return L.industry||'';
 case 'today':ko=kindObj('Today');return a.w.Today||(ko&&ko.fill)||'';
 case 'hurts':return a.w.Hurts||a.hurts.map(lcFirst).join(' and ');
 case 'cost':return a.w.Cost||'';
 case 'goal':case 'their goal':ko=kindObj('Goal');return(ko&&ko.fill)||a.w.Goal||'';
 case 'blocker':return a.bad||a.w.Blocker||'';
 case 'why':return a.w.Why||'';
 case 'who decides':return L.decision_maker||'';
 case 'theirs':return a.weak||'';
 case 'package':p=pkg();return p?p.name:'';
 case 'its price':p=pkg();return p?p.price:'';
 case 'their price':return L.estimated_value?Number(L.estimated_value).toLocaleString('en-GB'):'';
 case 'the site they liked':case 'the page they liked':return a.liked||'';
 case 'the good part':return a.good||'';
 case 'the bad part':return a.bad||'';
 case 'their problem':return ctx&&ctx.problem||'';
 case 'our fix':return ctx&&ctx.fix||'';
 case 'what changes':return ctx&&ctx.changes||'';
 }return '';}
function fill(s,ctx){return h(s).replace(/\[([^\]]+)\]/g,function(m,tok){var v=val(tok,ctx);
 if(v){var cap=tok.charAt(0)===tok.charAt(0).toUpperCase()&&/^[A-Z]/.test(tok);return '<b class="cs-fill">'+h(cap?v.charAt(0).toUpperCase()+v.slice(1):v)+'</b>';}
 return '<span class="cs-blank">'+h(tok)+'</span>';});}
function plain(s,ctx){return String(s).replace(/\[([^\]]+)\]/g,function(m,tok){return val(tok,ctx)||m;});}

/* The say back drops the blocker sentence when they never tried; the proposal one drops the liked part when not seen. */
function sayBack(s){if(CS.kind==='first'&&(CS.a.k.Blocker==='Never tried'))s=s.replace(/\s*(What has stopped it so far is|What went wrong before was) \[blocker\]\./,'');
 if(CS.kind==='proposal'&&CS.a.seen==='Not seen')s=s.replace(/,? and you liked \[the (site|page) they liked\]/,'');return s;}

function matches(){var fx=flow().help.fixes||[],out=[];CS.a.hurts.forEach(function(k){for(var i=0;i<fx.length;i++)if(fx[i][0]===k)out.push({problem:'"'+fx[i][0]+'"',fix:ourFix(fx[i][1]).replace(/\.$/,''),changes:lcFirst(fx[i][2]).replace(/\.$/,'')});});return out;}

/* ---------- steps ---------- */
function steps(){var f=flow(),out=[];
 if(CS.kind==='first'){var st=f.first.steps;
  st.forEach(function(s,i){
   if(s.qs){s.qs.forEach(function(q,j){out.push({t:'q',key:q[0],q:q[1],n:j+1,of:s.qs.length,doTip:s.do,title:q[0]});});return;}
   var o={t:'say',s:s,title:s.n,idx:i};
   if(i===f.first.split_after)o.part2=true;
   if(s.n==='Say it back')o.t='back';
   if(i===f.first.split_after)o.t='jobs';
   if(i===f.first.split_after+1)o.t='price';
   if(i===st.length-1)o.t='next';
   if(i===1)o.form=true;
   out.push(o);});
 }else{var ps=f.proposal.steps;
  ps.forEach(function(s,i){
   if(i===1&&CS.a.seen==='Not seen')return;
   if(i===2&&CS.a.seen==='Seen')return;
   if(s.qs&&i===1){out.push({t:'seen',s:s,title:s.n});return;}
   if(s.qs){s.qs.forEach(function(q,j){out.push({t:'q',key:q[0],q:q[1],n:j+1,of:s.qs.length,doTip:s.do,title:q[0],card:true});});return;}
   var o={t:'say',s:s,title:s.n};
   if(i===0)o.t='open';
   if(s.n==='Say it back')o.t='back';
   if(/^Point to/.test(s.n))o.t='point';
   if(i===ps.length-1)o.t='next';
   out.push(o);});}
 return out;}

/* ---------- render ---------- */
function chip(label,on,fn,arg,cls){return '<button type="button" class="cs-chip'+(on?' on':'')+(cls?' '+cls:'')+'" onclick="'+fn+'('+h(JSON.stringify(arg))+')">'+h(label)+'</button>';}
function sayBlock(lines,label,ctx){return (lines||[]).map(function(l){return '<p class="cs-say">'+fill(l,ctx)+'</p>';}).join('');}
function teach(html){return html?'<div class="cs-teach">'+html+'</div>':'';}
function words(key,ph){var v=CS.a.w[key]||'';return '<label class="cs-lab" for="cs-w-'+key+'">Their exact words</label><textarea id="cs-w-'+key+'" class="cs-words" rows="3" placeholder="'+h(ph||'Write what they say, as they say it')+'" oninput="csWords(\''+key+'\',this.value)">'+h(v)+'</textarea>';}
function field(key,label){return '<label class="cs-lab" for="cs-f-'+key+'">'+h(label)+'</label><textarea id="cs-f-'+key+'" class="cs-words" rows="2" oninput="csField(\''+key+'\',this.value)">'+h(CS.a[key]||'')+'</textarea>';}

function renderQ(o){var q=qmap(o.key),ks=kindsFor(o.key),a=CS.a,html='';
 html+='<div class="cs-eyebrow">'+(o.card?'From the card':'Question')+' '+o.n+' of '+o.of+'</div>';
 html+='<h2 class="cs-q">'+fill(o.q)+'</h2>';
 html+=teach(q.tells?'<p><b>What it tells you.</b> '+h(q.tells)+'</p>':'');
 if(o.card){var have=o.key==='Hurts'?CS.lead.pain_points:o.key==='Who'?CS.lead.decision_maker:'';
  if(have)html+='<p class="cs-card">On the card: '+h(have)+'</p>';}
 html+=words(o.key);
 if(ks.length){html+='<div class="cs-lab">What kind of answer</div><div class="cs-chips">';
  ks.forEach(function(k){var on=q.multi?a.hurts.indexOf(k.k)>=0:a.k[o.key]===k.k;html+=chip(k.k,on,'csKind',[o.key,k.k]);});html+='</div>';}
 var ko=kindObj(o.key),said='';
 if(q.multi&&a.hurts.length){said='<div class="cs-next"><div class="cs-eyebrow">Say next</div><p class="cs-say">'+fill(q.say)+'</p>'+(q.then?'<p class="cs-say cs-then">'+fill(q.then)+'</p>':'')+'</div>'+teach('<p>'+h(q.means)+'</p>');}
 else if(ko){var means=String(ko.means||'').replace('[package]',(pkg()||{}).name||'[package]');
  said=teach('<p><b>What it means.</b> '+h(means)+'</p>');
  var ns=ko.say||(o.key==='Goal'?q.say:'');
  if(ns)said='<div class="cs-next"><div class="cs-eyebrow">Say next</div><p class="cs-say">'+fill(ns)+'</p></div>'+said;
  if(o.key==='Goal'&&pkg())said+='<p class="cs-card">Package: <b>'+h(pkg().name)+'</b>, '+h(pkg().price)+' a month</p>';
  if(ko.parts)said+=field('good','What was good about it')+field('bad','What let them down');}
 html+=said;
 html+=teach((q.back?'<p><b>Comes back.</b> '+fill(q.back)+'</p>':'')+(o.n===1&&o.doTip?'<p><b>Tip.</b> '+fill(o.doTip)+'</p>':''));
 return html;}

function jobsChips(){var js=D.map.jobs[CS.line==='social'?'social':'web'];return '<div class="cs-lab">Their weak job</div><div class="cs-chips">'+js.map(function(j){return chip(j,CS.a.weak===j,'csWeak',j);}).join('')+'</div>';}

function renderSay(o){var s=o.s,html='',a=CS.a;
 if(o.part2)html+='<div class="cs-part"><b>'+h(flow().first.title2)+'</b><span>'+h(flow().first.sub2)+'</span></div>';
 html+='<h2 class="cs-title">'+h(s.n)+'</h2>';
 if(o.t==='back'){html+=sayBlock((s.say||[]).map(function(l,i){return i===0?sayBack(l):l;}));}
 else if(o.t==='jobs'){html+=jobsChips();var ms=matches(),L=s.say||[];
  html+='<p class="cs-say">'+fill(L[0])+'</p>';
  if(ms.length)ms.forEach(function(m){html+='<p class="cs-say cs-match">'+fill(L[1],m)+'</p>';});
  else html+='<p class="cs-say cs-match">'+fill(L[1])+'</p>'+teach('<p>Tap one or two kinds on the Hurts question and each one fills a line here.</p>');
  if(a.k.Blocker==='Tried and let down')html+='<p class="cs-say">'+fill(L[2])+'</p>';
  for(var i=3;i<L.length;i++)html+='<p class="cs-say">'+fill(L[i])+'</p>';}
 else if(o.t==='point'){var pm=matches();html+=jobsChips();
  (pm.length?pm:[null]).forEach(function(m){html+=sayBlock(s.say,'',m);});}
 else if(o.t==='price'){var cq=qmap('Cost');if(a.w.Cost&&cq.price_say)html+='<p class="cs-say cs-then">'+fill(cq.price_say)+'</p>';
  html+=sayBlock(s.say);
  if(a.k.Who==='Someone else decides')html+='<p class="cs-warn">Someone else decides. Do not ask for a yes: book 15 minutes with both.</p>';
  if(a.k.Goal==='Orders')html+='<p class="cs-warn">They want orders. An online shop costs more than the five pages: say so now.</p>';
  if(CS.line==='social'&&flow().help.tiers)html+=tiers();}
 else html+=sayBlock(s.say);
 if(o.form){var n=(CS.lead.notes||'').trim();html+='<div class="cs-card"><div class="cs-eyebrow">Their form</div>'+(n?h(n).replace(/\n/g,'<br>'):'Nothing on the card. Ask it.')+'</div>';}
 if(o.t==='open'){html+='<div class="cs-lab">Did they look?</div><div class="cs-chips">'+chip('Seen',a.seen==='Seen','csSeen','Seen')+chip('Not seen',a.seen==='Not seen','csSeen','Not seen')+'</div>';}
 if(o.t==='next')html+=nextBlock();
 html+=teach(s.do?'<p><b>Do.</b> '+fill(s.do)+'</p>':'');
 return html;}

function renderSeen(o){var s=o.s,html='<h2 class="cs-title">'+h(s.n)+'</h2>',keys={Liked:'liked',Explain:'explain',Missing:'missing'};
 s.qs.forEach(function(q){html+='<p class="cs-say">'+fill(q[1])+'</p>'+field(keys[q[0]]||q[0].toLowerCase(),'Their words: '+q[0].toLowerCase());});
 html+=teach(s.do?'<p><b>Do.</b> '+fill(s.do)+'</p>':'');return html;}

function nextBlock(){var a=CS.a,o=['Yes','Not yet','Partner decides'];
 return '<div class="cs-lab">How did it end</div><div class="cs-chips">'+o.map(function(x){return chip(x,a.out===x,'csOut',x);}).join('')+'</div>'
  +field('next','Next step, with a day and a time')
  +'<button type="button" class="cs-save" onclick="csSave()">Save the answers to the lead</button>'
  +teach('<p>Saving writes one note on the lead with their words. Then tap the call outcome on the lead, as usual.</p>');}

function tiers(){var f=flow().help;return '<div class="cs-help-h">'+h(f.tiers_head)+'</div><div class="cs-table">'+f.tiers.map(function(r){var on=pkg()&&r[0].indexOf(pkg().name)===0;return '<div class="cs-row'+(on?' on':'')+'"><b>'+h(r[0])+'</b><span>'+h(r[1])+'</span><span class="cs-dim">'+h(r[2])+'</span></div>';}).join('')+'</div>';}

function renderHelp(){var f=flow().help,html='<div class="cs-help-top"><b>'+h(f.title)+'</b><span>'+h(f.sub)+'</span></div>';
 html+='<div class="cs-help-h">Ready answers</div><div class="cs-table">'+f.fixes.map(function(r){var on=CS.a.hurts.indexOf(r[0])>=0;return '<div class="cs-row'+(on?' on':'')+'"><b>'+h(r[0])+'</b><span>'+h(r[1])+'</span><span class="cs-dim">'+h(r[2])+'</span></div>';}).join('')+'</div>';
 html+='<div class="cs-help-h">They push back</div><p class="cs-say cs-sm"><span class="cs-dim">First reply.</span> '+fill(f.first_reply)+'</p><p class="cs-say cs-sm"><span class="cs-dim">Second reply.</span> '+fill(f.second_reply)+'</p>';
 var wb=qmap('Why');
 html+='<div class="cs-table">'+f.push.map(function(r){var x=(/think about it/i.test(r[0])&&wb.back_say&&CS.a.w.Why)?'<span class="cs-say cs-sm">'+fill(wb.back_say)+'</span>':'';return '<div class="cs-row"><b>'+h(r[0])+'</b><span class="cs-say cs-sm">'+fill(r[1])+'</span>'+x+'<span class="cs-dim">'+fill(r[2])+'</span></div>';}).join('')+'</div>';
 html+='<div class="cs-help-h">'+h(f.closes_head)+'</div><div class="cs-table">'+f.closes.map(function(r){return '<div class="cs-row"><b>'+h(r[0])+'</b><span class="cs-say cs-sm">'+fill(r[1])+'</span></div>';}).join('')+'</div>';
 html+='<div class="cs-help-h">Booking the next call</div><div class="cs-table">'+f.book.map(function(r){return '<div class="cs-row"><b>'+h(r[0])+'</b><span class="cs-say cs-sm">'+fill(r[1])+'</span></div>';}).join('')+'</div>';
 if(f.tiers)html+=tiers();
 return html;}

function render(){var ov=document.getElementById('csOverlay');if(!ov)return;var st=steps();if(CS.step>=st.length)CS.step=st.length-1;if(CS.step<0)CS.step=0;
 var o=st[CS.step],L=CS.lead,body=o.t==='q'?renderQ(o):o.t==='seen'?renderSeen(o):renderSay(o);
 var f=flow(),p2=st.findIndex(function(x){return x.part2;}),title=CS.kind==='first'?(p2>=0&&CS.step>=p2?f.first.title2:f.first.title):f.proposal.title;
 var rail=st.map(function(s,i){return '<button type="button" class="cs-rail-i'+(i===CS.step?' on':'')+'" onclick="csGo('+i+')"><span>'+(i+1)+'</span>'+h(s.title)+'</button>';}).join('');
 var sys=(CS.lineNote?'<p class="cs-warn">'+h(CS.lineNote)+'</p>':'');
 ov.querySelector('.cs-root').className='cs-root'+(teachOn()?'':' cs-lean')+(CS.help?' cs-help-on':'');
 ov.querySelector('.cs-head').innerHTML='<button type="button" class="cs-x" aria-label="Back to the lead" onclick="csExit()">&#x2715;</button>'
  +'<div class="cs-who"><b data-may-cut>'+h(L.name||'Lead')+'</b><span data-may-cut>'+h(title)+'</span></div>'
  +'<button type="button" class="cs-helpbtn'+(CS.help?' on':'')+'" onclick="csHelp()">Help</button>';
 ov.querySelector('.cs-tools').innerHTML='<div class="cs-seg">'+chip('Website',CS.line==='web','csLine','web','cs-s')+chip('Social media',CS.line==='social','csLine','social','cs-s')+'</div>'
  +'<div class="cs-seg">'+chip('First call',CS.kind==='first','csKindCall','first','cs-s')+chip('After the proposal',CS.kind==='proposal','csKindCall','proposal','cs-s')+'</div>'
  +'<button type="button" class="cs-chip cs-s" onclick="csTeach()">'+(teachOn()?'Hide the help text':'Show the help text')+'</button>';
 ov.querySelector('.cs-rail').innerHTML=rail;
 ov.querySelector('.cs-main').innerHTML='<div class="cs-step">Step '+(CS.step+1)+' of '+st.length+'</div>'+sys+body;
 ov.querySelector('.cs-help').innerHTML=renderHelp();
 ov.querySelector('.cs-foot').innerHTML='<button type="button" class="cs-nav" onclick="csGo('+(CS.step-1)+')"'+(CS.step===0?' disabled':'')+'>Back</button>'
  +'<span class="cs-count">'+(CS.step+1)+' / '+st.length+'</span>'
  +(CS.step<st.length-1?'<button type="button" class="cs-nav cs-go" onclick="csGo('+(CS.step+1)+')">Next<small>'+h(st[CS.step+1].title)+'</small></button>':'<button type="button" class="cs-nav cs-go" onclick="csSave()">Save</button>');}

/* ---------- state ---------- */
function saveDraft(){try{localStorage.setItem(DRAFT+CS.id,JSON.stringify({a:CS.a,line:CS.line,kind:CS.kind,step:CS.step}));}catch(e){}}
function lastAnswers(id){var acts=(typeof allActivities!=='undefined'?allActivities:[]).filter(function(x){return x.pipeline_id===id&&/^Call answers/.test(x.summary||'');}).sort(function(x,y){return new Date(y.created_at)-new Date(x.created_at);});
 var a=blankA();if(!acts.length)return null;
 String(acts[0].talking_points||'').split('\n').forEach(function(line){var m=line.match(/^(\w[\w ]*?)(?: \[(.+?)\])?: (.*)$/);if(!m)return;var k=m[1],kind=m[2],v=m[3];
  if(QKEYS.indexOf(k)>=0){if(v&&v!=='-')a.w[k]=v;if(kind){if(k==='Hurts')a.hurts=kind.split(' + ');else a.k[k]=kind;}}
  else{var map={'Good part':'good','Let down':'bad','Weak job':'weak','Liked':'liked','Explain':'explain','Missing':'missing','Seen':'seen'};if(map[k])a[map[k]]=v;}});
 return a;}
function pickLine(L){var tab=typeof window.lvOf==='function'?window.lvOf(L).tab:'';CS.lineNote='';
 if(tab==='social')return 'social';if(tab==='web')return 'web';
 var pb=typeof window.playbookLineFor==='function'?window.playbookLineFor(L):null;var k=pb&&pb.key;
 if(k==='dm')return 'social';
 if(k==='sys'||tab==='sys'){CS.lineNote='Systems lead: there is no systems call flow yet, so this uses the website flow.';return 'web';}
 return 'web';}

window.csOpen=function(id){var L=(typeof allLeads!=='undefined'?allLeads:[]).find(function(x){return x.id===id;});if(!L)return;
 CS.id=id;CS.lead=L;CS.help=!!(window.matchMedia&&matchMedia('(min-width:1024px)').matches);var d=null;try{d=JSON.parse(localStorage.getItem(DRAFT+id)||'null');}catch(e){}
 CS.line=pickLine(L);CS.kind=/proposal_sent|negotiation/.test(L.stage||'')?'proposal':'first';CS.step=0;
 if(d&&d.a){CS.a=d.a;CS.line=d.line||CS.line;CS.kind=d.kind||CS.kind;CS.step=d.step||0;}
 else{CS.a=lastAnswers(id)||blankA();}
 var ov=document.getElementById('csOverlay');
 if(!ov){ov=document.createElement('div');ov.id='csOverlay';ov.className='modal-overlay cs-ov';ov.setAttribute('role','dialog');ov.setAttribute('aria-label','Call screen');
  ov.innerHTML='<button type="button" hidden data-close onclick="csClose(\'back\')"></button><div class="cs-root"><header class="cs-head"></header><div class="cs-tools"></div><nav class="cs-rail"></nav><main class="cs-main"></main><aside class="cs-help"></aside><footer class="cs-foot"></footer></div>';
  document.body.appendChild(ov);}
 render();ov.classList.add('open');ov.querySelector('.cs-main').scrollTop=0;
 if(window.BBF&&BBF.closeAllBut)BBF.closeAllBut(ov);else if(typeof closeDetail==='function')closeDetail();};
/* Back pressed: BBF clicks the hidden button. Close, let BBF unlock, then the lead opens again on a fresh history step. */
window.csClose=function(){var ov=document.getElementById('csOverlay');if(!ov)return;saveDraft();ov.classList.remove('open');var id=CS.id;
 setTimeout(function(){if(typeof openDetail==='function'&&id)openDetail(id);},60);};
/* The cross: swap straight back to the lead in the same tick, history untouched. */
window.csExit=function(){var ov=document.getElementById('csOverlay');if(!ov)return;saveDraft();if(typeof openDetail==='function')openDetail(CS.id);ov.classList.remove('open');};
window.csGo=function(i){CS.step=i;saveDraft();render();var m=document.querySelector('#csOverlay .cs-main');if(m)m.scrollTop=0;};
window.csWords=function(k,v){CS.a.w[k]=v;saveDraft();};
window.csField=function(k,v){CS.a[k]=v;saveDraft();};
window.csKind=function(arg){var k=arg[0],v=arg[1],a=CS.a;
 if(qmap(k).multi){var i=a.hurts.indexOf(v);if(i>=0)a.hurts.splice(i,1);else a.hurts.push(v);}
 else{a.k[k]=a.k[k]===v?'':v;if(k==='Today'){var ko=kindObj('Today');if(ko&&ko.job)a.weak=ko.job;}}
 saveDraft();render();};
window.csWeak=function(j){CS.a.weak=CS.a.weak===j?'':j;saveDraft();render();};
window.csSeen=function(v){CS.a.seen=CS.a.seen===v?'':v;saveDraft();render();};
window.csOut=function(v){CS.a.out=CS.a.out===v?'':v;saveDraft();render();};
window.csLine=function(v){CS.line=v;CS.lineNote='';CS.step=0;saveDraft();render();};
window.csKindCall=function(v){CS.kind=v;CS.step=0;saveDraft();render();};
window.csHelp=function(){CS.help=!CS.help;render();};
window.csTeach=function(){try{localStorage.setItem(TEACH_KEY,teachOn()?'off':'on');}catch(e){}render();};

function strip(s){return String(s||'').replace(/<[^>]+>/g,'');}
window.csSave=async function(){if(typeof demoGuard==='function'&&demoGuard())return;var a=CS.a,L=CS.lead;if(!L)return;
 var lines=[];QKEYS.forEach(function(k){var kind=k==='Hurts'?a.hurts.join(' + '):(a.k[k]||'');var w=a.w[k]||'';if(!w&&!kind)return;lines.push(k+(kind?' ['+kind+']':'')+': '+(w||'-'));});
 [['Good part','good'],['Let down','bad'],['Weak job','weak'],['Liked','liked'],['Explain','explain'],['Missing','missing'],['Seen','seen']].forEach(function(p){if(a[p[1]])lines.push(p[0]+': '+String(a[p[1]]).replace(/\n/g,' '));});
 if(!lines.length&&!a.out&&!a.next){toast('Nothing to save yet','error');return;}
 var f=flow(),bs=(CS.kind==='first'?f.first.steps:f.proposal.steps).filter(function(s){return s.n==='Say it back';})[0];
 var back=bs?strip(plain(sayBack(bs.say[0]))):'';
 var data={pipeline_id:L.id,type:'note',summary:'Call answers ('+(CS.kind==='first'?'first call':'after the proposal')+', '+(CS.line==='social'?'social media':'website')+(a.out?', '+a.out:'')+'): '+back,
  talking_points:lines.join('\n')||null,pain_points_discovered:a.w.Hurts||a.hurts.join('; ')||null,objections_raised:a.bad||a.w.Blocker||null,
  next_step:a.next||null,outcome:null,logged_by:typeof currentUser!=='undefined'&&currentUser&&currentUser.name?currentUser.name.toUpperCase():null};
 var upd={last_contact_at:new Date().toISOString()};
 function add(old,v){if(!v)return null;old=old||'';return old.toLowerCase().indexOf(v.toLowerCase())>=0?null:(old?old+'; '+v:v);}
 var pp=add(L.pain_points,data.pain_points_discovered);if(pp)upd.pain_points=pp;
 var ob=add(L.objections,data.objections_raised);if(ob)upd.objections=ob;
 if(a.k.Who==='Someone else decides'&&a.w.Who&&!L.decision_maker)upd.decision_maker=a.w.Who;
 if(a.next)upd.next_action=a.next;
 var ok=await sbPatch('pipeline',L.id,upd);if(!ok)return;Object.assign(L,upd);
 var r=await sbPost('lead_activities',data);if(!r)return;if(typeof allActivities!=='undefined')allActivities.unshift(r[0]);
 try{localStorage.removeItem(DRAFT+L.id);}catch(e){}
 if(typeof auditLog==='function')auditLog('CALL_ANSWERS','call screen on lead ID:'+L.id);
 toast('Call answers saved to the lead');};

/* The button on the lead's Call tab. */
window.csEntry=function(L){var line=pickLine(L)==='social'?'Social media':'Website',kind=/proposal_sent|negotiation/.test(L.stage||'')?'after the proposal':'first call';
 return '<button type="button" class="cs-entry" onclick="csOpen('+Number(L.id)+')"><b>Start the call</b><span>'+line+' line, '+kind+'. The questions, what each answer means and what to say next.</span></button>';};

var css=`
.cs-entry{display:block;width:100%;text-align:left;background:var(--accent);color:#fff;border:0;border-radius:var(--radius-md,12px);padding:14px 16px;margin:0 0 14px;cursor:pointer;font:inherit}
.cs-entry b{display:block;font-size:17px;font-family:Poppins,-apple-system,Inter,sans-serif}
.cs-entry span{display:block;font-size:13px;opacity:.92;margin-top:2px}
.modal-overlay.cs-ov{z-index:210;padding:0;background:var(--bg);align-items:stretch;justify-content:stretch}
.cs-ov .cs-root{width:100%;height:100%;display:grid;grid-template-columns:1fr;grid-template-rows:auto auto 1fr auto;grid-template-areas:"head" "tools" "main" "foot";color:var(--text);font-family:-apple-system,Inter,sans-serif;position:relative;overflow:hidden}
.cs-head{grid-area:head;display:flex;align-items:center;gap:10px;padding:calc(10px + var(--sat,0px)) 14px 10px;border-bottom:1px solid var(--border);background:var(--surface)}
.cs-x{width:44px;height:44px;border-radius:10px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text);font-size:18px;cursor:pointer;flex:none}
.cs-who{flex:1;min-width:0}
.cs-who b{display:block;font-size:16px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-who span{display:block;font-size:12px;color:var(--text-3);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-helpbtn{height:44px;padding:0 16px;border-radius:10px;border:1px solid var(--accent);background:transparent;color:var(--accent);font-weight:600;font-size:15px;cursor:pointer;flex:none}
.cs-helpbtn.on{background:var(--accent);color:#fff}
.cs-tools{grid-area:tools;display:flex;flex-wrap:wrap;gap:8px;padding:8px 14px;border-bottom:1px solid var(--border);overflow-x:auto}
.cs-seg{display:flex;gap:4px}
.cs-rail{grid-area:rail;display:none}
.cs-main{grid-area:main;overflow-y:auto;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;padding:18px 16px 28px}
.cs-help{grid-area:main;display:none;overflow-y:auto;overscroll-behavior:contain;padding:16px;background:var(--surface);z-index:2}
.cs-help-on .cs-help{display:block}
.cs-foot{grid-area:foot;display:flex;align-items:center;gap:10px;padding:10px 14px calc(10px + var(--sab,0px));border-top:1px solid var(--border);background:var(--surface)}
.cs-nav{height:48px;padding:0 16px;border-radius:12px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text);font-size:15px;font-weight:600;cursor:pointer;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.cs-nav:disabled{opacity:.35;cursor:default}
.cs-go{flex:1;background:var(--accent);border-color:var(--accent);color:#fff;text-align:center;height:auto;min-height:48px;padding:6px 14px;white-space:normal;line-height:1.25}
.cs-go small{display:block;font-size:12px;font-weight:500;opacity:.9}
.cs-count{font-size:13px;color:var(--text-3);flex:none}
.cs-step,.cs-eyebrow{font-size:12px;letter-spacing:.06em;text-transform:uppercase;color:var(--text-3);font-weight:600;margin-bottom:6px}
.cs-q{font-family:Poppins,-apple-system,Inter,sans-serif;font-size:24px;line-height:1.3;font-weight:600;margin:4px 0 14px}
.cs-title{font-family:Poppins,-apple-system,Inter,sans-serif;font-size:21px;line-height:1.3;font-weight:600;margin:4px 0 12px}
.cs-say{font-size:19px;line-height:1.5;margin:0 0 14px}
.cs-say.cs-sm{font-size:16px;margin:0}
.cs-then{color:var(--text-2)}
.cs-match{border-left:3px solid var(--accent);padding-left:12px}
.cs-fill{color:var(--accent);font-weight:600}
.cs-blank{display:inline-block;padding:0 6px;border-radius:6px;border:1px dashed var(--border-strong);color:var(--text-3);font-size:.85em}
.cs-lab{display:block;font-size:13px;font-weight:600;color:var(--text-2);margin:14px 0 6px}
.cs-words{width:100%;box-sizing:border-box;font-size:16px;line-height:1.45;padding:12px;border-radius:12px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text);font-family:inherit;resize:vertical}
.cs-words:focus{outline:2px solid var(--accent);outline-offset:1px}
.cs-chips{display:flex;flex-wrap:wrap;gap:8px;margin-bottom:16px}
.cs-chip{min-height:44px;padding:8px 14px;border-radius:22px;border:1px solid var(--border-strong);background:var(--surface-2);color:var(--text);font-size:15px;cursor:pointer;font-family:inherit;text-align:left}
.cs-chip.on{background:var(--accent-soft);border-color:var(--accent);color:var(--accent);font-weight:600}
.cs-chip.cs-s{min-height:36px;padding:4px 12px;font-size:13px;border-radius:18px;white-space:nowrap}
.cs-next{margin:16px 0 4px;padding:14px;border-radius:12px;background:var(--surface-2);border:1px solid var(--border)}
.cs-next .cs-say{margin:0}
.cs-teach{font-size:15px;line-height:1.5;color:var(--text-2);margin:12px 0}
.cs-teach p{margin:0 0 6px}
.cs-lean .cs-teach{display:none}
.cs-card{font-size:15px;line-height:1.5;padding:12px;border-radius:12px;border:1px solid var(--border);background:var(--surface);margin:12px 0;color:var(--text-2)}
.cs-warn{font-size:15px;line-height:1.45;padding:10px 12px;border-radius:10px;border:1px solid var(--accent);color:var(--text);margin:12px 0}
.cs-part{display:flex;flex-direction:column;gap:2px;padding:12px;border-radius:12px;background:var(--accent-soft);margin:0 0 14px;font-size:14px}
.cs-part b{color:var(--accent)}
.cs-save{display:block;width:100%;min-height:52px;margin:16px 0 0;border:0;border-radius:12px;background:var(--accent);color:#fff;font-size:16px;font-weight:600;cursor:pointer}
.cs-help-top{display:flex;flex-direction:column;gap:2px;margin-bottom:6px;font-size:14px}
.cs-help-top span{color:var(--text-3)}
.cs-help-h{font-size:13px;font-weight:700;color:var(--text-2);margin:18px 0 8px;text-transform:uppercase;letter-spacing:.05em}
.cs-table{display:flex;flex-direction:column;gap:8px}
.cs-row{display:flex;flex-direction:column;gap:4px;padding:10px 12px;border-radius:10px;border:1px solid var(--border);font-size:15px;line-height:1.45}
.cs-row.on{border-color:var(--accent)}
.cs-dim{color:var(--text-3);font-size:14px}
@media(min-width:1024px){
 .cs-ov .cs-root{grid-template-columns:250px minmax(0,1fr) 380px;grid-template-areas:"head head head" "tools tools tools" "rail main help" "rail foot help"}
 .cs-head{padding:12px 24px}
 .cs-tools{padding:8px 24px}
 .cs-rail{display:block;overflow-y:auto;border-right:1px solid var(--border);padding:12px 10px;background:var(--surface)}
 .cs-rail-i{display:flex;gap:10px;align-items:baseline;width:100%;text-align:left;padding:9px 10px;border:0;border-radius:9px;background:transparent;color:var(--text-2);font-size:14px;cursor:pointer;font-family:inherit}
 .cs-rail-i span{color:var(--text-3);font-size:12px;min-width:16px}
 .cs-rail-i.on{background:var(--accent-soft);color:var(--accent);font-weight:600}
 .cs-main{padding:28px 40px 40px;max-width:820px}
 .cs-help{grid-area:help;display:none;border-left:1px solid var(--border)}
 .cs-help-on .cs-help{display:block}
 .cs-help-on.cs-root{grid-template-columns:250px minmax(0,1fr) 380px}
 .cs-root:not(.cs-help-on){grid-template-columns:250px minmax(0,1fr) 0}
 .cs-foot{padding:12px 40px}
 .cs-go{flex:0 1 auto;min-width:240px;margin-left:auto}
 .cs-q{font-size:30px}
 .cs-say{font-size:21px}
}`;
var st=document.createElement('style');st.id='csStyle';st.textContent=css;document.head.appendChild(st);
})();
