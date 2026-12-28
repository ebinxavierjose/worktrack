/* ---------- navigation ---------- */
function go(v){S.view=v;sbMenu(false);render();}
function sbMenu(o){const a=document.querySelector('.app');if(!a)return;a.classList.toggle('sbm',!!o);const b=$('.sb-menu');if(b)b.setAttribute('aria-expanded',String(!!o));if(o)setTimeout(()=>$('#sb a.on,#sb a')?.focus(),50);}
// A sidebar project click picks that one project (or clears it on a second click), replacing any multi-project or "is not" condition.
const noProjectRule=()=>{S.list.rules=(S.list.rules||[]).filter(r=>r.f!=='project');};
function goProject(i){S.view='list';const L=S.list,p=S.projects[i],was=!L.view&&L.project===p&&!(L.rules||[]).some(r=>r.f==='project');toAllTasks();noProjectRule();S.list.project=was?'':p;savePrefs();render();}
/* focus goes into the drawer on open and back to what opened it on close */
let D_RET=null,D_RET_ID=null;
function openTask(id){if(S.open&&S.open!==id&&S.fresh===S.open&&dropIfUntouched()){scheduleSave();renderSidebar();}
 if(!S.open){const ae=document.activeElement;D_RET=ae&&ae!==document.body&&!ae.closest('#drawer')?ae:null;D_RET_ID=id;}
 if(S.open!==id){RP.q='';RP.i=0;RP.open=false;}S.open=id;S.tab='comments';S.editing=null;S.confirm=null;renderDrawer();if($('#listBody'))renderListBody();
 const ae=document.activeElement;if(!ae||!ae.closest('#drawer'))$('#drawer').focus({preventScroll:true});}
function closeTask(){const id=S.open;S.open=null;S.full=false;
 if(S.fresh===id&&dropIfUntouched())refresh();else{S.fresh=null;renderDrawer();if($('#listBody'))renderListBody();}
 const el=D_RET&&D_RET.isConnected?D_RET:document.querySelector(`[data-open="${D_RET_ID||id}"],.kc[data-id="${D_RET_ID||id}"]`);D_RET=D_RET_ID=null;el&&el.focus({preventScroll:true});}
function render(){renderSidebar();renderTop();renderMain();renderDrawer();scheduleSave();}
function renderMain(){$('#content').classList.toggle('boardmode',S.view==='list'&&S.list.layout==='board');({list:renderList,reports:renderReports,settings:renderSettings,reminders:renderReminders})[S.view]();}
function refresh(){scheduleSave();renderSidebar();renderTop();if(S.view==='list'&&$('#listBody'))renderListBody();else renderMain();renderDrawer();}
