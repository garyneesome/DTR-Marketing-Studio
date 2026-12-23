(function(root,factory){const x=factory();if(typeof module==='object'&&module.exports)module.exports=x;else root.DTRMSAV=x;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';const CHUNK=524288,CLOUD_CHUNK=2097152;
function mimeFor(blob,kind){if(kind==='audio'){const t=blob.type.toLowerCase();return /wav|wave/.test(t)||/\.wav$/i.test(blob.name||'')?'audio/wav':/mpeg|mp3/.test(t)||/\.mp3$/i.test(blob.name||'')?'audio/mpeg':'';}return blob.type.startsWith('video/mp4')?'video/mp4':blob.type.startsWith('video/webm')?'video/webm':'';}
function to64(bytes){let text='';for(let i=0;i<bytes.length;i+=8192)text+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(text);}
async function hash(blob){if(!globalThis.crypto?.subtle)throw Error('Secure HTTPS is required to save private audio/video.');return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await blob.arrayBuffer())),b=>b.toString(16).padStart(2,'0')).join('');}
async function transfer(request,action,data){try{return await request(action,data);}catch(ex){if(ex.retryTransfer!==true)throw ex;return request(action,data);}}
async function store(request,blob,kind,progress){
 const mime=mimeFor(blob,kind),limit=kind==='audio'?40000000:16000000;if(!mime||blob.size<12||blob.size>limit)throw Error('Unsupported media or file exceeds the private storage limit.');
 const id=await hash(blob),start=await transfer(request,'dtrms_av_begin',{id,mime,bytes:String(blob.size)});
 if(start.ready)return id;
 const chunk=start.chunk===CLOUD_CHUNK?CLOUD_CHUNK:CHUNK;
 for(let p=0,offset=0;offset<blob.size;p++,offset+=chunk){const payload=to64(new Uint8Array(await blob.slice(offset,offset+chunk).arrayBuffer()));await transfer(request,'dtrms_av_put',{id,part:String(p),payload});progress?.(Math.min(1,(offset+chunk)/blob.size));}
 const done=await transfer(request,'dtrms_av_finish',{id});if(done.id!==id)throw Error('Media verification failed.');return id;
}
async function load(request,id,progress){
 if(!/^[a-f0-9]{64}$/.test(id))throw Error('Invalid saved media reference.');
 const r=await transfer(request,'dtrms_av_info',{id}),limit=r.mime==='audio/mpeg'||r.mime==='audio/wav'?40000000:r.mime==='video/mp4'||r.mime==='video/webm'?16000000:0;
 if(!Number.isInteger(r.bytes)||r.bytes<12||r.bytes>limit||![CHUNK,CLOUD_CHUNK].includes(r.chunk))throw Error('Invalid saved media information.');
 const chunk=r.chunk,chunks=[];for(let p=0,offset=0;offset<r.bytes;p++,offset+=chunk){const res=await transfer(request,'dtrms_av_read',{id,part:String(p)}),bin=atob(res.payload),bytes=Uint8Array.from(bin,c=>c.charCodeAt(0));if(bytes.length!==Math.min(chunk,r.bytes-offset))throw Error('Incomplete saved media.');chunks.push(bytes);progress?.(Math.min(1,(offset+chunk)/r.bytes));}
 const blob=new Blob(chunks,{type:r.mime});if(await hash(blob)!==id)throw Error('Saved media verification failed.');return blob;
}
return {mimeFor,store,load,hash,CHUNK};
});
