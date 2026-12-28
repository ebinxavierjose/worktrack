/* ---------- timer (Clockify-style, with pause/resume) ---------- */
function closeSeg(end=now()){const tm=S.timer;if(tm.running&&tm.segStart){const t=task(tm.taskId);
 if(t&&end-tm.segStart>=1000){t.time.push({id:uuid(),start:tm.segStart,end,note:'',manual:false});log(t,{type:'time',mins:(end-tm.segStart)/MIN,at:end});}
 tm.session+=Math.max(0,end-tm.segStart);}tm.running=false;tm.segStart=null;}
function _stop(end){closeSeg(end);S.timer.taskId=null;S.timer.session=0;}
/* ---------- status rules: When <trigger> (and the task is in <status>) -> <action>. First enabled match wins; a rule's own change never sets off another rule. ---------- */
const RULE_EV=[['start','The timer starts or resumes'],['pause','The timer is paused'],['stop','The timer is stopped'],['switch','You start a timer on another task'],['daily','The daily stop ends the timer'],['enter','The task moves to']];
const RULE_ACT=[['start','start its timer'],['pause','pause its timer'],['stop','stop its timer']];
const hasSt=id=>S.statuses.some(x=>x.id===id);
const ruleList=()=>Array.isArray(S.auto.rules)?S.auto.rules:[];
function runRule(ev,t,at){if(!t)return null;const r=ruleList().find(r=>r.on&&r.when===ev&&(!r.from||r.from===t.status)&&hasSt(r.to)&&r.to!==t.status&&!(ev==='start'&&st(r.to).done));
 if(!r)return null;log(t,{type:'status',from:t.status,to:r.to,at});t.status=r.to;return r.to;}
const movedTo=(id,m)=>m?` · ${id} moved to ${st(m).name}`:'';
function startTimer(id,quiet){const tm=S.timer;let msg='';
 if(tm.taskId&&tm.taskId!==id){const o=tm.taskId;_stop();msg=`Stopped timer on ${o}`+movedTo(o,runRule('switch',task(o)));}
 if(tm.taskId===id){if(!tm.running)resumeTimer(quiet);return;}
 tm.taskId=id;tm.running=true;tm.segStart=now();tm.session=0;
 const m=!quiet&&runRule('start',task(id));if(m)msg=(msg?msg+' · ':'')+`Timer started`+movedTo(id,m);
 if(msg)flash(msg);refresh();}
function pauseTimer(quiet){const tm=S.timer;if(!tm.running)return;closeSeg();const m=!quiet&&runRule('pause',task(tm.taskId));if(m)flash('Paused'+movedTo(tm.taskId,m));refresh();}
function resumeTimer(quiet){const tm=S.timer;if(!tm.taskId||tm.running)return;tm.running=true;tm.segStart=now();const m=!quiet&&runRule('start',task(tm.taskId));if(m)flash('Resumed'+movedTo(tm.taskId,m));refresh();}
function stopTimer(quiet){const id=S.timer.taskId;if(!id)return;const ms=sessionMs();_stop();const m=!quiet&&runRule('stop',task(id));flash(`Logged ${fmtDur(ms)} on ${id}`+movedTo(id,m));refresh();}
/* a manual status move: closed statuses always stop the timer, then the first "The task moves to" rule for that status runs */
function timerOnStatus(t,v){const tm=S.timer,mine=tm.taskId===t.id;
 if(st(v).done){if(mine){const ms=sessionMs();_stop();flash(`Timer stopped · logged ${fmtDur(ms)} on ${t.id}`);}return;}
 const r=ruleList().find(r=>r.on&&r.when==='enter'&&r.from===v);if(!r)return;
 if(r.to==='start'&&!(mine&&tm.running))startTimer(t.id,true);
 else if(r.to==='pause'&&mine&&tm.running)pauseTimer(true);
 else if(r.to==='stop'&&mine)stopTimer(true);}
/* daily stop: off by default; ends a running timer at the set hour (time logged stops there, even if the app was closed) */
const cutoffAfter=(ms,hhmm)=>{const [h,m]=(/^\d\d:\d\d$/.test(hhmm)?hhmm:'19:00').split(':').map(Number),d=new Date(ms);d.setHours(h,m,0,0);if(d.getTime()<=ms)d.setDate(d.getDate()+1);return d.getTime();};
const stopDue=()=>{const A=S.auto,tm=S.timer;return !!(A.stopOn&&tm.taskId&&tm.running&&tm.segStart&&now()>=cutoffAfter(tm.segStart,A.stopAt));};
function applyStop(){if(!stopDue())return false;const tm=S.timer,id=tm.taskId,cut=cutoffAfter(tm.segStart,S.auto.stopAt);_stop(cut);
 const m=runRule('daily',task(id),cut);flash(`Daily stop · timer on ${id} ended at ${new Date(cut).toLocaleTimeString('en-US',{hour:'numeric',minute:'2-digit'})}`+movedTo(id,m));return true;}
let _ds=0,_dsT=0;
async function dailyStop(){if(_ds||!stopDue()||now()-_dsT<30000||(SY.user&&SY.saving))return;_ds=1;
 try{if(SY.user){await flush();if(diff().n){_dsT=now();return;}await loadAll();}if(applyStop())render();else if(SY.user)render();}
 catch(e){console.error(e);_dsT=now();}finally{_ds=0;}}
setInterval(()=>{dailyStop();if(!S.timer.running)return;updateTab();
 document.querySelectorAll('[data-tick]').forEach(el=>{const k=el.dataset.tick;
  if(k==='session')el.textContent=fmtClock(sessionMs());
  else if(k==='today')el.textContent=fmtDur(todayMs());
  else if(k==='seg')el.textContent=fmtClock(now()-S.timer.segStart);
  else if(k.startsWith('roll:')){const t=task(k.slice(5));if(t)el.textContent=fmtDur(rollMs(t));}
  else if(k.startsWith('task:')){const t=task(k.slice(5));if(t)el.textContent=fmtDur(taskMs(t));}
  else if(k.startsWith('clock:')){const t=task(k.slice(6));if(t)el.textContent=fmtClock(taskMs(t));}});},1000);
