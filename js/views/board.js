/* ---------- board view ---------- */
const boardGroup=()=>S.list.group==='none'?'status':S.list.group;
const KMAX=60;
function setLayout(v){S.list.layout=v;S.editTitle=null;savePrefs();renderMain();}
// Columns shown on the board: one per status / priority / project, minus the ones the toolbar filters hide.
function boardCols(){const L=S.list,g=boardGroup();
 if(g==='priority')return [...S.priorities].sort((a,b)=>b.rank-a.rank).filter(p=>!L.priority.length||L.priority.includes(p.id)).map(p=>({k:p.id,n:p.name,c:p.color,set:{priority:p.id}}));
 if(g==='project'){const ps=[...S.projects];S.tasks.forEach(t=>{if(t.project&&!ps.includes(t.project))ps.push(t.project);});
  return ps.filter(p=>!L.project||p===L.project).map(p=>({k:p,n:p,c:'#5b6371',set:{project:p}}));}
 return S.statuses.filter(s=>(!L.status.length||L.status.includes(s.id))&&(L.showDone||!s.done)).map(s=>({k:s.id,n:s.name,c:s.color,set:{status:s.id}}));}
const cardCol=t=>{const g=boardGroup();return g==='priority'?t.priority:g==='project'?t.project:t.status;};
function cardHTML(t,o={}){const s=st(t.status),p=pr(t.priority),g=boardGroup(),tm=S.timer,mine=tm.taskId===t.id,ks=kids(t),nested=S.list.subMode==='nested';
 const roll=nested&&!t.parentId&&ks.length,ms=roll?rollMs(t):taskMs(t),td=today(),dn=s.done,kidRun=roll&&tm.running&&ks.some(k=>k.id===tm.taskId);
 const kd=ks.filter(isDone).length,par=!nested&&t.parentId?parentOf(t):null;
 const meta=[blkTag(t),
  g!=='priority'&&t.priority!=='none'?`<span class="pf" style="--c:${p.color}" title="${p.name} priority">${I.flag}${p.name}</span>`:'',
  t.due?`<span class="${!dn&&t.due<td?'overdue':!dn&&t.due===td?'duetoday':''}" title="Due ${fmtDate(t.due)}">${I.cal}${fmtDate(t.due)}</span>`:'',
  ks.length?`<span class="${kd===ks.length?'sd':''}" title="${kd} of ${ks.length} subtasks closed">${I.sub}${kd}/${ks.length}</span>`:'',
  t.comments.length?`<span title="${t.comments.length} comment${t.comments.length>1?'s':''}">${I.cmt}${t.comments.length}</span>`:'',
  bellTag(t),
  ms?`<span class="${(mine&&tm.running)||kidRun?'live':''}" title="Tracked${roll?', including subtasks':''}">${I.clock}<span data-tick="${roll?'roll':'task'}:${t.id}">${fmtDur(ms)}</span></span>`:''].join('');
 const tags=t.tags.length?`<div class="kc-tags">${t.tags.slice(0,3).map(x=>`<span class="tag">${esc(x)}</span>`).join('')}${t.tags.length>3?`<span class="tag">+${t.tags.length-3}</span>`:''}</div>`:'';
 return `<article class="kc ${S.open===t.id?'sel':''} ${mine?(S.timer.running?'tracking':'tracking paused'):''} ${o.ctx?'ctx':''}" tabindex="0" draggable="true" data-id="${t.id}" aria-label="${esc(t.id+' '+t.title)}"
  title="Open · drag to another column, or Shift+←/→, to move" onclick="if(!event.target.closest('button'))openTask('${t.id}')" onkeydown="kKey(event,'${t.id}')" ondragstart="kDragStart(event,'${t.id}')" ondragend="kDragEnd(event)">
  <div class="kc-top"><span class="tid">${t.id}</span>${g!=='status'?`<span class="badge" style="--c:${s.color}">${esc(s.name)}</span>`:''}${timerBtn(t)}</div>
  <div class="kc-t ${dn?'done':''}">${esc(t.title)}</div>${par?`<div class="kc-par" title="Subtask of ${esc(par.id)}">↳ ${esc(par.title)}</div>`:''}${tags}<div class="kc-m">${meta}</div></article>`;}
