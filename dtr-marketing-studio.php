<?php
/**
 * Plugin Name: DTR Marketing Studio
 * Description: Private guided campaign planning and promotion workspace.
 * Version: 0.275.170
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * Author: DTR Studio
 * License: GPL-2.0-or-later
 * Update URI: https://github.com/garyneesome/DTR-Marketing-Studio
 */
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/includes/access.php';
require_once __DIR__.'/includes/updates.php';
require_once __DIR__.'/includes/login.php';
require_once __DIR__.'/includes/pwa.php';
require_once __DIR__.'/includes/recovery.php';
require_once __DIR__.'/includes/config.php';
require_once __DIR__.'/includes/providers.php';
require_once __DIR__.'/includes/assistant.php';
require_once __DIR__.'/includes/research.php';
require_once __DIR__.'/includes/artwork.php';
require_once __DIR__.'/includes/media.php';
require_once __DIR__.'/includes/website-brand.php';
require_once __DIR__.'/includes/av.php';
require_once __DIR__.'/includes/stock.php';
require_once __DIR__.'/includes/shop.php';
require_once __DIR__.'/includes/newsletter.php';
require_once __DIR__.'/includes/publishing.php';
require_once __DIR__.'/includes/dex.php';
require_once __DIR__.'/includes/dex-weekly.php';
final class DTR_Marketing_Studio {
    const VERSION = '0.275.170';
    const META = '_dtr_marketing_studio_v1';
    public static function init() {
        add_action('init',['DTRMS_Newsletter','init']);
        add_action('woocommerce_init',['DTRMS_Newsletter','register_block_opt_in']);
        add_action('init', ['DTRMS_Access','register_role']);
        add_action('login_init', ['DTRMS_Login','init']);
        add_filter('login_redirect', ['DTRMS_Login','redirect'], PHP_INT_MAX, 3);
        add_action('parse_request', [__CLASS__,'front_request'],0);
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_enqueue_scripts', [__CLASS__, 'assets']);
        add_filter('update_plugins_github.com',['DTRMS_Updates','wp_offer'],10,3);
        add_filter('upgrader_pre_download',['DTRMS_Updates','verify_download'],PHP_INT_MAX,4);
        add_action('admin_post_dtrms_public_shop_image',['DTRMS_Shop','public_image']);
        add_action('admin_post_dtrms_install_release',['DTRMS_Updates','install']);
        add_action(DTRMS_Publishing::METRICS_HOOK,['DTRMS_Publishing','metrics_run']);
        add_action('deleted_user',['DTRMS_Publishing','metrics_pause']);
        add_action(DTRMS_Dex::HOOK,['DTRMS_Dex','run']);
        add_action(DTRMS_Dex_Weekly::HOOK,['DTRMS_Dex_Weekly','run']);
        add_action('deleted_user',['DTRMS_Dex_Weekly','delete_user']);
        $actions=[
            'dex_weekly_status'=>['DTRMS_Dex_Weekly','status'],
            'dex_weekly_update'=>['DTRMS_Dex_Weekly','update'],
            'background'=>['DTRMS_Dex','change'],
            'save'=>[__CLASS__,'save'],
            'shop_products'=>[__CLASS__,'shop_products'],
            'public_shop_products'=>['DTRMS_Shop','public_products'],
            'shop_product_review'=>['DTRMS_Shop','review'],
            'shop_performance_report'=>['DTRMS_Shop','performance_report'],
            'shop_campaign_tracking'=>['DTRMS_Shop','campaign_tracking'],
            'shop_weekly_campaign_tracking'=>['DTRMS_Shop','weekly_campaign_tracking'],
            'mail_weekly_report'=>['DTRMS_Newsletter','weekly_report_ajax'],
            'session'=>[__CLASS__,'session'],
            'launch_status'=>[__CLASS__,'launch_status'],
            'launch_website_logo'=>['DTRMS_Website_Brand','logo'],
            'business_website_ideas'=>['DTRMS_Website_Brand','promotion_ideas'],
            'business_destination_check'=>['DTRMS_Website_Brand','destination_check'],
            'release_status'=>['DTRMS_Updates','status'],
            'diagnostics'=>[__CLASS__,'diagnostics'],
            'install_icon_save'=>[__CLASS__,'save_install_icon'],
            'config_read'=>['DTRMS_Config','read'],
            'config_save'=>['DTRMS_Config','save'],
            'config_test'=>['DTRMS_Config','test'],
            'config_models'=>['DTRMS_Config','models'],
            'ai'=>['DTRMS_Assistant','respond'],
            'research'=>['DTRMS_Research','search'],
            'stock_search'=>['DTRMS_Stock','search'],
            'artwork'=>['DTRMS_Artwork','generate'],
            'provider_status'=>[__CLASS__,'provider_status'],
            'media_store'=>['DTRMS_Media','store'],
            'media_read'=>['DTRMS_Media','read'],
            'media_cleanup'=>['DTRMS_Media','cleanup'],
        ];
        foreach (['begin','put','finish','info','read','cleanup'] as $method)$actions['av_'.$method]=['DTRMS_AV',$method];
        foreach (['settings','organizations','channels','slots','receipt','schedule','calendar','refresh','preview','resolve','metrics_settings'] as $method)$actions['pub_'.($method==='organizations'?'orgs':$method)]=['DTRMS_Publishing',$method];
        foreach($actions as $name=>$handler) {
            $admin=in_array($name,['diagnostics','install_icon_save'],true)||strpos($name,'config_')===0;
            self::register_ajax('wp_ajax_dtrms_'.$name,$handler,$admin);
        }
        self::register_ajax('wp_ajax_nopriv_dtrms_session',[__CLASS__,'session'],false);
    }
    private static function register_ajax($hook,$handler,$admin) {
        add_action($hook,static function()use($admin){DTRMS_Access::guard_ajax($admin);},0);
        add_action($hook,$handler);
    }
    public static function studio_url() {
        return get_option('permalink_structure')&&!get_page_by_path('studio')?home_url('/studio/'):add_query_arg('dtrms_studio','1',home_url('/'));
    }
    private static function pwa_scope() {
        return get_option('permalink_structure')&&!get_page_by_path('studio')?home_url('/studio/'):home_url('/');
    }
    private static function pwa_worker_url() {
        return self::pwa_scope()===home_url('/studio/')?add_query_arg(['dtrms_pwa'=>'worker','v'=>self::VERSION],self::pwa_scope()):'';
    }
    private static function pwa_request($wp) {
        $kind=isset($_GET['dtrms_pwa'])&&is_string($_GET['dtrms_pwa'])?wp_unslash($_GET['dtrms_pwa']):'';
        if(!in_array($kind,['manifest','worker','icon-180','icon-192','icon-512'],true))return;
        $path=trim((string)$wp->request,'/');
        if($kind==='worker'?($path!=='studio'||!self::pwa_worker_url()):$path!=='')return;
        if(!is_ssl())wp_die('Secure connection required.','HTTPS required',['response'=>403]);
        nocache_headers();header('X-Content-Type-Options: nosniff');header('X-Robots-Tag: noindex, nofollow');
        $colour=isset($_GET['dtrms_colour'])&&is_string($_GET['dtrms_colour'])?DTRMS_PWA::colour(wp_unslash($_GET['dtrms_colour'])):DTRMS_PWA::colour(null);
        if($kind==='manifest'){header('Content-Type: application/manifest+json; charset=UTF-8');echo wp_json_encode(DTRMS_PWA::manifest(self::studio_url(),self::pwa_scope(),$colour));}
        elseif($kind==='worker'){header('Content-Type: application/javascript; charset=UTF-8');echo DTRMS_PWA::worker(wp_parse_url(self::pwa_scope(),PHP_URL_PATH));}
        else{header('Content-Type: image/png');$size=(int)substr($kind,5);$brand=DTRMS_PWA::branding();$custom=DTRMS_PWA::custom_icon($size,$brand);$rev=$_GET['brand']??'';echo is_string($rev)&&$custom!==''&&$rev===substr(hash('sha256',$custom),0,16)?$custom:DTRMS_PWA::icon($size,$colour);}exit;
    }
    public static function save_install_icon() {
        if(!DTRMS_Access::can_configure())wp_send_json_error(['message'=>'Ask a WordPress administrator to change the install icon.'],403);
        check_ajax_referer('dtrms_save','nonce');
        $mode=$_POST['mode']??'';
        $colour=$_POST['colour']??'';
        $bar_accent=DTRMS_PWA::splash_colour($_POST['barAccent']??null);
        if(!in_array($mode,['built-in','site','upload'],true)||!is_string($colour)||!preg_match('/^#[0-9a-f]{6}$/iD',$colour))
            wp_send_json_error(['message'=>'Choose an icon and a valid launch colour.'],400);
        $brand=DTRMS_PWA::branding();
        if($mode==='site'&&!DTRMS_PWA::site_icons())wp_send_json_error(['message'=>'The WordPress Site Icon is not ready. Upload a Studio icon or use the built-in icon.'],400);
        $images=$mode==='upload'?$brand['images']:[];
        if($mode==='upload'&&isset($_FILES['artwork'])){
            $images=DTRMS_PWA::prepare_icon($_FILES['artwork']);
            if(is_wp_error($images))wp_send_json_error(['message'=>$images->get_error_message()],400);
        }
        $next=['mode'=>$mode,'colour'=>DTRMS_PWA::colour($colour),'barAccent'=>$bar_accent?:$brand['barAccent'],'images'=>$images];
        if($mode==='upload'&&DTRMS_PWA::custom_icon(512,$next)==='')wp_send_json_error(['message'=>'Choose an image for the Android icon.'],400);
        update_option(DTRMS_PWA::BRAND_OPTION,$next,false);
        if(DTRMS_PWA::branding()!==$next)wp_send_json_error(['message'=>'Android branding could not be saved.'],500);
        wp_send_json_success(DTRMS_PWA::appearance($bar_accent?:null));
    }

