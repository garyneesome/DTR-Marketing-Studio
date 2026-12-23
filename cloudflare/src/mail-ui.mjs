const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const safeJSON=x=>JSON.stringify(x).replace(/[<>&\u2028\u2029]/g,c=>'\\u'+c.charCodeAt(0).toString(16).padStart(4,'0'));
export function mailShell(config,nonce){
 if(!config)return '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Email marketing</title><main><h1>Set up your business first</h1><p>Email drafts and subscribers belong to one business.</p><a href="/">Return to Studio</a></main></html>';
 const {theme}=config;
 return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover"><meta name="robots" content="noindex,nofollow"><title>Email marketing · '+esc(config.brand)+'</title><link rel="stylesheet" href="/assets/cloud-mail.css"></head><body style="--accent:'+esc(theme.accent)+';--body:'+esc(theme.background)+';--ink:'+esc(theme.ink)+'"><main id="mail-app"><p role="status">Opening your private email workspace…</p></main><script nonce="'+nonce+'">window.CLOUD_MAIL='+safeJSON(config)+'</script><script defer src="/assets/cloud-mail.js"></script></body></html>';
}
