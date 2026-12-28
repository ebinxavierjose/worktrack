/* ---------- quick switcher (Cmd/Ctrl+K): find a task and start its timer, or run an action ---------- */
const QK={q:'',i:0,ret:null};
const qkReady=()=>SY.user&&$('#auth').style.display!=='grid';
function qkOpen(){if(!qkReady())return;const el=$('#qk');if(!el.hidden){$('#qk-q').focus();return;}
 QK.q='';QK.i=0;QK.ret=document.activeElement;if(DP)closeDP();
 el.innerHTML=`<div class="qk-bg" onclick="qkClose()"></div><div class="qk-box" role="dialog" aria-modal="true" aria-label="Find a task">
  <div class="qk-in">${I.search}<input id="qk-q" autocomplete="off" spellcheck="false" placeholder="Find a task by ID, title, tag or link. Type > for actions" role="combobox" aria-expanded="true" aria-controls="qk-l" aria-autocomplete="list" oninput="QK.q=this.value;QK.i=0;qkList()" onkeydown="qkKey(event)"><kbd>esc</kbd></div>
  <div id="qk-l" class="qk-l" role="listbox" aria-label="Results"></div>
  <div class="qk-foot"><span><kbd>↑</kbd><kbd>↓</kbd> choose</span><span><kbd>↵</kbd> start timer</span><span><kbd>⇧</kbd><kbd>↵</kbd> open task</span><span class="qk-sp"></span><span><kbd>&gt;</kbd> actions</span></div></div>`;
 el.hidden=false;qkList();$('#qk-q').focus();}
function qkClose(){const el=$('#qk');if(el.hidden)return;el.hidden=true;el.innerHTML='';const r=QK.ret;QK.ret=null;if(r&&document.contains(r))r.focus();}
const dayMs=t=>{const a=sod(now());return msIn(t,a,a+DAY);};
function qkActions(){const tm=S.timer,cur=tm.taskId&&task(tm.taskId),A=[];
 if(cur&&tm.running)A.push({ic:I.pause,l:'Pause the timer',s:cur.id,run:()=>pauseTimer()});
 if(cur&&!tm.running)A.push({ic:I.play,l:'Resume the timer',s:cur.id,run:()=>resumeTimer()});
 if(cur)A.push({ic:I.stop,l:'Stop the timer',s:cur.id,run:()=>stopTimer()});
 A.push({ic:I.plus,l:'New task',run:()=>{if(S.view!=='list'){S.view='list';render();}newTask();}},
  {ic:I.tasks,l:'Go to Tasks',run:()=>go('list')},...svs().map(x=>({ic:I.flt,l:'Open view: '+x.name,run:()=>{S.view='list';selectView(x.id);}})),{ic:I.chart,l:'Go to Reports',run:()=>go('reports')},{ic:I.gear,l:'Go to Settings',run:()=>go('settings')},{ic:I.bell,l:'Go to Reminders',run:()=>go('reminders')},{ic:I.bell,l:'New reminder',run:()=>remNew()},
  {ic:curTheme()==='dark'?I.sun:I.moon,l:curTheme()==='dark'?'Switch to light mode':'Switch to dark mode',run:()=>quickTheme()});
 return A;}
