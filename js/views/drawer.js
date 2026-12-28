/* ---------- detail view ---------- */
function evText(e){const P=id=>{const s=st(id);return `<span class="badge" style="--c:${s.color}">${esc(s.name)}</span>`;};
 switch(e.type){case 'created':return 'created this task';
  case 'status':return `changed status ${P(e.from)} → ${P(e.to)}`;
  case 'field':return `changed <b>${esc(e.field)}</b> from “${esc(e.from)||'—'}” to “${esc(e.to)||'—'}”`;
  case 'comment_add':return `commented: “${esc(trunc(e.text))}”`;
  case 'comment_edit':return `edited a comment → “${esc(trunc(e.text))}”`;
  case 'comment_delete':return `deleted a comment: “${esc(trunc(e.text,50))}”`;
  case 'time':return `${e.manual?'added a manual time entry of':'tracked'} <b>${fmtDur(e.mins*MIN)}</b>`;
  case 'linked':case 'unlinked':{const o=task(e.other),nm=esc(trunc(e.title||(o?o.title:''),40)),n=(o?`<a class="lk" href="#${esc(o.id)}" onclick="event.preventDefault();openTask('${esc(o.id)}')">${esc(o.id)}</a>`:`<b>${esc(e.other)}</b>`)+(nm?' '+nm:'');
   if(e.type==='unlinked')return `removed the relationship with ${n}`;
   return e.rel==='blocks'?`marked this task as blocking ${n}`:e.rel==='blocked_by'?`marked this task as waiting on ${n}`:`linked ${n}`;}}return e.type;}
/* relationship picker: one per open drawer, kept outside S so it never lands in saved prefs */
const RP={k:'link',q:'',i:0,open:false};
const RP_KINDS=[['parent','Subtask of'],['link','Related to'],['blocks','Blocks'],['blocked_by','Waiting on'],['child','Parent of']];
function rpKinds(t){const ks=kids(t).length;return RP_KINDS.filter(([k])=>k==='parent'?!ks:k==='child'?!t.parentId:true);}
function rpCands(t){const q=RP.q.trim().toLowerCase(),k=RP.k,rs=new Map(relsOf(t).map(r=>[r.id,r.rel]));
 return S.tasks.filter(x=>{if(x.id===t.id)return false;
  if(k==='parent'&&(x.parentId||x.id===t.parentId))return false;
  if(k==='child'&&(x.parentId===t.id||kids(x).length))return false;
  if(REL_INV[k]&&rs.get(x.id)===k)return false;
  return !q||(x.id+' '+x.title).toLowerCase().includes(q);})
  .sort((a,b)=>(isDone(a)-isDone(b))||idNum(b.id)-idNum(a.id)).slice(0,7);}
const RP_NOTE={link:'related',blocks:'blocking',blocked_by:'waiting on'};
function rpList(){const t=task(S.open),el=$('#rp-l'),inp=$('#rp-q');if(!t||!el)return;
 if(!RP.open){el.innerHTML='';inp&&inp.setAttribute('aria-expanded','false');return;}
 const c=rpCands(t),rs=new Map(relsOf(t).map(r=>[r.id,r.rel]));RP.i=Math.max(0,Math.min(RP.i,c.length-1));
 el.innerHTML=c.length?c.map((x,i)=>{const was=REL_INV[RP.k]&&rs.get(x.id);
  return `<div class="rp-o ${i===RP.i?'on':''}" role="option" id="rp-o${i}" aria-selected="${i===RP.i}" onmousedown="event.preventDefault();rpPick('${t.id}','${x.id}')" onmousemove="if(RP.i!==${i}){RP.i=${i};rpList();}"><span class="sq" style="background:${st(x.status).color}"></span><span class="tid">${x.id}</span><span class="ttl ${isDone(x)?'done':''}">${esc(x.title)}</span>${was?`<span class="note">now ${RP_NOTE[was]}</span>`:x.parentId?`<span class="note">subtask</span>`:''}</div>`;}).join('')
  :`<div class="rp-e">${RP.q.trim()?`No tasks match “${esc(RP.q.trim())}”`:'No tasks to pick from'}</div>`;
 if(inp){inp.setAttribute('aria-expanded','true');inp.setAttribute('aria-activedescendant',c.length?'rp-o'+RP.i:'');}}
