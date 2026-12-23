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
    // WooCommerce considers backorders "in stock" for some purposes. For a
    // proactive recommendation require actual sellable inventory or a confirmed
    // in-stock option, without reading orders or customer records.
    private static function stock_ready($product) {
        return $product->get_stock_status()==='instock'&&(!$product->managing_stock()||$product->get_stock_quantity()>0);
    }
    public static function promotion_ready($product) {
        if(!$product||$product->get_status()!=='publish'||!self::stock_ready($product)||!$product->is_purchasable())return false;
        if($product->is_type('simple'))return true;
        if(!$product->is_type('variable'))return false;
        foreach(array_slice($product->get_visible_children(),0,24) as $id){
            $option=wc_get_product($id);
            if($option&&$option->is_type('variation')&&(int)$option->get_parent_id()===(int)$product->get_id()&&$option->get_status()==='publish'&&$option->variation_is_visible()&&$option->variation_is_active()&&self::stock_ready($option)&&$option->is_purchasable())return true;
        }
        return false;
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
            'onSale'=>$product->is_on_sale(),'inStock'=>$product->is_in_stock(),'stockStatus'=>$product->get_stock_status(),'promotionReady'=>!$protected&&self::promotion_ready($product),
            'priceLabel'=>html_entity_decode(wp_strip_all_tags($product->get_price_html()),ENT_QUOTES,'UTF-8'),
            'price'=>$product->get_price(),'regularPrice'=>$product->get_regular_price(),'salePrice'=>$product->get_sale_price(),
            'image'=>wp_get_attachment_image_url($product->get_image_id(),'woocommerce_thumbnail')?:'',
            'imagePreview'=>wp_get_attachment_image_url($product->get_image_id(),'large')?:''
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
        $key='dtrms_public_images_'.hash('sha256',$url);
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
        $items=array_slice($items,0,12);
        foreach($items as &$item){
            if(!is_array($item)||!is_array($item['images'][0]??null))continue;
            foreach(['src','thumbnail'] as $kind)$item['images'][0][$kind.'_proof']=self::public_image_proof($item['images'][0][$kind]??'');
        }
        unset($item);
        $payload=['items'=>$items,'totalPages'=>preg_match('/^[0-9]{1,10}$/D',$pages)?min(100,(int)$pages):null];
        set_transient($key,$payload,90);
        wp_send_json_success($payload);
    }
    // Only public catalogue image fields from the fixed DTR host are signed.
    public static function public_image_url($url) {
        if(!is_string($url)||strlen($url)>1000||strpos($url,self::PUBLIC_SHOP.'wp-content/uploads/')!==0)return '';
        $path=substr($url,strlen(self::PUBLIC_SHOP.'wp-content/uploads/'));
        return preg_match('~^(?:[0-9]{4}/[0-9]{2}/)?[A-Za-z0-9_-][A-Za-z0-9_.-]*\.(?:png|jpe?g|webp)$~iD',$path)?$url:'';
    }
    public static function public_image_proof($url) {
        return self::public_image_url($url)?hash_hmac('sha256',$url,wp_salt('nonce')):'';
    }
    public static function public_image_data($url,$proof) {
        $expected=self::public_image_proof($url);
        if($expected===''||!is_string($proof)||!hash_equals($expected,$proof))return null;
        $limit=1600000;
        $r=wp_safe_remote_get($url,['timeout'=>7,'redirection'=>0,'limit_response_size'=>$limit+1,'headers'=>['Accept'=>'image/png,image/jpeg,image/webp']]);
        if(is_wp_error($r)||(int)wp_remote_retrieve_response_code($r)!==200)return null;
        $bytes=wp_remote_retrieve_body($r);
        if(strlen($bytes)<12||strlen($bytes)>$limit)return null;
        $info=@getimagesizefromstring($bytes);
        $mime=$info['mime']??'';
        if(!in_array($mime,['image/png','image/jpeg','image/webp'],true)||($info[0]??0)*($info[1]??0)>20000000)return null;
        return [$mime,$bytes];
    }
    public static function public_image() {
        if(!is_ssl()||!DTRMS_Access::allowed()||($_SERVER['REQUEST_METHOD']??'')!=='GET')wp_die('Studio access required.','',['response'=>403]);
        check_admin_referer('dtrms_public_shop_image');
        $url=isset($_GET['source'])&&is_string($_GET['source'])?wp_unslash($_GET['source']):'';
        $proof=isset($_GET['proof'])&&is_string($_GET['proof'])?wp_unslash($_GET['proof']):'';
        $image=self::public_image_data($url,$proof);
        if(!$image)wp_die('Product image unavailable.','',['response'=>404]);
        header('Cache-Control: private, max-age=300',true);
        header('X-Content-Type-Options: nosniff');
        header('Content-Type: '.$image[0]);
        echo $image[1];exit;
    }
    // The existing WooCommerce reporting permission is required; the Studio
    // Manager role alone does not grant access to shop order statistics.
    public static function report_access() {
        return function_exists('wc_get_orders')&&DTRMS_Access::allowed()&&current_user_can('view_woocommerce_reports');
    }
    private static function paid_count($start,$end_exclusive,$meta=[]) {
        try {
            // Request a single order ID only so WooCommerce exposes the total.
            // The supported CRUD query works with HPOS and legacy storage.
            $args=[
                'type'=>'shop_order','status'=>['wc-processing','wc-completed'],
                'date_paid'=>$start->getTimestamp().'...'.($end_exclusive->getTimestamp()-1),
                'return'=>'ids','limit'=>1,'paginate'=>true,'orderby'=>'ID','order'=>'DESC'
            ];
            if($meta)$args['meta_query']=$meta;
            $result=wc_get_orders($args);
            $total=is_object($result)?($result->total??null):null;
            if(!(is_int($total)||is_string($total)&&preg_match('/^[0-9]+$/D',$total))||$total<0||$total>1000000000)return null;
            return (int)$total;
        }catch(Throwable $ex){return null;}
    }
    public static function payment_summary($days,$now,$meta=[]) {
        if(!in_array($days,[7,30],true)||!($now instanceof DateTimeImmutable))return null;
        // Compare equal numbers of complete calendar days in the store's zone,
        // not partial today's activity, and handle daylight-saving boundaries.
        $end=$now->setTime(0,0,0);$from=$end->modify('-'.$days.' days');$before=$from->modify('-'.$days.' days');
        $current=self::paid_count($from,$end,$meta);$previous=self::paid_count($before,$from,$meta);
        if($current===null||$previous===null)return null;
        return ['days'=>$days,'from'=>$from->format('Y-m-d'),'to'=>$end->modify('-1 day')->format('Y-m-d'),
            'previousFrom'=>$before->format('Y-m-d'),'previousTo'=>$from->modify('-1 day')->format('Y-m-d'),
            'paidOrders'=>$current,'previousPaidOrders'=>$previous,'timezone'=>$now->getTimezone()->getName(),'checkedAt'=>$now->format(DATE_ATOM)];
    }
    private static function attribution_active(){
        return class_exists('Automattic\WooCommerce\Utilities\FeaturesUtil')
            &&method_exists('Automattic\WooCommerce\Utilities\FeaturesUtil','feature_is_enabled')
            &&\Automattic\WooCommerce\Utilities\FeaturesUtil::feature_is_enabled('order_attribution');
    }
    private static function hpos_active(){
        return class_exists('Automattic\WooCommerce\Utilities\OrderUtil')
            &&method_exists('Automattic\WooCommerce\Utilities\OrderUtil','custom_orders_table_usage_is_enabled')
            &&\Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
    }
    public static function campaign_tag($uid,$id){
        if((int)$uid<1||!is_string($id)||!preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$id))return '';
        // Stable across name edits, separated by site and user. The public
        // tag has no exposed customer/account identifiers or secret token.
        return 'dtrms-'.substr(hash('sha256',home_url('/').'|'.(int)$uid.'|'.$id),0,32);
    }
    public static function campaign_destination($link){
        if(!is_string($link)||strlen($link)>800||preg_match('/[\x00-\x20\x7f\\\\]/',$link))return '';
        $u=wp_parse_url($link);$home=wp_parse_url(home_url('/'));
        if(!$u||!$home||($u['scheme']??'')!=='https'||($home['scheme']??'')!=='https'||strcasecmp($u['host']??'',$home['host']??'')!==0||isset($u['user'])||isset($u['pass'])||isset($u['query'])||isset($u['fragment'])||($u['port']??null)!==($home['port']??null))return '';
        $path=$u['path']??'/';$base=rtrim($home['path']??'/','/');
        if(!preg_match('~^/(?:[A-Za-z0-9_-]+/?)*$~D',$path)||($path!==$base&&strpos($path,$base.'/')!==0))return '';
        if(rtrim($path,'/')===$base)return $link;
        $id=url_to_postid($link);
        if(!$id&&function_exists('wc_get_page_id')){
            $shop=(int)wc_get_page_id('shop');
            if($shop>0&&untrailingslashit(get_permalink($shop))===untrailingslashit($link))$id=$shop;
        }
        if(!$id)return '';
        foreach(['cart','checkout','myaccount'] as $restricted)if(function_exists('wc_get_page_id')&&$id===(int)wc_get_page_id($restricted))return '';
        $post=get_post($id);
        if(!$post||$post->post_status!=='publish'||$post->post_password||!is_post_type_viewable($post->post_type))return '';
        foreach(get_post_ancestors($post) as $ancestor){
            $parent=get_post($ancestor);if(!$parent||$parent->post_status!=='publish'||$parent->post_password)return '';
        }
        return $link;
    }
    public static function campaign_payment_summary($uid,$id,$days,$source,$now){
        $tag=self::campaign_tag($uid,$id);$sources=['facebook','instagram','tiktok'];
        if(!$tag||!in_array($source,array_merge(['all'],$sources),true)||!self::hpos_active())return null;
        $meta=['relation'=>'AND',
            ['key'=>'_wc_order_attribution_utm_campaign','value'=>$tag,'compare'=>'='],
            ['key'=>'_wc_order_attribution_utm_medium','value'=>'social','compare'=>'='],
            ['key'=>'_wc_order_attribution_utm_source','value'=>$source==='all'?$sources:$source,'compare'=>$source==='all'?'IN':'=']
        ];
        return self::payment_summary($days,$now,$meta);
    }
    public static function campaign_tracking() {
        DTRMS_Access::guard_ajax(false);check_ajax_referer('dtrms_save','nonce');nocache_headers();
        $uid=get_current_user_id();$id=$_POST['campaign']??'';$days=$_POST['days']??'7';$source=$_POST['source']??'all';$mode=$_POST['mode']??'report';
        $tag=self::campaign_tag($uid,$id);
        if(!is_string($mode)||!in_array($mode,['report','links'],true)||!$tag||!is_string($days)||!in_array($days,['7','30'],true)||!is_string($source)||!in_array($source,['all','facebook','instagram','tiktok'],true))wp_send_json_error(['message'=>'Choose a saved campaign and reporting period.'],400);
        if(!function_exists('wc_get_orders')||!DTRMS_Business_Scope::native_shop($uid,true))wp_send_json_error(['message'=>'Select the local WooCommerce website first.'],403);
        $matching=array_values(array_filter(DTRMS_Business_Scope::current_campaigns($uid),static function($row)use($id){return ($row['id']??null)===$id;}));
        if(count($matching)!==1)wp_send_json_error(['message'=>'This campaign is not in the current business workspace.'],404);
        $destination=self::campaign_destination($matching[0]['link']??'');
        if(!$destination)wp_send_json_error(['message'=>'Use a published local shop or page link without existing tracking tags, private parameters or account/checkout links.'],400);
        if(!self::attribution_active())wp_send_json_error(['message'=>'WooCommerce Order Attribution is not enabled. Review the shop settings and consent setup before using tracking links.'],409);
        $links=[];
        foreach(['facebook','instagram','tiktok'] as $platform)$links[$platform]=add_query_arg(['utm_source'=>$platform,'utm_medium'=>'social','utm_campaign'=>$tag],$destination);
        $report=null;$reason='';
        if($mode==='links')wp_send_json_success(['campaign'=>$id,'source'=>$source,'links'=>$links,'report'=>null,'reason'=>'']);
        if(!self::report_access())$reason='Your role does not have WooCommerce report permission. You can still copy a campaign link.';
        elseif(!self::hpos_active())$reason='Campaign order counts require WooCommerce high-performance order storage. No storage settings have been changed.';
        else{
            $report=self::campaign_payment_summary($uid,$id,(int)$days,$source,current_datetime());
            if(!$report)$reason='WooCommerce could not confirm the tagged order counts. No value has been assumed.';
        }
        wp_send_json_success(['campaign'=>$id,'source'=>$source,'links'=>$links,'report'=>$report,'reason'=>$reason]);
    }
    public static function weekly_campaign_summary($uid,$ids,$now){
        // Bound the read to six explicitly selected, unique saved campaigns.
        // Treat any unrecognised/changed destination or failed query as unknown.
        if(!is_array($ids)||count($ids)<1||count($ids)>6||!($now instanceof DateTimeImmutable)||!DTRMS_Business_Scope::native_shop($uid,true)||!self::report_access()||!self::hpos_active()||!self::attribution_active())return null;
        foreach($ids as $id)if(!self::campaign_tag($uid,$id))return null;
        if(count(array_unique($ids))!==count($ids))return null;
        $current=DTRMS_Business_Scope::current_campaigns($uid);$rows=[];
        foreach($ids as $id){
            $matches=array_values(array_filter($current,static function($row)use($id){return ($row['id']??null)===$id;}));
            $report=count($matches)===1&&self::campaign_destination($matches[0]['link']??'')?self::campaign_payment_summary($uid,$id,7,'all',$now):null;
            $rows[]=['campaign'=>$id,'report'=>$report];
        }
        return ['rows'=>$rows];
    }
    public static function weekly_campaign_tracking(){
        DTRMS_Access::guard_ajax(false);check_ajax_referer('dtrms_save','nonce');nocache_headers();
        $uid=get_current_user_id();$raw=$_POST['campaigns']??'';
        if(!self::report_access()||!DTRMS_Business_Scope::native_shop($uid,true))wp_send_json_error(['message'=>'This workspace does not have access to the local shop reports.'],403);
        if(!self::attribution_active()||!self::hpos_active())wp_send_json_error(['message'=>'Weekly tagged order counts require WooCommerce Order Attribution and high-performance order storage. No shop settings have been changed.'],409);
        $ids=is_string($raw)&&strlen($raw)<=650?json_decode(wp_unslash($raw),true):null;
        if(!is_array($ids)||array_values($ids)!==$ids)wp_send_json_error(['message'=>'Select up to six recent saved campaigns.'],400);
        $result=self::weekly_campaign_summary($uid,$ids,current_datetime());
        if(!$result)wp_send_json_error(['message'=>'Could not confirm the requested campaign reports.'],400);
        wp_send_json_success($result);
    }
    public static function performance_report() {
        DTRMS_Access::guard_ajax(false);
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();
        if(!self::report_access()||!DTRMS_Business_Scope::native_shop(get_current_user_id(),true))wp_send_json_error(['message'=>'This workspace does not have access to the local shop reports.'],403);
        $days=$_POST['days']??'7';
        if(!is_string($days)||!in_array($days,['7','30'],true))wp_send_json_error(['message'=>'Choose seven or thirty complete days.'],400);
        $summary=self::payment_summary((int)$days,current_datetime());
        if(!$summary)wp_send_json_error(['message'=>'WooCommerce could not confirm the order counts. No figures have been assumed.'],503);
        // Return aggregates only: never order IDs, addresses, customer data,
        // order values, or a claim that a campaign caused these orders.
        wp_send_json_success($summary);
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
