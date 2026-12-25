'use strict';
{
/* ---------- helpers ---------- */
const $=i=>document.getElementById(i), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const {tr,loc}=lang,{THEMES,isHex}=themes;
const {pad,iso,dt,add,diff,monday,weekday,occurs,nextDue,parse,reminders,upcoming}=lib,today=()=>iso(new Date());
const fmt=(s,o)=>dt(s).toLocaleDateString(loc(),o), short=s=>fmt(s,{day:'numeric',month:'short'}), long=s=>fmt(s,{weekday:'long',day:'numeric',month:'long'});
const near=s=>{const n=diff(today(),s);return n===0?tr('Today'):n===1?tr('Tomorrow'):n===-1?tr('Yesterday'):fmt(s,{weekday:'short',day:'numeric',month:'short'})};
const mins=m=>m<60?tr('{0} min',m):tr('{0} h',Math.floor(m/60))+(m%60?' '+tr('{0} min',m%60):''),cap1=t=>t&&t[0].toLocaleUpperCase(loc())+t.slice(1);
const wd1=i=>fmt(add('2027-01-04',i),{weekday:'narrow'}); // the first letter of Monday and so on
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const SLEEP=24; // the most hours a night can have, the same everywhere
const TK='pinknight-timer';
const REP=[['','Never'],['d','Every day'],['w','Every week'],['b','Every two weeks'],['m','Every month'],['y','Every year']];
const STAGES=['Idea','Scripting','Editing','Scheduled','Posted'];

/* what can be saved, and the form for each: [key,label,type,options] */
const K={
 task:['to-do',[['text','What is it?','text'],['day','Day','date'],['min','Your time guess','sel',[[5,'5 min'],[15,'15 min'],[30,'30 min'],[60,'1 hour'],[120,'2 hours']]],['star','This one matters most','check'],['steps','Tiny steps, one per line','lines']]],
 event:['date',[['text','What is it?','text'],['day','Day','date!'],['time','Time, if any','time'],['prep','Getting ready and travel','sel',[[0,'None'],[15,'15 min'],[30,'30 min'],[45,'45 min'],[60,'1 hour'],[90,'1.5 hours'],[120,'2 hours']]],['rep','Repeats','sel',REP],['wd','On these days','days']]],
 bill:['bill or subscription',[['text','Name','text'],['amount','Amount','num'],['day','Next due','date!'],['rep','Repeats','sel',REP.filter(r=>r[0]!=='d')],['type','Type','sel',[['bill','Bill'],['sub','Subscription'],['buy','Something I rebuy']]]]],
 money:['money entry',[['text','What for?','text'],['amount','Amount','num'],['dir','Direction','sel',[['out','Spent'],['in','Came in']]],['day','Day','date!'],['cat','Category','text?']]],
 budget:['budget',[['text','Category','text'],['amount','Limit each month','num']]],
 saving:['savings goal',[['text','Saving for','text'],['saved','Saved so far','num'],['amount','Goal','num']]],
 habit:['habit',[['text','Habit','text'],['goal','Times a week','sel',[1,2,3,4,5,6,7].map(n=>[n,n+''])]]],
 routine:['routine',[['text','Name','text'],['when','Clears itself','sel',[['d','Every day'],['w','Every week'],['m','Every month']]],['steps','Steps, one per line','lines']]],
 since:['day counter',[['text','Days since…','text'],['day','Counting from','date!'],['best','Longest so far, in days','num']]],
 map:['map',[['text','What is this map about?','text']]],
 book:['book',[['text','Title','text'],['author','Author','text?'],['status','Where is it?','sel',[['next','Up next'],['reading','Reading now'],['done','Finished']]],['at','Page you are on','num'],['pages','Pages in total','num']]],
 vision:['dream',[['text','Caption','text'],['photo','Photo','photo']]],
 goal:['goal',[['text','Goal','text'],['steps','Steps, one per line','lines']]],
 bucket:['bucket list idea',[['text','I want to…','text']]],
 person:['person',[['text','Name','text'],['day','Birthday','date'],['note','Gift ideas, things to remember','area']]],
 trip:['trip',[['text','Where to?','text'],['day','Leaving','date'],['note','Packing and notes','area']]],
 journal:['journal page',[['text','Title','text'],['day','Day','date!'],['note','Write','area']]],
 wish:['wish',[['text','What is it?','text'],['amount','Price','num']]],
 post:['post',[['text','Idea','text'],['stage','Stage','sel',STAGES.map(s=>[s,s])],['day','Posting day','date'],['note','Notes','area']]],
 verse:['verse',[['text','Verse','area!'],['ref','Where it is from','text?']]],
 prayer:['prayer',[['text','Prayer','text'],['note','Notes','area']]]
};
const FOLD=[['year','My 2027'],['maps','Maps'],['vision','Vision board'],['library','Library'],['habits','Habits'],['routines','Routines'],['money','Money'],['health','Health'],['personal','Personal life'],['buys','Things I buy'],['content','Content and social'],['faith','Faith']];
const YEAR=()=>Math.max(2027,+today().slice(0,4)); // the planner starts with 2027 and moves on with the calendar
const PAGES=['today','week','calendar','thoughts','setup',...FOLD.map(f=>f[0])];
const AREAS=['Body','Mind','Money','Work','Love','Family','Fun','Growth'],MOODS=['Great','Good','Meh','Rough'];
const ICON={today:'M3 11l9-8 9 8v10h-6v-6H9v6H3z',week:'M4 6h16M4 12h16M4 18h10',calendar:'M4 5h16v16H4zM4 10h16M9 2v5M15 2v5',thoughts:'M4 4h16v12h-9l-5 5v-5H4z',folders:'M3 6h7l2 3h9v11H3z',setup:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6'};
const ico=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

/* ---------- data: one small document per item ---------- */
const S=new Map(),api=window.planner;let ready=false,undo=null,pref={},saving=false,again=false,failed=false;
const all=k=>[...S].filter(([,d])=>d.k===k).map(([id,d])=>({id,...d})).sort((a,b)=>(a.at0||0)-(b.at0||0));
const doc=(id,b)=>structuredClone(S.get(id)||b);
const set_=()=>({name:'',title:'Lumi',look:'night',sign:'Ft',water:8,move:30,ring:true,off:['content','faith'],pat:{},fold:{},shape:'folder',mbg:'#101a33',mhot:'#ff9f6b',...S.get('settings')});
function say(t,b){$('note').hidden=!t;$('note').textContent=t||'';if(b){const e=document.createElement('button');e.textContent=b[1];e.dataset.a=b[0];$('note').append(e)}}
async function save(){ // one write at a time; the newest state always wins
  if(saving){again=true;return}saving=true;
  do{again=false;try{await api.save(Object.fromEntries(S));if(failed){failed=false;say('')}}catch{failed=true;say(tr('Your last changes could not be saved to disk.'),['retry',tr('Try again')])}}while(again);
  saving=false}
function put(ch,msg){const prev=ch.map(([id])=>[id,S.get(id)||null]);for(const[id,d]of ch)d?S.set(id,d):S.delete(id);save();if(msg){undo=prev;toast(msg,true)}else if(Array.isArray(undo)&&undo.some(([i])=>ch.some(([j])=>i===j))){undo=null;$('toast').lastChild.hidden=true}render();phoneSoon()}
let tt;function toast(m,u){$('toast').firstChild.textContent=m;$('toast').lastChild.hidden=!u;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,7000)}
let n0=0;const newId=k=>k+'-'+Date.now().toString(36)+(n0++).toString(36)+Math.random().toString(36).slice(2,5);
const mended=c=>[c.fixed&&tr('{0} damaged entries were repaired.',c.fixed),c.lost&&tr('{0} could not be read and were left out.',c.lost)].filter(Boolean).join(' ');
const patch=(id,o)=>[id,{...doc(id),...o}];

/* ---------- queries ---------- */
const dates=()=>[...all('event'),...all('person').filter(p=>p.day).map(p=>({...p,text:tr('{0}’s birthday',p.text),rep:'y',time:''})),...all('trip').filter(t=>t.day)];
const on=(d,E=dates())=>E.filter(e=>occurs(e,d)).map(e=>({...e,on:d})).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
const tasks=()=>all('task').sort((a,b)=>(b.star||0)-(a.star||0));
const dd=d=>({...{k:'day',day:d,energy:'ok',mood:'',water:0,sleep:'',move:0,h:[],ev:[],good:''},...structuredClone(S.get('day-'+d)||{})});
const cash=n=>{const s=set_().sign,v=(+n||0).toLocaleString(loc(),{maximumFractionDigits:2});return /^[$£€¥]$/.test(s)?s+v:v+' '+s};
const due=()=>all('bill').filter(b=>!b.done).sort((a,b)=>a.day.localeCompare(b.day));
const rkey=(r,d)=>r.when==='w'?'rt-w'+monday(d):r.when==='m'?'rt-m'+d.slice(0,7):'rt-d'+d;
// what a routine step is called in the ticks: its text, and for the second "Drink water" its text and a number
const skeys=r=>{const c=new Map();return r.steps.map(s=>{const n=(c.get(s.t)||0)+1;c.set(s.t,n);return n>1?s.t+'\n'+n:s.t})};
const rdone=(r,d)=>{const k=skeys(r);return(S.get(rkey(r,d))?.d?.[r.id]||[]).filter(t=>k.includes(t))};
const habWeek=(h,d)=>{const m=monday(d);return[0,1,2,3,4,5,6].filter(i=>S.get('day-'+add(m,i))?.h?.includes(h.id)).length};
const pat=(id)=>'p'+(set_().pat[id]??Math.max(0,['banner',...FOLD.map(f=>f[0])].indexOf(id))%10);

const FN=Object.fromEntries(FOLD),fbase=k=>k==='year'?tr('My {0}',YEAR()):tr(FN[k]),fname=k=>set_().fold[k]?.name||fbase(k);
// how a folder looks: one of the ten patterns, someone's own two colours, or a photo
const skin=(id,c='',f=set_().fold[id]||{},p=pat(id))=>{const h=x=>isHex(x)?x:'#ee6a9f';
  if(f.t==='photo'&&/^[0-9a-f-]{36}$/.test(f.photo||''))return `class="${c}" style="background:center/cover url(photo/${f.photo})"`;
  return [0,1,2,3].includes(f.t)?`class="${c} t${f.t}" style="--a:${h(f.a)};--b:${h(f.b)}"`:`class="${c} ${p}"`};
const foldEl=(k,f=set_().fold[k]||{},p=pat(k))=>`<span ${skin(k,'fold'+(k==='banner'?' flat':''),f,p)}>${f.icon?`<i>${esc(f.icon)}</i>`:''}</span>`;

/* ---------- small pieces ---------- */
let tab='today',cur=today(),mon=today().slice(0,7),year=false,sub={},find='',skip=0,showAll=false,yv=YEAR(),moneyN=100,mapId=null,nodeId='r',held=false,stale=false;
const btn=(a,id,t,c='',x='')=>`<button type="button" data-a="${a}" data-id="${esc(id)}" class="${c}" ${x}>${esc(t)}</button>`;
const head=(tag,h,s='',r='')=>`<header class="row sb"><div><p class="tag">${tag}</p><h1>${h}</h1>${s?`<p>${s}</p>`:''}</div><div class="row">${r}</div></header>`;
const tabsOf=(v,l)=>`<div class="row" role="group" aria-label="${tr('Sections')}">${l.map(([k,t])=>btn('sub',k,t,'',`aria-pressed="${(sub[v]||l[0][0])===k}"`)).join('')}</div>`;
const tickLi=(t,r='')=>`<li class="${t.done?'done':''}"><input type="checkbox" data-a="tick" data-id="${t.id}" ${t.done?'checked':''} aria-label="${tr('Done: {0}',esc(t.text))}">${btn('edit',t.id,(t.star&&!t.done?'★ ':'')+t.text,'nm')}${r}</li>`;
const li=(t,r='')=>`<li>${btn('edit',t.id,t.text,'nm')}${r}</li>`;
const list=(a,f,empty)=>a.length?`<ul>${a.map(f).join('')}</ul>`:`<p class="dim">${empty}</p>`;
const card=(h,body,b='',c='')=>`<section class="card ${c}"><div class="row sb"><h2>${h}</h2><div class="row">${b}</div></div>${body}</section>`;
const bar=(a,b)=>`<div class="bar"><i style="width:${b>0?Math.min(100,Math.max(0,a/b*100)):0}%"></i></div>`;
const billLi=b=>`<li>${btn('edit',b.id,b.text,'nm')}<span class="sm">${cash(b.amount)}</span><span class="pill ${b.day<=add(today(),7)?'y':''}">${esc(near(b.day))}</span>${btn('paid',b.id,tr('Paid'))}</li>`;
const evLi=(e,when)=>`<li><span class="pill">${esc(when||e.time||tr('All day'))}</span>${btn('edit',e.id+'|'+(e.on||''),e.text,'nm')}</li>`;
const li7=(h,d)=>{const M=monday(d);return `<span class="sevens" aria-label="${tr('{0} days this week',habWeek(h,d))}">${[0,1,2,3,4,5,6].map(i=>`<i class="${dd(add(M,i)).h.includes(h.id)?'y':''}"></i>`).join('')}</span>`};
const sinceLi=x=>{const n=Math.max(0,diff(x.day,today())),b=Math.max(+x.best||0,n);return `<li><span class="num n" style="font-size:36px;width:52px">${n}</span><span class="grow">${btn('edit',x.id,x.text,'nm')}<span class="sm dim" style="display:block">${tr(b===1?'Best so far: {0} day':'Best so far: {0} days',b)}</span></span>${btn('slip',x.id,tr('Start again'))}</li>`};
const folders=()=>{const o=set_().off;return `<div class="big">${FOLD.filter(f=>!o.includes(f[0])).map(([k])=>`<button data-a="go" data-id="${k}">${foldEl(k)}${esc(fname(k))}</button>`).join('')}</div>`};
const habits=d=>{const D=dd(d);return `<div class="hab">${all('habit').map(h=>`<div><button class="h" data-a="hab" data-id="${h.id}|${d}" aria-pressed="${D.h.includes(h.id)}"><span>${esc(h.text)}</span><span class="sm">${tr('{0} of {1}',habWeek(h,d),h.goal||7)}</span></button><button class="txt sm e" data-a="edit" data-id="${h.id}">${tr('Edit')}</button></div>`).join('')}</div>`};
const water=(d,D)=>`<div class="cup" role="group" aria-label="${tr('Glasses of water')}">${Array.from({length:set_().water},(_,i)=>`<button data-a="water" data-id="${d}|${i+1}" aria-pressed="${D.water>i}" aria-label="${tr('{0} glasses',i+1)}">${i+1}</button>`).join('')}</div>`;

/* ---------- pages ---------- */
const V={
today(){
  const st=set_(),real=today(),D=dd(cur),low=D.energy==='low'&&!showAll,T=tasks(),open=T.filter(t=>!t.done&&t.day===cur),did=T.filter(t=>t.done&&t.doneDay===cur);
  const q=low?[...open].sort((a,b)=>(a.min||15)-(b.min||15)):open,now=q.length?q[skip%q.length]:null,step=now?.steps?.find(s=>!s.d);
  const E=dates(),ev=on(cur,E),d0=new Date(),hr=d0.getHours(),nm=hr*60+d0.getMinutes(),H=all('habit'),M=monday(cur);
  const total=open.length+did.length+ev.length+H.length,got=did.length+ev.filter(e=>D.ev.includes(e.id)).length+H.filter(h=>D.h.includes(h.id)).length,pc=total?Math.round(got/total*100):0;
  const old=cur===real?T.filter(t=>!t.done&&t.day&&t.day<real):[],hi=hr<5?tr('still up'):hr<12?tr('good morning'):hr<18?tr('good afternoon'):tr('good evening'),to27=diff(cur,'2027-01-01');
  const hero=`<section ${skin('banner','hero s5')}><div class="card"><div><p class="tag">${cur===real?hi+(st.name?', '+esc(st.name):''):tr('looking around')}</p><h1 class="num big-d">${tr('{0} {1}|day',fmt(cur,{month:'short'}).replace('.',''),+cur.slice(8))}</h1><p>${cap1(fmt(cur,{weekday:'long'}))}${to27>0?', '+tr(to27===1?'{0} day to 2027':'{0} days to 2027',to27):''}${st.name?'':'. '+btn('go','setup',tr('Tell me your name'),'txt sm')}</p></div><div class="ring" style="--v:${pc}" role="img" aria-label="${tr('{0} percent of today done',pc)}"><span class="num">${pc}%<small>${tr('today')}</small></span></div>
  <div class="row w"><button data-a="wk" data-id="-1" aria-label="${tr('Previous day')}">←</button><button data-a="wk" data-id="1" aria-label="${tr('Next day')}">→</button>${cur!==real?btn('dayTo',real,tr('Back to today'),'go'):''}</div><div class="row w"><span class="sm">${tr('Energy:')}</span>${[['low',tr('Low')],['ok',tr('Okay')],['high',tr('Lots')]].map(([k,t])=>btn('energy',k,t,'',`aria-pressed="${D.energy===k}"`)).join('')}</div></div></section>`;
  const clear=card(tr('Clear your head'),`<textarea id="dump" rows="4" aria-label="${tr('Clear your head, one thought per line')}" placeholder="${tr('dentist tue 4pm&#10;edzés minden hétfő 18:30&#10;buy flowers')}"></textarea><div class="row sb"><span class="sm dim">${tr('One thought per line. Days and times are understood.')}</span>${btn('sortIt','',tr('Sort it'),'go')}</div>`,'','s4');
  const water=card(tr('Water'),`<div class="row" style="gap:16px;flex-wrap:nowrap"><div class="glass" aria-hidden="true"><i style="height:${Math.min(100,D.water/st.water*100)}%"></i></div><div class="g" style="gap:8px"><span class="num n">${D.water}<small> / ${st.water}</small></span><div class="row"><button data-a="wat" data-id="-1" aria-label="${tr('One glass less')}">−</button><button class="go" data-a="wat" data-id="1" aria-label="${tr('One more glass')}">+</button></div></div></div>`,'','s3');
  const focus=`<section class="card focus s7"><div class="g" style="gap:6px"><svg id="dial" viewBox="0 0 300 300" role="img" aria-label="${tr('Focus timer dial')}"></svg><div id="left" role="timer"></div></div><div class="g"><p class="tag">${tr('just this one')}</p><h1 style="font-size:34px">${now?esc(now.text):did.length?tr('All done, truly'):tr('What’s one thing?')}</h1>${step?`<p>${tr('First tiny step: {0}',`<strong>${esc(step.t)}</strong>`)}</p>`:now?'':`<p>${did.length?tr('Stopping here is allowed.'):tr('Type it at the top and press “Today”. One is plenty.')}</p>`}
  <div class="row">${now?(step?btn('step',now.id,tr('Step done'),'go'):'')+btn('tick',now.id,step?tr('All done'):tr('Done'),step?'':'go')+(q.length>1?btn('skip','',tr('Not this one')):'')+btn('edit',now.id,step?tr('Edit'):tr('Make it smaller')):T.some(t=>!t.done&&!t.day)?btn('pick','',tr('Pick one for me'),'go'):''}</div><div class="row" id="tbtns"></div></div></section>`;
  const part=(n,a,b)=>{const x=ev.filter(e=>e.time&&e.time>=a&&e.time<b);return x.length?`<h3>${n}</h3><ul class="tl">${x.map(e=>{const[h,m]=e.time.split(':').map(Number),at=h*60+m,g=((at-(+e.prep||0))%1440+1440)%1440,s=[+e.prep?tr('get ready from {0}',pad(Math.floor(g/60))+':'+pad(g%60)):'',cur===real&&nm<at&&!D.ev.includes(e.id)?tr('in {0}',mins(at-nm)):''].filter(Boolean).join(', '),ok=D.ev.includes(e.id);return `<li class="${ok?'done':''}"><span class="num t">${esc(e.time)}</span><span class="grow">${btn('edit',e.id+'|'+cur,e.text,'nm')}${s?`<span class="sm dim" style="display:block">${s}</span>`:''}</span><input type="checkbox" data-a="evt" data-id="${e.id}" ${ok?'checked':''} aria-label="${tr('Done: {0}',esc(e.text))}" style="margin-top:6px"></li>`}).join('')}</ul>`:''};
  const allDay=ev.filter(e=>!e.time),plan=part(tr('Morning'),'00:00','12:00')+part(tr('Afternoon'),'12:00','17:00')+part(tr('Evening'),'17:00','24:00');
  const planned=(allDay.length?`<ul>${allDay.map(e=>evLi(e)).join('')}</ul>`:'')+(plan||(allDay.length?'':`<p class="dim">${tr('Nothing at a fixed time.')}</p>`));
  if(low)return `<div class="bento">${hero}${focus}${water}${card(tr('Low day plan'),`<p>${tr('One small thing, some water, and that’s a real day.')}</p>`,btn('showAll','',tr('Show everything')),'pinkc s5')}${ev.length?card(tr('Today’s plan'),planned,'','s12'):''}</div>`;
  const soon=[];for(let i=1;i<=21&&soon.length<5;i++)for(const e of on(add(cur,i),E))if(e.rep!=='d'&&e.rep!=='w')soon.push([e,add(cur,i)]);
  const top=open.slice(0,3),rest=open.slice(3),sum=open.reduce((a,t)=>a+(+t.min||15),0),R=all('routine').filter(r=>r.when==='d'),bk=all('book').find(b=>b.status==='reading'),sn=all('since'),sl=Array.from({length:7},(_,i)=>dd(add(cur,i-6))),avg=sl.filter(x=>+x.sleep),B7=due();
  return `<div class="bento">${hero}${clear}${water}${old.length?card(tr('{0} rolled over',old.length),`<p>${tr('Not late, just still here. Keep what still matters.')}</p><ul>${old.slice(0,5).map(t=>tickLi(t,btn('toDay',t.id+'|'+real,tr('Today'))+btn('drop',t.id,tr('Let go'),'txt'))).join('')}</ul>`,btn('oldIn','',tr('Move all to thoughts')),'pinkc s12'):''}
  ${focus}${card(tr('Today’s plan'),planned+`<form id="quick" class="row" style="flex-wrap:nowrap"><input id="quickT" aria-label="${tr('Add to this day')}" placeholder="${tr('lunch with Sam 1pm')}" autocomplete="off" maxlength="300"><button>${tr('Add')}</button></form>`,btn('new','event|'+cur,tr('More options'),'txt sm'),'s5 tall')}
  ${card(tr('Top three'),list(top,t=>tickLi(t,`<span class="sm dim">${mins(+t.min||15)}</span>`),tr('Nothing planned. That can be on purpose.'))+(rest.length?`<details id="xr"><summary>${tr('{0} more, only if there’s fuel left',rest.length)}</summary><ul>${rest.map(t=>tickLi(t,btn('toDay',t.id+'|'+add(cur,1),tr('Next day')))).join('')}</ul></details>`:'')+(sum?`<p class="sm">${tr('You guessed {0}. Leave about {1}.',mins(sum),mins(Math.ceil(sum*1.5/5)*5))}</p>`:'')+(did.length?`<details id="xd"><summary>${tr('{0} done',did.length)}</summary><ul>${did.map(t=>tickLi(t)).join('')}</ul></details>`:''),btn('new','task|'+cur,tr('Add')),'s7')}
  ${card(tr('Habits'),H.length?`<ul>${H.map(h=>`<li class="${D.h.includes(h.id)?'done':''}"><input type="checkbox" data-a="hab" data-id="${h.id}|${cur}" ${D.h.includes(h.id)?'checked':''} aria-label="${esc(h.text)}">${btn('edit',h.id,h.text,'nm')}${li7(h,cur)}</li>`).join('')}</ul>`:`<p class="dim">${tr('Start with one. A missed day never resets anything.')}</p>`,btn('new','habit',tr('Add')),'s5')}
  ${card(tr('Sleep'),`<div class="row sb"><span class="num n">${D.sleep||'–'}<small> ${tr('h')}</small></span><div class="row"><button data-a="slp" data-id="-0.5" aria-label="${tr('Half an hour less')}">−</button><button class="go" data-a="slp" data-id="0.5" aria-label="${tr('Half an hour more')}">+</button></div></div><div class="slp" role="img" aria-label="${tr('Sleep in the last seven days')}">${sl.map(x=>`<div class="${x.day===cur?'is':''}"><i style="height:${Math.min(50,(+x.sleep||0)*4.6)}px"></i>${fmt(x.day,{weekday:'narrow'})}</div>`).join('')}</div>${avg.length>1?`<p class="sm dim">${tr('Average {0} h',(avg.reduce((a,x)=>a+ +x.sleep,0)/avg.length).toLocaleString(loc(),{maximumFractionDigits:1}))}</p>`:''}`)}
  ${card(tr('Move'),`<div class="row" style="flex-wrap:nowrap;gap:14px"><div class="ring" style="--v:${Math.min(100,D.move/st.move*100)}"><span class="num">${D.move}<small>${tr('min')}</small></span></div><div class="row"><button class="go" data-a="mov" data-id="10">+10</button><button data-a="mov" data-id="5">+5</button><button data-a="mov" data-id="-5">−5</button></div></div>`,'','s3')}
  ${card(tr('Check-in'),`<div class="row" role="group" aria-label="${tr('Mood')}">${MOODS.map(m=>btn('mood',m+'|'+cur,tr(m),'',`aria-pressed="${D.mood===m}"`)).join('')}</div><input id="gd" data-f="day-${cur}|good" value="${esc(D.good)}" aria-label="${tr('One line about today')}" placeholder="${tr('One line worth remembering')}" maxlength="300">`,'','s5 pinkc')}
  ${card(tr('Reading'),bk?`${btn('edit',bk.id,bk.text,'nm')}<div class="row sb"><span class="num n">${+bk.at||0}<small>${+bk.pages?' / '+ +bk.pages:' '+tr('pages')}</small></span><div class="row"><button data-a="pg" data-id="${bk.id}|1">+1</button><button class="go" data-a="pg" data-id="${bk.id}|5">+5</button></div></div>${+bk.pages?bar(bk.at||0,bk.pages):''}`:`<p class="dim">${tr('No book on the go.')}</p>`,bk?'':btn('new','book||reading',tr('Add')),'s7')}
  ${card(tr('Bills'),list(B7.slice(0,3),billLi,tr('No bills added yet.')),btn('new','bill|'+cur,tr('Add')),'s8')}
  ${R.length?card(tr('Daily routines'),`<ul>${R.map(r=>`<li>${btn('go','routines',r.text,'nm')}<span class="pill">${tr('{0} of {1}',rdone(r,cur).length,r.steps.length)}</span></li>`).join('')}</ul>`):''}
  ${sn.length?card(tr('Days since'),`<ul>${sn.map(sinceLi).join('')}</ul>`,btn('new','since|'+real,tr('Add')),'s8'):''}
  ${soon.length?card(tr('Coming up'),`<ul>${soon.map(([e,d])=>evLi(e,near(d))).join('')}</ul>`):''}
  <section class="card raspc s12"><div class="strip">${[0,1,2,3,4,5,6].map(i=>{const d=add(M,i),x=dd(d);return `<button data-a="dayTo" data-id="${d}" class="${d===cur?'is':''}" aria-label="${esc(long(d))}">${fmt(d,{weekday:'short'})}<br>${+d.slice(8)}<small>${(n=>n?n+'/'+H.length:'')(H.filter(h=>x.h.includes(h.id)).length)}</small></button>`}).join('')}</div></section>
  ${st.off.includes('faith')||!all('verse').length?'':`<div class="s12">${verse()}</div>`}<div class="s12">${card(tr('My folders'),folders())}</div></div>`;
},
year(){const w=doc('wheel',{k:'wheel',v:{}}).v,v=a=>w[a]??5,lowA=AREAS.reduce((m,a)=>v(a)<v(m)?a:m),pt2=(i,r)=>{const a=i/8*2*Math.PI;return[200+r*Math.sin(a),180-r*Math.cos(a)]},poly=r=>AREAS.map((a,i)=>pt2(i,r(a)).map(n=>n.toFixed(1)).join()).join(' '),o=weekday(yv+'-01-01'),done=new Set(all('task').filter(t=>t.done).map(t=>t.doneDay)),Y0=yv+'-01-01',left_=diff(today(),yv+'-12-31'),len=diff(Y0,yv+'-12-31')+1;
  const n=Object.keys(w).length;
  return head(today()<Y0?tr('almost here'):tr('the whole year'),tr('My <i>{0}</i>',yv),today()<Y0?tr('Starts in {0} days. No resolutions needed.',diff(today(),Y0)):left_>=0?tr('{0} days left, all of them optional fresh starts.',left_):'',btn('yv',-1,String(yv-1),'',`aria-label="${tr('Earlier')}: ${yv-1}"`)+btn('yv',1,String(yv+1),'',`aria-label="${tr('Later')}: ${yv+1}"`))+`<div class="cols">${card(tr('Life wheel'),`<p>${tr('How full does each part feel right now, out of ten?')}</p>${AREAS.map(a=>`<label class="sl"><span>${tr(a)}</span><input type="range" id="w_${a}" min="1" max="10" value="${v(a)}" data-f="wheel|${a}"><span class="num">${v(a)}</span></label>`).join('')}`)}${card(n?tr('Lowest right now: {0}',`<i>${tr(lowA)}</i>`):tr('Your shape'),`<svg id="wheel" viewBox="0 0 400 360" role="img" aria-label="${esc(AREAS.map(a=>tr(a)+' '+v(a)).join(', '))}">${[2.5,5,7.5,10].map(k=>`<polygon points="${poly(()=>k*14)}" fill="none" stroke="var(--line)"/>`).join('')}<polygon points="${poly(a=>v(a)*14)}" fill="var(--hot)" fill-opacity=".45" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round"/>${AREAS.map((a,i)=>{const p=pt2(i,163);return `<text x="${p[0]}" y="${p[1]}">${tr(a)}</text>`}).join('')}</svg>${n?btn('low1',lowA,tr('Put one small thing for {0} on today',tr(lowA))):`<p class="dim">${tr('Move a slider to start.')}</p>`}`)}</div>
  ${card(tr('A year in pixels'),`<div class="px">${Array.from({length:len},(_,i)=>{const d=add(Y0,i),x=S.get('day-'+d),m=MOODS.indexOf(x?.mood);return `<button data-a="dayTo" data-id="${d}" class="${m>=0?'m'+m:x?.h?.length||done.has(d)?'m2':''} ${d===today()?'is':''}" ${i?'':`style="grid-row:${o+1}"`} aria-label="${esc(long(d)+(x?.mood?', '+tr(x.mood):''))}" title="${esc(long(d))}"></button>`}).join('')}</div><div class="lg"><span style="--c:var(--butter)">${tr('Great')}</span><span style="--c:var(--m1)">${tr('Good')}</span><span style="--c:var(--m2)">${tr('Meh, or something got done')}</span><span style="--c:var(--m3)">${tr('Rough')}</span><span style="--c:var(--blush)">${tr('Blank, which is fine')}</span></div>`)}`},
maps(){const L=all('map');if(!S.has(mapId)){mapId=null;nodeId='r'}
  if(!mapId)return head(tr('follow the thread'),tr('My <i>maps</i>'),tr('For when a thought has too many arms for a list.'),btn('new','map',tr('Start a map'),'go'))+(L.length?`<div class="tiles">${L.map(m=>`<button class="tile" data-a="map" data-id="${m.id}">${esc(m.text)}<strong class="num">${(m.nodes||[]).length}</strong><span class="sm">${(m.nodes||[]).length===1?tr('idea'):tr('ideas')}</span></button>`).join('')}</div>`:card(tr('Put one big thing in the middle'),`<p>${tr('Try “2027”, “moving house” or “why am I so tired”. Then add bubbles around it.')}</p>`,'','pinkc'));
  const m=S.get(mapId),N=m.nodes||[],me=nodeId==='r'?{i:'r',t:m.text}:N.find(x=>x.i===nodeId);if(!me){nodeId='r';return V.maps()}
  const kids=N.filter(x=>x.p===nodeId),pos=i=>{const a=(i+.5*(kids.length===2))/kids.length*2*Math.PI;return[50+(kids.length>7&&i%2?26:36)*Math.sin(a),50-35*Math.cos(a)]},path=[];let c=me;while(c.i!=='r'){c=c.p==='r'?{i:'r',t:m.text}:N.find(x=>x.i===c.p);path.unshift(c)}
  return head(tr('follow the thread'),`${esc(m.text)}`,tr('Click a bubble to go inside it.'),btn('maps','',tr('All maps'))+btn('edit',mapId,tr('Rename map')))+`<div class="row">${path.map(x=>btn('node',x.i,'← '+x.t)).join('')}</div><div class="map ${kids.length>7?'many':''}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${kids.map((k,i)=>{const p=pos(i);return `<line x1="50" y1="50" x2="${p[0]}" y2="${p[1]}" vector-effect="non-scaling-stroke"/>`}).join('')}</svg>${kids.map((k,i)=>{const p=pos(i),n=N.filter(x=>x.p===k.i).length;return `<button class="bub" data-a="node" data-id="${k.i}" style="left:${p[0]}%;top:${p[1]}%">${esc(k.t)}${n?`<small>${tr('{0} inside',n)}</small>`:''}</button>`}).join('')}<div class="bub c" style="left:50%;top:50%">${esc(me.t)}</div></div>
  <form id="branch" class="row" style="flex-wrap:nowrap"><input id="branchT" aria-label="${tr('Add a bubble')}" placeholder="${kids.length<12?tr('Add a bubble here'):tr('Twelve is full. Go inside a bubble to add more.')}" maxlength="80" autocomplete="off" ${kids.length<12?'':'disabled'}><button class="go">${tr('Add')}</button></form>${me.i==='r'?'':`<div class="row">${btn('nodeDo',me.i,tr('Put this on today'))}${btn('nodeDel',me.i,tr('Remove this bubble'),'txt')}</div>`}`},
week(){const M=monday(cur),E=dates(),T=tasks(),B=due(),w=doc('week-'+M,{k:'week',win:''});
  return head(tr('one day at a time'),tr('{0} to {1}',esc(short(M)),`<i>${esc(short(add(M,6)))}</i>`),tr('One thing a day is plenty.'),btn('wk',-7,tr('Earlier'))+btn('dayW',today(),tr('This week'))+btn('wk',7,tr('Later')))+
  `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">${[0,1,2,3,4,5,6].map(i=>{const d=add(M,i),a=on(d,E).map(e=>evLi(e)).join('')+B.filter(b=>occurs(b,d)).map(b=>b.day===d?billLi(b):li(b,`<span class="sm">${cash(b.amount)}</span>`)).join('')+T.filter(t=>t.day===d).map(t=>tickLi(t)).join('');return card(btn('dayTo',d,cap1(fmt(d,{weekday:'long'}))+' '+ +d.slice(8),'nm'),a?`<ul>${a}</ul>`:`<p class="dim">${tr('Free')}</p>`,btn('new','task|'+d,tr('Add')),d===today()?'pinkc':'')}).join('')}
  ${card(tr('One thing that went right'),`<textarea id="win" rows="4" data-f="week-${M}|win" aria-label="${tr('One thing that went right')}">${esc(w.win)}</textarea>`,'','raspc')}</div>`},
calendar(){const E=dates(),T=all('task').filter(t=>t.day&&!t.done),B=due(),[y,m]=mon.split('-').map(Number),wd=[0,1,2,3,4,5,6].map(wd1).map(x=>`<span>${x}</span>`).join('');
  const cells=(yy,mm,small)=>{const p=yy+'-'+pad(mm),n=new Date(yy,mm,0).getDate(),o=(dt(p+'-01').getDay()+6)%7;return wd+Array.from({length:n},(_,i)=>{const d=p+'-'+pad(i+1),x=[...on(d,E).map(e=>['',e.text]),...B.filter(b=>occurs(b,d)).map(b=>['b',b.text]),...T.filter(t=>t.day===d).map(t=>['',t.text])];
    return `<button data-a="dayTo" data-id="${d}" class="${d===today()?'is ':''}${small&&x.length?'ev':''}" ${i?'':`style="grid-column:${o+1}"`} aria-label="${esc(long(d)+(x.length?': '+x.map(z=>z[1]).join(', '):''))}">${i+1}${small?'':x.slice(0,3).map(z=>`<em class="${z[0]}">${esc(z[1])}</em>`).join('')+(x.length>3?`<span class="sm">${tr('{0} more',x.length-3)}</span>`:'')}</button>`}).join('')};
  const tog=btn('yr','',tr('Month'),'',`aria-pressed="${!year}"`)+btn('yr','1',tr('Year'),'',`aria-pressed="${year}"`);
  if(year)return head(tr('the whole picture'),tr('All of {0}',`<i>${y}</i>`),tr('Pink days have something on them. Tap one to open it.'),btn('mo',-12,tr('Earlier'))+btn('mo',12,tr('Later'))+tog)+`<div class="yr">${Array.from({length:12},(_,i)=>`<section class="g"><h2>${btn('moTo',y+'-'+pad(i+1),cap1(new Date(y,i,1).toLocaleDateString(loc(),{month:'long'})),'nm')}</h2><div class="cal">${cells(y,i+1,true)}</div></section>`).join('')}</div>`;
  const D=doc('month-'+mon,{k:'month',goals:'',refl:''}),name=fmt(mon+'-01',{month:'long'});
  return head(tr('the whole picture'),tr('{0} {1}|month',name,y).replace(name,`<i>${name}</i>`),tr('Tap a day to open it.'),btn('mo',-1,tr('Earlier'))+btn('mo',1,tr('Later'))+tog+btn('new','event|'+(mon===today().slice(0,7)?today():mon+'-01'),tr('Add a date'),'go'))+`<div class="cal">${cells(y,m)}</div><div class="cols">${card(cap1(tr('{0} goals',name)),`<textarea id="mg" rows="4" data-f="month-${mon}|goals" aria-label="${tr('Month goals')}" placeholder="${tr('What would make this month feel good?')}">${esc(D.goals)}</textarea>`,'','pinkc')}${card(tr('Looking back'),`<textarea id="mr" rows="4" data-f="month-${mon}|refl" aria-label="${tr('Month reflection')}" placeholder="${tr('What helped? What can go?')}">${esc(D.refl)}</textarea>`)}</div>`},
thoughts(){const T=all('task').filter(t=>!t.done&&!t.day),inb=T.filter(t=>!t.someday),some=T.filter(t=>t.someday),one=inb[0],r=today(),f=find.toLowerCase();
  const hits=f?[...S].filter(([,d])=>K[d.k]&&[d.text,d.note,d.author,d.ref].some(x=>String(x||'').toLowerCase().includes(f))).slice(0,50).map(([id,d])=>({id,...d})):null;
  return head(tr('out of your head'),tr('Thoughts to <i>sort</i>'),'',`<form id="findF" class="row"><input id="find" type="search" value="${esc(find)}" placeholder="${tr('Search everything')}" aria-label="${tr('Search everything')}" style="width:220px"><button>${tr('Search')}</button></form>`)+
  (hits?card(hits.length?tr(hits.length===1?'{0} match':'{0} matches',hits.length):tr('No matches'),list(hits,h=>li(h,`<span class="pill">${tr(K[h.k][0])}</span>`),tr('Try fewer letters.')),btn('unfind','',tr('Clear search'))):
  (one?`<section ${skin('banner','banner')}><div class="card"><p>${tr('{0} to sort. Only look at this one.',inb.length)}</p><h1>${esc(one.text)}</h1><div class="row">${btn('toDay',one.id+'|'+r,tr('Today'),'go')}${btn('toDay',one.id+'|'+add(r,1),tr('Tomorrow'))}${btn('edit',one.id,tr('Pick a day'))}${btn('some',one.id,tr('Someday'))}${btn('drop',one.id,tr('Let it go'),'txt')}</div></div></section>`:card(tr('Head’s empty. Nice.'),`<p>${tr('Whatever pops up goes in the bar at the top. You can decide about it later.')}</p>`,'','pinkc'))+
  `<div class="cols">${card(tr('Waiting'),list(inb.slice(1),t=>tickLi(t,btn('toDay',t.id+'|'+r,tr('Today'))),tr('Nothing else.')))}${card(tr('Someday'),list(some,t=>tickLi(t,btn('toDay',t.id+'|'+r,tr('Today'))),tr('Ideas without a deadline live here.')))}</div>`)},
vision(){const t=sub.vision||'b',v=all('vision'),g=all('goal'),k=all('bucket');
  return head(tr('dream it, then do it'),tr('Vision <i>board</i>'),'',btn('new',{b:'vision',g:'goal',l:'bucket'}[t],tr('Add'),'go'))+tabsOf('vision',[['b',tr('Board')],['g',tr('Goals')],['l',tr('Bucket list')]])+
  (t==='b'?(v.length?`<div class="pols">${v.map(x=>`<div class="pol">${/^[0-9a-f-]{36}$/.test(x.photo||'')?`<img class="ph" src="photo/${x.photo}" alt="${esc(x.text)}">`:`<span class="ph p${[...x.id].reduce((a,c)=>a+c.charCodeAt(0),0)%10}"></span>`}<div class="row"><input type="checkbox" data-a="tick" data-id="${x.id}" ${x.done?'checked':''} aria-label="${tr('It happened: {0}',esc(x.text))}">${btn('edit',x.id,x.text,'nm')}</div></div>`).join('')}</div>`:card(tr('What do you want {0} to look like?',YEAR()),`<p>${tr('Add a photo or just a few words. Tick it when it happens.')}</p>`,'','pinkc')):
  t==='g'?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">${g.map(x=>{const s=x.steps||[],n=s.find(y=>!y.d);return card(btn('edit',x.id,x.text,'nm'),s.length?`${bar(s.filter(y=>y.d).length,s.length)}<ul>${s.map((y,i)=>`<li><label><input type="checkbox" data-a="gstep" data-id="${x.id}|${i}" ${y.d?'checked':''}>${esc(y.t)}</label></li>`).join('')}</ul>${n?btn('gtoday',x.id,tr('Put next step on today')):`<p>${tr('Every step done.')}</p>`}`:`<p class="dim">${tr('Open it to add steps.')}</p>`)}).join('')||card(tr('Pick one to three goals'),`<p>${tr('More than three and none of them get your attention.')}</p>`,'','pinkc')}</div>`:
  card(tr('Bucket list'),list(k,x=>tickLi(x),tr('Big, small or silly, all welcome.'))))},
library(){const b=all('book'),C=['#8c1045','#c23a70','#a8482f','#6d3b63','#b0356b','#7a4a12'],r=b.filter(x=>x.status==='reading'),fin=b.filter(x=>x.status==='done');
  const sh=a=>a.length?`<div class="shelf">${a.map(x=>`<button data-a="edit" data-id="${x.id}" title="${esc(x.text)}" style="background:${C[[...x.id].reduce((q,c)=>q+c.charCodeAt(0),0)%6]}">${esc(x.text)}</button>`).join('')}</div>`:`<p class="dim">${tr('An empty shelf, for now.')}</p>`;
  return head(tr('one more chapter'),tr('My <i>library</i>'),tr('{0} finished. Abandoning a book is allowed.',fin.length),btn('new','book',tr('Add a book'),'go'))+(r.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">${r.map(x=>card(btn('edit',x.id,x.text,'nm'),`<p>${esc(x.author)}</p>${+x.pages?bar(x.at||0,x.pages)+`<p class="sm">${tr('Page {0} of {1}',+x.at||0,+x.pages)}</p>`:''}<div class="row">${btn('pg',x.id+'|10',tr('10 more pages'))}${btn('bdone',x.id,tr('Finished'))}</div>`)).join('')}</div>`:'')+card(tr('Up next'),sh(b.filter(x=>x.status==='next')))+card(tr('Finished'),sh(fin))},
habits(){const H=all('habit'),M=monday(cur);return head(tr('small counts'),tr('My <i>habits</i>'),tr('Missing a day never resets a habit.'),btn('new','since|'+today(),tr('Add a day counter'))+btn('new','habit',tr('Add a habit'),'go'))+(H.length?card(tr('Today'),habits(today()))+card(tr('This week'),`<ul>${H.map(h=>`<li style="flex-wrap:wrap"><span style="flex:1 1 100%">${esc(h.text)}</span>${[0,1,2,3,4,5,6].map(i=>{const d=add(M,i);return `<label class="sm" style="flex:none;display:grid;justify-items:center;gap:2px">${wd1(i)}<input type="checkbox" data-a="hab" data-id="${h.id}|${d}" ${dd(d).h.includes(h.id)?'checked':''} aria-label="${esc(h.text+', '+long(d))}"></label>`}).join('')}</li>`).join('')}</ul>`):card(tr('Start with one'),`<p>${tr('Pick something so small it feels silly, like “floss one tooth”.')}</p>`,'','pinkc'))+(all('since').length?card(tr('Days since'),`<ul>${all('since').map(sinceLi).join('')}</ul><p class="sm dim">${tr('Starting again keeps your best number.')}</p>`):'')},
routines(){const R=all('routine');return head(tr('one little step'),tr('My <i>routines</i>'),tr('These checklists clear themselves, so every day starts fresh.'),btn('new','routine',tr('Add a routine'),'go'))+(R.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">${R.map(r=>{const d=rdone(r,today()),ks=skeys(r);return card(btn('edit',r.id,r.text,'nm'),`${bar(d.length,r.steps.length)}<ul>${r.steps.map((s,i)=>`<li class="${d.includes(ks[i])?'done':''}"><label><input type="checkbox" data-a="rstep" data-id="${r.id}|${i}" ${d.includes(ks[i])?'checked':''}>${esc(s.t)}</label></li>`).join('')}</ul>`,`<span class="pill">${tr({d:'Daily',w:'Weekly',m:'Monthly'}[r.when]||'Daily')}</span>`)}).join('')}</div>`:card(tr('Need a starting point?'),`<p>${tr('Add a ready-made morning and evening routine, then change whatever doesn’t fit.')}</p>`,btn('starter','',tr('Add both')),'pinkc'))},
money(){const t=sub.money||'o',m=today().slice(0,7),X=all('money').sort((a,b)=>b.day.localeCompare(a.day)),sum=(p,d,c)=>X.filter(x=>x.day.startsWith(p)&&x.dir===d&&(!c||(x.cat||'').toLowerCase()===c.toLowerCase())).reduce((a,x)=>a+(+x.amount||0),0),i=sum(m,'in'),o=sum(m,'out');
  const ms=[5,4,3,2,1,0].map(n=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-n);return iso(d).slice(0,7)}),mx=Math.max(1,...ms.flatMap(p=>[sum(p,'in'),sum(p,'out')]));
  return head(tr('no shame, just numbers'),tr('My <i>money</i>'),'',btn('new',{o:'money',x:'money',b:'bill',s:'saving'}[t]+'|'+today(),tr('Add'),'go'))+tabsOf('money',[['o',tr('Overview')],['x',tr('In and out')],['b',tr('Bills')],['s',tr('Savings')]])+
  (t==='o'?`<div class="tiles"><div class="tile">${tr('Came in')}<strong>${cash(i)}</strong><span class="sm">${tr('this month')}</span></div><div class="tile">${tr('Spent')}<strong>${cash(o)}</strong><span class="sm">${tr('this month')}</span></div><div class="tile raspc">${tr('Left')}<strong>${cash(i-o)}</strong><span class="sm">${tr('so far')}</span></div></div><div class="cols">${card(tr('Last six months'),X.length?`<div class="mo">${ms.map(p=>`<span>${fmt(p+'-01',{month:'short'})}</span><div class="bar">${[['in',tr('in')],['out',tr('out')]].map(([d,l])=>`<div><i class="${d}" style="width:${sum(p,d)/mx*60}%"></i>${cash(sum(p,d))} ${l}</div>`).join('')}</div>`).join('')}</div>`:`<p class="dim">${tr('Add what comes in and goes out, and it shows here.')}</p>`)}${card(tr('Monthly budgets'),all('budget').map(b=>{const s=sum(m,'out',b.text);return `<div>${btn('edit',b.id,b.text,'nm')}${bar(s,b.amount)}<p class="sm">${tr('{0} of {1}',cash(s),cash(b.amount))}</p></div>`}).join('')||`<p class="dim">${tr('Set a limit for a category. Entries with the same category count towards it.')}</p>`,btn('new','budget',tr('Add')))}</div>`:
  t==='x'?card(tr('In and out'),list(X.slice(0,moneyN),x=>li(x,`<span class="sm">${esc(short(x.day))}</span><span class="pill ${x.dir==='in'?'y':''}">${x.dir==='in'?'+':'−'}${cash(x.amount)}</span>`),tr('Nothing yet.'))+(X.length>moneyN?btn('moneyMore','',tr('Show more ({0} left)',X.length-moneyN)):'')):
  t==='b'?card(tr('Bills'),list(due(),billLi,tr('Add rent, phone, internet. “Paid” moves each one to its next date.')))+(P=>P.length?card(tr('Already paid'),`<ul>${P.map(b=>li(b,`<span class="sm">${cash(b.amount)}</span>${b.doneDay?`<span class="pill">${esc(short(b.doneDay))}</span>`:''}`)).join('')}</ul>`):'')(all('bill').filter(b=>b.done).sort((a,b)=>(b.doneDay||'').localeCompare(a.doneDay||''))):
  `<div class="tiles">${all('saving').map(s=>card(btn('edit',s.id,s.text,'nm'),`${bar(s.saved,s.amount)}<p>${tr('{0} of {1}',cash(s.saved),cash(s.amount))}</p>`)).join('')||card(tr('Saving for something?'),`<p>${tr('Add it and watch the bar fill.')}</p>`,'','pinkc')}</div>`)},
health(){const d=today(),D=dd(d),M=monday(d);return head(tr('be nice to your body'),tr('My <i>health</i>'),esc(long(d)))+`<div class="cols">${card(tr('Water'),water(d,D))}${card(tr('Mood'),`<div class="row">${MOODS.map(m=>btn('mood',m+'|'+d,tr(m),'',`aria-pressed="${D.mood===m}"`)).join('')}</div>`,'','pinkc')}${card(tr('Sleep last night'),`<select id="slp" data-f="day-${d}|sleep" aria-label="${tr('Hours of sleep')}"><option value="">${tr('Not noted')}</option>${Array.from({length:SLEEP*2},(_,i)=>(i+1)/2).map(n=>`<option value="${n}" ${+D.sleep===n?'selected':''}>${tr('{0} hours',n.toLocaleString(loc()))}</option>`).join('')}</select>`)}${card(tr('One good thing today'),`<input id="gd" data-f="day-${d}|good" value="${esc(D.good)}" aria-label="${tr('One good thing today')}" placeholder="${tr('Tiny counts')}">`)}</div>${card(tr('This week'),`<ul>${[0,1,2,3,4,5,6].map(i=>{const x=dd(add(M,i));return `<li><strong style="width:46px">${fmt(x.day,{weekday:'short'})}</strong><span class="grow">${esc(x.good||'')}</span><span class="sm">${[x.mood&&tr(x.mood),x.sleep?tr('{0} h sleep',x.sleep):'',x.water?tr('{0} glasses',x.water):'',x.move?tr('{0} min moving',x.move):''].filter(Boolean).join(', ')}</span></li>`}).join('')}</ul>`)}`},
personal(){const t=sub.personal||'p',k={p:'person',t:'trip',j:'journal'}[t],a=all(k).sort((x,y)=>t==='j'?y.day.localeCompare(x.day):0);
  return head(tr('the good stuff'),tr('Personal <i>life</i>'),'',btn('new',k+(t==='j'?'|'+today():''),tr('Add'),'go'))+tabsOf('personal',[['p',tr('People')],['t',tr('Trips')],['j',tr('Journal')]])+(a.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">${a.map(x=>card(btn('edit',x.id,x.text,'nm'),`${x.day?`<span class="pill" style="justify-self:start">${t==='p'?tr('Birthday')+' ':''}${esc(short(x.day))}</span>`:''}${x.note?`<p style="white-space:pre-wrap">${esc(x.note)}</p>`:''}`)).join('')}</div>`:card({p:tr('People you never want to forget'),t:tr('Anywhere you’d like to go?'),j:tr('A page for today')}[t],{p:`<p>${tr('Birthdays you add here show up on your calendar.')}</p>`,t:`<p>${tr('Trips with a date show up on your calendar.')}</p>`,j:`<p>${tr('One sentence is a whole entry.')}</p>`}[t],'','pinkc'))},
buys(){const t=sub.buys||'sub',B=due().filter(b=>b.type===t),mo=B.reduce((a,b)=>a+(+b.amount||0)*({w:52/12,b:26/12,m:1,y:1/12}[b.rep]||0),0);
  return head(tr('my regulars'),tr('Things I <i>buy</i>'),t!=='wish'&&B.length?tr('About {0} a month.',cash(Math.round(mo))):'',btn('new',t==='wish'?'wish':'bill|'+today()+'|'+t,tr('Add'),'go'))+tabsOf('buys',[['sub',tr('Subscriptions')],['buy',tr('Things I rebuy')],['wish',tr('Wish list')]])+
  (t==='wish'?card(tr('Wish list'),list(all('wish'),x=>tickLi(x,`${+x.amount?`<span class="sm">${cash(x.amount)}</span>`:''}${x.at0&&Date.now()-x.at0>6048e5&&!x.done?`<span class="pill y">${tr('Still want it?')}</span>`:''}`),tr('Park it here for a week before buying. The urge often passes.'))):
  B.length?`<div class="buy">${B.map((b,i)=>`<div class="card"><div class="sq p${i%10}"><b>${esc([...b.text][0]?.toUpperCase())}</b></div>${btn('edit',b.id,b.text,'nm')}<p>${cash(b.amount)}</p><span class="pill y" style="justify-self:start">${esc(near(b.day))}</span>${btn('paid',b.id,tr('Paid'))}</div>`).join('')}</div>`:card(t==='sub'?tr('Which subscriptions are you paying for?'):tr('What do you keep running out of?'),`<p>${tr('Add each one with its next date and it will show up before it’s due.')}</p>`,'','pinkc'))},
content(){const P=all('post');return head(tr('make it cute'),tr('Content and <i>social</i>'),'',btn('new','post',tr('Add an idea'),'go'))+`<div class="kan">${STAGES.map((s,i)=>card(tr(s),P.filter(p=>p.stage===s).map(p=>`<div class="g" style="gap:4px">${btn('edit',p.id,p.text,'nm')}<div class="row">${p.day?`<span class="pill">${esc(short(p.day))}</span>`:''}${i<4?btn('stage',p.id,tr('Move to {0}',tr(STAGES[i+1]))):''}</div></div>`).join('')||`<p class="dim">${tr('Empty')}</p>`,'',i%2?'pinkc':'')).join('')}</div>`},
faith(){const t=sub.faith||'v';return head(tr('be still'),tr('My <i>faith</i>'),'',btn('new',t==='v'?'verse':'prayer',tr('Add'),'go'))+tabsOf('faith',[['v',tr('Verses')],['p',tr('Prayers')]])+(t==='v'?(all('verse').length?verse():'')+card(tr('My verses'),list(all('verse'),v=>li(v,`<span class="sm">${esc(v.ref)}</span>`),tr('Add the ones you love. One shows on Today, and it changes daily.'))):card(tr('Prayers'),list(all('prayer'),p=>tickLi(p),tr('Tick one when it’s answered.'))))},
setup(){const s=set_(),f=(k,l,x='')=>`<label class="f">${l}<input id="s_${k}" data-f="settings|${k}" value="${esc(s[k])}" ${x}></label>`,c=(a,on_,l,h)=>`<li><label><input type="checkbox" data-a="${a}" ${on_?'checked':''}><span>${l}<span class="sm dim" style="display:block">${h}</span></span></label></li>`;
  return head(tr('make it yours'),tr('My <i>settings</i>'))+`<div class="cols"><div class="g" style="gap:20px">${card(`<span lang="en">${tr('Language')}</span>`,`<div class="row" role="group" aria-label="${tr('Language')}">${lang.NAMES.map(([k,t])=>btn('lang',k,t,'',`aria-pressed="${lang.now()===k}"`)).join('')}</div>`)}${card(tr('Look'),`<div class="sws" role="group" aria-label="${tr('Look')}">${[...THEMES,['mine','My own colours',isHex(s.mbg)?s.mbg:'#101a33',isHex(s.mhot)?s.mhot:'#ff9f6b']].map(([k,t,b,h])=>`<button class="sw" data-a="look" data-id="${k}" aria-pressed="${s.look===k}"><i style="background:${b}"><i style="background:${h}"></i></i>${tr(t)}</button>`).join('')}</div>${s.look==='mine'?`<div class="ff">${f('mbg',tr('Background'),'type="color"')}${f('mhot',tr('Accent'),'type="color"')}</div><p class="sm dim">${tr('Text colours adjust by themselves, so everything stays readable.')}</p>`:''}`)}${card(tr('Size of everything'),`<div class="row">${btn('zoom',(pref.zoom||1)-.1,'−','',`aria-label="${tr('Smaller')}"`)}<strong>${Math.round((pref.zoom||1)*100)}%</strong>${btn('zoom',(pref.zoom||1)+.1,'+','',`aria-label="${tr('Bigger')}"`)}${btn('zoom',1,'100%')}</div><p class="sm dim">${tr('Ctrl and + or −, or Ctrl and the mouse wheel, works on every page.')}</p>`)}${card(tr('Names and numbers'),f('name',tr('What should I call you?'),'maxlength="40"')+f('title',tr('Planner name'),'maxlength="40"')+f('sign',tr('Money sign'),'maxlength="5"')+f('water',tr('Glasses of water a day'),'type="number" min="1" max="16"')+f('move',tr('Minutes of moving a day'),'type="number" min="5" max="300"'))}
  ${card(tr('Reminders and Windows'),`<ul>${c('ring',s.ring,tr('Remind me about fixed times'),tr('Ten minutes before, and when it’s time to get ready. Bills on the day they’re due.'))}${c('ptray',pref.tray,tr('Keep running when I close the window'),tr('Needed for reminders. It sits by the clock.'))}${c('pauto',pref.autostart,tr('Start with Windows'),tr('Opens quietly in the background.'))}</ul><p class="sm">${pref.hotkey?tr('Press Ctrl + Shift + Space anywhere and a small window opens for your thought.'):tr('Another program is using Ctrl + Shift + Space. Right-click the Lumi icon by the clock to catch a thought instead.')}</p>${btn('ping','',tr('Send a test reminder'))}`)}
  ${card(tr('Phone'),`<ul>${c('phone',pref.phone,tr('Send reminders to my phone too'),tr('Uses ntfy, a free app. They arrive even when this computer is off, up to three days ahead.'))}${pref.phone?c('phoneHide',pref.phoneHide,tr('Keep the details private'),tr('Your phone only says that something is coming up, not what.')):''}</ul>
    ${pref.phone?`<ol class="steps"><li>${tr('Install <b>ntfy</b> from the App Store and allow notifications.')}</li><li>${tr('Tap <b>+</b> and type this code as the topic:')}<div class="row"><code id="topic">${esc(pref.phoneTopic)}</code>${btn('phoneCopy','',tr('Copy'))}${btn('phoneNew','',tr('New code'),'txt')}</div></li><li>${btn('phoneTest','',tr('Send a test to my phone'),'go')}</li></ol><p class="sm dim">${tr('Treat the code like a password: anyone who has it can read these reminders. They pass through the ntfy.sh server.')}</p>${phoneErr?`<p class="sm" role="status">${tr('Not every reminder reached ntfy. Lumi keeps trying.')}</p>`:''}`:''}`)}
  ${card(tr('Your data'),`<p>${tr(pref.phone?'Everything stays in one file on this computer, except the reminders sent to your phone.':'Everything stays in one file on this computer.')} ${tr('A copy is made each day you open the app, and the last 14 are kept. “Save a backup” makes one file with your photos in it, too.')}</p><div class="row">${btn('expo','',tr('Save a backup'))}${btn('impo','',tr('Open a backup'))}${btn('fold_','',tr('Open data folder'))}</div><p class="sm dim">Lumi ${esc(pref.version||'')}</p>`)}</div>
  ${card(tr('Folders'),`<p>${tr('Click a folder’s picture to change its name, pattern, colours, emoji or photo. Untick folders you don’t need; nothing inside is deleted.')}</p><div class="row" role="group" aria-label="${tr('Shape')}"><span class="sm">${tr('Shape:')}</span>${[['folder','Folder'],['round','Circle'],['square','Square'],['heart','Heart']].map(([k,t])=>btn('shape',k,tr(t),'',`aria-pressed="${s.shape===k}"`)).join('')}</div><ul id="folds"><li><span class="grow">${tr('Today banner')}</span><button data-a="pat" data-id="banner" class="fbtn" aria-label="${tr('Change the banner')}">${foldEl('banner')}</button></li>${FOLD.map(([k])=>`<li><label><input type="checkbox" data-a="fold" data-id="${k}" ${s.off.includes(k)?'':'checked'}>${esc(fname(k))}</label><button data-a="pat" data-id="${k}" class="fbtn" aria-label="${tr('Change the look of {0}',esc(fname(k)))}">${foldEl(k)}</button></li>`).join('')}</ul>`)}</div>`}
};
function verse(){const v=all('verse'),x=v[Math.abs(diff('2027-01-01',today()))%v.length];return `<section class="card raspc"><p class="tag" style="color:#ffd3e2">${tr('verse of the day')}</p><h2><i>${esc(x.text)}</i></h2><p>${esc(x.ref)}</p></section>`}

/* ---------- typing is kept as it happens: nothing waits for a click elsewhere or a clean exit ---------- */
const DR={dump:'',quickT:'',branchT:'',capText:'',...ls.get('lumi-drafts')},draft=(i,v)=>{DR[i]=v;ls.set('lumi-drafts',DR)},clr=i=>{$(i).value='';draft(i,'')};
let liveT,live=null;
function field(e){const[id,k]=e.dataset.f.split('|');let v=e.value.trim(),d;
  if(id==='settings'){d={...set_(),k:'settings'};if(k==='water')v=Math.min(16,Math.max(1,Math.round(+v)||8));if(k==='move')v=Math.min(300,Math.max(5,Math.round(+v)||30))}
  else if(id==='wheel'){d=doc('wheel',{k:'wheel',v:{}});d.v[k]=+v;return[id,d]}
  else d=id.startsWith('day')?dd(id.slice(4)):doc(id,id.startsWith('week')?{k:'week',win:''}:{k:'month',goals:'',refl:''});
  d[k]=v;return[id,d]}
function flush(){clearTimeout(liveT);if(!live)return;const[id,d]=field(live);live=null;S.set(id,d);stale=true;save()}
document.addEventListener('input',e=>{const t=e.target;if(t.id in DR)draft(t.id,t.value);
  if(t.closest('#dlg')&&ed){clearTimeout(ed.t);const me=ed;me.t=setTimeout(()=>{if(ed===me&&$('dlg').open)ls.set('lumi-form',{kind:me.kind,id:me.id,v:vals()})},300)}
  if(ready&&t.dataset.f&&t.matches('textarea,input:not([type]),input[type=text]')){live=t;clearTimeout(liveT);liveT=setTimeout(flush,500)}});
addEventListener('beforeunload',()=>{if(!ready)return;flush();api.saveNow(Object.fromEntries(S))});
addEventListener('blur',()=>{held=false;flush()});

/* ---------- render ---------- */
let painted='';function paint(s){const l={look:s.look,mbg:s.mbg,mhot:s.mhot},k=JSON.stringify(l);document.documentElement.dataset.shape=s.shape;if(k===painted)return;painted=k;api.theme({...themes.apply(document.documentElement,l),s:l})}
function speak(){lang.set(pref.lang);document.documentElement.lang=lang.now();for(const e of document.querySelectorAll('[data-t]')){const t=e.dataset.t;if(e.matches('input')){e.placeholder=tr(t);e.setAttribute('aria-label',tr(e.dataset.l||t))}else if(e.matches('aside'))e.setAttribute('aria-label',tr(t));else e.textContent=tr(t)}}
const typing=()=>{const e=document.activeElement;return $('view').contains(e)&&e.matches('input:not([type=checkbox]):not([type=range]):not([type=color]),textarea,select')&&!['dump','quickT','branchT'].includes(e.id)};
function render(force){
  flush();
  if(!force&&(held||typing())){stale=true;return}stale=false;
  const e=document.activeElement,key=e?.dataset?.a&&document.body.contains(e)&&!e.closest('dialog')?`[data-a="${e.dataset.a}"][data-id="${CSS.escape(e.dataset.id||'')}"]`:e?.id&&$('view').contains(e)?'#'+e.id:null,at=key&&e.id in DR?e.selectionStart:0;
  const s=set_();paint(s);
  const n=all('task').filter(t=>!t.done&&!t.day&&!t.someday).length,c=k=>tab===k?'aria-current="page"':'';
  const nav=(k,t)=>`<button data-a="go" data-id="${k}" ${c(k)}>${ico(k)}${t}</button>`;
  $('side').innerHTML=`<b>${esc(s.title||'Lumi')}</b>${nav('today',tr('Today'))}${nav('week',tr('This week'))}${nav('calendar',tr('Calendar'))}${nav('thoughts',tr('Thoughts')+(n?` (${n})`:''))}<span class="h row sb">${tr('My folders')}<button data-a="foldsGo" aria-label="${tr('Change how folders look')}" title="${tr('Change how folders look')}"><svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20l1-5L16 4l4 4L9 19z"/></svg></button></span>${FOLD.filter(f=>!s.off.includes(f[0])).map(([k])=>`<button data-a="go" data-id="${k}" ${c(k)} title="${tr('Right-click to change its look')}">${foldEl(k)}<span class="ft">${esc(fname(k))}</span></button>`).join('')}<span class="h">${tr('More')}</span>${nav('setup',tr('Settings'))}`;
  const op=[...$('view').querySelectorAll('details[open]')].map(d=>d.id);
  let h;try{h=V[tab]()}catch(x){console.error(x);h=card(tr('This page could not be shown'),`<p>${tr('Your data is safe. The other pages still work.')}</p>`,btn('fold_','',tr('Open data folder')),'pinkc')}$('view').innerHTML=h;op.forEach(i=>{if($(i))$(i).open=true});
  if($('dial')){$('dial').innerHTML=FACE;drawT(true)}
  for(const i of['dump','quickT','branchT'])if(DR[i]&&$(i)){$(i).value=DR[i];if(key==='#'+i)$(i).setSelectionRange(at,at)}
  if(key)document.querySelector(key)?.focus({preventScroll:true});
}

/* ---------- one form for everything ---------- */
let ed=null;
function openEd(kind,id,pre={},typed=null,on_=''){
  const r={...(S.get(id)||pre),...typed},[n,F]=K[kind];ed={kind,id,photo:r.photo||'',on:kind==='event'&&S.has(id)&&r.rep&&on_&&occurs(r,on_)?on_:''};
  $('dlgOne').hidden=!ed.on;$('dlgOne').textContent=ed.on?tr('Delete only this one ({0})',short(ed.on)):'';$('dlgDel').textContent=tr(ed.on?'Delete all of them':'Delete');
  $('dlgH').textContent=tr(S.has(id)?'Edit: {0}':'New: {0}',tr(n));$('dlgDel').hidden=!S.has(id);
  $('dlgF').innerHTML=F.map(([k,l0,t,o])=>{const l=tr(l0);const v=r[k]??(k==='min'?15:k==='goal'?7:k==='rep'&&kind==='bill'?'m':''),I=`id="f_${k}"`,req=/!$/.test(t)||t==='text'?'required':'',T=t.replace(/[?!]/,'');
    const w=['text','area','lines','photo','check'].includes(T)?'w':'';
    if(T==='days'){const W=v&&v.length?v:r.day?[weekday(r.day)]:[];return `<fieldset class="w wd" ${I} ${['w','b'].includes(r.rep)?'':'hidden'}><legend>${l}</legend><div class="row">${[0,1,2,3,4,5,6].map(i=>`<label class="sm"><input type="checkbox" value="${i}" ${W.includes(i)?'checked':''}> ${fmt(add('2027-01-04',i),{weekday:'short'})}</label>`).join('')}</div></fieldset>`}
    if(T==='check')return `<label class="row w"><input type="checkbox" ${I} ${v?'checked':''}> ${l}</label>`;
    if(T==='sel')return `<label class="f">${l}<select ${I}>${o.map(([a,b])=>`<option value="${a}" ${String(a)===String(v)?'selected':''}>${tr(b)}</option>`).join('')}</select></label>`;
    if(T==='area'||T==='lines')return `<label class="f w">${l}<textarea ${I} rows="5" ${req}>${esc(T==='lines'?(v||[]).map(s=>s.t).join('\n'):v)}</textarea></label>`;
    if(T==='photo')return `<label class="f w">${l}<input type="file" accept="image/*" ${I}><span class="sm dim" id="phMsg">${v?tr('A photo is saved. Choose another to replace it.'):tr('Optional. A pattern fills in without one.')}</span></label>`;
    return `<label class="f ${w}">${l}<input ${I} type="${T==='num'?'number':T}" ${T==='num'?'min="0" step="any" inputmode="decimal"':''} ${req} value="${esc(v)}" maxlength="300"></label>`}).join('');
  ed.start=JSON.stringify(typed?null:vals());if(!$('dlg').open)$('dlg').showModal();
}
/* how one folder looks: changes show at once in the preview and are kept on Save */
let fe=null;
function openFold(id){const s=set_();fe={id,p:+pat(id).slice(1),f:{name:'',icon:'',a:'#ee6a9f',b:'#ffffff',...s.fold[id]}};drawFold();if(!$('fdlg').open)$('fdlg').showModal()}
function drawFold(){const {id,p,f}=fe,own=[0,1,2,3].includes(f.t),b=id==='banner';$('fdlgH').textContent=b?tr('Today banner'):f.name||fbase(id);
  $('fprev').innerHTML=foldEl(id,f,'p'+p);
  $('fdlgF').innerHTML=(b?'':`<label class="f">${tr('Name')}<input id="fo_name" value="${esc(f.name)}" placeholder="${esc(fbase(id))}" maxlength="30"></label><label class="f">${tr('Emoji')}<input id="fo_icon" value="${esc(f.icon)}" placeholder="${tr('Win + . opens the emoji list')}" maxlength="16"></label>`)+
  `<div class="g w"><strong>${tr('Ready-made patterns')}</strong><div class="row">${Array.from({length:10},(_,i)=>`<button type="button" data-a="fpat" data-id="${i}" class="pk p${i}" aria-label="${tr('Pattern {0}',i+1)}" aria-pressed="${f.t===undefined&&p===i}"></button>`).join('')}</div></div>
  <div class="g w"><strong>${tr('My own')}</strong><div class="row">${['Plain','Dots','Stripes','Checks'].map((t,i)=>btn('fown',i,tr(t),'',`aria-pressed="${f.t===i}"`)).join('')}</div>${own?`<div class="ff"><label class="f">${tr('First colour')}<input type="color" id="fo_a" value="${isHex(f.a)?f.a:'#ee6a9f'}"></label>${f.t?`<label class="f">${tr('Second colour')}<input type="color" id="fo_b" value="${isHex(f.b)?f.b:'#ffffff'}"></label>`:''}</div>`:''}</div>
  <label class="f w">${tr('Photo')}<input type="file" accept="image/*" id="fo_photo"><span class="sm dim" id="foMsg">${f.t==='photo'?tr('Your photo is on it. Pick a pattern to take it off.'):tr('Optional. It covers the whole folder.')}</span></label>`}
$('fdlg').addEventListener('input',e=>{const k=e.target.id.slice(3);if(['name','icon','a','b'].includes(k)){fe.f[k]=k==='icon'?[...new Intl.Segmenter().segment(e.target.value.trim())][0]?.segment||'':e.target.value;$('fprev').innerHTML=foldEl(fe.id,fe.f,'p'+fe.p)}});
$('fdlg').addEventListener('change',async e=>{if(e.target.id!=='fo_photo'||!e.target.files[0])return;const me=fe;$('foMsg').textContent=tr('Uploading…');
  try{const id=await api.photo(await(await shrink(e.target.files[0])).arrayBuffer());if(fe===me){fe.f.photo=id;fe.f.t='photo';drawFold()}}catch{if(fe===me)$('foMsg').textContent=tr('This photo type can’t be read here. Try a JPEG or PNG.')}});
$('fdlg').addEventListener('submit',()=>{const {id,p,f}=fe,s=set_(),x={...f,name:f.name.trim()};if(x.t===undefined)delete x.t;put([['settings',{...s,k:'settings',pat:{...s.pat,[id]:p},fold:{...s.fold,[id]:x}}]],tr('Saved'))});
for(const i of['dlg','fdlg'])$(i).addEventListener('close',()=>{
  if(i==='dlg'&&ed){clearTimeout(ed.t);ls.del('lumi-form');const v=vals(),{kind,id}=ed;if(!ed.kept&&JSON.stringify(v)!==ed.start){undo=()=>openEd(kind,id,{},v);toast(tr('Closed without saving'),true)}}
  $(i+'F').innerHTML='';$(i+'H').textContent='';$('fprev').innerHTML='';if(i==='fdlg')fe=null});
document.addEventListener('contextmenu',e=>{const b=e.target.closest('[data-a=go]');if(b&&ready&&FN[b.dataset.id]){e.preventDefault();openFold(b.dataset.id)}});
function vals(){const o={};for(const[k,,t]of K[ed.kind][1]){const e=$('f_'+k);if(!e||t==='photo')continue;const T=t.replace(/[?!]/,'');
  o[k]=T==='days'?[...e.querySelectorAll('input:checked')].map(x=>+x.value):T==='check'?(e.checked?1:0):T==='lines'?e.value.split('\n').map(s=>s.trim()).filter(Boolean).map((was=>x=>{const i=was.findIndex(s=>s.t===x);return{t:x,d:i>=0&&!!was.splice(i,1)[0].d}})([...S.get(ed.id)?.steps||[]])):T==='num'?(e.value===''?'':+e.value):e.value.trim()}
  if(K[ed.kind][1].some(f=>f[2]==='photo'))o.photo=ed.photo;return o}
$('dlg').addEventListener('submit',e=>{const o=vals(),old=S.get(ed.id);if(!o.text){e.preventDefault();return $('f_text').focus()}ed.kept=true;
  if(ed.kind==='bill')o.dom=old&&old.day===o.day?old.dom||+o.day.slice(8):+o.day.slice(8);
  if(ed.kind==='event'){const W=['w','b'].includes(o.rep)?o.wd:[];if(W.length&&!W.includes(weekday(o.day)))for(let i=1;i<7;i++)if(W.includes(weekday(add(o.day,i)))){o.day=add(o.day,i);break}
    o.wd=W.length>1?W:[]}
  if(ed.kind==='task')o.someday=!o.day&&!!old?.someday;
  if(ed.kind==='since'&&o.day>today())o.day=today();
  put([[ed.id||newId(ed.kind),{k:ed.kind,at0:Date.now(),done:false,...old,...o}]],old?null:tr('Saved'))});
async function shrink(f){const b=await createImageBitmap(f),s=Math.min(1,1200/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return new Promise((r,j)=>c.toBlob(o=>o?r(o):j(Error()),'image/jpeg',.85))}
async function photo(e){const f=e.target.files[0],me=ed,go=$('dlg').querySelector('.go');if(!f)return;go.disabled=true;$('phMsg').textContent=tr('Uploading…');
  try{const b=await shrink(f).catch(()=>null);if(!b)throw{message:tr('This photo type can’t be read here. Try a JPEG or PNG.')};me.photo=await api.photo(await b.arrayBuffer());if(ed===me)$('phMsg').textContent=tr('Photo added. Press Save to keep it.')}
  catch(x){if(ed===me&&$('phMsg'))$('phMsg').textContent=x instanceof Error?tr('That photo could not be saved. Try again.'):x.message}go.disabled=false}

/* ---------- actions ---------- */
function capture(day){const t=$('capText').value.trim();if(!t)return $('capText').focus();clr('capText');const p=read(t,today());if(p.rel)return put(made(p),tr('Added for {0}',when(p.day,p.time)));put([[newId('task'),{k:'task',text:t,day,min:15,star:0,steps:[],done:false,at0:Date.now()}]],day?tr('On today’s list'):tr('Saved. You can forget it now.'))}
function go(v){tab=v;skip=0;find='';if(location.hash.slice(1)!==v)location.hash=v;render(true);scrollTo(0,0)}
const day=(d,f,m)=>{const x=dd(d);f(x);put([['day-'+d,x]],m)};
const read=(t,d)=>parse(t,d,new Date(),lang.now()==='de'),when=(d,t)=>[(d!==today()||!t)&&near(d),t].filter(Boolean).join(', ');
const made=p=>p.rep&&p.days.length>1?[[newId('event'),{k:'event',text:p.text,day:p.day,time:p.time,prep:0,rep:p.rep,wd:p.days.map(weekday).sort(),at0:Date.now()}]]:p.time||p.rep?p.days.map((d,i)=>[newId('event'),{k:'event',text:p.text,day:d,time:p.time,prep:0,rep:p.rep,at0:Date.now()+i}]):[[newId('task'),{k:'task',text:p.text,day:p.day,min:15,star:0,steps:[],done:false,at0:Date.now()}]];
const A={
  async zoom(z){pref=await api.prefs({zoom:Math.min(2,Math.max(.6,Math.round(z*10)/10))});if(tab==='setup')render()},
  sortIt(){const L=$('dump').value.split('\n').map(x=>x.trim()).filter(Boolean);if(!L.length)return $('dump').focus();const a=L.flatMap(x=>made(read(x,today()))),e=a.filter(x=>x[1].k==='event').length,t=a.length-e;clr('dump');const w=[...new Map(a.filter(x=>x[1].day).map(x=>[x[1].text,x[1]])).values()].slice(0,3).map(x=>x.text+': '+when(x.day,x.time)).join(' · ');put(a,tr('Sorted: {0}',[e&&tr(e>1?'{0} dates':'{0} date',e),t&&tr(t>1?'{0} to-dos':'{0} to-do',t)].filter(Boolean).join(', '))+(w?' · '+w:''))},
  wat(n){day(cur,x=>x.water=Math.max(0,x.water+ +n))},mov(n){day(cur,x=>x.move=Math.max(0,x.move+ +n))},slp(n){day(cur,x=>{const v=x.sleep===''?7:Math.min(SLEEP,Math.max(0,+x.sleep+ +n));x.sleep=v||''})},
  evt(id){day(cur,x=>x.ev=x.ev.includes(id)?x.ev.filter(y=>y!==id):[...x.ev,id])},
  slip(id){const x=S.get(id);put([patch(id,{best:Math.max(+x.best||0,diff(x.day,today())),day:today()})],tr('Fresh start. Your best number is safe'))},
  low1(a){openEd('task',null,{text:'',day:today(),min:5,star:1});$('f_text').placeholder=tr('Five minutes for {0}',tr(a))},
  map(id){mapId=id;nodeId='r';render(true)},maps(){mapId=null;render(true)},node(i){nodeId=i;render(true)},
  nodeDo(i){const n=S.get(mapId).nodes.find(x=>x.i===i);put([[newId('task'),{k:'task',text:n.t,day:today(),min:15,star:0,steps:[],done:false,at0:Date.now()}]],tr('On today’s list'))},
  nodeDel(i){const m=doc(mapId),gone=new Set([i]);nodeId=m.nodes.find(x=>x.i===i).p;for(let n=-1;n!==gone.size;){n=gone.size;for(const x of m.nodes)if(gone.has(x.p))gone.add(x.i)}m.nodes=m.nodes.filter(x=>!gone.has(x.i));put([[mapId,m]],gone.size>1?tr('{0} bubbles removed',gone.size):tr('Bubble removed'))},
  look(v){put([['settings',{...set_(),k:'settings',look:v}]])},ring(){const s=set_();put([['settings',{...s,k:'settings',ring:!s.ring}]])},
  async ptray(){pref=await api.prefs({tray:!pref.tray});render(true)},async pauto(){pref=await api.prefs({autostart:!pref.autostart});render(true)},
  async phone(){pref=await api.prefs({phone:!pref.phone});render(true);await phoneSync()},async phoneHide(){pref=await api.prefs({phoneHide:!pref.phoneHide});render(true);await phoneSync()},
  async phoneNew(){if(!await ask(tr('Get a new code?'),tr('The old one stops working: waiting reminders are taken back from it. Then type the new code into ntfy on your phone.'),tr('New code')))return;pref=await api.prefs({phoneNew:true});render(true);toast(tr('New code made'));await phoneSync()},
  async phoneCopy(){await api.copy(pref.phoneTopic);toast(tr('Code copied'))},async phoneTest(){const e=await api.phoneTest();toast(e?tr('That didn’t go through. Check your internet connection and try again.'):tr('Sent. It should reach your phone in a few seconds.'))},
  ping(){api.notify(tr('Hello from Lumi'),tr('Reminders work. That’s all.'))},fold_(){api.folder()},
  async expo(){try{if(await api.export(Object.fromEntries(S)))toast(tr('Backup saved'))}catch{toast(tr('The backup could not be saved'))}},
  async impo(){let x;try{x=await api.import()}catch{return toast(tr('That file is not a Lumi backup'))}if(!x)return;
    const c=checker.check(x);x=c.data;if(!Object.keys(x).length)return toast(tr('That file is not a Lumi backup'));
    const count=m=>[...m].filter(d=>K[d.k]).length;
    if(!await ask(tr('Replace everything with this backup?'),tr('Now you have {0} entries, the backup has {1}. What you have now is saved to the backups folder first.',count(S.values()),count(Object.values(x))),tr('Replace')))return;
    flush();try{await api.beforeRestore(Object.fromEntries(S))}catch{return toast(tr('The backup could not be saved'))}
    put([...[...S.keys()].filter(k=>!Object.hasOwn(x,k)).map(k=>[k,null]),...Object.entries(x)],[tr('Backup opened'),mended(c)].filter(Boolean).join('. '))},
  yv(n){yv=Math.min(2100,Math.max(2000,yv+ +n));render(true)},moneyMore(){moneyN+=100;render(true)},
  go(v){if(v==='today')cur=today();if(v==='year')yv=YEAR();if(v==='money')moneyN=100;if(v==='maps')mapId=null;go(v)},sub(k){sub[tab]=k;render(true)},bills(){sub.money='b';go('money')},
  dayTo(d){cur=d;go('today')},dayW(d){cur=d;render(true)},wk(n){cur=add(cur,+n);render(true)},
  mo(n){const d=dt(mon+'-01');d.setMonth(d.getMonth()+ +n);mon=iso(d).slice(0,7);render(true)},moTo(m){mon=m;year=false;render(true);scrollTo(0,0)},yr(v){year=!!v;render(true)},
  energy(e){skip=0;showAll=false;day(cur,x=>x.energy=e)},showAll(){showAll=true;render(true)},
  water(v){const[d,n]=v.split('|');day(d,x=>x.water=x.water===+n?+n-1:+n)},mood(v){const[m,d]=v.split('|');day(d,x=>x.mood=x.mood===m?'':m)},
  hab(v){const[h,d]=v.split('|');day(d,x=>x.h=x.h.includes(h)?x.h.filter(y=>y!==h):[...x.h,h])},
  tick(id){const t=S.get(id);skip=0;put([patch(id,t.done?{done:false,doneDay:''}:{done:true,doneDay:tab==='today'?cur:today()})],t.done?tr('Back on the list'):tr('Done. That counts.'))},
  step(id){const t=doc(id),s=t.steps.find(s=>!s.d);if(s)s.d=true;put([[id,t]],tr('One step closer'))},
  gstep(v){const[id,i]=v.split('|'),g=doc(id);g.steps[+i].d=!g.steps[+i].d;put([[id,g]])},
  gtoday(id){const s=S.get(id).steps.find(x=>!x.d);if(s)put([[newId('task'),{k:'task',text:s.t,day:today(),min:15,star:1,steps:[],done:false,at0:Date.now()}]],tr('On today’s list'))},
  rstep(v){const[id,i]=v.split('|'),r={id,...S.get(id)},k=rkey(r,today()),x=doc(k,{k:'rt',d:{}}),t=skeys(r)[+i],a=x.d[id]||[];x.d[id]=a.includes(t)?a.filter(y=>y!==t):[...a,t];put([[k,x]])},
  starter(){const s=a=>a.map(t=>({t,d:false}));put([[newId('routine'),{k:'routine',text:tr('Morning'),when:'d',at0:Date.now(),steps:s([tr('Big glass of water'),tr('Meds, if you take them'),tr('Wash face, brush teeth'),tr('Get dressed'),tr('Look at Today')])}],[newId('routine'),{k:'routine',text:tr('Evening'),when:'d',at0:Date.now()+1,steps:s([tr('Tidy for ten minutes'),tr('Pick one thing for tomorrow'),tr('Phone on the charger'),tr('Brush teeth')])}]],tr('Two routines added'))},
  skip(){skip++;render(true)},pick(){const p=all('task').filter(t=>!t.done&&!t.day),u=p.filter(t=>!t.someday),l=u.length?u:p,t=l[Math.floor(Math.random()*l.length)];if(t)put([patch(t.id,{day:cur,someday:false})],tr('Picked. Decision made.'))},
  toDay(x){const[id,d]=x.split('|');put([patch(id,{day:d,someday:false})],tr('Moved to {0}',Math.abs(diff(today(),d))<2?near(d).toLowerCase():near(d)))},some(id){put([patch(id,{day:'',someday:true})],tr('Parked in someday'))},
  drop(id){put([[id,null]],tr('Let go'))},oldIn(){const r=today();put(all('task').filter(t=>!t.done&&t.day&&t.day<r).map(t=>patch(t.id,{day:'',someday:false})),tr('Moved to thoughts'))},
  paid(id){const b=S.get(id);put([patch(id,b.rep?{day:nextDue(b)}:{done:true,doneDay:today()}),[newId('money'),{k:'money',text:b.text,amount:b.amount||0,dir:'out',day:today(),cat:{bill:tr('Bills'),sub:tr('Subscriptions'),buy:tr('Shopping')}[b.type]||tr('Bills'),at0:Date.now()}]],tr('Paid, and added to spending'))},
  pg(v){const[id,n]=v.split('|'),b=S.get(id),a=(+b.at||0)+ +n;put([patch(id,{at:+b.pages?Math.min(a,+b.pages):a})],tr('Nice reading'))},bdone(id){put([patch(id,{status:'done',at:S.get(id).pages||S.get(id).at||''})],tr('Finished a book!'))},
  stage(id){put([patch(id,{stage:STAGES[STAGES.indexOf(S.get(id).stage)+1]})],tr('Moved along'))},
  edit(x){const[id,d]=x.split('|'),r=S.get(id);if(r)openEd(r.k,id,{},null,d)},delOne(){const{id,on}=ed;ed.kept=true;$('dlg').close();put([patch(id,{ex:[...(S.get(id).ex||[]),on]})],tr('Only that one was deleted'))},new(v){const[k,d,t]=v.split('|');openEd(k,null,{day:d||'',...(t&&{type:t,status:t})})},
  close(){$('dlg').close()},delEd(){const id=ed.id;ed.kept=true;$('dlg').close();put([[id,null]],tr('Deleted'))},
  undo(){if(undo){const u=undo;undo=null;$('toast').hidden=true;typeof u==='function'?u():put(u)}},retry(){save()},capToday(){capture(today())},unfind(){find='';render(true)},
  fold(k){const s=set_();s.k='settings';s.off=s.off.includes(k)?s.off.filter(x=>x!==k):[...s.off,k];put([['settings',s]])},
  pat(k){openFold(k)},fpat(i){fe.p=+i;delete fe.f.t;drawFold()},fown(i){fe.f.t=+i;drawFold()},fclose(){$('fdlg').close()},
  freset(){const s=set_(),id=fe.id,pt={...s.pat},fo={...s.fold};delete pt[id];delete fo[id];$('fdlg').close();put([['settings',{...s,k:'settings',pat:pt,fold:fo}]],tr('Back to the original look'))},
  foldsGo(){go('setup');$('folds').scrollIntoView({block:'center'})},shape(v){put([['settings',{...set_(),k:'settings',shape:v}]])},
  async lang(v){pref=await api.prefs({lang:v});$('toast').hidden=true;$('toast').firstChild.textContent='';speak();render(true);phoneSync()},
  tset(m){timer={left:m*60,run:false};saveT();drawT(true)},
  tgo(){beepInit();if(timer.left<=0)timer.left=300;timer=timer.run?{left:left(),run:false}:{end:Date.now()+timer.left*1000,run:true};saveT();drawT(true)},
  tmore(){beepInit();timer={end:Date.now()+(left()+300)*1000,run:true};saveT();drawT(true)}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&ready)A[b.dataset.a](b.dataset.id)});
document.addEventListener('submit',e=>{if(e.target.id==='cap'){e.preventDefault();capture('')}if(e.target.id==='quick'){e.preventDefault();const t=$('quickT').value.trim();if(t){clr('quickT');const p=read(t,cur);p.unsure?put(made(p),tr('I’m not sure when you mean, so it went to Thoughts as you wrote it.')):put(made(p).map(([i,d])=>[i,{...d,day:d.day||cur}]),p.time||p.day?tr('Added for {0}',when(p.day||cur,p.time)):tr('Added'))}}
  if(e.target.id==='branch'){e.preventDefault();const t=$('branchT').value.trim();if(t){clr('branchT');const m=doc(mapId);m.nodes=[...(m.nodes||[]),{i:newId('n'),p:nodeId,t}];put([[mapId,m]]);$('branchT').focus()}}
  if(e.target.id==='findF'){e.preventDefault();find=$('find').value.trim();render(true)}});
// a weekly event starts on its own weekday; more can be ticked next to it
function weekdays(){const w=$('f_wd');if(!w)return;const L=[...w.querySelectorAll('input')],on_=L.filter(x=>x.checked);w.hidden=!['w','b'].includes($('f_rep').value);if($('f_day').value&&on_.length<2)L.forEach((x,i)=>x.checked=i===weekday($('f_day').value))}
/* a question before something big; answers true or false */
function ask(h,p,yes){$('askH').textContent=h;$('askP').textContent=p;$('askY').textContent=yes;const d=$('ask');d.returnValue='';d.showModal();return new Promise(r=>d.addEventListener('close',()=>r(d.returnValue==='yes'),{once:true}))}
document.addEventListener('change',e=>{if(e.target.id==='f_photo')return photo(e);if(e.target.id==='f_rep'||e.target.id==='f_day')weekdays();if(!e.target.dataset.f||!ready)return;clearTimeout(liveT);live=null;put([field(e.target)])});
document.addEventListener('pointerdown',()=>held=true,true);
for(const n of['pointerup','pointercancel'])document.addEventListener(n,()=>setTimeout(()=>{held=false;if(stale)render()},60),true);
document.addEventListener('focusout',()=>setTimeout(()=>{if(stale)render()},60));
document.addEventListener('keydown',e=>{if(!e.ctrlKey||e.altKey||!ready)return;const z=e.key==='+'||e.key==='='?(pref.zoom||1)+.1:e.key==='-'?(pref.zoom||1)-.1:e.key==='0'?1:0;if(z){e.preventDefault();A.zoom(z)}});
let zw=0;addEventListener('wheel',e=>{if(!e.ctrlKey||!ready)return;e.preventDefault();if(Date.now()-zw>80){zw=Date.now();A.zoom((pref.zoom||1)-Math.sign(e.deltaY)*.1)}},{passive:false});
document.addEventListener('keydown',e=>{if(!e.ctrlKey||e.altKey||e.shiftKey||$('ask').open||$('dlg').open||$('fdlg').open||!ready)return;const p={1:'today',2:'week',3:'calendar',4:'thoughts',5:'year',6:'maps'}[e.key];if(p){e.preventDefault();A.go(p)}else if(e.key==='k'){e.preventDefault();$('capText').focus()}else if(e.key==='f'){e.preventDefault();A.go('thoughts');$('find').focus()}});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(PAGES.includes(h)&&h!==tab){tab=h;render(true)}});

/* ---------- timer: one full turn is 60 minutes ---------- */
let timer=ls.get(TK)||{left:900,run:false},ac=null;
const saveT=()=>ls.set(TK,timer),left=()=>timer.run?Math.max(0,Math.ceil((timer.end-Date.now())/1000)):timer.left;
const pt=(r,m)=>{const a=m/60*2*Math.PI;return[150+r*Math.sin(a),150-r*Math.cos(a)]};
const FACE='<circle cx="150" cy="150" r="147" class="d0"/><circle cx="150" cy="150" r="132" fill="#fff"/>'+Array.from({length:12},(_,i)=>{const p=pt(115,i*5);return `<text x="${p[0]}" y="${p[1]}">${i*5}</text>`}).join('')+'<path id="wedge" class="d1"/><circle cx="150" cy="150" r="15" class="d2"/>';
function drawT(b){const s=left();document.title=timer.run?tr('{0} min left',Math.ceil(s/60)):'Lumi';if(!$('wedge'))return;
  const m=Math.min(s/60,59.999),e=pt(95,m);$('wedge').setAttribute('d',s?`M150 150L150 55A95 95 0 ${m>30?1:0} 1 ${e[0]} ${e[1]}Z`:'');$('left').textContent=s?Math.floor(s/60)+':'+pad(s%60):tr('Time’s up');
  if(b)$('tbtns').innerHTML=`<span class="sm">${tr('Timer:')}</span>`+btn('tgo','',timer.run?tr('Pause'):s?tr('Start'):tr('5 more'))+(timer.run?btn('tmore','',tr('Add 5'))+btn('tset',15,tr('Reset')):[5,15,25,45].map(x=>btn('tset',x,x,'',`aria-label="${tr('{0} minutes',x)}" aria-pressed="${s===x*60}"`)).join(''))}
function beepInit(){try{ac=ac||new AudioContext();ac.resume()}catch{}}
function beep(){beepInit();if(!ac)return;[523,659,784].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.28;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.7);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.75)})}
let drag=false;const turn=e=>{const r=$('dial').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;A.tset(Math.round(((Math.atan2(x,-y)/(2*Math.PI)+1)%1)*12)*5||60)};
document.addEventListener('pointerdown',e=>{if(e.target.closest('#dial')&&!timer.run){drag=true;turn(e)}});
document.addEventListener('pointermove',e=>{if(drag&&$('dial'))turn(e)});
for(const n of['pointerup','pointercancel'])document.addEventListener(n,()=>drag=false);
const rung=new Set(ls.get('lumi-rung')||[]);
function remind(){if(!ready||!set_().ring)return;const now=new Date(),L=reminders(dates(),now,tr).filter(r=>!dd(r.key.split('|')[1]).ev.includes(r.key.split('|')[0]));
  if(now.getHours()>=9)for(const b of due().filter(b=>b.day===today()))L.push({key:b.id+'|'+b.day+'|bill',title:tr('{0} is due today',b.text),body:cash(b.amount)});
  for(const r of L)if(!rung.has(r.key)){rung.add(r.key);ls.set('lumi-rung',[...rung].slice(-300));api.notify(r.title,r.body)}}
