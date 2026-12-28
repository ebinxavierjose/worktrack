/* drawer layout: 1, 2 or 3 columns from its width, measured in unscaled px so a larger text size stacks sooner */
function layoutDrawer(){const d=$('#drawer');if(!d)return;const w=d.getBoundingClientRect().width/S.fs;d.dataset.cols=w<720?1:w<1440?2:3;fitTitle($('#drawer .d-title'));}
new ResizeObserver(layoutDrawer).observe($('#drawer'));
loadPrefs();
(async()=>{const {data:{session}}=await sb.auth.getSession();if(session)onSignedIn(session.user);else{$('#boot').style.display='none';showAuth();}
 sb.auth.onAuthStateChange(ev=>{if(ev==='SIGNED_OUT'&&SY.user)location.reload();});})();
