<?php
define('ABSPATH',__DIR__);
function wc_get_product_id_by_sku($sku){return ['PARENT'=>10,'VAR-RED'=>11,'DENIED'=>20][$sku]??0;}
function get_post_type($id){return [10=>'product',11=>'product_variation',20=>'product'][$id]??false;}
function wp_get_post_parent_id($id){return $id===11?10:0;}
function current_user_can($cap,$id){return $cap==='edit_post'&&$id===10;}
require __DIR__.'/../includes/shop.php';
function verify($ok,$message){if(!$ok){fwrite(STDERR,$message.PHP_EOL);exit(1);}}
$base=['post_type'=>'product','post_status'=>['publish'],'tax_query'=>[['taxonomy'=>'product_cat','terms'=>[55]]]];
verify(DTRMS_Shop::search_args($base,'hoodie')===$base+['s'=>'hoodie'],'Name search changed');
verify(DTRMS_Shop::search_args($base,'SKU: PARENT')===$base+['post__in'=>[10]],'Exact SKU not found');
verify(DTRMS_Shop::search_args($base,'sku:VAR-RED')===$base+['post__in'=>[10]],'Variation SKU did not select parent');
foreach(['sku:DENIED','sku:missing','sku:'] as $q)verify(DTRMS_Shop::search_args($base,$q)===$base+['post__in'=>[0]],'Missing or inaccessible SKU widened query');
echo "Shop SKU search and catalogue filter fixtures passed\n";

$public=DTRMS_Shop::public_products_url('mugs & prints','',2);
verify(strpos($public,'https://darktrooperrecordings.co.uk/wp-json/wc/store/v1/products?')===0,'Public catalogue destination changed');
parse_str(parse_url($public,PHP_URL_QUERY),$params);
verify($params['search']==='mugs & prints'&&$params['catalog_visibility']==='visible'&&$params['page']==='2','Browse query differs');
$exact=DTRMS_Shop::public_products_url('', 'sample-hidden-product');
parse_str(parse_url($exact,PHP_URL_QUERY),$params);
verify($params['slug']==='sample-hidden-product'&&!isset($params['catalog_visibility'],$params['page']),'Exact public product should not require catalogue listing');
echo "Fixed public catalogue URL fixtures passed\n";
final class ShopEndpointReply extends RuntimeException {
    public $status,$data;
    public function __construct($status,$data){$this->status=$status;$this->data=$data;}
}
final class DTRMS_Access {public static function allowed(){return $GLOBALS['shop_access'];}}
function check_ajax_referer($action,$key){verify($action==='dtrms_save'&&$key==='nonce','Missing nonce guard');}
function nocache_headers(){}
function wp_unslash($v){return $v;}
function sanitize_text_field($v){return strip_tags($v);}
function get_current_user_id(){return 7;}
function get_transient($key){return $GLOBALS['shop_cache'][$key]??false;}
function set_transient($key,$value,$ttl){$GLOBALS['shop_cache'][$key]=$value;}
function is_wp_error($r){return false;}
function wp_remote_retrieve_response_code($r){return $r['status'];}
function wp_remote_retrieve_header($r,$name){return ['content-type'=>'application/json; charset=UTF-8','x-wp-totalpages'=>'3'][$name]??'';}
function wp_remote_retrieve_body($r){return $r['body'];}
function wp_send_json_error($data,$status){throw new ShopEndpointReply($status,$data);}
function wp_send_json_success($data){throw new ShopEndpointReply(200,$data);}
function wp_salt($scheme){return 'test-only-shop-fixture-salt';}
function wp_safe_remote_get($url,$args){
    if(strpos($url,'https://darktrooperrecordings.co.uk/wp-content/uploads/')===0){
        verify($args['redirection']===0&&$args['limit_response_size']===1600001,'Image fetch is not bounded');
        $GLOBALS['image_requests']++;return $GLOBALS['image_response'];
    }
    verify(strpos($url,'https://darktrooperrecordings.co.uk/wp-json/wc/store/v1/products?')===0,'Unexpected outbound route');
    verify($args['redirection']===0&&$args['limit_response_size']===524289&&count($args['headers'])===1,'Outbound request is not narrowly bounded');
    $GLOBALS['shop_requests']++;
    return $GLOBALS['shop_response'];
}
function public_catalogue_reply(){
    try{DTRMS_Shop::public_products();}catch(ShopEndpointReply $r){return $r;}
    throw new RuntimeException('No response');
}
$shop_requests=0;$shop_cache=[];$shop_access=false;$shop_response=['status'=>200,'body'=>'[{"id":42}]'];
$_POST=['url'=>'https://ignored.invalid/','query'=>'a search','slug'=>''];
verify(public_catalogue_reply()->status===403&&$shop_requests===0,'Unauthorised outbound lookup');
$shop_access=true;
verify(public_catalogue_reply()->data===['items'=>[['id'=>42]],'totalPages'=>3],'Public catalogue results or page count missing');
verify(public_catalogue_reply()->status===200&&$shop_requests===1,'Recently loaded public results were not reused');
$_POST['page']='99&other=1';
verify(public_catalogue_reply()->status===400&&$shop_requests===1,'Invalid page was sent');
$_POST['page']='2';
verify(public_catalogue_reply()->data===['items'=>[['id'=>42]],'totalPages'=>3]&&$shop_requests===2,'Page two reused page one cache');
$_POST['slug']='../../private';
verify(public_catalogue_reply()->status===400&&$shop_requests===2,'Unexpected slug was sent');
$_POST['slug']='other-product';$shop_response=['status'=>302,'body'=>''];
verify(public_catalogue_reply()->status===502&&$shop_requests===3,'Redirect was not rejected');
$shop_response=['status'=>200,'body'=>str_repeat(' ',524289)];
verify(public_catalogue_reply()->status===502&&$shop_requests===4,'Overlarge product response accepted');
echo "Public catalogue access and transport fixtures passed\n";

$image='https://darktrooperrecordings.co.uk/wp-content/uploads/2026/10/example-300x300.png';
$proof=DTRMS_Shop::public_image_proof($image);verify(strlen($proof)===64,'No product thumbnail proof');
foreach(['https://elsewhere.test/wp-content/uploads/2026/10/example.png','https://darktrooperrecordings.co.uk/wp-content/uploads/2026/10/../other.png','https://darktrooperrecordings.co.uk/wp-content/uploads/example.svg','https://darktrooperrecordings.co.uk/wp-content/uploads/example.png?body=private'] as $denied)verify(DTRMS_Shop::public_image_proof($denied)==='','Unexpected remote image path accepted');
$image_requests=0;
$png=base64_decode('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+a1fkAAAAASUVORK5CYII=');
$image_response=['status'=>200,'body'=>$png];
verify(DTRMS_Shop::public_image_data($image,'not-a-proof')===null&&$image_requests===0,'Invalid proof triggered lookup');
verify(DTRMS_Shop::public_image_data($image,$proof)===['image/png',$png]&&$image_requests===1,'Valid public thumbnail could not load');
$image_response=['status'=>200,'body'=>'<html>Not an image</html>'];
verify(DTRMS_Shop::public_image_data($image,$proof)===null,'Non-image response accepted');
$image_response=['status'=>302,'body'=>$png];
verify(DTRMS_Shop::public_image_data($image,$proof)===null,'Image redirect accepted');
echo "Signed public product image, MIME and redirect fixtures passed\n";
