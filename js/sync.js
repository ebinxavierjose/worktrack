/* ---------- Supabase: auth + sync ---------- */
const SB_URL='https://owhyehxnkhyszcqxuueb.supabase.co',SB_KEY='sb_publishable_kaQW32w3WCOOp9X7jKUZ9w_959dKnKB';
const sb=supabase.createClient(SB_URL,SB_KEY);
const SY={user:null,saved:new Map(),saving:false,timer:null,status:'idle',err:'',lastLoad:0};
const iso=ts=>ts==null?null:new Date(ts).toISOString();
const TABLES=['settings','tasks','comments','time_entries','activity','reminders'];
function snapshot(){const m=new Map(),u=SY.user.id;
 m.set('settings:'+u,{t:'settings',id:u,row:{user_id:u,statuses:S.statuses,projects:S.projects,auto:{...S.auto,views:S.views},timer:S.timer}});
 S.tasks.forEach(t=>{
  m.set('tasks:'+t.id,{t:'tasks',id:t.id,row:{user_id:u,id:t.id,parent_id:t.parentId||null,title:t.title,description:t.desc,status:t.status,priority:t.priority,project:t.project,tags:t.tags,url:t.url,start_date:t.start||null,due_date:t.due||null,estimate:t.estimate||0,created_at:iso(t.created),updated_at:iso(t.updated)}});
  t.comments.forEach(c=>m.set('comments:'+c.id,{t:'comments',id:c.id,row:{id:c.id,user_id:u,task_id:t.id,text:c.text,created_at:iso(c.at),edited_at:iso(c.edited)}}));
  t.time.forEach(e=>m.set('time_entries:'+e.id,{t:'time_entries',id:e.id,row:{id:e.id,user_id:u,task_id:t.id,started_at:iso(e.start),ended_at:iso(e.end),note:e.note||'',manual:!!e.manual}}));
  t.activity.forEach(e=>{const {id,type,at,...data}=e;m.set('activity:'+id,{t:'activity',id,row:{id,user_id:u,task_id:t.id,at:iso(at),type,data}});});});
 if(!SY.remErr)S.reminders.forEach(r=>m.set('reminders:'+r.id,{t:'reminders',id:r.id,row:remRow(r,u)}));
 return m;}
function diff(){const snap=snapshot(),up={},del={},mark=[];TABLES.forEach(x=>{up[x]=[];del[x]=[];});
 for(const [k,v] of snap){const s=JSON.stringify(v.row);if(SY.saved.get(k)!==s){up[v.t].push(v.row);mark.push([k,s]);}}
 for(const k of SY.saved.keys())if(!snap.has(k)){const i=k.indexOf(':');del[k.slice(0,i)].push(k.slice(i+1));}
 return {up,del,mark,n:mark.length+Object.values(del).reduce((s,a)=>s+a.length,0)};}
function scheduleSave(){if(!SY.user)return;clearTimeout(SY.timer);SY.timer=setTimeout(flush,400);}
async function flush(){if(!SY.user||SY.saving)return;const d=diff();if(!d.n){setSync('saved');return;}
 SY.saving=true;setSync('saving');
 try{
  for(const t of TABLES)for(let i=0;i<d.up[t].length;i+=500){
   const {error}=await sb.from(t).upsert(d.up[t].slice(i,i+500),{onConflict:t==='tasks'?'user_id,id':t==='settings'?'user_id':'id'});if(error)throw error;}
  for(const t of ['reminders','activity','time_entries','comments','tasks'])if(d.del[t].length){
   for(let i=0;i<d.del[t].length;i+=100){const {error}=await sb.from(t).delete().in('id',d.del[t].slice(i,i+100));if(error)throw error;}}
  d.mark.forEach(([k,s])=>SY.saved.set(k,s));TABLES.forEach(t=>d.del[t].forEach(id=>SY.saved.delete(t+':'+id)));
  setSync('saved');
 }catch(e){console.error(e);setSync('error',e.message||String(e));clearTimeout(SY.timer);SY.timer=setTimeout(flush,5000);}
 finally{SY.saving=false;}
 if(SY.status==='saved'&&diff().n)scheduleSave();}
function setSync(s,err=''){SY.status=s;SY.err=err;const el=$('#sync');if(!el)return;
 const M={idle:['var(--oth)',''],loading:['var(--sbdot)','Loading…'],saving:['var(--sbdot)','Saving…'],saved:['transparent','All changes saved'],error:['var(--red)','Not saved — retrying']};
 el.innerHTML=`<span class="dot" style="background:${M[s][0]}"></span>${M[s][1]}`;el.title=err;}
