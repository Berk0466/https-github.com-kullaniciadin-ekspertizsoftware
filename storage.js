import fs from 'node:fs/promises';
const {SUPABASE_URL:url,SUPABASE_SECRET_KEY:key,TEST_DIR:dir,NODE_ENV}=process.env;
const local=NODE_ENV==='test'&&dir&&!process.env.RENDER;
export const enabled=!!(local||url||key);
const bucket='ekspertiz-private';
let ready=false;
async function api(path,method='GET',body,extra={}){
 if(!/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url)||!key)throw Error();
 const headers={apikey:key,...extra};
 if(key.startsWith('eyJ'))headers.Authorization='Bearer '+key;
 return fetch(url.replace(/\/$/,'')+'/storage/v1/'+path,{headers,method,body,redirect:'error',signal:AbortSignal.timeout(90000)});
}
async function check(){
 if(ready||local)return;
 const info=()=>api('bucket/'+bucket);
 let r=await info();
 if(!r.ok){
  await api('bucket','POST',JSON.stringify({id:bucket,name:bucket,public:false}),{'Content-Type':'application/json'});
  r=await info();
 }
 if(!r.ok||(await r.json()).public!==false)throw Error();
 ready=true;
}
export async function read(id){
 if(local)return fs.readFile(dir+'/'+id).catch(e=>{if(e.code!=='ENOENT')throw e;return null});
 await check();
 const r=await api('object/authenticated/'+bucket+'/'+id);
 if(!r.ok){let e=await r.json();if(e.error==='NoSuchKey'||e.error==='not_found'||e.error==='NoSuchObject'||e.message==='Object not found')return null;throw Error()}
 return Buffer.from(await r.arrayBuffer());
}
export async function write(id,b,replace=false){
 if(local){await fs.writeFile(dir+'/'+id+'.tmp',b);return fs.rename(dir+'/'+id+'.tmp',dir+'/'+id)}
 await check();
 const r=await api('object/'+bucket+'/'+id,'POST',b,{'Content-Type':'application/octet-stream','x-upsert':String(replace)});
 if(!r.ok)throw Error();
}
export async function remove(id){
 if(local)return fs.unlink(dir+'/'+id);
 if(!(await api('object/'+bucket,'DELETE',JSON.stringify({prefixes:[id]}),{'Content-Type':'application/json'})).ok)throw Error()
}
