/* ---------- settings ---------- */
function moveStatus(i,d){const a=S.statuses,j=i+d;[a[i],a[j]]=[a[j],a[i]];render();}
function addStatus(){const n=$('#ns-name').value.trim();if(!n)return flash('Enter a status name');S.statuses.push({id:nid('s'),name:n,color:$('#ns-color').value,done:false});render();flash('Status added');}
function delStatus(i){const s=S.statuses[i];if(S.statuses.length<2)return;if(S.confirm!=='st'+s.id){S.confirm='st'+s.id;renderSettings();return;}
 const fb=S.statuses.find(x=>x.id!==s.id);S.tasks.filter(t=>t.status===s.id).forEach(t=>{log(t,{type:'status',from:s.id,to:fb.id});t.status=fb.id;});
 S.statuses.splice(i,1);S.list.status=S.list.status.filter(x=>x!==s.id);eachState(x=>{if(Array.isArray(x.status))x.status=x.status.filter(y=>y!==s.id);});mapRuleVals('status',x=>x===s.id?null:x);savePrefs();S.confirm=null;render();}
function renameProject(i,v){v=v.trim();if(!v)return render();const o=S.projects[i];S.projects[i]=v;if(S.views[o]){S.views[v]=S.views[o];delete S.views[o];}S.tasks.forEach(t=>{if(t.project===o)t.project=v;});if(S.list.project===o){S.list.project=v;savePrefs();}eachState(x=>{if(x.project===o)x.project=v;});mapRuleVals('project',x=>x===o?v:x);savePrefs();render();}
function addProject(){const v=$('#np').value.trim();if(!v)return;S.projects.push(v);render();}
function renderSettings(){
 $('#content').innerHTML=`<div class="settings">
 <div class="card"><h3>Statuses</h3><div class="muted">Fully customisable. Order controls list grouping & sorting. “Closed” statuses count as completed in reports and hide when “Show closed” is off.</div>
  <table class="stbl"><thead><tr><th>Order</th><th>Color</th><th>Name</th><th>Closed?</th><th>Tasks</th><th></th></tr></thead><tbody>
  ${S.statuses.map((s,i)=>{const n=S.tasks.filter(t=>t.status===s.id).length;return `<tr><td><button class="icon" onclick="moveStatus(${i},-1)" ${i?'':'disabled'}>↑</button><button class="icon" onclick="moveStatus(${i},1)" ${i<S.statuses.length-1?'':'disabled'}>↓</button></td>
   <td><input type="color" value="${s.color}" onchange="S.statuses[${i}].color=this.value;render()"></td>
   <td><input class="inp" value="${esc(s.name)}" onchange="S.statuses[${i}].name=this.value.trim()||'Untitled';render()"></td>
   <td><input type="checkbox" ${s.done?'checked':''} onchange="S.statuses[${i}].done=this.checked;render()"></td>
   <td class="muted">${n}</td><td>${S.statuses.length>1?`<button class="btn sm ${S.confirm==='st'+s.id?'primary':'danger'}" onclick="delStatus(${i})">${S.confirm==='st'+s.id?(n?`Move ${n} task${n>1?'s':''} & delete`:'Confirm'):'Delete'}</button>`:''}</td></tr>`;}).join('')}</tbody></table>
  <div class="row"><input id="ns-name" class="inp" placeholder="New status, e.g. QA"><input type="color" id="ns-color" value="#9b59b6"><button class="btn primary" onclick="addStatus()">+ Add status</button></div></div>
 <div class="card"><h3>Appearance</h3><div class="muted" style="margin-bottom:10px">Saved for this browser, so each monitor/device can have its own.</div>
  <div class="row" style="margin-bottom:10px"><span style="width:90px">Theme</span><div class="seg2">${[['system','System'],['light','Light'],['dark','Dark']].map(([v,l])=>`<button class="${S.theme===v?'on':''}" onclick="setTheme('${v}')">${l}</button>`).join('')}</div></div>
  <div class="row"><span style="width:90px">Text size</span><div class="seg2">${[[1,'Compact'],[1.15,'Large'],[1.3,'Larger'],[1.45,'Huge']].map(([v,l])=>`<button class="${S.fs===v?'on':''}" onclick="setFS(${v})">${l}</button>`).join('')}</div></div></div>
 ${autoCard()}
 <div class="card"><h3>Saved views</h3><div class="muted" style="margin-bottom:8px">Views are saved filter, grouping, sort and layout sets, shown as tabs on Tasks and in the sidebar. Make one on Tasks with <b>+ View</b>.</div>
  ${svs().length?`<table class="stbl"><tbody>${svs().map(x=>{const arm=S.confirm==='sv'+x.id;return `<tr><td style="width:60%"><a class="lk" onclick="S.view='list';selectView('${x.id}')">${esc(x.name)}</a></td><td class="muted num">${(n=>n+' task'+(n===1?'':'s'))(countFor(x.state))}</td><td style="text-align:right"><button class="btn sm ${arm?'primary':'danger'}" onclick="armDelView('${x.id}')">${arm?'Confirm delete':'Delete'}</button></td></tr>`;}).join('')}</tbody></table>`:'<div class="muted">No saved views yet.</div>'}</div>
 <div class="card"><h3>Projects / Lists</h3><table class="stbl"><tbody>${S.projects.map((p,i)=>{const n=S.tasks.filter(t=>t.project===p).length;return `<tr><td style="width:60%"><input class="inp" style="width:100%" value="${esc(p)}" onchange="renameProject(${i},this.value)"></td><td class="muted">${n} tasks</td><td>${n?'':`<button class="btn sm danger" onclick="const gone=S.projects.splice(${i},1)[0];eachState(x=>{if(x.project===gone)x.project='';});mapRuleVals('project',x=>x===gone?null:x);cleanFilters();render()">Delete</button>`}</td></tr>`;}).join('')}</tbody></table>
  <div class="row"><input id="np" class="inp" placeholder="New project"><button class="btn primary" onclick="addProject()">+ Add project</button></div></div>
 <div class="card"><h3>Data & account</h3><div class="muted" style="margin-bottom:8px">Signed in as <b>${esc(SY.user?SY.user.email:'')}</b>. Everything saves automatically to your Supabase database.</div>
  <div class="row"><button class="btn" onclick="exportJSON()">${I.dl} Export JSON backup</button><button class="btn ${S.confirm==='all'?'primary':'danger'}" onclick="deleteAllTasks()">${S.confirm==='all'?'Click again to delete all '+S.tasks.length+' tasks':'Delete all tasks'}</button><button class="btn" onclick="signOut()">Sign out</button></div></div>
 <div class="card"><h3>Priorities</h3><div class="muted" style="margin-bottom:8px">ClickUp-style fixed set (can be made customisable like statuses if you want).</div><div class="row">${S.priorities.map(p=>`<span class="chip prc" style="--c:${p.color}">⚑ ${p.name}</span>`).join('')}</div></div>
 </div>`;}

