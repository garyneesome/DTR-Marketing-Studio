// Administrator-only offline SQL generator. Never connects or executes.
// Run inspection first, verify the exact request with the owner, and check
// external account/access, backups, retention and R2 separately.
const [mode,ref,...flags]=process.argv.slice(2);
if(!['inspect','seal','finalize'].includes(mode)||!/^([a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12})$/.test(ref||'')){
 console.error('Usage: node retirement-plan.mjs inspect|seal|finalize REQUEST_REFERENCE [--reviewed --access-revoked --media-empty]');process.exit(1);
}
if(mode!=='inspect'&&(!flags.includes('--reviewed')||!flags.includes('--access-revoked')||mode==='finalize'&&!flags.includes('--media-empty'))){
 console.error('Review owner request, backups, suppression retention and external services; revoke Access first. Finalization also requires both exact R2 prefixes independently verified empty. No SQL generated.');process.exit(1);
}
const where="reference='"+ref+"'";
if(mode==='inspect')console.log("SELECT reference,state,requested_at,sealed_at,retired_at,user_id, 'studio/'||user_id||'/' AS image_prefix,'studio-av/'||user_id||'/' AS av_prefix,(SELECT COUNT(*) FROM workspaces WHERE workspaces.user_id=r.user_id) AS workspaces,(SELECT COUNT(*) FROM private_media WHERE private_media.user_id=r.user_id) AS images,(SELECT COUNT(*) FROM av_media WHERE av_media.user_id=r.user_id) AS av,(SELECT COUNT(*) FROM mail_subscribers WHERE mail_subscribers.user_id=r.user_id) AS subscribers,(SELECT COUNT(*) FROM buffer_receipts WHERE buffer_receipts.user_id=r.user_id) AS buffer_receipts FROM studio_retirement_requests r WHERE "+where+";");
if(mode==='seal')console.log("UPDATE studio_retirement_requests SET state='sealed',sealed_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE "+where+" AND state='requested';\nSELECT changes() AS affected;");
if(mode==='finalize')console.log("UPDATE studio_retirement_requests SET state='retired',media_verified=1,retired_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE "+where+" AND state='sealed';\nSELECT changes() AS affected;");
