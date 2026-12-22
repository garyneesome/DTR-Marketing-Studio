<?php
define('ABSPATH',__DIR__);
function home_url($path){return 'https://fixture.test/sub'.$path;}
function add_query_arg($key,$value,$url){return $url.(strpos($url,'?')===false?'?':'&').rawurlencode($key).'='.rawurlencode($value);}
function wp_json_encode($v,$flags=0){return json_encode($v,$flags);}
function get_option($key){return $GLOBALS['pwa_options'][$key]??null;}
function wp_parse_url($url){return parse_url($url);}
function get_post_mime_type($id){return $id===19?'image/png':'';}
function wp_get_upload_dir(){return ['baseurl'=>home_url('/wp-content/uploads'),'basedir'=>$GLOBALS['pwa_fixture_folder']];}
function get_site_icon_url($size){return $GLOBALS['pwa_icon_urls'][$size];}
require __DIR__.'/../includes/pwa.php';
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
$m=DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'));
check($m['start_url']==='https://fixture.test/sub/studio/'&&$m['scope']===$m['start_url'],'Incorrect site or scope');
check($m['display']==='standalone'&&count($m['icons'])===2,'Missing install metadata');
$custom=DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'),'#a52a73');
check($custom['id']===$m['id']&&$custom['background_color']===$custom['theme_color']&&$custom['theme_color']!==$m['theme_color'],'Appearance must not change app identity');
check(strpos($custom['icons'][0]['src'],'dtrms_colour=a52a73')!==false,'Custom icon colour missing');
check(DTRMS_PWA::colour('invalid')==='#137855'&&DTRMS_PWA::icon(180,'#a52a73')!==DTRMS_PWA::icon(180),'Invalid colour or unchanged icon');
foreach([180,192,512] as $s){$raw=DTRMS_PWA::icon($s);$info=getimagesizefromstring($raw);check($info&&$info[0]===$s&&$info[1]===$s&&$info['mime']==='image/png','Invalid PNG');}
$folder=sys_get_temp_dir().'/dtrms-site-icon-'.bin2hex(random_bytes(8));
mkdir($folder);$GLOBALS['pwa_fixture_folder']=$folder;
try{
    $GLOBALS['pwa_options']=['site_icon'=>19];
    foreach([192,512] as $size){
        file_put_contents($folder.'/public-'.$size.'.png',DTRMS_PWA::icon($size));
        $GLOBALS['pwa_icon_urls'][$size]=home_url('/wp-content/uploads/public-'.$size.'.png');
    }
    $app=function(){return DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'));};
    check($app()['icons']===$m['icons'],'Default must not reuse a Site Icon without opting in');
    $GLOBALS['pwa_options'][DTRMS_PWA::SITE_ICON_OPTION]='1';
    check(array_column($app()['icons'],'src')===array_values($GLOBALS['pwa_icon_urls']),'Public opt-in did not use actual 192/512 icon files');
    $GLOBALS['pwa_icon_urls'][192]='https://external.test/public-192.png';
    check($app()['icons']===$m['icons'],'External URL must fall back to generated artwork');
    $GLOBALS['pwa_icon_urls'][192]=home_url('/wp-content/uploads/%00public-192.png');
    check($app()['icons']===$m['icons'],'Malformed path must fall back to generated artwork');
    $GLOBALS['pwa_icon_urls'][192]=home_url('/wp-content/uploads/public-512.png');
    check($app()['icons']===$m['icons'],'Mis-sized file must fall back to generated artwork');
}finally{unlink($folder.'/public-192.png');unlink($folder.'/public-512.png');rmdir($folder);}
$public=[];
foreach([180,192,512] as $px)$public[$px]=base64_encode(DTRMS_PWA::icon($px,'#882255'));
$GLOBALS['pwa_options'][DTRMS_PWA::BRAND_OPTION]=['mode'=>'upload','colour'=>'#352176','barAccent'=>'#137855','images'=>$public];
$upload=DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'),'#a52a73');
check($upload['id']===$m['id']&&$upload['start_url']===$m['start_url']&&$upload['background_color']==='#352176'&&$upload['theme_color']===DTRMS_PWA::theme('#137855')['deep'],'Public branding changed install identity or did not override private appearance');
check(DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'),'#0000ff')['theme_color']===$upload['theme_color'],'An old installed manifest URL must see the new bar colour');
check(strpos($upload['icons'][0]['src'],'brand=')!==false&&strpos($upload['icons'][1]['src'],'brand=')!==false,'New launcher files need distinct public URLs for Android refresh');
check(DTRMS_PWA::custom_icon(192,DTRMS_PWA::branding())===base64_decode($public[192]),'Public icon was not read from the exact selected upload');
$GLOBALS['pwa_options'][DTRMS_PWA::BRAND_OPTION]=['mode'=>'built-in','colour'=>'#352176','images'=>[]];
check(DTRMS_PWA::custom_icon(192,DTRMS_PWA::branding())===''&&strpos(DTRMS_PWA::manifest(home_url('/studio/'),home_url('/studio/'))['icons'][0]['src'],'brand=')===false,'Reset exposed the old uploaded icon');
check(DTRMS_PWA::splash_colour('#FFFFB0')==='#ffffb0'&&DTRMS_PWA::splash_colour('red; background: blue')==='','Private splash CSS must be a validated hex colour');
check(DTRMS_PWA::splash_ink('#ffffb0')==='#000000'&&DTRMS_PWA::splash_ink('#062e1c')==='#ffffff','Splash foreground must contrast with the chosen background');
$worker=DTRMS_PWA::worker('/sub/studio/');check(strpos($worker,'STUDIO_PATH="\/sub\/studio\/"')!==false&&strpos($worker,'cache:\'no-store\'')!==false,'Worker scope or network-only policy missing');
check(strpos($worker,'caches.open')===false&&strpos($worker,'indexedDB')===false,'Private cache introduced');
echo "PWA metadata, icons and network-only worker checks passed\n";

check(DTRMS_PWA::workspace_title(['businessProfile'=>['id'=>'hair'],'brand'=>'The Glow Room'])==='The Glow Room · Marketing Studio','Business splash heading not personalised');
check(DTRMS_PWA::workspace_title(['businessProfile'=>['id'=>'dtr'],'brand'=>'Dark Trooper Recordings'])==='DTR Marketing Studio'&&DTRMS_PWA::workspace_title([])==='DTR Marketing Studio','Legacy DTR splash heading changed');