// Results as [{h:section}, {t:task} | {a:action}, ...]. Empty query: the timer's task, recently tracked, recently updated, then timer actions.
function qkItems(){const raw=QK.q.trim().toLowerCase(),out=[];
 if(raw.startsWith('>')){const w=raw.slice(1).trim(),A=qkActions().filter(a=>!w||a.l.toLowerCase().includes(w));
  if(A.length)out.push({h:'Actions'},...A.map(a=>({a})));return out;}
 if(!raw){const tm=S.timer,seen=new Set(),pick=[],cur=tm.taskId&&task(tm.taskId);
  if(cur){pick.push(cur);seen.add(cur.id);}
  const last=t=>entries(t).reduce((m,e)=>Math.max(m,e.end),0);
  S.tasks.filter(t=>!isDone(t)&&!seen.has(t.id)).map(t=>[t,last(t)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,5).forEach(([t])=>{pick.push(t);seen.add(t.id);});
  if(pick.length<6)S.tasks.filter(t=>!isDone(t)&&!seen.has(t.id)).sort((a,b)=>b.updated-a.updated).slice(0,6-pick.length).forEach(t=>pick.push(t));
  if(pick.length)out.push({h:'Recent'},...pick.map(t=>({t})));
  const A=qkActions().filter(a=>a.s);if(A.length)out.push({h:'Timer'},...A.map(a=>({a})));return out;}
 const words=raw.split(/\s+/),score=t=>{const id=t.id.toLowerCase(),ti=t.title.toLowerCase(),hay=id+' '+ti+' '+t.tags.join(' ').toLowerCase()+' '+(t.url||'').toLowerCase();
  if(!words.every(w=>hay.includes(w)))return -1;
  let s=id===raw||id==='cu-'+raw?100:id.endsWith(raw)?60:ti.startsWith(raw)?40:ti.includes(raw)?25:10;return s-(isDone(t)?50:0);};
 const hits=S.tasks.map(t=>[t,score(t)]).filter(x=>x[1]>=-40&&x[1]!==-1).sort((a,b)=>b[1]-a[1]||b[0].updated-a[0].updated).slice(0,8);
 if(hits.length)out.push({h:'Tasks'},...hits.map(([t])=>({t})));
 const A=qkActions().filter(a=>words.every(w=>a.l.toLowerCase().includes(w)));if(A.length)out.push({h:'Actions'},...A.map(a=>({a})));
 return out;}
function qkMark(s){const w=QK.q.trim().split(/\s+/)[0];if(!w||w.startsWith('>'))return esc(s);const i=s.toLowerCase().indexOf(w.toLowerCase());
 return i<0?esc(s):esc(s.slice(0,i))+'<mark>'+esc(s.slice(i,i+w.length))+'</mark>'+esc(s.slice(i+w.length));}
function qkList(){const el=$('#qk-l');if(!el)return;const items=qkItems(),sel=items.filter(x=>!x.h);QK.i=Math.max(0,Math.min(QK.i,sel.length-1));let n=-1;
 el.innerHTML=sel.length?items.map(x=>{if(x.h)return `<div class="qk-h" role="presentation">${x.h}</div>`;n++;const on=n===QK.i,k=n;
  const attrs=`role="option" id="qk-o${k}" aria-selected="${on}" class="qk-o ${on?'on':''}" onmousedown="event.preventDefault();qkRun(${k},event.shiftKey)" onmousemove="if(QK.i!==${k}){QK.i=${k};qkList();}"`;
  if(x.a)return `<div ${attrs}><span class="qk-ic">${x.a.ic}</span><span class="qk-t">${qkMark(x.a.l)}</span><span class="qk-m">${x.a.s||''}</span></div>`;
  const t=x.t,s=st(t.status),tm=S.timer,live=tm.taskId===t.id,d=dayMs(t);
  return `<div ${attrs}><span class="tid">${qkMark(t.id)}</span><span class="qk-t ${isDone(t)?'done':''}">${t.parentId?`<span class="qk-par">${esc(t.parentId)} ›</span>`:''}${qkMark(t.title)}</span>
   <span class="qk-m">${live?`<span class="qk-live ${tm.running?'run':''}">${tm.running?'Tracking':'Paused'}</span>`:''}<span class="qk-st"><span class="sq" style="background:${s.color}"></span>${esc(s.name)}</span>${d>=60000?`<span class="qk-d">${fmtDur(d)} today</span>`:''}</span></div>`;}).join('')
  :`<div class="qk-e">${QK.q.trim().startsWith('>')?'No actions match.':`No tasks match “${esc(QK.q.trim())}”. Try an ID like 412, or type &gt; for actions.`}</div>`;
 const inp=$('#qk-q');if(inp)inp.setAttribute('aria-activedescendant',sel.length?'qk-o'+QK.i:'');
 const o=$('#qk-o'+QK.i);if(o)o.scrollIntoView({block:'nearest'});}
function qkKey(e){const n=qkItems().filter(x=>!x.h).length;
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();if(QK.q){QK.q='';e.target.value='';QK.i=0;qkList();}else qkClose();return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){e.preventDefault();if(n)QK.i=(QK.i+(e.key==='ArrowDown'?1:-1)+n)%n;qkList();return;}
 if(e.key==='Enter'){e.preventDefault();qkRun(QK.i,e.shiftKey);return;}
 if(e.key==='Tab'){e.preventDefault();}}
function qkRun(k,open){const x=qkItems().filter(y=>!y.h)[k];if(!x)return;qkClose();
 if(x.a)return x.a.run();const t=x.t;
 if(open)return openTask(t.id);
 const tm=S.timer;if(tm.taskId===t.id&&tm.running)return flash(`Already tracking ${t.id}`);
 if(isDone(t))flash(`${t.id} is closed. Starting its timer anyway.`);startTimer(t.id);}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.querySelector('.app.sbm')){sbMenu(false);return;}const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)||document.activeElement.isContentEditable;
 if((e.metaKey||e.ctrlKey)&&!e.altKey&&!e.shiftKey&&(e.key==='k'||e.key==='K')){if(qkReady()){e.preventDefault();$('#qk').hidden?qkOpen():qkClose();}return;}
 if(!$('#qk').hidden)return;
 if(e.key==='Escape'){if(RMP){closeRP();return;}if(DP){closeDP(true);return;}if(S.open&&typing&&document.activeElement.closest('#drawer')){document.activeElement.blur();$('#drawer').focus({preventScroll:true});return;}if(S.open&&!typing)closeTask();return;}
 /* Ctrl/⌘+Enter in the task panel: save (blur commits the field) and close; with Shift, start another task. The comment box keeps it for sending. */
 if((e.metaKey||e.ctrlKey)&&e.key==='Enter'&&!e.altKey&&S.open&&!DP&&!RMP){const ae=document.activeElement;
  if(ae&&ae!==document.body&&!ae.closest('#drawer'))return;if(ae&&ae.closest('.composer,.cmt'))return;
  e.preventDefault();if(ae&&ae!==document.body&&ae.id!=='drawer')ae.blur();closeTask();if(e.shiftKey&&SY.user)newTask();return;}
 if(document.activeElement.closest('#dp,#rp'))return;
 if((e.key==='t'||e.key==='T')&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&S.view==='list'&&SY.user&&$('#auth').style.display!=='grid'){e.preventDefault();newTask();}
 if((e.key==='r'||e.key==='R')&&!typing&&!e.ctrlKey&&!e.metaKey&&!e.altKey&&SY.user&&$('#auth').style.display!=='grid'){e.preventDefault();remNew();}});
