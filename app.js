const $=id=>document.getElementById(id);
if(location.search.includes('hata=' )&&$('error'))$('error').textContent=location.search.includes('429')?'Çok fazla deneme. Daha sonra tekrar deneyin.':'Kullanıcı adı veya şifre hatalı.';
if($('get')){
 const tabs=[...document.querySelectorAll('.tabs button')];
 const rows=[['İmza isteği',5,8,'Gönderilen istekleri izleyin, tekrarları önleyin.','M3 69L30 54L53 57L74 41L105 43L135 22L177 15'],['İndirilen rapor',4,7,'İndirilen ve atlanan raporları aynı ekranda takip edin.','M3 69L27 59L42 62L65 34L93 41L118 22L145 28L177 6'],['Listelenen rapor',6,9,'Yapı Kredi raporlarını ayrı bir listede yönetin.','M3 65L41 49L60 53L87 24L124 33L177 9'],['Başvuru kontrolü',3,5,'10, 11 ve 12. aşamalardaki başvuruları listeleyin.','M3 58L42 62L64 38L99 37L132 10L177 6']];
 tabs.forEach((b,i)=>b.onclick=()=>{tabs.forEach(t=>t.setAttribute('aria-pressed',t===b));const [label,n,total,desc,line]=rows[i];$('task').textContent=label;$('count').textContent=n+' / '+total;$('desc').textContent=desc;$('graph').setAttribute('d',line);$('progress').value=n/total;$('percent').textContent='%'+Math.round(n*100/total)});tabs[1].click();
 fetch('/durum').then(r=>{if(!r.ok)throw Error();return r.json()}).then(m=>{
  for(const k of ['title','accent','description','guide','notes'])$(k).textContent=m[k];
  document.title='Ekspertiz Software • '+m.title+' '+m.accent;
  if(m.logo){$('logo').src=m.logo;$('logo').hidden=false;$('mark').hidden=true}
  if(m.screen){$('screen').src=m.screen;$('screen').hidden=false;$('demo').hidden=true}
  if(m.note){$('notice').hidden=false;$('notice').textContent=m.note}
  if(m.plans){$('plans').hidden=false;$('prices').textContent=m.plans}
  if(m.email){$('mail').hidden=false;$('mail').textContent=m.email;$('mail').href='mailto:'+m.email}
  $('version').textContent='SÜRÜM '+m.version+'   /   WINDOWS';
  $('status').textContent='Windows 10 / 11   •   64 bit   •   '+(m.size/1048576).toFixed(1).replace('.',',')+' MB   •   '+m.ext.toUpperCase();
  $('hash').textContent='SHA-256 · '+m.sha;
  const needs=m.mode==='licensed'&&!m.maintenance;
  $('license').hidden=!needs;$('license').querySelector('input').required=needs;
  $('get').disabled=!needs&&!m.open;$('get').textContent=$('get').disabled?'İndirme kapalı':'↓  '+m.button;
  if(m.maintenance){$('title').textContent='Bakım';$('accent').textContent='çalışması';$('description').textContent='Lütfen daha sonra tekrar deneyin.';document.querySelectorAll('aside,section,article form,#status,nav a:not(.soft)').forEach(x=>x.hidden=true)}
 }).catch(()=>{$('get').textContent='Bağlantı kurulamadı';$('status').textContent='Lütfen sayfayı yenileyin.'})
}
