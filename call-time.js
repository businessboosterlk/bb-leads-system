/* CALL TIME, 21 Dec 2026. A call time typed or spoken in the Log activity note ("call today after 5 PM") fills the
   follow-up date and time, and saving then moves the lead's open follow-up instead of adding a second one.
   No outside service: plain rules in this file. When in doubt it reads nothing and the sheet behaves as before,
   because a wrong call alert is worse than none. Checked by call-time.check.mjs. */
(function(root){
'use strict';

/* ---------- the parser: parse(text, now) gives {date,time,passed} or null ---------- */
const WEEK=['sunday','monday','tuesday','wednesday','thursday','friday','saturday'];
const DAY_WORD=/\b(day after tomorrow|tomorrow|tmrw|tmr|today|tonight|this (?:morning|afternoon|evening)|(?:(?:on|next|this) )?(?:sunday|monday|tuesday|wednesday|thursday|friday|saturday)|(?:on|next) (?:mon|tues?|wed|thu(?:rs?)?|fri|sat))\b/g;
/* a date these rules do not work out: better nothing than the wrong day */
const VAGUE=/\b(?:next (?:week|month|year)|weekend|end of (?:the )?(?:week|month)|(?:in|after) (?:a |an |one |two |three |four |five |a few |few |a couple of |couple of )?(?:\d+ ?(?:-|to|or)? ?\d* )?(?:days?|weeks?|months?|years?)|\d{1,2}(?:st|nd|rd|th)|\d{1,2} ?(?:jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*|(?:january|february|march|april|june|july|august|september|october|november|december) \d{1,2}|\d{1,2}\/\d{1,2})\b/;
const LATER=/\b(?:\d+|a|an|one|two|three|four|a few|few|a couple of|couple of) (?:days?|weeks?|months?|years?) (?:later|from now)\b|\b(?:after|in) (?:christmas|new year|the holidays?|avurudu|january|february|march|april|june|july|august|september|october|november|december)\b/;
const CALL=/\b(?:call(?:s|back| back| ?back)?|ring|phone|speak|talk)\b/g;
/* a bare number counts only when it is put as a time and nothing after it turns it into a quantity */
const LEAD_IN=/(?:\b(?:at|after|around|about|by|from|between|today|tomorrow|tmrw|tmr|tonight|morning|afternoon|evening|sunday|monday|tuesday|wednesday|thursday|friday|saturday)|@)\s*$/;
const AFTER_OK=/^\s*(?:$|[,)("':-](?!\s*\d)|(?:o'?clock|today|tomorrow|tmrw|tmr|tonight|onwards|or|on|in|at|to|for|and|about|regarding|she|he|they|we|her|him|as|when|if|then|please|pls|sharp|ish|again|back|this|next|sunday|monday|tuesday|wednesday|thursday|friday|saturday)\b)/;
const UNITS=/^\s*(?:(?:-|to|or|and)\s*\d+\s*)?(?:days?|weeks?|wks?|months?|years?|yrs?|hours?|hrs?|minutes?|mins?|lakhs?|k|m|million|thousand|rs|lkr|posts?|videos?|reels?|people|pax|branch(?:es)?|outlets?|percent|%)(?![a-z])/;
/* the verb nearest the time says whether it is a plan or a story */
const VERB=/\b(had (?:a |the )?(?:call|chat|meeting)|called(?: back)?|rang|phoned|spoke|talked|tried|met|visited|messaged|texted|emailed|sent|answered|contacted|was|were|came|went|no answer|no reply|didn'?t answer|did not answer|didn'?t pick|send|sends|sending|share|deliver|submit|upload|pay|finish)\b|\b(call ?back|calls?|ring|phone|speak|talk|try|contact|remind|follow ?up|meet|said|says|asked|asks|told|wants?|will|free|available|prefers?|please|pls)\b/g;

const pad=n=>String(n).padStart(2,'0');
const dayStr=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const all=(re,s)=>Array.from(s.matchAll(re));

function clean(text){
 return String(text||'')
  .replace(/\b([ap])\.\s?m\.(?=\s+[A-Z]|\s*\n)/gi,'$1m.')/* "5 p.m. She said": the last dot ends the sentence */
  .replace(/\b([ap])\.\s?m\b\.?/gi,'$1m')
  .toLowerCase().replace(/’/g,"'")
  .replace(/\+?\d[\d ()-]{5,}\d/g,m=>m.replace(/\D/g,'').length>=7?' # ':m)/* phone numbers */
  .replace(/(\d)\.(\d\d)(?!\d)/g,'$1~$2').replace(/(\d)\.(\d)/g,'$1_$2')/* 5.30 is kept apart from 5:30; 1.5 is never a time */
  .replace(/\bnoon\b/g,'12pm')
  /* "4-5pm", "between 4 and 5pm": the call starts at the first one */
  .replace(/\b(between \d{1,2}(?:[:~]\d\d)?)\s?(?:and|-|to)\s?\d{1,2}(?:[:~]\d\d)?\s?(am|pm)\b/g,'$1 $2')
  .replace(/(\d{1,2}(?:[:~]\d\d)?)\s?(?:-|–|to)\s?\d{1,2}(?:[:~]\d\d)?\s?(am|pm)\b/g,'$1 $2')
  .replace(/(\d\s?(?:am|pm))\s?(?:-|–|to)\s?\d{1,2}(?:[:~]\d\d)?\s?(?:am|pm)\b/g,'$1');
}

function dayOf(word,now){
 const d=new Date(now.getFullYear(),now.getMonth(),now.getDate());
 if(word==='day after tomorrow')d.setDate(d.getDate()+2);
 else if(/^(tomorrow|tmrw|tmr)$/.test(word))d.setDate(d.getDate()+1);
 else if(!/^(today|tonight|this (morning|afternoon|evening))$/.test(word)){
  const name=word.split(' ').pop(),to=WEEK.findIndex(w=>w.startsWith(name.slice(0,3)));
  let diff=(to-d.getDay()+7)%7;
  if(!diff&&!word.startsWith('this '))diff=7;
  d.setDate(d.getDate()+diff);
 }
 return dayStr(d);
}

function readSentence(s,now){
 const out=[];
 const TIME=/(^|[^\w:~./#-])(\d{1,2})(?:([:~])(\d\d)|(\d\d)(?=\s?[ap]m\b))?(?:ish)?(?:\s?(am|pm))?(?![a-z0-9_:~%/])/g;
 const calls=all(CALL,s),days=all(DAY_WORD,s);
 for(const m of all(TIME,s)){
  const at=m.index+m[1].length,end=m.index+m[0].length,before=s.slice(0,at),after=s.slice(end);
  const sep=m[3]||'',min=m[4]||m[5]||'00',ap=m[6]||'';
  let h=+m[2];
  if(+min>59||h>23||(ap&&(h<1||h>12)))continue;
  if(/(?:\brs\.?|\blkr|\$|#)\s*$/.test(before))continue;
  const seg=before.slice(before.lastIndexOf(',')+1),segEnd=after.split(',')[0],whole=seg+' '+segEnd;
  const near=calls.some(c=>{const gap=c.index<at?s.slice(c.index+c[0].length,at):s.slice(end,c.index);return gap.trim().split(/\s+/).length<=8;});
  if(!ap&&sep!==':'){
   const afterCall=/\b(?:call|ring|phone)(?:\s+(?:me|her|him|them|us|back))?\s*$/.test(before);
   if(!near||!(LEAD_IN.test(before)||(sep&&afterCall)))continue;
   if(UNITS.test(after)||(!sep&&!AFTER_OK.test(after)))continue;
  }
  /* a limit, not a time to ring */
  if(/\b(?:before|till|until)\s+(?:about\s+)?$/.test(before))continue;
  if(/\b(?:don'?t|do not|never|not to|no need to|stop)\s+(?:\w+\s+)?(?:call|ring|phone|speak|talk)/.test(seg))continue;
  if(/\b(?:yesterday|last (?:night|week|month)|ago)\b/.test(whole))continue;
  const verbs=all(VERB,before),verb=verbs.length?verbs[verbs.length-1]:all(VERB,after)[0];
  if(verb&&verb[1])continue;
  /* the day: the one in the same comma part first, else the nearest one in the sentence */
  const gapOf=d=>d.index<at?at-(d.index+d[0].length):d.index-end;
  const segFrom=before.lastIndexOf(',')+1,segTo=end+segEnd.length;
  const mine=days.filter(d=>d.index>=segFrom&&d.index<segTo);
  const day=(mine.length?mine:days).slice().sort((a,b)=>gapOf(a)-gapOf(b))[0];
  const word=day?day[0]:'';
  if(!mine.length&&(VAGUE.test(s)||LATER.test(s)))continue;
  /* opening hours are not a time to ring, unless a call word sits beside them */
  if(!near&&/\b(?:opens?|closes?|closing|opening)\b/.test(whole))continue;
  if(ap){h=h%12+(ap==='pm'?12:0);}
  else if(!m[2].startsWith('0')&&h>=1&&h<=12){
   if(/\b(?:afternoon|evening|tonight|night)\b/.test(whole)){if(h<12)h+=12;}
   else if(!/\bmorning\b/.test(whole)&&h<=6)h+=12;
  }
  const date=word?dayOf(word,now):dayStr(now),time=pad(h)+':'+min;
  const passed=date===dayStr(now)&&time<=pad(now.getHours())+':'+pad(now.getMinutes());
  /* passed today: only the word "today" or "tonight" keeps it, the person typed that on purpose */
  if(passed&&word!=='today'&&word!=='tonight')continue;
  out.push({date,time,passed,near});
 }
 return out;
}

function parse(text,now){
 now=now||new Date();
 const found=clean(text).split(/[.!?;\n|]+/).flatMap(s=>readSentence(s,now));
 const best=found.find(f=>f.near)||found[0];
 return best?{date:best.date,time:best.time,passed:best.passed}:null;
}

/* ---------- the wiring to the Log activity sheet ---------- */
let found=null,applied=false,hand=false,defaults=null;
const $=id=>document.getElementById(id);

function paint(){
 const line=$('act_fuRead'),show=!!found&&applied&&!hand;
 line.hidden=!show;
 if(!show){line.textContent='';return;}
 const when=fuWhen({due_date:found.date,due_time:found.time});
 /* the alerts ring for times 07:00 to 21:00 only, so the line never promises one outside that */
 const text=found.passed?'Read from your note: '+when+'. That time has passed'
  :found.time<'07:00'||found.time>'21:00'?'Set from your note: '+when+'. No call alert at that hour'
  :'Call alert set from your note: '+when;
 if(line.textContent!==text)line.textContent=text;
}
function put(date,time){$('act_fuDate').value=date;$('act_fuTime').value=time;}
function read(){
 const now=new Date();
 found=parse($('act_next').value,now)||parse($('act_summary').value,now);
 if(!hand){
  if(found){$('act_schedFu').checked=true;$('fuFields').style.display='block';put(found.date,found.time);applied=true;}
  else if(applied){put(defaults.date,defaults.time);applied=false;}
 }
 paint();
}
/* called by openLogActivity once the sheet's own defaults are in */
function reset(){found=null;applied=false;hand=false;defaults={date:$('act_fuDate').value,time:$('act_fuTime').value};paint();}
/* true when the follow-up on screen began as a time in the note and that time is still in the note */
function fromNote(){return applied&&!!found;}

if(typeof document!=='undefined'){
 ['act_summary','act_next'].forEach(id=>$(id).addEventListener('input',read));
 ['act_fuDate','act_fuTime','act_schedFu'].forEach(id=>['input','change'].forEach(e=>$(id).addEventListener(e,()=>{hand=true;paint();})));
}
root.CallTime={parse,reset,fromNote};
})(typeof window!=='undefined'?window:globalThis);
