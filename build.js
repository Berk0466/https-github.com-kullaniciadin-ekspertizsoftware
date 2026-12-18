import {createHash} from "node:crypto";
import {writeFile,readFile} from "node:fs/promises";
const expected='bd655164082b9abad7b4e17124fc530e5954cd719063a3385f8494af7bfe1f4f';
const ok=b=>createHash('sha256').update(b).digest('hex')===expected;
const target=new URL('./ekspertiz.zip',import.meta.url);
if(!ok(await readFile(target).catch(()=>Buffer.alloc(0)))){
 const r=await fetch('https://ekspertizsoftware.pages.dev/ekspertiz.zip',{redirect:'error',signal:AbortSignal.timeout(120000)});
 if(!r.ok)throw Error('İndirme açık olmalı. HTTP '+r.status);
 const data=Buffer.from(await r.arrayBuffer());
 if(!ok(data))throw Error('V3.0 ZIP dosyası bütünlük kontrolünü geçemedi.');
 await writeFile(target,data);
}
console.log('V3.0 ZIP doğrulandı.');
