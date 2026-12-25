const $=id=>document.getElementById(id),el=(tag,t,cls='')=>{const e=document.createElement(tag);e.textContent=t;e.className=cls;return e};
const tabs=[...document.querySelectorAll('[data-tab]')],money=n=>(n/100).toLocaleString('tr-TR',{style:'currency',currency:'TRY'}),when=t=>new Date(t).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'});
let data,busy=false,photos={},dirty=false;
function message(t,bad=false){$('message').className=t?bad?'alert error':'alert ok':'';$('message').textContent=t}
function go(i){
 tabs.forEach((s,j)=>{s.hidden=j!==i;$('menu').children[j].setAttribute('aria-pressed',i===j)});
 $('heading').textContent=tabs[i].dataset.tab; if(tabs[i].dataset.tab==='Bilgisayar kontrolü')$('workspace').hidden=false;else if(!data)$('workspace').hidden=true;window.scrollTo(0,0)
}
tabs.forEach((s,i)=>{const b=el('button',s.dataset.tab);b.onclick=()=>go(i);$('menu').append(b)});
document.querySelectorAll('[data-go]').forEach(b=>b.onclick=()=>go(+b.dataset.go));go(0);
function row(parent,t,v=''){
 const r=el('div','','entry');r.append(el('b',t),el('span',v));$(parent).append(r);return r
}
function action(r,t,fn){const b=el('button',t,'soft');b.type='button';b.onclick=fn;r.append(b)}
function renderUsers(){
 $('users').replaceChildren();
 for(const l of data.licenses){
  if(!(l.name+' '+l.hint).toLocaleLowerCase('tr').includes($('search').value.toLocaleLowerCase('tr')))continue;
  const id=l.id,r=row('users',l.name+' • …'+l.hint,(l.blocked?'Engelli':l.expires>Date.now()?'Aktif':'Süresi doldu')+' · '+when(l.expires));
  action(r,l.blocked?'Aç':'Engelle',()=>submit({action:'toggle',id}));
  action(r,'Uzat',()=>{const days=Number(prompt('Kaç gün eklensin?','30'));if(days)submit({action:'extend',id,days})});
  action(r,'Tahsilat ekle',()=>{const cents=Math.round(Number(prompt('Alınan tutar (TL)')?.replace(',','.'))*100);if(cents&&confirm(money(cents)+' kaydedilsin mi?'))submit({action:'order',id,cents})});
 }
 if(!$('users').children.length)row('users','Kayıt yok')
}
$('search').oninput=renderUsers;
function render(d){
 data=d;$('workspace').hidden=false;$('setup').hidden=d.enabled;$('storage').textContent=d.enabled?'DEPO BAĞLI':'TEMEL MOD';
 const s=d.site,f=d.files.find(x=>x.id===s.active);
 $('headline').textContent=f?'Windows • v'+f.version:'Windows • Sürüm seçilmedi';
 $('state').textContent=s.maintenance?'Bakım modu açık':({public:'Herkese açık',licensed:'Anahtarla indirme',closed:'İndirme kapalı'})[s.mode];
 for(const id of ['metrics','logs','all','files','orders','images'])$(id).replaceChildren();
 for(const [t,n] of [['İndirme',Object.values(d.downloads).reduce((a,b)=>a+b,0)],['Aktif anahtar',d.licenses.filter(l=>!l.blocked&&l.expires>Date.now()).length],['Toplam tahsilat',money(d.orders.reduce((a,b)=>a+b.cents,0))]]){
  const card=el('div','','box');card.append(el('span',t),el('h2',d.enabled?n:'—'));$('metrics').append(card)
 }
 d.log.forEach((v,i)=>{row('all',v.msg,when(v.at));if(i<4)row('logs',v.msg,when(v.at))});
 if(!d.log.length)for(const id of ['logs','all'])row(id,d.enabled?'Henüz işlem yok':'Geçmiş için depolama gerekiyor');
 document.querySelectorAll('fieldset').forEach(x=>x.disabled=!d.enabled);
 $('licenseOption').disabled=!d.enabled;$('undo').hidden=!d.history.length;
 for(const [k,v] of Object.entries(s)){const input=$('edit').elements.namedItem(k);if(input){if(input.type==='checkbox')input.checked=v;else input.value=v}}
 for(const [k,t] of [['logo','Logo'],['screen','Uygulama görüntüsü']]){
  const l=el('label',t),i=el('input',''),img=el('img','');i.type='file';i.accept='image/png,image/jpeg,image/webp';
  photos[k]=s[k];img.hidden=!s[k];if(s[k])img.src=s[k];l.append(i,img);$('images').append(l);
  action(l,'Kaldır',()=>{img.hidden=true;i.value='';photos[k]='';dirty=true});
  i.onchange=async()=>{try{
   const file=i.files[0];if(!file)return;if(file.size>5000000)throw Error();
   const a=await createImageBitmap(file),cv=document.createElement('canvas'),scale=Math.min(1,(k==='logo'?160:1080)/Math.max(a.width,a.height));
   cv.width=Math.ceil(a.width*scale);cv.height=Math.ceil(a.height*scale);cv.getContext('2d').drawImage(a,0,0,cv.width,cv.height);
   const url=cv.toDataURL('image/webp',.83);if(url.length>640000)throw Error();
   img.src=photos[k]=url;img.hidden=false;dirty=true
  }catch{alert('Daha küçük bir PNG, JPG veya WebP seçin (en fazla 5 MB).')}}
 }
 for(const file of d.files){
  const id=file.id,r=row('files','v'+file.version+(id===s.active?' • Seçili':''),file.ext.toUpperCase()+' · '+(file.size/1048576).toFixed(1)+' MB · '+(d.enabled?(d.downloads[id]||0)+' indirme':''));
  if(id!==s.active){
   action(r,'Bu sürümü seç',()=>confirm('İndirme kapanacak. Kurulum metnini kontrol edip Site içeriği bölümünden erişimi açabilirsin. Devam edilsin mi?')&&submit({action:'release',id}));
   if(id!=='legacy')action(r,'Sil',()=>confirm('Bu paket kalıcı olarak silinsin mi?')&&submit({action:'delete',id}))
  }
  const detail=el('details','');detail.append(el('summary','Dosya ayrıntıları'),el('p',file.notes),el('code','SHA-256 · '+file.sha));r.append(detail)
 }
 renderUsers();
 for(const o of d.orders)row('orders',d.licenses.find(l=>l.id===o.id)?.name,when(o.at)+' · '+money(o.cents));
 if(!d.orders.length)row('orders','Henüz tahsilat yok');
 dirty=false
}
async function submit(c,file){
 if(busy)return;
 if(dirty&&c?.action!=='site'&&!confirm('Kaydedilmemiş site değişikliklerini bırakmak istiyor musun?'))return;
 busy=true;$('workspace').inert=true;message(file?'Paket yükleniyor…':'Bağlanıyor…');$('bar').hidden=!file;
 try{
  if(c)c.rev=data.rev;
  const r=await fetch(file?'/upload':'/admin',file?{method:'POST',headers:{'X-Package':encodeURIComponent(JSON.stringify(c))},body:file}:c?{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(c)}:{});
  const d=await r.json();if(!r.ok)throw Error(d.error||'İşlem yapılamadı.');
  if(d.key){$('code').value=d.key;delete d.key;$('secret').showModal();$('code').select()}
  render(d);if(file)$('upload').reset();
  message(!c?'':file?'Paket yüklendi. Yayın için sürümü seç.':c.action==='release'?'Sürüm seçildi. İndirmeyi Site içeriği bölümünden açabilirsin.':'Kaydedildi.');if(c)window.scrollTo(0,0)
 }catch(e){message(e.message,true);window.scrollTo(0,0)}
 finally{busy=false;$('workspace').inert=false;$('bar').hidden=true}
}
$('secret').onclose=()=>$('code').value='';
$('edit').oninput=()=>dirty=true;
window.onbeforeunload=e=>{if(dirty||busy){e.preventDefault();e.returnValue=''}};
$('edit').onsubmit=e=>{e.preventDefault();const c=Object.fromEntries(new FormData(e.target));if(c.mode==='public'&&data.site.mode!=='public'&&!confirm('Dosya herkes tarafından indirilebilecek. Onaylıyor musun?'))return;submit({...c,...photos,action:'site',maintenance:!!c.maintenance})};
$('upload').onsubmit=e=>{e.preventDefault();const {file,version,notes}=Object.fromEntries(new FormData(e.target));if(file.size>48*1048576)return alert('En fazla 48 MB yüklenebilir.');submit({action:'upload',version,notes,ext:file.name.split('.').pop().toLowerCase()},file)};
$('add').onsubmit=e=>{e.preventDefault();const {name,days}=Object.fromEntries(new FormData(e.target));submit({action:'add',name,days:+days})};
$('undo').onclick=()=>confirm('Önceki içerik geri alınacak ve indirme kapatılacak. Devam edilsin mi?')&&submit({action:'restore'});


