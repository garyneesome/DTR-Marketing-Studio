<?php
define('ABSPATH',__DIR__.'/');
function plugin_basename($path){return 'dtr-marketing-studio/dtr-marketing-studio.php';}
function current_user_can($cap){return in_array($cap,$GLOBALS['caps']??[],true);}
require __DIR__.'/../includes/updates.php';
function check_update($condition,$message){if(!$condition)throw new RuntimeException($message);}
$base=DTRMS_Updates::REPO.'/releases/download/v1.2.3/';
$valid=['draft'=>false,'prerelease'=>false,'tag_name'=>'v1.2.3','assets'=>[
 ['name'=>'dtr-marketing-studio.zip','state'=>'uploaded','size'=>123456,'browser_download_url'=>$base.'dtr-marketing-studio.zip'],
 ['name'=>'SHA256SUMS.txt','state'=>'uploaded','size'=>100,'browser_download_url'=>$base.'SHA256SUMS.txt']
]];
$r=DTRMS_Updates::parse($valid);check_update($r['version']==='1.2.3','Valid release rejected');
check_update(DTRMS_Updates::offer($r,'1.2.3')===false,'Same version offered');
check_update(DTRMS_Updates::offer($r,'2.0.0')===false,'Downgrade offered');
check_update(DTRMS_Updates::offer($r,'1.2.2')['package']===$base.'dtr-marketing-studio.zip','Wrong ZIP');
foreach([['draft'=>true],['prerelease'=>true],['tag_name'=>'v1.2.3-rc'],['assets'=>[]]] as $change)check_update(DTRMS_Updates::parse(array_replace($valid,$change))===null,'Invalid release accepted');
$bad=$valid;$bad['assets'][0]['browser_download_url']='https://example.com/malicious.zip';check_update(DTRMS_Updates::parse($bad)===null,'Untrusted package accepted');
$bad=$valid;array_pop($bad['assets']);check_update(DTRMS_Updates::parse($bad)===null,'Incomplete release accepted');
$GLOBALS['caps']=['dtrms_use_studio'];check_update(!DTRMS_Updates::can_install(),'Manager may install');
$GLOBALS['caps']=['manage_options'];check_update(!DTRMS_Updates::can_install(),'Admin without update capability may install');
$GLOBALS['caps']=['manage_options','update_plugins'];check_update(DTRMS_Updates::can_install(),'Authorised admin blocked');
echo "Release validation and capability checks passed\n";
