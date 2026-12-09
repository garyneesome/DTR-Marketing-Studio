(function(root,factory){const m=factory();if(typeof module==='object'&&module.exports)module.exports=m;else root.DTRMSMusic=m;})(typeof globalThis!=='undefined'?globalThis:this,function(){
'use strict';
// A local energy estimate, not a claim about musical quality or tempo.
function chooseClip(samples,rate,seconds=15){
 const duration=samples.length/rate,len=Math.min(duration,seconds);if(!Number.isFinite(duration)||duration<=0)return {start:0,length:0};
 if(duration<=len)return {start:0,length:len};
 const hop=Math.max(1,Math.round(rate*.25)),stride=Math.max(1,Math.floor(rate/4000)),energy=[];
 for(let i=0;i<samples.length;i+=hop){let sum=0,n=0;for(let k=i;k<Math.min(i+hop,samples.length);k+=stride){sum+=samples[k]*samples[k];n++;}energy.push(Math.sqrt(sum/Math.max(1,n)));}
 const window=Math.max(1,Math.ceil(len/.25));let best=-1,index=0,total=0;
 for(let i=0;i<energy.length;i++){total+=energy[i];if(i>=window)total-=energy[i-window];const start=i-window+1;if(start<0||start*.25+len>duration+.001)continue;const score=total/window;if(score>best){best=score;index=start;}}
 return {start:Math.min(duration-len,index*.25),length:len};
}
function clampClip(duration,start,length){if(!Number.isFinite(duration)||duration<=0)return {start:0,length:0};const l=Math.min(duration,Math.max(1,Number(length)||15));return {start:Math.min(Math.max(0,Number(start)||0),Math.max(0,duration-l)),length:l};}
function supportedMime(){if(typeof MediaRecorder==='undefined')return '';return ['video/mp4;codecs=avc1,mp4a.40.2','video/mp4','video/webm;codecs=vp8,opus','video/webm'].find(t=>MediaRecorder.isTypeSupported(t))||'';}
async function decode(file){
 if(!file||file.size>40000000)throw Error('Choose an MP3 or WAV file up to 40 MB.');
 const AC=globalThis.AudioContext||globalThis.webkitAudioContext;if(!AC)throw Error('This browser cannot analyse audio.');
 const ctx=new AC();try{const buffer=await ctx.decodeAudioData(await file.arrayBuffer());if(buffer.duration>720||buffer.duration<1)throw Error('Choose an audio file between one second and 12 minutes.');return buffer;}finally{await ctx.close();}
}
function sceneMix(time,duration){const t=Math.max(0,Math.min(1,time/Math.max(.001,duration)));const alpha=t<.2?0:t<.3?(t-.2)/.1:t<.72?1:t<.86?1-(t-.72)/.14:0;return Math.max(0,Math.min(1,alpha));}
function frame(ctx,cover,frequency,time,duration,style,scene=null){
 const w=ctx.canvas.width,h=ctx.canvas.height;ctx.fillStyle='#0a0e17';ctx.fillRect(0,0,w,h);
 let energy=0;for(let i=0;i<32;i++)energy+=frequency[i]||0;energy/=32*255;
 const scale=Math.max(w/cover.width,h/cover.height)*(style==='Artwork pulse'?1+energy*.035:1+time/duration*.055),dw=cover.width*scale,dh=cover.height*scale;
 ctx.drawImage(cover,(w-dw)/2,(h-dh)/2,dw,dh);
 if(scene){const alpha=sceneMix(time,duration),z=Math.max(w/scene.width,h/scene.height)*(1+Math.max(0,time/duration)*.08),sw=scene.width*z,sh=scene.height*z;ctx.save();ctx.globalAlpha=alpha;ctx.drawImage(scene,(w-sw)/2,(h-sh)/2,sw,sh);ctx.restore();}
 const grad=ctx.createLinearGradient(0,h*.72,0,h);grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(1,'rgba(0,0,0,.72)');ctx.fillStyle=grad;ctx.fillRect(0,h*.72,w,h*.28);
 const count=48,bar=w*.84/count;for(let i=0;i<count;i++){const v=(frequency[Math.min(frequency.length-1,Math.floor(Math.pow(i/(count-1),1.7)*180))]||0)/255,bh=3+Math.pow(v,1.4)*h*.095;ctx.fillStyle='rgba(255,255,255,'+(.45+v*.55)+')';ctx.fillRect(w*.08+i*bar,h*.89-bh,bar*.66,bh);}
 ctx.fillStyle='rgba(255,255,255,.25)';ctx.fillRect(w*.08,h*.92,w*.84,3);ctx.fillStyle='#fff';ctx.fillRect(w*.08,h*.92,w*.84*Math.min(1,time/duration),3);
}
async function render({audio,cover,start,length,style,scene,signal,onProgress}){
 const mime=supportedMime(),AC=globalThis.AudioContext||globalThis.webkitAudioContext;
 if(!mime||!AC||!cover.captureStream)throw Error('Your browser cannot create an audio video. Try a current desktop Chrome or Edge browser.');
 const clip=clampClip(audio.duration,start,length);if(!clip.length)throw Error('No audio clip selected.');
 if(signal?.aborted)throw Error('Video creation cancelled.');
 const ctx=new AC(),cv=document.createElement('canvas');cv.width=720;cv.height=1280;const g=cv.getContext('2d'),frequency=new Uint8Array(512);let source,rec,stream,frameId,visibility,abort,timeout,started=false;
 try{
  await ctx.resume();if(signal?.aborted)throw Error('Video creation cancelled.');
  const dest=ctx.createMediaStreamDestination(),analyser=ctx.createAnalyser();analyser.fftSize=1024;source=ctx.createBufferSource();source.buffer=audio;source.connect(analyser);analyser.connect(dest);
  frame(g,cover,frequency,0,clip.length,style,scene);
  stream=cv.captureStream(24);for(const track of dest.stream.getAudioTracks())stream.addTrack(track);
  rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2500000,audioBitsPerSecond:128000});const chunks=[];
  const done=new Promise((resolve,reject)=>{rec.ondataavailable=e=>{if(e.data.size)chunks.push(e.data);};rec.onerror=()=>reject(Error('The browser could not render the video.'));rec.onstop=()=>{if(signal?.aborted||document.hidden)reject(Error('Video creation cancelled. Keep the editor visible while creating the video.'));else resolve(new Blob(chunks,{type:rec.mimeType||mime}));};});
  const stop=()=>{if(rec.state==='recording')rec.stop();};abort=stop;signal?.addEventListener('abort',abort,{once:true});visibility=()=>{if(document.hidden)stop();};document.addEventListener('visibilitychange',visibility);
  const t0=ctx.currentTime+.05;rec.start(250);started=true;source.onended=stop;source.start(t0,clip.start,clip.length);
  const draw=()=>{if(rec.state!=='recording')return;const t=Math.max(0,ctx.currentTime-t0);analyser.getByteFrequencyData(frequency);frame(g,cover,frequency,t,clip.length,style,scene);onProgress?.(Math.min(1,t/clip.length));frameId=requestAnimationFrame(draw);};draw();
  timeout=setTimeout(stop,(clip.length+3)*1000);
  const blob=await done;if(!blob.size)throw Error('No video was recorded.');return {blob,mime:blob.type,clip};
 }finally{clearTimeout(timeout);cancelAnimationFrame(frameId);signal?.removeEventListener('abort',abort);if(visibility)document.removeEventListener('visibilitychange',visibility);if(rec?.state==='recording')rec.stop();if(started)try{source.stop();}catch{}stream?.getTracks().forEach(t=>t.stop());await ctx.close();}
}
return {chooseClip,clampClip,supportedMime,decode,render,sceneMix};
});
