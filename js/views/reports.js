/* ---------- reports ---------- */
let lastEvs=[];
function range(){const R=S.report,t0=sod(now());
 switch(R.preset){case 'today':return [t0,t0+DAY];case 'yesterday':return [t0-DAY,t0];
  case 'week':{const dow=(new Date(t0).getDay()+6)%7;return [t0-dow*DAY,t0+DAY];}
  case 'lastweek':{const dow=(new Date(t0).getDay()+6)%7,s=t0-dow*DAY;return [s-7*DAY,s];}
  case 'month':{const d=new Date(t0);d.setDate(1);return [d.getTime(),t0+DAY];}
  case '30d':return [t0-29*DAY,t0+DAY];
  case 'custom':if(R.from&&R.to)return [new Date(R.from+'T00:00').getTime(),new Date(R.to+'T00:00').getTime()+DAY];
  default:return [t0-6*DAY,t0+DAY];}}
function matchEv(e){const T=S.report.types;
 if(e.type==='status')return T.status&&(!S.report.toStatus.length||S.report.toStatus.includes(e.to));
 return !!T[e.type];}
function repPreset(k){const R=S.report,T=R.types;Object.keys(T).forEach(x=>T[x]=false);R.toStatus=[];
 if(k==='completed'){T.status=true;R.toStatus=S.statuses.filter(s=>s.done).map(s=>s.id);}
 if(k==='all')Object.keys(T).forEach(x=>T[x]=true);
 if(k==='comments'){T.comment_add=T.comment_edit=T.comment_delete=true;}
 if(k==='status')T.status=true;
 if(k==='time')T.time=true;renderReports();}
function toggleTo(id){const a=S.report.toStatus,i=a.indexOf(id);i<0?a.push(id):a.splice(i,1);renderReports();}
function setRange(which,v){const R=S.report,[a,b]=range();if(R.preset!=='custom'){R.from=dstr(a);R.to=dstr(b-DAY);}R[which]=v;R.preset='custom';renderReports();}
const REP_PRESETS=[['completed','Completed work'],['all','Everything'],['status','Status moves'],['comments','Comments'],['time','Time logged']];
const REP_PERIODS=[['today','Today'],['yesterday','Yesterday'],['week','This week'],['lastweek','Last week'],['7d','Last 7 days'],['month','This month'],['30d','Last 30 days'],['custom','Custom range']];
// The quick preset that the current "count as work" settings equal, or 'custom'.
function repActive(){const R=S.report,T=R.types,on=Object.keys(T).filter(k=>T[k]).sort().join(),to=[...R.toStatus].sort().join(),done=S.statuses.filter(s=>s.done).map(s=>s.id).sort().join();
 if(to)return on==='status'&&to===done?'completed':'custom';
 if(on===Object.keys(T).sort().join())return 'all';
 if(on==='comment_add,comment_delete,comment_edit')return 'comments';
 return on==='status'?'status':on==='time'?'time':'custom';}
const addDays=(ts,n)=>{const d=new Date(ts);d.setDate(d.getDate()+n);return d.getTime();};
// Previous/next period: whole weeks and months step as such, other ranges by their own length. Never runs past today.
function repStep(d){const R=S.report,[a,b]=range(),unit=R.preset==='month'?'month':R.preset==='week'||R.preset==='lastweek'?'week':R.preset==='custom'?R.unit:'';let x,y;
 if(unit==='month'){const m=new Date(a);m.setDate(1);m.setMonth(m.getMonth()+d);x=m.getTime();const n=new Date(x);n.setMonth(n.getMonth()+1);y=n.getTime();}
 else if(unit==='week'){const dow=(new Date(a).getDay()+6)%7;x=addDays(a,-dow+7*d);y=addDays(x,7);}
 else{const n=Math.max(1,Math.round((b-a)/DAY));x=addDays(a,n*d);y=addDays(x,n);}
 const lim=sod(now())+DAY;if(y>lim)y=lim;if(x>=y)return;
 R.from=dstr(x);R.to=dstr(y-DAY);R.preset='custom';R.unit=unit;renderReports();}
