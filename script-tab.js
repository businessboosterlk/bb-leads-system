/* BB Leads System: the SCRIPT tab on a lead, 16 Dec 2026.
   The approved call flow, read like the PDF (BB-WEBSITE-CALL-FLOW.pdf and BB-SOCIAL-CALL-FLOW.pdf), inside the lead.
   Every word comes from call-screen-data.js (built from flow.json, flow-social.json and answer-map.json in
   ~/bb-consultancy/sales/call-flow-2026-12). Nothing is typed here, so the tab and the PDF can never disagree.
   Start the call (call-screen.js) is the step by step screen; this tab is the whole script to read before or during a call.
   Nothing is written to the database. */
(function(){
'use strict';
var D=window.CS_DATA;
var SC={id:null,line:'web',part:'first'};
var PARTS=[['first','First call'],['proposal','After the proposal'],['answers','What answers mean'],['help','Push back and booking']];
var QKEYS=['Why','Today','Hurts','Cost','Goal','Blocker','Who'];

function h(s){return String(s==null?'':s).replace(/[&<>"']/g,function(c){return{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c];});}
function firstName(n){return String(n||'').trim().split(/\s+/)[0]||'';}
/* [x] in the script is a blank: it shows as an orange chip, the same as the PDF. [name] carries the lead's first name. */
function fill(s,L){return h(s).replace(/\[([^\]]+)\]/g,function(m,t){var v=t==='name'&&L?firstName(L.contact_name):'';
 return '<span class="sc-b'+(v?' set':'')+'">'+h(v||t)+'</span>';});}
function pickLine(L){var tab=typeof window.lvOf==='function'?window.lvOf(L).tab:'';
 if(tab==='social')return 'social';if(tab==='web')return 'web';
 var pb=typeof window.playbookLineFor==='function'?window.playbookLineFor(L):null;
 return pb&&pb.key==='dm'?'social':'web';}
function lead(){return (typeof allLeads!=='undefined'?allLeads:[]).find(function(x){return x.id===SC.id;})||null;}
function flow(){return SC.line==='social'?D.social:D.web;}

function stepsHtml(P,L){var k=P.split_after||0,o='';
 P.steps.forEach(function(s,i){
  if(k&&i===k)o+='</ol><div class="sc-part"><h3>'+h(P.title2)+'</h3><p class="sc-sub">'+h(P.sub2)+'</p></div><ol class="sc-steps" start="'+(k+1)+'">';
  var b=(s.say||[]).map(function(x){return '<p class="sc-say">'+fill(x,L)+'</p>';}).join('');
  if(s.qs)b+='<dl class="sc-qs">'+s.qs.map(function(q){return '<dt>'+h(q[0])+'</dt><dd>'+fill(q[1],L)+'</dd>';}).join('')+'</dl>';
  o+='<li><span class="sc-n" aria-hidden="true">'+(i+1)+'</span><div><h4>'+fill(s.n,L)+'</h4>'+b+(s.do?'<p class="sc-do">'+fill(s.do,L)+'</p>':'')+'</div></li>';});
 return '<div class="sc-part"><h3>'+h(P.title)+'</h3><p class="sc-sub">'+h(P.sub)+'</p></div><ol class="sc-steps">'+o+'</ol>';}

/* a table the PDF draws in three columns reads as stacked cards here, so it fits a phone */
function rows(list,heads,L){return '<div class="sc-rows">'+list.map(function(r){
 return '<div class="sc-row"><b>'+fill(r[0],L)+'</b>'+r.slice(1).map(function(c,i){return '<div><span class="sc-k">'+h(heads[i+1]||'')+'</span>'+fill(c,L)+'</div>';}).join('')+'</div>';}).join('')+'</div>';}

function helpHtml(L){var f=flow().help,o='<div class="sc-part"><h3>'+h(f.title)+'</h3><p class="sc-sub">'+h(f.sub)+'</p></div>';
 o+='<h4 class="sc-h">Their problem and our fix</h4>'+rows(f.fixes,['They say','We do','For you that means'],L);
 if(f.tiers)o+='<h4 class="sc-h">'+h(f.tiers_head)+'</h4>'+rows(f.tiers,['Package','Their goal','What they get'],L);
 o+='<h4 class="sc-h">When they push back, always start here</h4><p class="sc-say">'+fill(f.first_reply,L)+'</p><p class="sc-say">'+fill(f.second_reply,L)+'</p>'+rows(f.push,['They say','You say','Then'],L);
 o+='<h4 class="sc-h">'+h(f.closes_head||'Still unsure: pick one, agree with them first, then ask')+'</h4>'+rows(f.closes,['','You say'],L);
 o+='<h4 class="sc-h">Booking the next call while you are still talking</h4>'+rows(f.book,['They say','You say'],L);
 return o;}

function kindsFor(k){var q=D.map.questions[k]||{};
 if(q.kinds_from)return (flow().help.fixes||[]).map(function(r){return {k:r[0],means:q.means,say:q.say+(q.then?' '+q.then:'')};});
 var ks=q.kinds||[];return Array.isArray(ks)?ks:(ks[SC.line]||[]);}
function answersHtml(L){var qs={},o='';
 (flow().first.steps||[]).forEach(function(s){(s.qs||[]).forEach(function(q){qs[q[0]]=q[1];});});
 o+='<div class="sc-part"><h3>The seven questions: what each answer means</h3><p class="sc-sub">For each question: what it tells you, the usual kinds of answer, what each one means and the one line to say next.</p></div>';
 QKEYS.forEach(function(k){var q=D.map.questions[k]||{};
  o+='<section class="sc-q"><div class="sc-qh"><span class="sc-qk">'+h(k)+'</span><span class="sc-qt">'+fill(qs[k]||'',L)+'</span></div>';
  if(q.tells)o+='<p class="sc-tells"><span class="sc-k">It tells you</span>'+h(q.tells)+'</p>';
  o+=kindsFor(k).map(function(x){var p=x.pkg&&D.ladder[x.pkg]?D.ladder[x.pkg].name:'';
   var m=String(x.means||'').replace(/\[package\]/g,p||'the package');
   return '<div class="sc-kind"><b>'+h(x.k)+'</b>'+(x.hint?'<span class="sc-hint">'+h(x.hint)+'</span>':'')+
    (m?'<div><span class="sc-k">It means</span>'+fill(m,L)+'</div>':'')+
    (x.say?'<div><span class="sc-k">Say next</span><span class="sc-line">'+fill(x.say,L)+'</span></div>':'')+'</div>';}).join('');
  if(q.back)o+='<p class="sc-do"><span class="sc-k">Where it comes back</span>'+fill(q.back,L)+'</p>';
  o+='</section>';});
 return o;}

function seg(label,list,cur,fn){return '<div class="sc-seg" role="group" aria-label="'+h(label)+'">'+list.map(function(x){
 return '<button type="button" aria-pressed="'+(x[0]===cur)+'" onclick="'+fn+'(\''+x[0]+'\')">'+h(x[1])+'</button>';}).join('')+'</div>';}

function body(){var L=lead();if(!D)return '<div class="cp-empty">The call script did not load. Refresh the page.</div>';
 var o=seg('Which line',[['web','Website'],['social','Social media']],SC.line,'scLine')+seg('Which part',PARTS,SC.part,'scPart');
 if(SC.part==='first')o+=stepsHtml(flow().first,L);
 else if(SC.part==='proposal')o+=stepsHtml(flow().proposal,L);
 else if(SC.part==='answers')o+=answersHtml(L);
 else o+=helpHtml(L);
 if(L&&typeof window.csOpen==='function'&&(SC.part==='first'||SC.part==='proposal'))o+='<div class="sc-go"><button type="button" class="btn btn-primary" onclick="csOpen('+L.id+')">Start the call, one step at a time</button></div>';
 return o;}
function paint(){var el=document.getElementById('scBody');if(el)el.innerHTML=body();}

/* index.html calls this when it draws the lead. Line and part are picked once per lead, then kept while it stays open. */
window.scTab=function(L){if(SC.id!==L.id){SC.id=L.id;SC.line=pickLine(L);SC.part=/proposal_sent|negotiation/.test(L.stage||'')?'proposal':'first';}
 return '<div id="scBody" class="sc">'+body()+'</div>';};
window.scLine=function(v){SC.line=v;paint();};
window.scPart=function(v){SC.part=v;paint();var el=document.getElementById('scBody');if(el){var p=el.closest('.detail-panel');var t=el.closest('.dp-tab-content');if(p&&t&&p.scrollTop>t.offsetTop)p.scrollTop=t.offsetTop-8;}};

var css='.sc{font-size:14px;line-height:1.5;color:var(--text)}'+
'.sc-seg{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:10px}'+
'.sc-seg button{min-height:40px;padding:8px 14px;border-radius:999px;border:1px solid var(--border);background:var(--surface-2);color:var(--text-2);font:600 13px Inter,system-ui,sans-serif;cursor:pointer}'+
'.sc-seg button[aria-pressed="true"]{background:var(--accent-soft);border-color:var(--accent);color:var(--accent)}'+
'.sc-part{margin:18px 0 10px}.sc-part h3{font:700 18px/1.25 Poppins,Inter,sans-serif;margin:0 0 4px;color:var(--text)}'+
'.sc-sub{color:var(--text-3);font-size:13px;margin:0}'+
'.sc-steps{list-style:none;padding:0;margin:0}.sc-steps li{display:flex;gap:12px;padding:12px 0;border-top:1px solid var(--border)}'+
'.sc-steps li>div{flex:1;min-width:0}.sc-n{flex:0 0 28px;height:28px;border-radius:50%;background:var(--accent);color:#141414;font-weight:700;font-size:13px;display:grid;place-items:center}'+
'.sc-steps h4{font:700 15px/1.3 Poppins,Inter,sans-serif;margin:3px 0 6px;color:var(--text)}'+
'.sc-say{margin:0 0 6px;font-size:15px;line-height:1.55;color:var(--text)}'+
'.sc-do{margin:6px 0 0;font-size:13px;color:var(--text-3);line-height:1.5}'+
'.sc-b{background:rgba(249,115,22,.16);color:#fdba74;border-radius:4px;padding:0 5px;white-space:nowrap}.sc-b.set{background:rgba(249,115,22,.28);color:#fff}'+
'.sc-qs{display:grid;grid-template-columns:76px 1fr;margin:6px 0 4px}.sc-qs dt,.sc-qs dd{padding:7px 0;border-top:1px solid var(--border);margin:0}'+
'.sc-qs dt{font-weight:700;color:var(--text)}.sc-qs dd{font-size:15px;color:var(--text)}'+
'.sc-h{font:700 15px/1.3 Poppins,Inter,sans-serif;margin:18px 0 8px;color:var(--text)}'+
'.sc-rows{display:grid;gap:8px}.sc-row{border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--surface-2)}'+
'.sc-row>b{display:block;margin-bottom:4px;color:var(--text)}.sc-row>div{font-size:13.5px;color:var(--text-2);margin-top:4px}'+
'.sc-k{display:block;font-size:10px;font-weight:700;letter-spacing:.5px;text-transform:uppercase;color:var(--text-3);margin-bottom:1px}'+
'.sc-q{border:1px solid var(--border);border-radius:12px;padding:12px 14px;margin-bottom:10px;background:var(--surface-2)}'+
'.sc-qh{display:flex;gap:10px;align-items:baseline;margin-bottom:8px}.sc-qk{font-weight:700;color:var(--accent);flex:0 0 66px}.sc-qt{font-size:15px;font-weight:600;color:var(--text)}'+
'.sc-tells{margin:0 0 8px;font-size:13.5px;color:var(--text-2)}'+
'.sc-kind{border-top:1px solid var(--border);padding:8px 0;font-size:13.5px;color:var(--text-2)}.sc-kind>b{color:var(--text);font-size:14px}'+
'.sc-kind>div{margin-top:4px}.sc-hint{display:block;color:var(--text-3);font-size:12.5px}.sc-line{color:var(--text);font-weight:500}'+
'.sc-go{margin:14px 0 4px}'+
'@media (max-width:640px){.sc-seg button{flex:1 1 auto}.sc-qs{grid-template-columns:68px 1fr}.sc-qk{flex-basis:58px}}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
})();