// the phone gets the next three days in advance; ticking off, moving or deleting something takes its reminder back
let phoneT,phoneErr='';const phoneSoon=()=>{clearTimeout(phoneT);phoneT=setTimeout(phoneSync,800)};
async function phoneSync(){if(!ready||!pref.phoneTopic)return;const now=new Date(),L=!set_().ring?[]:upcoming(dates(),now,71,tr).filter(r=>!dd(r.key.split('|')[1]).ev.includes(r.key.split('|')[0]));
  if(set_().ring)for(const b of due()){const at=dt(b.day);at.setHours(9,0);if((at>now||b.day===today())&&at-now<71*36e5)L.push({key:b.id+'|'+b.day+'|bill',title:tr('{0} is due today',b.text),body:cash(b.amount),at:+at})}
  let e;try{e=await api.phoneSync(L.sort((a,b)=>a.at-b.at))}catch{e='failed'}
  if(!!e!==!!phoneErr){phoneErr=e;if(tab==='setup')render()}}
let lm=new Date().getMinutes(),ld=today();
setInterval(()=>{if(timer.run){if(left()<=0){timer={left:0,run:false};saveT();drawT(true);beep();toast(tr('Time’s up. Stop, stretch, or take 5 more.'));if(!document.hasFocus())api.notify(tr('Time’s up'),tr('Stop, stretch, or take 5 more.'))}else drawT()}
  const n=new Date().getMinutes();if(n!==lm){lm=n;remind();phoneSync();const d=today();if(d!==ld){if(cur===ld)cur=d;ld=d;if(ready)render()}else if(tab==='today'&&ready)render()}},1000);

