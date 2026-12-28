/* ---------- prefs (per browser) ---------- */
// Per-browser view preferences, filters included. Filters are checked against the loaded data by cleanFilters().
const PREF_KEYS=['sorts','group','subMode','showDone','layout','kcol','q','status','priority','project','tag','due','rules','view','allState'];
function savePrefs(){try{const p={sbc:S.sbc,theme:S.theme,fs:S.fs,remSound:S.remSound};PREF_KEYS.forEach(k=>p[k]=S.list[k]);localStorage.setItem('wt-prefs',JSON.stringify(p));}catch(e){}}
function loadPrefs(){try{const p=JSON.parse(localStorage.getItem('wt-prefs')||'{}'),d=S.list;if(p.sbc!=null)S.sbc=p.sbc;if(p.theme)S.theme=p.theme;if(p.fs)S.fs=p.fs;if(p.remSound!=null)S.remSound=p.remSound;
 PREF_KEYS.forEach(k=>{if(p[k]!=null&&Array.isArray(p[k])===Array.isArray(d[k])&&typeof p[k]===typeof d[k])S.list[k]=p[k];});}catch(e){}applyAppearance();}
document.addEventListener('mousedown',e=>{if(DP&&!$('#dp').contains(e.target)&&!e.target.closest('[data-dp]'))closeDP();});
function toggleSB(){S.sbc=!S.sbc;savePrefs();renderSidebar();}
const darkMQ=matchMedia('(prefers-color-scheme: dark)');
const curTheme=()=>S.theme==='system'?(darkMQ.matches?'dark':'light'):S.theme;
function applyAppearance(){document.documentElement.dataset.theme=curTheme();document.documentElement.style.setProperty('--fs',S.fs);if(typeof layoutDrawer==='function')layoutDrawer();}
darkMQ.addEventListener('change',()=>{if(S.theme==='system'){applyAppearance();if(SY.user)renderSidebar();}});
function setTheme(t){S.theme=t;savePrefs();applyAppearance();render();}
function setFS(v){S.fs=v;savePrefs();applyAppearance();render();}
function quickTheme(){setTheme(curTheme()==='dark'?'light':'dark');}
