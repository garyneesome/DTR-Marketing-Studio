import { mkdir, copyFile, writeFile, readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {crc32} from 'node:zlib';
import {ICONS} from './src/pwa-icons.mjs';
const dist=new URL('./dist/',import.meta.url);
await mkdir(new URL('assets/',dist),{recursive:true});
for(const name of ['model.js','artwork.js','av.js','music.js','training.js','studio.js','studio.css','login-mark.svg']){
 await copyFile(new URL('../assets/'+name,import.meta.url),new URL('assets/'+name,dist));
}
for(const name of ['cloud-mail.js','cloud-mail.css','cloud-woo.js','cloud-site-reports.js','cloud-transfer.js','cloud-recovery.js'])await copyFile(new URL('./src/'+name,import.meta.url),new URL('assets/'+name,dist));
for(const size of [192,512])await writeFile(new URL('assets/studio-icon-'+size+'.png',dist),Buffer.from(ICONS[size],'base64'));
await copyFile(new URL('./src/studio-worker.js',import.meta.url),new URL('studio-worker.js',dist));

// Optional standalone WordPress companion, no user data or deployment secrets.
// Use the standard stored ZIP format so this also builds on Windows without
// introducing a package dependency or shell utility. Only fixed companion files.
const records=[],directory=[],companionFiles=['dtr-studio-signup.php','readme.txt','newsletter-popup.js','newsletter-popup.css'];let offset=0;
for(const file of companionFiles){
 const path='dtr-studio-signup/'+file,name=Buffer.from(path),bytes=await readFile(new URL('wordpress-companion/'+path,import.meta.url)),crc=crc32(bytes);
 const local=Buffer.alloc(30);local.writeUInt32LE(0x04034b50,0);local.writeUInt16LE(20,4);local.writeUInt16LE(33,12);local.writeUInt32LE(crc,14);local.writeUInt32LE(bytes.length,18);local.writeUInt32LE(bytes.length,22);local.writeUInt16LE(name.length,26);
 const central=Buffer.alloc(46);central.writeUInt32LE(0x02014b50,0);central.writeUInt16LE(20,4);central.writeUInt16LE(20,6);central.writeUInt16LE(33,14);central.writeUInt32LE(crc,16);central.writeUInt32LE(bytes.length,20);central.writeUInt32LE(bytes.length,24);central.writeUInt16LE(name.length,28);central.writeUInt32LE(offset,42);
 records.push(local,name,bytes);directory.push(central,name);offset+=local.length+name.length+bytes.length;
}
const central=Buffer.concat(directory),end=Buffer.alloc(22);end.writeUInt32LE(0x06054b50,0);end.writeUInt16LE(companionFiles.length,8);end.writeUInt16LE(companionFiles.length,10);end.writeUInt32LE(central.length,12);end.writeUInt32LE(offset,16);
await writeFile(new URL('assets/dtr-studio-signup.zip',dist),Buffer.concat([...records,central,end]));
console.log('Cloudflare assets built in '+fileURLToPath(dist));