/* ---------- automations settings ---------- */
const stOpts=(v,any)=>(any?`<option value="" ${v?'':'selected'}>${any}</option>`:(hasSt(v)?'':`<option value="" selected disabled>Pick a status</option>`))+S.statuses.map(x=>`<option value="${x.id}" ${x.id===v?'selected':''}>${esc(x.name)}</option>`).join('');
function ruleRow(r,i,n){const enter=r.when==='enter';
 const sel=(k,html,lbl)=>`<select class="inp" aria-label="${lbl}" onchange="setRule(${i},'${k}',this.value)">${html}</select>`;
 const cond=enter?sel('from',stOpts(r.from),'Status the task moves to'):`<span>and the task is in</span>${sel('from',stOpts(r.from,'any status'),'Only when the task is in')}`;
 const act=enter?sel('to',RULE_ACT.map(([k,l])=>`<option value="${k}" ${k===r.to?'selected':''}>${l}</option>`).join(''),'Then'):`<span>move it to</span>${sel('to',stOpts(r.to),'Move the task to')}`;
 return `<tr class="${r.on?'':'off'}"><td><input type="checkbox" ${r.on?'checked':''} onchange="setRule(${i},'on',this.checked)" aria-label="Rule ${i+1} on"></td>
  <td><div class="rule-s"><span class="rk">When</span>${sel('when',RULE_EV.map(([k,l])=>`<option value="${k}" ${k===r.when?'selected':''}>${l}</option>`).join(''),'When')}${cond}<span class="rk">then</span>${act}</div></td>
  <td class="nowrap"><button class="icon" aria-label="Move rule up" onclick="moveRule(${i},-1)" ${i?'':'disabled'}>↑</button><button class="icon" aria-label="Move rule down" onclick="moveRule(${i},1)" ${i<n-1?'':'disabled'}>↓</button></td>
  <td><button class="btn sm danger" onclick="delRule(${i})">Delete</button></td></tr>`;}
