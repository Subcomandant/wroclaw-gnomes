{
const $=i=>document.getElementById(i),esc=s=>String(s??'').replace(/[&<>"']/g,c=>'&#'+c.charCodeAt(0)+';');
const LAT0=51.1125,LON0=17.05,KY=110540,KX=Math.cos(LAT0*Math.PI/180)*111320;
const toLL=(x,y)=>[(y/KY+LAT0).toFixed(6),(x/KX+LON0).toFixed(6)],toXY=(la,lo)=>[(lo-LON0)*KX,(la-LAT0)*KY];
const{t,gn,num,date:nice}=window.I18N;
const km=m=>m<950?num(Math.round(m/10)*10)+' '+t('м'):num(m/1000,1)+' '+t('км');
const walk=(m,n)=>{const k=Math.round((m/70+n*2)/5)*5||5;return k<60?t('{n} мин',{n:k}):t('{n} ч',{n:Math.floor(k/60)})+(k%60?' '+t('{n} мин',{n:k%60}):'')};
const today=()=>{const d=new Date;return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')};
const GNOME='<svg viewBox="0 0 36 44" aria-hidden="true"><path d="M18 1C12 8 7 16 6 23h24C29 15 25 7 18 1Z" fill="#cf2f26"/><path d="M18 1c3 7 5 14 5 22h7C29 15 25 7 18 1Z" fill="#a51f1b"/><path d="M8 23h20v6H8z" fill="#f3b98f"/><path d="M6 25c0 11 5 18 12 18s12-7 12-18c-3 3-5 3-7 2-2-1-3-1-5 1-2-2-3-2-5-1-2 1-4 1-7-2Z" fill="#fff"/><circle cx="18" cy="27" r="3" fill="#e08d63"/><circle cx="13" cy="25" r="1.3" fill="#2b1620"/><circle cx="23" cy="25" r="1.3" fill="#2b1620"/></svg>';

// Готовые маршруты: id гномов из OpenStreetMap; порядок обхода считается по улицам.
const PRESETS=[
{k:'rynek',n:'Рынок за час',t:'Самая плотная гномья площадь. Хорошо для первого раза и с маленькими детьми.',ids:'309274935 309596820 4977063855 309274947 312606368 309274927 309274938 312606372 300461008 2447609556 315946289 307809125 4977302958 309274944'},
{k:'old',n:'Старожилы',t:'Папа Краснал 2001 года и гномы, появившиеся в 2005–2006-м, с которых всё началось.',ids:'309596819 1830698864 312606374 300461008 300461046 4977194731 4523983989 4977047040 4977051491'},
{k:'food',n:'Вкусный маршрут',t:'Пероги, рогалик, пряник, карамель, шашлык: гномы, которые думают о еде.',ids:'309274927 307809138 4976092416 14138276942 11142405503 4970435443 12057997437 6168994391 4969157441 9480599549 12379385491'},
{k:'uni',n:'Университет и Одра',t:'Учёные, судьи и моряки между университетом и рекой.',ids:'300461046 13786671245 6168994391 6126926642 6126926641 13370077529 4976055988 4975735296 7356647177 8677573702 4977194731 4974147870 4974149947 4970104972'},
{k:'isl',n:'Острова и Тумский',t:'Мосты, вода и тихие улочки. Лучше ближе к вечеру.',ids:'4523885889 4523983989 9705795336 9705795337 4977063856 9707094895 9707076235 4970314539 4969863246 5666932645 5666958185 4984316089 4968235658 4977302960 9094728400'},
{k:'music',n:'Театр, музыка и парк',t:'Оркестр у филармонии, водяные гномы в фонтане и книголюб рядом.',ids:'4741056158 6606597136 2364033717 311407954 2364033718 7356982347 11038632449 2364043054 4977596989'},
{k:'station',n:'С вокзала на Рынок',t:'Сошёл с поезда и сразу в игру: от Главного вокзала до центра.',ids:'9004787910 10129084311 10753088376 10129084310 10238037076 4970038882 6572386980 6539942026 4970314540 9707063653 4970091809 4968235663 8933200751 2364043054 309596819'}
].map(p=>({...p,ids:p.ids.split(' ')}));

let G=[],BY={},names=[],places=[],tab='map',sel=null,me=null,mode=null,draft=null,route=null,q='',flt='all',confirmDel='',note='';
let gen={from:'rynek',n:10,left:true};
const START={rynek:['Рынок, ратуша',-1262,-306],station:['Главный вокзал',-945,-1500],most:['Тумский мост',-540,215]};
const S={finds:{},custom:{},routes:{},shared:{},mode:'wait',msg:''};

// ---------- хранилище: общая база артефакта либо память браузера ----------
const LS={get(k){try{return JSON.parse(localStorage.getItem('gnomes.'+k))||{}}catch{return{}}},set(k,v){try{localStorage.setItem('gnomes.'+k,JSON.stringify(v));return true}catch{return false}}};
const idb=()=>new Promise((ok,no)=>{const r=indexedDB.open('gnomes',1);r.onupgradeneeded=()=>r.result.createObjectStore('p');r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)});
const idbDo=async(m,f)=>{const d=await idb();return new Promise((ok,no)=>{const t=d.transaction('p',m),r=f(t.objectStore('p'));t.oncomplete=()=>ok(r.result);t.onerror=()=>no(t.error)})};
let db=null,assets=null,uid=null,hunters={},theirs={};const subs=new Set;
const mine=()=>uid?'hunters/'+uid+'/finds':'finds',root=c=>c=='finds'?mine():c;
const useLocal=()=>{S.mode='local';S.finds=LS.get('finds');S.custom=LS.get('custom');S.routes=LS.get('routes')};
const CL=window.GCLOUD;let added={},loc=0;
// свой адрес сайта: без входа всё остаётся в браузере, после входа переезжает в базу
async function cloudStart(){const A={me:()=>ME,
  public(h,sh,cu){hunters=h;S.shared=sh;added=cu;S.custom={...added,...S.custom}},
  own(f,ro,cu,p){loc=Object.keys(LS.get('finds')).length;uid=CL.user.id;S.finds=f;S.routes=ro;S.custom={...added,...cu};if(p){ME={n:String(p.n||''),a:{...p.a},g:[...p.g],m:[...p.m],f:[...p.f]};LS.set('me',ME);meHead()}}};
  try{await CL.init(A);if(CL.user)S.mode='sb'}catch(e){console.error(e);S.msg='Нет связи с общим альбомом. Обнови страницу чуть позже.';if(CL.user)S.mode='wait'}}
async function moveLocal(){const f=LS.get('finds'),cu=LS.get('custom'),ro=LS.get('routes');
  for(const[i,v]of Object.entries(cu)){if(!S.custom[i])await save('custom',i,v);delete cu[i];LS.set('custom',cu)}
  for(const[i,v]of Object.entries(f)){const ph=[...(S.finds[i]?.photos||[])];if(!S.finds[i])await save('finds',i,{date:v.date||today(),note:v.note||'',photos:[]});
    for(const p of[...(v.photos||[])]){const b=p[0]=='l'&&await idbDo('readonly',s=>s.get(p.slice(2)));if(b)ph.push(await putPhoto(b,i));v.photos=v.photos.filter(x=>x!=p);LS.set('finds',f)}
    S.finds={...S.finds,[i]:{...S.finds[i],photos:ph}};delete f[i];LS.set('finds',f);loc=Object.keys(f).length;render()}
  for(const[i,v]of Object.entries(ro)){if(!S.routes[i])await save('routes',i,v);delete ro[i];LS.set('routes',ro)}}
const ready=(async()=>{
  if(!window.claude?.use){useLocal();if(CL){await null;await cloudStart()}return}
  db=await claude.use('db').catch(()=>null);
  if(!db){useLocal();return}
  const user=await claude.use('user').catch(()=>null),can=await user?.can?.('data.write').catch(()=>null);
  uid=await user?.id?.().catch(()=>null)||null;
  assets=await claude.use('assets').catch(()=>null);
  const rw=can!==false;if(!rw)useLocal();
  await new Promise(done=>{
    let n=3;const t=setTimeout(()=>{S.msg='Общий альбом пока не отвечает, показываю то, что есть.';sync()},10000);
    for(const c of ['finds','custom','routes'])db.collection(root(c)).onSnapshot(s=>{
      const o={};s.docs.forEach(d=>o[d.id]=d.data());
      if(rw)S[c]=o;else if(c!='finds')S[c]={...o,...LS.get(c)};
      if(!s.metadata.fromCache){S.msg='';if(!--n){clearTimeout(t);done()}}
      sync()},()=>{clearTimeout(t);S.msg='Нет связи с общим альбомом. Обнови страницу чуть позже.';sync();done()});
  });
  if(rw)S.mode='db';
  // рейтинг: у каждого охотника свой документ и свои находки; чужие фото видны в карточке гнома
  db.collection('hunters').onSnapshot(s=>{hunters={};s.docs.forEach(d=>hunters[d.id]=d.data());
    for(const h of Object.keys(hunters))if(h!=uid&&!subs.has(h)&&subs.size<30){subs.add(h);db.collection('hunters/'+h+'/finds').onSnapshot(q=>{theirs[h]=q.docs.map(d=>[d.id,d.data()]);const o={};for(const l of Object.values(theirs))for(const[i,f]of l){o[i]??={photos:[]};o[i].photos.push(...(f.photos||[]))}S.shared=o;sync()},()=>{})}
    sync()},()=>{});
})();
ready.then(async()=>{sync();score();if(S.mode!='db'||!uid||S.msg)return;
  try{const u=await claude.use('user');if(!await u.isOwner())return;const old=await db.collection('finds').get();if(old.metadata.fromCache)return;
    for(const d of old.docs){const p='hunters/'+uid+'/finds/'+d.id,c=await db.doc(p).get();if(!c.exists)await db.doc(p).set({...d.data(),by:ME.n});await db.doc('finds/'+d.id).delete()}}catch{}});
async function save(c,id,v){
  await ready;
  if(S.mode=='wait')throw Error(t('Нет связи с альбомом. Попробуй ещё раз.'));
  if(S.mode=='db'){const r=db.doc(root(c)+'/'+id);if(v)await r.set(v);else await r.delete()}
  if(S.mode=='sb')try{await CL.save(c,id,v)}catch(e){console.error(e);throw Error(t('Не сохранилось. Попробуй ещё раз.'))}
  const o={...S[c]};if(v)o[id]=v;else delete o[id];S[c]=o;
  if(S.mode=='local'&&!LS.set(c,o))throw Error(t('Браузер не даёт сохранить отметку.'));
  sync();if(c=='finds')score()}
async function putPhoto(b,gid){await ready;
  if(S.mode=='sb')try{return await CL.photo(b,gid)}catch(e){console.error(e);throw Error(t('Не сохранилось. Попробуй ещё раз.'))}
  if(S.mode=='db'){if(!assets)throw Error(t('Загружать фото здесь может только владелец сайта и приглашённые редакторы.'));return 'a:'+(await assets.upload(b)).id}
  const k=Date.now()+'-'+Math.random().toString(36).slice(2,7);await idbDo('readwrite',s=>s.put(b,k));return 'l:'+k}
const blobs={};
async function cloudUrls(im){const need=[...new Set(im.map(i=>i.dataset.p))].filter(p=>!blobs[p]||blobs[p].t<Date.now());if(need.length)try{const u=await CL.urls(need.map(p=>p.slice(2)));for(const p of need)if(u[p.slice(2)])blobs[p]={u:u[p.slice(2)],t:Date.now()+3e6}}catch{}
  im.forEach(i=>{const b=blobs[i.dataset.p];if(b)i.src=b.u;else i.remove()})}
function fillPhotos(root){const im=[...root.querySelectorAll('img[data-p^="s:"]')];if(im.length&&CL)cloudUrls(im);root.querySelectorAll('img[data-p]:not([data-p^="s:"])').forEach(async i=>{const p=i.dataset.p;
  if(p[0]=='a')i.src='/_blob/'+encodeURIComponent(p.slice(2));
  else{try{blobs[p]??=URL.createObjectURL(await idbDo('readonly',s=>s.get(p.slice(2))));i.src=blobs[p]}catch{i.remove()}}})}
const found=g=>!!S.finds[g.id],nm=g=>g.n||t('Безымянный гном'),where=g=>g.s?(/^(Plac|Rynek|Bulwar|Promenada|Most|Aleja|Wyspa)/i.test(g.s)?g.s:'ul. '+g.s):'';

// ---------- карта ----------
const base=$('base'),over=$('over'),M=$('main'),bc=base.getContext('2d'),oc=over.getContext('2d');
const V={x:-1240,y:-330,s:1},CH=600,chunks=new Map;let W=0,H=0,dpr=1,BV=null,baseT=0,lastBase=0,drawn=[];
const dec=a=>{const o=[];let x=0,y=0;for(let i=0;i<a.length;i+=2){x+=a[i];y+=a[i+1];o.push(x/10,y/10)}return o};
const chunk=(x,y)=>{const k=Math.floor(x/CH)+','+Math.floor(y/CH);let c=chunks.get(k);if(!c)chunks.set(k,c={green:new Path2D,plaza:new Path2D,bld:new Path2D,road:Array.from({length:6},()=>new Path2D),lab:[],x:Math.floor(x/CH)*CH,y:Math.floor(y/CH)*CH});return c};
const water=new Path2D;
const line=(p,f,z)=>{p.moveTo(f[0],-f[1]);for(let i=2;i<f.length;i+=2)p.lineTo(f[i],-f[i+1]);if(z)p.closePath()};
const NX=[],NY=[],AD=[],NI=new Map,SEG=[];
const node=(x,y)=>{const k=x+','+y;let i=NI.get(k);if(i==null){i=NX.length;NI.set(k,i);NX.push(x);NY.push(y);AD.push([])}return i};
function addRoad(r){const cl=r[0],f=dec(r.slice(2)),c=chunk(f[0],f[1]);line(c.road[cl],f);
  let a=node(f[0],f[1]),L=0,best=0,bi=0;
  for(let i=2;i<f.length;i+=2){const b=node(f[i],f[i+1]),d=Math.hypot(NX[a]-NX[b],NY[a]-NY[b]);
    if(d>0){AD[a].push(b,d);AD[b].push(a,d);SEG.push(a,b)}L+=d;if(d>best){best=d;bi=i}a=b}
  if(r[1]>=0&&cl<4&&L>40)c.lab.push([names[r[1]],(f[bi]+f[bi-2])/2,(f[bi+1]+f[bi-1])/2,Math.atan2(-(f[bi+1]-f[bi-1]),f[bi]-f[bi-2]),L,cl])}
const col={};function colors(){const p=document.createElement('i');M.append(p);for(const k of ['land','water','green','bld','road','edge','foot','lab','ink','bg','red']){p.style.color='var(--'+k+')';col[k]=getComputedStyle(p).color}p.remove()}
const PAD=.3;
function drawBase(){
  lastBase=performance.now();const w=W*(1+2*PAD),h=H*(1+2*PAD),r=Math.min(dpr,2);
  if(base.width!=Math.round(w*r)||base.height!=Math.round(h*r)){base.width=Math.round(w*r);base.height=Math.round(h*r);base.style.width=w+'px';base.style.height=h+'px'}
  BV={x:V.x,y:V.y,s:V.s};const c=bc,s=V.s;c.setTransform(1,0,0,1,0,0);c.fillStyle=col.land;c.fillRect(0,0,base.width,base.height);
  c.setTransform(s*r,0,0,s*r,(w/2-V.x*s)*r,(h/2+V.y*s)*r);
  const x0=V.x-w/2/s-400,x1=V.x+w/2/s+400,y0=V.y-h/2/s-400,y1=V.y+h/2/s+400,vis=[...chunks.values()].filter(k=>k.x+CH>x0&&k.x<x1&&k.y+CH>y0&&k.y<y1);
  c.lineJoin=c.lineCap='round';
  c.fillStyle=col.green;vis.forEach(k=>c.fill(k.green,'evenodd'));c.fillStyle=col.water;c.fill(water,'evenodd');
  if(s>.25){c.fillStyle=col.road;vis.forEach(k=>c.fill(k.plaza,'evenodd'));c.fillStyle=col.bld;vis.forEach(k=>c.fill(k.bld,'evenodd'))}
  const st=(cl,px,cc)=>{c.lineWidth=px/s;c.strokeStyle=cc;vis.forEach(k=>c.stroke(k.road[cl]))};
  if(s>.7){c.setLineDash([3/s,3/s]);st(4,1.2,col.foot);c.setLineDash([])}
  const ws=[Math.max(2.2,11*s),Math.max(1.6,9*s),Math.max(.8,7*s),Math.max(.8,7*s),0,Math.max(.6,3.5*s)],o=s>.25?[5,3,2,1,0]:s>.08?[2,1,0]:[1,0];
  for(const i of o)if(i!=5||s>.5)st(i,ws[i]+(s>.25?2:1),col.edge);for(const i of o)if(i!=5||s>.5)st(i,ws[i],s>.25?col.road:col.foot);
  c.setTransform(r,0,0,r,0,0);c.textAlign='center';c.textBaseline='middle';c.fillStyle=col.lab;c.strokeStyle=col.land;c.lineWidth=3;
  const put=[],free=(x,y,d)=>put.every(p=>Math.hypot(p[0]-x,p[1]-y)>d);
  if(s<.35){c.font='500 13px Rubik,sans-serif';places.forEach(p=>{const x=(p[1]-V.x)*s+w/2,y=(V.y-p[2])*s+h/2;if(x>0&&x<w&&y>0&&y<h&&free(x,y,75)){put.push([x,y]);c.strokeText(p[0],x,y);c.fillText(p[0],x,y)}})}
  else{c.font='500 12px Rubik,sans-serif';const all=vis.flatMap(k=>k.lab).sort((a,b)=>a[5]-b[5]||b[4]-a[4]),seen={};
    for(const l of all){if(s<.8&&l[5]>1)continue;const x=(l[1]-V.x)*s+w/2,y=(V.y-l[2])*s+h/2;if(x<0||y<0||x>w||y>h||l[4]*s<l[0].length*5.5||!free(x,y,60)||(seen[l[0]]||[]).some(p=>Math.hypot(p[0]-x,p[1]-y)<320))continue;
      put.push([x,y]);(seen[l[0]]??=[]).push([x,y]);let a=l[3];if(a>Math.PI/2)a-=Math.PI;if(a<-Math.PI/2)a+=Math.PI;c.save();c.translate(x,y);c.rotate(a);c.strokeText(l[0],0,0);c.fillText(l[0],0,0);c.restore()}}
  place()}
function place(){if(!BV)return;const k=V.s/BV.s,w=W*(1+2*PAD),h=H*(1+2*PAD);base.style.transform=`translate(${W/2-(V.x-BV.x)*V.s-w/2*k}px,${H/2+(V.y-BV.y)*V.s-h/2*k}px) scale(${k})`}
const img=new Image;img.src='data:image/svg+xml,'+encodeURIComponent(GNOME.replace('<svg ','<svg xmlns="http://www.w3.org/2000/svg" width="108" height="132" '));img.onload=()=>dirty();
function pin(x,y,r,o){const c=oc;c.beginPath();c.arc(x,y,r,0,7);c.fillStyle=o.f?'#ffc82e':'#bfe2ef';c.shadowColor='#0005';c.shadowBlur=4;c.shadowOffsetY=1;c.fill();c.shadowColor='transparent';c.lineWidth=o.sel?4:1.5;c.strokeStyle=o.sel?'#cf2f26':'#2b162055';c.stroke();
  if(o.num!=null){c.fillStyle='#cf2f26';c.beginPath();c.arc(x,y,r-2,0,7);if(!o.f)c.fill();c.fillStyle=o.f?'#2b1620':'#fff';c.font='700 14px Rubik,sans-serif';c.fillText(o.num,x,y+1)}
  else if(img.complete)c.drawImage(img,x-r*.62,y-r*.8,r*1.24,r*1.52);
  if(o.f){c.beginPath();c.arc(x+r*.75,y-r*.7,7,0,7);c.fillStyle='#2b1620';c.fill();c.strokeStyle='#ffc82e';c.lineWidth=2;c.beginPath();c.moveTo(x+r*.75-3,y-r*.7);c.lineTo(x+r*.75-.5,y-r*.7+2.5);c.lineTo(x+r*.75+3.5,y-r*.7-2.5);c.stroke()}}
function drawOver(){
  const c=oc,s=V.s;c.setTransform(dpr,0,0,dpr,0,0);c.clearRect(0,0,W,H);c.textAlign='center';c.textBaseline='middle';c.lineJoin=c.lineCap='round';
  const X=x=>(x-V.x)*s+W/2,Y=y=>(V.y-y)*s+H/2;drawn=[];
  if(route?.path?.length){for(const[w,k]of[[9,'#fff'],[5,'#cf2f26']]){c.beginPath();for(const p of route.path){c.moveTo(X(p[0]),Y(p[1]));for(let i=2;i<p.length;i+=2)c.lineTo(X(p[i]),Y(p[i+1]))}c.lineWidth=w;c.strokeStyle=k;c.stroke()}}
  const inR=new Map((route?.ids||[]).map((id,i)=>[id,i+1])),r=s>1.6?19:s>.7?16:14,cells=new Map,solo=[];
  for(const g of G){const x=X(g.x),y=Y(g.y);if(x<-30||y<-30||x>W+30||y>H+30)continue;
    if(inR.has(g.id)||g.id==sel){solo.push([x,y,g]);continue}
    if(route&&mode!='pick')continue;
    if(flt=='left'&&found(g)||flt=='done'&&!found(g))continue;
    if(s>2.4){solo.push([x,y,g]);continue}
    const z=46/s,k=Math.floor(g.x/z)+','+Math.floor(g.y/z);let a=cells.get(k);if(!a)cells.set(k,a=[]);a.push([x,y,g])}
  for(const a of cells.values()){if(a.length==1){solo.push(a[0]);continue}
    const x=a.reduce((t,p)=>t+p[0],0)/a.length,y=a.reduce((t,p)=>t+p[1],0)/a.length,R=Math.min(26,14+a.length**.5*1.6);
    c.beginPath();c.arc(x,y,R,0,7);c.fillStyle='#cf2f26';c.fill();c.lineWidth=2.5;c.strokeStyle='#fff';c.stroke();c.fillStyle='#fff';c.font='700 14px Rubik,sans-serif';c.fillText(a.length,x,y+1);drawn.push({x,y,r:R,c:a.map(p=>p[2])})}
  solo.sort((a,b)=>(a[2].id==sel)-(b[2].id==sel));
  for(const[x,y,g]of solo){const n=inR.get(g.id),R=g.id==sel?r+5:n?15:r;pin(x,y,R,{f:hit(g),sel:g.id==sel,num:n});drawn.push({x,y,r:R,g});
    if(s>3&&g.n&&!route){c.font='500 12px Rubik,sans-serif';c.lineWidth=3;c.strokeStyle=col.land;c.fillStyle=col.ink;c.strokeText(g.n,x,y+R+10);c.fillText(g.n,x,y+R+10)}}
  if(me){const x=X(me[0]),y=Y(me[1]);c.beginPath();c.arc(x,y,17,0,7);c.fillStyle='#1769d233';c.fill();c.beginPath();c.arc(x,y,8,0,7);c.fillStyle='#1769d2';c.fill();c.lineWidth=3;c.strokeStyle='#fff';c.stroke()}
}
let raf=0;function dirty(b){if(b)BV=null;if(raf||!W)return;raf=requestAnimationFrame(()=>{raf=0;const mv=!BV||BV.x!=V.x||BV.y!=V.y||BV.s!=V.s;
  if(!BV)drawBase();else if(mv){place();clearTimeout(baseT);const off=Math.abs(V.x-BV.x)*V.s>W*PAD||Math.abs(V.y-BV.y)*V.s>H*PAD||V.s<BV.s*.65;if(off&&performance.now()-lastBase>200)drawBase();else baseT=setTimeout(drawBase,140)}drawOver()})}
const clamp=()=>{V.s=Math.min(8,Math.max(.03,V.s));V.x=Math.min(6500,Math.max(-10500,V.x));V.y=Math.min(6500,Math.max(-8000,V.y))};
const zoom=(k,x=W/2,y=H/2)=>{const wx=(x-W/2)/V.s,wy=(y-H/2)/V.s,o=V.s;V.s*=k;clamp();const f=o/V.s;V.x+=wx*(1-f);V.y-=wy*(1-f);dirty()};
let anim=0;function fly(x,y,s){cancelAnimationFrame(anim);const a={...V},t0=performance.now(),D=matchMedia('(prefers-reduced-motion:reduce)').matches?1:380;s=s||V.s;
  const f=t=>{const k=Math.min(1,Math.max(0,(t-t0)/D)),e=1-(1-k)**3;V.x=a.x+(x-a.x)*e;V.y=a.y+(y-a.y)*e;V.s=a.s*(s/a.s)**e;dirty();if(k<1)anim=requestAnimationFrame(f)};anim=requestAnimationFrame(f)}
const wide=()=>innerWidth>=900,cover=()=>!wide()&&!$('sheet').hidden?Math.min($('sheet').offsetHeight,H*.66):0;
function fit(pts){const xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),y0=Math.min(...ys),y1=Math.max(...ys),h=H-cover(),s=Math.min(3,(W-90)/(x1-x0+1),(h-90)/(y1-y0+1));fly((x0+x1)/2,(y0+y1)/2-cover()/2/s,s)}
const show=g=>{const s=Math.max(V.s,2.6);fly(g.x,g.y-cover()/2/s,s)};
const P=new Map;let moved=0,pinch=0;
over.onpointerdown=e=>{cancelAnimationFrame(anim);over.setPointerCapture(e.pointerId);if(!P.size)moved=0;P.set(e.pointerId,[e.offsetX,e.offsetY]);pinch=0};
over.onpointermove=e=>{const p=P.get(e.pointerId);if(!p)return;const dx=e.offsetX-p[0],dy=e.offsetY-p[1];
  if(P.size==1){moved+=Math.hypot(dx,dy);if(moved>6){V.x-=dx/V.s;V.y+=dy/V.s;clamp()}}
  P.set(e.pointerId,[e.offsetX,e.offsetY]);
  if(P.size==2){moved=99;const[a,b]=[...P.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];if(pinch){V.x-=(m[0]-pinch[1])/V.s;V.y+=(m[1]-pinch[2])/V.s;zoom(d/pinch[0],...m)}pinch=[d,...m]}dirty()};
over.onpointerup=over.onpointercancel=e=>{const one=P.size==1;P.delete(e.pointerId);pinch=0;if(one&&moved<=6&&e.type=='pointerup')tap(e.offsetX,e.offsetY)};
over.addEventListener('wheel',e=>{e.preventDefault();zoom(Math.exp(-e.deltaY*(e.ctrlKey?.01:.0018)),e.offsetX,e.offsetY)},{passive:false});
over.onkeydown=e=>{const d=80/V.s,k={ArrowLeft:[-d,0],ArrowRight:[d,0],ArrowUp:[0,d],ArrowDown:[0,-d]}[e.key];if(k){V.x+=k[0];V.y+=k[1];clamp();dirty();e.preventDefault()}else if(e.key=='+'||e.key=='=')zoom(1.4);else if(e.key=='-')zoom(1/1.4)};
function tap(x,y){const w=[(x-W/2)/V.s+V.x,V.y-(y-H/2)/V.s];
  if(mode=='me'){me=w;mode=null;geo='';if(arrived())return;render();return}
  if(mode=='new'){draft.x=Math.round(w[0]*10)/10;draft.y=Math.round(w[1]*10)/10;mode=null;tab='find';render();return}
  let b=null,bd=1e9;for(const d of drawn){const k=Math.hypot(d.x-x,d.y-y);if(k<Math.max(24,d.r+6)&&k<bd){bd=k;b=d}}
  if(!b){if(sel){sel=null;if(tab=='card')tab=route?.game?'duel':route?'route':'map';render()}return}
  if(b.c){const xs=b.c.map(g=>g.x),ys=b.c.map(g=>g.y);if(Math.max(...xs)-Math.min(...xs)<4&&Math.max(...ys)-Math.min(...ys)<4)open(b.c[0].id);else fly((Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2,Math.min(4,V.s*2.4));return}
  if(mode=='pick'){const i=route.ids.indexOf(b.g.id);if(i>=0)route.ids.splice(i,1);else if(route.ids.length<30)route.ids.push(b.g.id);route.path=null;render();return}
  if(tab=='find'&&draft&&!draft.isNew){draft.id=b.g.id;sel=b.g.id;render();return}
  open(b.g.id)}
function open(id){sel=id;tab='card';confirmDel='';render();show(BY[id])}

// ---------- маршруты по улицам ----------
let COMP=null,big=0;
function comps(){COMP=new Int32Array(NX.length).fill(-1);let n=0,bs=0;for(let i=0;i<NX.length;i++){if(COMP[i]>=0)continue;let k=0;const st=[i];COMP[i]=n;while(st.length){const a=st.pop();k++;const A=AD[a];for(let j=0;j<A.length;j+=2)if(COMP[A[j]]<0){COMP[A[j]]=n;st.push(A[j])}}if(k>bs){bs=k;big=n}n++}}
function snap(x,y){let b=null,bd=1e18;for(let i=0;i<SEG.length;i+=2){const a=SEG[i],c=SEG[i+1];if(COMP[a]!=big)continue;const ax=NX[a],ay=NY[a],dx=NX[c]-ax,dy=NY[c]-ay,t=Math.max(0,Math.min(1,((x-ax)*dx+(y-ay)*dy)/(dx*dx+dy*dy))),px=ax+t*dx,py=ay+t*dy,d=(px-x)**2+(py-y)**2;if(d<bd){bd=d;const L=Math.hypot(dx,dy);b={a,b:c,da:t*L,db:(1-t)*L,x:px,y:py,ox:x,oy:y}}}return b}
function dijk(s,T){const D=new Float64Array(NX.length).fill(1/0),F=new Int32Array(NX.length).fill(-1),h=[];
  const push=(d,n)=>{let i=h.length;h.push([d,n]);while(i){const p=(i-1)>>1;if(h[p][0]<=h[i][0])break;[h[p],h[i]]=[h[i],h[p]];i=p}};
  const pop=()=>{const r=h[0],l=h.pop();if(h.length){h[0]=l;let i=0;for(;;){let c=2*i+1;if(c>=h.length)break;if(c+1<h.length&&h[c+1][0]<h[c][0])c++;if(h[i][0]<=h[c][0])break;[h[i],h[c]]=[h[c],h[i]];i=c}}return r};
  D[s.a]=s.da;D[s.b]=Math.min(D[s.b],s.db);push(D[s.a],s.a);push(D[s.b],s.b);const need=new Set(T.flatMap(t=>[t.a,t.b]));
  while(h.length&&need.size){const[d,n]=pop();if(d>D[n])continue;need.delete(n);const A=AD[n];for(let i=0;i<A.length;i+=2){const m=A[i],e=d+A[i+1];if(e<D[m]){D[m]=e;F[m]=n;push(e,m)}}}
  return{D,F}}
const same=(s,t)=>s.a==t.a&&s.b==t.b?Math.abs(s.da-t.da):1/0,dist=(R,s,t)=>Math.min(same(s,t),R.D[t.a]+t.da,R.D[t.b]+t.db);
function plan(ids,start,keep){const pts=ids.map(i=>[BY[i].x,BY[i].y]);if(start)pts.unshift(start);const sn=pts.map(p=>snap(...p)),R=sn.map(s=>dijk(s,sn)),n=pts.length,D=R.map((r,i)=>sn.map((t,j)=>i==j?0:dist(r,sn[i],t)));
  let best=[...Array(n).keys()],len=o=>{let s=0;for(let i=1;i<o.length;i++)s+=D[o[i-1]][o[i]];return s};
  if(!keep&&n>2){let bl=1/0;for(let s=0;s<(start?1:n);s++){const o=[s],L=new Set(Array(n).keys());L.delete(s);while(L.size){let b=-1,d=1/0;for(const j of L)if(D[o.at(-1)][j]<d||b<0){d=D[o.at(-1)][j];b=j}o.push(b);L.delete(b)}
    let imp=true,c=o,cl=len(o);while(imp){imp=false;for(let i=start?1:0;i<n-1;i++)for(let j=i+1;j<n;j++){const t=[...c.slice(0,i),...c.slice(i,j+1).reverse(),...c.slice(j+1)],l=len(t);if(l<cl-.01){c=t;cl=l;imp=true}}}
    if(cl<bl){bl=cl;best=c}}}
  const path=[],legs=[];for(let i=1;i<n;i++){const a=best[i-1],b=best[i],s=sn[a],t=sn[b],{D:d,F}=R[a],seg=[t.ox,t.oy,t.x,t.y];
    if(!(same(s,t)<=Math.min(d[t.a]+t.da,d[t.b]+t.db))){let k=d[t.a]+t.da<d[t.b]+t.db?t.a:t.b;while(k>=0){seg.push(NX[k],NY[k]);k=F[k]}}
    seg.push(s.x,s.y,s.ox,s.oy);path.push(seg);legs.push(D[a][b])}
  const o=start?best.slice(1).map(i=>i-1):best;return{ids:o.map(i=>ids[i]),path,len:len(best),legs:start?legs:[0,...legs]}}
function build(){if(!route.ids.length)return;const p=plan(route.ids,route.start||(route.dyn&&me)||null,false);Object.assign(route,p)}
function startRoute(r){route={...r,ids:r.ids.filter(i=>BY[i])};sel=null;mode=null;build();tab='route';render();fitRoute()}
const fitRoute=()=>fit(route.path.length?route.path.flatMap(p=>{const o=[];for(let i=0;i<p.length;i+=2)o.push([p[i],p[i+1]]);return o}):route.ids.map(i=>[BY[i].x,BY[i].y]));
let pend=null;const goTo=q=>{if(!q.ids.length)return;if(me)return startRoute({...q,start:me});pend=q;$('me').onclick()};
const arrived=()=>{if(pend&&me){const q=pend;pend=null;mode=null;startRoute({...q,start:me});return true}};
function generate(){const s=gen.from=='me'&&me?me:START[gen.from]?.slice(1)||START.rynek.slice(1);let c=G.filter(g=>!gen.left||!found(g)),ids=[],p=s;
  while(ids.length<gen.n&&c.length){let b=0,bd=1/0;c.forEach((g,i)=>{const d=Math.hypot(g.x-p[0],g.y-p[1])+.35*Math.hypot(g.x-s[0],g.y-s[1]);if(d<bd){bd=d;b=i}});const g=c.splice(b,1)[0];ids.push(g.id);p=[g.x,g.y]}
  startRoute({n:'Случайная прогулка',ids,start:s})}
const gm=(g)=>'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination='+toLL(g.x,g.y).join(',');
const gmAll=()=>{const o=[],a=route.ids.map(i=>toLL(BY[i].x,BY[i].y).join(','));for(let i=0;i<a.length;i+=9){const p=a.slice(i,i+10);if(i&&p.length<2)break;o.push('https://www.google.com/maps/dir/?api=1&travelmode=walking'+(i||p.length>9?'&origin='+p.shift():'')+'&destination='+p.pop()+(p.length?'&waypoints='+encodeURIComponent(p.join('|')):''))}return o};

// ---------- челлендж: по короткому коду любое устройство строит те же маршруты ----------
const AB='23456789ABCDEFGHJKLMNPQRSTUVWXYZ',SK=['rynek','station','most'];
let duel={teams:2,kind:'D',from:'rynek',n:7,code:'',err:'',busy:false},game=null,rivals={},copied=false;
const rng=s=>{let h=1779033703;for(const c of s)h=Math.imul(h^c.charCodeAt(0),3432918353)|0;return()=>{h=h+0x6D2B79F5|0;let x=Math.imul(h^h>>>15,1|h);x=x+Math.imul(x^x>>>7,61|x)^x;return((x^x>>>14)>>>0)/4294967296}};
const makeCode=()=>duel.teams+duel.kind+AB[SK.indexOf(duel.from)]+AB[duel.n]+Array.from({length:3},()=>AB[Math.floor(Math.random()*32)]).join('');
function parse(c){c=c.toUpperCase().replace(/[^0-9A-Z]/g,'');const f=AB.indexOf(c[2]),n=AB.indexOf(c[3]);return/^[23][DS][2-9A-HJ-NP-Z]{5}$/.test(c)&&SK[f]&&n>=4&&n<=12?{code:c,teams:+c[0],kind:c[1],from:SK[f],n}:null}
function buildGame(p){const r=rng(p.code),st=START[p.from].slice(1),pool=G.filter(g=>g.n&&!g.c).map(g=>[g,Math.round(Math.hypot(g.x-st[0],g.y-st[1]))]).filter(a=>a[1]>50&&a[1]<1300).map(a=>a[0]).sort((a,b)=>a.id<b.id?-1:1);
  const k=p.kind=='S'?1:p.teams;let best=null,rot=0,F=[];
  for(let a=0;a<15;a++){if(a%5==0){rot=r()*6.283;F=Array(k).fill(1)}const used=[],sets=[];
    for(let i=0;i<k;i++){const an=rot+i*6.283/k,L=(260+p.n*35)*F[i],ex=Math.cos(an)*L,ey=Math.sin(an)*L,sc=pool.filter(g=>!used.some(u=>Math.abs(u.x-g.x)+Math.abs(u.y-g.y)<12)).map(g=>{const x=g.x-st[0],y=g.y-st[1],q=Math.max(0,Math.min(1,(x*ex+y*ey)/(L*L)));return[Math.round(Math.hypot(x-q*ex,y-q*ey)+r()*170),g]}).sort((x,y)=>x[0]-y[0]||(x[1].id<y[1].id?-1:1));
      const ids=[];for(const[,g]of sc){if(ids.length==p.n)break;if(used.some(u=>Math.abs(u.x-g.x)+Math.abs(u.y-g.y)<12))continue;used.push(g);ids.push(g.id)}sets.push(plan(ids,st))}
    const ls=sets.map(s=>s.len),sp=(Math.max(...ls)-Math.min(...ls))/Math.max(...ls);if(!best||sp<best.sp-1e-6)best={sp,sets};if(sp<.08)break;const av=ls.reduce((x,y)=>x+y,0)/k;F=F.map((f,i)=>Math.min(2.2,Math.max(.4,Math.round(f*(av/ls[i])**1.3*100)/100)))}
  return Array.from({length:p.teams},(_,i)=>best.sets[p.kind=='S'?0:i])}
const clock=ms=>{const s=Math.max(0,Math.floor(ms/1000)),h=Math.floor(s/3600),z=x=>String(x).padStart(2,'0');return(h?h+':':'')+z(Math.floor(s/60)%60)+':'+z(s%60)};
const team=i=>t('Команда {n}',{n:i+1});
function enter(p,o){duel.busy=true;duel.err='';render();setTimeout(()=>{const T=buildGame(p);game={...p,T,team:null,s:0,f:0,d:[],...o};duel.busy=false;if(game.team!=null)join(game.team);keep();render();if(route)fitRoute()},40)}
function join(i){game.team=i;const x=game.T[i];route={n:'Челлендж',ids:[...x.ids],path:x.path,len:x.len,legs:x.legs,start:START[game.from].slice(1),game:1,saved:1}}
function keep(){LS.set('game',game?{code:game.code,team:game.team,s:game.s,f:game.f,d:game.d}:{});
  if(game?.s&&S.mode=='sb'){CL.game({code:game.code,team:game.team,name:ME.n||'Krasnal',avatar:ME.a,started:game.s,finished:game.f,done:game.d.length}).catch(e=>console.error(e))}
  if(game?.s&&S.mode=='db'&&!keep.w){keep.w=true;const c=game.code+'-'+game.team,v={s:game.s,f:game.f,d:game.d.length,n:ME.n,a:{...ME.a}};db.doc('games/'+c).set(v).catch(()=>{}).then(()=>{keep.w=false;if(game&&game.code+'-'+game.team==c&&(game.d.length!=v.d||game.f!=v.f||game.s!=v.s))keep()})}}
const hit=g=>game?.s&&route?.game?game.d.includes(g.id):found(g);
const others=()=>game.T.map((_,i)=>i).filter(i=>i!=game.team&&rivals[game.code+'-'+i]).map(i=>{const v=rivals[game.code+'-'+i];return `<div class="li">${v.a?face(v.a):`<span class="num y">${i+1}</span>`}<span><b>${esc(v.n||team(i))}</b><span class="dim">${team(i)}</span></span><b>${v.f?clock(v.f-v.s):(+v.d||0)+'/'+game.n}</b></div>`}).join('');
setInterval(()=>{const e=$('clk');if(e&&game?.s&&!game.f)e.textContent=clock(Date.now()-game.s)},500);
setInterval(async()=>{if(S.mode!='sb'||!game||tab!='duel'||document.hidden)return;const c=game.code;try{const l=await CL.rivals(c),o={};for(const v of l)if(v.user_id!=uid&&v.team!=game?.team)o[c+'-'+v.team]={s:+v.started,f:+v.finished,d:v.done,n:v.name,a:v.avatar};if(JSON.stringify(o)!=JSON.stringify(rivals)){rivals=o;if(game&&tab=='duel'&&game.s)sync()}}catch{}},5000);
ready.then(()=>{if(db)db.collection('games').onSnapshot(s=>{rivals={};s.docs.forEach(d=>rivals[d.id]=d.data());if(tab=='duel'&&game)sync()},()=>{})});

// ---------- фото: координаты и дата из EXIF, уменьшение ----------
async function exif(f){try{const v=new DataView(await f.slice(0,262144).arrayBuffer());if(v.getUint16(0)!=0xFFD8)return{};let p=2;while(p<v.byteLength-4){const m=v.getUint16(p),l=v.getUint16(p+2);if(m==0xFFE1&&v.getUint32(p+4)==0x45786966){const t=p+10,le=v.getUint16(t)==0x4949,u2=o=>v.getUint16(t+o,le),u4=o=>v.getUint32(t+o,le),ifd=o=>{const r={};for(let i=0,n=u2(o);i<n;i++)r[u2(o+2+i*12)]=o+2+i*12;return r};
    const rat=(e,i)=>{const o=u4(e+8)+i*8;return u4(o)/u4(o+4)},r={},I=ifd(u4(4));
    if(I[0x8769]){const E=ifd(u4(I[0x8769]+8));if(E[0x9003]){const o=u4(E[0x9003]+8);let s='';for(let i=0;i<10;i++)s+=String.fromCharCode(v.getUint8(t+o+i));if(/^\d{4}:\d\d:\d\d$/.test(s))r.date=s.replace(/:/g,'-')}}
    if(I[0x8825]){const g=ifd(u4(I[0x8825]+8));if(g[2]&&g[4]){const q=e=>rat(e,0)+rat(e,1)/60+rat(e,2)/3600,la=q(g[2]),lo=q(g[4]);if(la&&lo&&isFinite(la+lo))r.gps=toXY(v.getUint8(t+g[1]+8)==83?-la:la,v.getUint8(t+g[3]+8)==87?-lo:lo)}}
    return r}if((m&0xFF00)!=0xFF00)break;p+=2+l}}catch{}return{}}
async function shrink(f){const u=URL.createObjectURL(f);try{const i=new Image;i.src=u;await i.decode();const k=Math.min(1,1600/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');c.width=i.naturalWidth*k;c.height=i.naturalHeight*k;c.getContext('2d').drawImage(i,0,0,c.width,c.height);return await new Promise(r=>c.toBlob(r,'image/jpeg',.84))}finally{URL.revokeObjectURL(u)}}
const near=(x,y,n)=>G.map(g=>[Math.hypot(g.x-x,g.y-y),g]).sort((a,b)=>a[0]-b[0]).slice(0,n);
$('file').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;draft??={id:null,date:today(),note:''};draft.err='';tab='find';render();
  const x=await exif(f);if(x.date)draft.date=x.date;
  try{draft.blob=await shrink(f);if(draft.url)URL.revokeObjectURL(draft.url);draft.url=URL.createObjectURL(draft.blob)}catch{draft.err='Не получилось открыть это фото. Попробуй JPG или PNG.'}
  // Камера телефона часто не пишет место в снимок. Если он сделан только что, место спрашиваем у телефона.
  const d=draft;if(!d)return;if(x.gps)spot(d,x.gps);else if(!d.id&&!d.isNew&&Date.now()-f.lastModified<9e5&&(!x.date||x.date==today()))return whereAmI(d);
  render()};
function spot(d,at){if(d.id)return;const l=near(...at,4);d.near=l.filter(a=>a[0]<250);d.far=false;if(d.near.length){d.isNew=false;d.id=d.near[0][1].id;sel=d.id;show(BY[sel])}else{d.far=true;if(l[0]?.[0]<15000){d.isNew=true;d.x=at[0];d.y=at[1]}}}
async function whereAmI(d){if(window.claude||!navigator.geolocation)return render();d.seek=true;d.lost=false;render();
  const{at}=await locate();
  d.seek=false;if(draft!==d)return;if(at){if(near(...at,1)[0]?.[0]<AWAY)me=at;spot(d,at)}else d.lost=true;render()}
const newFind=id=>{draft={id:id||null,date:today(),note:'',q:''};tab='find';sel=id||null;mode=null;render()};
async function submit(){const d=draft;if(d.busy)return;d.err='';
  if(d.isNew&&d.x==null){d.err='Укажи место на карте.';return render()}if(!d.isNew&&!d.id){d.err='Выбери гнома: из списка или прямо на карте.';return render()}
  d.busy=true;render();try{
    let id=d.id;if(d.isNew){id='u'+Date.now().toString(36);await save('custom',id,{n:(d.name||'').trim().slice(0,80),x:d.x,y:d.y,mine:1});}
    const ph=d.blob?[await putPhoto(d.blob,id)]:[],o=S.finds[id]||{};
    await save('finds',id,{date:d.date||today(),note:(d.note||o.note||'').slice(0,500),photos:[...(o.photos||[]),...ph],by:o.by||ME.n});
    draft=null;sel=id;tab='card';render();show(BY[id])
  }catch(e){d.busy=false;d.err=e?.message||t('Не сохранилось. Попробуй ещё раз.');render()}}

let scT=0;function score(){clearTimeout(scT);scT=setTimeout(async()=>{if(S.mode!='db'||!uid||S.msg||score.w)return;const f=Object.values(S.finds),v={n:ME.n,a:{...ME.a},c:f.length,p:f.filter(x=>x.photos?.length).length,g:ME.g.length,m:ME.m.slice(-6)},o=hunters[uid];
  if(o&&JSON.stringify((o.m||[]).map(x=>x.n))==JSON.stringify(v.m.map(x=>x.n))&&['n','c','p','g'].every(k=>o[k]===v[k])&&JSON.stringify(Object.entries(o.a||{}).sort())==JSON.stringify(Object.entries(v.a).sort()))return;if(!o&&!v.c)return;score.w=true;try{await db.doc('hunters/'+uid).set(v)}catch{}score.w=false},900)}
const board=()=>Object.entries(hunters).filter(([i])=>i!=uid).map(([i,h])=>({n:String(h.n||''),a:h.a,c:+h.c||0,p:+h.p||0})).concat(CL&&!CL.user?[]:{n:ME.n,a:ME.a,c:G.filter(found).length,p:Object.values(S.finds).filter(f=>f.photos?.length).length,me:1}).sort((a,b)=>b.c-a.c||b.p-a.p||a.n.localeCompare(b.n));
// ---------- профиль: имя и собранный гном ----------
const PARTS=[['cap','Колпак',4],['cc','Цвет колпака',8],['eye','Глаза',6],['nose','Нос',3],['skin','Кожа',6],['bd','Борода',5],['bc','Цвет бороды',6],['it','В руке',8],['bg','Фон',7]];
const CC=[['#cf2f26','#a51f1b'],['#1f6fc4','#15528f'],['#2f8f5b','#1f6a42'],['#7a3fb0','#5b2b88'],['#f08a24','#c66a10'],['#e0559a','#b63a79'],['#2b2b3a','#17171f'],['#12a3a8','#0b777b']],BC=['#ffffff','#e9d9b8','#d9843b','#8a5232','#3a2a26','#9aa3ad'],SKN=['#f9d3b4','#f3b98f','#d99a6c','#b3764a','#8a5633','#5f3a24'],BGC=['#ffc82e','#bfe2ef','#f7b7a3','#cfe6b4','#d9c8f0','#ffffff','#40324c'];
const rnd=n=>Math.floor(Math.random()*n),randA=()=>Object.fromEntries(PARTS.map(([k,,n])=>[k,rnd(n)]));
function avatar(a,plain){const v={};for(const[k,,n]of PARTS)v[k]=((Math.trunc(+a?.[k])||0)%n+n)%n;const[c,d]=CC[v.cc],b=BC[v.bc],s=SKN[v.skin],o='#2b1620';
  const cap=[`<path d="M50 6C36 20 27 36 24 52h52C73 36 64 20 50 6Z" fill="${c}"/><path d="M50 6c7 14 11 30 11 46h15C73 36 64 20 50 6Z" fill="${d}"/>`,
    `<path d="M24 52c1-22 12-38 30-41 16-3 30 7 34 21-8-6-16-6-20-2 5 6 8 14 8 22Z" fill="${c}"/><path d="M68 30c5 6 8 14 8 22H62c0-9 1-16 6-22Z" fill="${d}"/><circle cx="87" cy="33" r="6.5" fill="#fff"/>`,
    `<path d="M24 52c0-20 11-32 26-32s26 12 26 32Z" fill="${c}"/><path d="M62 52c1-14-3-25-12-32 16 0 26 12 26 32Z" fill="${d}"/><circle cx="50" cy="17" r="8" fill="#fff"/>`,
    `<path d="M50 4C37 18 27 36 24 52h52C73 36 63 18 50 4Z" fill="${c}"/><g fill="#fff"><circle cx="50" cy="24" r="3.5"/><circle cx="40" cy="38" r="3.5"/><circle cx="57" cy="41" r="3.5"/><circle cx="67" cy="33" r="2.5"/></g>`][v.cap]+`<path d="M22 48h56q4 0 4 5t-4 5H22q-4 0-4-5t4-5Z" fill="${v.cap%2?d:'#fff'}"/>`;
  const beard=[`<path d="M23 62c0 24 11 40 27 40s27-16 27-40c-6 8-12 9-17 7-4-3-6-3-10 1-4-4-6-4-10-1-5 2-11 1-17-7Z" fill="${b}"/>`,
    `<path d="M23 62c-1 20 6 34 14 42 5-5 10-10 13-18 3 8 8 13 13 18 8-8 15-22 14-42-6 8-12 9-17 7-4-3-6-3-10 1-4-4-6-4-10-1-5 2-11 1-17-7Z" fill="${b}"/>`,
    `<path d="M22 60c-4 10-1 17 4 20 0 8 8 13 14 11 4 6 16 6 20 0 6 2 14-3 14-11 5-3 8-10 4-20-6 9-13 11-18 9-4-3-6-3-10 1-4-4-6-4-10-1-5 2-12 0-18-9Z" fill="${b}"/>`,
    `<path d="M24 62c1 14 9 22 18 24l-2 8 5 3-2 8h14l-2-8 5-3-2-8c9-2 17-10 18-24-6 8-12 9-17 7-4-3-6-3-10 1-4-4-6-4-10-1-5 2-9 1-15-7Z" fill="${b}"/><path d="M43 96h14" stroke="${c}" stroke-width="4"/>`,
    `<path d="M50 72c-6-5-12-4-16 0-3 3-9 3-13-2 1 11 12 16 20 12 4-2 7-4 9-7 2 3 5 5 9 7 8 4 19-1 20-12-4 5-10 5-13 2-4-4-10-5-16 0Z" fill="${b}"/>`][v.bd];
  const dot=`<circle cx="39" cy="63" r="2.8" fill="${o}"/><circle cx="61" cy="63" r="2.8" fill="${o}"/>`;
  const eye=[dot,`${dot}<g fill="none" stroke="${o}" stroke-width="2.2"><circle cx="39" cy="63" r="8" fill="#ffffff55"/><circle cx="61" cy="63" r="8" fill="#ffffff55"/><path d="M47 62q3-2 6 0"/></g>`,`<path d="M28 58h20v4q-2 8-10 8t-10-8Zm24 0h20v4q-2 8-10 8t-10-8Z" fill="${o}"/><path d="M46 60h8" stroke="${o}" stroke-width="3"/><path d="m32 61 4 0M56 61l4 0" stroke="#fff" stroke-width="2"/>`,`<g fill="none" stroke="${o}" stroke-width="2.8" stroke-linecap="round"><path d="M34 64q5-6 10 0M56 64q5-6 10 0"/></g>`,`${dot}<circle cx="61" cy="63" r="8" fill="#ffffff55" stroke="#c8921c" stroke-width="2.5"/><path d="M69 65q4 8 2 18" fill="none" stroke="#c8921c" stroke-width="1.5"/>`,`<circle cx="61" cy="63" r="2.8" fill="${o}"/><path d="M31 57h16v5q-1 8-8 8t-8-8Z" fill="${o}"/><path d="m24 57 52 2" stroke="${o}" stroke-width="2"/>`][v.eye];
  const nose=[`<circle cx="50" cy="69" r="6.5" fill="${s}" stroke="#2b162033" stroke-width="1.5"/>`,`<ellipse cx="50" cy="69" rx="10" ry="7.5" fill="${s}" stroke="#2b162033" stroke-width="1.5"/>`,`<path d="M47 60c-3 6-6 9-5 13 2 5 14 5 16 0 1-4-2-7-5-13Z" fill="${s}" stroke="#2b162033" stroke-width="1.5"/>`][v.nose];
  const item=['',`<rect x="66" y="86" width="26" height="18" rx="4" fill="#3b3340"/><rect x="73" y="82" width="10" height="6" rx="2" fill="#3b3340"/><circle cx="79" cy="95" r="6.5" fill="#bfe2ef" stroke="#fff" stroke-width="2"/>`,
    `<path d="m62 88 10-4 10 4 10-4v18l-10 4-10-4-10 4Z" fill="#fff" stroke="${o}" stroke-width="1.5"/><path d="M72 84v18M82 88v18" stroke="#c9b8a8" stroke-width="1.5"/><path d="m66 97 6-4 8 4 7-6" fill="none" stroke="#cf2f26" stroke-width="2"/>`,
    `<path d="M64 98a14 13 0 0 1 28 0Z" fill="#f3dfae" stroke="#c9a65c" stroke-width="2"/><path d="M68 97a10 9 0 0 1 20 0" fill="none" stroke="#c9a65c" stroke-width="2" stroke-dasharray="2 3"/>`,
    `<path d="M80 82v26" stroke="#3f8f4b" stroke-width="3"/><g fill="#e0559a"><circle cx="80" cy="74" r="5"/><circle cx="73" cy="79" r="5"/><circle cx="87" cy="79" r="5"/><circle cx="76" cy="86" r="5"/><circle cx="84" cy="86" r="5"/></g><circle cx="80" cy="80.5" r="4" fill="#ffc82e"/>`,
    `<circle cx="78" cy="92" r="15" fill="#6d6872" stroke="#3b3740" stroke-width="3"/><g stroke="#3b3740" stroke-width="2.5"><path d="M69 86h18M66 92h24M69 98h18M78 80v24"/></g>`,
    `<path d="M78 74v8" stroke="${o}" stroke-width="2"/><path d="M70 84h16l3 18H67Z" fill="#ffe38a" stroke="${o}" stroke-width="2.5"/><path d="M78 88c5 5 4 10 0 10s-5-5 0-10Z" fill="#f08a24"/>`,
    `<path d="M88 72 74 90" stroke="#6b3f22" stroke-width="4"/><path d="M76 86c6 2 5 7 2 9 1 7-8 12-13 7s0-12 5-12c0-3 3-5 6-4Z" fill="#c9762c"/><circle cx="71" cy="97" r="3" fill="${o}"/>`][v.it];
  return `<svg viewBox="0 0 100 110" aria-hidden="true">${plain?'':`<rect width="100" height="110" fill="${BGC[v.bg]}"/>`}<path d="M10 116c2-20 18-28 40-28s38 8 40 28Z" fill="${c}"/><ellipse cx="50" cy="66" rx="27" ry="22" fill="${s}"/><circle cx="23" cy="66" r="5" fill="${s}"/><circle cx="77" cy="66" r="5" fill="${s}"/>${beard}${eye}${nose}${cap}${item}</svg>`}
let ME=LS.get('me'),meDoc=null,meT=0;if(!ME.a){ME={n:window.I18N.funny(),a:{...randA(),bg:0},g:[]};LS.set('me',ME)}ME.g??=[];ME.m??=[];ME.f??=[];let lab={n:window.I18N.funny(),a:randA()};
const meHead=()=>{$('meb').innerHTML=avatar(ME.a)};
function saveMe(){LS.set('me',ME);meHead();score();clearTimeout(meT);meT=setTimeout(async()=>{if(S.mode=='sb'){CL.me(ME).catch(e=>console.error(e));return}if(!meDoc||saveMe.w)return;saveMe.w=true;const j=JSON.stringify(ME);try{await meDoc.set(JSON.parse(j))}catch{meDoc=null}saveMe.w=false;if(meDoc&&j!=JSON.stringify(ME))saveMe()},700)}
ready.then(async()=>{if(!db)return;try{const u=await claude.use('user'),id=await u?.id?.();if(!id)return;const d=db.doc('data/users/'+id+'/profile'),s=await d.get();if(s.exists){const v=s.data();if(v?.a){ME={n:String(v.n||''),a:{...v.a},g:[...(v.g||[])],m:(v.m||[]).map(x=>({n:x.n,a:{...x.a}})),f:[...(v.f||[])]};LS.set('me',ME)}meDoc=d}else if(!s.metadata.fromCache){meDoc=d;saveMe()}meHead();score();if(tab=='me'&&document.activeElement?.id!='mname')render()}catch{}});
let moving=false;
const login=()=>`<div class="card"><h3>${t('Войди, чтобы попасть в рейтинг')}</h3><span>${t('Находки откроются на любом устройстве. Аккаунт общий с сайтом Manhole Covers Around the World.')}</span><button class="btn go" data-a="login">${t('Войти через Google')}</button></div>`;
const cloudBox=()=>{if(!CL)return'';if(!CL.user)return login();const p=CL.queue.photos,g=CL.queue.added;return (loc?`<button class="btn go" data-a="move"${moving?' disabled':''}>${moving?t('Переношу…'):t('Перенести в аккаунт находки с этого телефона: {n}',{n:loc})}</button>`:'')+(CL.admin?`<div class="card"><h3>${t('На проверку: {n}',{n:p.length+g.length})}</h3>${p.map(x=>`<div class="col" style="gap:8px"><img data-p="s:${esc(x.path)}" alt="${t('Фото находки')}" style="width:100%;border-radius:12px"><b>${esc(BY[x.gnome_id]?nm(BY[x.gnome_id]):x.gnome_id)}</b>${jb('photos',x.id)}</div>`).join('')}${g.map(x=>`<div class="col" style="gap:8px"><b>${esc(x.name||t('Безымянный гном'))}</b><a target="_blank" rel="noopener" href="https://www.openstreetmap.org/?mlat=${toLL(+x.x,+x.y)[0]}&mlon=${toLL(+x.x,+x.y)[1]}#map=18/${toLL(+x.x,+x.y).join('/')}" style="color:var(--red)">OpenStreetMap</a>${jb('added',x.id)}</div>`).join('')}</div>`:'')+(note?`<p class="err">${esc(note)}</p>`:'')};
const jb=(k,i)=>`<div class="row"><button class="btn go" data-a="judge" data-id="${k}:${esc(i)}:1">${t('Опубликовать')}</button><button class="btn" data-a="judge" data-id="${k}:${esc(i)}:0">${t('Отклонить')}</button></div>`;
const cloudEnd=()=>!CL?'':`${CL.user?`<div class="row"><button class="btn" data-a="logout">${t('Выйти')}</button><button class="btn" data-a="wipe">${confirmDel=='wipe'?t('Точно удалить? Вернуть будет нельзя'):t('Удалить мои данные')}</button></div>`:''}<p><a href="privacy.html" style="color:var(--red)">${t('Конфиденциальность')}</a></p>`;
const RANKS=[[0,'Новичок'],[5,'Следопыт'],[20,'Искатель гномов'],[50,'Друг гномов'],[100,'Почётный гном'],[250,'Легенда Вроцлава']];
const face=(a,z=36)=>`<span class="face" style="width:${z}px;height:${z}px">${avatar(a)}</span>`;
meHead();

// ---------- экраны ----------
const sheet=$('sheet'),photo=p=>`<img data-p="${esc(p)}" alt="${t('Фото находки')}" loading="lazy">`;
const item=(g,l,r='')=>`<button class="li" data-a="open" data-id="${esc(g.id)}">${l}<span><b>${esc(nm(g))}</b><span class="dim">${esc(where(g))}</span></span>${r}</button>`;
const mark=g=>`<span class="num ${found(g)?'y':'o'}">${found(g)?'✓':''}</span>`;
const plans={};
const views={
map:()=>wide()?views.home():'',
home(){const n=G.filter(found).length;return `<div class="col"><div><div class="big">${n}</div><p>${n?t('из {n} найдено',{n:G.length}):t('пока ни одного. На карте их {n}, первый ближе, чем кажется',{n:G.length})}</p></div><div class="bar"><i style="width:${G.length?n/G.length*100:0}%"></i></div>${filters()}<h3>${t('С чего начать')}</h3>${PRESETS.slice(0,3).map(pcard).join('')}</div>`},
routes(){const own=Object.entries(S.routes);return `<div class="col"><h2>${t('Маршруты')}</h2>${route?`<button class="btn on" data-a="back">${esc(t('Вернуться к маршруту «{r}»',{r:t(route.n)}))}</button>`:''}
<button class="card" data-a="duel" style="background:var(--sun);color:#2b1620"><h3>${t('Челлендж')}${game?' '+game.code:''}</h3><span>${t('Две или три команды, один старт. Кто первым найдёт всех своих гномов?')}</span></button>
${PRESETS.map(pcard).join('')}
${own.length?'<h3>'+t('Мои маршруты')+'</h3>'+own.map(([id,r])=>`<div class="row" style="flex-wrap:nowrap"><button class="card" data-a="own" data-id="${esc(id)}"><h3>${esc(t(r.n))}</h3><span class="n">${gn(r.ids.filter(i=>BY[i]).length)}</span></button><button class="x" data-a="delroute" data-id="${esc(id)}" aria-label="${t('Удалить маршрут')}">${confirmDel==id?'?':'×'}</button></div>${confirmDel==id?'<p class="dim">'+t('Нажми ещё раз, чтобы удалить.')+'</p>':''}`).join(''):''}
<h3>${t('Собрать за меня')}</h3><label class="lb">${t('Откуда идём')}<select id="gfrom">${Object.entries(START).map(([k,v])=>`<option value="${k}"${gen.from==k?' selected':''}>${t(v[0])}</option>`).join('')}<option value="me"${gen.from=='me'?' selected':''}>${t('Моя точка на карте')}</option></select></label>
<label class="lb"><span>${t('Сколько гномов:')} <b id="gnv">${gen.n}</b></span><input type="range" id="gn" min="3" max="25" value="${gen.n}"></label>
<label class="ck"><input type="checkbox" id="gleft"${gen.left?' checked':''}>${t('Только те, кого ещё не нашли')}</label>
<button class="btn go" data-a="gen">${t('Построить прогулку')}</button>
<h3>${t('Или вручную')}</h3><button class="btn" data-a="pick">${t('Выбрать гномов на карте')}</button></div>`},
me(){const n=G.filter(found).length,ph=Object.values(S.finds).filter(f=>f.photos?.length).length,k=RANKS.findLastIndex(r=>n>=r[0]),x=RANKS[k+1];
 return `<div class="col"><div class="top"><div><h2>${t('Мой профиль')}</h2></div><button class="x" data-a="meback" aria-label="${t('Закрыть')}">×</button></div>
<div class="hero"><div id="mav">${avatar(ME.a)}</div><div class="col" style="gap:6px"><div id="mnm" style="font-size:24px;font-weight:800;line-height:1.1;overflow-wrap:anywhere">${esc(ME.n)}</div><b class="err">${t(RANKS[k][1])}</b>${x?`<div class="bar"><i style="width:${(n-RANKS[k][0])/(x[0]-RANKS[k][0])*100}%"></i></div><span class="dim">${esc(t('До звания «{r}»: {n}',{r:t(x[1]),n:gn(x[0]-n)}))}</span>`:''}</div></div>
${cloudBox()}
<div class="stats"><div><b>${n}</b><span class="dim">${t('найдено')}</span></div><div><b>${ph}</b><span class="dim">${t('с фото')}</span></div><div><b>${ME.g.length}</b><span class="dim">${t('челленджей')}</span></div></div>
<button class="btn on" data-a="rank">${t('Рейтинг искателей')}</button>
<label class="lb">${t('Как тебя зовут среди гномов')}<input type="text" id="mname" maxlength="30" autocomplete="off" value="${esc(ME.n)}"></label><button class="btn" data-a="mefun">${t('Другое смешное имя')}</button>
<button class="card" data-a="lab" style="grid-template-columns:64px 1fr;align-items:center;gap:14px"><span class="face" style="width:64px;height:64px">${avatar(lab.a)}</span><span><h3>${t('Мастерская гномов')}</h3><span>${t('Собери своего гнома, назови его и сохрани в коллекцию.')}</span></span></button>
${ME.g.length?`<div><h3>${t('Пройденные челленджи')}</h3>${ME.g.slice(-10).reverse().map(g=>`<div class="li"><span class="num y">${+g.n||0}</span><span><b>${clock(+g.t)}</b><span class="dim">${esc(nice(g.d))}, ${esc(g.c)}</span></span></div>`).join('')}</div>`:''}
<p class="dim">${CL?.user?t('Отметки и заметки видишь только ты. В рейтинге видны имя, гном и число находок.'):meDoc?t('Профиль привязан к твоему входу в Claude и откроется на других твоих устройствах.'):t('Профиль хранится только в этом браузере.')}</p>${cloudEnd()}</div>`},
lab(){const oth=Object.entries(hunters).filter(([i])=>i!=uid).flatMap(([,h])=>(h.m||[]).map(x=>({n:String(x.n||''),a:x.a,by:String(h.n||'')}))).slice(-24);
 return `<div class="col"><div class="top"><div><h2>${t('Мастерская гномов')}</h2></div><button class="x" data-a="labback" aria-label="${t('Закрыть')}">×</button></div>
<div class="labtop"><div style="border-radius:24px;overflow:hidden">${avatar(lab.a).replace('<svg ','<svg style="display:block;width:100%" ')}</div><div class="col" style="gap:8px"><input type="text" id="labn" maxlength="30" autocomplete="off" aria-label="${t('Имя, если знаешь')}" value="${esc(lab.n)}"><button class="btn" data-a="labfun">${t('Другое смешное имя')}</button><button class="btn on" data-a="labrand">${t('Случайный гном')}</button></div></div>
<div class="row"><button class="btn go" data-a="labsave">${t('Сохранить в коллекцию')}</button><button class="btn" data-a="labme">${t('Сделать аватаркой')}</button></div>
<div class="parts">${PARTS.map(([p,l,c])=>`<div class="li" style="padding:4px 0"><button class="btn" data-a="labpart" data-id="${p}:-1" aria-label="${t(l)}: ${t('Предыдущий вариант')}">‹</button><span style="flex:1;text-align:center"><b>${t(l)}</b><span class="dim">${(lab.a[p]||0)+1} / ${c}</span></span><button class="btn" data-a="labpart" data-id="${p}:1" aria-label="${t(l)}: ${t('Следующий вариант')}">›</button></div>`).join('')}</div>
${ME.m.length?`<h3>${t('Моя коллекция')}</h3><div class="grid sm">${ME.m.map((x,i)=>`<div class="made"><button data-a="labload" data-id="${i}">${avatar(x.a)}<span>${esc(x.n)}</span></button><button class="hx" data-a="labdel" data-id="${i}" aria-label="${t('Удалить')}: ${esc(x.n)}">${confirmDel=='m'+i?'?':'×'}</button></div>`).reverse().join('')}</div>`:''}
${oth.length?`<h3>${t('Гномы других искателей')}</h3><div class="grid sm">${oth.map(x=>`<div class="made"><div>${avatar(x.a)}<span>${esc(x.n)}<br><span class="dim" style="padding:0">${esc(x.by)}</span></span></div></div>`).join('')}</div>`:''}</div>`},
rank(){const b=board();let pos=0,pc=-1;return `<div class="col"><div class="top"><div><h2>${t('Рейтинг искателей')}</h2></div><button class="x" data-a="meback" aria-label="${t('Закрыть')}">×</button></div>
<p>${t('Место зависит от числа найденных гномов. При равенстве выше тот, у кого больше фото.')}</p>
<div>${b.map((h,i)=>{if(h.c*1e4+h.p!=pc){pos=i+1;pc=h.c*1e4+h.p}return `<div class="li"${h.me?' style="background:var(--soft);border-radius:14px;padding:9px 12px"':''}><span class="num ${pos==1&&h.c?'y':pos<4&&h.c?'':'o'}">${pos}</span>${face(h.a,48)}<span style="flex:1"><b>${esc(h.n||t('Безымянный гном'))}${h.me?' · '+t('это ты'):''}</b><span class="dim">${t(RANKS[RANKS.findLastIndex(r=>h.c>=r[0])][1])}, ${t('с фото')}: ${h.p}</span></span><b style="font-size:24px;font-weight:800">${h.c}</b></div>`}).join('')}</div>
${CL?CL.user?'':login():b.length<2?`<p class="dim">${db?t('Пока ты один. Пригласи друзей через «Поделиться», и они появятся здесь после первой находки.'):t('Общий рейтинг появится, когда к сайту подключат вход и базу. Пока здесь только ты.')}</p>`:''}</div>`},
duel(){const seg=(k,o)=>`<div class="row">${o.map(([v,l])=>`<button class="btn ${duel[k]==v?'on':''}" data-a="dset" data-id="${k}:${v}">${l}</button>`).join('')}</div>`;
 const top=`<div class="top"><div><h2>${t('Челлендж')}</h2></div><button class="x" data-a="dback" aria-label="${t('Закрыть')}">×</button></div>`;
 const quit=`<button class="btn" data-a="dquit">${confirmDel=='game'?t('Точно выйти?'):t('Выйти из игры')}</button>`;
 if(duel.busy)return `<div class="col">${top}<p>${t('Подбираю маршруты…')}</p></div>`;
 if(!game)return `<div class="col">${top}<p>${t('Две или три команды, один старт. Кто первым найдёт всех своих гномов?')}</p>
<h3>${t('Сколько команд')}</h3>${seg('teams',[[2,2],[3,3]])}<h3>${t('Кого ищем')}</h3>${seg('kind',[['D',t('Разные маршруты, похожие по длине')],['S',t('Одни и те же гномы, порядок любой')]])}
<h3>${t('Откуда идём')}</h3>${seg('from',SK.map(k=>[k,t(START[k][0])]))}<label class="lb"><span>${t('Гномов на команду:')} <b id="dnv">${duel.n}</b></span><input type="range" id="dn" min="4" max="12" value="${duel.n}"></label>
<button class="btn go" data-a="dnew">${t('Создать игру')}</button><h3>${t('У меня есть код')}</h3><div class="row" style="flex-wrap:nowrap"><input type="text" id="dcode" maxlength="9" autocapitalize="characters" autocomplete="off" aria-label="${t('Код игры')}" value="${esc(duel.code)}"><button class="btn" data-a="djoin" style="flex:none">${t('Войти в игру')}</button></div>${duel.err?`<p class="err">${t(duel.err)}</p>`:''}</div>`;
 if(!game.s)return `<div class="col">${top}<div class="card"><span>${t('Код игры')}</span><div class="big" style="letter-spacing:.06em">${game.code}</div><span>${t('Продиктуй код соперникам: по нему откроются те же маршруты.')}</span></div>
<p><b>${esc(t('Старт: {p}',{p:t(START[game.from][0])}))}</b></p><h3>${t('Выбери свою команду')}</h3><div class="row">${game.T.map((x,i)=>`<button class="btn ${game.team===i?'on':''}" data-a="dteam" data-id="${i}">${team(i)}: ${km(x.len)}</button>`).join('')}</div>
<p>${t('Соберитесь на старте и нажмите кнопку одновременно.')} ${t('Не бегайте через дорогу: гномы никуда не денутся.')}</p><div class="row"><button class="btn go" data-a="dgo"${game.team==null?' disabled':''}>${t('Старт!')}</button>${quit}</div></div>`;
 const o=others();return `<div class="col">${top}<div class="row">${face(ME.a,44)}<b>${esc(ME.n)}</b></div><div class="stats"><div><b id="clk" style="font-size:40px;font-variant-numeric:tabular-nums">${clock((game.f||Date.now())-game.s)}</b><span class="dim">${team(game.team)}, ${game.code}</span></div><div><b style="font-size:40px">${game.d.length}/${game.n}</b><span class="dim">${t('найдено')}</span></div></div>
${game.f?`<div class="card"><h2>${t('Финиш!')}</h2><span>${t('Сравните время: побеждает самое короткое.')}</span></div><div class="row"><button class="btn go" data-a="dcopy">${copied?t('Скопировано'):t('Скопировать результат')}</button></div>`:''}
${o?`<div><h3>${t('Соперники')}</h3>${o}</div>`:''}
<div>${route.ids.map((id,k)=>{const g=BY[id],y=game.d.includes(id);return `<div class="li"><span class="num ${y?'y':''}">${k+1}</span><span><b>${esc(nm(g))}</b><span class="dim">${esc(where(g))}</span></span><button class="btn" data-a="dshow" data-id="${esc(id)}" aria-label="${t('Карта')}: ${esc(nm(g))}" style="padding:8px 11px"><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4"/></svg></button><button class="btn ${y?'on':'go'}" data-a="dhit" data-id="${esc(id)}"${game.f?' disabled':''}>${y?'✓':t('Есть!')}</button></div>`}).join('')}</div>${quit}</div>`},
route(){const r=route;if(!r)return views.routes();const d=r.ids.filter(i=>found(BY[i])).length,nx=r.ids.find(i=>!found(BY[i])),l=r.path&&r.ids.length?gmAll():[];
 if(mode=='pick')return `<div class="col"><div class="top"><div><h3>${r.ids.length?t('Выбрано: {g}',{g:gn(r.ids.length)}):t('Нажимай на гномов на карте')}</h3><p class="dim">${t('Повторное нажатие убирает. До 30 гномов.')}</p></div></div><div class="row"><button class="btn go" data-a="done"${r.ids.length<2?' disabled':''}>${t('Проложить путь')}</button><button class="btn" data-a="close">${t('Отмена')}</button></div></div>`;
 return `<div class="col"><div class="top"><div><h2>${esc(t(r.n))}</h2></div><button class="x" data-a="close" aria-label="${t('Закрыть маршрут')}">×</button></div>
<div class="stats"><div><b>${km(r.len||0)}</b><span class="dim">${t('пешком')}</span></div><div><b>${walk(r.len||0,r.ids.length)}</b><span class="dim">${t('с поиском')}</span></div><div><b>${d}/${r.ids.length}</b><span class="dim">${t('найдено')}</span></div></div>
${nx?`<div class="row"><button class="btn go" data-a="open" data-id="${esc(nx)}">${esc(t('Дальше: {g}',{g:nm(BY[nx])}))}</button></div>`:'<h3>'+t('Маршрут пройден целиком!')+'</h3>'}
<div class="row">${l.map((u,i)=>`<a class="btn" target="_blank" rel="noopener" href="${esc(u)}">Google Maps${l.length>1?', '+t('часть {n}',{n:i+1}):''}</a>`).join('')}<button class="btn" data-a="pick">${t('Изменить')}</button><button class="btn" data-a="rev">${t('Развернуть')}</button>${r.saved?'<span class="dim">'+t('Сохранён')+'</span>':'<button class="btn" data-a="saver">'+t('Сохранить')+'</button>'}</div>${r.err?`<p class="err">${esc(r.err)}</p>`:''}
<div>${r.ids.map((i,k)=>item(BY[i],`<span class="num ${found(BY[i])?'y':''}">${k+1}</span>`,r.legs?.[k]?`<span class="dim">${km(r.legs[k])}</span>`:'')).join('')}</div></div>`},
card(){const g=BY[sel];if(!g)return'';const f=S.finds[g.id],sh=S.shared[g.id],ph=[...(f?.photos||[]),...(sh?.photos||[])];
 return `<div class="col"><div class="top"><div><h2>${esc(nm(g))}</h2><p>${esc(where(g))}</p></div><button class="x" data-a="shut" aria-label="${t('Закрыть')}">×</button></div>
${ph.length?`<div class="ph">${ph.map(photo).join('')}</div>`:''}${CL&&f?.photos?.some(p=>CL.status[p]=='pending')?`<p class="dim">${t('Фото на проверке. Пока его видишь только ты.')}</p>`:CL&&f?.photos?.some(p=>CL.status[p]=='rejected')?`<p class="dim">${t('Фото не опубликовано. Его видишь только ты.')}</p>`:''}
${f?`<p><b>${esc(t('Найден {d}',{d:nice(f.date)}))}</b>${f.note?'. '+esc(f.note):''}${f.by?`<br><span class="dim">${esc(t('Кто нашёл: {v}',{v:f.by}))}</span>`:''}</p>`:''}
<div class="row"><button class="btn ${f?'':'go'}" data-a="find" data-id="${esc(g.id)}">${f?t('Добавить фото'):t('Нашёл! С фото')}</button>${f?`<button class="btn" data-a="unfind">${confirmDel==g.id?t('Точно убрать?'):t('Убрать отметку')}</button>`:'<button class="btn" data-a="quick">'+t('Отметить без фото')+'</button>'}<a class="btn" target="_blank" rel="noopener" href="${esc(gm(g))}">${t('Как дойти')}</a></div><div class="row"><button class="btn on" data-a="goto" data-id="${esc(g.id)}">${t('Построить маршрут сюда')}</button><button class="btn" data-a="fav" data-id="${esc(g.id)}" aria-pressed="${ME.f.includes(g.id)}">${ME.f.includes(g.id)?'♥':'♡'} ${t('Избранное')}</button></div>${note?`<p class="err">${esc(note)}</p>`:''}
<p class="dim">${[g.d&&t('Появился: {v}',{v:g.d}),g.a&&t('Автор: {v}',{v:g.a}),g.i&&t('Надпись: «{v}»',{v:g.i}),g.c&&t('Добавлен вручную')].filter(Boolean).map(esc).join('<br>')}</p>
${/^https?:/.test(g.u||'')&&!ph.length?`<p><a class="btn" target="_blank" rel="noopener" href="${esc(g.u)}">${t('Фото на другом сайте')} ↗</a></p>`:''}
${g.c&&(S.mode!='sb'||S.custom[g.id]?.mine)?`<button class="btn" data-a="delg">${confirmDel=='g'+g.id?t('Точно удалить гнома с карты?'):t('Удалить с карты')}</button>`:''}
<div><h3>${t('Рядом')}</h3>${near(g.x,g.y,4).slice(1).map(([d,o])=>item(o,mark(o),`<span class="dim">${km(d)}</span>`)).join('')}</div></div>`},
find(){const d=draft;if(!d)return'';const g=BY[d.id];return `<div class="col"><div class="top"><div><h2>${t('Нашёл гнома!')}</h2></div><button class="x" data-a="cancel" aria-label="${t('Отмена')}">×</button></div>
${d.url?`<div class="ph"><img src="${d.url}" alt="${t('Твоё фото')}"></div><button class="btn" data-a="photo">${t('Другое фото')}</button>`:'<button class="btn go" data-a="photo">'+t('Выбрать или снять фото')+'</button>'}
${d.seek?`<p class="dim" role="status">${t('Определяю, где ты…')}</p>`:d.lost&&!d.id?`<p class="dim" role="status">${t('Телефон не сказал, где ты. Выбери гнома сам.')}</p>`:''}${d.near?.length?`<p>${t('По месту съёмки похоже на одного из них:')}</p><div class="row">${d.near.map(([m,o])=>`<button class="btn ${o.id==d.id?'on':''}" data-a="choose" data-id="${esc(o.id)}">${esc(nm(o))}, ${km(m)}</button>`).join('')}</div>`:d.far?'<p class="dim">'+t('Фото снято вдали от известных гномов. Может, это новый?')+'</p>':''}
${d.isNew?`<label class="lb">${t('Имя, если знаешь')}<input type="text" id="dname" value="${esc(d.name||'')}" maxlength="80"></label><button class="btn ${d.x!=null?'on':''}" data-a="where">${d.x!=null?t('Место отмечено. Поправить'):t('Указать место на карте')}</button><button class="btn" data-a="isold">${t('Он всё-таки есть на карте')}</button>`:
g?`<div class="card"><span class="dim">${t('Гном')}</span><h3>${esc(nm(g))}</h3><span>${esc(where(g))}</span></div><button class="btn" data-a="unchoose">${t('Это другой гном')}</button>`:
`<label class="lb">${t('Какой это гном? Введи имя или улицу либо нажми на него на карте')}<input type="search" id="dq" value="${esc(d.q||'')}"></label><div id="dres">${dres()}</div>${window.claude||!navigator.geolocation||d.seek?'':`<button class="btn" data-a="here">${t('Найти по моему месту')}</button>`}<button class="btn" data-a="isnew">${t('Его нет на карте, добавить нового')}</button>`}
<label class="lb">${t('Когда')}<input type="date" id="ddate" value="${esc(d.date)}"></label><label class="lb">${t('Заметка')}<textarea id="dnote" rows="2" maxlength="500">${esc(d.note)}</textarea></label>
${d.err?`<p class="err">${esc(t(d.err))}</p>`:''}<button class="btn go" data-a="submit"${d.busy?' disabled':''}>${d.busy?t('Сохраняю…'):t('Сохранить находку')}</button></div>`},
list(){const f=ME.f.filter(i=>BY[i]).length;return `<div class="col"><div class="top"><div><h2>${t('Все гномы')}</h2></div><div class="row" style="flex-wrap:nowrap;flex:none;gap:4px">${[['grid',t('Галерея')],['list',t('Список')]].map(([v,l])=>`<button class="btn ${gview==v?'on':''}" data-a="gview" data-id="${v}">${l}</button>`).join('')}</div></div><input type="search" id="q" placeholder="${t('Имя или улица')}" aria-label="${t('Имя или улица')}" value="${esc(q)}">${filters([['photo','С фото'],['fav','Избранное']])}${f?`<button class="btn go" data-a="favroute">${t('Маршрут по избранным')}: ${Math.min(30,f)}</button>`:`<p class="dim">${t('Понравился гном? Нажми на сердечко, и я построю маршрут по всем избранным.')}</p>`}<div id="res">${res()}</div></div>`},
album(){const RB=`<button class="btn" data-a="lab">${t('Мастерская гномов')}</button><button class="btn on" data-a="rank">${t('Рейтинг искателей')}</button>`,f=Object.entries(S.finds).filter(([i])=>BY[i]).sort((a,b)=>(b[1].date||'').localeCompare(a[1].date||'')),p=G.length?f.length/G.length*100:0;return `<div class="col"><h2>${t('Моя галерея')}</h2>${RB}${f.length?`<div><span class="big">${f.length}</span> ${t('из {n}',{n:G.length})}</div><div class="bar"><i style="width:${p}%"></i></div><div class="grid">${f.flatMap(([i,x])=>x.photos?.length?x.photos.map(p=>[i,x,p]):[[i,x]]).map(([i,x,p])=>`<button data-a="open" data-id="${esc(i)}">${p?photo(p):`<div class="no">${GNOME}</div>`}<span>${esc(nm(BY[i]))}<br><span class="dim" style="padding:0;font-weight:400">${esc(nice(x.date))}</span></span></button>`).join('')}</div>`:`<div style="background:var(--sun);color:#2b1620;border-radius:20px;padding:24px;display:grid;justify-items:center;gap:12px;text-align:center"><div style="width:120px">${GNOME}</div><h3>${t('Здесь будут твои гномы')}</h3><p>${t('Сфотографируй первого и нажми «Нашёл!». Если в снимке записано место, сайт сам подскажет, кто это.')}</p></div>`}
<p class="dim">${S.mode=='sb'?CL.free?t('Твои фото и новые гномы сразу видны всем.'):t('Фото и новых гномов другие увидят после проверки.'):S.mode=='local'?t('Отметки и фото хранятся только в этом браузере.'):S.mode=='db'?t('Это твои личные находки. Твои фото видят и другие, кому открыт сайт.'):t('Подключаю альбом…')}</p>
<p class="dim">${t('Расположение гномов: OpenStreetMap, октябрь 2026, лицензия ODbL. Фигурки иногда переезжают или попадают на ремонт.')}</p></div>`}};
const filters=(x=[])=>`<div class="row" role="group" aria-label="${t('Показывать')}">${[['all','Все'],['left','Не найдены'],['done','Найдены'],...x].map(([k,l])=>`<button class="btn ${flt==k?'on':''}" data-a="flt" data-id="${k}">${t(l)}</button>`).join('')}</div>`;
const norm=s=>s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/ł/g,'l');
const search=(x,n)=>{x=norm(x.trim());return G.filter(g=>!x||norm(nm(g)+' '+g.s).includes(x)).slice(0,n)};
let more=60,gview='grid';const phOf=g=>S.finds[g.id]?.photos?.[0]||S.shared[g.id]?.photos?.[0];
function res(){const a=search(q,1e4).filter(g=>flt=='fav'?ME.f.includes(g.id):flt=='photo'?phOf(g):flt=='all'||found(g)==(flt=='done'))  .sort((a,b)=>!phOf(a)-!phOf(b)||!a.n-!b.n||a.n.localeCompare(b.n,'pl'));return a.length?`<p class="dim">${gn(a.length)}</p>`+(gview=='list'?a.slice(0,more).map(g=>item(g,mark(g))).join(''):`<div class="grid">${a.slice(0,more).map(gcard).join('')}</div>`)+(a.length>more?'<button class="btn" data-a="more">'+t('Показать ещё')+'</button>':''):'<p>'+t('Никого не нашлось. Попробуй польское название или другую улицу.')+'</p>'}
const gcard=g=>{const p=phOf(g),f=ME.f.includes(g.id);return `<div class="made"><button data-a="open" data-id="${esc(g.id)}">${p?photo(p):`<div class="no off">${GNOME}<small>${t('Фото пока нет')}</small></div>`}<span>${found(g)?'✓ ':''}${esc(nm(g))}<br><span class="dim" style="padding:0;font-weight:400">${esc(where(g))}</span></span></button><button class="hx" data-a="fav" data-id="${esc(g.id)}" aria-pressed="${f}" aria-label="${t('Избранное')}: ${esc(nm(g))}">${f?'♥':'♡'}</button></div>`};
const dres=()=>draft?.q?.trim()?search(draft.q,6).map(g=>`<button class="li" data-a="choose" data-id="${esc(g.id)}">${mark(g)}<span><b>${esc(nm(g))}</b><span class="dim">${esc(where(g))}</span></span></button>`).join('')||'<p class="dim">'+t('Не нашлось.')+'</p>':'';
function pcard(p){const ids=p.ids.filter(i=>BY[i]),d=ids.filter(i=>found(BY[i])).length,l=plans[p.k];return `<button class="card" data-a="preset" data-id="${p.k}"><h3>${t(p.n)}</h3><span>${t(p.t)}</span><span class="n">${gn(ids.length)}${l?', '+km(l)+', '+walk(l,ids.length):''}${d?', '+t('найдено {n}',{n:d}):''}</span></button>`}
const HINT={me:'Нажми на карту там, где ты стоишь',new:'Нажми на карту там, где стоит гном'};
let last='';
function render(){
  const c=G.filter(found).length;$('prog').textContent=G.length?(c?t('Найдено {a} из {n}',{a:c,n:G.length}):t('На карте: {g}',{g:gn(G.length)})):'';
  const v=mode=='me'||mode=='new'?(wide()?`<div class="col"><h3>${t(HINT[mode])}</h3></div>`:''):(views[tab]||views.map)(),top=sheet.scrollTop,k=tab+(tab=='card'?sel:'')+mode;
  sheet.innerHTML=v;sheet.hidden=!v;sheet.classList.toggle('tall',!wide()&&['routes','list','album','me','rank','lab'].includes(tab)&&!mode);sheet.scrollTop=k==last?top:0;last=k;fillPhotos(sheet);
  document.querySelectorAll('nav [data-t]').forEach(b=>b.setAttribute('aria-current',b.dataset.t==({route:'routes',duel:'routes',card:'map'}[tab]||tab)));
  $('hint').innerHTML=mode=='me'&&geo?`<div><span>${esc(t(geo))} ${t(HINT.me)}</span><button data-a="unmode">${t('Отмена')}</button></div>`:geo?`<div role="status">${esc(t(geo))}</div>`:HINT[mode]?`<div>${t(HINT[mode])}<button data-a="unmode">${t('Отмена')}</button></div>`:S.msg?`<div>${esc(t(S.msg))}</div>`:'';dirty()}
function sync(){if(!G.length)return;G=G.filter(g=>!g.c);for(const k in BY)if(BY[k].c)delete BY[k];
  for(const[id,c]of Object.entries(S.custom)){const x=+c.x,y=+c.y;if(!isFinite(x+y))continue;const g={id,n:String(c.n||''),x,y,s:'',c:1};G.push(g);BY[id]=g}
  if(sel&&!BY[sel])sel=null;if(route)route.ids=route.ids.filter(i=>BY[i]);
  if(sheet.contains(document.activeElement)&&/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)){dirty();return}render()}
const act={
rank(){tab='rank';sel=null;render();if(CL)CL.refresh().then(()=>tab=='rank'&&render()).catch(()=>{})},
login(){CL.signIn()},logout(){CL.signOut()},async move(){note='';moving=true;render();try{await moveLocal()}catch(e){note=e?.message||t('Не получилось. Попробуй ещё раз.')}moving=false;render()},
async judge(v){const[k,id,y]=v.split(':');note='';try{await CL.judge(k,id,y=='1')}catch{note=t('Не получилось. Попробуй ещё раз.')}sync();render()},
async wipe(){if(confirmDel!='wipe'){confirmDel='wipe';return render()}confirmDel='';try{await CL.wipe();await CL.signOut()}catch{note=t('Не получилось. Попробуй ещё раз.');render()}},
lab(){tab='lab';sel=null;render()},labback(){confirmDel='';tab='me';render()},labrand(){lab={n:window.I18N.funny(),a:randA()};render()},labfun(){lab.n=window.I18N.funny();render()},
labpart(v){const[k,d]=v.split(':'),n=PARTS.find(p=>p[0]==k)[2];lab.a={...lab.a,[k]:((lab.a[k]||0)+ +d+n)%n};render()},
labsave(){ME.m=[...ME.m,{n:lab.n||window.I18N.funny(),a:{...lab.a}}].slice(-40);saveMe();lab={n:window.I18N.funny(),a:randA()};render()},
labme(){ME.a={...lab.a};if(lab.n)ME.n=lab.n;saveMe();tab='me';render()},labload(i){const x=ME.m[+i];lab={n:x.n,a:{...x.a}};render();sheet.scrollTop=0},
labdel(i){if(confirmDel!='m'+i){confirmDel='m'+i;return render()}confirmDel='';ME.m=ME.m.filter((_,k)=>k!=i);saveMe();render()},
fav(id){ME.f=ME.f.includes(id)?ME.f.filter(x=>x!=id):[...ME.f,id].slice(-200);saveMe();render()},
goto(id){goTo({n:'Маршрут к гному',ids:[id]})},favroute(){goTo({n:'Избранные гномы',ids:ME.f.filter(i=>BY[i]).slice(0,30)})},gview(v){gview=v;more=60;render()},
mefun(){ME.n=window.I18N.funny();saveMe();render()},meback(){tab='map';render()},
duel(){tab='duel';sel=null;mode=null;if(game&&game.team!=null&&!route?.game)join(game.team);render();if(route?.game)fitRoute()},
dback(){tab='routes';if(route?.game)route=null;render()},
dset(v){const[k,x]=v.split(':');duel[k]=k=='teams'?+x:x;render()},dnew(){enter(parse(makeCode()))},
djoin(){const p=parse(duel.code);if(!p){duel.err='Такого кода нет. Проверь буквы и цифры.';return render()}enter(p)},
dteam(i){join(+i);keep();render();fitRoute()},dgo(){game.s=Date.now();game.d=[];game.f=0;copied=false;keep();render()},
dshow(id){sel=id;render();show(BY[id])},
dhit(id){if(game.f)return;const i=game.d.indexOf(id);if(i>=0)game.d.splice(i,1);else{game.d.push(id);if(!S.finds[id])save('finds',id,{date:today(),note:'',photos:[],by:ME.n}).catch(()=>{})}if(game.d.length==game.n){game.f=Date.now();ME.g=[...ME.g,{c:game.code,n:game.n,t:game.f-game.s,d:today()}].slice(-50);saveMe()}keep();render()},
async dcopy(){try{await navigator.clipboard.writeText(`${t('Гномы Вроцлава')}, ${game.code}, ${ME.n} (${team(game.team)}): ${clock(game.f-game.s)}`);copied=true}catch{}render()},
dquit(){if(confirmDel!='game'){confirmDel='game';return render()}confirmDel='';game=null;route=null;keep();render()},
open(id){if(['photo','fav'].includes(flt))flt='all';open(id)},preset:k=>{const p=PRESETS.find(p=>p.k==k);startRoute({n:p.n,ids:p.ids})},own:id=>startRoute({n:S.routes[id].n,ids:S.routes[id].ids,saved:1}),
back(){tab='route';render();fitRoute()},close(){route=null;mode=null;tab='routes';render()},
shut(){sel=null;tab=route?.game?'duel':route?'route':'map';render()},gen(){if(gen.from=='me'&&!me){mode='me';tab='map';render();return}generate()},
pick(){route=route&&tab=='route'?{...route,saved:0}:{n:'Мой маршрут',ids:[]};mode='pick';route.path=null;sel=null;tab='route';render()},
done(){mode=null;build();render();fitRoute()},rev(){Object.assign(route,plan([...route.ids].reverse(),null,true));route.start=null;render()},
async saver(){const n=route.n=='Мой маршрут'||route.n=='Случайная прогулка'?`${t(route.n)} ${nice(today())}, ${gn(route.ids.length)}`:route.n,r=route;try{await save('routes','r'+Date.now().toString(36),{n,ids:[...r.ids]});r.saved=1;r.err=''}catch(e){r.err=e?.message||t('Не сохранилось. Попробуй ещё раз.')}render()},
async delroute(id){if(confirmDel!=id){confirmDel=id;return render()}confirmDel='';await save('routes',id,null).catch(()=>{});render()},
find:id=>newFind(id),photo:()=>$('file').click(),
async quick(){const id=sel;note='';try{await save('finds',id,{date:today(),note:'',photos:[],by:ME.n})}catch(e){note=e?.message||t('Не сохранилось. Попробуй ещё раз.')}render()},
async unfind(){if(confirmDel!=sel){confirmDel=sel;return render()}confirmDel='';note='';try{await save('finds',sel,null)}catch(e){note=e?.message||t('Не получилось. Попробуй ещё раз.')}render()},
async delg(){if(confirmDel!='g'+sel){confirmDel='g'+sel;return render()}const id=sel;confirmDel='';try{if(S.finds[id])await save('finds',id,null);await save('custom',id,null);sel=null;tab='map'}catch(e){note=e?.message||t('Не получилось. Попробуй ещё раз.')}render()},
choose(id){draft.id=id;sel=id;render();show(BY[id])},unchoose(){draft.id=null;draft.near=null;sel=null;render()},here(){whereAmI(draft)},isnew(){draft.isNew=true;draft.near=null;render()},isold(){draft.isNew=false;render()},where(){mode='new';render()},
cancel(){draft=null;tab=sel?'card':route?.game?'duel':route?'route':'map';render()},submit,unmode(){mode=null;geo='';pend=null;render()},flt(k){flt=k;render()},more(){more+=100;render()}};
document.addEventListener('click',e=>{const b=e.target.closest('[data-a]');if(b)act[b.dataset.a](b.dataset.id)});
document.querySelectorAll('nav [data-t]').forEach(b=>b.onclick=()=>{tab=b.dataset.t;if(tab=='routes'&&route&&!mode)tab=route.game?'duel':'route';if(mode){if(mode=='pick')route=null;mode=null}if(tab!='route')sel=null;if(['photo','fav'].includes(flt)&&tab!='list')flt='all';confirmDel='';render()});
$('meb').onclick=()=>{if(mode=='pick')route=null;mode=null;sel=null;tab='me';render()};
$('add').onclick=()=>{if(draft){tab='find';render()}else newFind(tab=='card'&&BY[sel]&&!found(BY[sel])?sel:null)};
sheet.addEventListener('input',e=>{const t=e.target,v=t.value;switch(t.id){case'q':q=v;more=60;$('res').innerHTML=res();fillPhotos($('res'));break;case'dq':draft.q=v;$('dres').innerHTML=dres();break;case'dname':draft.name=v;break;case'ddate':draft.date=v;break;case'dnote':draft.note=v;break;case'gfrom':gen.from=v;break;case'labn':lab.n=v.trim().slice(0,30);break;case'mname':ME.n=v.trim().slice(0,30);$('mnm').textContent=ME.n;saveMe();break;case'dn':duel.n=+v;$('dnv').textContent=v;break;case'dcode':duel.code=v;break;case'gn':gen.n=+v;$('gnv').textContent=v;break;case'gleft':gen.left=t.checked}});
$('zin').onclick=()=>zoom(1.6);$('zout').onclick=()=>zoom(1/1.6);$('home').onclick=()=>fly(-1240,-330,wide()?1.6:1.1);
// Геолокация работает только на собственном домене; внутри Claude точку ставят вручную.
let geo='',geoT=0,seeking=false,watch=null;const say=(m,ms)=>{geo=m;clearTimeout(geoT);if(ms)geoT=setTimeout(()=>{geo='';render()},ms);render()};
// Сначала точное место; если спутники молчат, хватит и приблизительного. Отказ отличаем от плохого сигнала.
const locate=()=>new Promise(done=>{const ask=(fine,ms,fail)=>navigator.geolocation.getCurrentPosition(p=>done({at:toXY(p.coords.latitude,p.coords.longitude),near:p.coords.accuracy}),e=>e.code==1?done({no:1}):fail(),{enableHighAccuracy:fine,timeout:ms,maximumAge:fine?10000:120000});ask(true,10000,()=>ask(false,10000,()=>done({})))});
const AWAY=15000,follow=()=>{if(watch!=null||document.hidden)return;watch=navigator.geolocation.watchPosition(p=>{const at=toXY(p.coords.latitude,p.coords.longitude);if(near(...at,1)[0]?.[0]<AWAY){me=at;dirty()}},()=>{},{enableHighAccuracy:true,maximumAge:5000})};
let following=false;document.addEventListener('visibilitychange',()=>{if(document.hidden){if(watch!=null)navigator.geolocation.clearWatch(watch);watch=null}else if(following)follow()});
$('me').onclick=async()=>{const hand=m=>{geo=m||'';clearTimeout(geoT);mode='me';if(!wide()&&tab!='route'||pend)tab='map';render()};if(window.claude||!navigator.geolocation)return hand();if(seeking)return;
  seeking=true;say('Определяю, где ты…');const l=await locate();seeking=false;
  if(!l.at)return hand(l.no?'Телефон не разрешил сайту узнать, где ты. Разреши геолокацию в настройках браузера.':'Не удалось поймать сигнал. Попробуй ещё раз.');
  const d=near(...l.at,1)[0]?.[0]??0;// Компьютер часто узнаёт место по интернету и ошибается на целые города, поэтому точку можно поставить рукой.
  if(d>AWAY){fly(-1240,-330,wide()?1.6:1.1);return hand('Устройство показывает место далеко от Вроцлава.')}
  geo='';me=l.at;following=true;follow();if(arrived())return;mode=null;fly(...me,l.near>1000?.5:2.2);if(l.near>300)return say(t('Место примерное, ошибка до {d}.',{d:km(l.near)}),9000);render()};
function size(){const r=M.getBoundingClientRect();W=r.width;H=r.height;dpr=devicePixelRatio||1;over.width=W*dpr;over.height=H*dpr;const w=wide()?$('side'):M;if(sheet.parentNode!=w){w.append(sheet);render()}dirty(true)}
$('meb').setAttribute('aria-label',t('Мой профиль'));$('lang').onchange=e=>{window.I18N.set(e.target.value);$('meb').setAttribute('aria-label',t('Мой профиль'));render()};
const ro=new ResizeObserver(size);ro.observe(M);const re=()=>{colors();dirty(true)};new MutationObserver(re).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});matchMedia('(prefers-color-scheme:dark)').addEventListener('change',re);document.fonts?.ready.then(()=>dirty(true));colors();

async function load(u,cb){const r=await fetch(u);if(!r.ok)throw Error(u);const rd=r.body.getReader(),a=[];let n=0;for(;;){const{done,value}=await rd.read();if(done)break;a.push(value);cb(n+=value.length)}return JSON.parse(await new Blob(a).text())}
const hot=window.claude?.hot;
const boot=async h=>{try{
  const[m,g]=await Promise.all([load('map.json',n=>$('pg').value=Math.min(96,n/37200)),load('gnomes.json',()=>{})]);
  for(const r of m){const[t,...a]=r;if(t=='road')addRoad(a[0]);else if(t=='names')names=a[0];else if(t=='places')places=a[0];else{const f=dec(a[0][0]),p=t=='water'?water:chunk(f[0],f[1])[t];a[0].forEach(k=>line(p,dec(k),true))}}
  comps();G=g;g.forEach(x=>BY[x.id]=x);if(!wide())V.s=.85;
  if(h?.v){Object.assign(V,h.v);flt=h.flt||'all';if(h.draft){draft=h.draft}if(h.route){route=h.route;build()}tab=h.tab||'map';sel=h.sel||null;if(tab=='find'&&!draft||tab=='route'&&!route)tab='map'}
  const sv=LS.get('game'),gp=sv.code&&parse(sv.code);if(gp){const on=sv.s&&!sv.f;if(on)tab='duel';setTimeout(()=>{const T=buildGame(gp);game={...gp,T,team:sv.team??null,s:sv.s||0,f:sv.f||0,d:sv.d||[]};if(on||tab=='duel'&&game.team!=null)join(game.team);render()},0);if(on)duel.busy=true;setTimeout(()=>{duel.busy=false;render()},1)}
  $('load').remove();sync();render();dirty(true);
  let i=0;const next=()=>{const p=PRESETS[i++];if(!p){if(['routes','map'].includes(tab)&&!mode)render();return}plans[p.k]=plan(p.ids.filter(k=>BY[k])).len;setTimeout(next,30)};setTimeout(next,400);
}catch(e){console.error(e);$('load').innerHTML='<b>'+t('Карта не загрузилась')+'</b><span>'+t('Проверь связь и обнови страницу.')+'</span>'}};
hot?.snapshot?.(()=>({v:{...V},flt,tab:mode?'map':tab,sel,route:route&&!route.game&&{n:route.n,ids:route.ids,start:route.start,saved:route.saved},draft:draft&&{id:draft.id,date:draft.date,note:draft.note,isNew:draft.isNew,name:draft.name,x:draft.x,y:draft.y,q:draft.q}}));
hot?.ready?hot.ready(boot):boot(hot?.data);
}
