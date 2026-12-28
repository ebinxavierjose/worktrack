/* Filter conditions. Each field has at most one condition {f,op,v}. Status, Priority, Project, Tag and Due date keep their
   original keys (status[], priority[], project, tag, due) whenever the condition fits them, so older copies of the page show
   it the same; anything those keys can't hold (is not, several projects or tags, other fields) goes in rules[], which older
   copies ignore, so they show more tasks, never fewer. A field is in one place or the other; if both, both apply. */
const DATE_P={today:'Today',yesterday:'Yesterday',tomorrow:'Tomorrow',overdue:'Overdue',tilltoday:'Today or earlier',thisweek:'This week',lastweek:'Last week',nextweek:'Next week',week:'Next 7 days',last7:'Last 7 days',thismonth:'This month',lastmonth:'Last month',none:'No date',set:'Has a date'};
const LIST_OPS={is:'is',not:'is not'},TEXT_OPS={has:'contains',nothas:'doesn’t contain'};
const FDEF={
 status:{l:'Status',k:'list',ops:LIST_OPS},priority:{l:'Priority',k:'list',ops:LIST_OPS},project:{l:'Project',k:'list',ops:LIST_OPS},
 tag:{l:'Tag',k:'list',ops:{any:'has any of',all:'has all of',none:'has none of',empty:'has no tags'}},
 due:{l:'Due date',k:'date',p:['today','tomorrow','overdue','tilltoday','thisweek','nextweek','week','thismonth','none','set']},
 start:{l:'Start date',k:'date',p:['today','tilltoday','thisweek','lastweek','nextweek','thismonth','none','set']},
 created:{l:'Created',k:'date',p:['today','yesterday','thisweek','lastweek','last7','thismonth','lastmonth'],older:1},
 updated:{l:'Updated',k:'date',p:['today','yesterday','thisweek','last7','thismonth'],older:1},
 worked:{l:'Worked on',k:'date',p:['today','yesterday','thisweek','lastweek','last7','thismonth','lastmonth']},
 tracked:{l:'Time tracked',k:'num'},
 title:{l:'Title',k:'text',ops:TEXT_OPS},desc:{l:'Description',k:'text',ops:{...TEXT_OPS,empty:'is empty'}},url:{l:'URL',k:'text',ops:{...TEXT_OPS,set:'is set',empty:'is empty'}},
 level:{l:'Task level',k:'pick',p:{top:'Top-level tasks',sub:'Subtasks',parent:'Tasks with subtasks'}},
 timer:{l:'Timer',k:'flag'},closed:{l:'Closed tasks',k:'flag'}};
// + Filter menu order; each group is separated by a rule.
const FORDER=[['status','priority','project','tag'],['due','start','created','updated'],['worked','tracked','timer'],['title','desc','url'],['level','closed']];
const LEGACY=['status','priority','project','tag','due'],LEGACY_DUE=['today','tilltoday','overdue','week','none'];
const defOp=f=>({status:'is',priority:'is',project:'is',tag:'any',title:'has',desc:'has',url:'has'})[f]||'';
const listOpts=f=>f==='status'?S.statuses:f==='priority'?S.priorities:(f==='project'?S.projects:allTags()).map(x=>({id:x,name:x}));
// A condition filters only once it is complete (a value picked, a number typed); until then it is a draft the open chip edits.
function ruleOn(r){const d=r&&FDEF[r.f],v=r&&r.v;if(!d||r.f==='closed')return false;
 switch(d.k){case 'list':return !!d.ops[r.op]&&(r.op==='empty'||Array.isArray(v)&&v.length>0);
  case 'date':return r.op==='range'?Array.isArray(v)&&!!(v[0]||v[1]):r.op==='older'?v>0:d.p.includes(r.op);
  case 'num':return r.op==='none'||r.op==='any'||((r.op==='gt'||r.op==='lt')&&v>0);
  case 'text':return !!d.ops[r.op]&&(r.op==='set'||r.op==='empty'||(typeof v==='string'&&v.trim()!==''));
  case 'pick':return r.op in d.p;case 'flag':return r.op==='on';}return false;}
