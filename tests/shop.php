<?php
define('ABSPATH',__DIR__);
require __DIR__.'/../includes/shop.php';
function shop_check($condition,$message){if(!$condition){fwrite(STDERR,$message.PHP_EOL);exit(1);}}
$GLOBALS['shop_type']='product';$GLOBALS['shop_edit']=true;$GLOBALS['shop_password']='';
function get_post_type($id){return $GLOBALS['shop_type'];}
function current_user_can($cap,$id){return $cap==='edit_post'&&$id===22&&$GLOBALS['shop_edit'];}
function get_post_field($field,$id){return $field==='post_password'&&$id===22?$GLOBALS['shop_password']:'';}
function wp_trim_words($text,$count){return $text;}
function wp_strip_all_tags($text){return strip_tags($text);}
function wp_get_attachment_image_url($id,$size){return 'https://shop.test/image.png';}
class ShopFixture {
    public $status='publish';public $stock='instock';public $quantity=4;
    public function __call($name,$args){
        $values=[
            'get_date_created'=>new class {public function date($format){return '2026-12-01';}},'get_date_on_sale_to'=>null,'get_id'=>22,'get_name'=>'Course','get_status'=>$this->status,'get_catalog_visibility'=>'hidden','get_permalink'=>'https://shop.test/product/course/',
            'get_short_description'=>'<p>Test product</p>','get_description'=>'Description','is_on_sale'=>false,'is_in_stock'=>true,'get_stock_status'=>$this->stock,'managing_stock'=>true,'get_stock_quantity'=>$this->quantity,'is_purchasable'=>true,'is_type'=>($args[0]??'')==='simple',
            'get_price_html'=>'<span>&pound;550</span>','get_price'=>'550','get_regular_price'=>'550','get_sale_price'=>'','get_image_id'=>15
        ];
        return $values[$name];
    }
}
$p=new ShopFixture();
shop_check(DTRMS_Shop::row($p)['createdOn']==='2026-12-01','Missing creation date');
shop_check(DTRMS_Shop::accessible(22),'Editable product denied');
shop_check(!DTRMS_Shop::accessible(0)&&!DTRMS_Shop::accessible(21),'Missing or unauthorised product allowed');
$GLOBALS['shop_edit']=false;shop_check(!DTRMS_Shop::accessible(22),'Unauthorised product allowed');$GLOBALS['shop_edit']=true;
$GLOBALS['shop_type']='product_variation';shop_check(!DTRMS_Shop::accessible(22),'Variation exposed as a standalone product');$GLOBALS['shop_type']='product';
$row=DTRMS_Shop::row($p);
shop_check($row['link']==='https://shop.test/product/course/'&&$row['visibility']==='hidden','Published hidden product lost its direct link');
$GLOBALS['shop_password']='private-fixture';$row=DTRMS_Shop::row($p);
shop_check($row['passwordProtected']===true&&$row['link']==='','Protected product exposed a promotional link');
shop_check(strpos(json_encode($row),'private-fixture')===false,'Product password leaked');
$GLOBALS['shop_password']='';
foreach(['private','draft','pending','future'] as $status){$p->status=$status;shop_check(DTRMS_Shop::allowed_status($status)&&DTRMS_Shop::row($p)['link']==='','Unpublished product exposed a link');}
$p->status='publish';$p->stock='onbackorder';shop_check(!DTRMS_Shop::row($p)['promotionReady'],'Backorder recommended as available');
$p->stock='instock';$p->quantity=0;shop_check(!DTRMS_Shop::row($p)['promotionReady'],'Zero stock recommended as available');
$p->quantity=4;shop_check(DTRMS_Shop::row($p)['promotionReady'],'Actual sellable item not recommended');
shop_check(!DTRMS_Shop::allowed_status('trash'),'Trashed product allowed');
echo "Shop access and link checks passed\n";
