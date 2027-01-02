const G='https://graph.facebook.com/v21.0';
const P='1441431622387090';
const token=(process.env.FB_PAGE_ACCESS_TOKEN||'').trim();
const clean=v=>{let s=typeof v==='string'?v:JSON.stringify(v); s=String(s??''); if(token)s=s.split(token).join('***'); return s.replace(/EAA[A-Za-z0-9]+/g,'***');};
const log=(k,v)=>console.log(k+': '+clean(v));
async function api(method,path,body,fields){
 const u=new URL(G+'/'+path); if(fields)u.searchParams.set('fields',fields);
 const r=await fetch(u,{method,headers:{authorization:'Bearer '+token},body:body?new URLSearchParams(body):undefined,signal:AbortSignal.timeout(60000)});
 const data=await r.json().catch(()=>({}));
 return {ok:r.ok&&!data.error,status:r.status,data};
}
async function del(id){
 try{
  let r=await api('DELETE',id);
  log('DELETE '+id,r);
  if(!r.ok && r.data?.error?.code===100 && r.data?.error?.error_subcode===33){log('Already gone',id);return;}
  if(!r.ok||r.data?.success!==true){
   await new Promise(r=>setTimeout(r,2000));
   r=await api('DELETE',id); log('DELETE retry '+id,r);
   if(!(r.ok&&r.data?.success===true)&&!(r.data?.error?.code===100&&r.data?.error?.error_subcode===33))process.exitCode=1;
  }
 }catch(e){log('DELETE error '+id,e.message);process.exitCode=1;}
}
async function main(){
 if(!token||(process.env.FB_PAGE_ID||'').trim()!==P)throw new Error('Wrong page');
 let ids=[];
 try{
  const c=await api('POST',P+'/photos',{
   url:'https://mocqua.com/m/mit-thai-say-gion-fresh-healthy-tet/share.jpg?v=tqak1k',
   caption:'[Mộc Quả test] Bài ảnh ẩn kiểm tra nút nhắn tin '+process.env.GITHUB_RUN_ID,
   published:'false',
   call_to_action:JSON.stringify({type:'MESSAGE_PAGE',value:{app_destination:'MESSENGER'}})
  });
  log('Create photo',c);
  if(c.data?.post_id)ids.push(c.data.post_id);
  if(c.data?.id&&!ids.includes(c.data.id))ids.push(c.data.id);
  if(!c.ok){log('Photo result','REJECTED');return;}
  for(const id of ids){
   log('Read '+id,await api('GET',id,null,'id'));
  }
  if(c.data?.post_id){
   log('Read post',await api('GET',c.data.post_id,null,'id,call_to_action,is_published'));
  }
  if(c.data?.id){
   log('Read photo',await api('GET',c.data.id,null,'id,call_to_action'));
  }
 }finally{
  if(ids[0])await del(ids[0]);
  // Unpublished photos may not return a post_id. Delete the photo itself too.
  for(const id of ids.slice(0,1)===ids?[]:(ids[0]===ids[1]?[]:[ids[1]])){
    try{
      const r=await api('DELETE',id);
      log('DELETE photo '+id,r);
      if(!r.ok && !(r.data?.error?.code===100 && r.data?.error?.error_subcode===33))process.exitCode=1;
    }catch(e){log('DELETE photo error',e.message);process.exitCode=1;}
  }
 }
}
main().catch(e=>{log('ERROR',e.message);process.exitCode=1;});
