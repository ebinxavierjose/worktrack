const allTags=()=>[...new Set(S.tasks.flatMap(t=>t.tags))].sort();
/* ---------- saved views (settings.auto.savedViews, synced) and filter chips ---------- */
// A view stores these list settings. All tasks keeps its own copy in prefs (allState) while a saved view is open.
// FILTER_DEF is the one list of filter keys and their empty values; rules holds the conditions the older keys can't (see setCond).
const FILTER_DEF={q:'',status:[],priority:[],project:'',tag:'',due:'',showDone:true,rules:[]};
const filterDefaults=()=>JSON.parse(JSON.stringify(FILTER_DEF));
const VIEW_KEYS=[...Object.keys(FILTER_DEF),'group','sorts','subMode','layout'];
// Read without writing: an account with no views keeps no savedViews key, so loading never triggers a settings save.
const svs=()=>Array.isArray(S.auto.savedViews)?S.auto.savedViews:[];
// Apply fn to every stored list state (saved views and All tasks' copy), e.g. after a project rename.
function eachState(fn){svs().forEach(x=>x.state&&fn(x.state));if(S.list.allState)fn(S.list.allState);}
const svOf=id=>svs().find(x=>x.id===id);
// Draft conditions (an open chip with no value yet) are left out, so they neither save nor mark a view as changed.
const viewState=(L=S.list)=>{const o=JSON.parse(JSON.stringify(Object.fromEntries(VIEW_KEYS.map(k=>[k,L[k]]))));o.rules=(Array.isArray(o.rules)?o.rules:[]).filter(ruleKeep);return o;};
// A stored state can lack keys added later (rules); those read as empty filters, not as the open list's.
const fullState=st=>({...viewState(S.list),...filterDefaults(),...st});
const sameState=(a,b)=>JSON.stringify(viewState(a))===JSON.stringify(viewState(fullState(b)));
const countFor=st=>filtered(fullState(st),1).length;
function setState(st){const base={...filterDefaults(),group:'status',sorts:[],subMode:'nested',layout:S.list.layout};
 Object.assign(S.list,base,JSON.parse(JSON.stringify(st||{})));}
function toAllTasks(){if(!S.list.view)return;S.list.view='';setState(S.list.allState);}
function selectView(id){const L=S.list;if(id===L.view){render();return;}
 if(!L.view)L.allState=viewState();
 if(!id){toAllTasks();}else{const x=svOf(id);if(!x)return;L.view=id;setState(x.state);}
 VB.edit=null;PEND=null;OPENF=null;cleanFilters();S.editTitle=null;render();}
const viewDirty=()=>{const x=S.list.view&&svOf(S.list.view);return !!x&&!sameState(S.list,x.state);};
const hasFilters=(L=S.list)=>!!(L.q||L.status.length||L.priority.length||L.project||L.tag||L.due||!L.showDone||(L.rules||[]).some(ruleOn));
const VB={edit:null,del:null};
function saveView(){const x=svOf(S.list.view);if(!x)return;x.state=viewState();flash(`Saved “${x.name}”`);render();}
function revertView(){const x=svOf(S.list.view);if(!x)return;setState(x.state);PEND=null;OPENF=null;cleanFilters();render();}
function newViewName(v){if(VB.edit!=='new')return;v=v.trim();if(!v){VB.edit=null;return renderViewBar();}
 if(svs().some(x=>x.name.toLowerCase()===v.toLowerCase())){flash(`A view called “${v}” already exists`);return;}
 const L=S.list;if(!L.view)L.allState=viewState();
 const x={id:'v'+Date.now().toString(36),name:v.slice(0,40),state:viewState()};S.auto.savedViews=[...svs(),x];L.view=x.id;VB.edit=null;savePrefs();flash(`Saved view “${x.name}”`);render();}
function renameView(id,v){if(VB.edit!==id)return;const x=svOf(id);v=v.trim();VB.edit=null;if(x&&v&&!svs().some(y=>y!==x&&y.name.toLowerCase()===v.toLowerCase()))x.name=v.slice(0,40);render();}
function delView(id){if(VB.del!==id){VB.del=id;return renderViewBar();}deleteView(id);}
function deleteView(id){const i=svs().findIndex(x=>x.id===id);if(i<0)return;const nm=svs()[i].name;svs().splice(i,1);VB.del=null;if(S.confirm==='sv'+id)S.confirm=null;
 if(S.list.view===id){S.list.view='';setState(S.list.allState);}savePrefs();flash(`Deleted view “${nm}”`);render();}
