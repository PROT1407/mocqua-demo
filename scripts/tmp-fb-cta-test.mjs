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
let feedId='', photoId='';
async function main(){
 if(!token||(process.env.FB_PAGE_ID||'').trim()!==P)throw new Error('Wrong page');
 try{
  const photo=await api('POST',P+'/photos',{url:'https://mocqua.com/m/mit-thai-say-gion-fresh-healthy-tet/share.jpg?v=tqak1k',published:'false'});
  log('Upload unpublished photo',photo);
  photoId=photo.data?.id||'';
  if(photo.data?.post_id)feedId=photo.data.post_id;
  if(!photo.ok||!photoId)return;
  const c=await api('POST',P+'/feed',{
   message:'[Mộc Quả test] Bài ảnh ẩn kiểm tra nút nhắn tin '+process.env.GITHUB_RUN_ID,
   published:'false',
   attached_media:JSON.stringify([{media_fbid:photoId}]),
   call_to_action:JSON.stringify({type:'MESSAGE_PAGE',value:{app_destination:'MESSENGER'}})
  });
  log('Create feed',c);
  feedId=c.data?.id||feedId;
  if(feedId)log('Read feed',await api('GET',feedId,null,'id,call_to_action,is_published'));
 }finally{
  for(const [kind,id,dependent] of [['feed',feedId,true],['photo',photoId,!!feedId]]){
   if(!id)continue;
   try{
    let r=await api('DELETE',id);
    log('DELETE '+kind+' '+id,r);
    const gone=x=>!x.ok&&x.data?.error?.code===100&&x.data?.error?.error_subcode===33;
    if(!(r.ok&&r.data?.success===true)&&!(dependent&&gone(r))){
      await new Promise(resolve=>setTimeout(resolve,2000));
      r=await api('DELETE',id);log('DELETE retry '+kind+' '+id,r);
      if(!(r.ok&&r.data?.success===true)&&!(dependent&&gone(r)))process.exitCode=1;
    }
   }catch(e){log('DELETE error '+id,e.message);process.exitCode=1;}
  }
 }
}
main().catch(e=>{log('ERROR',e.message);process.exitCode=1;});
