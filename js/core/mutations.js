/* ---------- mutations ---------- */
function fmtVal(f,v){if(f==='tags')return (v||[]).join(', ');if(f==='priority')return pr(v).name;if(f==='desc')return trunc(v,60);
 if(f==='start'||f==='due')return v?fmtDate(v):'';if(f==='estimate')return v?v+'h':'';return v||'';}
function setField(id,f,v){const t=task(id),old=t[f];
 if(f==='tags')v=v.split(',').map(s=>s.trim()).filter(Boolean);
 if(f==='estimate')v=parseFloat(v)||0;
 if(f==='title')v=v.trim()||'Untitled task';
 if(JSON.stringify(old)===JSON.stringify(v))return;
 t[f]=v;
 if(f==='due')remOnDue(t);
 if(f==='status'&&st(v).done)remOnClose(t);
 if(f==='project')kids(t).forEach(k=>k.project=v);
 if(f==='status'){log(t,{type:'status',from:old,to:v});
  timerOnStatus(t,v);}
 else log(t,{type:'field',field:FIELD_LABEL[f]||f,from:fmtVal(f,old),to:fmtVal(f,v)});
 setTimeout(refresh,0);}
function newTask(o){if(S.open&&S.fresh===S.open)dropIfUntouched();const t={id:nextId(),parentId:null,title:'Untitled task',desc:'',status:S.statuses[0].id,priority:'normal',
 project:S.list.project||S.projects[0],tags:[],url:'',start:'',due:today(),estimate:0,comments:[],time:[],activity:[],created:now(),updated:now()};
 if(o)Object.assign(t,o);log(t,{type:'created'});S.tasks.push(t);openTask(t.id);S.fresh=t.id;refresh();const el=$('#drawer .d-title');if(el){el.focus();el.select();}}
/* a task made with New task and closed before anything was changed is removed, so T then Esc leaves no "Untitled task" behind */
function dropIfUntouched(){const id=S.fresh;S.fresh=null;const t=id&&task(id);if(!t)return false;
 if(t.activity.length>1||t.parentId||kids(t).length||t.time.length||t.comments.length||relsOf(t).length||S.timer.taskId===id||S.reminders.some(r=>r.taskId===id))return false;
 S.tasks=S.tasks.filter(x=>x!==t);flash(`Discarded ${id}: nothing was entered`);return true;}
function addSubtask(pid){const el=$('#st-new'),v=el.value.trim();if(!v)return flash('Type a subtask name');const p=task(pid);
 const k={id:nextId(),parentId:pid,title:v,desc:'',status:S.statuses[0].id,priority:'normal',project:p.project,tags:[],url:'',start:'',due:'',estimate:0,comments:[],time:[],activity:[],created:now(),updated:now()};
 log(k,{type:'created'});S.tasks.push(k);log(p,{type:'field',field:'Subtasks',from:'',to:'Added '+k.id+' '+v});S.list.collapsed[pid]=false;refresh();setTimeout(()=>{const e=$('#st-new');e&&e.focus();},30);}
function setParent(id,v){const t=task(id),old=t.parentId;v=v||null;if(old===v)return;t.parentId=v;
 log(t,{type:'field',field:'Parent task',from:old||'',to:v||''});
 if(old)log(task(old),{type:'field',field:'Subtasks',from:'',to:'Removed '+id});
 if(v){const p=task(v);t.project=p.project;log(p,{type:'field',field:'Subtasks',from:'',to:'Added '+id+' '+t.title});}refresh();}
function addRel(id,other,rel){const a=task(id),b=task(other);if(!a||!b||id===other||!REL_INV[rel])return;
 const cur=relsOf(a).find(r=>r.id===other);if(cur&&cur.rel===rel)return;
 const at=now();log(a,{type:'linked',rel,other,title:b.title,at});log(b,{type:'linked',rel:REL_INV[rel],other:id,title:a.title,at});refresh();}
function delRel(id,other){const at=now(),a=task(id),b=task(other);
 if(a)log(a,{type:'unlinked',other,title:b?b.title:'',at});if(b)log(b,{type:'unlinked',other:id,title:a?a.title:'',at});refresh();}
function delTask(id,ev){ev&&ev.stopPropagation();const t=task(id),ks=kids(t);
 if(S.confirm!=='del'+id){S.confirm='del'+id;refresh();setTimeout(()=>{if(S.confirm==='del'+id){S.confirm=null;refresh();}},4000);return;}
 const ids=[id,...ks.map(k=>k.id)],p=parentOf(t);if(ids.includes(S.timer.taskId))_stop();
 ids.forEach(i=>relsOf(task(i)).forEach(r=>{if(!ids.includes(r.id))log(task(r.id),{type:'unlinked',other:i,title:task(i).title});}));
 S.tasks=S.tasks.filter(x=>!ids.includes(x.id));S.reminders=S.reminders.filter(r=>!ids.includes(r.taskId));if(p)log(p,{type:'field',field:'Subtasks',from:'',to:'Deleted '+id+' '+t.title});
 if(ids.includes(S.open)){S.open=null;S.full=false;}S.confirm=null;flash(`Deleted ${id}${ks.length?` and ${ks.length} subtask${ks.length>1?'s':''}`:''}`);render();}
function addComment(id){const v=(S.draft[id]||'').trim();if(!v)return;const t=task(id);const c={id:uuid(),text:v,at:now(),edited:null};
 t.comments.push(c);log(t,{type:'comment_add',cid:c.id,text:v});S.draft[id]='';refresh();}
function saveComment(id,cid){const t=task(id),c=t.comments.find(x=>x.id===cid),v=$('#ce-'+cid).value.trim();
 if(v&&v!==c.text){log(t,{type:'comment_edit',cid,from:c.text,text:v});c.text=v;c.edited=now();}S.editing=null;refresh();}
function delComment(id,cid){if(S.confirm!==cid){S.confirm=cid;renderDrawer();return;}
 const t=task(id),i=t.comments.findIndex(x=>x.id===cid),c=t.comments[i];t.comments.splice(i,1);
 log(t,{type:'comment_delete',cid,text:c.text});S.confirm=null;refresh();}
function addManual(id){const d=$('#me-d').value,a=$('#me-a').value,b=$('#me-b').value,n=$('#me-n').value;
 if(!d||!a||!b)return flash('Fill in date, start and end');
 const s=new Date(d+'T'+a).getTime(),e=new Date(d+'T'+b).getTime();if(e<=s)return flash('End must be after start');
 const t=task(id);t.time.push({id:uuid(),start:s,end:e,note:n,manual:true});log(t,{type:'time',mins:(e-s)/MIN,manual:true});
 flash('Added '+fmtDur(e-s));refresh();}
function delEntry(id,eid){if(S.confirm!==eid){S.confirm=eid;renderDrawer();return;}
 const t=task(id),i=t.time.findIndex(e=>e.id===eid),e=t.time[i];t.time.splice(i,1);
 log(t,{type:'field',field:'Time entry',from:fmtDur(e.end-e.start)+' on '+fmtDate(dstr(e.start)),to:'deleted'});S.confirm=null;refresh();}
function setEntryNote(id,eid,v){task(id).time.find(e=>e.id===eid).note=v;scheduleSave();}
