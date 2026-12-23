// Never cache private pages, API responses, media, Access tokens or branding.
// This is a network-only app with a generic offline explanation.
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
 const url=new URL(event.request.url);
 if(event.request.method!=='GET'||event.request.mode!=='navigate'||url.origin!==self.location.origin||!['/','/mail','/shop'].includes(url.pathname))return;
 event.respondWith(fetch(event.request).catch(()=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Studio is offline</title><style>body{font:17px/1.5 system-ui,sans-serif;background:#edf3f0;color:#18382d;display:grid;place-items:center;min-height:95vh;margin:0}main{max-width:26rem;padding:28px}a{display:inline-block;color:white;background:#146344;padding:12px 20px;border-radius:12px;text-decoration:none}</style><main><h1>You’re offline</h1><p>Reconnect to the internet to open your private Marketing Studio. Your saved work stays on the server.</p><a href="/">Try again</a></main></html>',{headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex,nofollow'}})));
});
