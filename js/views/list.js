/* ---------- list view ---------- */
function renderList(){const L=S.list,bd=L.layout==='board';
 $('#content').innerHTML=`<div class="vbar" id="vbar"></div><div class="toolbar">
  <label class="search-w">${I.search}<input class="search" placeholder="Search tasks, IDs, tags…" aria-label="Search tasks" value="${esc(L.q)}" oninput="S.list.q=this.value;savePrefs();renderListBody()"></label>
  <div class="fchips" id="fchips"></div>
  <span class="sp"></span>
  <label class="chk">Subtasks <select onchange="S.list.subMode=this.value;savePrefs();renderListBody()">${[['nested','Nested'],['flat','As separate rows']].map(([v,l])=>`<option value="${v}" ${L.subMode===v?'selected':''}>${l}</option>`).join('')}</select></label>
  <label class="chk">${bd?'Columns by':'Group by'} <select onchange="S.list.group=this.value;savePrefs();renderListBody()">${[['status','Status'],['priority','Priority'],['project','Project'],...(bd?[]:[['none','None']])].map(([v,l])=>`<option value="${v}" ${(bd?boardGroup():L.group)===v?'selected':''}>${l}</option>`).join('')}</select></label>
  ${bd?'':colsDD()}
  <button class="btn primary" onclick="newTask()" title="Shortcut: T">+ New task <kbd>T</kbd></button></div><div id="listBody"></div>`;
 renderFilterChips();renderListBody();}
function filtered(L=S.list,noSort){const q=(L.q||'').toLowerCase(),td=today(),wk=dstr(now()+7*DAY);
 const rules=(Array.isArray(L.rules)?L.rules:[]).filter(ruleOn),par=rules.some(r=>r.f==='level'&&r.op==='parent')?new Set(S.tasks.map(t=>t.parentId).filter(Boolean)):null;
 const arr=S.tasks.filter(t=>{
  if(q&&!(t.id+' '+t.title+' '+t.desc+' '+t.tags.join(' ')+' '+t.url).toLowerCase().includes(q))return false;
  if(L.status.length&&!L.status.includes(t.status))return false;
  if(L.priority.length&&!L.priority.includes(t.priority))return false;
  if(L.project&&t.project!==L.project)return false;
  if(L.tag&&!t.tags.includes(L.tag))return false;
  if(L.due==='today'&&t.due!==td)return false;
  if(L.due==='tilltoday'&&!(t.due&&t.due<=td))return false;
  if(L.due==='overdue'&&!(t.due&&t.due<td&&!isDone(t)))return false;
  if(L.due==='week'&&!(t.due&&t.due>=td&&t.due<=wk))return false;
  if(L.due==='none'&&t.due)return false;
  if(!L.showDone&&isDone(t))return false;
  for(const r of rules)if(!ruleMatch(t,r,L,par))return false;return true;});
 return noSort?arr:sortArr(arr);}
function sortArr(arr){const L=S.list,sorts=L.sorts.length?L.sorts:[{k:'updated',dir:-1}];
 const val=(t,k)=>{switch(k){case 'status':return S.statuses.findIndex(s=>s.id===t.status);case 'priority':return t.priority==='none'?null:-pr(t.priority).rank;
  case 'tracked':return L.subMode==='nested'?rollMs(t):taskMs(t);case 'start':case 'due':return t[k]||null;
  case 'title':case 'project':return (t[k]||'').toLowerCase();default:return t[k];}};
 return arr.sort((a,b)=>{for(const s of sorts){const x=val(a,s.k),y=val(b,s.k);if(x===y)continue;if(x==null)return 1;if(y==null)return -1;return (x>y?1:-1)*s.dir;}return idNum(a.id)-idNum(b.id);});}
