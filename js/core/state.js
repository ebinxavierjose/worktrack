/* ---------- state ---------- */
const S={
 statuses:[
  {id:'s1',name:'To Do',color:'#87909e',done:false},
  {id:'s2',name:'In Progress',color:'#4194f6',done:false},
  {id:'s6',name:'Paused',color:'#f5a623',done:false},
  {id:'s3',name:'In Review',color:'#0b7285',done:false},
  {id:'s4',name:'Blocked',color:'#e5484d',done:false},
  {id:'s5',name:'Done',color:'#2fb16c',done:true},
 ],
 priorities:[
  {id:'urgent',name:'Urgent',color:'#c8363b',rank:4},{id:'high',name:'High',color:'#c2410c',rank:3},
  {id:'normal',name:'Normal',color:'#2449c4',rank:2},{id:'low',name:'Low',color:'#5b6371',rank:1},
  {id:'none',name:'None',color:'#6b7280',rank:0}],
 projects:['Website Revamp','Mobile App','Internal Tools','Client – Acme'],
 tasks:[],
 timer:{taskId:null,running:false,segStart:null,session:0},
 auto:{on:true,from:'s1',to:'s2',rules:[{id:'r1',on:true,when:'start',from:'s1',to:'s2'},{id:'r4',on:false,when:'start',from:'s6',to:'s2'},{id:'r2',on:false,when:'pause',from:'s2',to:'s6'},{id:'r3',on:false,when:'daily',from:'',to:'s6'}],stopOn:false,stopAt:'19:00'},
 sbc:false,editTitle:null,reminders:[],rf:{title:'',note:'',at:null,repeat:'none',taskId:'',edit:null,anchor:null},rconf:null,remShowDone:false,remSound:true,views:{__all:{hidden:[]},__widths:{}},theme:'system',fs:1.15,
 view:'list',open:null,full:false,tab:'comments',editing:null,confirm:null,draft:{},
 list:{q:'',status:[],priority:[],project:'',tag:'',due:'',showDone:true,rules:[],group:'status',sorts:[],subMode:'nested',collapsed:{},layout:'list',kcol:{},kmore:{},view:'',allState:{}},
 report:{preset:'7d',from:'',to:'',unit:'',cust:null,mode:'task',expanded:{},toStatus:[],
   types:{status:true,comment_add:true,comment_edit:true,comment_delete:true,field:true,time:true,created:true}},
};
const FIELD_LABEL={title:'Title',desc:'Description',priority:'Priority',project:'Project',tags:'Tags',url:'URL',start:'Start date',due:'Due date',estimate:'Estimate'};
const st=id=>S.statuses.find(s=>s.id===id)||{id,name:'(deleted)',color:'#999',done:false};
const pr=id=>S.priorities.find(p=>p.id===id)||S.priorities[4];
const task=id=>S.tasks.find(t=>t.id===id);
const isDone=t=>st(t.status).done;
function log(t,e){e.id=uuid();e.at=e.at||now();t.activity.push(e);t.updated=e.at;}