function initRemote(){
 const pair=$('rcPair');if(!pair)return;
 const key='bs-remote-control-v11';let device=null,online=false,working=false,editing=false;
 const msg=t=>$('rcMessage').textContent=t;
 function loadDevice(){try{const v=JSON.parse(localStorage.getItem(key));if(v&&/^[0-9a-f]{32}$/.test(v.id)&&/^[0-9a-f]{64}$/.test(v.key))return v}catch{}return null}
 device=loadDevice();
 async function call(action,extra={}){
  const payload=action==='pair'?{action}:{action,id:device?.id,key:device?.key,...extra};
  const r=await fetch('/remote/admin',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});
  const d=await r.json();if(!r.ok)throw Error(d.error||'İşlem başarısız.');return d
 }
 function controls(disabled){document.querySelectorAll('[data-rc]').forEach(b=>b.disabled=disabled);$('rcSchedule').querySelector('button').disabled=disabled;$('rcRevoke').disabled=disabled}
 function saveDevice(){try{localStorage.setItem(key,JSON.stringify(device));return true}catch{return false}}
 function showCode(){const box=$('rcCodeBox');if(!box)return;box.hidden=!device;if(!device)return;
  $('rcCode').value=device.code||'Önceki kod kaydedilmemiş';
  if($('rcDeviceId'))$('rcDeviceId').value=device.id;
  if($('rcCodeStatus'))$('rcCodeStatus').textContent=device.paired?'Cihaz eşleştirildi. Bu kod artık kullanılamaz; kayıt korunur.':device.expires&&Date.now()>=device.expires?'Kodun süresi doldu. Yalnızca ilk eşleştirme için yeni kod oluştur.':device.code?'Kod ilk bağlantı için 10 dakika geçerlidir. Kimseyle paylaşma.':'Cihaz bağlantısı kayıtlı. Yeni kod gerekmez.';
 }
 function visible(){for(const id of ['rcDevice','rcSchedule','rcHistoryBox'])$(id).hidden=!device;showCode()}
 async function refresh(){
  visible();if(!device||working)return;working=true;
  try{
   const d=await call('status');online=d.online===true;if(online&&(!device.paired||device.name!==d.name)){device.paired=true;device.name=d.name||'Bilgisayarım';saveDevice()}showCode();
   $('rcName').textContent=d.name||device.name||'Bilgisayarım';$('rcStatus').textContent=online?'● Çevrimiçi · '+d.desktop:d.waiting?'Eşleştirme bekleniyor':'● Bağlantı yok';
   $('rcPending').textContent=d.pending?'Bekleyen işlem: '+(d.pending.action==='shutdown'?'Kapatma':'Yeniden başlatma')+' · '+Math.max(0,Math.ceil(d.pending.at-Date.now()/1000))+' sn':d.command?'Komut iletiliyor…':d.last?(d.last.ok?'Son istek kabul edildi':'Son istek başarısız veya süresi doldu'):'';
   if(!editing&&d.schedule){$('rcEnabled').checked=d.schedule.enabled;$('rcTime').value=d.schedule.time;$('rcAction').value=d.schedule.action}
   $('rcHistory').replaceChildren();for(const e of d.events||[])row('rcHistory',e.text,when(e.time));
   showCode();
   controls(!online||!!d.command);
  }catch(e){online=false;controls(true);$('rcStatus').textContent='Bağlantı yok';msg(e.message)}
  finally{working=false}
 }
 function clear(){try{localStorage.removeItem(key)}catch{}device=null;online=false;$('rcCodeBox').hidden=true;visible();controls(true)}
 pair.onclick=async()=>{
  if(working)return;if(device&&!confirm('Mevcut tarayıcı bağlantısı değişecek. Devam edilsin mi?'))return;
  working=true;try{const d=await call('pair');const next={id:d.id,key:d.key,code:d.code,expires:d.expires,paired:false};device=next;const saved=saveDevice();msg(saved?'Kod ve cihaz kaydı kaydedildi. Kodu Windows kurulum ekranına gir.':'Tarayıcı kayıt izni vermedi. Sayfayı kapatmadan eşleştir.');visible()}catch(e){msg(e.message)}finally{working=false;refresh()}
 };
 $('rcCode').onclick=e=>e.target.select();
 $('rcForget').onclick=()=>{if(confirm('Bu tarayıcıdaki kontrol anahtarı silinecek. Yeniden eşleştirme gerekecek.')){clear();msg('Tarayıcı bağlantısı kaldırıldı. Bilgisayardaki program ayrıca kaldırılabilir.')}};
 async function send(action,extra={}){
  if(!online||working)return;working=true;controls(true);
  try{await call(action,extra);msg('İstek sıraya alındı. Bilgisayardan onay bekleniyor.');if(action==='schedule')editing=false;if(action==='revoke'){clear();msg('Yetki kaldırma isteği gönderildi. Bilgisayarda alınırsa program duracak.')}}catch(e){msg(e.message)}
  finally{working=false;refresh()}
 }
 document.querySelectorAll('[data-rc]').forEach(b=>b.onclick=()=>{const a=b.dataset.rc;if(a==='cancel'||confirm(({lock:'Windows kilitlensin mi?',shutdown:'Bilgisayar 45 saniye sonra kapatılsın mı?',restart:'Bilgisayar 45 saniye sonra yeniden başlatılsın mı?'})[a]))send(a)});
 $('rcSchedule').oninput=()=>editing=true;
 $('rcSchedule').onsubmit=e=>{e.preventDefault();send('schedule',{schedule:{enabled:$('rcEnabled').checked,time:$('rcTime').value,action:$('rcAction').value}})};
 $('rcRevoke').onclick=()=>{if(confirm('Bilgisayarın uzaktan kontrol yetkisi ve zamanlayıcısı kaldırılacak.'))send('revoke')};
 visible();controls(true);if(device)refresh();setInterval(()=>{if(!pair.closest('section').hidden&&!document.hidden)refresh()},4000);
}
initRemote();


submit()

