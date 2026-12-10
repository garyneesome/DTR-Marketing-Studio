/* Network-only worker. No workspace data is cached or queued. */
self.addEventListener('fetch',event=>{
 const r=event.request,u=new URL(r.url);
 if(r.method!=='GET'||r.mode!=='navigate'||u.origin!==self.location.origin||u.pathname!==STUDIO_PATH||u.search!=='')return;
 event.respondWith(fetch(r,{cache:'no-store'}).catch(()=>new Response('<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DTR Studio — offline</title><style>body{font:17px system-ui,sans-serif;background:#14263d;color:white;margin:0;padding:32px;max-width:480px}a{color:#b7dfff}</style><h1>DTR Studio</h1><h2>You are offline</h2><p>Reconnect to open your private workspace. No campaign data is stored in the offline app.</p><p><a href="">Try again</a></p></html>',{status:503,headers:{'Content-Type':'text/html; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex','Content-Security-Policy':"default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'"}})));
});