function rpKey(e,tid){const t=task(tid);
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(RP.open||RP.q){RP.q='';RP.open=false;e.target.value='';rpList();}else e.target.blur();return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();RP.open=true;RP.i+=e.key==='ArrowDown'?1:-1;rpList();return;}
 if(e.key==='Enter'){e.preventDefault();const c=rpCands(t)[RP.i];if(RP.open&&c)rpPick(tid,c.id);}}
function rpPick(tid,cid){const k=RP.k;RP.q='';RP.i=0;
 if(k==='parent')setParent(tid,cid);else if(k==='child')setParent(cid,tid);else addRel(tid,cid,k);
 flash(k==='parent'?`Moved under ${cid}`:k==='child'?`${cid} is now a subtask`:'Relationship added');}
function relGroups(t){const rs=relsOf(t),G=[['blocked_by','Waiting on',I.blocked],['blocks','Blocking',I.arrow],['link','Related',I.rel]];
 return G.map(([k,lbl,ic])=>{const xs=rs.filter(r=>r.rel===k).map(r=>task(r.id)).filter(Boolean).sort((a,b)=>(isDone(a)-isDone(b))||idNum(a.id)-idNum(b.id));if(!xs.length)return '';
  const open=k==='blocked_by'?xs.filter(x=>!isDone(x)).length:0;
  return `<div class="rg"><h3 class="rg-h ${open?'open':''}">${ic}${lbl}<span class="rg-n">${open?`${open} open`:xs.length}</span></h3>
  <table class="subs"><tbody>${xs.map(x=>`<tr><td class="nm"><button class="rowlink" onclick="openTask('${x.id}')"><span class="sq" style="background:${st(x.status).color}"></span><span class="tid">${x.id}</span><span class="ttl ${isDone(x)?'done':''}">${esc(x.title)}</span></button></td><td><span class="badge" style="--c:${st(x.status).color}">${esc(st(x.status).name)}</span></td><td><button class="icon" title="Remove relationship with ${x.id}" aria-label="Remove relationship with ${x.id}" onclick="delRel('${t.id}','${x.id}')">${I.x}</button></td></tr>`).join('')}</tbody></table></div>`;}).join('');}
// Hierarchy rows at the top of Relationships: the parent (with Move to top level), or a pointer to the Subtasks section.
function hierGroups(t,par,ks){
 if(par)return `<div class="rg"><h3 class="rg-h">↳ Subtask of</h3><table class="subs"><tbody><tr><td class="nm"><button class="rowlink" onclick="openTask('${par.id}')"><span class="sq" style="background:${st(par.status).color}"></span><span class="tid">${par.id}</span><span class="ttl ${isDone(par)?'done':''}">${esc(par.title)}</span></button></td><td><span class="badge" style="--c:${st(par.status).color}">${esc(st(par.status).name)}</span></td><td><button class="btn sm" title="Make ${t.id} a top-level task" onclick="setParent('${t.id}','');flash('${t.id} is now a top-level task')">Move to top level</button></td></tr></tbody></table></div>`;
 if(ks.length)return `<div class="rg"><h3 class="rg-h">Parent of<span class="rg-n">${ks.length}</span></h3><a class="rel-jump" href="#subs-sec" onclick="event.preventDefault();$('#subs-sec').scrollIntoView({block:'start',behavior:'smooth'});$('#st-new')?.focus({preventScroll:true})">${ks.length} subtask${ks.length>1?'s':''}, listed under Subtasks ↑</a></div>`;
 return '';}
function blkTag(t){const b=blockersOf(t);if(!b.length)return '';
 return `<span class="blk" title="Waiting on ${esc(b.map(x=>x.id+' '+x.title).join(', '))}">${I.blocked}${b.length>1?b.length:'Blocked'}</span>`;}
