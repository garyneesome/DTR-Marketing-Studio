<?php
define('ABSPATH',__DIR__);
function home_url($path){return 'https://fixture.test/sub'.$path;}
function add_query_arg($key,$value,$url){return $url.(strpos($url,'?')===false?'?':'&').rawurlencode($key).'='.rawurlencode($value);}
function wp_json_encode($v,$flags=0){return json_encode($v,$flags);}
require __DIR__.'/../includes/pwa.php';
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
$m=DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'));
check($m['start_url']==='https://fixture.test/sub/studio/'&&$m['scope']===$m['start_url'],'Incorrect site or scope');
check($m['display']==='standalone'&&count($m['icons'])===2,'Missing install metadata');
foreach([180,192,512] as $s){$raw=DTRMS_PWA::icon($s);$info=getimagesizefromstring($raw);check($info&&$info[0]===$s&&$info[1]===$s&&$info['mime']==='image/png','Invalid PNG');}
$worker=DTRMS_PWA::worker('/sub/studio/');check(strpos($worker,'STUDIO_PATH="\/sub\/studio\/"')!==false&&strpos($worker,'cache:\'no-store\'')!==false,'Worker scope or network-only policy missing');
check(strpos($worker,'caches.open')===false&&strpos($worker,'indexedDB')===false,'Private cache introduced');
echo "PWA metadata, icons and network-only worker checks passed\n";
