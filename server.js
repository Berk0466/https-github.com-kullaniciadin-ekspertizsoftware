import http from 'node:http';
import fs from 'node:fs';
import {pipeline} from 'node:stream/promises';
import {createHash} from 'node:crypto';
const origin='https://ekspertizsoftware.pages.dev';
const home=fs.readFileSync(new URL('./index.html',import.meta.url));
const file=new URL('./ekspertiz.zip',import.meta.url);
const size=fs.statSync(file).size;
if(createHash('sha256').update(fs.readFileSync(file)).digest('hex')!=='bd655164082b9abad7b4e17124fc530e5954cd719063a3385f8494af7bfe1f4f')throw Error('ZIP doğrulanamadı.');
const headers={'Cache-Control':'private, no-store','X-Frame-Options':'DENY','X-Content-Type-Options':'nosniff','Referrer-Policy':'same-origin','Content-Security-Policy':"default-src 'self'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'"};
const plain='text/plain; charset=utf-8',html='text/html; charset=utf-8';
async function state(){
 const r=await fetch(origin+'/durum',{signal:AbortSignal.timeout(12000),redirect:'error'});
 if(!r.ok)throw Error();
 const v=await r.json();
 if(typeof v.open!=='boolean'||typeof v.note!=='string')throw Error();
 return {open:v.open,note:v.note.slice(0,250)};
}
const server=http.createServer(async(req,res)=>{
 const send=(code,data,type=plain,more={})=>{res.writeHead(code,{...headers,'Content-Type':type,...more});res.end(data)};
 try{
 const path=req.url.split('?')[0],post=req.method==='POST';
 if(!post&&!['GET','HEAD'].includes(req.method))return send(405,'Yöntem geçersiz');
 if(!post&&path==='/healthz')return send(200,'OK');
 if(!post&&['/','/index.html'].includes(path))return send(200,home,html);
 if(!post&&path==='/durum')return send(200,JSON.stringify(await state()),'application/json');
 if(!post&&path==='/ekspertiz.zip'){
 if(!(await state()).open)return send(403,'İndirme kapalı');
 res.writeHead(200,{...headers,'Content-Type':'application/zip','Content-Disposition':'attachment; filename="ekspertiz.zip"','Content-Length':size});
 if(req.method==='HEAD')return res.end();
 return await pipeline(fs.createReadStream(file),res);
 }
 if(post?!['/giris','/kaydet','/cikis'].includes(path):path!=='/panel')return send(404,'Bulunamadı');
 let body;
 const h={};
 const cookie=(req.headers.cookie||'').split(/;\s*/).find(c=>/^__Host-es=[0-9a-f.\-]{1,175}$/.test(c));
 if(cookie)h.cookie=cookie;
 if(post){
 if(req.headers.origin!=='https://'+req.headers.host||!req.headers['content-type']?.startsWith('application/x-www-form-urlencoded'))return send(403,'İstek reddedildi');
 let length=0,parts=[];
 for await(const part of req){length+=part.length;if(length>4096)return send(413,'İstek çok uzun');parts.push(part)}
 body=Buffer.concat(parts);h.origin=origin;h['Content-Type']='application/x-www-form-urlencoded';
 }
 const route=req.url==='/panel?kayit=1'?req.url:path;
 const r=await fetch(origin+route,{method:post?'POST':'GET',headers:h,body,redirect:'manual',signal:AbortSignal.timeout(15000)});
 const extra={'X-Robots-Tag':'noindex'};
 const sc=r.headers.get('set-cookie');
 if(sc?.startsWith('__Host-es='))extra['Set-Cookie']=sc;
 if(r.status===303&&['/panel','/panel?kayit=1'].includes(r.headers.get('location')))return send(303,'',plain,{...extra,Location:r.headers.get('location')});
 if(![200,401,403,429].includes(r.status))throw Error();
 return send(r.status,await r.text(),r.headers.get('content-type')?.startsWith('text/html')?html:plain,extra);
 }catch{if(res.headersSent)res.destroy();else send(503,'Hizmete geçici olarak erişilemiyor. Lütfen yeniden deneyin.')}
});
server.listen(Number(process.env.PORT||10000),'0.0.0.0');