const FOC='input,select,textarea,button,a[href]';
function renderDrawer(){const ae=document.activeElement,inD=ae&&ae.closest&&ae.closest('#drawer')&&$('#drawer').dataset.t===S.open,key=inD&&ae.dataset.f,idx=inD&&!key?[...$('#drawer').querySelectorAll(FOC)].indexOf(ae):-1;
 let a0,a1;try{a0=ae.selectionStart;a1=ae.selectionEnd;}catch(e){}
 const was=$('#drawer').dataset.t,sc=[...$('#drawer').querySelectorAll('.d-body,.d-rail,.d-feed')].map(x=>x.scrollTop);
 _renderDrawer();$('#drawer').dataset.t=S.open||'';fitTitle($('#drawer .d-title'));
 if(S.open&&was===S.open)$('#drawer').querySelectorAll('.d-body,.d-rail,.d-feed').forEach((x,i)=>{if(sc[i]!=null)x.scrollTop=sc[i];});
 if(key){const el=$(`#drawer [data-f="${key}"]`);if(el){el.focus();try{if(a0!=null)el.setSelectionRange(a0,a1);}catch(e){}}}
 else if(idx>=0){const el=$('#drawer').querySelectorAll(FOC)[idx];el&&el.focus();}}
/* the title is a textarea so long names wrap; size it where field-sizing:content is unsupported */
const FS_OK=window.CSS&&CSS.supports('field-sizing','content');
function fitTitle(el){if(!el||FS_OK)return;el.style.height='auto';el.style.height=el.scrollHeight+2+'px';}
function _renderDrawer(){const d=$('#drawer'),ov=$('#overlay');
 const bg=[$('#sb'),$('.main')];
 if(!S.open){d.classList.remove('open','full');ov.classList.remove('open');d.innerHTML='';d.inert=true;bg.forEach(x=>x&&(x.inert=false));return;}
 const t=task(S.open),tm=S.timer,mine=tm.taskId===t.id,ms=taskMs(t),ks=sortArr(kids(t)),par=parentOf(t),rels=relsOf(t);
 if(!rpKinds(t).some(([k])=>k===RP.k))RP.k='link';
 d.classList.add('open');d.classList.toggle('full',S.full);ov.classList.add('open');d.inert=false;bg.forEach(x=>x&&(x.inert=true));d.setAttribute('aria-label',`${t.id} ${t.title}`);
 const pct=t.estimate?Math.min(100,ms/(t.estimate*HOUR)*100):0;
 const btns=!mine?`<button class="btn primary big" onclick="startTimer('${t.id}')">${I.play} Start timer</button>`
  :tm.running?`<button class="btn big" onclick="pauseTimer()">${I.pause} Pause</button><button class="btn danger big" onclick="stopTimer()">${I.stop} Stop</button>`
  :`<button class="btn primary big" onclick="resumeTimer()">${I.play} Resume</button><button class="btn danger big" onclick="stopTimer()">${I.stop} Stop</button>`;
 const other=tm.taskId&&!mine?`<div class="muted small" style="margin-top:8px">Starting will stop the running timer on ${tm.taskId}.</div>`:'';
 const ents=[...t.time].sort((a,b)=>b.start-a.start);
 const entRows=(mine&&tm.running?`<tr class="live"><td>${new Date(tm.segStart).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</td><td>${hm(tm.segStart)} – now</td><td data-tick="seg">${fmtClock(now()-tm.segStart)}</td><td>Running…</td><td></td></tr>`:'')+
  ents.map(e=>`<tr><td>${new Date(e.start).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short'})}</td><td>${hm(e.start)} – ${hm(e.end)}${e.manual?' <span class="tag">manual</span>':''}</td><td><b>${fmtDur(e.end-e.start)}</b></td>
  <td style="width:100%"><input class="inl" placeholder="Add note…" aria-label="Note for ${hm(e.start)} entry" value="${esc(e.note)}" onchange="setEntryNote('${t.id}','${e.id}',this.value)"></td>
  <td><button class="icon" title="Delete entry" aria-label="${S.confirm===e.id?'Confirm delete':'Delete'} ${hm(e.start)} entry" onclick="delEntry('${t.id}','${e.id}')" style="${S.confirm===e.id?'color:#fff;background:var(--danger)':''}">${S.confirm===e.id?'Confirm':I.x}</button></td></tr>`).join('');
 const comments=t.comments.map(c=>`<div class="cmt"><div class="av">E</div><div class="cmt-b">
  <div class="cmt-h"><b>You</b><span class="muted" title="${new Date(c.at).toLocaleString()}">${fmtDT(c.at)} · ${rel(c.at)}</span>${c.edited?`<span class="muted" title="${new Date(c.edited).toLocaleString()}">(edited ${fmtDT(c.edited)})</span>`:''}
  <span class="cmt-a"><button onclick="S.editing='${c.id}';renderDrawer()">Edit</button><button class="${S.confirm===c.id?'warn':''}" onclick="delComment('${t.id}','${c.id}')">${S.confirm===c.id?'Confirm delete':'Delete'}</button></span></div>
  ${S.editing===c.id?`<textarea id="ce-${c.id}" rows="3">${esc(c.text)}</textarea><div class="row" style="margin-top:6px"><button class="btn primary sm" onclick="saveComment('${t.id}','${c.id}')">Save</button><button class="btn sm" onclick="S.editing=null;renderDrawer()">Cancel</button></div>`:`<div class="cmt-t">${esc(c.text)}</div>`}
  </div></div>`).join('')||'<div class="muted" style="padding:10px 0">No comments yet.</div>';
 const acts=[...t.activity].sort((a,b)=>b.at-a.at).map(e=>`<div class="act"><span class="ei ${e.type}"></span><div><b>You</b> ${evText(e)}</div><span class="when" title="${new Date(e.at).toLocaleString()}">${fmtDT(e.at)}</span></div>`).join('');
 const dueOver=t.due&&t.due<today()&&!isDone(t);
 /* the header comes last in the markup (shown on top with CSS order), so the first Tab in the panel reaches the task name, not Delete */
 const head=`<div class="d-head"><div class="d-crumbs"><span class="muted cx">${esc(t.project)}</span><span class="muted">/</span>${par?`<a class="lk" href="#${par.id}" title="${esc(par.title)}" onclick="event.preventDefault();openTask('${par.id}')"><span>${par.id}</span><span class="cx">${esc(trunc(par.title,32))}</span></a><span class="muted">›</span>`:''}<b>${t.id}</b></div><span class="sp"></span>
  <button class="icon ${S.confirm==='del'+t.id?'warn':''}" title="Delete task" aria-label="Delete task" onclick="delTask('${t.id}',event)">${S.confirm==='del'+t.id?`Click again to delete${ks.length?` (+${ks.length} subtask${ks.length>1?'s':''})`:''}`:I.trash}</button>
  <button class="icon" title="${S.full?'Collapse':'Expand to full view'}" aria-label="${S.full?'Collapse':'Expand to full view'}" onclick="S.full=!S.full;renderDrawer()">${I.expand}</button>
  <button class="icon" title="Close (Esc) · Ctrl/⌘+Enter saves and closes, add Shift to start another task" aria-label="Close" onclick="closeTask()">${I.x}</button></div>`;
 /* markup order is the Tab order: name, URL, description, details, timer, then the rest. Grid areas keep the columns where they were. */
 d.innerHTML=`<div class="d-body">
 <div class="d-top">
  <textarea class="d-title" data-f="title" rows="1" placeholder="Task name" aria-label="Task name" oninput="fitTitle(this)" onchange="setField('${t.id}','title',this.value.replace(/\\s*\\n\\s*/g,' '))" onkeydown="if(event.key==='Enter'){event.preventDefault();$('#drawer [data-f=url]').focus();}">${esc(t.title)}</textarea>
  <div class="urlrow">${I.link}<input class="inp" data-f="url" value="${esc(t.url)}" placeholder="Paste the task URL (ticket, PR, doc, design)…" aria-label="Task URL" onchange="setField('${t.id}','url',this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();$('#drawer [data-f=desc]').focus();}">${t.url?`<a class="btn sm" href="${esc(t.url)}" target="_blank" rel="noopener">Open ↗</a>`:''}</div>
 </div>
 <div class="d-desc"><div class="sec"><h2 class="sec-h">Description</h2><textarea class="desc" data-f="desc" aria-label="Description" placeholder="Add details…" onchange="setField('${t.id}','desc',this.value)">${esc(t.desc)}</textarea></div></div>
 <aside class="d-rail" aria-label="Task details">
  <div class="rail-sec"><h2 class="rail-h">Details</h2><div class="props">
   <span class="pl">Status</span><div class="pv">${statusSelect(t).replace('<select','<select data-f="status" aria-label="Status"')}</div>
   <span class="pl">Priority</span><div class="pv">${prioritySelect(t).replace('<select','<select data-f="priority" aria-label="Priority"')}</div>
   <span class="pl">Project</span><div class="pv"><select data-f="project" aria-label="Project" onchange="setField('${t.id}','project',this.value)" class="inp">${S.projects.map(p=>`<option ${p===t.project?'selected':''}>${esc(p)}</option>`).join('')}</select></div>
   <span class="pl">Tags</span><div class="pv"><input class="inp" data-f="tags" aria-label="Tags" value="${esc(t.tags.join(', '))}" placeholder="comma, separated" onchange="setField('${t.id}','tags',this.value)"></div>
   <span class="pl">Start date</span><div class="pv"><button class="dbtn" data-dp data-f="dstart" aria-label="Start date" onclick="openDP(event,'${t.id}','start')">${I.cal} ${t.start?fmtDateLong(t.start):'<span class="muted">Empty</span>'}</button></div>
   <span class="pl">Due date</span><div class="pv"><button class="dbtn ${dueOver?'overdue':''}" data-dp data-f="ddue" aria-label="Due date" onclick="openDP(event,'${t.id}','due')">${I.cal} ${t.due?fmtDateLong(t.due):'<span class="muted">Empty</span>'}${dueOver?'<span class="od-tag">Overdue</span>':''}</button></div>
   ${remField(t)}
  </div></div>
  <div class="rail-sec tcard ${mine?(tm.running?'run':'paused'):''}">
   <div class="tc-l muted small">${mine?`<span class="pulse"></span>${tm.running?'Tracking now':'Paused'}`:'Time tracked'}</div>
   <div class="bigclock" data-tick="clock:${t.id}">${fmtClock(ms)}</div>
   ${ks.length?`<div class="muted small"><b data-tick="roll:${t.id}">${fmtDur(rollMs(t))}</b> including subtasks</div>`:''}
   <div class="tc-btns">${btns}</div>${other}
  </div>
  <div class="rail-sec meta small"><span>Created</span><span>${fmtDT(t.created)}</span><span>Updated</span><span>${fmtDT(t.updated)}</span></div>
 </aside>
 <div class="d-main">
  ${t.parentId?'':`<div class="sec" id="subs-sec"><h2 class="sec-h">Subtasks ${ks.length?`<span class="muted small">${ks.filter(isDone).length}/${ks.length} closed</span>`:''}</h2>
   ${ks.length?`<div class="prog"><i style="width:${ks.filter(isDone).length/ks.length*100}%;background:var(--acc)"></i></div>
   <table class="subs subs-k"><tbody>${ks.map(k=>`<tr><td>${timerBtn(k)}</td><td class="nm"><button class="rowlink" onclick="openTask('${k.id}')"><span class="sq" style="background:${st(k.status).color}"></span><span class="tid">${k.id}</span><span class="ttl ${isDone(k)?'done':''}">${esc(k.title)}</span>${k.comments.length?`<span class="cm" title="${k.comments.length} comment${k.comments.length>1?'s':''}">${I.cmt}${k.comments.length}<span class="sr-only"> comment${k.comments.length>1?'s':''}</span></span>`:''}</button></td><td>${statusSelect(k).replace('<select',`<select aria-label="Status of ${k.id}"`)}</td><td>${prioritySelect(k).replace('<select',`<select aria-label="Priority of ${k.id}"`)}</td><td class="${k.due&&k.due<today()&&!isDone(k)?'overdue':'muted'}">${k.due?(k.due<today()&&!isDone(k)?`${I.alert}<span class="sr-only">Overdue, due </span>`:'')+fmtDate(k.due):''}</td><td data-tick="task:${k.id}" class="muted">${fmtDur(taskMs(k))}</td></tr>`).join('')}</tbody></table>`:''}
   <div class="row"><input id="st-new" data-f="stnew" class="inp" style="flex:1" aria-label="New subtask" placeholder="+ Add a subtask and press Enter" onkeydown="if(event.key==='Enter')addSubtask('${t.id}')"><button class="btn" onclick="addSubtask('${t.id}')">Add</button></div></div>`}
  <div class="sec rel"><h2 class="sec-h">Relationships${rels.length+(par?1:0)?` <span class="muted small">${rels.length+(par?1:0)}</span>`:''}</h2>
   ${hierGroups(t,par,ks)}${rels.length?relGroups(t):par||ks.length?'':`<div class="muted small rel-empty">Set a parent, link related tasks, or mark what this task blocks and what it's waiting on.</div>`}
   <div class="rp"><select class="inp rp-k" data-f="rpk" aria-label="Relationship type" onchange="RP.k=this.value;RP.i=0;const q=$('#rp-q');q.focus();RP.open=true;rpList()">${rpKinds(t).map(([k,l])=>`<option value="${k}" ${k===RP.k?'selected':''}>${l}</option>`).join('')}</select>
    <input class="inp rp-q" id="rp-q" data-f="rpq" value="${esc(RP.q)}" placeholder="Search tasks by ID or name…" autocomplete="off" role="combobox" aria-autocomplete="list" aria-controls="rp-l" aria-expanded="false" aria-label="Task to relate"
     oninput="RP.q=this.value;RP.i=0;RP.open=true;rpList()" onfocus="RP.open=true;rpList()" onblur="RP.open=false;rpList()" onkeydown="rpKey(event,'${t.id}')"></div>
   <div id="rp-l" class="rp-l" role="listbox" aria-label="Matching tasks"></div></div>
  <div class="sec"><h2 class="sec-h">Time log ${t.time.length?`<span class="muted small">${t.time.length} entr${t.time.length>1?'ies':'y'} · <b data-tick="task:${t.id}">${fmtDur(ms)}</b></span>`:''}</h2>
   <table class="entries"><thead><tr><th>Date</th><th>Time</th><th>Duration</th><th>Note</th><th></th></tr></thead><tbody>${entRows||'<tr><td colspan="5" class="muted">No time tracked yet.</td></tr>'}</tbody></table>
   <div class="manual"><span class="muted small">Add time manually:</span><input type="date" id="me-d" aria-label="Date" value="${today()}"><input type="time" id="me-a" aria-label="From"><span>–</span><input type="time" id="me-b" aria-label="To"><input class="inp" id="me-n" aria-label="Note" placeholder="Note" style="flex:1;min-width:100px"><button class="btn" onclick="addManual('${t.id}')">Add</button></div>
  </div>
 </div>
 <section class="d-feed" aria-label="Comments and activity"><div class="tabs"><button aria-pressed="${S.tab==='comments'}" class="${S.tab==='comments'?'on':''}" onclick="S.tab='comments';renderDrawer()">Comments (${t.comments.length})</button><button aria-pressed="${S.tab==='activity'}" class="${S.tab==='activity'?'on':''}" onclick="S.tab='activity';renderDrawer()">Activity (${t.activity.length})</button></div>
  ${S.tab==='comments'?`<div>${comments}</div><div class="composer"><textarea id="cmt" data-f="cmt" rows="3" aria-label="New comment" placeholder="Write a comment… (Ctrl/⌘+Enter to send)" oninput="S.draft['${t.id}']=this.value" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter')addComment('${t.id}')">${esc(S.draft[t.id]||'')}</textarea><div class="row" style="justify-content:flex-end;margin-top:6px"><button class="btn primary" onclick="addComment('${t.id}')">Comment</button></div></div>`:`<div>${acts}</div>`}
 </section></div>${head}`;}
