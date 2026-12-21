import http from 'node:http';
import fs from 'node:fs';
import {randomBytes,createHash} from 'node:crypto';
import {enabled,read,write,remove} from './storage.js';
const test=process.env.NODE_ENV==='test'&&!process.env.RENDER;
const cf=test?'http://127.0.0.1:10011':'https://ekspertizsoftware.pages.dev';
const hash=b=>createHash('sha256').update(b).digest('hex'),uuid=()=>randomBytes(16).toString('hex');
const original={id:'legacy',version:'3.0',ext:'zip',size:38945160,sha:'bd655164082b9abad7b4e17124fc530e5954cd719063a3385f8494af7bfe1f4f',notes:'Ziraat, Yapı Kredi ve VakıfBank bir arada.'};
const assets=Object.fromEntries(['index.html','login.html','panel.html','style.css','app.js','panel.js'].map(n=>[n,fs.readFileSync(new URL(n,import.meta.url))]));
const defaults={title:'Ekspertiz',accent:'uygulama',description:'Ziraat, Yapı Kredi ve VakıfBank raporlarınızı tek ekrandan yönetin. İmzaları takip edin, seçtiğiniz raporları topluca indirin.',note:'',button:'Windows için indir',guide:'ZIP dosyasını bir klasöre ayıklayın. BS_3_0 klasöründeki BS_ZIRAAT.exe dosyasını açın.',email:'',plans:'',maintenance:false,mode:'closed',active:'legacy',logo:'',screen:''};
const fresh=()=>({rev:0,site:{...defaults},files:[original],licenses:[],log:[],history:[],downloads:{},orders:[]});
function requireOk(v,msg='İstek geçersiz.',status=400){if(!v)throw Object.assign(Error(msg),{status})}
function clean(v,n){requireOk(typeof v==='string'&&v.length<=n);return v.trim()}
const remote=(path,opts={})=>fetch(cf+path,{redirect:'manual',signal:AbortSignal.timeout(18000),...opts});
async function legacy(){
 const r=await remote('/durum');if(!r.ok)throw Error();
 const v=await r.json();requireOk(typeof v.open==='boolean','İndirme durumu alınamadı.',503);
 return {...defaults,note:clean(v.note,250),mode:v.open?'public':'closed'}
}
let queue=Promise.resolve(),cache;
function exclusive(fn){const p=queue.then(fn);queue=p.catch(()=>{});return p}
async function load(){
 if(!enabled)return {...fresh(),site:await legacy()};
 if(cache)return structuredClone(cache);
 const b=await read('settings.json');
 if(b)cache=JSON.parse(b);
 else {
  const d=fresh();d.site=await legacy();
  await write('settings.json',JSON.stringify(d));cache=d
 }
 return structuredClone(cache)
}
async function save(d){await write('settings.json',JSON.stringify(d),true);cache=d}
const active=d=>d.files.find(f=>f.id===d.site.active);
function publicData(d){
 const s=d.site,f=active(d);
 return {...s,open:s.mode==='public'&&!s.maintenance,version:f.version,size:f.size,ext:f.ext,notes:f.notes,sha:f.sha}
}
function view(d){return {...d,enabled,licenses:d.licenses.map(({digest,...l})=>l)}}
async function bytes(f){
 let b;
 if(f.id==='legacy'){
 const r=await remote('/ekspertiz.zip',{signal:AbortSignal.timeout(90000)});
 requireOk(r.ok,'Eski dosya Cloudflare üzerinde kapalı veya erişilemiyor.',503);b=Buffer.from(await r.arrayBuffer())
 }else b=await read(f.id);
 requireOk(b&&hash(b)===f.sha,'Dosya doğrulanamadı.',503);return b
}
const date=()=>new Date().toISOString();
let uploading=false;
const limits=new Map();
function limit(req){
 const ip=req.headers['x-forwarded-for']?.split(',').at(-1)||req.socket.remoteAddress;
 const now=Date.now();
 if(limits.size>3000)for(const [k,l] of limits)if(l.until<now)limits.delete(k);
 if(!limits.has(ip)||limits.get(ip).until<now)limits.set(ip,{n:0,until:now+60000});
 requireOk(++limits.get(ip).n<=12,'Bir dakika sonra tekrar deneyin.',429)
}
async function body(req,max=16384){
 const out=[];let len=0;
 for await(const p of req){len+=p.length;requireOk(len<=max,'Dosya veya içerik fazla büyük.',413);out.push(p)}
 return Buffer.concat(out)
}
const messages={site:'Site ayarları güncellendi',upload:'Sürüm eklendi',release:'Aktif sürüm değiştirildi',delete:'Sürüm silindi',add:'Lisans oluşturuldu',toggle:'Lisans durumu değişti',extend:'Lisans uzatıldı',order:'Tahsilat kaydedildi',restore:'Önceki içerik geri alındı'};
async function change(req,c,cookie){
 const d=await load(),s=d.site;let key,dispose;
 requireOk(Object.hasOwn(messages,c.action));requireOk(d.rev===c.rev,'Panel başka bir yerde değişti. Sayfayı yenileyin.',409);
 if(!enabled){
  requireOk(c.action==='site'&&['public','closed'].includes(c.mode),'Kalıcı depolama bağlantısı gerekiyor.',409);
  const r=await remote('/kaydet',{method:'POST',headers:{cookie,origin:cf,'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({note:clean(c.note,250),open:c.mode==='public'?'yes':'no'})});
  requireOk(r.status===303&&r.headers.get('location')==='/panel?kayit=1','Kayıt başarısız.',503);
  s.mode=c.mode;s.note=c.note;return view(d)
 }
 if(['site','release','restore'].includes(c.action)){
  d.history.unshift({site:{...s},at:date()});d.history.length=Math.min(8,d.history.length)
 }
 if(c.action==='site'){
  for(const [k,n] of Object.entries({title:45,accent:45,description:600,button:45,guide:800,email:120,plans:500,note:250}))s[k]=clean(c[k],n);
  requireOk(s.title&&s.button&&(!s.email||/^[\w.+-]+@[\w.-]+\.[a-z]{2,}$/i.test(s.email)),'Başlık, düğme veya e-posta geçersiz.');
  requireOk(['public','licensed','closed'].includes(c.mode));
  s.maintenance=c.maintenance===true;s.mode=c.mode;
  for(const k of ['logo','screen']){
   if(c[k]===s[k])continue;
   if(!c[k]){s[k]='';continue}
   requireOk(/^data:image\/(png|jpeg|webp);base64,[a-zA-Z0-9+/=]{20,650000}$/.test(c[k]),'Görsel biçimi geçersiz.');
   s[k]=c[k]
  }
 }
 if(c.action==='restore'){requireOk(d.history[1]);d.site=d.history[1].site;d.site.mode='closed'}
 if(c.action==='upload'){
  requireOk(d.files.length<13,'En fazla 12 ek paket saklanabilir.');
  const version=clean(c.version,24),notes=clean(c.notes,500);
  requireOk(/^\d+(\.\d+){1,3}[a-z]?$/.test(version)&&!d.files.some(f=>f.version===version),'Yeni ve benzersiz bir sürüm girin.');
  const b=await body(req,48*1024*1024);
  const ext=c.ext;
  requireOk(b.length>64&&((ext==='zip'&&b.readUInt32LE()===0x04034b50&&b.lastIndexOf(Buffer.from('504b0506','hex'))>0)||(ext==='exe'&&b.toString('ascii',0,2)==='MZ'&&b.readUInt32LE(60)<b.length-4&&b.readUInt32LE(b.readUInt32LE(60))===17744)),'Geçerli bir ZIP veya Windows EXE seçin.');
  requireOk(!/BS_YAYIN\.exe|BS_Yonetim\/|\.pfx\b|\.pem\b|\.env\x00/i.test(b.toString('latin1')),'Yönetim aracı veya özel anahtar içeren paket yüklenemez.');
  const f={version,notes,ext,id:uuid(),size:b.length,sha:hash(b),at:date()};
  await write(f.id,b);d.files.unshift(f)
 }
 if(c.action==='release'||c.action==='delete'){
  const f=d.files.find(f=>f.id===c.id);requireOk(f&&f.id!==s.active);
  if(c.action==='release'){await bytes(f);s.active=f.id;s.mode='closed'}
  else{requireOk(f.id!=='legacy');d.files=d.files.filter(x=>x!==f);dispose=f.id;d.history=d.history.filter(x=>x.site.active!==f.id)}
 }
 if(c.action==='add'){
  const name=clean(c.name,80);requireOk(name&&Number.isInteger(c.days)&&c.days>0&&c.days<=3650);
  key='BS-'+randomBytes(16).toString('hex').toUpperCase();
  d.licenses.unshift({id:uuid(),name,digest:hash(key),hint:key.slice(-5),expires:Date.now()+86400000*c.days,blocked:false,at:date()})
 }
 if(['toggle','extend','order'].includes(c.action)){
  const l=d.licenses.find(x=>x.id===c.id);requireOk(l);
  if(c.action==='toggle')l.blocked=!l.blocked;
  if(c.action==='extend'){requireOk(Number.isInteger(c.days)&&c.days>0&&c.days<=3650);l.expires=Math.max(Date.now(),l.expires)+86400000*c.days}
  if(c.action==='order'){requireOk(Number.isSafeInteger(c.cents)&&c.cents>0&&c.cents<1e10);d.orders.unshift({id:l.id,cents:c.cents,at:date()})}
 }
 if(d.site.active==='legacy'&&d.site.mode!=='closed'){
  requireOk(d.site.mode==='public'&&(await legacy()).mode==='public','Eski sürüm ayrı bir sunucuda korunuyor. Yeni bir müşteri paketi yükleyip etkinleştirin.')
 }
 d.rev++;d.log.unshift({at:date(),msg:messages[c.action]});d.log=d.log.slice(0,80);
 await save(d);
 if(dispose)await remove(dispose).catch(()=>{});
 return {...view(d),key}
}
http.createServer(async(req,res)=>{
 const path=req.url.split('?')[0],post=req.method==='POST',json='application/json',html='text/html; charset=utf-8';
 function send(code,b,type=json,headers={}){
  res.writeHead(code,{'Content-Type':type,'Cache-Control':'private,no-store','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; img-src 'self' data:; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'",...headers});
  res.end(type===json?JSON.stringify(b):b)
 }
 try{
  if(!post&&!['GET','HEAD'].includes(req.method))return send(405,{});
  if(post)requireOk(req.headers.origin===(test?'http://':'https://')+req.headers.host,'İstek reddedildi.',403);
  if(!post){
   if(path==='/healthz')return send(200,'OK','text/plain');
   if(path==='/'||path==='/index.html')return send(200,assets['index.html'],html);
   if(['/style.css','/app.js','/panel.js'].includes(path))return send(200,assets[path.slice(1)],path.endsWith('.css')?'text/css':'text/javascript');
   if(path==='/durum')return send(200,publicData(await exclusive(load)));
  }
  if((!post&&path==='/ekspertiz.zip')||(post&&path==='/indir')){
   const d=await exclusive(load),s=d.site,f=active(d);
   requireOk(!s.maintenance&&s.mode!=='closed','İndirme kapalı.',403);
   if(s.mode==='licensed'){
    requireOk(post,'Lisans gerekli.',403);limit(req);
    const key=new URLSearchParams((await body(req,240)).toString()).get('key')?.trim().toUpperCase()||'';
    requireOk(d.licenses.some(l=>!l.blocked&&l.expires>Date.now()&&l.digest===hash(key)),'Anahtar geçersiz, engellenmiş veya süresi dolmuş.',403)
   }
   const headers={'Content-Disposition':'attachment; filename="ekspertiz.'+f.ext+'"','Content-Length':f.size};
   if(req.method==='HEAD')return send(200,'','application/octet-stream',headers);
   const b=await bytes(f);
   if(enabled)res.once('finish',()=>exclusive(async()=>{const a=await load();a.downloads[f.id]=(a.downloads[f.id]||0)+1;await save(a)}).catch(()=>{}));
   return send(200,b,'application/octet-stream',headers)
  }
  const cookie=(req.headers.cookie||'').split(/;\s*/).find(x=>/^__Host-es=[a-f0-9.-]{1,175}$/.test(x))||'';
  if(post&&path==='/cikis')return send(303,'',html,{Location:'/panel','Set-Cookie':'__Host-es=; Secure; HttpOnly; SameSite=Strict; Path=/; Max-Age=0'});
  if(post&&path==='/giris'){
   limit(req);const b=await body(req,4096);
   const r=await remote('/giris',{method:'POST',body:b,headers:{origin:cf,'Content-Type':'application/x-www-form-urlencoded'}});
   const sc=r.headers.get('set-cookie');
   if(r.status===303&&sc?.startsWith('__Host-es='))return send(303,'',html,{Location:'/panel','Set-Cookie':sc});
   requireOk([401,429].includes(r.status),'Giriş hizmeti yanıt vermedi.',503);
   return send(303,'',html,{Location:'/panel?hata='+r.status})
  }
  if(!((!post&&path==='/panel')||path==='/admin'||(post&&path==='/upload')))return send(404,{error:'Bulunamadı'});
  const check=cookie?await remote('/panel',{headers:{cookie}}):null;
  const ok=check?.ok&&(await check.text()).includes('action="/cikis"');
  if(path==='/panel')return send(200,assets[ok?'panel.html':'login.html'],html,{'X-Robots-Tag':'noindex'});
  requireOk(ok,'Oturum süresi doldu. Tekrar giriş yapın.',401);
  if(!post)return send(200,view(await exclusive(load)));
  if(path==='/upload'){
   requireOk(!uploading,'Başka bir yükleme sürüyor.',409);
   const c=JSON.parse(decodeURIComponent(req.headers['x-package']||'{}'));uploading=true;
   try{return send(200,await exclusive(()=>change(req,{...c,action:'upload'},cookie)))}finally{uploading=false}
  }
  const c=JSON.parse((await body(req,1400000)).toString());
  requireOk(c.action!=='upload');return send(200,await exclusive(()=>change(req,c,cookie)))
 }catch(e){
  const message=e.status?e.message:'Sunucu bağlantısı kurulamadı. Lütfen tekrar deneyin.';
  if(['/indir','/giris','/ekspertiz.zip'].includes(path))return send(e.status||503,message,'text/plain; charset=utf-8');
  send(e.status||503,{error:message})
 }
}).listen(Number(process.env.PORT||10000),'0.0.0.0')