    private static function configuration($front=false) {
        $state=get_user_meta(get_current_user_id(),self::META,true);
        return ['launchWizard'=>true,'websiteBrand'=>DTRMS_Website_Brand::details(),'siteHome'=>function_exists('home_url')?home_url('/'):'','dexWeekly'=>DTRMS_Dex_Weekly::read(get_current_user_id()),'background'=>DTRMS_Dex::read(get_current_user_id()),'mailDesk'=>DTRMS_Newsletter::url(),'mailReports'=>(bool)get_option('dtrms_mail_enabled'),'mailJourney'=>!empty($state['launchSetup']['email'])&&empty($state['launchSetup']['social'])?DTRMS_Newsletter::journey_status(get_current_user_id(),$state):null,'ajax'=>admin_url('admin-ajax.php'),'nonce'=>wp_create_nonce('dtrms_save'),'state'=>is_array($state)?$state:null,'name'=>wp_get_current_user()->display_name,'publicShopOrigin'=>DTRMS_Shop::PUBLIC_SHOP,'publicShopImage'=>add_query_arg(['action'=>'dtrms_public_shop_image','_wpnonce'=>wp_create_nonce('dtrms_public_shop_image')],admin_url('admin-post.php')),'nativeShop'=>function_exists('wc_get_products')&&current_user_can('edit_products'),'shopReports'=>DTRMS_Shop::report_access(),'shopTracking'=>function_exists('wc_get_orders'),'stockReady'=>(bool)DTRMS_Stock::ready(),'aiReady'=>DTRMS_Assistant::ready(),'providers'=>DTRMS_Providers::status(),'version'=>self::VERSION,'releaseCheck'=>true,'front'=>$front,'installIcon'=>$front&&DTRMS_Access::can_configure()?DTRMS_PWA::appearance($state['studioTheme']['accent']??null):null,'canConfigure'=>DTRMS_Access::can_configure(),'siteUrl'=>home_url('/'),'studioUrl'=>self::studio_url(),'sessionUser'=>get_current_user_id(),'loginUrl'=>DTRMS_Login::url(),'pwaWorker'=>$front?self::pwa_worker_url():'','pwaIcon'=>DTRMS_PWA::endpoint('icon-192'),'publicAppMark'=>$front?DTRMS_PWA::public_mark($state['studioTheme']['accent']??null):'','logoutUrl'=>wp_specialchars_decode(wp_logout_url(self::studio_url()),ENT_QUOTES)];
    }
    public static function front_request($wp) {
        self::pwa_request($wp);
        $query=isset($_GET['dtrms_studio'])&&is_string($_GET['dtrms_studio'])?wp_unslash($_GET['dtrms_studio']):'';
        $path=trim((string)$wp->request,'/');
        if($query!=='1'&&$path!=='studio')return;
        if(!DTRMS_Access::matches_route($path,$query,$path==='studio'&&(bool)get_page_by_path('studio')))return;
        if(!defined('DONOTCACHEPAGE'))define('DONOTCACHEPAGE',true);
        nocache_headers();header('Cache-Control: private, no-store, max-age=0',true);header('X-Robots-Tag: noindex, nofollow, noarchive',true);header('X-Frame-Options: DENY',true);header('Referrer-Policy: same-origin',true);
        if(!is_ssl())wp_die('Marketing Studio requires a secure HTTPS connection. Open the HTTPS version or ask your host to configure SSL.','Secure connection required',['response'=>403]);
        if(!is_user_logged_in()){wp_safe_redirect(DTRMS_Login::url());exit;}
        if(!DTRMS_Access::allowed())wp_die('This private workspace requires Marketing Studio Manager access. Ask the site administrator.','Access denied',['response'=>403]);
        status_header(200);header('Content-Type: text/html; charset=UTF-8');
        $settings=self::configuration(true);$colour=DTRMS_PWA::colour($settings['state']['studioTheme']['accent']??null);$theme=DTRMS_PWA::theme($colour);
        $splash_colour=DTRMS_PWA::splash_colour($settings['state']['splashBackground']??null);
        $splash_style=$splash_colour!==''?'--splash-bg:'.$splash_colour.';--splash-ink:'.DTRMS_PWA::splash_ink($splash_colour).';':'';
        $splash=DTRMS_Media::splash_data(get_current_user_id(),$settings['state']['splashArtworkId']??null);
        $logo_id=$settings['state']['defaultLogoId']??null;
        if (isset($_GET['dtrms_brand_mark'])&&$_GET['dtrms_brand_mark']==='1') {
            // A stale tab must not receive a different account's selected logo.
            if (!is_string($logo_id)||($_GET['mark']??null)!==$logo_id) {status_header(404);exit;}
            // This route serves only the active account's selected logo, never arbitrary media.
            $row=DTRMS_Media::read_for(get_current_user_id(),$logo_id);
            $mime=$row['mime']??'';
            if (!$row||!in_array($mime,['image/png','image/jpeg','image/webp'],true)) {status_header(404);exit;}
            $raw=base64_decode($row['payload'],true);
            if (!$raw||strlen($raw)!==(int)$row['bytes']||strlen($raw)>DTRMS_Media::MAX_IMAGE) {status_header(404);exit;}
            header('Content-Type: '.$mime);header('X-Content-Type-Options: nosniff');header('Cross-Origin-Resource-Policy: same-origin');
            echo $raw;exit;
        }
        $logo=DTRMS_Media::brand_data(get_current_user_id(),$logo_id);
        $logo_url=$logo===''&&DTRMS_Media::has_image(get_current_user_id(),$logo_id)?add_query_arg(['dtrms_brand_mark'=>'1','mark'=>$logo_id],self::studio_url()):'';
        if ($logo!=='') $settings['workspaceLogo']=['id'=>$logo_id,'data'=>$logo];
        elseif ($logo_url!=='') $settings['workspaceLogo']=['id'=>$logo_id,'data'=>esc_url_raw($logo_url)];
        $launch_title=DTRMS_PWA::workspace_title($settings['state']??[]);
        $launch_image=$splash!==''?'<img class="ms-launch-art" src="'.esc_attr($splash).'" alt="">':($logo!==''||$logo_url!==''?'<img class="ms-launch-brand" src="'.($logo!==''?esc_attr($logo):esc_url($logo_url)).'" alt="">':'<img src="'.esc_url($settings['publicAppMark']?:DTRMS_PWA::endpoint('icon-192',$colour)).'" alt="">');
        $config=wp_json_encode($settings,JSON_HEX_TAG|JSON_HEX_AMP|JSON_HEX_APOS|JSON_HEX_QUOT);
        if(!is_string($config))wp_die('The private workspace could not be opened.','Workspace unavailable',['response'=>500]);
        echo '<!doctype html><html '.get_language_attributes().'><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"><meta name="robots" content="noindex,nofollow,noarchive"><meta name="theme-color" content="'.esc_attr($theme['deep']).'"><title>'.esc_html($launch_title).'</title><link rel="manifest" href="'.esc_url(DTRMS_PWA::endpoint('manifest',$colour)).'"><link rel="apple-touch-icon" sizes="180x180" href="'.esc_url(DTRMS_PWA::icon_url(180,$colour,DTRMS_PWA::branding())).'"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="DTR Studio"><link rel="stylesheet" href="'.esc_url(add_query_arg('ver',self::VERSION,plugins_url('assets/studio.css',__FILE__))).'"></head><body class="dtrms-front-body"><main class="dtrms-wrap dtrms-front"><div id="dtrms-app"><div class="ms-launch" style="--launch-accent:'.esc_attr($theme['accent']).';--launch-deep:'.esc_attr($theme['deep']).';'.esc_attr($splash_style).'">'.$launch_image.'<h1>'.esc_html($launch_title).'</h1><p role="status">Opening your workspace…</p><div class="ms-launch-line" aria-hidden="true"></div></div></div><noscript>Please enable JavaScript to use Marketing Studio.</noscript></main><script>window.DTRMS='.$config.';</script>';
        foreach(['model','artwork','av','music','training','studio'] as $file) echo '<script defer src="'.esc_url(add_query_arg('ver',self::VERSION,plugins_url('assets/'.$file.'.js',__FILE__))).'"></script>';
        echo '</body></html>';exit;
    }
    public static function menu() {
        add_menu_page('DTR Marketing Studio', 'Marketing Studio', 'manage_options', 'dtr-marketing-studio', [__CLASS__, 'page'], 'dashicons-megaphone', 58);
    }
    public static function assets($hook) {
        if ($hook !== 'toplevel_page_dtr-marketing-studio' || !current_user_can('manage_options')) return;
        wp_enqueue_style('dtrms', plugins_url('assets/studio.css', __FILE__), [], self::VERSION);
        wp_enqueue_script('dtrms-model', plugins_url('assets/model.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms-artwork', plugins_url('assets/artwork.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms-av', plugins_url('assets/av.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms-music', plugins_url('assets/music.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms-training', plugins_url('assets/training.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms', plugins_url('assets/studio.js', __FILE__), ['dtrms-model','dtrms-artwork','dtrms-training','dtrms-music','dtrms-av'], self::VERSION, true);
        wp_localize_script('dtrms','DTRMS',self::configuration(false));
    }
    public static function page() {
        if (!current_user_can('manage_options')) wp_die('Access denied.');
        echo '<div class="wrap dtrms-wrap"><div id="dtrms-app"><h1>Marketing Studio</h1><p>Opening Studio…</p></div><noscript>Please enable JavaScript to use Marketing Studio.</noscript></div>';
    }
    public static function diagnostics() {
        if (!current_user_can('manage_options')) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        $state=get_user_meta(get_current_user_id(),self::META,true);
        wp_send_json_success(['version'=>self::VERSION,'wordpress'=>get_bloginfo('version'),'php'=>PHP_VERSION,'revision'=>is_array($state)?(int)($state['revision']??0):0,'https'=>is_ssl(),'imageValidation'=>function_exists('getimagesizefromstring'),'providers'=>DTRMS_Providers::status()]);
    }
    private static function clean($value, $depth=0) {
        if ($depth > 9) throw new InvalidArgumentException('Workspace nesting exceeds the supported limit.');
        if (is_string($value)) {if (strlen($value)>64000) throw new InvalidArgumentException('A workspace field exceeds the supported size.'); return wp_check_invalid_utf8($value);}
        if (is_bool($value) || is_int($value) || is_float($value) || is_null($value)) return $value;
        if (!is_array($value)) return null;
        $out=[];
        if (count($value)>500) throw new InvalidArgumentException('A workspace section contains too many items.');
        foreach ($value as $k=>$v) {
            if (is_string($k) && !preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$k)) continue;
            $out[$k]=self::clean($v,$depth+1);
        }
        return $out;
    }
    public static function shop_products() {
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();
        header('Cache-Control: private, no-store, max-age=0',true);
        if(!DTRMS_Access::allowed()||!current_user_can('edit_products'))wp_send_json_error(['message'=>'Product access denied.'],403);
        if(!function_exists('wc_get_products'))wp_send_json_error(['message'=>'WooCommerce is not available.'],404);
        $page=isset($_POST['page'])&&is_scalar($_POST['page'])?max(1,min(100,absint($_POST['page']))):1;
        $query=isset($_POST['query'])&&is_string($_POST['query'])?substr(sanitize_text_field(wp_unslash($_POST['query'])),0,100):'';
        $visibility=isset($_POST['visibility'])&&is_string($_POST['visibility'])?wp_unslash($_POST['visibility']):'All products';
        $args=['post_type'=>'product','post_status'=>['publish','private','draft','pending','future'],'posts_per_page'=>24,'paged'=>$page,'orderby'=>'date','order'=>'DESC','fields'=>'ids'];
        $args=DTRMS_Shop::search_args($args,$query);
        if($visibility==='Published')$args['post_status']=['publish'];
        if($visibility==='Unpublished')$args['post_status']=['private','draft','pending','future'];
        if($visibility==='Hidden')$args['tax_query']=['relation'=>'AND',['taxonomy'=>'product_visibility','field'=>'slug','terms'=>['exclude-from-catalog','exclude-from-search'],'operator'=>'AND']];
        $category=isset($_POST['category'])&&is_scalar($_POST['category'])?absint($_POST['category']):0;
        if($category)$args['tax_query'][]=['taxonomy'=>'product_cat','field'=>'term_id','terms'=>[$category]];
        $terms=get_terms(['taxonomy'=>'product_cat','hide_empty'=>false,'number'=>200,'orderby'=>'name','order'=>'ASC']);
        $categories=[];
        if(!is_wp_error($terms))foreach($terms as $term)$categories[]=['id'=>$term->term_id,'name'=>$term->name];
        $result=new WP_Query($args);
        $products=array_filter(array_map('wc_get_product',$result->posts));
        $rows=[];
        foreach($products as $product){
            $id=$product->get_id();
            if(!DTRMS_Shop::accessible($id)||!DTRMS_Shop::allowed_status($product->get_status()))continue;
            $rows[]=DTRMS_Shop::row($product);
        }
        wp_send_json_success(['products'=>$rows,'categories'=>$categories,'page'=>$page,'more'=>$page<(int)$result->max_num_pages]);
    }
    public static function provider_status() {
        if(!DTRMS_Access::allowed())wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();
        if(isset($_POST['job'])){$key=DTRMS_Artwork::progress_key($_POST['job']);wp_send_json_success(['imageProgress'=>$key?get_transient($key):false]);}
        wp_send_json_success(['providers'=>DTRMS_Providers::status()]);
    }
    public static function launch_status(){
        DTRMS_Access::guard_ajax(false);
        check_ajax_referer('dtrms_save','nonce');
        nocache_headers();
        wp_send_json_success(DTRMS_Newsletter::journey_status(get_current_user_id(),get_user_meta(get_current_user_id(),self::META,true)));
    }
    public static function session() {
        nocache_headers();header('Cache-Control: private, no-store, max-age=0',true);
        if(!is_ssl()||!is_user_logged_in())wp_send_json_error(['message'=>'Sign in again to continue.'],401);
        if(!DTRMS_Access::allowed())wp_send_json_error(['message'=>'Studio access is no longer available.'],403);
        // Read-only renewal; WordPress authentication cookie is required. No CORS opt-in.
        $uid=get_current_user_id();
        $state=get_user_meta($uid,self::META,true);
        wp_send_json_success(['user'=>$uid,'nonce'=>wp_create_nonce('dtrms_save'),'version'=>self::VERSION,'revision'=>is_array($state)?max(0,(int)($state['revision']??0)):0]);
    }
    public static function save() {
        if (!DTRMS_Access::allowed()) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        $raw=isset($_POST['state']) && is_string($_POST['state']) ? wp_unslash($_POST['state']) : '';
        if (strlen($raw)>1500000) wp_send_json_error(['message'=>'Workspace is too large. Export a backup before removing older items.'],413);
        $incoming=json_decode($raw,true,16);
        if (!is_array($incoming) || !isset($incoming['campaigns']) || !is_array($incoming['campaigns']) || count($incoming['campaigns'])>100) wp_send_json_error(['message'=>'Invalid workspace or campaign limit reached.'],400);
        $workspace_lock=DTRMS_Recovery::workspace_lock();
        try {
        $uid=get_current_user_id(); $old=get_user_meta($uid,self::META,true);
        $rev=is_array($old)?(int)($old['revision']??0):0;
        $requested=(int)($incoming['revision']??-1);
        try {$clean=self::clean($incoming);} catch (InvalidArgumentException $e) {wp_send_json_error(['message'=>$e->getMessage().' Your previous saved workspace is unchanged. Export your work before reducing its size.'],413);}
        if($requested!==$rev){if(DTRMS_Recovery::replay($old,$clean,$requested))wp_send_json_success(['revision'=>$rev,'replayed'=>true]);wp_send_json_error(['message'=>'A newer version exists. Export your current changes, then reload this page.'],409);}
        DTRMS_Publishing::check_manual_transitions($old,$clean);
        $clean['revision']=$rev+1;
        $ok=is_array($old)?update_user_meta($uid,self::META,wp_slash($clean),$old):add_user_meta($uid,self::META,wp_slash($clean),true);
        if (!$ok) wp_send_json_error(['message'=>'Could not save. Export your work and retry.'],409);
        wp_send_json_success(['revision'=>$clean['revision']]);
        } finally {DTRMS_Recovery::workspace_unlock($workspace_lock);}
    }
}
DTR_Marketing_Studio::init();