// Unknown fields (from a newer copy of the page) are kept as they are, and ignored when filtering.
const ruleKeep=r=>!!r&&typeof r==='object'&&(!FDEF[r.f]||ruleOn(r));
function condOf(f,L=S.list){const r=(L.rules||[]).find(x=>x.f===f);if(r)return r;
 if((f==='status'||f==='priority')&&L[f].length)return {f,op:'is',v:[...L[f]]};
 if(f==='project'&&L.project)return {f,op:'is',v:[L.project]};
 if(f==='tag'&&L.tag)return {f,op:'any',v:[L.tag]};
 if(f==='due'&&L.due)return {f,op:L.due};
 if(f==='closed'&&!L.showDone)return {f,op:'on'};return null;}
function setCond(f,c){const L=S.list;L.rules=(L.rules||[]).filter(x=>x.f!==f);
 if(LEGACY.includes(f))L[f]=Array.isArray(L[f])?[]:'';
 if(f==='closed'){L.showDone=!c;return;}if(!c)return;
 const r={f,op:c.op},v=c.v;if(v!==undefined)r.v=Array.isArray(v)?[...v]:v;
 if((f==='status'||f==='priority')&&r.op==='is'&&v&&v.length)L[f]=[...v];
 else if(f==='project'&&r.op==='is'&&v&&v.length===1)L.project=v[0];
 else if(f==='tag'&&r.op==='any'&&v&&v.length===1)L.tag=v[0];
 else if(f==='due'&&LEGACY_DUE.includes(r.op))L.due=r.op;
 else L.rules.push(r);}
// Rewrite list values of field f in the open list and in every stored view state (fn returns the new value, or null to drop it).
function mapRuleVals(f,fn){const go=x=>{if(Array.isArray(x.rules))x.rules.forEach(r=>{if(r.f===f&&Array.isArray(r.v))r.v=r.v.map(fn).filter(v=>v!=null);});};go(S.list);eachState(go);}
// [from,to] as YYYY-MM-DD ('' = open end) for a date preset; weeks start on Monday, as in Reports.
function dateSpan(op,v){const t0=sod(now()),D=n=>dstr(addDays(t0,n)),dow=(new Date(t0).getDay()+6)%7,d=new Date(t0),y=d.getFullYear(),m=d.getMonth(),M=(a,b)=>dstr(new Date(a,b,1)),E=(a,b)=>dstr(new Date(a,b+1,0));
 switch(op){case 'today':return [D(0),D(0)];case 'yesterday':return [D(-1),D(-1)];case 'tomorrow':return [D(1),D(1)];
  case 'tilltoday':return ['',D(0)];case 'overdue':return ['',D(-1)];case 'week':return [D(0),D(7)];case 'last7':return [D(-6),D(0)];
  case 'thisweek':return [D(-dow),D(6-dow)];case 'lastweek':return [D(-dow-7),D(-dow-1)];case 'nextweek':return [D(7-dow),D(13-dow)];
  case 'thismonth':return [M(y,m),E(y,m)];case 'lastmonth':return [M(y,m-1),E(y,m-1)];case 'older':return ['',D(-(+v||0))];
  case 'range':{const a=(v&&v[0])||'',b=(v&&v[1])||'';return a&&b&&a>b?[b,a]:[a,b];}}return ['',''];}
