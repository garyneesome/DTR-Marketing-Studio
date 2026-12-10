<?php
define('ABSPATH',__DIR__);
require __DIR__.'/../includes/login.php';
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
$studio='https://helpingyou.test/studio/';
check(DTRMS_Login::matches($studio,$studio,'','login'),'Studio login not themed');
check(!DTRMS_Login::matches('https://helpingyou.test/wp-admin/',$studio,'','login'),'Admin login themed');
check(!DTRMS_Login::matches('https://other.test/studio/',$studio,'','login'),'Other domain themed');
check(!DTRMS_Login::matches('',$studio,'','login'),'Ordinary login themed');
check(!DTRMS_Login::matches('',$studio,'1','login'),'Marker alone themes ordinary login');
check(DTRMS_Login::matches('',$studio,'1','lostpassword'),'Recovery styling missing');
check(!DTRMS_Login::matches('',$studio,'','lostpassword'),'Ordinary recovery themed');
$fallback='https://helpingyou.test/?dtrms_studio=1';
check(DTRMS_Login::matches($fallback,$fallback,'','login'),'Fallback URL not themed');
check(DTRMS_Login::body_class(['login'])===['login','dtrms-studio-login'],'Body class missing');
echo "Scoped Studio login checks passed\n";
