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

class DTR_Marketing_Studio {public static $url='https://helpingyou.test/studio/';public static function studio_url(){return self::$url;}}
class DTRMS_Access {const CAP='dtrms_use_studio';}
class WP_User {public $caps;public function __construct($caps){$this->caps=$caps;}public function exists(){return true;}}
function user_can($u,$cap){return in_array($cap,$u->caps,true);}
function admin_url($path=''){return 'https://helpingyou.test/wp-admin/'.$path;}
function wp_parse_url($url,$component){return parse_url($url,$component);}
function wp_unslash($s){return $s;}
function wp_login_url($redirect){return 'https://helpingyou.test/wp-login.php?redirect_to='.rawurlencode($redirect);}
function add_query_arg($key,$value,$url){return $url.(strpos($url,'?')===false?'?':'&').rawurlencode($key).'='.rawurlencode($value);}
$_GET=[];$_POST=[];
$admin=new WP_User(['manage_options']);$manager=new WP_User(['dtrms_use_studio']);$customer=new WP_User(['read']);
foreach([$admin,$manager] as $u){
    check(DTRMS_Login::redirect(admin_url(),$studio,$u)===$studio,'Studio dashboard override not corrected');
    check(DTRMS_Login::redirect(admin_url('index.php'),$studio,$u)===$studio,'Studio index override not corrected');
    check(DTRMS_Login::redirect('/wp-admin/',$studio,$u)===$studio,'Relative dashboard override not corrected');
    check(DTRMS_Login::redirect($studio,$studio,$u)===$studio,'Studio destination changed');
    check(DTRMS_Login::redirect(admin_url(),admin_url(),$u)===admin_url(),'Ordinary admin login changed');
    check(DTRMS_Login::redirect('https://helpingyou.test/wp-login.php?action=verify',$studio,$u)==='https://helpingyou.test/wp-login.php?action=verify','Verification redirect changed');
    check(DTRMS_Login::redirect(admin_url('profile.php'),$studio,$u)===admin_url('profile.php'),'Non-dashboard destination changed');
}
check(DTRMS_Login::redirect(admin_url(),$studio,$customer)===admin_url(),'Unauthorised role redirected');
check(DTRMS_Login::redirect(admin_url(),$studio,new stdClass())===admin_url(),'Failed authentication redirected');
check(strpos(DTRMS_Login::url(),'dtrms_studio_login=1')!==false,'Studio login intent not marked');
$_POST=['dtrms_studio_login'=>'1'];
check(DTRMS_Login::redirect(admin_url(),admin_url(),$manager)===$studio,'Explicit form intent lost');
$_POST=['dtrms_studio_login'=>'1','interim-login'=>'1'];
check(DTRMS_Login::redirect(admin_url(),$studio,$manager)===admin_url(),'Interim login changed');
$_POST=[];$_GET=['dtrms_login'=>'1','action'=>'lostpassword'];
check(DTRMS_Login::redirect(admin_url(),admin_url(),$manager)===admin_url(),'Recovery marker changed normal redirect');
$_GET=[];DTR_Marketing_Studio::$url=$fallback;
check(DTRMS_Login::redirect(admin_url(),$fallback,$manager)===$fallback,'Fallback redirect changed');
echo "Scoped Studio post-login redirect checks passed\n";