function sortBy(k){if(Date.now()-rzEnded<250)return;const a=S.list.sorts,i=a.findIndex(s=>s.k===k);if(i<0)a.push({k,dir:1});else if(a[i].dir===1)a[i].dir=-1;else a.splice(i,1);savePrefs();renderListBody();}
function clearSort(){S.list.sorts=[];savePrefs();renderListBody();}
const COLS=[['title','Task'],['status','Status'],['priority','Priority'],['project','Project'],['start','Start'],['due','Due'],['tracked','Tracked'],['url','URL',1],['updated','Updated']];
const COLW={title:0,status:130,priority:105,project:150,start:90,due:90,tracked:95,url:55,updated:100};
const viewKey=()=>S.list.project||'__all';
function viewCfg(){return S.views[viewKey()]||S.views.__all;}
const visCols=()=>COLS.filter(c=>c[0]==='title'||!viewCfg().hidden.includes(c[0]));
const colW=k=>S.views.__widths[k]||(COLW[k]?Math.round(COLW[k]*S.fs):0);
function toggleCol(k,on){const key=viewKey();if(!S.views[key])S.views[key]={hidden:[...S.views.__all.hidden]};const h=S.views[key].hidden,i=h.indexOf(k);
 if(!on&&i<0)h.push(k);if(on&&i>=0)h.splice(i,1);$('#dd-cols').innerHTML='Columns'+(h.length?` <b>(${h.length} hidden)</b>`:'');scheduleSave();renderListBody();}
function resetCols(){const key=viewKey();if(key==='__all')S.views.__all.hidden=[];else delete S.views[key];S.views.__widths={};scheduleSave();renderList();}
function colsDD(){const vc=viewCfg(),key=viewKey();
 return `<details class="dd"><summary id="dd-cols">Columns${vc.hidden.length?` <b>(${vc.hidden.length} hidden)</b>`:''}</summary><div class="dd-menu" style="min-width:230px">
 <div class="muted small" style="padding:4px 8px 6px">Showing for <b>${key==='__all'?'All tasks':esc(key)}</b>${key!=='__all'&&!S.views[key]?' (using All tasks settings)':''}</div>
 ${COLS.filter(c=>c[0]!=='title').map(([k,l])=>`<label><input type="checkbox" ${vc.hidden.includes(k)?'':'checked'} onchange="toggleCol('${k}',this.checked)">${l}</label>`).join('')}
 <div style="border-top:1px solid var(--line);margin-top:6px;padding:6px 4px 0"><button class="btn sm" onclick="resetCols()">Reset columns & widths</button></div></div></details>`;}
let RZ=null,rzEnded=0;
function startRz(e,k){e.preventDefault();e.stopPropagation();const th=e.target.parentElement;RZ={k,x:e.clientX,w:th.getBoundingClientRect().width};document.body.classList.add('rzing');}
document.addEventListener('mousemove',e=>{if(!RZ)return;const w=Math.max(k2min(RZ.k),Math.round(RZ.w+e.clientX-RZ.x));RZ.cur=w;
 document.querySelectorAll(`col[data-c="${RZ.k}"]`).forEach(c=>c.style.width=w+'px');syncTblMin();});
document.addEventListener('mouseup',()=>{if(!RZ)return;if(RZ.cur){S.views.__widths[RZ.k]=RZ.cur;scheduleSave();}RZ=null;rzEnded=Date.now();document.body.classList.remove('rzing');});
const k2min=k=>k==='title'?160:k==='url'?40:60;
function rzReset(e,k){e.stopPropagation();delete S.views.__widths[k];scheduleSave();renderListBody();}
function syncTblMin(){const cols=visCols(),sum=40+cols.reduce((a,[k])=>a+(k===RZ?.k&&RZ.cur?RZ.cur:(colW(k)||320)),0);document.querySelectorAll('.tbl.list').forEach(t=>t.style.minWidth=sum+'px');}
function statusSelect(t){const s=st(t.status);return `<select class="pill" style="--c:${s.color}" onchange="setField('${t.id}','status',this.value)">${S.statuses.map(x=>`<option value="${x.id}" ${x.id===t.status?'selected':''}>${esc(x.name)}</option>`).join('')}</select>`;}
function prioritySelect(t){const p=pr(t.priority);return `<select class="prio" style="--c:${p.color}" onchange="setField('${t.id}','priority',this.value)">${S.priorities.map(x=>`<option value="${x.id}" ${x.id===t.priority?'selected':''}>⚑ ${x.name}</option>`).join('')}</select>`;}
function timerBtn(t){const tm=S.timer,mine=tm.taskId===t.id;
 if(mine&&tm.running)return `<button class="tbtn on" title="Pause timer" aria-label="Pause timer on ${t.id}" onclick="event.stopPropagation();pauseTimer()">${I.pause}</button>`;
 if(mine)return `<button class="tbtn paused" title="Resume timer" aria-label="Resume timer on ${t.id}" onclick="event.stopPropagation();resumeTimer()">${I.play}</button>`;
 return `<button class="tbtn" title="Start timer" aria-label="Start timer on ${t.id}" onclick="event.stopPropagation();startTimer('${t.id}')">${I.play}</button>`;}
