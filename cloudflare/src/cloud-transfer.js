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
 // A local corruption check, not a signature or proof of ownership.
 const workspaceText=JSON.stringify(workspace),filesText=JSON.stringify(files);
 const checksums={workspace:await hash(new Blob([workspaceText])),files:await hash(new Blob([filesText]))};
 const header=enc.encode(JSON.stringify({schema:'dtr-studio-portable-1',workspace,files,checksums}));if(header.length>HEADER_MAX)throw Error('Backup metadata is too large.');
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
 const metadataChecked=header.checksums!==undefined;
 if(metadataChecked&&(!/^[a-f0-9]{64}$/.test(header.checksums?.workspace||'')||!/^[a-f0-9]{64}$/.test(header.checksums?.files||'')||await hash(new Blob([raw]))!==header.checksums.workspace||await hash(new Blob([JSON.stringify(header.files)]))!==header.checksums.files))throw Error('Workspace or media metadata checksum does not match. Choose a fresh backup.');
 let offset=12+n;
 const media=header.files.map(f=>{const part=blob.slice(offset,offset+f.bytes,f.mime);offset+=f.bytes;return {...f,blob:part};});
 return {raw,media,metadataChecked};
}
async function reviewBackup(blob,progress=()=>{}){
 const parsed=await parse(blob),state=JSON.parse(parsed.raw),rows=state.campaigns;
 if(typeof state.brand!=='string'||!state.brand.trim()||state.brand.length>120||rows.length>100||rows.some(c=>!c||typeof c.name!=='string'||!Array.isArray(c.drafts)||c.drafts.length>100)||rows.reduce((n,c)=>n+c.drafts.length,0)>500)throw Error('Workspace metadata is not suitable for a Studio restore.');
 const refs=new Map(),imageKeys=new Set(['defaultLogoId','splashArtworkId','logoId','imageId','sceneId','backgroundId','small','large']);
 const add=(id,kind)=>{if(!/^[a-f0-9]{64}$/.test(id||''))return;const previous=refs.get(id);if(previous&&previous!==kind)throw Error('A media reference has incompatible types.');refs.set(id,kind);};
 function walk(v,depth=0){if(!v||typeof v!=='object')return;if(depth>14)throw Error('Workspace metadata is too deeply nested.');for(const [k,x] of Object.entries(v)){
  if(imageKeys.has(k))add(x,'image');else if(k==='audioId')add(x,'audio');else if(k==='videoId')add(x,'video');
  else if(k==='footageClips'&&Array.isArray(x))for(const f of x)add(f?.id,'video');
  else if(k==='mediaFavourites'&&Array.isArray(x))for(const f of x)add(f?.id,f?.kind==='Music track'?'audio':['Footage','Finished video'].includes(f?.kind)?'video':'image');
  else if(typeof x==='object')walk(x,depth+1);
 }}
 walk(state);
 const files=new Map(parsed.media.map(f=>[f.id,f.kind]));
 let checked=0;for(const f of parsed.media){await verify(f,f.blob);progress(++checked,parsed.media.length);}
 const missingRefs=[...refs].filter(([id,kind])=>files.get(id)!==kind).length;
 const n=v=>Number.isSafeInteger(v)&&v>0?v:0;
 const omitted=n(state.migrationSummary?.missing)+n(state.migrationSummary?.missingAV),skipped=n(state.migrationSummary?.skipped);
 return {brand:state.brand,campaigns:rows.length,drafts:rows.reduce((sum,c)=>sum+c.drafts.length,0),files:checked,bytes:parsed.media.reduce((sum,f)=>sum+f.bytes,0),metadataChecked:parsed.metadataChecked,missingRefs,omitted,skipped};
}
return {create,parse,identify,verify,hash,reviewBackup};
});