function repPeriod(v){const R=S.report;if(v==='custom'){const [a,b]=range();R.from=dstr(a);R.to=dstr(b-DAY);}R.preset=v;R.unit='';renderReports();}
function repRangeLabel(a,b){const o={day:'numeric',month:'short'},y=new Date(b-1).getFullYear(),f=(t,yr)=>new Date(t).toLocaleDateString('en-GB',yr?{...o,year:'numeric'}:o);
 return b-a<=DAY?f(a,true):f(a,new Date(a).getFullYear()!==y)+' – '+f(b-1,true);}
function repToggle(id){S.report.expanded[id]=!S.report.expanded[id];renderReports();}
function renderReports(){const R=S.report,[a,b]=range();
 const evs=[];S.tasks.forEach(t=>t.activity.forEach(e=>{if(e.at>=a&&e.at<b&&matchEv(e))evs.push(Object.assign({task:t},e));}));
 evs.sort((x,y)=>y.at-x.at);lastEvs=evs;
 const groups=[],m={};evs.forEach(e=>{if(!m[e.task.id]){m[e.task.id]={t:e.task,evs:[]};groups.push(m[e.task.id]);}m[e.task.id].evs.push(e);});
 const totalMs=S.tasks.reduce((s,t)=>s+msIn(t,a,b),0);
 const completed=new Set(evs.filter(e=>e.type==='status'&&st(e.to).done).map(e=>e.task.id)).size;
 const ncom=evs.filter(e=>e.type.startsWith('comment')).length;
 const T=R.types,act=repActive(),showCust=R.cust==null?act==='custom':R.cust,t0=sod(now());
 const ck=(k,l)=>`<label class="chk"><input type="checkbox" ${T[k]?'checked':''} onchange="S.report.types.${k}=this.checked;renderReports()">${l}</label>`;
 // hours per day
 const allDays=[];for(let x=a;x<b;x=addDays(x,1))allDays.push({x,ms:S.tasks.reduce((s,t)=>s+msIn(t,x,addDays(x,1)),0)});
 const days=allDays.slice(-62),cut=allDays.length>days.length,worked=allDays.filter(d=>d.ms).length;
 const peakMs=Math.max(0,...days.map(d=>d.ms)),top=Math.max(1,Math.ceil(peakMs/HOUR/2)*2);
 // About one date label per 52px of plot width (the summary sits beside the chart above 900px).
 const cw=$('#content').clientWidth||900,plotW=Math.min(cw,1240)-(innerWidth>900?360:90),every=Math.ceil(days.length/Math.max(2,Math.min(12,Math.floor(plotW/52))));
 const peak=days.find(d=>d.ms===peakMs&&peakMs>0),dlbl=(x,o)=>new Date(x).toLocaleDateString('en-GB',o||{day:'numeric',month:'short'});
 const showV=days.length<=14;
 const chart=`<div class="rep-plot" role="img" aria-label="Hours tracked per day, ${esc(repRangeLabel(a,b))}. ${peak?'Most on '+dlbl(peak.x,{weekday:'long',day:'numeric',month:'long'})+', '+fmtDur(peakMs)+'.':'No time tracked.'}">
  <div class="rep-y num" aria-hidden="true"><span>${top}h</span><span>${top/2}h</span><span>0</span></div>
  <div class="rep-bars" aria-hidden="true">${days.map(d=>{const h=d.ms/HOUR/top*100;return `<div class="rep-b ${d.ms?'':'zero'} ${d.x===t0?'today':''}" style="--h:${h}%" title="${dlbl(d.x,{weekday:'short',day:'numeric',month:'short'})}: ${fmtDur(d.ms)}">${showV&&d.ms?`<span class="v num">${(d.ms/HOUR).toFixed(1)}</span>`:''}<i style="height:${h}%"></i></div>`;}).join('')}</div>
  <div class="rep-x" aria-hidden="true">${days.map((d,i)=>`<span class="${d.x===t0?'today':''}">${(days.length-1-i)%every===0?(days.length<=7?dlbl(d.x,{weekday:'short'}):dlbl(d.x)):''}</span>`).join('')}</div></div>`;
 const chips=g=>{const c={};g.evs.forEach(e=>c[e.type]=(c[e.type]||0)+1);const L={status:'status change',comment_add:'comment',comment_edit:'comment edit',comment_delete:'comment deleted',field:'field edit',time:'time log',created:'created'};
  const done=g.evs.some(e=>e.type==='status'&&st(e.to).done);
  return (done?`<span class="ch done">${I.check}Completed</span>`:'')+Object.entries(c).map(([k,n])=>`<span class="ch">${k==='created'?'Created':n+' '+L[k]+(n>1&&!k.endsWith('deleted')?'s':'')}</span>`).join('');};
 let body;
 if(!evs.length)body=`<div class="rep-empty"><b>Nothing counts as work in ${esc(repRangeLabel(a,b))}</b><span>Try a longer period, or count more kinds of activity.</span><div class="row">${act!=='all'?`<button class="btn sm" onclick="repPreset('all')">Count everything</button>`:''}${R.preset!=='30d'?`<button class="btn sm" onclick="repPeriod('30d')">Last 30 days</button>`:''}</div></div>`;
 else if(R.mode==='task')body=`<div class="tblwrap"><table class="tbl rep-tbl"><thead><tr><th class="c-tg"><span class="sr">Details</span></th><th>Task</th><th>Status now</th><th>What happened</th><th class="r">Time in range</th><th class="c-last">Last activity</th></tr></thead><tbody>
  ${groups.map(g=>{const s=st(g.t.status),open=!!R.expanded[g.t.id],ms=msIn(g.t,a,b);return `<tr onclick="repToggle('${g.t.id}')"><td class="c-tg"><button class="icon rep-tg" aria-expanded="${open}" aria-label="${open?'Hide':'Show'} ${g.evs.length} event${g.evs.length>1?'s':''} for ${g.t.id}" onclick="event.stopPropagation();repToggle('${g.t.id}')">${I.chev}</button></td>
   <td class="c-task"><span class="tid">${g.t.id}</span><a class="lk" href="#${g.t.id}" onclick="event.preventDefault();event.stopPropagation();openTask('${g.t.id}')">${esc(g.t.title)}</a><div class="meta">${esc(g.t.project||'No project')}${g.t.parentId?` · subtask of ${esc(parentOf(g.t).title)}`:''}</div></td>
   <td class="c-st"><span class="badge" style="--c:${s.color}">${esc(s.name)}</span></td><td class="c-what">${chips(g)}</td><td class="c-time num">${ms?fmtDur(ms):'<span class="muted">—</span>'}</td><td class="c-last">${fmtDT(g.evs[0].at)}</td></tr>
   ${open?`<tr class="det"><td></td><td colspan="5">${g.evs.map(e=>`<div class="act"><span class="ei ${e.type}"></span><div>${evText(e)}</div><span class="when">${fmtDT(e.at)}</span></div>`).join('')}</td></tr>`:''}`;}).join('')}</tbody></table></div>`;
 else{const byDay={};evs.forEach(e=>{const k=dstr(e.at);(byDay[k]=byDay[k]||[]).push(e);});
  body='<div class="rep-tl">'+Object.keys(byDay).map(k=>{const es=byDay[k];return `<div class="tl-day">${new Date(k+'T00:00').toLocaleDateString('en-GB',{weekday:'long',day:'numeric',month:'long'})}<span>${es.length} event${es.length>1?'s':''}</span></div>`+
   es.map(e=>`<div class="tl-ev"><span class="t">${hm(e.at)}</span><span class="ei ${e.type}"></span><div><a class="lk" href="#${e.task.id}" onclick="event.preventDefault();openTask('${e.task.id}')">${e.task.id} · ${esc(e.task.title)}</a> — ${evText(e)}</div></div>`).join('');}).join('')+'</div>';}
 const perDay=worked?totalMs/worked:0;
 $('#content').innerHTML=`<div class="rep">
 <div class="rep-bar">
  <div class="rep-presets" role="group" aria-label="What counts as work">${REP_PRESETS.map(([k,l])=>`<button class="rep-pre" aria-pressed="${act===k}" onclick="S.report.cust=null;repPreset('${k}')">${k==='completed'?I.check:''}${l}</button>`).join('')}
   <button class="rep-pre cust" aria-pressed="${act==='custom'}" aria-expanded="${showCust}" aria-controls="rep-cust" onclick="S.report.cust=!${showCust};renderReports()">${I.sliders}${act==='custom'?'Custom':'Customize'}</button></div>
  <div class="rep-period"><button class="rep-step" aria-label="Previous period" onclick="repStep(-1)">${I.chev}</button>
   <select aria-label="Period" onchange="repPeriod(this.value)">${REP_PERIODS.map(([v,l])=>`<option value="${v}" ${R.preset===v?'selected':''}>${l}</option>`).join('')}</select>
   <button class="rep-step nx" aria-label="Next period" onclick="repStep(1)" ${b>=t0+DAY?'disabled':''}>${I.chev}</button>
   ${R.preset==='custom'?`<input type="date" aria-label="From" value="${R.from}" max="${R.to}" onchange="setRange('from',this.value);S.report.unit=''"><span class="muted">–</span><input type="date" aria-label="To" value="${R.to}" min="${R.from}" onchange="setRange('to',this.value);S.report.unit=''">`:`<span class="rep-range num">${esc(repRangeLabel(a,b))}</span>`}</div>
 </div>
 ${showCust?`<div class="rep-cust" id="rep-cust">
  <fieldset><legend>Count as work</legend><div class="opts">${ck('status','Status changes')}${ck('comment_add','Comment added')}${ck('comment_edit','Comment edited')}${ck('comment_delete','Comment deleted')}${ck('field','Other field edits')}${ck('time','Time logged')}${ck('created','Task created')}</div></fieldset>
  <fieldset ${T.status?'':'disabled'}><legend>Only status changes into</legend><div class="opts">${S.statuses.map(s=>`<button class="chip ${R.toStatus.includes(s.id)?'on':''}" style="--c:${s.color}" aria-pressed="${R.toStatus.includes(s.id)}" ${T.status?'':'disabled'} onclick="toggleTo('${s.id}')"><span class="dot" style="background:${s.color}"></span>${esc(s.name)}</button>`).join('')}</div>
   <div class="hint">${!T.status?'Turn on Status changes to pick statuses.':R.toStatus.length?'Only moves into the selected statuses count.':'None selected: any status change counts.'}</div></fieldset></div>`:''}
 <section class="rep-sum" aria-label="Summary">
  <div class="rep-lead"><div><div class="rep-k">Time tracked, all tasks</div><div class="rep-big num">${fmtDur(totalMs)}</div>
   <div class="rep-sub">${worked?`${fmtDur(perDay)} a day over ${worked} day${worked>1?'s':''} worked`:'No time tracked in this period'}</div></div>
   <dl class="rep-stats"><div><dt>Tasks</dt><dd class="num">${groups.length}</dd></div><div><dt>Closed</dt><dd class="num">${completed}</dd></div><div><dt>Events</dt><dd class="num">${evs.length}</dd></div><div><dt>Comments</dt><dd class="num">${ncom}</dd></div></dl></div>
  <div class="rep-chart"><div class="rep-ch-h"><h3>Hours per day${cut?' <span class="muted" style="font-weight:400">(last 62 days)</span>':''}</h3><span class="rep-k">${peak?`Most on ${dlbl(peak.x,{weekday:'short',day:'numeric',month:'short'})}`:''}</span></div>${chart}</div>
 </section>
 <div class="rep-res-h"><h2>${groups.length} task${groups.length===1?'':'s'} <span>· ${evs.length} event${evs.length===1?'':'s'}</span></h2>
  <div class="seg2" role="group" aria-label="Layout"><button class="${R.mode==='task'?'on':''}" aria-pressed="${R.mode==='task'}" onclick="S.report.mode='task';renderReports()">By task</button><button class="${R.mode==='timeline'?'on':''}" aria-pressed="${R.mode==='timeline'}" onclick="S.report.mode='timeline';renderReports()">Timeline</button></div>
  <button class="btn" onclick="exportCSV()" ${evs.length?'':'disabled'}>${I.dl} Export CSV</button></div>
 ${body}</div>`;}
function exportCSV(){const strip=h=>{const d=document.createElement('div');d.innerHTML=h;return d.textContent;};
 const rows=[['Date','Time','Task ID','Task','Project','Event','Details']].concat(lastEvs.map(e=>[dstr(e.at),hm(e.at),e.task.id,e.task.title,e.task.project,e.type,strip(evText(e))]));
 const csv=rows.map(r=>r.map(v=>'"'+String(v).replace(/"/g,'""')+'"').join(',')).join('\n');
 const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv'}));a.download='work-report.csv';a.click();}