function toggleCollapse(id){S.list.collapsed[id]=!S.list.collapsed[id];renderListBody();}
function rowHTML(t,o={},VC=visCols()){const s=st(t.status),tm=S.timer,ks=kids(t),roll=o.nested&&!t.parentId&&ks.length;
 const mine=tm.taskId===t.id,kidRun=roll&&ks.some(k=>k.id===tm.taskId)&&tm.running;
 const ms=roll?rollMs(t):taskMs(t);
 const caret=o.nested&&!t.parentId?(ks.length?`<button class="caret" onclick="event.stopPropagation();toggleCollapse('${t.id}')">${S.list.collapsed[t.id]?'▶':'▼'}</button>`:'<span class="caret-sp"></span>'):'';
 const subc=ks.length?`<span class="subc" title="Subtasks closed / total">⑂ ${ks.filter(isDone).length}/${ks.length}</span>`:'';
 const plbl=!o.nested&&t.parentId?`<span class="plbl">↳ ${esc(trunc(parentOf(t).title,30))}</span>`:'';
 const C={
  title:()=>`<td class="c-title ${o.sub?'subt':''}">${caret}<button class="openbtn first" title="Open task details" aria-label="Open ${t.id}" data-open="${t.id}" onclick="openTask('${t.id}')">${I.expand}</button><span class="sq" style="background:${s.color}"></span><span class="tid lnk" onclick="openTask('${t.id}')" title="Open task">${t.id}</span>${S.editTitle===t.id?`<input class="te" id="te-${t.id}" value="${esc(t.title)}" onkeydown="if(event.key==='Enter')this.blur();if(event.key==='Escape'){S.editTitle=null;renderListBody();}" onblur="commitTitle('${t.id}',this.value)">`:`<span class="ttl ed ${s.done?'done':''}" title="${esc(t.title)} — click to rename" onclick="editTitle(event,'${t.id}')">${esc(t.title)}</span>`}${subc}${plbl}${t.tags.map(g=>`<span class="tag">${esc(g)}</span>`).join('')}${t.comments.length?`<span class="cm">💬 ${t.comments.length}</span>`:''}${bellTag(t)}${blkTag(t)}<button class="openbtn delbtn ${S.confirm==='del'+t.id?'warn':''}" title="Delete task" onclick="delTask('${t.id}',event)">${S.confirm==='del'+t.id?`Delete${ks.length?` + ${ks.length} subtask${ks.length>1?'s':''}`:''}?`:I.trash}</button></td>`,
  status:()=>`<td>${statusSelect(t)}</td>`,
  priority:()=>`<td>${prioritySelect(t)}</td>`,
  project:()=>`<td class="muted">${esc(t.project)}</td>`,
  start:()=>`<td>${dateCell(t,'start')}</td>`,
  due:()=>`<td>${dateCell(t,'due')}</td>`,
  tracked:()=>`<td class="${(mine&&tm.running)||kidRun?'live':''}" data-tick="${roll?'roll':'task'}:${t.id}" title="${roll?`Own ${fmtDur(taskMs(t))} + subtasks`:''}">${ms?fmtDur(ms):'—'}</td>`,
  url:()=>`<td>${t.url?`<a class="urlic" href="${esc(t.url)}" target="_blank" rel="noopener" title="${esc(t.url)}">${I.link}</a>`:''}</td>`,
  updated:()=>`<td class="muted" title="${fmtDT(t.updated)}">${rel(t.updated)}</td>`};
 return `<tr class="${S.open===t.id?'sel':''} ${mine?(tm.running?'tracking':'tracking paused'):''} ${o.sub?'subrow':''} ${o.ctx?'ctx':''}"><td class="c-timer">${timerBtn(t)}</td>${VC.map(([k])=>C[k]()).join('')}</tr>`;}
