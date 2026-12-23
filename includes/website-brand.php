<?php
if (!defined('ABSPATH')) exit;
/** Discover only the current WordPress installation. Never retrieve arbitrary URLs. */
final class DTRMS_Website_Brand {
    private static function logo_id() {
        foreach ([(int)get_theme_mod('custom_logo',0),(int)get_option('site_icon',0)] as $id) {
            if (!$id) continue;
            $post=get_post($id);
            if (!$post||$post->post_type!=='attachment'||!in_array($post->post_status,['inherit','publish'],true)||$post->post_password) continue;
            if ($post->post_parent) {
                $parent=get_post($post->post_parent);
                if (!$parent||$parent->post_status!=='publish'||$parent->post_password) continue;
            }
            if (in_array(get_post_mime_type($id),['image/png','image/jpeg','image/webp'],true)) return $id;
        }
        return 0;
    }
    private static function local_url($url) {
        if (!is_string($url)||strlen($url)>300) return '';
        $home=wp_parse_url(home_url('/'));$parts=wp_parse_url($url);
        if (!$parts||!isset($parts['scheme'],$parts['host'])||isset($parts['user'])||isset($parts['pass'])||!in_array($parts['scheme'],['https','http'],true)) return '';
        if (strcasecmp($parts['host'],$home['host']??'')!==0||$parts['scheme']!==($home['scheme']??'')||($parts['port']??null)!==($home['port']??null)) return '';
        $base=rtrim($home['path']??'/','/');$path=$parts['path']??'/';
        return ($path===$base||strpos($path,$base.'/')===0)?$url:'';
    }
    public static function details() {
        $home=self::local_url(home_url('/'));
        if (!$home) return [];
        $links=[['label'=>'Homepage','url'=>$home]];
        $candidates=[];
        if (function_exists('wc_get_page_id')) $candidates['Shop']=(int)wc_get_page_id('shop');
        foreach (['Contact'=>['contact','contact-us'],'Bookings'=>['book','booking','bookings','appointments','book-online','reservations','book-a-table','appointment-booking'],'Menu'=>['menu','food-menu','menus'],'Services'=>['services','treatments','our-services'],'Property listings'=>['properties','property-listings','property-search'],'Valuations'=>['valuations','valuation','property-valuation'],'Takeaway'=>['takeaway','order-online'],'Events'=>['events','whats-on','whats-on-events'],'Offers'=>['offers','special-offers'],'Courses'=>['courses','academy','training'],'Studio sessions'=>['studio','recording-studio','recording-sessions']] as $label=>$slugs) {
            foreach ($slugs as $slug) {
                $page=get_page_by_path($slug,OBJECT,'page');
                if ($page&&$page->post_status==='publish'&&!$page->post_password) {$candidates[$label]=(int)$page->ID;break;}
            }
        }
        foreach ($candidates as $label=>$id) {
            if ($id<1) continue;
            $page=get_post($id);
            if (!$page||$page->post_status!=='publish'||$page->post_password||$page->post_type!=='page') continue;
            $url=self::local_url(get_permalink($id));
            if ($url&&!in_array($url,array_column($links,'url'),true)) $links[]=['label'=>$label,'url'=>$url,'title'=>sanitize_text_field($page->post_title??$label)?:$label];
        }
        return ['name'=>sanitize_text_field(get_bloginfo('name','raw')),'home'=>$home,'links'=>$links,'logo'=>self::logo_id()>0];
    }
    // A bounded survey of public content titles and permalinks only, not a
    // crawl of raw content, private booking records or unrelated external sites.
    public static function public_pages() {
        $collections=['page'=>40,'post'=>12];
        foreach(get_post_types(['public'=>true,'publicly_queryable'=>true],'names') as $type){
            if(count($collections)>=8)break;
            if(!is_string($type)||isset($collections[$type])||!preg_match('/^[a-z0-9_-]{1,32}$/D',$type)||preg_match('/(?:attachment|product|order|customer|subscriber|member|account|cart|payment|invoice|booking|appointment|reservation|ticket|private|user|form|template|revision|comment|media|log)/i',$type))continue;
            $collections[$type]=8;
        }
        $rows=[];$seen=[];
        foreach($collections as $type=>$limit){
            $ids=get_posts(['post_type'=>$type,'post_status'=>'publish','has_password'=>false,'fields'=>'ids','numberposts'=>$limit,'orderby'=>'modified','order'=>'DESC','suppress_filters'=>true]);
            foreach(array_slice((array)$ids,0,$limit) as $id){
                $post=get_post($id);
                if(!$post||$post->post_type!==$type||$post->post_status!=='publish'||$post->post_password)continue;
                // A password-protected/private ancestor is not an eligible marketing destination.
                $parent=(int)$post->post_parent;$depth=0;$eligible=true;
                while($parent){
                    if(++$depth>12){$eligible=false;break;}
                    $ancestor=get_post($parent);
                    if(!$ancestor||$ancestor->post_status!=='publish'||$ancestor->post_password){$eligible=false;break;}
                    $parent=(int)$ancestor->post_parent;
                }
                if(!$eligible)continue;
                $title=sanitize_text_field($post->post_title??'');$url=self::local_url(get_permalink($id));
                if(!$title||!$url||isset($seen[$url]))continue;
                $text=$title.' '.($post->post_name??'');
                if(preg_match('/(?:^|[\s_\/-])(?:privacy|cookies?|terms|policy|cart|checkout|my[- ]account|account|login|register|password|thank[- ]you|unsubscribe|admin|dashboard|members?[- ]only|private)(?:$|[\s_\/-])/i',$text))continue;
                $seen[$url]=true;
                $rows[]=['title'=>wp_html_excerpt($title,120),'url'=>$url,'contentType'=>$type];
            }
        }
        return $rows;
    }
    // Explicit read-only scan of the saved business's own WordPress site. Never
    // forwards URLs, accesses private pages or reads WooCommerce order records.
    public static function promotion_ideas() {
        DTRMS_Access::guard_ajax(false);
        check_ajax_referer('dtrms_save','nonce');
        $uid=get_current_user_id();
        $state=get_user_meta($uid,DTR_Marketing_Studio::META,true);
        if(!is_array($state['businessProfile']??null)||!DTRMS_Business_Scope::native_shop($uid))wp_send_json_error(['message'=>'This website is not the saved business’s local WordPress site. Use the public website importer instead.'],403);
        $site=self::details();$site['pages']=self::public_pages();
        $products=[];
        if(($_POST['pages_only']??'')!=='1'&&function_exists('wc_get_product')&&current_user_can('edit_products')){
            $ids=get_posts(['post_type'=>'product','post_status'=>'publish','has_password'=>false,'fields'=>'ids','numberposts'=>24,'orderby'=>'date','order'=>'DESC']);
            foreach(array_slice((array)$ids,0,24) as $id){
                if(!DTRMS_Shop::accessible($id))continue;
                $product=wc_get_product($id);
                if(!$product||$product->get_catalog_visibility()!=='visible'||!DTRMS_Shop::promotion_ready($product))continue;
                $row=DTRMS_Shop::row($product);
                if($row['passwordProtected']||!$row['promotionReady']||!self::local_url($row['link']))continue;
                $products[]=$row;
            }
        }
        wp_send_json_success(['site'=>$site,'products'=>$products]);
    }
    // Verify local WordPress publication metadata only. Never fetch a URL,
    // follow a redirect, disclose private post details or claim a live booking.
    public static function destination_status($link){
        if(!self::local_url($link)||!is_string($link)||strlen($link)>300||preg_match('/[\x00-\x20\x7f\\\\]/',$link))return 'unsupported';
        $u=wp_parse_url($link);$home=wp_parse_url(home_url('/'));$path=$u['path']??'/';$root=rtrim($home['path']??'/','/');
        if(($u['scheme']??'')!=='https'||isset($u['fragment'])||!preg_match('~^/(?:[A-Za-z0-9_-]+/?)*$~D',$path))return 'unsupported';
        $query=$u['query']??'';$id=0;$homePage=false;
        if($query!==''){
            // WordPress's default plain permalinks, not private query parameters.
            if(rtrim($path,'/')!==$root||!preg_match('/^(page_id|p)=([1-9][0-9]{0,14})$/D',$query,$m))return 'unsupported';
            $id=(int)$m[2];
        }elseif(rtrim($path,'/')===$root){
            if(get_option('show_on_front')!=='page')return 'home';
            $id=(int)get_option('page_on_front');$homePage=true;
        }else{
            $id=(int)url_to_postid($link);
            if(!$id&&function_exists('wc_get_page_id')){
                $shop=(int)wc_get_page_id('shop');
                if($shop>0&&untrailingslashit(get_permalink($shop))===untrailingslashit($link))$id=$shop;
            }
        }
        if(!$id)return 'unavailable';
        foreach(['cart','checkout','myaccount'] as $bad)if(function_exists('wc_get_page_id')&&$id===(int)wc_get_page_id($bad))return 'unavailable';
        $post=get_post($id);
        if(!$post||$post->post_status!=='publish'||$post->post_password||!is_post_type_viewable($post->post_type))return 'unavailable';
        if(!in_array($post->post_type,['page','post','product'],true)&&preg_match('/(?:attachment|order|customer|subscriber|member|account|cart|payment|invoice|booking|appointment|reservation|ticket|private|user|form|template|revision|comment|media|log)/i',$post->post_type))return 'unavailable';
        if(preg_match('/(?:^|[\s_\/-])(?:cart|checkout|account|login|register|password|thank[- ]you|unsubscribe|admin|dashboard|members?[- ]only|private)(?:$|[\s_\/-])/i',$post->post_name??''))return 'unavailable';
        foreach(get_post_ancestors($post) as $ancestor){$parent=get_post($ancestor);if(!$parent||$parent->post_status!=='publish'||$parent->post_password)return 'unavailable';}
        if(!$homePage&&untrailingslashit((string)get_permalink($id))!==untrailingslashit($link))return 'unavailable';
        if($post->post_type==='product'&&function_exists('wc_get_product')){
            $product=wc_get_product($id);
            return $product&&DTRMS_Shop::promotion_ready($product)?'product':'product-review';
        }
        return $homePage?'home':'published';
    }
    public static function destination_check(){
        DTRMS_Access::guard_ajax(false);check_ajax_referer('dtrms_save','nonce');nocache_headers();
        if(!DTRMS_Business_Scope::native_shop(get_current_user_id(),true))wp_send_json_error(['message'=>'Choose this local WordPress website in your business setup first.'],403);
        $link=isset($_POST['link'])&&is_string($_POST['link'])?wp_unslash($_POST['link']):'';
        $status=self::destination_status($link);
        wp_send_json_success(['status'=>$status]);
    }
    public static function logo() {
        DTRMS_Access::guard_ajax(false);
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();
        $id=self::logo_id();
        $uploads=wp_get_upload_dir();
        $base=!empty($uploads['basedir'])?realpath($uploads['basedir']):false;
        $path=$id?get_attached_file($id,true):'';
        $file=is_string($path)&&$path!==''?realpath($path):false;
        if (!$base||!$file||strpos($file,rtrim($base,DIRECTORY_SEPARATOR).DIRECTORY_SEPARATOR)!==0||!is_file($file)||!is_readable($file)||filesize($file)>DTRMS_Media::MAX_IMAGE) wp_send_json_error(['message'=>'The website logo is not available locally. Upload your own or use a starter design.'],404);
        $raw=file_get_contents($file,false,null,0,DTRMS_Media::MAX_IMAGE+1);
        $data='data:'.get_post_mime_type($id).';base64,'.base64_encode($raw===false?'':$raw);
        if (!DTRMS_Media::validate($data)) wp_send_json_error(['message'=>'The website logo is not a supported image. Upload your own or use a starter design.'],400);
        // Read-only preview; the normal private storage endpoint saves it only after confirmation.
        wp_send_json_success(['data'=>$data]);
    }
}
