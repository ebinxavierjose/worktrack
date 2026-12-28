/* ---------- sidebar & top bar ---------- */
function renderSidebar(){const v=S.view;setTimeout(()=>setSync(SY.status,SY.err));document.querySelector('.app').classList.toggle('sbc',S.sbc);$('#sb').onclick=e=>{if(e.target.closest('a'))sbMenu(false);};
 $('#sb').innerHTML=`<div class="brand"><span class="logo">${MARK}<i class="ld ${tmCls()}"></i></span><span class="lbl">WorkTrack</span><button class="sb-tg" title="Collapse / expand sidebar" onclick="toggleSB()">${S.sbc?'»':'«'}</button></div>
 <a class="${v==='list'?'on':''}" title="Tasks" onclick="toAllTasks();S.list.project='';noProjectRule();savePrefs();go('list')">${I.tasks}<span class="lbl">Tasks</span></a>
 <a class="${v==='reminders'?'on':''}" title="Reminders" onclick="go('reminders')">${I.bell}<span class="lbl">Reminders</span>${remDueCount()?`<span class="cnt due">${remDueCount()}</span>`:''}</a>
 <a class="${v==='reports'?'on':''}" title="Reports" onclick="go('reports')">${I.chart}<span class="lbl">Reports</span></a>
 <a class="${v==='settings'?'on':''}" title="Settings" onclick="go('settings')">${I.gear}<span class="lbl">Settings</span></a>
 <div class="sb-h">Projects</div>
 ${S.projects.map((p,i)=>`<a class="sub ${v==='list'&&!S.list.view&&S.list.project===p?'on':''}" onclick="goProject(${i})"><span class="dot"></span>${esc(p)}<span class="cnt">${S.tasks.filter(t=>t.project===p&&!isDone(t)).length}</span></a>`).join('')}
 ${svs().length?`<div class="sb-h">Views</div>${svs().map(x=>{const arm=S.confirm==='sv'+x.id;return `<a class="sub ${v==='list'&&S.list.view===x.id?'on':''}" onclick="S.view='list';selectView('${x.id}')">${I.flt}<span class="lbl">${esc(x.name)}</span><button class="sb-x ${arm?'warn':''}" title="${arm?'Click again to delete':'Delete view'}" aria-label="${arm?'Confirm delete view':'Delete view'} ${esc(x.name)}" onclick="event.stopPropagation();armDelView('${x.id}')">${arm?'Delete?':I.trash}</button><span class="cnt">${countFor(x.state)}</span></a>`;}).join('')}`:''}
 <div class="sb-foot"><div class="row" style="justify-content:space-between;gap:4px"><div id="sync"></div><button class="sb-tg" title="Switch to ${curTheme()==='dark'?'light':'dark'} mode" onclick="quickTheme()">${curTheme()==='dark'?I.sun:I.moon}</button></div><div class="ft" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(SY.user?SY.user.email:'')}</div><a class="ft" style="padding:4px 0;color:var(--acc2)" onclick="signOut()">Sign out</a></div>`;}
function renderTop(){updateTab();const tm=S.timer;let h;
 if(tm.taskId){const t=task(tm.taskId),s=st(t.status);
  h=`<div class="tbar ${tm.running?'run':'paused'}"><span class="pulse"></span>
   <div class="tb-task" onclick="openTask('${t.id}')"><div class="tb-l">${tm.running?'Tracking':'Paused'} · ${t.id}</div><div class="tb-t">${esc(t.title)}</div></div>
   <span class="badge" style="--c:${s.color}">${esc(s.name)}</span>
   <span class="tb-clock" data-tick="session">${fmtClock(sessionMs())}</span>
   ${tm.running?`<button class="btn" onclick="pauseTimer()">${I.pause} Pause</button>`:`<button class="btn primary go" onclick="resumeTimer()">${I.play} Resume</button>`}
   <button class="btn danger" onclick="stopTimer()">${I.stop} Stop</button>
   <button class="btn ghost" title="Switch to another task (${MOD}+K)" onclick="qkOpen()">Switch <kbd>${MOD}K</kbd></button></div>`;
 }else{
  h=`<div class="tbar idle"><button class="tb-find" onclick="qkOpen()" aria-haspopup="dialog">${I.search}<span>What are you working on? Find a task…</span><kbd>${MOD}K</kbd></button>
   <span class="tb-clock muted">00:00:00</span></div>`;}
 $('#top').innerHTML=`<button class="icon sb-menu" aria-label="Open menu" aria-expanded="false" aria-controls="sb" onclick="sbMenu(true)">${I.menu}</button><div class="crumb">${{list:'Tasks',reports:'Reports',settings:'Settings',reminders:'Reminders'}[S.view]}</div>${h}
 ${bellBtn()}<div class="today">Today: <b data-tick="today">${fmtDur(todayMs())}</b></div>`;}
