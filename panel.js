const $=id=>document.getElementById(id),el=(tag,t,cls='')=>{const e=document.createElement(tag);e.textContent=t;e.className=cls;return e};
const tabs=[...document.querySelectorAll('[data-tab]')],money=n=>(n/100).toLocaleString('tr-TR',{style:'currency',currency:'TRY'}),when=t=>new Date(t).toLocaleString('tr-TR',{dateStyle:'medium',timeStyle:'short'});
let data,busy=false,photos={},dirty=false;
function message(t,bad=false){$('message').className=t?bad?'alert error':'alert ok':'';$('message').textContent=t}
function go(i){
 tabs.forEach((s,j)=>{s.hidden=j!==i;$('menu').children[j].setAttribute('aria-pressed',i===j)});
 $('heading').textContent=tabs[i].dataset.tab;window.scrollTo(0,0)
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
 const form=$('remoteForm');if(!form)return;
 const input=$('remoteUrl'),link=$('remoteOpen'),status=$('remoteStatus'),key='bs-remote-private-url-v1';
 function checked(value){
  const u=new URL(value.trim());
  if(u.protocol!=='https:'||!u.hostname.endsWith('.ts.net')||u.port!=='8443'||u.username||u.password||u.pathname!=='/'||u.search||u.hash)throw Error('Kurulumun verdiği https://…ts.net:8443/ adresini gir.');
  return u.href;
 }
 function show(u){input.value=u;link.href=u;link.hidden=false;status.textContent='Özel bağlantı hazır. Bilgisayarın ve Tailscale bağlantısının açık olması gerekir.'}
 try{const v=localStorage.getItem(key);if(v)show(checked(v))}catch{status.textContent='Kaydedilmiş adres okunamadı.'}
 form.onsubmit=e=>{e.preventDefault();try{const u=checked(input.value);show(u);try{localStorage.setItem(key,u)}catch{status.textContent='Bağlantı hazır; tarayıcı adresi kalıcı kaydedemedi.'}}catch(err){status.textContent=err.message;link.hidden=true;link.removeAttribute('href')}};
 $('remoteClear').onclick=()=>{try{localStorage.removeItem(key)}catch{}input.value='';link.removeAttribute('href');link.hidden=true;status.textContent='Adres kaldırıldı.'};
}
initRemote();

submit()
