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
class WP_Error {public $code;function __construct($code,$message){$this->code=$code;}}
function is_wp_error($v){return $v instanceof WP_Error;}
function wp_safe_remote_get($url,$args){return $GLOBALS['checksum_response'];}
function wp_remote_retrieve_response_code($r){return $r['code'];}
function wp_remote_retrieve_body($r){return $r['body'];}
function download_url($url,$timeout){
 $file=tempnam(sys_get_temp_dir(),'dtrms-');
 check_update(is_string($file)&&is_file($file),'Checksum fixture requires writable temporary storage');
 check_update(file_put_contents($file,'fixture package')===15,'Could not write checksum fixture');
 $GLOBALS['last_download']=$file;return $file;
}
$hash=hash('sha256','fixture package');
check_update(DTRMS_Updates::checksum($hash.'  dtr-marketing-studio.zip'."\n")===$hash,'Valid checksum rejected');
check_update(DTRMS_Updates::checksum($hash.'  another.zip')==='','Wrong checksum filename accepted');
check_update(DTRMS_Updates::verify_download(false,'https://example.test/other.zip')===false,'Other updater intercepted');
$GLOBALS['checksum_response']=['code'=>200,'body'=>$hash.'  dtr-marketing-studio.zip'."\n"];
$download=DTRMS_Updates::verify_download(false,$base.'dtr-marketing-studio.zip');
check_update(is_string($download)&&is_file($download),'Verified package rejected');unlink($download);
$GLOBALS['checksum_response']['body']=str_repeat('a',64).'  dtr-marketing-studio.zip'."\n";
$download=DTRMS_Updates::verify_download(false,$base.'dtr-marketing-studio.zip');
check_update(is_wp_error($download)&&$download->code==='dtrms_checksum_mismatch','Mismatched package accepted');
check_update(!is_file($GLOBALS['last_download']),'Invalid downloaded package not removed');
$GLOBALS['checksum_response']['code']=404;
unset($GLOBALS['last_download']);
$download=DTRMS_Updates::verify_download(false,$base.'dtr-marketing-studio.zip');
check_update(is_wp_error($download)&&$download->code==='dtrms_checksum_unavailable','Missing checksum accepted');
check_update(!isset($GLOBALS['last_download']),'Download attempted despite missing checksum');
echo "Release validation and capability checks passed\n";