const inSpan=(d,[a,b])=>!!d&&(!a||d>=a)&&(!b||d<=b);
function ruleMatch(t,r,L,par){const d=FDEF[r.f],v=r.v;
 switch(d.k){
  case 'list':{if(r.f==='tag'){const h=x=>t.tags.includes(x);return r.op==='empty'?!t.tags.length:r.op==='all'?v.every(h):r.op==='none'?!v.some(h):v.some(h);}
   const has=v.includes(t[r.f]);return r.op==='not'?!has:has;}
  case 'date':{if(r.f==='worked'){const [a,b]=dateSpan(r.op,v);return entries(t).some(e=>(!b||dstr(e.start)<=b)&&(!a||dstr(e.end)>=a));}
   const x=r.f==='created'||r.f==='updated'?(t[r.f]?dstr(t[r.f]):''):(t[r.f]||'');
   if(r.op==='none')return !x;if(r.op==='set')return !!x;if(r.op==='overdue'&&isDone(t))return false;return inSpan(x,dateSpan(r.op,v));}
  case 'num':{const ms=L.subMode==='nested'&&!t.parentId?rollMs(t):taskMs(t);return r.op==='none'?ms<=0:r.op==='any'?ms>0:r.op==='gt'?ms>v*HOUR:ms<v*HOUR;}
  case 'text':{const s=(t[r.f]||'').trim();if(r.op==='set')return !!s;if(r.op==='empty')return !s;const has=s.toLowerCase().includes(v.trim().toLowerCase());return r.op==='nothas'?!has:has;}
  case 'pick':return r.op==='top'?!t.parentId:r.op==='sub'?!!t.parentId:par.has(t.id);
  case 'flag':return S.timer.taskId===t.id&&!!S.timer.running;}return true;}

// Filter chips. PEND is a field just picked from + Filter that has no condition yet; OPENF is the chip whose menu stays open across a redraw.
let PEND=null,OPENF=null;
const fActive=f=>{const c=condOf(f);return f==='closed'?!!c:!!c&&ruleOn(c);};
const fShown=f=>fActive(f)||PEND===f||OPENF===f;
const listName=(f,id)=>{const o=listOpts(f).find(x=>x.id===id);return o?o.name:id;};
const fmtSpan=([a,b])=>a&&b?(a===b?fmtDate(a):`${fmtDate(a)} – ${fmtDate(b)}`):a?'from '+fmtDate(a):b?'until '+fmtDate(b):'any';
const fmtH=h=>(+h).toLocaleString('en-GB',{maximumFractionDigits:2})+'h';
// The chip's own text: "<field> <operator> <b>value</b>".
function chipText(f){const d=FDEF[f],c=condOf(f),on=!!c&&ruleOn(c),B=s=>`<b>${esc(s)}</b>`;
 if(f==='closed')return `${d.l} ${B('hidden')}`;if(f==='timer')return `${d.l} ${B('running')}`;
 if(d.k==='list'){const op=c?c.op:defOp(f);if(op==='empty')return `${d.l} ${B('no tags')}`;
  const n=(c&&c.v||[]).map(x=>listName(f,x)),val=n.length?(n.length>2?`${n.slice(0,2).join(', ')} +${n.length-2}`:n.join(', ')):'any';
  const pre=op==='not'?' is not':f==='tag'&&(op!=='any'||n.length>1)?' '+d.ops[op].replace('has ',''):'';return `${d.l}${esc(pre)} ${B(val)}`;}
 if(!on)return `${d.l} ${B('any')}`;
 if(d.k==='date')return `${d.l} ${B(c.op==='range'?fmtSpan(dateSpan('range',c.v)):c.op==='older'?`${c.v}+ days ago`:DATE_P[c.op])}`;
 if(d.k==='num')return `${d.l} ${B({none:'none',any:'some',gt:'over '+fmtH(c.v),lt:'under '+fmtH(c.v)}[c.op])}`;
 if(d.k==='text')return c.op==='set'||c.op==='empty'?`${d.l} ${B(d.ops[c.op])}`:`${d.l} ${esc(d.ops[c.op])} ${B('“'+c.v.trim()+'”')}`;
 if(d.k==='pick')return `${d.l} ${B(d.p[c.op])}`;return d.l;}