async function fetchAll(t){let out=[];for(let f=0;;f+=1000){const {data,error}=await sb.from(t).select('*').range(f,f+999);if(error)throw error;out=out.concat(data);if(data.length<1000)return out;}}
async function loadAll(){setSync('loading');
 const remP=fetchAll('reminders').then(r=>{SY.remErr=null;return r;},e=>{console.warn('Reminders unavailable:',e);SY.remErr=e.message||String(e);return null;});
 const [set,tasks,coms,ents,acts]=await Promise.all(TABLES.filter(t=>t!=='reminders').map(fetchAll));
 const s=set[0];
 if(s){if(s.statuses&&s.statuses.length)S.statuses=s.statuses;if(s.projects&&s.projects.length)S.projects=s.projects;
  {const {views,...au}=s.auto||{};S.auto={...S.auto,...au};if(views)S.views={__all:{hidden:[]},__widths:{},...views};}S.timer={taskId:null,running:false,segStart:null,session:0,...(s.timer||{})};}
 const by={};
 S.tasks=tasks.map(r=>by[r.id]={id:r.id,parentId:r.parent_id,title:r.title,desc:r.description,status:r.status,priority:r.priority,project:r.project,tags:r.tags||[],url:r.url,start:r.start_date||'',due:r.due_date||'',estimate:+r.estimate||0,created:Date.parse(r.created_at),updated:Date.parse(r.updated_at),comments:[],time:[],activity:[]});
 coms.forEach(r=>by[r.task_id]&&by[r.task_id].comments.push({id:r.id,text:r.text,at:Date.parse(r.created_at),edited:r.edited_at?Date.parse(r.edited_at):null}));
 ents.forEach(r=>by[r.task_id]&&by[r.task_id].time.push({id:r.id,start:Date.parse(r.started_at),end:Date.parse(r.ended_at),note:r.note,manual:r.manual}));
 acts.forEach(r=>by[r.task_id]&&by[r.task_id].activity.push({...(r.data||{}),id:r.id,type:r.type,at:Date.parse(r.at)}));
 S.tasks.forEach(t=>{t.comments.sort((a,b)=>a.at-b.at);t.activity.sort((a,b)=>a.at-b.at);});
 S.tasks.sort((a,b)=>idNum(a.id)-idNum(b.id));
 if(S.timer.taskId&&!by[S.timer.taskId])S.timer={taskId:null,running:false,segStart:null,session:0};
 {const rr=await remP;S.reminders=rr?rr.map(remFromRow).filter(r=>!r.taskId||by[r.taskId]):[];}
 SY.saved=new Map();for(const [k,v] of snapshot())SY.saved.set(k,JSON.stringify(v.row));
 if(!s)SY.saved.delete('settings:'+SY.user.id);
 const mm=migrate(s);if(mm.length)setTimeout(()=>flash(mm.join(' · ')),300);
 cleanFilters();
 setTimeout(checkReminders,1200);
 const dirty=!s||diff().n>0;SY.lastLoad=now();setSync(dirty?'idle':'saved');if(dirty)scheduleSave();}
function showAuth(msg='',isErr=false){$('#auth').style.display='grid';$('#auth-msg').textContent=msg;$('#auth-msg').style.color=isErr?'var(--red)':'var(--txt2)';}
async function doAuth(mode){const email=$('#au-e').value.trim(),password=$('#au-p').value;
 if(!email||password.length<6)return showAuth('Enter your email and a password of at least 6 characters.',true);
 $('#auth').classList.add('busy');
 const {data,error}=mode==='up'?await sb.auth.signUp({email,password}):await sb.auth.signInWithPassword({email,password});
 $('#auth').classList.remove('busy');
 if(error)return showAuth(error.message,true);
 if(!data.session)return showAuth('Account created. Check your inbox and click the confirmation link, then sign in here.');
 await onSignedIn(data.session.user);}
async function onSignedIn(user){SY.user=user;$('#auth').style.display='none';$('#boot').style.display='grid';
 try{await loadAll();}catch(e){console.error(e);$('#boot').innerHTML=`<div class="card" style="max-width:460px"><h3>Couldn't load your data</h3><p class="muted">${esc(e.message||e)}</p><p class="muted">If this says a table doesn't exist, run <b>worktrack-schema.sql</b> in the Supabase SQL Editor first.</p><button class="btn primary" onclick="location.reload()">Retry</button></div>`;return;}
 applyStop();$('#boot').style.display='none';render();}
async function signOut(){await flush();await sb.auth.signOut();location.reload();}
function exportJSON(){const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify({exported:new Date().toISOString(),statuses:S.statuses,projects:S.projects,auto:S.auto,tasks:S.tasks,reminders:S.reminders},null,2)],{type:'application/json'}));a.download='worktrack-backup-'+today()+'.json';a.click();}
function deleteAllTasks(){if(S.confirm!=='all'){S.confirm='all';renderSettings();return;}if(S.timer.taskId)_stop();S.tasks=[];S.reminders=S.reminders.filter(r=>!r.taskId);S.open=null;S.confirm=null;render();flash('All tasks deleted');}
setInterval(()=>{if(SY.user&&!SY.saving&&diff().n)flush();},10000);
document.addEventListener('visibilitychange',async()=>{if(document.visibilityState!=='visible'||!SY.user||SY.saving||now()-SY.lastLoad<30000)return;
 if(diff().n)return flush();try{await loadAll();applyStop();render();}catch(e){console.error(e);}});
window.addEventListener('beforeunload',e=>{if(SY.user&&(SY.saving||diff().n)){flush();e.preventDefault();e.returnValue='';}});
