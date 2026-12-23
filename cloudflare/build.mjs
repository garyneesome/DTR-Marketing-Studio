import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import {ICONS} from './src/pwa-icons.mjs';
const dist=new URL('./dist/',import.meta.url);
await mkdir(new URL('assets/',dist),{recursive:true});
for(const name of ['model.js','artwork.js','av.js','music.js','training.js','studio.js','studio.css','login-mark.svg']){
 await copyFile(new URL('../assets/'+name,import.meta.url),new URL('assets/'+name,dist));
}
for(const name of ['cloud-mail.js','cloud-mail.css','cloud-woo.js','cloud-transfer.js'])await copyFile(new URL('./src/'+name,import.meta.url),new URL('assets/'+name,dist));
for(const size of [192,512])await writeFile(new URL('assets/studio-icon-'+size+'.png',dist),Buffer.from(ICONS[size],'base64'));
await copyFile(new URL('./src/studio-worker.js',import.meta.url),new URL('studio-worker.js',dist));

console.log('Cloudflare assets built in '+fileURLToPath(dist));
