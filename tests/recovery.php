<?php
define('ABSPATH',__DIR__);
require __DIR__.'/../includes/recovery.php';
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
$incoming=['revision'=>3,'campaigns'=>[['id'=>'a','name'=>'Draft']]];$old=$incoming;$old['revision']=4;
check(DTRMS_Recovery::replay($old,$incoming,3),'Identical save retry rejected');
$changed=$incoming;$changed['campaigns'][0]['name']='Another draft';
check(!DTRMS_Recovery::replay($old,$changed,3),'Conflicting edit acknowledged');
check(!DTRMS_Recovery::replay($old,$incoming,2),'Older revision acknowledged');
check(!DTRMS_Recovery::replay(null,$incoming,3),'Missing state acknowledged');
echo "Save retry and conflict checks passed\n";
