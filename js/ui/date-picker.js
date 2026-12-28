/* ---------- date picker (ClickUp-style) ---------- */
let DP=null;
const wkShort=s=>new Date(s+'T00:00').toLocaleDateString('en-GB',{weekday:'short'});
function dpPresets(){const t0=sod(now()),d=new Date(t0).getDay(),D=n=>dstr(t0+n*DAY);
 const toSat=(6-d+7)%7,toMon=((1-d+7)%7)||7,wkend=d===0?0:toSat;
 return [['Today',D(0)],['Tomorrow',D(1)],['This weekend',D(wkend)],['Next week',D(toMon)],['Next weekend',D(wkend+7)],['2 weeks',D(14)],['4 weeks',D(28)]];}
/* keyboard: opening moves focus to the selected day; arrows move by day or week, Page Up/Down by month, Enter picks,
   Esc closes and Tab past the last control closes and moves on to the next field (focus goes back by selector, as the opener is rebuilt) */
function openDP(ev,id,which){ev.stopPropagation();const b=ev.currentTarget,r=b.getBoundingClientRect(),t=task(id),v=t[which]||t.start||t.due||today();
 const m=new Date(v+'T00:00');m.setDate(1);
 DP={id,which,month:m.getTime(),r,foc:t[which]||today(),ret:b.dataset.f?`#drawer [data-f="${b.dataset.f}"]`:`.dcell[data-dpk="${id}:${which}"]`};renderDP('day');}
function dpRet(){const s=DP&&DP.ret;return s&&document.querySelector(s);}
function closeDP(back){const b=back&&dpRet();DP=null;const el=$('#dp');el.style.display='none';el.innerHTML='';if(b)b.focus({preventScroll:true});return b;}
function dpMonth(n){const m=new Date(DP.month);m.setMonth(m.getMonth()+n);DP.month=m.getTime();renderDP();}
function dpToday(){const m=new Date(sod(now()));m.setDate(1);DP.month=m.getTime();DP.foc=today();renderDP();}
function dpTab(w,ev){ev&&ev.stopPropagation();DP.which=w;const v=task(DP.id)[w];if(v){DP.foc=v;const m=new Date(v+'T00:00');m.setDate(1);DP.month=m.getTime();}renderDP();}
function dpPick(v){const {id,which}=DP;setField(id,which,v);DP.foc=v;
 if(which==='start'){DP.which='due';const d=task(id).due;if(d)DP.foc=d;}
 const d=new Date(DP.foc+'T00:00');d.setDate(1);DP.month=d.getTime();setTimeout(()=>renderDP('day'),0);}
function dpClear(w,ev){ev.stopPropagation();setField(DP.id,w,'');DP.which=w;renderDP();}
function dpKey(e){if(!DP)return;const el=$('#dp'),f=[...el.querySelectorAll('button')].filter(b=>b.tabIndex>=0);
 if(e.key==='Tab'){const i=f.indexOf(document.activeElement);
  if(e.shiftKey&&i===0){e.preventDefault();closeDP(true);}
  else if(!e.shiftKey&&i===f.length-1){e.preventDefault();const b=closeDP(true);if(b){const all=[...(b.closest('#drawer')||document).querySelectorAll(FOC)].filter(x=>x.tabIndex>=0&&!x.disabled&&x.offsetParent!==null),n=all[all.indexOf(b)+1];n&&n.focus();}}
  return;}
 const v=document.activeElement&&document.activeElement.dataset.v;if(!v)return;
 const step={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7}[e.key];let d=new Date(v+'T00:00');
 if(step)d.setDate(d.getDate()+step);else if(e.key==='PageUp'||e.key==='PageDown')d.setMonth(d.getMonth()+(e.key==='PageUp'?-1:1));else return;
 e.preventDefault();DP.foc=dstr(d.getTime());const m=new Date(d);m.setDate(1);DP.month=m.getTime();renderDP('day');}
