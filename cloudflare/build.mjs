import { mkdir, copyFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
const dist=new URL('./dist/',import.meta.url);
await mkdir(new URL('assets/',dist),{recursive:true});
for(const name of ['model.js','artwork.js','av.js','music.js','training.js','studio.js','studio.css','login-mark.svg']){
 await copyFile(new URL('../assets/'+name,import.meta.url),new URL('assets/'+name,dist));
}
for(const name of ['cloud-mail.js','cloud-mail.css','cloud-woo.js'])await copyFile(new URL('./src/'+name,import.meta.url),new URL('assets/'+name,dist));
await writeFile(new URL('manifest.webmanifest',dist),JSON.stringify({name:'DTR Marketing Studio',short_name:'Studio',start_url:'/',scope:'/',display:'standalone',background_color:'#f1f5f9',theme_color:'#137855',icons:[{src:'/assets/login-mark.svg',sizes:'any',type:'image/svg+xml',purpose:'any'}]}));
console.log('Cloudflare assets built in '+fileURLToPath(dist));
