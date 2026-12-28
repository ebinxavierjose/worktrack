/* ---------- time math ---------- */
function entries(t){const a=[...t.time];const tm=S.timer;if(tm.taskId===t.id&&tm.running)a.push({start:tm.segStart,end:now(),live:true});return a;}
const taskMs=t=>entries(t).reduce((s,e)=>s+(e.end-e.start),0);
const kids=t=>S.tasks.filter(x=>x.parentId===t.id);
const parentOf=t=>t.parentId?task(t.parentId):null;
/* Relationships live in the activity log: 'linked' {rel,other} / 'unlinked' {other}, written on both tasks.
   One relationship per pair; the latest event for the pair wins. rel: link | blocks | blocked_by (as seen from the task it is on). */
const REL_INV={link:'link',blocks:'blocked_by',blocked_by:'blocks'};
let _rc={};
function relAll(){let n=0;S.tasks.forEach(t=>n+=t.activity.length);const k=S.tasks.length+'|'+n;
 if(_rc.a===S.tasks&&_rc.k===k)return _rc.v;
 const ids=new Set(S.tasks.map(t=>t.id)),last=new Map(),out=new Map();
 S.tasks.forEach(t=>t.activity.forEach(e=>{if((e.type!=='linked'&&e.type!=='unlinked')||!e.other||e.other===t.id)return;
  const key=t.id<e.other?t.id+'|'+e.other:e.other+'|'+t.id,p=last.get(key);if(p&&p.at>e.at)return;
  const rel=e.type==='linked'?(REL_INV[e.rel]?e.rel:'link'):null;
  last.set(key,{at:e.at,a:t.id,b:e.other,rel});}));
 const add=(x,y,rel)=>{if(!out.has(x))out.set(x,[]);out.get(x).push({id:y,rel});};
 for(const r of last.values())if(r.rel&&ids.has(r.a)&&ids.has(r.b)){add(r.a,r.b,r.rel);add(r.b,r.a,REL_INV[r.rel]);}
 _rc={a:S.tasks,k,v:out};return out;}
const relsOf=t=>(t&&relAll().get(t.id))||[];
const blockersOf=t=>relsOf(t).filter(r=>r.rel==='blocked_by').map(r=>task(r.id)).filter(x=>x&&!isDone(x));
const rollMs=t=>taskMs(t)+kids(t).reduce((s,k)=>s+taskMs(k),0);
const msIn=(t,a,b)=>entries(t).reduce((s,e)=>s+Math.max(0,Math.min(e.end,b)-Math.max(e.start,a)),0);
const todayMs=()=>{const a=sod(now());return S.tasks.reduce((s,t)=>s+msIn(t,a,a+DAY),0);};
const sessionMs=()=>S.timer.session+(S.timer.running?now()-S.timer.segStart:0);