// Sidebar and Settings ask once: the first click arms the button, a second click within 4 s deletes.
function armDelView(id){const redraw=()=>{renderSidebar();if(S.view==='settings')renderSettings();};if(S.confirm==='sv'+id)return deleteView(id);S.confirm='sv'+id;redraw();setTimeout(()=>{if(S.confirm==='sv'+id){S.confirm=null;redraw();}},4000);}
function moveView(id,d){const a=svs(),i=a.findIndex(x=>x.id===id),j=i+d;if(i<0||j<0||j>=a.length)return;[a[i],a[j]]=[a[j],a[i]];render();}
function vbEdit(id){VB.edit=id;VB.del=null;renderViewBar();const el=$('#vb-in');if(el){el.focus();el.select();}}
function vbKey(e,id){if(e.key==='Enter'){e.preventDefault();id==='new'?newViewName(e.target.value):renameView(id,e.target.value);}
 if(e.key==='Escape'){e.preventDefault();e.stopPropagation();VB.edit=null;renderViewBar();}}
function renderViewBar(){const el=$('#vbar');if(!el)return;const L=S.list,bd=L.layout==='board',dirty=viewDirty();
 const tab=(id,name,st)=>{const on=L.view===id;
  if(VB.edit===id)return `<span class="vt on"><input id="vb-in" class="vb-in" value="${esc(name)}" maxlength="40" aria-label="View name" onkeydown="vbKey(event,'${id}')" onblur="renameView('${id}',this.value)"></span>`;
  return `<button class="vt ${on?'on':''}" role="tab" aria-selected="${on}" onclick="selectView('${id}')">${esc(name)}${on&&dirty?'<i class="vt-dot" title="Unsaved changes"></i>':''}<span class="n">${on?filtered(L,1).length:countFor(st)}</span></button>`;};
 const cur=L.view&&svOf(L.view);
 el.innerHTML=`<div class="vtabs" role="tablist" aria-label="Views">${tab('','All tasks',L.view?L.allState:null)}${svs().map(x=>tab(x.id,x.name,x.state)).join('')}
  ${VB.edit==='new'?`<span class="vt on"><input id="vb-in" class="vb-in" placeholder="Name this view" maxlength="40" aria-label="New view name" onkeydown="vbKey(event,'new')" onblur="newViewName(this.value)"></span>`
   :`<button class="vt add" onclick="vbEdit('new')" title="Save the current filters, grouping and layout as a view">${I.plus} View</button>`}</div>
  <div class="vb-act">${cur?(dirty?`<span class="vb-dirty">Unsaved changes</span><button class="btn sm primary" onclick="saveView()">Save</button><button class="btn sm" onclick="revertView()">Revert</button>`:'')
    +`<details class="dd vb-more"><summary class="icon" aria-label="View options" title="View options">⋯</summary><div class="dd-menu" style="right:0;left:auto">
     <button class="mi" onclick="vbEdit('${cur.id}')">Rename</button><button class="mi" onclick="moveView('${cur.id}',-1)">Move left</button><button class="mi" onclick="moveView('${cur.id}',1)">Move right</button>
     <button class="mi danger" onclick="event.stopPropagation();delView('${cur.id}')">${VB.del===cur.id?'Click again to delete':'Delete view'}</button></div></details>`
   :hasFilters()?`<button class="btn sm ghost" onclick="vbEdit('new')">Save as view</button>`:''}
  <div class="seg2 lay" role="group" aria-label="Layout"><button class="${bd?'':'on'}" aria-pressed="${!bd}" onclick="setLayout('list')">${I.tasks} List</button><button class="${bd?'on':''}" aria-pressed="${bd}" onclick="setLayout('board')">${I.board} Board</button></div></div>`;
 if(VB.del&&!el.querySelector('.vb-more'))VB.del=null;else if(VB.del){const d=el.querySelector('.vb-more');if(d)d.open=true;}}