function renderBoard(){const L=S.list,g=boardGroup(),match=filtered(),nested=L.subMode==='nested',mset=new Set(match.map(t=>t.id));
 if(!S.tasks.length){$('#listBody').innerHTML=`<div class="empty"><div style="font-size:1.15em;font-weight:600;color:var(--txt);margin-bottom:6px">Your workspace is empty</div>Create your first task, or load sample data to explore (you can delete it later in Settings).<div class="row" style="justify-content:center;margin-top:14px"><button class="btn primary" onclick="newTask()">+ New task</button><button class="btn" onclick="loadDemo()">Load sample data</button></div></div>`;return;}
 let arr=match;if(nested){const ids=new Set(match.map(t=>t.parentId||t.id));arr=sortArr(S.tasks.filter(t=>ids.has(t.id)));}
 const old=$('#listBody .board'),sx=old?old.scrollLeft:0,sy={};if(old)old.querySelectorAll('.kcol[data-i]').forEach(c=>{const b=c.querySelector('.kcol-b');if(b)sy[c.dataset.k]=b.scrollTop;});
 const cols=boardCols(),filt=L.q||L.status.length||L.priority.length||L.project||L.tag||L.due;
 const html=cols.map((c,i)=>{const items=arr.filter(t=>cardCol(t)===c.k),ck=g+':'+c.k,tr=items.reduce((s,t)=>s+(nested?rollMs(t):taskMs(t)),0);
  const pill=`<span class="g-pill" style="--c:${c.c}">${esc(c.n)}</span><span class="kn">${items.length}</span>`;
  const dnd=`data-i="${i}" data-k="${esc(c.k)}" ondragover="kOver(event)" ondragleave="kLeave(event)" ondrop="kDrop(event,${i})"`;
  if(L.kcol[ck])return `<section class="kcol col" style="--c:${c.c}" ${dnd} title="Expand ${esc(c.n)}" onclick="toggleKCol(${i})"><div class="kcol-h"><button class="icon" aria-label="Expand ${esc(c.n)} column">${I.chev}</button><div class="kv">${pill}</div></div></section>`;
  const more=!L.kmore[ck]&&items.length>KMAX,shown=more?items.slice(0,KMAX):items;
  return `<section class="kcol" style="--c:${c.c}" ${dnd}><header class="kcol-h">${pill}<span class="kt" title="Time tracked on these tasks">${tr?fmtDur(tr):''}</span><button class="icon" title="Collapse column" aria-label="Collapse ${esc(c.n)} column" onclick="toggleKCol(${i})">${I.chev}</button></header>
  <div class="kcol-b">${shown.map(t=>cardHTML(t,{ctx:nested&&!mset.has(t.id)})).join('')||`<div class="kempty">${filt?'No matching tasks':'Drop a card here'}</div>`}${more?`<button class="kmore" onclick="kShowAll(${i})">Show all ${items.length}</button>`:''}
  <button class="kadd" onclick="newTask(boardCols()[${i}].set)">${I.plus} New task</button></div></section>`;}).join('');
 $('#listBody').innerHTML=`<div class="count">Showing ${match.length} of ${S.tasks.length} tasks${nested?' · subtasks roll up into their parent card':''} · drag a card to another column to change its ${g}</div><div class="board">${html}</div>`;
 const nb=$('#listBody .board');nb.scrollLeft=sx;nb.querySelectorAll('.kcol[data-i]').forEach(c=>{const b=c.querySelector('.kcol-b');if(b&&sy[c.dataset.k])b.scrollTop=sy[c.dataset.k];});}
function toggleKCol(i){const ck=boardGroup()+':'+boardCols()[i].k;if(S.list.kcol[ck])delete S.list.kcol[ck];else S.list.kcol[ck]=1;savePrefs();renderBoard();}
function kShowAll(i){S.list.kmore[boardGroup()+':'+boardCols()[i].k]=1;renderBoard();}
let KD=null;
function kDragStart(e,id){KD=id;e.dataTransfer.effectAllowed='move';try{e.dataTransfer.setData('text/plain',id);}catch(x){}e.currentTarget.classList.add('dragging');}
function kDragEnd(e){KD=null;e.currentTarget.classList.remove('dragging');document.querySelectorAll('.kcol.over').forEach(c=>c.classList.remove('over'));}
function kOver(e){if(!KD)return;e.preventDefault();e.dataTransfer.dropEffect='move';e.currentTarget.classList.add('over');}
function kLeave(e){if(!e.currentTarget.contains(e.relatedTarget))e.currentTarget.classList.remove('over');}
function kDrop(e,i){e.preventDefault();e.currentTarget.classList.remove('over');const id=KD;KD=null;if(id)moveCard(id,i);}
function moveCard(id,i){const t=task(id),c=boardCols()[i];if(!t||!c)return false;const [f,v]=Object.entries(c.set)[0];if(t[f]===v)return false;
 if(f==='project'&&t.parentId){flash('Subtasks follow their parent’s project. Move the parent instead.');return false;}
 setField(id,f,v);flash(`${id} moved to ${c.n}`);return true;}
function kKey(e,id){if(e.target!==e.currentTarget)return;const k=e.key;
 if(k==='Enter'||k===' '){e.preventDefault();openTask(id);return;}
 if(e.shiftKey&&(k==='ArrowLeft'||k==='ArrowRight')){e.preventDefault();const cols=boardCols(),i=cols.findIndex(c=>c.k===cardCol(task(id))),j=i+(k==='ArrowRight'?1:-1);
  if(j<0||j>=cols.length||!moveCard(id,j))return;
  setTimeout(()=>{const el=document.querySelector(`.kc[data-id="${id}"]`);if(el){el.focus({preventScroll:true});el.scrollIntoView({block:'nearest',inline:'nearest'});}},40);return;}
 if(k==='ArrowDown'||k==='ArrowUp'){e.preventDefault();let s=e.currentTarget;do{s=k==='ArrowDown'?s.nextElementSibling:s.previousElementSibling;}while(s&&!s.classList.contains('kc'));if(s)s.focus();}}
