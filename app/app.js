'use strict';
{
/* ---------- helpers ---------- */
const $=i=>document.getElementById(i), esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const {pad,iso,dt,add,diff,monday,occurs,nextDue,parse,reminders,upcoming}=lib,today=()=>iso(new Date());
const fmt=(s,o)=>dt(s).toLocaleDateString('en-GB',o), short=s=>fmt(s,{day:'numeric',month:'short'}), long=s=>fmt(s,{weekday:'long',day:'numeric',month:'long'});
const near=s=>{const n=diff(today(),s);return n===0?'Today':n===1?'Tomorrow':n===-1?'Yesterday':fmt(s,{weekday:'short',day:'numeric',month:'short'})};
const mins=m=>m<60?m+' min':Math.floor(m/60)+' h'+(m%60?' '+m%60+' min':'');
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch{return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}},del(k){try{localStorage.removeItem(k)}catch{}}};
const TK='pinknight-timer';
const REP=[['','Never'],['d','Every day'],['w','Every week'],['m','Every month'],['y','Every year']];
const STAGES=['Idea','Scripting','Editing','Scheduled','Posted'];

/* what can be saved, and the form for each: [key,label,type,options] */
const K={
 task:['to-do',[['text','What is it?','text'],['day','Day','date'],['min','Your time guess','sel',[[5,'5 min'],[15,'15 min'],[30,'30 min'],[60,'1 hour'],[120,'2 hours']]],['star','This one matters most','check'],['steps','Tiny steps, one per line','lines']]],
 event:['date',[['text','What is it?','text'],['day','Day','date!'],['time','Time, if any','time'],['prep','Getting ready and travel','sel',[[0,'None'],[15,'15 min'],[30,'30 min'],[45,'45 min'],[60,'1 hour'],[90,'1.5 hours'],[120,'2 hours']]],['rep','Repeats','sel',REP]]],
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
const PAGES=['today','week','calendar','thoughts','setup',...FOLD.map(f=>f[0])];
const AREAS=['Body','Mind','Money','Work','Love','Family','Fun','Growth'],MOODS=['Great','Good','Meh','Rough'];
const ICON={today:'M3 11l9-8 9 8v10h-6v-6H9v6H3z',week:'M4 6h16M4 12h16M4 18h10',calendar:'M4 5h16v16H4zM4 10h16M9 2v5M15 2v5',thoughts:'M4 4h16v12h-9l-5 5v-5H4z',folders:'M3 6h7l2 3h9v11H3z',setup:'M4 7h9M17 7h3M4 17h3M11 17h9M15 4v6M9 14v6'};
const ico=n=>`<svg class="i" viewBox="0 0 24 24" aria-hidden="true"><path d="${ICON[n]}"/></svg>`;

/* ---------- data: one small document per item ---------- */
const S=new Map(),api=window.planner;let ready=false,undo=null,pref={},saving=false,again=false,failed=false;
const all=k=>[...S].filter(([,d])=>d.k===k).map(([id,d])=>({id,...d})).sort((a,b)=>(a.at0||0)-(b.at0||0));
const doc=(id,b)=>structuredClone(S.get(id)||b);
const set_=()=>({name:'',title:'Lumi',look:'night',sign:'Ft',water:8,move:30,ring:true,off:['content','faith'],pat:{},...S.get('settings')});
function say(t,b){$('note').hidden=!t;$('note').textContent=t||'';if(b){const e=document.createElement('button');e.textContent=b[1];e.dataset.a=b[0];$('note').append(e)}}
async function save(){ // one write at a time; the newest state always wins
  if(saving){again=true;return}saving=true;
  do{again=false;try{await api.save(Object.fromEntries(S));if(failed){failed=false;say('')}}catch{failed=true;say('Your last changes could not be saved to disk.',['retry','Try again'])}}while(again);
  saving=false}
function put(ch,msg){const prev=ch.map(([id])=>[id,S.get(id)||null]);for(const[id,d]of ch)d?S.set(id,d):S.delete(id);save();if(msg){undo=prev;toast(msg,true)}render();phoneSoon()}
let tt;function toast(m,u){$('toast').firstChild.textContent=m;$('toast').lastChild.hidden=!u;$('toast').hidden=false;clearTimeout(tt);tt=setTimeout(()=>$('toast').hidden=true,7000)}
let n0=0;const newId=k=>k+'-'+Date.now().toString(36)+(n0++).toString(36)+Math.random().toString(36).slice(2,5);
const patch=(id,o)=>[id,{...doc(id),...o}];

/* ---------- queries ---------- */
const dates=()=>[...all('event'),...all('person').filter(p=>p.day).map(p=>({...p,text:p.text+'’s birthday',rep:'y',time:''})),...all('trip').filter(t=>t.day)];
const on=(d,E=dates())=>E.filter(e=>occurs(e,d)).sort((a,b)=>(a.time||'').localeCompare(b.time||''));
const tasks=()=>all('task').sort((a,b)=>(b.star||0)-(a.star||0));
const dd=d=>({...{k:'day',day:d,energy:'ok',mood:'',water:0,sleep:'',move:0,h:[],ev:[],good:''},...structuredClone(S.get('day-'+d)||{})});
const cash=n=>{const s=set_().sign,v=(+n||0).toLocaleString('en-GB',{maximumFractionDigits:2});return /^[$£€¥]$/.test(s)?s+v:v+' '+s};
const due=()=>all('bill').filter(b=>!b.done).sort((a,b)=>a.day.localeCompare(b.day));
const rkey=(r,d)=>r.when==='w'?'rt-w'+monday(d):r.when==='m'?'rt-m'+d.slice(0,7):'rt-d'+d;
const rdone=(r,d)=>(S.get(rkey(r,d))?.d?.[r.id]||[]).filter(t=>r.steps.some(s=>s.t===t));
const habWeek=(h,d)=>{const m=monday(d);return[0,1,2,3,4,5,6].filter(i=>S.get('day-'+add(m,i))?.h?.includes(h.id)).length};
const pat=(id)=>'p'+(set_().pat[id]??Math.max(0,['banner',...FOLD.map(f=>f[0])].indexOf(id))%10);

/* ---------- small pieces ---------- */
let tab='today',cur=today(),mon=today().slice(0,7),year=false,sub={},find='',skip=0,showAll=false,mapId=null,nodeId='r',held=false,stale=false;
const btn=(a,id,t,c='',x='')=>`<button type="button" data-a="${a}" data-id="${esc(id)}" class="${c}" ${x}>${esc(t)}</button>`;
const head=(tag,h,s='',r='')=>`<header class="row sb"><div><p class="tag">${tag}</p><h1>${h}</h1>${s?`<p>${s}</p>`:''}</div><div class="row">${r}</div></header>`;
const tabsOf=(v,l)=>`<div class="row" role="group" aria-label="Sections">${l.map(([k,t])=>btn('sub',k,t,'',`aria-pressed="${(sub[v]||l[0][0])===k}"`)).join('')}</div>`;
const tickLi=(t,r='')=>`<li class="${t.done?'done':''}"><input type="checkbox" data-a="tick" data-id="${t.id}" ${t.done?'checked':''} aria-label="Done: ${esc(t.text)}">${btn('edit',t.id,(t.star&&!t.done?'★ ':'')+t.text,'nm')}${r}</li>`;
const li=(t,r='')=>`<li>${btn('edit',t.id,t.text,'nm')}${r}</li>`;
const list=(a,f,empty)=>a.length?`<ul>${a.map(f).join('')}</ul>`:`<p class="dim">${empty}</p>`;
const card=(h,body,b='',c='')=>`<section class="card ${c}"><div class="row sb"><h2>${h}</h2><div class="row">${b}</div></div>${body}</section>`;
const bar=(a,b)=>`<div class="bar"><i style="width:${b>0?Math.min(100,Math.max(0,a/b*100)):0}%"></i></div>`;
const billLi=b=>`<li>${btn('edit',b.id,b.text,'nm')}<span class="sm">${cash(b.amount)}</span><span class="pill ${b.day<=add(today(),7)?'y':''}">${esc(near(b.day))}</span>${btn('paid',b.id,'Paid')}</li>`;
const evLi=(e,when)=>`<li><span class="pill">${esc(when||e.time||'All day')}</span>${btn('edit',e.id,e.text,'nm')}</li>`;
const li7=(h,d)=>{const M=monday(d);return `<span class="sevens" aria-label="${habWeek(h,d)} days this week">${[0,1,2,3,4,5,6].map(i=>`<i class="${dd(add(M,i)).h.includes(h.id)?'y':''}"></i>`).join('')}</span>`};
const sinceLi=x=>{const n=Math.max(0,diff(x.day,today())),b=Math.max(+x.best||0,n);return `<li><span class="num n" style="font-size:36px;width:52px">${n}</span><span class="grow">${btn('edit',x.id,x.text,'nm')}<span class="sm dim" style="display:block">Best so far: ${b} ${b===1?'day':'days'}</span></span>${btn('slip',x.id,'Start again')}</li>`};
const folders=()=>{const o=set_().off;return `<div class="big">${FOLD.filter(f=>!o.includes(f[0])).map(([k,t])=>`<button data-a="go" data-id="${k}"><span class="fold ${pat(k)}"></span>${t}</button>`).join('')}</div>`};
const habits=d=>{const D=dd(d);return `<div class="hab">${all('habit').map(h=>`<div><button class="h" data-a="hab" data-id="${h.id}|${d}" aria-pressed="${D.h.includes(h.id)}"><span>${esc(h.text)}</span><span class="sm">${habWeek(h,d)} of ${h.goal||7}</span></button><button class="txt sm e" data-a="edit" data-id="${h.id}">Edit</button></div>`).join('')}</div>`};
const water=(d,D)=>`<div class="cup" role="group" aria-label="Glasses of water">${Array.from({length:set_().water},(_,i)=>`<button data-a="water" data-id="${d}|${i+1}" aria-pressed="${D.water>i}" aria-label="${i+1} glasses">${i+1}</button>`).join('')}</div>`;

/* ---------- pages ---------- */
const V={
today(){
  const st=set_(),real=today(),D=dd(cur),low=D.energy==='low'&&!showAll,T=tasks(),open=T.filter(t=>!t.done&&t.day===cur),did=T.filter(t=>t.done&&t.doneDay===cur);
  const q=low?[...open].sort((a,b)=>(a.min||15)-(b.min||15)):open,now=q.length?q[skip%q.length]:null,step=now?.steps?.find(s=>!s.d);
  const E=dates(),ev=on(cur,E),d0=new Date(),hr=d0.getHours(),nm=hr*60+d0.getMinutes(),H=all('habit'),M=monday(cur);
  const total=open.length+did.length+ev.length+H.length,got=did.length+ev.filter(e=>D.ev.includes(e.id)).length+H.filter(h=>D.h.includes(h.id)).length,pc=total?Math.round(got/total*100):0;
  const old=cur===real?T.filter(t=>!t.done&&t.day&&t.day<real):[],hi=hr<5?'Still up':hr<12?'Good morning':hr<18?'Good afternoon':'Good evening',to27=diff(cur,'2027-01-01');
  const hero=`<section class="hero s5 ${pat('banner')}"><div class="card"><div><p class="tag">${cur===real?hi.toLowerCase()+(st.name?', '+esc(st.name):''):'looking around'}</p><h1 class="num big-d">${fmt(cur,{month:'short'})} ${+cur.slice(8)}</h1><p>${fmt(cur,{weekday:'long'})}${to27>0?`, ${to27} ${to27===1?'day':'days'} to 2027`:''}${st.name?'':'. '+btn('go','setup','Tell me your name','txt sm')}</p></div><div class="ring" style="--v:${pc}" role="img" aria-label="${pc} percent of today done"><span class="num">${pc}%<small>today</small></span></div>
  <div class="row w"><button data-a="wk" data-id="-1" aria-label="Previous day">←</button><button data-a="wk" data-id="1" aria-label="Next day">→</button>${cur!==real?btn('dayTo',real,'Back to today','go'):''}</div><div class="row w"><span class="sm">Energy:</span>${[['low','Low'],['ok','Okay'],['high','Lots']].map(([k,t])=>btn('energy',k,t,'',`aria-pressed="${D.energy===k}"`)).join('')}</div></div></section>`;
  const clear=card('Clear your head',`<textarea id="dump" rows="4" aria-label="Clear your head, one thought per line" placeholder="dentist tue 4pm&#10;edzés minden hétfő 18:30&#10;buy flowers"></textarea><div class="row sb"><span class="sm dim">One thought per line. Days and times are understood.</span>${btn('sortIt','','Sort it','go')}</div>`,'','s4');
  const water=card('Water',`<div class="row" style="gap:16px;flex-wrap:nowrap"><div class="glass" aria-hidden="true"><i style="height:${Math.min(100,D.water/st.water*100)}%"></i></div><div class="g" style="gap:8px"><span class="num n">${D.water}<small> / ${st.water}</small></span><div class="row"><button data-a="wat" data-id="-1" aria-label="One glass less">−</button><button class="go" data-a="wat" data-id="1" aria-label="One more glass">+</button></div></div></div>`,'','s3');
  const focus=`<section class="card focus s7"><div class="g" style="gap:6px"><svg id="dial" viewBox="0 0 300 300" role="img" aria-label="Focus timer dial"></svg><div id="left" role="timer"></div></div><div class="g"><p class="tag">just this one</p><h1 style="font-size:34px">${now?esc(now.text):did.length?'All done, truly':'What’s one thing?'}</h1>${step?`<p>First tiny step: <strong>${esc(step.t)}</strong></p>`:now?'':`<p>${did.length?'Stopping here is allowed.':'Type it at the top and press “Today”. One is plenty.'}</p>`}
  <div class="row">${now?(step?btn('step',now.id,'Step done','go'):'')+btn('tick',now.id,step?'All done':'Done',step?'':'go')+(q.length>1?btn('skip','','Not this one'):'')+btn('edit',now.id,step?'Edit':'Make it smaller'):T.some(t=>!t.done&&!t.day)?btn('pick','','Pick one for me','go'):''}</div><div class="row" id="tbtns"></div></div></section>`;
  if(low)return `<div class="bento">${hero}${focus}${water}${card('Low day plan','<p>One small thing, some water, and that’s a real day.</p>',btn('showAll','','Show everything'),'pinkc s5')}</div>`;
  const part=(n,a,b)=>{const x=ev.filter(e=>e.time&&e.time>=a&&e.time<b);return x.length?`<h3>${n}</h3><ul class="tl">${x.map(e=>{const[h,m]=e.time.split(':').map(Number),at=h*60+m,g=((at-(+e.prep||0))%1440+1440)%1440,s=[+e.prep?'get ready from '+pad(Math.floor(g/60))+':'+pad(g%60):'',cur===real&&nm<at?'in '+mins(at-nm):''].filter(Boolean).join(', '),ok=D.ev.includes(e.id);return `<li class="${ok?'done':''}"><span class="num t">${esc(e.time)}</span><span class="grow">${btn('edit',e.id,e.text,'nm')}${s?`<span class="sm dim" style="display:block">${s}</span>`:''}</span><input type="checkbox" data-a="evt" data-id="${e.id}" ${ok?'checked':''} aria-label="Done: ${esc(e.text)}" style="margin-top:6px"></li>`}).join('')}</ul>`:''};
  const allDay=ev.filter(e=>!e.time),plan=part('Morning','00:00','12:00')+part('Afternoon','12:00','17:00')+part('Evening','17:00','24:00');
  const soon=[];for(let i=1;i<=21&&soon.length<5;i++)for(const e of on(add(cur,i),E))if(e.rep!=='d'&&e.rep!=='w')soon.push([e,add(cur,i)]);
  const top=open.slice(0,3),rest=open.slice(3),sum=open.reduce((a,t)=>a+(+t.min||15),0),R=all('routine').filter(r=>r.when==='d'),bk=all('book').find(b=>b.status==='reading'),sn=all('since'),sl=Array.from({length:7},(_,i)=>dd(add(cur,i-6))),avg=sl.filter(x=>+x.sleep),B7=due();
  return `<div class="bento">${hero}${clear}${water}${old.length?card(`${old.length} rolled over`,`<p>Not late, just still here. Keep what still matters.</p><ul>${old.slice(0,5).map(t=>tickLi(t,btn('toDay',t.id+'|'+real,'Today')+btn('drop',t.id,'Let go','txt'))).join('')}</ul>`,btn('oldIn','','Move all to thoughts'),'pinkc s12'):''}
  ${focus}${card('Today’s plan',(allDay.length?`<ul>${allDay.map(e=>evLi(e)).join('')}</ul>`:'')+(plan||(allDay.length?'':'<p class="dim">Nothing at a fixed time.</p>'))+`<form id="quick" class="row" style="flex-wrap:nowrap"><input id="quickT" aria-label="Add to this day" placeholder="lunch with Sam 1pm" autocomplete="off" maxlength="300"><button>Add</button></form>`,btn('new','event|'+cur,'More options','txt sm'),'s5 tall')}
  ${card('Top three',list(top,t=>tickLi(t,`<span class="sm dim">${mins(+t.min||15)}</span>`),'Nothing planned. That can be on purpose.')+(rest.length?`<details id="xr"><summary>${rest.length} more, only if there’s fuel left</summary><ul>${rest.map(t=>tickLi(t,btn('toDay',t.id+'|'+add(cur,1),'Next day'))).join('')}</ul></details>`:'')+(sum?`<p class="sm">You guessed ${mins(sum)}. Leave about ${mins(Math.ceil(sum*1.5/5)*5)}.</p>`:'')+(did.length?`<details id="xd"><summary>${did.length} done</summary><ul>${did.map(t=>tickLi(t)).join('')}</ul></details>`:''),btn('new','task|'+cur,'Add'),'s7')}
  ${card('Habits',H.length?`<ul>${H.map(h=>`<li class="${D.h.includes(h.id)?'done':''}"><input type="checkbox" data-a="hab" data-id="${h.id}|${cur}" ${D.h.includes(h.id)?'checked':''} aria-label="${esc(h.text)}">${btn('edit',h.id,h.text,'nm')}${li7(h,cur)}</li>`).join('')}</ul>`:'<p class="dim">Start with one. A missed day never resets anything.</p>',btn('new','habit','Add'),'s5')}
  ${card('Sleep',`<div class="row sb"><span class="num n">${D.sleep||'–'}<small> h</small></span><div class="row"><button data-a="slp" data-id="-0.5" aria-label="Half an hour less">−</button><button class="go" data-a="slp" data-id="0.5" aria-label="Half an hour more">+</button></div></div><div class="slp" role="img" aria-label="Sleep in the last seven days">${sl.map(x=>`<div class="${x.day===cur?'is':''}"><i style="height:${Math.min(50,(+x.sleep||0)*4.6)}px"></i>${fmt(x.day,{weekday:'narrow'})}</div>`).join('')}</div>${avg.length>1?`<p class="sm dim">Average ${(avg.reduce((a,x)=>a+ +x.sleep,0)/avg.length).toFixed(1)} h</p>`:''}`)}
  ${card('Move',`<div class="row" style="flex-wrap:nowrap;gap:14px"><div class="ring" style="--v:${Math.min(100,D.move/st.move*100)}"><span class="num">${D.move}<small>min</small></span></div><div class="row"><button class="go" data-a="mov" data-id="10">+10</button><button data-a="mov" data-id="5">+5</button><button data-a="mov" data-id="-5">−5</button></div></div>`,'','s3')}
  ${card('Check-in',`<div class="row" role="group" aria-label="Mood">${MOODS.map(m=>btn('mood',m+'|'+cur,m,'',`aria-pressed="${D.mood===m}"`)).join('')}</div><input id="gd" data-f="day-${cur}|good" value="${esc(D.good)}" aria-label="One line about today" placeholder="One line worth remembering" maxlength="300">`,'','s5 pinkc')}
  ${card('Reading',bk?`${btn('edit',bk.id,bk.text,'nm')}<div class="row sb"><span class="num n">${+bk.at||0}<small>${+bk.pages?' / '+ +bk.pages:' pages'}</small></span><div class="row"><button data-a="pg" data-id="${bk.id}|1">+1</button><button class="go" data-a="pg" data-id="${bk.id}|5">+5</button></div></div>${+bk.pages?bar(bk.at||0,bk.pages):''}`:'<p class="dim">No book on the go.</p>',bk?'':btn('new','book||reading','Add'),'s7')}
  ${card('Bills',list(B7.slice(0,3),billLi,'No bills added yet.'),btn('new','bill|'+cur,'Add'),'s8')}
  ${R.length?card('Daily routines',`<ul>${R.map(r=>`<li>${btn('go','routines',r.text,'nm')}<span class="pill">${rdone(r,cur).length} of ${r.steps.length}</span></li>`).join('')}</ul>`):''}
  ${sn.length?card('Days since',`<ul>${sn.map(sinceLi).join('')}</ul>`,btn('new','since|'+real,'Add'),'s8'):''}
  ${soon.length?card('Coming up',`<ul>${soon.map(([e,d])=>evLi(e,near(d))).join('')}</ul>`):''}
  <section class="card raspc s12"><div class="strip">${[0,1,2,3,4,5,6].map(i=>{const d=add(M,i),x=dd(d);return `<button data-a="dayTo" data-id="${d}" class="${d===cur?'is':''}" aria-label="${esc(long(d))}">${fmt(d,{weekday:'short'})}<br>${+d.slice(8)}<small>${H.length&&x.h.length?x.h.length+'/'+H.length:''}</small></button>`}).join('')}</div></section>
  ${st.off.includes('faith')||!all('verse').length?'':`<div class="s12">${verse()}</div>`}<div class="s12">${card('My folders',folders())}</div></div>`;
},
year(){const w=doc('wheel',{k:'wheel',v:{}}).v,v=a=>w[a]??5,lowA=AREAS.reduce((m,a)=>v(a)<v(m)?a:m),pt2=(i,r)=>{const a=i/8*2*Math.PI;return[200+r*Math.sin(a),180-r*Math.cos(a)]},poly=r=>AREAS.map((a,i)=>pt2(i,r(a)).map(n=>n.toFixed(1)).join()).join(' '),o=(dt('2027-01-01').getDay()+6)%7,done=new Set(all('task').filter(t=>t.done).map(t=>t.doneDay)),left_=diff(today(),'2027-12-31');
  const n=Object.keys(w).length;
  return head(today()<'2027-01-01'?'almost here':'the whole year','My <i>2027</i>',today()<'2027-01-01'?`Starts in ${diff(today(),'2027-01-01')} days. No resolutions needed.`:left_>=0?`${left_} days left, all of them optional fresh starts.`:'')+`<div class="cols">${card('Life wheel',`<p>How full does each part feel right now, out of ten?</p>${AREAS.map(a=>`<label class="sl"><span>${a}</span><input type="range" id="w_${a}" min="1" max="10" value="${v(a)}" data-f="wheel|${a}"><span class="num">${v(a)}</span></label>`).join('')}`)}${card(n?`Lowest right now: <i>${lowA}</i>`:'Your shape',`<svg id="wheel" viewBox="0 0 400 360" role="img" aria-label="${esc(AREAS.map(a=>a+' '+v(a)).join(', '))}">${[2.5,5,7.5,10].map(k=>`<polygon points="${poly(()=>k*14)}" fill="none" stroke="var(--line)"/>`).join('')}<polygon points="${poly(a=>v(a)*14)}" fill="var(--hot)" fill-opacity=".45" stroke="var(--acc)" stroke-width="3" stroke-linejoin="round"/>${AREAS.map((a,i)=>{const p=pt2(i,163);return `<text x="${p[0]}" y="${p[1]}">${a}</text>`}).join('')}</svg>${n?btn('low1',lowA,'Put one small thing for '+lowA+' on today'):'<p class="dim">Move a slider to start.</p>'}`)}</div>
  ${card('A year in pixels',`<div class="px">${Array.from({length:365},(_,i)=>{const d=add('2027-01-01',i),x=S.get('day-'+d),m=MOODS.indexOf(x?.mood);return `<button data-a="dayTo" data-id="${d}" class="${m>=0?'m'+m:x?.h?.length||done.has(d)?'m2':''} ${d===today()?'is':''}" ${i?'':`style="grid-row:${o+1}"`} aria-label="${esc(long(d)+(x?.mood?', '+x.mood:''))}" title="${esc(long(d))}"></button>`}).join('')}</div><div class="lg"><span style="--c:#ffdf7e">Great</span><span style="--c:#ff83b6">Good</span><span style="--c:#c23a70">Meh, or something got done</span><span style="--c:#7b2d63">Rough</span><span style="--c:var(--blush)">Blank, which is fine</span></div>`)}`},
maps(){const L=all('map');if(!S.has(mapId)){mapId=null;nodeId='r'}
  if(!mapId)return head('follow the thread','My <i>maps</i>','For when a thought has too many arms for a list.',btn('new','map','Start a map','go'))+(L.length?`<div class="tiles">${L.map(m=>`<button class="tile" data-a="map" data-id="${m.id}">${esc(m.text)}<strong class="num">${(m.nodes||[]).length}</strong><span class="sm">${(m.nodes||[]).length===1?'idea':'ideas'}</span></button>`).join('')}</div>`:card('Put one big thing in the middle','<p>Try “2027”, “moving house” or “why am I so tired”. Then add bubbles around it.</p>','','pinkc'));
  const m=S.get(mapId),N=m.nodes||[],me=nodeId==='r'?{i:'r',t:m.text}:N.find(x=>x.i===nodeId);if(!me){nodeId='r';return V.maps()}
  const kids=N.filter(x=>x.p===nodeId),pos=i=>{const a=(i+.5*(kids.length===2))/kids.length*2*Math.PI;return[50+(kids.length>7&&i%2?26:36)*Math.sin(a),50-35*Math.cos(a)]},path=[];let c=me;while(c.i!=='r'){c=c.p==='r'?{i:'r',t:m.text}:N.find(x=>x.i===c.p);path.unshift(c)}
  return head('follow the thread',`${esc(m.text)}`,'Click a bubble to go inside it.',btn('maps','','All maps')+btn('edit',mapId,'Rename map'))+`<div class="row">${path.map(x=>btn('node',x.i,'← '+x.t)).join('')}</div><div class="map ${kids.length>7?'many':''}"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${kids.map((k,i)=>{const p=pos(i);return `<line x1="50" y1="50" x2="${p[0]}" y2="${p[1]}" vector-effect="non-scaling-stroke"/>`}).join('')}</svg>${kids.map((k,i)=>{const p=pos(i),n=N.filter(x=>x.p===k.i).length;return `<button class="bub" data-a="node" data-id="${k.i}" style="left:${p[0]}%;top:${p[1]}%">${esc(k.t)}${n?`<small>${n} inside</small>`:''}</button>`}).join('')}<div class="bub c" style="left:50%;top:50%">${esc(me.t)}</div></div>
  <form id="branch" class="row" style="flex-wrap:nowrap"><input id="branchT" aria-label="Add a bubble" placeholder="${kids.length<12?'Add a bubble here':'Twelve is full. Go inside a bubble to add more.'}" maxlength="80" autocomplete="off" ${kids.length<12?'':'disabled'}><button class="go">Add</button></form>${me.i==='r'?'':`<div class="row">${btn('nodeDo',me.i,'Put this on today')}${btn('nodeDel',me.i,'Remove this bubble','txt')}</div>`}`},
week(){const M=monday(cur),E=dates(),T=tasks(),B=due(),w=doc('week-'+M,{k:'week',win:''});
  return head('one day at a time',`${esc(short(M))} to <i>${esc(short(add(M,6)))}</i>`,'One thing a day is plenty.',btn('wk',-7,'Earlier')+btn('dayW',today(),'This week')+btn('wk',7,'Later'))+
  `<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">${[0,1,2,3,4,5,6].map(i=>{const d=add(M,i),a=on(d,E).map(e=>evLi(e)).join('')+B.filter(b=>b.day===d).map(billLi).join('')+T.filter(t=>t.day===d).map(t=>tickLi(t)).join('');return card(btn('dayTo',d,fmt(d,{weekday:'long',day:'numeric'}),'nm'),a?`<ul>${a}</ul>`:'<p class="dim">Free</p>',btn('new','task|'+d,'Add'),d===today()?'pinkc':'')}).join('')}
  ${card('One thing that went right',`<textarea id="win" rows="4" data-f="week-${M}|win" aria-label="One thing that went right">${esc(w.win)}</textarea>`,'','raspc')}</div>`},
calendar(){const E=dates(),T=all('task').filter(t=>t.day&&!t.done),B=due(),[y,m]=mon.split('-').map(Number),wd=['M','T','W','T','F','S','S'].map(x=>`<span>${x}</span>`).join('');
  const cells=(yy,mm,small)=>{const p=yy+'-'+pad(mm),n=new Date(yy,mm,0).getDate(),o=(dt(p+'-01').getDay()+6)%7;return wd+Array.from({length:n},(_,i)=>{const d=p+'-'+pad(i+1),x=[...on(d,E).map(e=>['',e.text]),...B.filter(b=>b.day===d).map(b=>['b',b.text]),...T.filter(t=>t.day===d).map(t=>['',t.text])];
    return `<button data-a="dayTo" data-id="${d}" class="${d===today()?'is ':''}${small&&x.length?'ev':''}" ${i?'':`style="grid-column:${o+1}"`} aria-label="${esc(long(d)+(x.length?': '+x.map(z=>z[1]).join(', '):''))}">${i+1}${small?'':x.slice(0,3).map(z=>`<em class="${z[0]}">${esc(z[1])}</em>`).join('')+(x.length>3?`<span class="sm">${x.length-3} more</span>`:'')}</button>`}).join('')};
  const tog=btn('yr','','Month','',`aria-pressed="${!year}"`)+btn('yr','1','Year','',`aria-pressed="${year}"`);
  if(year)return head('the whole picture',`All of <i>${y}</i>`,'Pink days have something on them. Tap one to open it.',btn('mo',-12,'Earlier')+btn('mo',12,'Later')+tog)+`<div class="yr">${Array.from({length:12},(_,i)=>`<section class="g"><h2>${btn('moTo',y+'-'+pad(i+1),new Date(y,i,1).toLocaleDateString('en-GB',{month:'long'}),'nm')}</h2><div class="cal">${cells(y,i+1,true)}</div></section>`).join('')}</div>`;
  const D=doc('month-'+mon,{k:'month',goals:'',refl:''}),name=fmt(mon+'-01',{month:'long'});
  return head('the whole picture',`${name} <i>${y}</i>`,'Tap a day to open it.',btn('mo',-1,'Earlier')+btn('mo',1,'Later')+tog+btn('new','event|'+(mon===today().slice(0,7)?today():mon+'-01'),'Add a date','go'))+`<div class="cal">${cells(y,m)}</div><div class="cols">${card(name+' goals',`<textarea id="mg" rows="4" data-f="month-${mon}|goals" aria-label="Month goals" placeholder="What would make this month feel good?">${esc(D.goals)}</textarea>`,'','pinkc')}${card('Looking back',`<textarea id="mr" rows="4" data-f="month-${mon}|refl" aria-label="Month reflection" placeholder="What helped? What can go?">${esc(D.refl)}</textarea>`)}</div>`},
thoughts(){const T=all('task').filter(t=>!t.done&&!t.day),inb=T.filter(t=>!t.someday),some=T.filter(t=>t.someday),one=inb[0],r=today(),f=find.toLowerCase();
  const hits=f?[...S].filter(([,d])=>K[d.k]&&[d.text,d.note,d.author,d.ref].some(x=>String(x||'').toLowerCase().includes(f))).slice(0,50).map(([id,d])=>({id,...d})):null;
  return head('out of your head','Thoughts to <i>sort</i>','',`<form id="findF" class="row"><input id="find" type="search" value="${esc(find)}" placeholder="Search everything" aria-label="Search everything" style="width:220px"><button>Search</button></form>`)+
  (hits?card(`${hits.length||'No'} match${hits.length===1?'':'es'}`,list(hits,h=>li(h,`<span class="pill">${K[h.k][0]}</span>`),'Try fewer letters.'),btn('unfind','','Clear search')):
  (one?`<section class="banner ${pat('banner')}"><div class="card"><p>${inb.length} to sort. Only look at this one.</p><h1>${esc(one.text)}</h1><div class="row">${btn('toDay',one.id+'|'+r,'Today','go')}${btn('toDay',one.id+'|'+add(r,1),'Tomorrow')}${btn('edit',one.id,'Pick a day')}${btn('some',one.id,'Someday')}${btn('drop',one.id,'Let it go','txt')}</div></div></section>`:card('Head’s empty. Nice.','<p>Whatever pops up goes in the bar at the top. You can decide about it later.</p>','','pinkc'))+
  `<div class="cols">${card('Waiting',list(inb.slice(1),t=>tickLi(t,btn('toDay',t.id+'|'+r,'Today')),'Nothing else.'))}${card('Someday',list(some,t=>tickLi(t,btn('toDay',t.id+'|'+r,'Today')),'Ideas without a deadline live here.'))}</div>`)},
vision(){const t=sub.vision||'b',v=all('vision'),g=all('goal'),k=all('bucket');
  return head('dream it, then do it','Vision <i>board</i>','',btn('new',{b:'vision',g:'goal',l:'bucket'}[t],'Add','go'))+tabsOf('vision',[['b','Board'],['g','Goals'],['l','Bucket list']])+
  (t==='b'?(v.length?`<div class="pols">${v.map(x=>`<div class="pol">${/^[0-9a-f-]{36}$/.test(x.photo||'')?`<img class="ph" src="photo/${x.photo}" alt="${esc(x.text)}">`:`<span class="ph p${[...x.id].reduce((a,c)=>a+c.charCodeAt(0),0)%10}"></span>`}<div class="row"><input type="checkbox" data-a="tick" data-id="${x.id}" ${x.done?'checked':''} aria-label="It happened: ${esc(x.text)}">${btn('edit',x.id,x.text,'nm')}</div></div>`).join('')}</div>`:card('What do you want 2027 to look like?','<p>Add a photo or just a few words. Tick it when it happens.</p>','','pinkc')):
  t==='g'?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">${g.map(x=>{const s=x.steps||[],n=s.find(y=>!y.d);return card(btn('edit',x.id,x.text,'nm'),s.length?`${bar(s.filter(y=>y.d).length,s.length)}<ul>${s.map((y,i)=>`<li><label><input type="checkbox" data-a="gstep" data-id="${x.id}|${i}" ${y.d?'checked':''}>${esc(y.t)}</label></li>`).join('')}</ul>${n?btn('gtoday',x.id,'Put next step on today'):'<p>Every step done.</p>'}`:'<p class="dim">Open it to add steps.</p>')}).join('')||card('Pick one to three goals','<p>More than three and none of them get your attention.</p>','','pinkc')}</div>`:
  card('Bucket list',list(k,x=>tickLi(x),'Big, small or silly, all welcome.')))},
library(){const b=all('book'),C=['#8c1045','#c23a70','#a8482f','#6d3b63','#b0356b','#7a4a12'],r=b.filter(x=>x.status==='reading'),fin=b.filter(x=>x.status==='done');
  const sh=a=>a.length?`<div class="shelf">${a.map(x=>`<button data-a="edit" data-id="${x.id}" title="${esc(x.text)}" style="background:${C[[...x.id].reduce((q,c)=>q+c.charCodeAt(0),0)%6]}">${esc(x.text)}</button>`).join('')}</div>`:'<p class="dim">An empty shelf, for now.</p>';
  return head('one more chapter','My <i>library</i>',`${fin.length} finished. Abandoning a book is allowed.`,btn('new','book','Add a book','go'))+(r.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(250px,1fr))">${r.map(x=>card(btn('edit',x.id,x.text,'nm'),`<p>${esc(x.author)}</p>${+x.pages?bar(x.at||0,x.pages)+`<p class="sm">Page ${+x.at||0} of ${+x.pages}</p>`:''}<div class="row">${btn('pg',x.id+'|10','10 more pages')}${btn('bdone',x.id,'Finished')}</div>`)).join('')}</div>`:'')+card('Up next',sh(b.filter(x=>x.status==='next')))+card('Finished',sh(fin))},
habits(){const H=all('habit'),M=monday(cur);return head('small counts','My <i>habits</i>','Missing a day never resets a habit.',btn('new','since|'+today(),'Add a day counter')+btn('new','habit','Add a habit','go'))+(H.length?card('Today',habits(today()))+card('This week',`<ul>${H.map(h=>`<li style="flex-wrap:wrap"><span style="flex:1 1 100%">${esc(h.text)}</span>${[0,1,2,3,4,5,6].map(i=>{const d=add(M,i);return `<label class="sm" style="flex:none;display:grid;justify-items:center;gap:2px">${'MTWTFSS'[i]}<input type="checkbox" data-a="hab" data-id="${h.id}|${d}" ${dd(d).h.includes(h.id)?'checked':''} aria-label="${esc(h.text+', '+long(d))}"></label>`}).join('')}</li>`).join('')}</ul>`):card('Start with one','<p>Pick something so small it feels silly, like “floss one tooth”.</p>','','pinkc'))+(all('since').length?card('Days since',`<ul>${all('since').map(sinceLi).join('')}</ul><p class="sm dim">Starting again keeps your best number.</p>`):'')},
routines(){const R=all('routine');return head('one little step','My <i>routines</i>','These checklists clear themselves, so every day starts fresh.',btn('new','routine','Add a routine','go'))+(R.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(260px,1fr))">${R.map(r=>{const d=rdone(r,today());return card(btn('edit',r.id,r.text,'nm'),`${bar(d.length,r.steps.length)}<ul>${r.steps.map((s,i)=>`<li class="${d.includes(s.t)?'done':''}"><label><input type="checkbox" data-a="rstep" data-id="${r.id}|${i}" ${d.includes(s.t)?'checked':''}>${esc(s.t)}</label></li>`).join('')}</ul>`,`<span class="pill">${{d:'Daily',w:'Weekly',m:'Monthly'}[r.when]}</span>`)}).join('')}</div>`:card('Need a starting point?','<p>Add a ready-made morning and evening routine, then change whatever doesn’t fit.</p>',btn('starter','','Add both'),'pinkc'))},
money(){const t=sub.money||'o',m=today().slice(0,7),X=all('money').sort((a,b)=>b.day.localeCompare(a.day)),sum=(p,d,c)=>X.filter(x=>x.day.startsWith(p)&&x.dir===d&&(!c||(x.cat||'').toLowerCase()===c.toLowerCase())).reduce((a,x)=>a+(+x.amount||0),0),i=sum(m,'in'),o=sum(m,'out');
  const ms=[5,4,3,2,1,0].map(n=>{const d=new Date();d.setDate(1);d.setMonth(d.getMonth()-n);return iso(d).slice(0,7)}),mx=Math.max(1,...ms.flatMap(p=>[sum(p,'in'),sum(p,'out')]));
  return head('no shame, just numbers','My <i>money</i>','',btn('new',{o:'money',x:'money',b:'bill',s:'saving'}[t]+'|'+today(),'Add','go'))+tabsOf('money',[['o','Overview'],['x','In and out'],['b','Bills'],['s','Savings']])+
  (t==='o'?`<div class="tiles"><div class="tile">Came in<strong>${cash(i)}</strong><span class="sm">this month</span></div><div class="tile">Spent<strong>${cash(o)}</strong><span class="sm">this month</span></div><div class="tile raspc">Left<strong>${cash(i-o)}</strong><span class="sm">so far</span></div></div><div class="cols">${card('Last six months',X.length?`<div class="mo">${ms.map(p=>`<span>${fmt(p+'-01',{month:'short'})}</span><div class="bar">${[['in','in'],['out','out']].map(([d,l])=>`<div><i class="${d}" style="width:${sum(p,d)/mx*60}%"></i>${cash(sum(p,d))} ${l}</div>`).join('')}</div>`).join('')}</div>`:'<p class="dim">Add what comes in and goes out, and it shows here.</p>')}${card('Monthly budgets',all('budget').map(b=>{const s=sum(m,'out',b.text);return `<div>${btn('edit',b.id,b.text,'nm')}${bar(s,b.amount)}<p class="sm">${cash(s)} of ${cash(b.amount)}</p></div>`}).join('')||'<p class="dim">Set a limit for a category. Entries with the same category count towards it.</p>',btn('new','budget','Add'))}</div>`:
  t==='x'?card('In and out',list(X.slice(0,100),x=>li(x,`<span class="sm">${esc(short(x.day))}</span><span class="pill ${x.dir==='in'?'y':''}">${x.dir==='in'?'+':'−'}${cash(x.amount)}</span>`),'Nothing yet.')):
  t==='b'?card('Bills',list(due(),billLi,'Add rent, phone, internet. “Paid” moves each one to its next date.')):
  `<div class="tiles">${all('saving').map(s=>card(btn('edit',s.id,s.text,'nm'),`${bar(s.saved,s.amount)}<p>${cash(s.saved)} of ${cash(s.amount)}</p>`)).join('')||card('Saving for something?','<p>Add it and watch the bar fill.</p>','','pinkc')}</div>`)},
health(){const d=today(),D=dd(d),M=monday(d);return head('be nice to your body','My <i>health</i>',esc(long(d)))+`<div class="cols">${card('Water',water(d,D))}${card('Mood',`<div class="row">${MOODS.map(m=>btn('mood',m+'|'+d,m,'',`aria-pressed="${D.mood===m}"`)).join('')}</div>`,'','pinkc')}${card('Sleep last night',`<select id="slp" data-f="day-${d}|sleep" aria-label="Hours of sleep"><option value="">Not noted</option>${Array.from({length:25},(_,i)=>i/2).slice(1).map(n=>`<option value="${n}" ${+D.sleep===n?'selected':''}>${n} hours</option>`).join('')}</select>`)}${card('One good thing today',`<input id="gd" data-f="day-${d}|good" value="${esc(D.good)}" aria-label="One good thing today" placeholder="Tiny counts">`)}</div>${card('This week',`<ul>${[0,1,2,3,4,5,6].map(i=>{const x=dd(add(M,i));return `<li><strong style="width:46px">${fmt(x.day,{weekday:'short'})}</strong><span class="grow">${esc(x.good||'')}</span><span class="sm">${[x.mood,x.sleep?x.sleep+' h sleep':'',x.water?x.water+' glasses':'',x.move?x.move+' min moving':''].filter(Boolean).join(', ')}</span></li>`}).join('')}</ul>`)}`},
personal(){const t=sub.personal||'p',k={p:'person',t:'trip',j:'journal'}[t],a=all(k).sort((x,y)=>t==='j'?y.day.localeCompare(x.day):0);
  return head('the good stuff','Personal <i>life</i>','',btn('new',k+(t==='j'?'|'+today():''),'Add','go'))+tabsOf('personal',[['p','People'],['t','Trips'],['j','Journal']])+(a.length?`<div class="tiles" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr))">${a.map(x=>card(btn('edit',x.id,x.text,'nm'),`${x.day?`<span class="pill" style="justify-self:start">${t==='p'?'Birthday ':''}${esc(short(x.day))}</span>`:''}${x.note?`<p style="white-space:pre-wrap">${esc(x.note)}</p>`:''}`)).join('')}</div>`:card({p:'People you never want to forget',t:'Anywhere you’d like to go?',j:'A page for today'}[t],{p:'<p>Birthdays you add here show up on your calendar.</p>',t:'<p>Trips with a date show up on your calendar.</p>',j:'<p>One sentence is a whole entry.</p>'}[t],'','pinkc'))},
buys(){const t=sub.buys||'sub',B=due().filter(b=>b.type===t),mo=B.reduce((a,b)=>a+(+b.amount||0)*({w:52/12,m:1,y:1/12}[b.rep]||0),0);
  return head('my regulars','Things I <i>buy</i>',t!=='wish'&&B.length?`About ${cash(Math.round(mo))} a month.`:'',btn('new',t==='wish'?'wish':'bill|'+today()+'|'+t,'Add','go'))+tabsOf('buys',[['sub','Subscriptions'],['buy','Things I rebuy'],['wish','Wish list']])+
  (t==='wish'?card('Wish list',list(all('wish'),x=>tickLi(x,`${+x.amount?`<span class="sm">${cash(x.amount)}</span>`:''}${x.at0&&Date.now()-x.at0>6048e5&&!x.done?'<span class="pill y">Still want it?</span>':''}`),'Park it here for a week before buying. The urge often passes.')):
  B.length?`<div class="buy">${B.map((b,i)=>`<div class="card"><div class="sq p${i%10}"><b>${esc([...b.text][0]?.toUpperCase())}</b></div>${btn('edit',b.id,b.text,'nm')}<p>${cash(b.amount)}</p><span class="pill y" style="justify-self:start">${esc(near(b.day))}</span>${btn('paid',b.id,'Paid')}</div>`).join('')}</div>`:card(t==='sub'?'Which subscriptions are you paying for?':'What do you keep running out of?','<p>Add each one with its next date and it will show up before it’s due.</p>','','pinkc'))},
content(){const P=all('post');return head('make it cute','Content and <i>social</i>','',btn('new','post','Add an idea','go'))+`<div class="kan">${STAGES.map((s,i)=>card(s,P.filter(p=>p.stage===s).map(p=>`<div class="g" style="gap:4px">${btn('edit',p.id,p.text,'nm')}<div class="row">${p.day?`<span class="pill">${esc(short(p.day))}</span>`:''}${i<4?btn('stage',p.id,'Move to '+STAGES[i+1].toLowerCase()):''}</div></div>`).join('')||'<p class="dim">Empty</p>','',i%2?'pinkc':'')).join('')}</div>`},
faith(){const t=sub.faith||'v';return head('be still','My <i>faith</i>','',btn('new',t==='v'?'verse':'prayer','Add','go'))+tabsOf('faith',[['v','Verses'],['p','Prayers']])+(t==='v'?(all('verse').length?verse():'')+card('My verses',list(all('verse'),v=>li(v,`<span class="sm">${esc(v.ref)}</span>`),'Add the ones you love. One shows on Today, and it changes daily.')):card('Prayers',list(all('prayer'),p=>tickLi(p),'Tick one when it’s answered.')))},
setup(){const s=set_(),f=(k,l,x='')=>`<label class="f">${l}<input id="s_${k}" data-f="settings|${k}" value="${esc(s[k])}" ${x}></label>`,c=(a,on_,l,h)=>`<li><label><input type="checkbox" data-a="${a}" ${on_?'checked':''}><span>${l}<span class="sm dim" style="display:block">${h}</span></span></label></li>`;
  return head('make it yours','My <i>settings</i>')+`<div class="cols"><div class="g" style="gap:20px">${card('Look',`<div class="row" role="group" aria-label="Look">${btn('look','night','Pink at night','',`aria-pressed="${s.look==='night'}"`)}${btn('look','pink','Bright pink','',`aria-pressed="${s.look==='pink'}"`)}</div>`)}${card('Names and numbers',f('name','What should I call you?','maxlength="40"')+f('title','Planner name','maxlength="40"')+f('sign','Money sign','maxlength="5"')+f('water','Glasses of water a day','type="number" min="1" max="16"')+f('move','Minutes of moving a day','type="number" min="5" max="300"'))}
  ${card('Reminders and Windows',`<ul>${c('ring',s.ring,'Remind me about fixed times','Ten minutes before, and when it’s time to get ready. Bills on the day they’re due.')}${c('ptray',pref.tray,'Keep running when I close the window','Needed for reminders. It sits by the clock.')}${c('pauto',pref.autostart,'Start with Windows','Opens quietly in the background.')}</ul><p class="sm">${pref.hotkey?'Press Ctrl + Shift + Space anywhere and a small window opens for your thought.':'Another program is using Ctrl + Shift + Space. Right-click the Lumi icon by the clock to catch a thought instead.'}</p>${btn('ping','','Send a test reminder')}`)}
  ${card('Phone',`<ul>${c('phone',pref.phone,'Send reminders to my phone too','Uses ntfy, a free app. They arrive even when this computer is off, up to three days ahead.')}${pref.phone?c('phoneHide',pref.phoneHide,'Keep the details private','Your phone only says that something is coming up, not what.'):''}</ul>
    ${pref.phone?`<ol class="steps"><li>Install <b>ntfy</b> from the App Store and allow notifications.</li><li>Tap <b>+</b> and type this code as the topic:<div class="row"><code id="topic">${esc(pref.phoneTopic)}</code>${btn('phoneCopy','','Copy')}</div></li><li>${btn('phoneTest','','Send a test to my phone','go')}</li></ol><p class="sm dim">Treat the code like a password: anyone who has it can read these reminders. They pass through the ntfy.sh server.</p>${phoneErr?'<p class="sm" role="status">ntfy can’t be reached right now. Lumi keeps trying every minute.</p>':''}`:''}`)}
  ${card('Your data',`<p>Everything stays in one file on this computer${pref.phone?', except the reminders sent to your phone':''}. A copy is made each day you open the app, and the last 14 are kept. Photos are in the data folder, not in the backup file.</p><div class="row">${btn('expo','','Save a backup')}${btn('impo','','Open a backup')}${btn('fold_','','Open data folder')}</div><p class="sm dim">Lumi ${esc(pref.version||'')}</p>`)}</div>
  ${card('Folders',`<p>Click a pattern to change it. Untick folders you don’t need; nothing inside is deleted.</p><ul><li><span class="grow">Today banner</span><button data-a="pat" data-id="banner" class="${pat('banner')}" aria-label="Change banner pattern" style="width:64px"></button></li>${FOLD.map(([k,t])=>`<li><label><input type="checkbox" data-a="fold" data-id="${k}" ${s.off.includes(k)?'':'checked'}>${t}</label><button data-a="pat" data-id="${k}" class="${pat(k)}" aria-label="Change pattern for ${t}" style="width:64px"></button></li>`).join('')}</ul>`)}</div>`}
};
function verse(){const v=all('verse'),x=v[Math.abs(diff('2027-01-01',today()))%v.length];return `<section class="card raspc"><p class="tag" style="color:#ffd3e2">verse of the day</p><h2><i>${esc(x.text)}</i></h2><p>${esc(x.ref)}</p></section>`}

/* ---------- render ---------- */
const typing=()=>{const e=document.activeElement;return $('view').contains(e)&&e.matches('input:not([type=checkbox]):not([type=range]),textarea,select')&&!['dump','quickT','branchT'].includes(e.id)};
function render(force){
  if(!force&&(held||typing())){stale=true;return}stale=false;
  const e=document.activeElement,key=e?.dataset?.a&&document.body.contains(e)&&!e.closest('dialog')?`[data-a="${e.dataset.a}"][data-id="${CSS.escape(e.dataset.id||'')}"]`:e?.id&&$('view').contains(e)?'#'+e.id:null,keep=['dump','quickT','branchT'].map(i=>[i,$(i)?.value,$(i)?.selectionStart]);
  const s=set_();if(document.documentElement.dataset.look!==s.look){document.documentElement.dataset.look=s.look;api.theme(s.look==='night')}
  const n=all('task').filter(t=>!t.done&&!t.day&&!t.someday).length,c=k=>tab===k?'aria-current="page"':'';
  const nav=(k,t)=>`<button data-a="go" data-id="${k}" ${c(k)}>${ico(k)}${t}</button>`;
  $('side').innerHTML=`<b>${esc(s.title||'Lumi')}</b>${nav('today','Today')}${nav('week','This week')}${nav('calendar','Calendar')}${nav('thoughts','Thoughts'+(n?` (${n})`:''))}<span class="h">My folders</span>${FOLD.filter(f=>!s.off.includes(f[0])).map(([k,t])=>`<button data-a="go" data-id="${k}" ${c(k)}><span class="fold ${pat(k)}"></span>${t}</button>`).join('')}<span class="h">More</span>${nav('setup','Settings')}`;
  const op=[...$('view').querySelectorAll('details[open]')].map(d=>d.id);
  $('view').innerHTML=V[tab]();op.forEach(i=>{if($(i))$(i).open=true});
  if($('dial')){$('dial').innerHTML=FACE;drawT(true)}
  for(const[i,v,p]of keep)if(v&&$(i)){$(i).value=v;if(key==='#'+i)$(i).setSelectionRange(p,p)}
  if(key)document.querySelector(key)?.focus({preventScroll:true});
}

/* ---------- one form for everything ---------- */
let ed=null;
function openEd(kind,id,pre={}){
  const r=S.get(id)||pre,[n,F]=K[kind];ed={kind,id,photo:r.photo||''};
  $('dlgH').textContent=(S.has(id)?'Edit ':'New ')+n;$('dlgDel').hidden=!S.has(id);
  $('dlgF').innerHTML=F.map(([k,l,t,o])=>{const v=r[k]??(k==='min'?15:k==='goal'?7:k==='rep'&&kind==='bill'?'m':''),I=`id="f_${k}"`,req=/!$/.test(t)||t==='text'?'required':'',T=t.replace(/[?!]/,'');
    const w=['text','area','lines','photo','check'].includes(T)?'w':'';
    if(T==='check')return `<label class="row w"><input type="checkbox" ${I} ${v?'checked':''}> ${l}</label>`;
    if(T==='sel')return `<label class="f">${l}<select ${I}>${o.map(([a,b])=>`<option value="${a}" ${String(a)===String(v)?'selected':''}>${b}</option>`).join('')}</select></label>`;
    if(T==='area'||T==='lines')return `<label class="f w">${l}<textarea ${I} rows="5" ${req}>${esc(T==='lines'?(v||[]).map(s=>s.t).join('\n'):v)}</textarea></label>`;
    if(T==='photo')return `<label class="f w">${l}<input type="file" accept="image/*" ${I}><span class="sm dim" id="phMsg">${v?'A photo is saved. Choose another to replace it.':'Optional. A pattern fills in without one.'}</span></label>`;
    return `<label class="f ${w}">${l}<input ${I} type="${T==='num'?'number':T}" ${T==='num'?'min="0" step="any" inputmode="decimal"':''} ${req} value="${esc(v)}" maxlength="300"></label>`}).join('');
  if(!$('dlg').open)$('dlg').showModal();
}
function vals(){const o={};for(const[k,,t]of K[ed.kind][1]){const e=$('f_'+k);if(!e||t==='photo')continue;const T=t.replace(/[?!]/,'');
  o[k]=T==='check'?(e.checked?1:0):T==='lines'?e.value.split('\n').map(s=>s.trim()).filter(Boolean).map(x=>({t:x,d:!!S.get(ed.id)?.steps?.find(s=>s.t===x)?.d})):T==='num'?(e.value===''?'':+e.value):e.value.trim()}
  if(K[ed.kind][1].some(f=>f[2]==='photo'))o.photo=ed.photo;return o}
$('dlg').addEventListener('submit',()=>{const o=vals(),old=S.get(ed.id);if(!o.text)return;
  if(ed.kind==='bill')o.dom=old&&old.day===o.day?old.dom||+o.day.slice(8):+o.day.slice(8);
  if(ed.kind==='task')o.someday=!o.day&&!!old?.someday;
  if(ed.kind==='since'&&o.day>today())o.day=today();
  put([[ed.id||newId(ed.kind),{k:ed.kind,at0:Date.now(),done:false,...old,...o}]],old?null:'Saved')});
async function shrink(f){const b=await createImageBitmap(f),s=Math.min(1,1200/Math.max(b.width,b.height)),c=document.createElement('canvas');c.width=Math.round(b.width*s);c.height=Math.round(b.height*s);const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(b,0,0,c.width,c.height);return new Promise((r,j)=>c.toBlob(o=>o?r(o):j(Error()),'image/jpeg',.85))}
async function photo(e){const f=e.target.files[0],me=ed,go=$('dlg').querySelector('.go');if(!f)return;go.disabled=true;$('phMsg').textContent='Uploading…';
  try{const b=await shrink(f).catch(()=>null);if(!b)throw{message:'This photo type can’t be read here. Try a JPEG or PNG.'};me.photo=await api.photo(await b.arrayBuffer());if(ed===me)$('phMsg').textContent='Photo added. Press Save to keep it.'}
  catch(x){if(ed===me&&$('phMsg'))$('phMsg').textContent=x instanceof Error?'That photo could not be saved. Try again.':x.message}go.disabled=false}

/* ---------- actions ---------- */
function capture(day){const t=$('capText').value.trim();if(!t)return $('capText').focus();$('capText').value='';put([[newId('task'),{k:'task',text:t,day,min:15,star:0,steps:[],done:false,at0:Date.now()}]],day?'On today’s list':'Saved. You can forget it now.')}
function go(v){tab=v;skip=0;find='';if(location.hash.slice(1)!==v)location.hash=v;render(true);scrollTo(0,0)}
const day=(d,f,m)=>{const x=dd(d);f(x);put([['day-'+d,x]],m)};
const made=p=>p.time||p.rep?p.days.map((d,i)=>[newId('event'),{k:'event',text:p.text,day:d,time:p.time,prep:0,rep:p.rep,at0:Date.now()+i}]):[[newId('task'),{k:'task',text:p.text,day:p.day,min:15,star:0,steps:[],done:false,at0:Date.now()}]];
const A={
  sortIt(){const L=$('dump').value.split('\n').map(x=>x.trim()).filter(Boolean).slice(0,60);if(!L.length)return $('dump').focus();const a=L.flatMap(x=>made(parse(x,today()))),e=a.filter(x=>x[1].k==='event').length,t=a.length-e;$('dump').value='';put(a,`Sorted: ${[e&&e+(e>1?' dates':' date'),t&&t+(t>1?' to-dos':' to-do')].filter(Boolean).join(', ')}`)},
  wat(n){day(cur,x=>x.water=Math.max(0,x.water+ +n))},mov(n){day(cur,x=>x.move=Math.max(0,x.move+ +n))},slp(n){day(cur,x=>{const v=x.sleep===''?7:Math.min(16,Math.max(0,+x.sleep+ +n));x.sleep=v||''})},
  evt(id){day(cur,x=>x.ev=x.ev.includes(id)?x.ev.filter(y=>y!==id):[...x.ev,id])},
  slip(id){const x=S.get(id);put([patch(id,{best:Math.max(+x.best||0,diff(x.day,today())),day:today()})],'Fresh start. Your best number is safe')},
  low1(a){openEd('task',null,{text:'',day:today(),min:5,star:1});$('f_text').placeholder='Five minutes for '+a.toLowerCase()},
  map(id){mapId=id;nodeId='r';render(true)},maps(){mapId=null;render(true)},node(i){nodeId=i;render(true)},
  nodeDo(i){const n=S.get(mapId).nodes.find(x=>x.i===i);put([[newId('task'),{k:'task',text:n.t,day:today(),min:15,star:0,steps:[],done:false,at0:Date.now()}]],'On today’s list')},
  nodeDel(i){const m=doc(mapId),gone=new Set([i]);nodeId=m.nodes.find(x=>x.i===i).p;for(let n=-1;n!==gone.size;){n=gone.size;for(const x of m.nodes)if(gone.has(x.p))gone.add(x.i)}m.nodes=m.nodes.filter(x=>!gone.has(x.i));put([[mapId,m]],gone.size>1?gone.size+' bubbles removed':'Bubble removed')},
  look(v){put([['settings',{...set_(),k:'settings',look:v}]])},ring(){const s=set_();put([['settings',{...s,k:'settings',ring:!s.ring}]])},
  async ptray(){pref=await api.prefs({tray:!pref.tray});render(true)},async pauto(){pref=await api.prefs({autostart:!pref.autostart});render(true)},
  async phone(){pref=await api.prefs({phone:!pref.phone});render(true);await phoneSync()},async phoneHide(){pref=await api.prefs({phoneHide:!pref.phoneHide});render(true);await phoneSync()},
  async phoneCopy(){await api.copy(pref.phoneTopic);toast('Code copied')},async phoneTest(){const e=await api.phoneTest();toast(e?'That didn’t go through. Check your internet connection and try again.':'Sent. It should reach your phone in a few seconds.')},
  ping(){api.notify('Hello from Lumi','Reminders work. That’s all.')},fold_(){api.folder()},
  async expo(){try{if(await api.export(Object.fromEntries(S)))toast('Backup saved')}catch{toast('The backup could not be saved')}},
  async impo(){let x;try{x=await api.import()}catch{return toast('That file is not a Lumi backup')}if(!x)return;
    const ok=typeof x==='object'&&!Array.isArray(x)&&Object.values(x).every(d=>d&&typeof d==='object'&&typeof d.k==='string'&&(!K[d.k]||typeof d.text==='string'));if(!ok||!Object.keys(x).length)return toast('That file is not a Lumi backup');
    put([...[...S.keys()].filter(k=>!(k in x)).map(k=>[k,null]),...Object.entries(x)],'Backup opened')},
  go(v){if(v==='today')cur=today();if(v==='maps')mapId=null;go(v)},sub(k){sub[tab]=k;render(true)},bills(){sub.money='b';go('money')},
  dayTo(d){cur=d;go('today')},dayW(d){cur=d;render(true)},wk(n){cur=add(cur,+n);render(true)},
  mo(n){const d=dt(mon+'-01');d.setMonth(d.getMonth()+ +n);mon=iso(d).slice(0,7);render(true)},moTo(m){mon=m;year=false;render(true);scrollTo(0,0)},yr(v){year=!!v;render(true)},
  energy(e){skip=0;showAll=false;day(cur,x=>x.energy=e)},showAll(){showAll=true;render(true)},
  water(v){const[d,n]=v.split('|');day(d,x=>x.water=x.water===+n?+n-1:+n)},mood(v){const[m,d]=v.split('|');day(d,x=>x.mood=x.mood===m?'':m)},
  hab(v){const[h,d]=v.split('|');day(d,x=>x.h=x.h.includes(h)?x.h.filter(y=>y!==h):[...x.h,h])},
  tick(id){const t=S.get(id);skip=0;put([patch(id,t.done?{done:false,doneDay:''}:{done:true,doneDay:today()})],t.done?'Back on the list':'Done. That counts.')},
  step(id){const t=doc(id),s=t.steps.find(s=>!s.d);if(s)s.d=true;put([[id,t]],'One step closer')},
  gstep(v){const[id,i]=v.split('|'),g=doc(id);g.steps[+i].d=!g.steps[+i].d;put([[id,g]])},
  gtoday(id){const s=S.get(id).steps.find(x=>!x.d);if(s)put([[newId('task'),{k:'task',text:s.t,day:today(),min:15,star:1,steps:[],done:false,at0:Date.now()}]],'On today’s list')},
  rstep(v){const[id,i]=v.split('|'),r={id,...S.get(id)},k=rkey(r,today()),x=doc(k,{k:'rt',d:{}}),t=r.steps[+i].t,a=x.d[id]||[];x.d[id]=a.includes(t)?a.filter(y=>y!==t):[...a,t];put([[k,x]])},
  starter(){const s=a=>a.map(t=>({t,d:false}));put([[newId('routine'),{k:'routine',text:'Morning',when:'d',at0:Date.now(),steps:s(['Big glass of water','Meds, if you take them','Wash face, brush teeth','Get dressed','Look at Today'])}],[newId('routine'),{k:'routine',text:'Evening',when:'d',at0:Date.now()+1,steps:s(['Tidy for ten minutes','Pick one thing for tomorrow','Phone on the charger','Brush teeth'])}]],'Two routines added')},
  skip(){skip++;render(true)},pick(){const p=all('task').filter(t=>!t.done&&!t.day),u=p.filter(t=>!t.someday),l=u.length?u:p,t=l[Math.floor(Math.random()*l.length)];if(t)put([patch(t.id,{day:cur,someday:false})],'Picked. Decision made.')},
  toDay(x){const[id,d]=x.split('|');put([patch(id,{day:d,someday:false})],'Moved to '+near(d).replace(/^T/,'t'))},some(id){put([patch(id,{day:'',someday:true})],'Parked in someday')},
  drop(id){put([[id,null]],'Let go')},oldIn(){const r=today();put(all('task').filter(t=>!t.done&&t.day&&t.day<r).map(t=>patch(t.id,{day:'',someday:false})),'Moved to thoughts')},
  paid(id){const b=S.get(id);put([patch(id,b.rep?{day:nextDue(b)}:{done:true,doneDay:today()}),[newId('money'),{k:'money',text:b.text,amount:b.amount||0,dir:'out',day:today(),cat:{bill:'Bills',sub:'Subscriptions',buy:'Shopping'}[b.type]||'Bills',at0:Date.now()}]],'Paid, and added to spending')},
  pg(v){const[id,n]=v.split('|'),b=S.get(id),a=(+b.at||0)+ +n;put([patch(id,{at:+b.pages?Math.min(a,+b.pages):a})],'Nice reading')},bdone(id){put([patch(id,{status:'done',at:S.get(id).pages||S.get(id).at||''})],'Finished a book!')},
  stage(id){put([patch(id,{stage:STAGES[STAGES.indexOf(S.get(id).stage)+1]})],'Moved along')},
  edit(id){const r=S.get(id);if(r)openEd(r.k,id)},new(v){const[k,d,t]=v.split('|');openEd(k,null,{day:d||'',...(t&&{type:t,status:t})})},
  close(){$('dlg').close()},delEd(){const id=ed.id;$('dlg').close();put([[id,null]],'Deleted')},
  undo(){if(undo){const u=undo;undo=null;$('toast').hidden=true;put(u)}},retry(){save()},capToday(){capture(today())},unfind(){find='';render(true)},
  fold(k){const s=set_();s.k='settings';s.off=s.off.includes(k)?s.off.filter(x=>x!==k):[...s.off,k];put([['settings',s]])},
  pat(k){const s=set_();s.k='settings';s.pat={...s.pat,[k]:(+pat(k).slice(1)+1)%10};put([['settings',s]])},
  tset(m){timer={left:m*60,run:false};saveT();drawT(true)},
  tgo(){beepInit();if(timer.left<=0)timer.left=300;timer=timer.run?{left:left(),run:false}:{end:Date.now()+timer.left*1000,run:true};saveT();drawT(true)},
  tmore(){beepInit();timer={end:Date.now()+(left()+300)*1000,run:true};saveT();drawT(true)}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b&&ready)A[b.dataset.a](b.dataset.id)});
document.addEventListener('submit',e=>{if(e.target.id==='cap'){e.preventDefault();capture('')}if(e.target.id==='quick'){e.preventDefault();const t=$('quickT').value.trim();if(t){$('quickT').value='';put(made(parse(t,cur)).map(([i,d])=>[i,{...d,day:d.day||cur}]),'Added')}}
  if(e.target.id==='branch'){e.preventDefault();const t=$('branchT').value.trim();if(t){$('branchT').value='';const m=doc(mapId);m.nodes=[...(m.nodes||[]),{i:newId('n'),p:nodeId,t}];put([[mapId,m]]);$('branchT').focus()}}
  if(e.target.id==='findF'){e.preventDefault();find=$('find').value.trim();render(true)}});
document.addEventListener('change',e=>{if(e.target.id==='f_photo')return photo(e);const f=e.target.dataset.f;if(!f)return;const[id,k]=f.split('|');let v=e.target.value.trim(),d;
  if(id==='settings'){d={...set_(),k:'settings'};if(k==='water')v=Math.min(16,Math.max(1,Math.round(+v)||8));if(k==='move')v=Math.min(300,Math.max(5,Math.round(+v)||30))}else if(id==='wheel'){d=doc('wheel',{k:'wheel',v:{}});d.v[k]=+v;return put([['wheel',d]])}else d=id.startsWith('day')?dd(id.slice(4)):doc(id,id.startsWith('week')?{k:'week',win:''}:{k:'month',goals:'',refl:''});d[k]=v;put([[id,d]])});
document.addEventListener('pointerdown',()=>held=true,true);
for(const n of['pointerup','pointercancel'])document.addEventListener(n,()=>setTimeout(()=>{held=false;if(stale)render()},60),true);
document.addEventListener('focusout',()=>setTimeout(()=>{if(stale)render()},60));
document.addEventListener('keydown',e=>{if(!e.ctrlKey||e.altKey||e.shiftKey||$('dlg').open||!ready)return;const p={1:'today',2:'week',3:'calendar',4:'thoughts',5:'year',6:'maps'}[e.key];if(p){e.preventDefault();A.go(p)}else if(e.key==='k'){e.preventDefault();$('capText').focus()}else if(e.key==='f'){e.preventDefault();A.go('thoughts');$('find').focus()}});
addEventListener('hashchange',()=>{const h=location.hash.slice(1);if(PAGES.includes(h)&&h!==tab){tab=h;render(true)}});

/* ---------- timer: one full turn is 60 minutes ---------- */
let timer=ls.get(TK)||{left:900,run:false},ac=null;
const saveT=()=>ls.set(TK,timer),left=()=>timer.run?Math.max(0,Math.ceil((timer.end-Date.now())/1000)):timer.left;
const pt=(r,m)=>{const a=m/60*2*Math.PI;return[150+r*Math.sin(a),150-r*Math.cos(a)]};
const FACE='<circle cx="150" cy="150" r="147" fill="#ee6a9f"/><circle cx="150" cy="150" r="132" fill="#fff"/>'+Array.from({length:12},(_,i)=>{const p=pt(115,i*5);return `<text x="${p[0]}" y="${p[1]}">${i*5}</text>`}).join('')+'<path id="wedge" fill="#8c1045"/><circle cx="150" cy="150" r="15" fill="#ffdf7e"/>';
function drawT(b){const s=left();document.title=timer.run?Math.ceil(s/60)+' min left':'Lumi';if(!$('wedge'))return;
  const m=Math.min(s/60,59.999),e=pt(95,m);$('wedge').setAttribute('d',s?`M150 150L150 55A95 95 0 ${m>30?1:0} 1 ${e[0]} ${e[1]}Z`:'');$('left').textContent=s?Math.floor(s/60)+':'+pad(s%60):'Time’s up';
  if(b)$('tbtns').innerHTML='<span class="sm">Timer:</span>'+btn('tgo','',timer.run?'Pause':s?'Start':'5 more')+(timer.run?btn('tmore','','Add 5')+btn('tset',15,'Reset'):[5,15,25,45].map(x=>btn('tset',x,x,'',`aria-label="${x} minutes" aria-pressed="${s===x*60}"`)).join(''))}
function beepInit(){try{ac=ac||new AudioContext();ac.resume()}catch{}}
function beep(){if(!ac)return;[523,659,784].forEach((f,i)=>{const o=ac.createOscillator(),g=ac.createGain(),t=ac.currentTime+i*.28;o.frequency.value=f;g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.03);g.gain.exponentialRampToValueAtTime(.001,t+.7);o.connect(g).connect(ac.destination);o.start(t);o.stop(t+.75)})}
let drag=false;const turn=e=>{const r=$('dial').getBoundingClientRect(),x=e.clientX-r.left-r.width/2,y=e.clientY-r.top-r.height/2;A.tset(Math.round(((Math.atan2(x,-y)/(2*Math.PI)+1)%1)*12)*5||60)};
document.addEventListener('pointerdown',e=>{if(e.target.closest('#dial')&&!timer.run){drag=true;turn(e)}});
document.addEventListener('pointermove',e=>{if(drag&&$('dial'))turn(e)});
for(const n of['pointerup','pointercancel'])document.addEventListener(n,()=>drag=false);
const rung=new Set(ls.get('lumi-rung')||[]);
function remind(){if(!ready||!set_().ring)return;const now=new Date(),L=reminders(dates(),now).filter(r=>!dd(r.key.split('|')[1]).ev.includes(r.key.split('|')[0]));
  if(now.getHours()>=9)for(const b of due().filter(b=>b.day===today()))L.push({key:b.id+'|'+b.day+'|bill',title:b.text+' is due today',body:cash(b.amount)});
  for(const r of L)if(!rung.has(r.key)){rung.add(r.key);ls.set('lumi-rung',[...rung].slice(-300));api.notify(r.title,r.body)}}
