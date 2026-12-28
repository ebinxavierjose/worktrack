/* ---------- seed data ---------- */
function loadDemo(){
 const DEF=[{id:'s1',name:'To Do',color:'#87909e',done:false},{id:'s2',name:'In Progress',color:'#4194f6',done:false},{id:'s6',name:'Paused',color:'#f5a623',done:false},{id:'s3',name:'In Review',color:'#0b7285',done:false},{id:'s4',name:'Blocked',color:'#e5484d',done:false},{id:'s5',name:'Done',color:'#2fb16c',done:true}];
 DEF.forEach(d=>{if(!S.statuses.some(x=>x.id===d.id))S.statuses.push(d);});
 ['Website Revamp','Mobile App','Internal Tools','Client – Acme'].forEach(p=>{if(!S.projects.includes(p))S.projects.push(p);});
 const T0=sod(now()),cap=x=>Math.min(x,now()-5*MIN);
 const at=(d,h,m=0)=>cap(T0-d*DAY+h*HOUR+m*MIN),ago=h=>now()-h*HOUR,dd=d=>dstr(T0+d*DAY);
 const mk=(o,c)=>{const t={parentId:null,title:'',desc:'',status:'s1',priority:'normal',project:'Website Revamp',tags:[],url:'',start:'',due:'',estimate:0,comments:[],time:[],activity:[],...o};
  t.id=nextId();t.created=c;t.activity.push({type:'created',at:c});S.tasks.push(t);return t;};
 const ss=(t,to,a)=>{t.activity.push({type:'status',at:a,from:t.status,to});t.status=to;};
 const cm=(t,text,a,ed)=>{const c={id:uuid(),text,at:a,edited:ed||null};t.comments.push(c);t.activity.push({type:'comment_add',at:a,cid:c.id,text});if(ed)t.activity.push({type:'comment_edit',at:ed,cid:c.id,text});return c;};
 const cd=(t,c,a)=>{t.comments=t.comments.filter(x=>x!==c);t.activity.push({type:'comment_delete',at:a,cid:c.id,text:c.text});};
 const tm=(t,s,mins,note='')=>{let e=Math.min(s+mins*MIN,now()-MIN);if(e<=s)return;t.time.push({id:uuid(),start:s,end:e,note});t.activity.push({type:'time',at:e,mins:(e-s)/MIN});};
 const fl=(t,field,from,to,a)=>t.activity.push({type:'field',at:a,field,from,to});
 let t;
 const p1=t=mk({title:'Redesign pricing page',desc:'New 3-tier layout, annual/monthly toggle, FAQ accordion. Match the Figma v3 frames.',priority:'high',tags:['design','frontend'],url:'https://www.figma.com/file/pricing-v3',start:dd(-6),due:dd(2),estimate:8},at(12,10));
  ss(t,'s2',at(6,10,30));tm(t,at(6,10,30),95,'Layout skeleton');cm(t,'Shared first draft with Priya. Waiting on copy for the enterprise tier.',at(5,16));tm(t,at(4,14),120,'Responsive breakpoints');fl(t,'Due date',fmtDate(dd(0)),fmtDate(dd(2)),at(3,11));tm(t,at(1,11),75,'Toggle animation');cm(t,'Copy received — integrating now.',at(1,12,15));
 t=mk({title:'Fix login redirect loop on Safari',desc:'Users on Safari 17 get bounced between /login and /dashboard. Likely SameSite cookie issue.',priority:'urgent',tags:['bug','auth'],url:'https://github.com/acme/web/issues/482',estimate:4,due:dd(-3)},at(9,9));
  ss(t,'s2',at(8,10));tm(t,at(8,10),110,'Repro + logs');cm(t,'Confirmed: cookie set without SameSite=None; Secure on the auth callback.',at(7,15),at(7,15,20));tm(t,at(6,11),80,'Patch');ss(t,'s3',at(5,17));cm(t,'PR #491 up for review.',at(5,17,5));ss(t,'s5',at(3,12));
 t=mk({title:'Write API docs for /v2/orders',desc:'Endpoints, auth, pagination, error codes.',project:'Internal Tools',tags:['docs','api'],url:'https://docs.internal/api/v2/orders',estimate:5,due:dd(1)},at(7,11));
  ss(t,'s2',at(4,10));tm(t,at(4,10),140);tm(t,at(2,15),90,'Examples + error codes');ss(t,'s3',at(1,17));cm(t,'Ready for review — added pagination examples.',at(1,17,5));
 const p4=t=mk({title:'Push notification opt-in flow',project:'Mobile App',priority:'high',tags:['mobile','ux'],url:'https://linear.app/acme/issue/MOB-77',estimate:6,due:dd(4)},at(10,14));
  ss(t,'s2',at(7,9));tm(t,at(7,9,30),150,'Screens');const c4=cm(t,'Draft copy: "Get notified when your order ships"',at(6,12));cd(t,c4,at(6,12,10));ss(t,'s4',at(2,16));cm(t,'Blocked: waiting on legal to approve the permission prompt copy.',at(2,16,5));
 t=mk({title:'Quarterly report deck for Acme',project:'Client – Acme',tags:['client'],url:'https://docs.google.com/presentation/d/acme-q4',due:dd(5),estimate:3},at(2,11));
  cm(t,'Need Q4 numbers from finance by Thursday.',at(2,11,30));
 t=mk({title:'Migrate CI to GitHub Actions',project:'Internal Tools',priority:'low',tags:['devops'],url:'https://github.com/acme/web/pull/455',estimate:6},at(20,10));
  ss(t,'s2',at(19,10));tm(t,at(19,10),180);tm(t,at(17,14),120);ss(t,'s5',at(15,18));
 t=mk({title:'Onboarding email sequence',tags:['marketing'],estimate:4,due:dd(6)},at(4,15));
  ss(t,'s2',ago(3));tm(t,ago(3),60,'Email 1 & 2 drafts');
 t=mk({title:'Crash on Android 14 when uploading photo',project:'Mobile App',priority:'high',tags:['bug','android'],url:'https://sentry.io/acme/mobile/issues/3391',estimate:3,due:dd(0)},at(1,9,30));
  fl(t,'Priority','High','Urgent',at(1,9,45));t.priority='urgent';ss(t,'s2',at(1,10));tm(t,at(1,10),100,'Stack trace analysis');cm(t,'Happens only with the photo picker on API 34 (partial media access).',at(1,12));cm(t,'Workaround pushed to branch fix/photo-picker.',ago(2));
 t=mk({title:'Update dependencies & security audit',project:'Internal Tools',priority:'low',tags:['devops','security'],estimate:2},at(6,16));
 t=mk({title:'Prepare sprint retro notes',project:'Internal Tools',priority:'none',tags:['meeting'],estimate:1},at(3,10));
  ss(t,'s2',at(1,9));tm(t,at(1,9),45);ss(t,'s5',at(1,9,50));
 t=mk({title:'Homepage hero A/B test',tags:['growth'],url:'https://app.optimizely.com/exp/hero',due:dd(-1),estimate:2},at(8,11));
 const sub=(p,o,c)=>{const k=mk({project:p.project,parentId:p.id,...o},c);fl(p,'Subtasks','','Added '+k.id+' '+k.title,c);return k;};
 let k=sub(p1,{title:'Pricing table component',tags:['frontend'],estimate:3},at(11,10));ss(k,'s2',at(6,11));tm(k,at(5,10),90,'Table + tiers');ss(k,'s5',at(3,17));
 k=sub(p1,{title:'Annual / monthly toggle',tags:['frontend'],estimate:2,due:dd(1)},at(11,10,5));ss(k,'s2',at(2,10));tm(k,at(2,10),70);cm(k,'Discount badge shows 20% — confirm with marketing.',at(2,11));
 k=sub(p1,{title:'FAQ accordion',estimate:1,due:dd(2)},at(11,10,10));
 k=sub(p4,{title:'Permission prompt copy (legal sign-off)',priority:'high',due:dd(1)},at(7,9,10));ss(k,'s4',at(2,16));
 k=sub(p4,{title:'Opt-in screen UI',tags:['ux'],estimate:3},at(7,9,15));ss(k,'s2',at(6,10));tm(k,at(6,10),110,'Screens v1');ss(k,'s3',at(4,15));
 {const by=s=>S.tasks.find(x=>x.title.startsWith(s)),lk=(a,b,rel,w)=>{if(!a||!b)return;a.activity.push({type:'linked',rel,other:b.id,at:w});b.activity.push({type:'linked',rel:REL_INV[rel],other:a.id,at:w});};
  lk(by('Homepage hero'),by('Redesign pricing'),'blocked_by',at(3,11));lk(by('Onboarding email'),by('Push notification'),'link',at(2,15));
  lk(by('Migrate CI'),by('Update dependencies'),'blocks',at(4,10));}
 S.tasks.forEach(t=>{t.activity.forEach(e=>e.id=e.id||uuid());t.activity.sort((a,b)=>a.at-b.at);t.updated=t.activity[t.activity.length-1].at;});
 {const fri=new Date();fri.setDate(fri.getDate()+((5-fri.getDay()+7)%7));fri.setHours(17,0,0,0);if(fri.getTime()<=now())fri.setDate(fri.getDate()+7);
  const tk=S.tasks.find(x=>x.title.startsWith('Crash on Android')),qr=S.tasks.find(x=>x.title.startsWith('Quarterly report'));
  addRem({title:'Submit weekly timesheet',at:fri.getTime(),repeat:'weekly'},1);
  if(tk)addRem({taskId:tk.id,at:Math.ceil((now()+HOUR)/MIN)*MIN,note:'Check whether the fix reached the beta build'},1);
  if(qr&&qr.due)addRem({taskId:qr.id,at:anchorAt(qr,1,'09:00'),anchor:'due',days:1,time:'09:00'},1);}
 render();flash('Sample data loaded');}
