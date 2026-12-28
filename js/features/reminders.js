/* ---------- reminders (fire while WorkTrack is open in any tab; missed ones show when it next opens) ---------- */
const REP=[['none','Does not repeat'],['daily','Every day'],['weekdays','Every weekday (Mon–Fri)'],['weekly','Every week'],['monthly','Every month']];
const REPL={daily:'Daily',weekdays:'Weekdays',weekly:'Weekly',monthly:'Monthly'};
const remTask=r=>r.taskId?task(r.taskId):null;
const remTitle=r=>r.title||(remTask(r)?remTask(r).title:'Reminder');
const remEff=r=>r.snooze||r.at;
const remOverdue=r=>r.status==='pending'&&remEff(r)<=now();
const remDueCount=()=>S.reminders.filter(remOverdue).length;
const taskRems=id=>S.reminders.filter(r=>r.taskId===id&&r.status==='pending').sort((a,b)=>remEff(a)-remEff(b));
const blankRF=()=>({title:'',note:'',at:null,repeat:'none',taskId:'',edit:null,anchor:null});
const toLocalInput=ts=>{const d=new Date(ts);return `${dstr(ts)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;};
const tmr9=()=>{const n=new Date();n.setDate(n.getDate()+1);n.setHours(9,0,0,0);return n.getTime();};
function fmtWhen(ts){const d=new Date(ts),dd=Math.round((sod(ts)-sod(now()))/DAY),tm=hm(ts);
 if(dd===0)return 'Today '+tm;if(dd===1)return 'Tomorrow '+tm;if(dd===-1)return 'Yesterday '+tm;
 if(dd>1&&dd<7)return d.toLocaleDateString('en-GB',{weekday:'long'})+' '+tm;
 return d.toLocaleDateString('en-GB',d.getFullYear()===new Date().getFullYear()?{weekday:'short',day:'numeric',month:'short'}:{day:'numeric',month:'short',year:'numeric'})+' '+tm;}
function relWhen(ts){const d=ts-now(),a=Math.abs(d);if(a<MIN)return 'now';const s=a<HOUR?Math.round(a/MIN)+' min':a<DAY?Math.round(a/HOUR)+' h':Math.round(a/DAY)+' d';return d>0?'in '+s:s+' ago';}
function anchorAt(t,days,time){if(!t||!t.due)return null;const d=new Date(t.due+'T'+(time||'09:00'));d.setDate(d.getDate()-days);return d.getTime();}
function nextRepeat(r){const d=new Date(r.at),day=d.getDate();
 const step=()=>{if(r.repeat==='daily')d.setDate(d.getDate()+1);
  else if(r.repeat==='weekdays'){do d.setDate(d.getDate()+1);while(d.getDay()===0||d.getDay()===6);}
  else if(r.repeat==='weekly')d.setDate(d.getDate()+7);
  else{d.setDate(1);d.setMonth(d.getMonth()+1);d.setDate(Math.min(day,new Date(d.getFullYear(),d.getMonth()+1,0).getDate()));}};
 do step();while(d.getTime()<=now());return d.getTime();}
function remPresets(){const n=new Date(),at=(d,h)=>{const x=new Date(n);x.setDate(x.getDate()+d);x.setHours(h,0,0,0);return x.getTime();};
 const eveToday=at(0,18)>now()+5*MIN,toMon=((1-n.getDay()+7)%7)||7,r=x=>Math.ceil(x/MIN)*MIN;
 return [['In 30 min',r(now()+30*MIN)],['In 1 hour',r(now()+HOUR)],[eveToday?'This evening 6 pm':'Tomorrow 6 pm',eveToday?at(0,18):at(1,18)],['Tomorrow 9 am',at(1,9)],['Next Monday 9 am',at(toMon,9)]];}
const remFromRow=r=>({id:r.id,taskId:r.task_id,title:r.title||'',note:r.note||'',at:Date.parse(r.remind_at),snooze:r.snooze_until?Date.parse(r.snooze_until):null,anchor:r.anchor||null,days:r.anchor_days||0,time:r.anchor_time||null,repeat:r.repeat||'none',status:r.status||'pending',fired:r.fired_at?Date.parse(r.fired_at):null,doneAt:r.done_at?Date.parse(r.done_at):null,created:Date.parse(r.created_at)||now()});
const remRow=(r,u)=>({id:r.id,user_id:u,task_id:r.taskId||null,title:r.title,note:r.note||'',remind_at:iso(r.at),snooze_until:iso(r.snooze),anchor:r.anchor||null,anchor_days:r.days||0,anchor_time:r.time||null,repeat:r.repeat||'none',status:r.status,fired_at:iso(r.fired),done_at:iso(r.doneAt),created_at:iso(r.created)});
/* mutations */
function addRem(o,quiet){const r={id:uuid(),taskId:null,title:'',note:'',anchor:null,days:0,time:null,repeat:'none',status:'pending',snooze:null,fired:null,doneAt:null,created:now(),...o};
 S.reminders.push(r);const t=remTask(r);if(t)log(t,{type:'field',field:'Reminder',from:'',to:'Set for '+fmtWhen(r.at)});
 if(!quiet)flash('Reminder set · '+fmtWhen(r.at)+(r.at<=now()?' (that time has passed, so it shows now)':''));refresh();setTimeout(checkReminders,400);return r;}
const remById=id=>S.reminders.find(x=>x.id===id);
function remDone(id){const r=remById(id);if(!r)return;dropToast(id);r.snooze=null;
 if(r.repeat!=='none'){r.at=nextRepeat(r);flash('Done · next one '+fmtWhen(r.at));}
 else{r.status='done';r.doneAt=now();const t=remTask(r);if(t)log(t,{type:'field',field:'Reminder',from:fmtWhen(r.at),to:'Done'});}
 refresh();}
function remSnooze(id,k){const r=remById(id);if(!r)return;dropToast(id);
 r.snooze=k==='10'?now()+10*MIN:k==='60'?now()+HOUR:tmr9();r.status='pending';closeDDs();flash('Snoozed until '+fmtWhen(r.snooze));refresh();}
function remReopen(id){const r=remById(id);if(!r)return;if(r.taskId)S.reminders=S.reminders.filter(x=>!(x.id!==r.id&&x.taskId===r.taskId&&x.status==='pending'));r.status='pending';r.doneAt=null;if(r.at<=now())r.snooze=Math.ceil((now()+HOUR)/MIN)*MIN;flash('Reopened · '+fmtWhen(remEff(r)));refresh();}
function remDel(id){if(S.rconf!==id){S.rconf=id;refresh();setTimeout(()=>{if(S.rconf===id){S.rconf=null;refresh();}},4000);return;}
 const r=remById(id);S.reminders=S.reminders.filter(x=>x.id!==id);dropToast(id);S.rconf=null;
 const t=r&&remTask(r);if(t)log(t,{type:'field',field:'Reminder',from:fmtWhen(r.at),to:'Removed'});flash('Reminder deleted');refresh();}
function remEdit(id){const r=remById(id);if(!r)return;S.rf={title:r.title,note:r.note,at:r.at,repeat:r.repeat,taskId:r.taskId||'',edit:id,anchor:r.anchor};
 if(S.open)closeTask();go('reminders');setTimeout(()=>{const e=$('#rf-title');e&&e.focus();},50);}
function remSave(){const f=S.rf;if(!f.at)return flash('Pick when to be reminded');
 if(!f.title.trim()&&!f.taskId)return flash('Type what to be reminded about, or pick a task');
 if(f.edit){const r=remById(f.edit);if(r){const moved=r.at!==f.at,relinked=(r.taskId||'')!==f.taskId;
   if(f.taskId)S.reminders=S.reminders.filter(x=>!(x.id!==r.id&&x.taskId===f.taskId&&x.status==='pending'));
   Object.assign(r,{title:f.title.trim(),note:f.note.trim(),taskId:f.taskId||null,repeat:f.repeat,at:f.at});
   if(moved){r.snooze=null;if(r.fired&&r.fired>=r.at)r.fired=null;}if(moved||relinked)r.anchor=null;if(r.status==='done'&&f.at>now()){r.status='pending';r.doneAt=null;}}
  flash('Reminder updated');}
 else if(f.taskId)setTaskRem(f.taskId,{title:f.title.trim(),note:f.note.trim(),repeat:f.repeat,at:f.at});
 else addRem({title:f.title.trim(),note:f.note.trim(),taskId:null,repeat:f.repeat,at:f.at});
 S.rf=blankRF();refresh();}
function remCancel(){S.rf=blankRF();renderReminders();}
function remQuick(id,k){const t=task(id);
 if(k==='due0'||k==='due1'){if(!t.due)return flash('Set a due date first');const days=k==='due1'?1:0;setTaskRem(id,{at:anchorAt(t,days,'09:00'),anchor:'due',days,time:'09:00'});}
 else setTaskRem(id,{at:k==='h1'?Math.ceil((now()+HOUR)/MIN)*MIN:tmr9()});}
function remCustom(id){S.rf={...blankRF(),taskId:id};closeTask();go('reminders');setTimeout(()=>{const e=$('#rf-title');e&&e.focus();},50);}
function remNew(){const b=S.open&&$('#drawer [data-f=rem]');if(b){openRP({currentTarget:b},S.open);return;}const tid=S.open;if(tid)closeTask();if(!S.rf.edit&&tid)S.rf.taskId=tid;go('reminders');setTimeout(()=>{const e=$('#rf-title');e&&e.focus();},50);}
function remOnDue(t){S.reminders.forEach(r=>{if(r.taskId===t.id&&r.anchor==='due'&&r.status==='pending'){
 if(t.due){r.at=anchorAt(t,r.days,r.time);r.snooze=null;if(r.fired&&r.fired>=r.at&&r.at>now())r.fired=null;}else r.anchor=null;}});}
function remOnClose(t){let n=0;S.reminders.forEach(r=>{if(r.taskId===t.id&&r.status==='pending'){r.status='done';r.doneAt=now();n++;dropToast(r.id);}});
 if(n)setTimeout(()=>flash(`${n} reminder${n>1?'s':''} on ${t.id} cleared`),2000);}
const closeDDs=()=>document.querySelectorAll('details.dd[open]').forEach(d=>d.open=false);
/* firing: the database's fired_at decides which tab/device notifies, so you get each reminder once */
const remFireable=r=>r.status==='pending'&&remEff(r)<=now()&&!(r.fired&&r.fired>=remEff(r));
let _remBusy=0;
async function checkReminders(){if(!SY.user||_remBusy)return;const due=S.reminders.filter(remFireable);if(!due.length)return;_remBusy=1;
 try{if(!SY.remErr&&diff().n){await flush();}const won=[];
  for(const r of due){let ok=true;
   if(!SY.remErr&&SY.saved.has('reminders:'+r.id)){try{let q=sb.from('reminders').update({fired_at:iso(now())}).eq('id',r.id);
     q=r.fired?q.eq('fired_at',iso(r.fired)):q.is('fired_at',null);const {data,error}=await q.select('id');if(error)throw error;ok=data.length>0;}catch(e){console.error(e);}}
   r.fired=now();if(ok)won.push(r);}
  if(won.length)notifyRems(won);scheduleSave();renderTop();renderSidebar();if(S.view==='reminders')renderReminders();renderToasts();}
 finally{_remBusy=0;}}
const RT=[];
function notifyRems(list){list.forEach(r=>{if(!RT.includes(r.id))RT.push(r.id);});renderToasts();if(S.remSound)chime();
 if(!('Notification' in window)||Notification.permission!=='granted')return;
 const icon=FAV.idle[1],go1=(n,fn)=>{n.onclick=()=>{window.focus();n.close();fn();};};
 try{if(list.length>3){const n=new Notification(`⏰ ${list.length} reminders are due`,{body:list.slice(0,4).map(remTitle).join('\n'),tag:'wt-rem-many',icon,requireInteraction:true});go1(n,()=>go('reminders'));return;}
  list.forEach(r=>{const t=remTask(r),late=now()-remEff(r)>2*MIN;
   const n=new Notification('⏰ '+remTitle(r),{body:[t?t.id+(r.title?' · '+t.title:''):'',(late?'Was due ':'')+fmtWhen(remEff(r)),r.note].filter(Boolean).join('\n'),tag:'wt-rem-'+r.id,icon,requireInteraction:true});
   go1(n,()=>t?openTask(t.id):go('reminders'));});}catch(e){console.warn(e);}}
let AC=null;
function chime(){try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const t0=AC.currentTime;
 [[880,0],[1318.5,.17]].forEach(([f,d])=>{const o=AC.createOscillator(),g=AC.createGain();o.type='sine';o.frequency.value=f;
  g.gain.setValueAtTime(0,t0+d);g.gain.linearRampToValueAtTime(.16,t0+d+.02);g.gain.exponentialRampToValueAtTime(.001,t0+d+.4);o.connect(g).connect(AC.destination);o.start(t0+d);o.stop(t0+d+.45);});}catch(e){}}
function askNotif(){if(!('Notification' in window))return flash('This browser does not support desktop notifications');
 Notification.requestPermission().then(p=>{flash(p==='granted'?'Desktop notifications are on':'Notifications were not allowed');renderReminders();});}
function toggleRemSound(){S.remSound=!S.remSound;savePrefs();if(S.remSound)chime();renderReminders();}
function dropToast(id){const i=RT.indexOf(id);if(i>=0)RT.splice(i,1);renderToasts();}
function renderToasts(){const el=$('#remt');if(!el)return;
 const ids=RT.filter(id=>{const r=remById(id);return r&&r.status==='pending'&&remEff(r)<=now();});RT.length=0;RT.push(...ids);
 el.innerHTML=ids.slice(0,4).map(id=>{const r=remById(id),t=remTask(r),late=now()-remEff(r)>2*MIN;
  return `<div class="rt" role="alert"><div class="rt-h"><span class="rt-ic">${I.bell}</span><b>${esc(remTitle(r))}</b><button class="icon" title="Hide (it stays in Reminders)" onclick="dropToast('${id}')">${I.x}</button></div>
  ${t?`<a class="lk small" href="#${t.id}" onclick="event.preventDefault();openTask('${t.id}')">${t.id}${r.title?' · '+esc(trunc(t.title,42)):''}</a>`:''}
  <div class="muted small">${late?'Was due ':''}${fmtWhen(remEff(r))}${r.repeat!=='none'?' · ↻ '+REPL[r.repeat]:''}</div>${r.note?`<div class="small rt-n">${esc(r.note)}</div>`:''}
  <div class="rt-a"><span class="muted small">Snooze</span><button class="btn sm" onclick="remSnooze('${id}','10')">10 min</button><button class="btn sm" onclick="remSnooze('${id}','60')">1 h</button><button class="btn sm" onclick="remSnooze('${id}','tmr')">Tomorrow</button><span class="sp"></span><button class="btn sm primary" onclick="remDone('${id}')">✓ Done</button></div></div>`;}).join('')
  +(ids.length>4?`<div class="rt more" onclick="go('reminders')">+${ids.length-4} more due · open Reminders</div>`:'');}
setInterval(checkReminders,15000);
setInterval(()=>{if(!SY.user)return;renderTop();if(S.view==='reminders'&&!(document.activeElement&&document.activeElement.closest&&document.activeElement.closest('.rform')))renderReminders();},30000);
document.addEventListener('visibilitychange',()=>{if(document.visibilityState==='visible')setTimeout(checkReminders,1500);});
/* bits used by the list, board, top bar and drawer */
function bellTag(t){const rs=taskRems(t.id);if(!rs.length)return '';const od=rs.some(remOverdue);
 return `<span class="rbell ${od?'od':''}" title="Reminder${rs.length>1?'s':''}: ${esc(rs.map(r=>fmtWhen(remEff(r))).join(', '))}">${I.bell}${rs.length>1?rs.length:''}</span>`;}
function bellBtn(){const n=remDueCount();return `<button class="bell ${n?'on':''}" title="${n?n+' reminder'+(n>1?'s':'')+' due':'Reminders'} · R for a new one" onclick="go('reminders')">${I.bell}${n?`<span class="bn">${n}</span>`:''}</button>`;}
function remSec(t){const rs=taskRems(t.id),hasDue=!!t.due;
 return `<div class="sec" id="rem-sec"><div class="sec-h">Reminders ${rs.length?`<span class="muted small">${rs.length}</span>`:''}</div>
 ${rs.map(r=>`<div class="rchip ${remOverdue(r)?'od':''}"><span class="rc-ic">${I.bell}</span><span class="rc-t">${esc(fmtWhen(remEff(r)))}${r.title?` · ${esc(trunc(r.title,48))}`:''}</span>${r.anchor==='due'?`<span class="rb">${r.days?r.days+' day before due':'on due date'}</span>`:''}${r.repeat!=='none'?`<span class="rb">↻ ${REPL[r.repeat]}</span>`:''}${r.snooze?'<span class="rb">snoozed</span>':''}
  <span class="sp"></span><button class="icon" title="Mark done" onclick="remDone('${r.id}')">✓</button><button class="icon" title="Edit" onclick="remEdit('${r.id}')">${I.pen}</button><button class="icon ${S.rconf===r.id?'warn':''}" title="Delete" onclick="remDel('${r.id}')">${S.rconf===r.id?'Delete?':I.x}</button></div>`).join('')}
 <div class="rpre">${[['On due date, 9 am','due0'],['1 day before due','due1'],['In 1 hour','h1'],['Tomorrow 9 am','tmr']].map(([l,k])=>`<button class="chip" ${k.startsWith('due')&&!hasDue?'disabled title="Set a due date first"':''} onclick="remQuick('${t.id}','${k}')">+ ${l}</button>`).join('')}<button class="chip" onclick="remCustom('${t.id}')">+ Custom…</button></div></div>`;}
/* the Reminders page */
function renderReminders(){const f=S.rf,pend=S.reminders.filter(r=>r.status==='pending').sort((a,b)=>remEff(a)-remEff(b));
 const t0=sod(now()),used=new Set();
 const groups=[['Overdue',r=>remEff(r)<=now()],['Today',r=>remEff(r)<t0+DAY],['Tomorrow',r=>remEff(r)<t0+2*DAY],['Later',()=>true]]
  .map(([n,fn])=>({n,items:pend.filter(r=>!used.has(r.id)&&fn(r)&&used.add(r.id))})).filter(g=>g.items.length);
 const done=S.reminders.filter(r=>r.status==='done').sort((a,b)=>(b.doneAt||0)-(a.doneAt||0)).slice(0,30);
 const item=r=>{const t=remTask(r),od=remOverdue(r),e=remEff(r),dn=r.status==='done';
  return `<div class="ri ${od?'od':''} ${dn?'dn':''}"><span class="ri-ic">${I.bell}</span><div class="ri-m">
  <div class="ri-t">${esc(remTitle(r))}${t?` <a class="tchip" href="#${t.id}" onclick="event.preventDefault();openTask('${t.id}')" title="Open task">${t.id}${r.title?' · '+esc(trunc(t.title,40)):''}</a>`:''}</div>
  <div class="ri-s"><span class="${od?'overdue':''}">${dn?'Done '+fmtWhen(r.doneAt||e):fmtWhen(e)+' · '+relWhen(e)}</span>${r.snooze&&!dn?'<span class="rb">snoozed</span>':''}${r.repeat!=='none'?`<span class="rb">↻ ${REPL[r.repeat]}</span>`:''}${r.anchor==='due'?`<span class="rb">${r.days?r.days+' day before due':'on due date'}</span>`:''}</div>
  ${r.note?`<div class="ri-n">${esc(r.note)}</div>`:''}</div>
  <div class="ri-a">${dn?`<button class="btn sm" onclick="remReopen('${r.id}')">Reopen</button>`:`<details class="dd"><summary>Snooze</summary><div class="dd-menu dd-r"><label onclick="remSnooze('${r.id}','10')">10 minutes</label><label onclick="remSnooze('${r.id}','60')">1 hour</label><label onclick="remSnooze('${r.id}','tmr')">Tomorrow 9 am</label></div></details><button class="btn sm" onclick="remDone('${r.id}')" title="${r.repeat!=='none'?'Done for now. It moves to the next time.':'Mark done'}">✓ Done</button>`}
  <button class="icon" title="Edit" onclick="remEdit('${r.id}')">${I.pen}</button><button class="icon ${S.rconf===r.id?'warn':''}" title="Delete" onclick="remDel('${r.id}')">${S.rconf===r.id?'Delete?':I.trash}</button></div></div>`;};
 const opts=S.tasks.filter(t=>!isDone(t)||t.id===f.taskId).sort((a,b)=>idNum(b.id)-idNum(a.id));
 const perm='Notification' in window?Notification.permission:'unsupported';
 const banner=SY.remErr?`<div class="rbanner err"><b>Reminders need a one-time database update.</b> In Supabase, open <b>SQL Editor → New query</b>, paste <b>reminders.sql</b> from the repo and click <b>Run</b>. Then reload this page. Until then, new reminders work in this tab only and are not saved.</div>`:'';
 $('#content').innerHTML=`<div class="rpage">${banner}
 <div class="rset"><span>${I.bell} Desktop notifications: ${perm==='granted'?'<b class="ok">On</b>':perm==='denied'?'<b class="overdue">Blocked</b> <span class="muted small">Allow them for this site in your browser’s site settings.</span>':perm==='unsupported'?'<span class="muted">Not supported in this browser</span>':`<button class="btn sm primary" onclick="askNotif()">Turn on</button> <span class="muted small">so reminders reach you while you’re in other tabs or apps</span>`}</span>
  <span class="sp"></span><label class="chk"><input type="checkbox" ${S.remSound?'checked':''} onchange="toggleRemSound()">Sound</label>
  <span class="muted small" title="Reminders fire while WorkTrack is open in a tab, even in the background. Missed ones show here when you next open it.">ⓘ Works while WorkTrack is open</span></div>
 <div class="card rform"><h3>${f.edit?'Edit reminder':'New reminder'} <span class="muted small" style="font-weight:400">· shortcut R</span></h3>
  <div class="rf-row"><input class="inp" id="rf-title" placeholder="${f.taskId?'Leave empty to use the task name':'Remind me to…'}" value="${esc(f.title)}" oninput="S.rf.title=this.value" onkeydown="if(event.key==='Enter')remSave()" style="flex:1;min-width:220px">
   <select class="inp" onchange="S.rf.taskId=this.value;renderReminders()" style="max-width:44%"><option value="">No task (general reminder)</option>${opts.map(t=>`<option value="${t.id}" ${t.id===f.taskId?'selected':''}>${t.id} · ${esc(trunc(t.title,55))}</option>`).join('')}</select></div>
  <div class="rf-row"><span class="rf-l">When</span>${remPresets().map(([l,v])=>`<button class="chip ${f.at===v?'on':''}" onclick="S.rf.at=${v};renderReminders()">${l}</button>`).join('')}
   <input type="datetime-local" class="inp" value="${f.at?toLocalInput(f.at):''}" onchange="S.rf.at=this.value?new Date(this.value).getTime():null;renderReminders()">${f.at?`<span class="muted small">${relWhen(f.at)}</span>`:''}</div>
  <div class="rf-row"><span class="rf-l">Repeat</span><select class="inp" onchange="S.rf.repeat=this.value">${REP.map(([v,l])=>`<option value="${v}" ${f.repeat===v?'selected':''}>${l}</option>`).join('')}</select>
   <input class="inp" placeholder="Note (optional)" value="${esc(f.note)}" oninput="S.rf.note=this.value" style="flex:1;min-width:160px">
   <button class="btn primary" onclick="remSave()">${f.edit?'Save':'Add reminder'}</button>${f.edit?'<button class="btn" onclick="remCancel()">Cancel</button>':''}</div>
  ${(()=>{const c=f.taskId&&liveRem(f.taskId);return c&&c.id!==f.edit?`<div class="muted small">${f.taskId} already has a reminder (${esc(remLabel(c))}). Saving replaces it, since a task has one reminder.</div>`:'';})()}
  ${f.edit&&f.anchor?'<div class="muted small">This reminder follows the task’s due date. Changing its time or task here unlinks it.</div>':''}</div>
 ${groups.length?groups.map(g=>`<div class="rgroup"><div class="g-h"><span class="g-pill" style="--c:${g.n==='Overdue'?'#c8363b':g.n==='Today'?'#2449c4':'#5b6371'}">${g.n}</span><span class="muted">${g.items.length}</span></div><div class="rlist">${g.items.map(item).join('')}</div></div>`).join('')
  :`<div class="empty">No upcoming reminders. Add one above, or from a task’s detail panel.</div>`}
 ${done.length?`<div class="rgroup"><div class="g-h"><button class="caret" onclick="S.remShowDone=!S.remShowDone;renderReminders()">${S.remShowDone?'▼':'▶'}</button><span class="g-pill" style="--c:#5b6371">Done</span><span class="muted">${done.length}${done.length===30?'+':''}</span></div>${S.remShowDone?`<div class="rlist">${done.map(item).join('')}</div>`:''}</div>`:''}
 </div>`;}
/* one live reminder per task, set from the task panel's Reminder field */
let RMP=null;
const liveRem=id=>taskRems(id)[0]||null;
const remLabel=r=>fmtWhen(remEff(r))+(r.anchor==='due'?` · ${r.days?r.days+' day before due':'on due date'}`:'')+(r.repeat&&r.repeat!=='none'?' · ↻ '+REPL[r.repeat]:'')+(r.snooze?' · snoozed':'');
function setTaskRem(id,o){const t=task(id),cur=taskRems(id);if(!t)return;
 if(o.at==null)return flash('Pick a time for the reminder');
 if(cur.length){const r=cur[0];cur.slice(1).forEach(x=>{S.reminders=S.reminders.filter(y=>y.id!==x.id);dropToast(x.id);});dropToast(r.id);
  const was=fmtWhen(remEff(r));Object.assign(r,{anchor:null,days:0,time:null,repeat:'none',note:'',title:''},o,{taskId:id,status:'pending',snooze:null,doneAt:null});
  if(r.fired&&r.fired>=r.at)r.fired=null;
  log(t,{type:'field',field:'Reminder',from:was,to:fmtWhen(r.at)});
  flash('Reminder changed · '+fmtWhen(r.at)+(r.at<=now()?' (that time has passed, so it shows now)':''));refresh();setTimeout(checkReminders,400);}
 else addRem({...o,taskId:id});}
function rpVals(){return {repeat:($('#rp-rep')||{}).value||'none',note:(($('#rp-note')||{}).value||'').trim()};}
function openRP(ev,id){ev.stopPropagation&&ev.stopPropagation();const cur=liveRem(id);
 RMP={id,r:ev.currentTarget.getBoundingClientRect(),at:cur?cur.at:null,repeat:cur?cur.repeat:'none',note:cur?cur.note:''};renderRP();setTimeout(()=>{const e=$('#rp-at');e&&e.focus();},30);}
function closeRP(){const id=RMP&&RMP.id;RMP=null;const el=$('#rp');if(el){el.style.display='none';el.innerHTML='';}
 /* back to the Reminder field when the picker was opened from the task drawer */
 if(id&&S.open===id&&!document.activeElement?.closest('#drawer')){const b=$('#drawer [data-f=rem]')||$('#drawer');b.focus({preventScroll:true});}}
function rpPreset(k){const t=task(RMP.id),v=rpVals();
 if(k==='due0'||k==='due1'){if(!t.due)return flash('Set a due date first');const days=k==='due1'?1:0;setTaskRem(RMP.id,{...v,at:anchorAt(t,days,'09:00'),anchor:'due',days,time:'09:00'});}
 else setTaskRem(RMP.id,{...v,at:+k});closeRP();}
function rpSave(){const a=$('#rp-at').value;if(!a)return flash('Pick a date and time, or use a preset');setTaskRem(RMP.id,{...rpVals(),at:new Date(a).getTime()});closeRP();}
function rpRemove(){const id=RMP.id,t=task(id),rs=taskRems(id);if(!rs.length)return closeRP();
 S.reminders=S.reminders.filter(r=>!rs.includes(r));rs.forEach(r=>dropToast(r.id));log(t,{type:'field',field:'Reminder',from:fmtWhen(remEff(rs[0])),to:'Removed'});
 flash('Reminder removed');closeRP();refresh();}
function renderRP(){const el=$('#rp');if(!RMP)return;const t=task(RMP.id);if(!t)return closeRP();const cur=liveRem(RMP.id);
 const pre=[];if(t.due){pre.push(['On due date, 9 am','due0',anchorAt(t,0,'09:00')],['1 day before due, 9 am','due1',anchorAt(t,1,'09:00')]);}
 remPresets().forEach(([l,v])=>pre.push([l,String(v),v]));
 el.innerHTML=`<div class="rp-h">${I.bell}<span>Reminder for <b>${t.id}</b></span>${cur?`<span class="muted small" style="margin-left:auto">Now: ${esc(remLabel(cur))}</span>`:''}</div>
 <div class="rp-b"><div class="rp-pre">${pre.map(([l,k,v])=>`<div class="dp-p ${cur&&cur.at===v?'on':''}" onclick="rpPreset('${k}')"><span>${l}</span><span class="muted">${v?fmtWhen(v).replace(/^(Today|Tomorrow) /,''):''}</span></div>`).join('')}
  ${t.due?'':'<div class="muted small" style="padding:6px 10px">Set a due date to remind relative to it.</div>'}</div>
 <div class="rp-c"><div class="muted small">Or pick a date and time</div><input type="datetime-local" id="rp-at" class="inp" value="${RMP.at?toLocalInput(RMP.at):''}" onkeydown="if(event.key==='Enter')rpSave()">
  <select id="rp-rep" class="inp">${REP.map(([v,l])=>`<option value="${v}" ${RMP.repeat===v?'selected':''}>${l}</option>`).join('')}</select>
  <input id="rp-note" class="inp" placeholder="Note (optional)" value="${esc(RMP.note)}" onkeydown="if(event.key==='Enter')rpSave()">
  <div class="row"><button class="btn primary" onclick="rpSave()">${cur?'Update reminder':'Set reminder'}</button>${cur?'<button class="btn danger" onclick="rpRemove()">Remove</button>':''}</div>
  <div class="muted small">One reminder per task. Setting a new one replaces it.</div></div></div>`;
 el.style.display='block';const W=el.offsetWidth,H=el.offsetHeight,r=RMP.r;
 el.style.left=Math.max(8,Math.min(r.left,innerWidth-W-8))+'px';el.style.top=(r.bottom+6+H>innerHeight?Math.max(8,r.top-H-6):r.bottom+6)+'px';}
document.addEventListener('mousedown',e=>{if(RMP&&!$('#rp').contains(e.target)&&!e.target.closest('[data-rp]'))closeRP();});
function remField(t){const cur=liveRem(t.id),od=cur&&remOverdue(cur);
 return `<span class="pl">Reminder</span><div class="pv"><button class="dbtn rem ${od?'overdue':''}" data-rp data-f="rem" aria-label="Reminder${cur?': '+esc(remLabel(cur)):': none'}" aria-haspopup="dialog" onclick="openRP(event,'${t.id}')">${I.bell} ${cur?esc(remLabel(cur)):'<span class="muted">None · click to set (or press R)</span>'}</button>${cur?`<button class="icon" title="Mark done" aria-label="Mark reminder done" onclick="remDone('${cur.id}')">✓</button>`:''}</div>`;}