/* ---------- start ---------- */
(async()=>{
  const v=location.hash.slice(1);if(PAGES.includes(v))tab=v;
  try{const r=await api.load();const c=checker.check(r.data);for(const[k,d]of Object.entries(c.data))S.set(k,d);pref=await api.prefs();speak();ready=true;$('main').inert=false;const bad=mended(c);say([r.note,bad&&bad+' '+tr('The original is in the data folder.')].filter(Boolean).join(' '));if(bad){await api.keepOriginal();save()}}
  catch{return say(tr('Your planner could not be opened. Close the app and start it again; nothing was changed.'))}
  if(timer.run&&Date.now()-timer.end>3e5){timer={left:900,run:false};saveT()} // it ran out while the app was closed
  $('capText').value=DR.capText;render(true);remind();phoneSync();
  const f=ls.get('lumi-form');if(f&&K[f.kind]&&(!f.id||S.has(f.id)))openEd(f.kind,f.id,{},f.v);else ls.del('lumi-form');
  api.onThought(async(id,text)=>{const p=read(text,today());p.rel?put(made(p),tr('Added for {0}',when(p.day,p.time))):put([[newId('task'),{k:'task',text,day:'',min:15,star:0,steps:[],done:false,at0:Date.now()}]],tr('Saved to Thoughts'));
    while(saving)await new Promise(r=>setTimeout(r,20));api.thoughtSaved(id,!failed)});
  api.ready();
})();
}
