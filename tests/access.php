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
echo "Studio access and route checks passed\n";
