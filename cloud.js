// Вход и общая база (Supabase) для сайта на своём адресе. Доступ защищают правила базы, не этот файл.
window.GCLOUD=(()=>{
const c=supabase.createClient(GNOMES.url,GNOMES.key,{auth:{flowType:'pkce'}}),q=t=>c.from('gnome_'+t),B=()=>c.storage.from('gnomes');
const ok=async p=>{const{data,error}=await p;if(error)throw error;return data};
let A,row=false;const api={user:null,admin:false,free:false,status:{},queue:{photos:[],added:[]}};
async function pub(){const[h,p,g]=await Promise.all([ok(q('hunters').select('id,name,avatar,made,found,photos').order('found',{ascending:false}).order('photos',{ascending:false}).limit(200)),ok(q('photos').select('user_id,gnome_id,path').eq('status','approved').limit(1000)),ok(q('added').select('id,name,x,y').eq('status','approved').limit(1000))]);
  const H={},S={},C={};h.forEach(x=>H[x.id]={n:x.name,a:x.avatar,c:x.found,p:x.photos,m:Array.isArray(x.made)?x.made.slice(-6):[]});
  p.forEach(x=>{if(x.user_id!=api.user?.id)(S[x.gnome_id]??={photos:[]}).photos.push('s:'+x.path)});g.forEach(x=>C[x.id]={n:x.name,x:x.x,y:x.y});
  A.public(H,S,C)}
async function own(){const u=api.user.id,[h,pr,f,p,r,g]=await Promise.all([ok(q('hunters').select('id,name,avatar,made').eq('id',u).maybeSingle()),ok(q('private').select('favs,games').eq('id',u).maybeSingle()),ok(q('finds').select('gnome_id,found_on,note').limit(1000)),ok(q('photos').select('gnome_id,path,status').eq('user_id',u).limit(1000)),ok(q('routes').select('id,name,ids').limit(200)),ok(q('added').select('id,name,x,y').eq('user_id',u).limit(200))]);
  const F={},R={},C={};f.forEach(x=>F[x.gnome_id]={date:x.found_on,note:x.note,photos:[]});api.status={};p.forEach(x=>{api.status['s:'+x.path]=x.status;F[x.gnome_id]?.photos.push('s:'+x.path)});r.forEach(x=>R[x.id]={n:x.name,ids:x.ids});g.forEach(x=>C[x.id]={n:x.name,x:x.x,y:x.y,mine:1});
  row=!!h;A.own(F,R,C,h&&{n:h.name,a:h.avatar,m:h.made,f:pr?.favs||[],g:pr?.games||[]});if(!h)await api.me(A.me());
  api.admin=!!await ok(c.rpc('gnome_is_admin'));api.free=api.admin||(await c.rpc('gnome_publishes').then(r=>r.data,()=>false))===true;if(api.admin)await review()}
// Своё администратор и доверенные авторы публикуют сразу. Если не вышло, оно просто останется на проверке.
const live=async(t,id)=>{if(api.free)await c.rpc('gnome_go_live',{what:t,item:id}).then(()=>{},()=>{})};
async function review(){const[p,g]=await Promise.all([ok(q('photos').select('id,gnome_id,path').eq('status','pending').limit(100)),ok(q('added').select('id,name,x,y').eq('status','pending').limit(100))]);api.queue={photos:p,added:g}}
Object.assign(api,{
async init(a){A=a;const{data:{session}}=await c.auth.getSession();api.user=session?.user||null;await Promise.all([pub(),api.user&&own()])},
refresh:pub,
signIn(){const to=new URL(location.href);to.hash='';['code','error','error_code','error_description'].forEach(k=>to.searchParams.delete(k));return c.auth.signInWithOAuth({provider:'google',options:{redirectTo:to.href}})},
async signOut(){await c.auth.signOut({scope:'local'});location.reload()},
async save(t,id,v){const u=api.user.id;
  if(t=='finds'){if(v)return ok(q('finds').upsert({user_id:u,gnome_id:id,found_on:v.date,note:v.note||''},{onConflict:'user_id,gnome_id'}));
    const p=await ok(q('photos').select('path').eq('user_id',u).eq('gnome_id',id));if(p.length){await ok(B().remove(p.map(x=>x.path)));await ok(q('photos').delete().eq('user_id',u).eq('gnome_id',id))}return ok(q('finds').delete().eq('user_id',u).eq('gnome_id',id))}
  if(t=='custom')return v?ok(q('added').insert({id,user_id:u,name:v.n||'',x:v.x,y:v.y})).then(()=>live('added',id)):ok(q('added').delete().eq('id',id));
  return v?ok(q('routes').upsert({id,user_id:u,name:v.n.slice(0,120),ids:v.ids})):ok(q('routes').delete().eq('id',id))},
async photo(b,gid){const u=api.user.id,id=crypto.randomUUID(),path=u+'/'+id+'.jpg';await ok(q('photos').insert({id,user_id:u,gnome_id:gid,path}));
  try{await ok(B().upload(path,b,{contentType:'image/jpeg'}))}catch(e){await q('photos').delete().eq('id',id);throw e}
  await live('photos',id);const r=await q('photos').select('status').eq('id',id).maybeSingle();api.status['s:'+path]=r.data?.status||'pending';return's:'+path},
async urls(l){return Object.fromEntries((await ok(B().createSignedUrls(l,3600))).filter(x=>x.signedUrl).map(x=>[x.path,x.signedUrl]))},
async me(m){if(!api.user)return;const id=api.user.id,v={name:(m.n||'').trim().slice(0,30)||'Krasnal',avatar:m.a,made:m.m||[]};
  if(row)await ok(q('hunters').update(v).eq('id',id));else{await ok(q('hunters').insert({id,...v}));row=true}
  await ok(q('private').upsert({id,favs:m.f||[],games:m.g||[]}))},
async game(v){await ok(q('games').upsert({...v,user_id:api.user.id,updated_at:new Date().toISOString()},{onConflict:'code,user_id'}))},
async rivals(code){return ok(q('games').select('user_id,team,name,avatar,started,finished,done').eq('code',code).gt('updated_at',new Date(Date.now()-864e5).toISOString()))},
async judge(t,id,yes){await ok(q(t).update({status:yes?'approved':'rejected'}).eq('id',id));await Promise.all([review(),pub()])},
async wipe(){const u=api.user.id,p=await ok(q('photos').select('path').eq('user_id',u));if(p.length)await ok(B().remove(p.map(x=>x.path)));for(const[t,k]of[['photos','user_id'],['added','user_id'],['finds','user_id'],['routes','user_id'],['games','user_id'],['private','id'],['hunters','id']])await ok(q(t).delete().eq(k,u))}
});return api})();