function autoCard(){const A=S.auto,rs=ruleList();
 return `<div class="card"><h3>Automations</h3>
  <div class="muted">Rules move a task between statuses when its timer changes, or run the timer when a task changes status. Only one timer runs at a time. When several rules match, the first one in the list runs; a change made by a rule doesn't set off other rules.</div>
  ${rs.length?`<table class="stbl rules"><tbody>${rs.map((r,i)=>ruleRow(r,i,rs.length)).join('')}</tbody></table>`:'<div class="muted" style="margin:10px 0">No rules yet. Timers and statuses stay independent.</div>'}
  <div class="row"><button class="btn" onclick="addRule()">+ Add rule</button></div>
  <details class="rule-help"><summary>What can rules do?</summary><ul>
   <li><b>The timer starts or resumes</b>: move the task to a status, e.g. To Do → In Progress.</li>
   <li><b>The timer is paused</b>: move the task to a status, e.g. In Progress → Paused.</li>
   <li><b>The timer is stopped</b> (Stop button): move the task to a status, e.g. → In Review.</li>
   <li><b>You start a timer on another task</b>: the running timer stops; move that task to a status, e.g. → Paused.</li>
   <li><b>The daily stop ends the timer</b>: move the task to a status, e.g. → Paused.</li>
   <li><b>The task moves to</b> a status: start, pause or stop its timer, e.g. moving to In Progress starts it.</li>
   <li>Moving a task to a closed status (like Done) always stops its timer.</li></ul></details>
  <div class="row stop-row"><label class="chk"><input type="checkbox" ${A.stopOn?'checked':''} onchange="S.auto.stopOn=this.checked;render()">Stop the timer every day at</label>
   <input type="time" class="inp" aria-label="Daily stop time" value="${A.stopAt||'19:00'}" ${A.stopOn?'':'disabled'} onchange="S.auto.stopAt=this.value||'19:00';scheduleSave()">
   <span class="muted">Logged time ends at that hour, even if WorkTrack was closed.</span></div></div>`;}
function setRule(i,k,v){const r=ruleList()[i];if(!r)return;
 if(k==='when'){const was=r.when==='enter',is=v==='enter';r.when=v;if(was!==is){r.from=is?'':r.from;r.to=is?'start':'';}if(!is&&was)r.from='';}
 else r[k]=v;render();}
function addRule(){if(!Array.isArray(S.auto.rules))S.auto.rules=[];S.auto.rules.push({id:uuid().slice(0,8),on:true,when:'start',from:'',to:''});render();}
function moveRule(i,d){const a=ruleList(),j=i+d;if(j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];render();}
function delRule(i){ruleList().splice(i,1);render();}
/* one-time upgrade of settings saved by older versions: per-task timer map -> one timer, legacy auto -> rules, daily stop off */
function migrate(s){const msgs=[];if(!s)return msgs;
 const raw=s.timer;
 if(raw&&raw.running&&typeof raw.running==='object'){const run=Object.entries(raw.running).map(([k,v])=>[k,+v]).filter(([k,v])=>task(k)&&v>0).sort((a,b)=>b[1]-a[1]);
  S.timer={taskId:null,running:false,segStart:null,session:0};
  run.slice(1).forEach(([k,v])=>{S.timer={taskId:k,running:true,segStart:v,session:0};_stop();});
  if(run[0])S.timer={taskId:run[0][0],running:true,segStart:run[0][1],session:0};
  if(run.length>1)msgs.push(`Only one timer runs now: kept ${run[0][0]}, logged and stopped ${run.slice(1).map(x=>x[0]).join(', ')}`);}
 S.statuses.forEach(x=>{delete x.timer;});
 const au=s.auto||{};
 if(!Array.isArray(au.rules)){const pz=(S.statuses.find(x=>/^paused$/i.test(x.name))||{}).id,ip=hasSt(au.to)?au.to:'s2',rules=[];
  if(hasSt(au.from)&&hasSt(au.to))rules.push({id:'r1',on:au.on!==false,when:'start',from:au.from,to:au.to});
  if(pz){if(hasSt(ip))rules.push({id:'r4',on:false,when:'start',from:pz,to:ip});rules.push({id:'r2',on:false,when:'pause',from:hasSt(ip)?ip:'',to:hasSt(au.pauseTo)?au.pauseTo:pz});rules.push({id:'r3',on:false,when:'daily',from:'',to:hasSt(au.stopTo)?au.stopTo:pz});}
  S.auto.rules=rules;S.auto.stopOn=false;}
 ['pauseTo','stopTo'].forEach(k=>delete S.auto[k]);
 return msgs;}
