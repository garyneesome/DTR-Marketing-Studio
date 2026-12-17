<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Shop {
    public static function accessible($id) {
        return $id>0&&get_post_type($id)==='product'&&current_user_can('edit_post',$id);
    }
    public static function allowed_status($status) {
        return in_array($status,['publish','private','draft','pending','future'],true);
    }
    // A SKU is looked up exactly, including variations. Only the accessible parent
    // product is returned; the existing catalogue status and tax filters still apply.
    public static function search_args($args,$query) {
        if(strncasecmp($query,'sku:',4)!==0){$args['s']=$query;return $args;}
        unset($args['s']);
        $sku=trim(substr($query,4));
        $id=$sku!==''&&function_exists('wc_get_product_id_by_sku')?(int)wc_get_product_id_by_sku($sku):0;
        if($id>0&&get_post_type($id)==='product_variation')$id=(int)wp_get_post_parent_id($id);
        $args['post__in']=[self::accessible($id)?$id:0];
        return $args;
    }
    public static function row($product) {
        $id=$product->get_id();
        $status=$product->get_status();
        $created=$product->get_date_created();
        $sale_end=$product->get_date_on_sale_to();
        $protected=(string)get_post_field('post_password',$id)!=='';
        return [
            'id'=>$id,'title'=>$product->get_name(),'status'=>$status,'sku'=>$product->get_sku(),
            'visibility'=>$product->get_catalog_visibility(),'passwordProtected'=>$protected,
            'link'=>$status==='publish'&&!$protected?$product->get_permalink():'',
            'summary'=>wp_trim_words(wp_strip_all_tags($product->get_short_description()?:$product->get_description()),60),
            'createdOn'=>$created?$created->date('Y-m-d'):'',
            'saleEndsOn'=>$sale_end?$sale_end->date('Y-m-d'):'',
            'onSale'=>$product->is_on_sale(),'inStock'=>$product->is_in_stock(),
            'priceLabel'=>html_entity_decode(wp_strip_all_tags($product->get_price_html()),ENT_QUOTES,'UTF-8'),
            'price'=>$product->get_price(),'regularPrice'=>$product->get_regular_price(),'salePrice'=>$product->get_sale_price(),
            'image'=>wp_get_attachment_image_url($product->get_image_id(),'woocommerce_thumbnail')?:''
        ];
    }
    public static function review() {
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();header('Cache-Control: private, no-store, max-age=0',true);
        if(!DTRMS_Access::allowed()||!current_user_can('edit_products'))wp_send_json_error(['message'=>'Product access denied.'],403);
        if(!function_exists('wc_get_product'))wp_send_json_error(['message'=>'WooCommerce is not available.'],404);
        $raw=$_POST['id']??'';
        $id=is_string($raw)&&preg_match('/^[1-9][0-9]{0,14}$/D',$raw)?(int)$raw:0;
        if(!self::accessible($id))wp_send_json_error(['message'=>'This product is unavailable or you no longer have access.'],404);
        $product=wc_get_product($id);
        if(!$product||!self::allowed_status($product->get_status()))wp_send_json_error(['message'=>'This product is no longer available in the active shop catalogue.'],404);
        wp_send_json_success(['product'=>self::row($product)]);
    }
}
