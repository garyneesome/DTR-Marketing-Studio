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
        foreach (['Contact'=>['contact','contact-us'],'Bookings'=>['book','booking','bookings','appointments'],'Menu'=>['menu','food-menu'],'Services'=>['services'],'Property listings'=>['properties','property-listings']] as $label=>$slugs) {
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
            if ($url&&!in_array($url,array_column($links,'url'),true)) $links[]=['label'=>$label,'url'=>$url];
        }
        return ['name'=>sanitize_text_field(get_bloginfo('name','raw')),'home'=>$home,'links'=>$links,'logo'=>self::logo_id()>0];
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