// Plain-text name for screen readers ("Tag filter: Tag any of bug, ux"), decoded once from the chip's HTML.
function chipLabel(f){const d=document.createElement('div');d.innerHTML=chipText(f);return `${FDEF[f].l} filter: ${d.textContent}`;}
function chipMenu(f){const d=FDEF[f],c=condOf(f),op=c?c.op:defOp(f),v=c?c.v:undefined;
 const opSel=d.ops?`<select class="fop" id="fop-${f}" aria-label="${d.l} condition" onchange="opF('${f}',this.value)">${Object.entries(d.ops).map(([k,l])=>`<option value="${k}" ${op===k?'selected':''}>${esc(l)}</option>`).join('')}</select>`:'';
 const pick=(k,l)=>`<button class="mi" aria-pressed="${op===k}" data-op="${k}" onclick="pickF('${f}','${k}')">${esc(l)}</button>`;
 if(d.k==='list'){if(op==='empty')return opSel;const o=listOpts(f),sel=v||[];
  return opSel+(o.length>7?`<input class="fq" id="fq-${f}" placeholder="Find ${d.l.toLowerCase()}…" aria-label="Find ${d.l.toLowerCase()}" autocomplete="off" oninput="fFind(this)" onkeydown="fFindKey(event)">`:'')
   +`<div class="fopts">${o.length?o.map(x=>`<label><input type="checkbox" ${sel.includes(x.id)?'checked':''} data-v="${esc(x.id)}" onchange="tickF('${f}',this)">${x.color?`<span class="dot" style="background:${x.color}"></span>`:''}${esc(x.name)}</label>`).join(''):`<div class="muted small" style="padding:6px 8px">No ${f==='tag'?'tags on any task':'projects'} yet.</div>`}</div>`;}
 if(d.k==='date'){const rg=op==='range'&&Array.isArray(v)?v:['',''];
  return d.p.map(k=>pick(k,f==='due'&&k==='none'?'No due date':f==='due'&&k==='set'?'Has a due date':DATE_P[k])).join('')
   +`<div class="frow"><label for="fa-${f}">From</label><input type="date" id="fa-${f}" value="${rg[0]||''}" onchange="rangeF('${f}')"></div><div class="frow"><label for="fb-${f}">To</label><input type="date" id="fb-${f}" value="${rg[1]||''}" onchange="rangeF('${f}')"></div>`
   +(d.older?`<div class="frow"><input type="number" min="1" step="1" id="fn-${f}" value="${op==='older'?v:''}" aria-label="${d.l} at least this many days ago" oninput="numF('${f}','older',this.value)"><label for="fn-${f}">or more days ago</label></div>`:'');}
 if(d.k==='num')return pick('none','No time tracked')+pick('any','Some time tracked')
   +`<div class="frow"><label for="fgt-${f}">More than</label><input type="number" min="0" step="0.25" id="fgt-${f}" value="${op==='gt'?v:''}" oninput="numF('${f}','gt',this.value)"><span>h</span></div>`
   +`<div class="frow"><label for="flt-${f}">Less than</label><input type="number" min="0" step="0.25" id="flt-${f}" value="${op==='lt'?v:''}" oninput="numF('${f}','lt',this.value)"><span>h</span></div>`;
 if(d.k==='text')return opSel+(op==='set'||op==='empty'?'':`<input class="fq" id="ft-${f}" value="${esc(typeof v==='string'?v:'')}" placeholder="Text…" aria-label="${d.l} text" autocomplete="off" oninput="textF('${f}',this.value)" onkeydown="if(event.key==='Enter'){event.preventDefault();chipClose('${f}');}">`);
 if(d.k==='pick')return Object.entries(d.p).map(([k,l])=>pick(k,l)).join('');return '';}
function chipHTML(f){const d=FDEF[f];
 if(d.k==='flag')return `<span class="fchip"><span class="fc-s">${chipText(f)}</span><button class="fx" aria-label="Remove ${d.l} filter" onclick="clearF('${f}')">${I.x}</button></span>`;
 return `<span class="fchip"><details class="dd" ${OPENF===f||PEND===f?'open':''} ontoggle="chipToggle('${f}',this)" onkeydown="chipKey(event,'${f}')"><summary class="fc-s" id="fc-${f}" aria-label="${esc(chipLabel(f))}">${chipText(f)}</summary><div class="dd-menu fm" id="fm-${f}">${chipMenu(f)}</div></details><button class="fx" aria-label="Remove ${d.l} filter" onclick="clearF('${f}')">${I.x}</button></span>`;}
