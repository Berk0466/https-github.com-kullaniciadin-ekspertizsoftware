import {execFileSync} from 'node:child_process';
import fs from 'node:fs';
for(const name of ['server.js','app.js','panel.js','storage.js'])execFileSync(process.execPath,['--check',name]);
for(const name of ['index.html','panel.html','login.html','style.css'])fs.accessSync(name);
console.log('Ekspertiz Software • site dosyaları hazır');