// focus: 'day' puts it on the focused day; otherwise a control that had focus keeps it across the re-render
function renderDP(focus){const el=$('#dp');if(!DP)return;if(!task(DP.id))return closeDP();const t=task(DP.id),cur=t[DP.which],td=today();
 const had=el.contains(document.activeElement)&&document.activeElement.dataset.k;if(!focus&&had)focus=had;
 const tab=w=>`<div class="dp-tab ${DP.which===w?'on':''}" onclick="dpTab('${w}',event)"><button type="button" class="dp-tb" data-k="tab-${w}" aria-pressed="${DP.which===w}">📅 <span class="${t[w]?'':'muted'}">${t[w]?fmtDateLong(t[w]):(w==='start'?'Start date':'Due date')}</span></button>${t[w]?`<button type="button" class="dp-x" data-k="x-${w}" title="Clear" aria-label="Clear ${w==='start'?'start':'due'} date" onclick="dpClear('${w}',event)">×</button>`:''}</div>`;
 const pres=dpPresets().map(([l,v],i)=>{const diff=(new Date(v+'T00:00')-new Date(td+'T00:00'))/DAY;
  return `<button type="button" class="dp-p ${cur===v?'on':''}" data-k="p${i}" onclick="dpPick('${v}')"><span>${l}</span><span class="muted">${diff<7?wkShort(v):fmtDate(v)}</span></button>`;}).join('');
 const m=new Date(DP.month),first=new Date(m);first.setDate(1-m.getDay());
 const ym=dstr(m.getTime()).slice(0,7),foc=DP.foc&&DP.foc.slice(0,7)===ym?DP.foc:dstr(m.getTime());
 let cells='';for(let i=0;i<42;i++){const d=new Date(first);d.setDate(first.getDate()+i);const v=dstr(d.getTime());
  const cls=[d.getMonth()!==m.getMonth()?'oth':'',v===td?'tod':'',v===cur?'sel':'',(t.start&&t.due&&v>t.start&&v<t.due)?'inr':'',(v===t.start||v===t.due)&&v!==cur?'edge':''].join(' ');
  cells+=`<button type="button" class="dp-d ${cls}" data-k="day" data-v="${v}" tabindex="${v===foc?0:-1}" aria-label="${fmtDateLong(v)}" aria-pressed="${v===cur}" ${v===td?'aria-current="date"':''} onclick="dpPick('${v}')">${d.getDate()}</button>`;}
 el.innerHTML=`<div class="dp-tabs">${tab('start')}${tab('due')}</div><div class="dp-body"><div class="dp-pre">${pres}</div>
  <div class="dp-cal"><div class="dp-h"><b>${m.toLocaleDateString('en-GB',{month:'long',year:'numeric'})}</b><span class="sp"></span><button type="button" class="btn ghost sm" data-k="today" onclick="dpToday()">Today</button><button type="button" class="icon" data-k="prev" aria-label="Previous month" onclick="dpMonth(-1)">▲</button><button type="button" class="icon" data-k="next" aria-label="Next month" onclick="dpMonth(1)">▼</button></div>
  <div class="dp-g">${['Su','Mo','Tu','We','Th','Fr','Sa'].map(x=>`<div class="dp-w" aria-hidden="true">${x}</div>`).join('')}${cells}</div></div></div>
 ${t.start&&t.due&&t.due<t.start?'<div class="dp-foot"><b class="small" style="color:var(--red-tx)">Due date is before the start date</b></div>':''}`;
 el.style.display='block';const W=el.offsetWidth,H=el.offsetHeight,r=DP.r;
 el.style.left=Math.max(8,Math.min(r.left,innerWidth-W-8))+'px';
 el.style.top=(r.bottom+6+H>innerHeight?Math.max(8,r.top-H-6):r.bottom+6)+'px';
 if(focus){const x=(focus==='day'?el.querySelector('.dp-d[tabindex="0"]'):el.querySelector(`[data-k="${focus}"]`))||el.querySelector(`[data-k="tab-${DP.which}"]`);x&&x.focus({preventScroll:true});}}
function dateCell(t,w){const v=t[w],od=w==='due'&&v&&v<today()&&!isDone(t),tdy=w==='due'&&v===today()&&!isDone(t);
 return `<button class="dcell ${od?'overdue':''} ${tdy?'duetoday':''}" data-dp data-dpk="${t.id}:${w}" onclick="openDP(event,'${t.id}','${w}')">${v?fmtDate(v):'<span class="ph">📅</span>'}</button>`;}
