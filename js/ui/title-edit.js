/* ---------- inline title edit ---------- */
function editTitle(ev,id){ev.stopPropagation();S.editTitle=id;renderListBody();const el=$('#te-'+id);if(el){el.focus();el.select();}}
function commitTitle(id,v){if(S.editTitle!==id)return;S.editTitle=null;const t=task(id);if(v.trim()&&v.trim()!==t.title)setField(id,'title',v);else renderListBody();}
