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
    // Fixed public catalogue only. Never forward a user-supplied host, path,
    // credentials or headers. The Store API needs no cookies or shop access.
    const PUBLIC_SHOP='https://darktrooperrecordings.co.uk/';
    public static function public_products_url($query,$slug,$page=1) {
        $args=['per_page'=>12,'_fields'=>'id,name,permalink,short_description,description,images,is_in_stock'];
        if($slug!=='')$args['slug']=$slug;
        else {
            $args['catalog_visibility']='visible';
            $args['page']=max(1,min(100,(int)$page));
            if($query!=='')$args['search']=$query;
        }
        return self::PUBLIC_SHOP.'wp-json/wc/store/v1/products?'.http_build_query($args,'','&',PHP_QUERY_RFC3986);
    }
    public static function public_products() {
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();
        if(!DTRMS_Access::allowed())wp_send_json_error(['message'=>'Studio access required.'],403);
        $query=isset($_POST['query'])&&is_string($_POST['query'])?trim(sanitize_text_field(wp_unslash($_POST['query']))):'';
        $slug=isset($_POST['slug'])&&is_string($_POST['slug'])?wp_unslash($_POST['slug']):'';
        if(strlen($query)>400||($slug!==''&&!preg_match('/^[A-Za-z0-9_-]{1,200}$/D',$slug)))wp_send_json_error(['message'=>'Use a shorter search or a product link.'],400);
        $raw_page=$_POST['page']??'1';
        if(!is_string($raw_page)||!preg_match('/^[1-9][0-9]{0,2}$/D',$raw_page)||(int)$raw_page>100)wp_send_json_error(['message'=>'Invalid shop page.'],400);
        $url=self::public_products_url($query,$slug,(int)$raw_page);
        $key='dtrms_public_pages_'.hash('sha256',$url);
        $cached=get_transient($key);
        if(is_array($cached))wp_send_json_success($cached);
        $limit='dtrms_public_shop_limit_'.get_current_user_id();
        $count=(int)get_transient($limit);
        if($count>=18)wp_send_json_error(['message'=>'Too many searches. Try again shortly.'],429);
        set_transient($limit,$count+1,60);
        $top=524288;
        $r=wp_safe_remote_get($url,['timeout'=>8,'redirection'=>0,'limit_response_size'=>$top+1,'headers'=>['Accept'=>'application/json']]);
        if(is_wp_error($r)||(int)wp_remote_retrieve_response_code($r)!==200||stripos((string)wp_remote_retrieve_header($r,'content-type'),'application/json')!==0)wp_send_json_error(['message'=>'This shop did not share its product list.'],502);
        $body=wp_remote_retrieve_body($r);
        $items=strlen($body)<=$top?json_decode($body,true,32):null;
        if(!is_array($items)||array_values($items)!==$items)wp_send_json_error(['message'=>'The shop response could not be read.'],502);
        $pages=(string)wp_remote_retrieve_header($r,'x-wp-totalpages');
        $payload=['items'=>array_slice($items,0,12),'totalPages'=>preg_match('/^[0-9]{1,10}$/D',$pages)?min(100,(int)$pages):null];
        set_transient($key,$payload,90);
        wp_send_json_success($payload);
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