function renderFilterChips(){const el=$('#fchips');if(!el)return;const all=FORDER.flat(),act=all.filter(fShown),rest=FORDER.map(g=>g.filter(f=>!act.includes(f))).filter(g=>g.length);
 el.innerHTML=act.map(chipHTML).join('')+(rest.length?`<details class="dd fadd"><summary>${I.plus} Filter</summary><div class="dd-menu">${rest.map(g=>g.map(f=>`<button class="mi" onclick="addF('${f}')">${f==='closed'?'Hide closed tasks':f==='timer'?'Timer running':FDEF[f].l}</button>`).join('')).join('<hr class="fsep">')}</div></details>`:'')
  +(hasFilters()?`<button class="btn sm ghost" onclick="clearFilters()">Clear</button>`:'');}
// After a change inside an open chip: update its text, the list and the Clear button, leaving the menu and focus where they are.
function chipChanged(f){savePrefs();const s=$('#fc-'+f);if(s){s.innerHTML=chipText(f);s.setAttribute('aria-label',chipLabel(f));}
 const fc=$('#fchips'),clr=fc&&fc.querySelector(':scope>.btn.ghost');if(fc&&!clr!==!hasFilters()){if(clr)clr.remove();else fc.insertAdjacentHTML('beforeend',`<button class="btn sm ghost" onclick="clearFilters()">Clear</button>`);}
 renderListBody();if(f==='project')renderSidebar();}
// Redraw the chips with this one still open, then focus the control that had focus (by id) or the first one in its menu.
function chipRedraw(f,focusId){OPENF=f;renderFilterChips();chipFocus(f,focusId);}
function chipFocus(f,focusId){const m=$('#fm-'+f);if(!m)return;const el=(focusId&&$('#'+focusId))||$('#fq-'+f)||$('#ft-'+f)||m.querySelector('select,input,button');if(el)el.focus();}
// A click anywhere outside the open chip forgets it before any onclick redraws the chips, so the redraw doesn't reopen it.
document.addEventListener('click',e=>{const f=OPENF||PEND;if(!f)return;const m=$('#fm-'+f),s=$('#fc-'+f);if((m&&m.contains(e.target))||(s&&s.contains(e.target)))return;OPENF=null;PEND=null;},true);
function chipClose(f){const s=$('#fc-'+f);if(!s)return;s.parentElement.open=false;s.focus();}
function chipKey(e,f){if(e.key==='Escape'&&e.currentTarget.open){e.preventDefault();e.stopPropagation();chipClose(f);}}
function chipToggle(f,el){if(el.open){OPENF=f;return;}if(OPENF===f)OPENF=null;if(PEND===f)PEND=null;
 if(fActive(f)){const s=$('#fc-'+f);if(s)s.innerHTML=chipText(f);return;}
 const had=el.contains(document.activeElement);
 if((S.list.rules||[]).some(r=>r.f===f)){setCond(f,null);savePrefs();}renderFilterChips();
 if(had&&!document.activeElement.closest('#fchips')){const n=$('#fchips .fadd summary');if(n)n.focus();}}
function addF(f){PEND=null;if(FDEF[f].k==='flag'){setCond(f,{op:'on'});return filtersChanged();}PEND=f;OPENF=f;renderFilterChips();setTimeout(()=>chipFocus(f));}
function opF(f,op){const c=condOf(f),k=FDEF[f].k;let v=c?c.v:undefined;
 if(k==='list')v=op==='empty'?[]:(Array.isArray(v)?v:[]);if(k==='text')v=typeof v==='string'?v:'';
 setCond(f,{op,v});chipChanged(f);chipRedraw(f,'fop-'+f);}
