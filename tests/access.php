<?php
define('ABSPATH',__DIR__);
$GLOBALS['caps']=[];
function current_user_can($c){return in_array($c,$GLOBALS['caps'],true);}
function get_role($r){return $GLOBALS['role']??null;}
function add_role($r,$label,$caps){$GLOBALS['role']=['name'=>$r,'label'=>$label,'caps'=>$caps];}
require __DIR__.'/../includes/access.php';
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
check(!DTRMS_Access::allowed(),'Anonymous access permitted');
$GLOBALS['caps']=['read'];check(!DTRMS_Access::allowed(),'Customer access permitted');
$GLOBALS['caps']=['read',DTRMS_Access::CAP];check(DTRMS_Access::allowed()&&!DTRMS_Access::can_configure(),'Manager access or shared configuration boundary incorrect');
$GLOBALS['caps']=['manage_options'];check(DTRMS_Access::allowed()&&DTRMS_Access::can_configure(),'Admin access broken');
DTRMS_Access::register_role();check($GLOBALS['role']['caps']===['read'=>true,DTRMS_Access::CAP=>true],'Role is not least privilege');
check(DTRMS_Access::matches_route('studio','',false),'Studio route missing');
check(!DTRMS_Access::matches_route('studio','',true),'Existing studio page shadowed');
check(!DTRMS_Access::matches_route('shop','',false),'Other route intercepted');
check(DTRMS_Access::matches_route('','1',true),'Fallback route missing');
// Exercise the actual registered AJAX entry points, without a live WordPress installation.
$GLOBALS['hooks']=[];$GLOBALS['secure']=true;$GLOBALS['signed_in']=true;$GLOBALS['no_cache']=0;
function add_action($name,$callback,$priority=10,$accepted_args=1){$GLOBALS['hooks'][$name][$priority][]=$callback;}
function add_filter($name,$callback,$priority=10,$accepted_args=1){}
function is_ssl(){return $GLOBALS['secure'];}
function is_user_logged_in(){return $GLOBALS['signed_in'];}
function nocache_headers(){$GLOBALS['no_cache']++;}
class StudioAjaxDenied extends RuntimeException {}
function wp_send_json_error($data,$status=400){throw new StudioAjaxDenied($data['message'],$status);}
require __DIR__.'/../dtr-marketing-studio.php';
function gate_status($hook){
    $callbacks=$GLOBALS['hooks'][$hook][0]??[];
    check(count($callbacks)===1,'Missing or duplicate entry gate: '.$hook);
    try{$callbacks[0]();return 200;}catch(StudioAjaxDenied $e){return $e->getCode();}
}
$expected=['background','dex_weekly_status','dex_weekly_update','save','shop_products','public_shop_products','shop_product_review','shop_performance_report','shop_campaign_tracking','shop_weekly_campaign_tracking','mail_weekly_report','session','launch_status','launch_website_logo','business_website_ideas','business_destination_check','release_status','diagnostics','install_icon_save','config_read','config_save','config_test','config_models','ai','research','stock_search','artwork','provider_status','media_store','media_read','media_cleanup','av_begin','av_put','av_finish','av_info','av_read','av_cleanup','pub_settings','pub_orgs','pub_channels','pub_slots','pub_receipt','pub_schedule','pub_calendar','pub_refresh','pub_metrics_settings','pub_preview','pub_resolve'];
$registered=array_values(array_filter(array_keys($GLOBALS['hooks']),function($name){return strpos($name,'wp_ajax_dtrms_')===0;}));
check(count($registered)===count($expected),'Unexpected missing or additional AJAX action');
$_SERVER['REQUEST_METHOD']='POST';
foreach($expected as $name){
    $hook='wp_ajax_dtrms_'.$name;$admin=in_array($name,['diagnostics','install_icon_save'],true)||strpos($name,'config_')===0;
    check(count($GLOBALS['hooks'][$hook][10]??[])===1&&is_callable($GLOBALS['hooks'][$hook][10][0]),'Missing handler: '.$name);
    $GLOBALS['caps']=['read'];check(gate_status($hook)===403,'Customer could access '.$name);
    $GLOBALS['caps']=['read',DTRMS_Access::CAP];check(gate_status($hook)===($admin?403:200),'Wrong manager permissions for '.$name);
    $GLOBALS['caps']=['manage_options'];check(gate_status($hook)===200,'Admin rejected by '.$name);
    $_SERVER['REQUEST_METHOD']='GET';check(gate_status($hook)===405,'GET accepted by '.$name);$_SERVER['REQUEST_METHOD']='POST';
    $GLOBALS['secure']=false;check(gate_status($hook)===403,'HTTP accepted by '.$name);$GLOBALS['secure']=true;
    $GLOBALS['signed_in']=false;check(gate_status($hook)===401,'Anonymous access allowed by '.$name);$GLOBALS['signed_in']=true;
}
check(count($GLOBALS['hooks']['admin_post_dtrms_install_release'][10]??[])===1&&is_callable($GLOBALS['hooks']['admin_post_dtrms_install_release'][10][0]),'Missing authorised installation handler');
check(is_callable($GLOBALS['hooks']['admin_post_dtrms_public_shop_image'][10][0]??null),'Missing authenticated image handler');
check(!isset($GLOBALS['hooks']['admin_post_nopriv_dtrms_public_shop_image']),'Unauthenticated image handler registered');
check(!isset($GLOBALS['hooks']['admin_post_nopriv_dtrms_install_release']),'Unauthenticated installation endpoint registered');
$public=array_values(array_filter(array_keys($GLOBALS['hooks']),function($name){return strpos($name,'wp_ajax_nopriv_dtrms_')===0;}));
check($public===['wp_ajax_nopriv_dtrms_session'],'Unexpected unauthenticated endpoint');
$GLOBALS['signed_in']=false;check(gate_status($public[0])===401,'Anonymous session renewal allowed');
check($GLOBALS['no_cache']>0,'No cache protection applied');
echo "Studio access, AJAX security gate and route checks passed\n";
