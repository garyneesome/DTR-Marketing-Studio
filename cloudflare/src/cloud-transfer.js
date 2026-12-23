(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.DTRMSTransfer=api;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
const MAGIC='DTRFILE1',HEADER_MAX=2000000,TOTAL_MAX=100000000;
const types={'image/png':['image',5500000],'image/jpeg':['image',5500000],'image/webp':['image',5500000],'audio/mpeg':['audio',40000000],'audio/wav':['audio',40000000],'video/mp4':['video',16000000],'video/webm':['video',16000000]};
const enc=new TextEncoder(),dec=new TextDecoder();
function validate(files){
 if(!Array.isArray(files)||files.length>130)throw Error('Too many files in this backup.');
 const seen=new Set();let total=0;
 for(const f of files){const type=types[f?.mime];if(!type||f.kind!==type[0]||!/^[a-f0-9]{64}$/.test(f.id||'')||seen.has(f.id)||!Number.isSafeInteger(f.bytes)||f.bytes<12||f.bytes>type[1])throw Error('Invalid or duplicate media reference in the backup.');seen.add(f.id);total+=f.bytes;if(total>TOTAL_MAX)throw Error('Backup exceeds the 100 MB media limit.');}
 return total;
}
async function hash(blob){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');}
async function verify(file,blob){if(!(blob instanceof Blob)||blob.size!==file.bytes||await hash(blob)!==file.id)throw Error('A media file is incomplete or does not match its saved reference.');return blob;}
async function create(workspace,files,blobs){
 validate(files);if(!workspace||!Array.isArray(workspace.campaigns)||files.length!==blobs.length)throw Error('Invalid workspace backup.');
 for(let i=0;i<files.length;i++)await verify(files[i],blobs[i]);
 const header=enc.encode(JSON.stringify({schema:'dtr-studio-portable-1',workspace,files}));if(header.length>HEADER_MAX)throw Error('Backup metadata is too large.');
 const prefix=new Uint8Array(12);prefix.set(enc.encode(MAGIC));new DataView(prefix.buffer).setUint32(8,header.length,true);
 return new Blob([prefix,header,...blobs],{type:'application/octet-stream'});
}
async function identify(blob){return blob.size>=12&&dec.decode(await blob.slice(0,8).arrayBuffer())===MAGIC;}
async function parse(blob){
 if(!(blob instanceof Blob)||blob.size>12+HEADER_MAX+TOTAL_MAX||!await identify(blob))throw Error('Choose a supported Studio portable backup.');
 const prefix=new DataView(await blob.slice(0,12).arrayBuffer()),n=prefix.getUint32(8,true);
 if(!n||n>HEADER_MAX||12+n>blob.size)throw Error('Backup header is incomplete.');
 let header;try{header=JSON.parse(dec.decode(await blob.slice(12,12+n).arrayBuffer()));}catch{throw Error('Backup metadata is unreadable.');}
 if(header?.schema!=='dtr-studio-portable-1'||!Array.isArray(header.workspace?.campaigns))throw Error('Unsupported backup version.');
 const total=validate(header.files);if(12+n+total!==blob.size)throw Error('Backup file lengths do not match.');
 const raw=JSON.stringify(header.workspace);if(enc.encode(raw).length>1500000)throw Error('Workspace metadata is too large.');
 let offset=12+n;
 const media=header.files.map(f=>{const part=blob.slice(offset,offset+f.bytes,f.mime);offset+=f.bytes;return {...f,blob:part};});
 return {raw,media};
}
return {create,parse,identify,verify,hash};
});