// the phone gets the next three days in advance; ticking off, moving or deleting something takes its reminder back
let phoneT,phoneErr='';const phoneSoon=()=>{clearTimeout(phoneT);phoneT=setTimeout(phoneSync,800)};
async function phoneSync(){if(!ready||!pref.phoneTopic)return;const now=new Date(),L=!set_().ring?[]:upcoming(dates(),now,71).filter(r=>!dd(r.key.split('|')[1]).ev.includes(r.key.split('|')[0]));
  if(set_().ring)for(const b of due()){const at=dt(b.day);at.setHours(9,0);if((at>now||b.day===today())&&at-now<71*36e5)L.push({key:b.id+'|'+b.day+'|bill',title:b.text+' is due today',body:cash(b.amount),at:+at})}
  let e;try{e=await api.phoneSync(L.sort((a,b)=>a.at-b.at))}catch{e='failed'}
  if(!!e!==!!phoneErr){phoneErr=e;if(tab==='setup')render()}}
let lm=new Date().getMinutes(),ld=today();
setInterval(()=>{if(timer.run){if(left()<=0){timer={left:0,run:false};saveT();drawT(true);beep();toast('Time’s up. Stop, stretch, or take 5 more.');if(!document.hasFocus())api.notify('Time’s up','Stop, stretch, or take 5 more.')}else drawT()}
  const n=new Date().getMinutes();if(n!==lm){lm=n;remind();phoneSync();const d=today();if(d!==ld){if(cur===ld)cur=d;ld=d}if(tab==='today'&&ready)render()}},1000);

/* ---------- start ---------- */
(async()=>{
  const v=location.hash.slice(1);if(PAGES.includes(v))tab=v;
  try{const r=await api.load();for(const[k,d]of Object.entries(r.data))S.set(k,d);pref=await api.prefs();ready=true;$('main').inert=false;say(r.note||'')}
  catch{return say('Your planner could not be opened. Close the app and start it again; nothing was changed.')}
  render(true);remind();phoneSync();
  api.onThought(async(id,text)=>{put([[newId('task'),{k:'task',text,day:'',min:15,star:0,steps:[],done:false,at0:Date.now()}]],'Saved to Thoughts');
    while(saving)await new Promise(r=>setTimeout(r,20));api.thoughtSaved(id,!failed)});
  api.ready();
})();
}