function renderListBody(){if(!VB.edit)renderViewBar();if(S.list.layout==='board')return renderBoard();const L=S.list,match=filtered(),nested=L.subMode==='nested';let arr=match,mset=new Set(match.map(t=>t.id));
 if(nested){const ids=new Set();match.forEach(t=>ids.add(t.parentId||t.id));arr=sortArr(S.tasks.filter(t=>ids.has(t.id)));}
 const rows=(items,VC)=>items.map(t=>{if(!nested)return rowHTML(t,{},VC);
  const ks=sortArr(kids(t).filter(k=>mset.has(k.id)));
  return rowHTML(t,{nested:1,ctx:!mset.has(t.id)},VC)+(L.collapsed[t.id]?'':ks.map(k=>rowHTML(k,{nested:1,sub:1},VC)).join(''));}).join('');
 let g;
 if(L.group==='status')g=S.statuses.map(s=>({n:s.name,c:s.color,items:arr.filter(t=>t.status===s.id)}));
 else if(L.group==='priority')g=[...S.priorities].sort((a,b)=>b.rank-a.rank).map(p=>({n:p.name,c:p.color,items:arr.filter(t=>t.priority===p.id)}));
 else if(L.group==='project')g=S.projects.map(p=>({n:p,c:'#5b6371',items:arr.filter(t=>t.project===p)}));
 else g=[{n:'All tasks',c:'#5b6371',items:arr}];
 g=g.filter(x=>x.items.length);
 const VC=visCols();
 const cg=`<colgroup><col style="width:40px">${VC.map(([k])=>`<col data-c="${k}" style="${colW(k)?`width:${colW(k)}px`:''}">`).join('')}</colgroup>`;
 const minW=40+VC.reduce((a,[k])=>a+(colW(k)||320),0);
 const head=`<tr><th class="c-timer"></th>${VC.map(([k,l,ns])=>{const i=L.sorts.findIndex(s=>s.k===k),so=L.sorts[i];return `<th class="${ns?'':'sortable'} ${so?'sorted':''}" ${ns?'':`onclick="sortBy('${k}')" title="Click to sort · click again to reverse · third click removes"`}>${l}${so?` ${so.dir>0?'↑':'↓'}${L.sorts.length>1?`<span class="sortn">${i+1}</span>`:''}`:''}<span class="rz" title="Drag to resize · double-click to reset" onmousedown="startRz(event,'${k}')" onclick="event.stopPropagation()" ondblclick="rzReset(event,'${k}')"></span></th>`;}).join('')}</tr>`;
 const lbl=k=>COLS.find(c=>c[0]===k)[1];
 const sortTxt=L.sorts.length?`Sorted by ${L.sorts.map((s,i)=>`<b>${i+1}. ${lbl(s.k)} ${s.dir>0?'↑':'↓'}</b>`).join(', then ')} · <a class="lk" onclick="clearSort()">clear sort</a>`:'Click a column header to sort; click more headers to add 2nd/3rd-level sorts';
 const tot=x=>x.items.reduce((s,t)=>s+(nested?rollMs(t):taskMs(t)),0);
 $('#listBody').innerHTML=`<div class="count">Showing ${match.length} of ${S.tasks.length} tasks${nested?' · subtasks nested under their parent (greyed parents are shown for context)':''} · ${sortTxt}</div>`+
  (g.length?g.map(x=>`<div class="group"><div class="g-h"><span class="g-pill" style="--c:${x.c}">${esc(x.n)}</span><span class="muted">${x.items.length} task${x.items.length>1?'s':''} · ${fmtDur(tot(x))} tracked</span></div>
  <div class="tblwrap"><table class="tbl list" style="min-width:${minW}px">${cg}<thead>${head}</thead><tbody>${rows(x.items,VC)}</tbody></table></div></div>`).join('')
  :S.tasks.length?`<div class="empty">No tasks match these filters.</div>`:`<div class="empty"><div style="font-size:1.15em;font-weight:600;color:var(--txt);margin-bottom:6px">Your workspace is empty</div>Create your first task, or load sample data to explore (you can delete it later in Settings).<div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" onclick="newTask()">+ New task</button><button class="btn" onclick="loadDemo()">Load sample data</button></div></div>`);}