function tickF(f,el){const c=condOf(f),op=c?c.op:defOp(f),v=new Set(c&&Array.isArray(c.v)?c.v:[]),x=el.dataset.v;el.checked?v.add(x):v.delete(x);
 setCond(f,{op,v:[...v]});chipChanged(f);}
// Presets toggle: picking the one already on clears the field.
// Focus moves to the chip after the key that picked finishes: Enter on the chip itself would open it again.
function pickF(f,op){const c=condOf(f),same=c&&c.op===op;setCond(f,same?null:{op});PEND=null;OPENF=null;filtersChanged();setTimeout(()=>($('#fc-'+f)||$('#fchips .fadd summary'))?.focus());}
function markF(f,op){const m=$('#fm-'+f);if(!m)return;m.querySelectorAll('.mi[data-op]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.op===op)));
 m.querySelectorAll('input[type=number]').forEach(i=>{if(i.id!==`f${op==='older'?'n':op}-${f}`)i.value='';});if(op!=='range')m.querySelectorAll('input[type=date]').forEach(i=>i.value='');}
function rangeF(f){const a=$('#fa-'+f).value,b=$('#fb-'+f).value;setCond(f,a||b?{op:'range',v:[a,b]}:null);markF(f,'range');chipChanged(f);}
function numF(f,op,val){const n=parseFloat(val);setCond(f,{op,v:n>0?(op==='older'?Math.round(n):n):0});markF(f,op);chipChanged(f);}
function textF(f,val){const c=condOf(f);setCond(f,{op:c?c.op:defOp(f),v:val});chipChanged(f);}
// Find box in long Project and Tag menus: hides options that don't match; Enter ticks the first one shown, ↓ moves into the list.
function fFind(inp){const q=inp.value.trim().toLowerCase(),m=inp.closest('.fm');let n=0;
 m.querySelectorAll('.fopts label').forEach(l=>{const ok=!q||l.textContent.toLowerCase().includes(q);l.hidden=!ok;n+=ok;});
 let e=m.querySelector('.fopts .fnone');if(!n&&!e)m.querySelector('.fopts').insertAdjacentHTML('beforeend','<div class="fnone muted small" style="padding:6px 8px">No match</div>');else if(n&&e)e.remove();}
function fFindKey(e){const first=e.target.closest('.fm').querySelector('.fopts label:not([hidden]) input');if(!first)return;
 if(e.key==='Enter'){e.preventDefault();first.click();}else if(e.key==='ArrowDown'){e.preventDefault();first.focus();}}
function clearF(f){if(PEND===f)PEND=null;if(OPENF===f)OPENF=null;setCond(f,null);filtersChanged();if(f==='project')renderSidebar();setTimeout(()=>$('#fchips .fadd summary')?.focus());}
function filtersChanged(){savePrefs();renderFilterChips();renderListBody();}
function clearFilters(){Object.assign(S.list,filterDefaults());PEND=null;OPENF=null;savePrefs();render();}
// Filters restored from the browser or a view can name a status, priority, project or tag that is gone; drop those so they can't hide every task.
function cleanFilters(){const L=S.list,has=(a,v)=>a.some(x=>x.id===v);
 L.status=L.status.filter(v=>has(S.statuses,v));L.priority=L.priority.filter(v=>has(S.priorities,v));
 if(L.project&&!S.projects.includes(L.project))L.project='';if(L.tag&&!allTags().includes(L.tag))L.tag='';
 L.rules=(Array.isArray(L.rules)?L.rules:[]).map(r=>{const d=r&&FDEF[r.f];if(!d||d.k!=='list'||!Array.isArray(r.v))return r;const ok=listOpts(r.f).map(o=>o.id);return {...r,v:r.v.filter(x=>ok.includes(x))};}).filter(ruleKeep);
 if(L.view&&!svOf(L.view)){L.view='';setState(L.allState);}savePrefs();}
