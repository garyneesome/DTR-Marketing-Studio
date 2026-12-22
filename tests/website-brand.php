<?php
define('ABSPATH',__DIR__);
define('OBJECT','OBJECT');
function check($ok,$msg){if(!$ok){fwrite(STDERR,$msg.PHP_EOL);exit(1);}}
function home_url($path='/'){return 'https://studio.example.test/sub'.$path;}
function wp_parse_url($url){return parse_url($url);}
function get_bloginfo($key,$filter='raw'){return 'Riverside Cafe';}
function sanitize_text_field($text){return trim(strip_tags($text));}
function get_theme_mod($key,$default=0){return 9;}
function get_option($key,$default=0){return 10;}
function wc_get_page_id($key){return 1;}
function get_page_by_path($slug,$type,$post_type){return ['contact'=>get_post(2),'book'=>get_post(3),'menu'=>get_post(4),'services'=>get_post(5)][$slug]??null;}
function get_post($id){return $GLOBALS['posts'][$id]??null;}
function get_post_mime_type($id){return 'image/png';}
function get_permalink($id){return $GLOBALS['urls'][$id]??'';}
function wp_get_upload_dir(){return ['basedir'=>$GLOBALS['base']];}
function get_attached_file($id,$unfiltered){return $GLOBALS['file'];}
function current_user_can($cap){return $cap==='manage_options';}
function is_user_logged_in(){return true;}
function is_ssl(){return true;}
function check_ajax_referer($action,$field){return true;}
function nocache_headers(){}
class WebsiteReply extends RuntimeException {public $data;}
function wp_send_json_error($data,$status=400){$e=new WebsiteReply('error',$status);$e->data=$data;throw $e;}
function wp_send_json_success($data){$e=new WebsiteReply('success',200);$e->data=$data;throw $e;}
require __DIR__.'/../includes/media.php';
require __DIR__.'/../includes/website-brand.php';
foreach ([1,2,3,4,5,9,10] as $id) $GLOBALS['posts'][$id]=(object)['ID'=>$id,'post_type'=>$id>=9?'attachment':'page','post_status'=>$id>=9?'inherit':'publish','post_password'=>'','post_parent'=>0];
$GLOBALS['posts'][3]->post_status='draft';
$GLOBALS['posts'][4]->post_password='private';
$GLOBALS['urls']=[1=>home_url('/shop/'),2=>home_url('/contact/'),3=>home_url('/book/'),4=>home_url('/menu/'),5=>'https://elsewhere.test/services/'];
$details=DTRMS_Website_Brand::details();
check($details['name']==='Riverside Cafe'&&$details['logo']===true,'Site identity missing');
check(array_column($details['links'],'label')===['Homepage','Shop','Contact'],'Unpublished, protected or external page link exposed');
$GLOBALS['posts'][9]->post_parent=3;
$GLOBALS['posts'][10]->post_status='private';
check(DTRMS_Website_Brand::details()['logo']===false,'Private logo exposed');
$GLOBALS['posts'][9]->post_parent=0;
$_SERVER['REQUEST_METHOD']='POST';
$base=sys_get_temp_dir().'/dtr-website-brand-'.uniqid();
mkdir($base);$GLOBALS['base']=$base;
$png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jRZkAAAAASUVORK5CYII=';
$fixtureLogoPath=$base.'/logo.png';$GLOBALS['file']=$fixtureLogoPath;file_put_contents($fixtureLogoPath,base64_decode($png));
try{
    try{DTRMS_Website_Brand::logo();throw new RuntimeException('Missing response');}
    catch(WebsiteReply $e){check($e->getCode()===200&&$e->data['data']==='data:image/png;base64,'.$png,'Valid local logo not read');}
    $outside=tempnam(sys_get_temp_dir(),'dtr-outside-');file_put_contents($outside,base64_decode($png));$GLOBALS['file']=$outside;
    try{DTRMS_Website_Brand::logo();throw new RuntimeException('Missing response');}
    catch(WebsiteReply $e){check($e->getCode()===404,'File outside uploads exposed');}
    unlink($outside);$GLOBALS['file']=$fixtureLogoPath;file_put_contents($fixtureLogoPath,'not an image');clearstatcache();
    try{DTRMS_Website_Brand::logo();throw new RuntimeException('Missing response');}
    catch(WebsiteReply $e){check($e->getCode()===400,'Invalid logo accepted');}
}finally{unlink($fixtureLogoPath);rmdir($base);}
echo "Website branding discovery: published local links, private attachment exclusion, bounded local logo preview and invalid file rejection passed\n";
