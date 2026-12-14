<?php
if (!defined('ABSPATH')) exit;

/** Only official, completed release assets from this fixed repository are eligible. */
final class DTRMS_Updates {
    const REPO='https://github.com/garyneesome/DTR-Marketing-Studio';
    const API='https://api.github.com/repos/garyneesome/DTR-Marketing-Studio/releases/latest';
    const CACHE='dtrms_release_status_v1';
    public static function plugin() {return plugin_basename(dirname(__DIR__).'/dtr-marketing-studio.php');}
    public static function can_install() {return current_user_can('manage_options')&&current_user_can('update_plugins');}
    public static function parse($release) {
        if(!is_array($release)||($release['draft']??true)!==false||($release['prerelease']??true)!==false)return null;
        $tag=$release['tag_name']??'';
        if(!is_string($tag)||!preg_match('/^v[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}$/D',$tag))return null;
        $base=self::REPO.'/releases/download/'.$tag.'/';
        $assets=$release['assets']??null;if(!is_array($assets))return null;
        $zip=false;$checksum=false;
        foreach($assets as $asset){
            if(!is_array($asset)||($asset['state']??'')!=='uploaded'||!is_int($asset['size']??null)||$asset['size']<=0)continue;
            if(($asset['name']??'')==='dtr-marketing-studio.zip'&&($asset['browser_download_url']??'')===$base.'dtr-marketing-studio.zip'&&$asset['size']<=50000000)$zip=true;
            if(($asset['name']??'')==='SHA256SUMS.txt'&&($asset['browser_download_url']??'')===$base.'SHA256SUMS.txt')$checksum=true;
        }
        if(!$zip||!$checksum)return null;
        return ['version'=>substr($tag,1),'package'=>$base.'dtr-marketing-studio.zip','url'=>self::REPO.'/releases/tag/'.$tag];
    }
    public static function latest() {
        $cached=get_site_transient(self::CACHE);
        if(is_array($cached)&&isset($cached['status']))return $cached;
        $r=wp_safe_remote_get(self::API,['timeout'=>5,'redirection'=>0,'limit_response_size'=>262144,'headers'=>['Accept'=>'application/vnd.github+json','User-Agent'=>'DTR-Marketing-Studio']]);
        $release=!is_wp_error($r)&&wp_remote_retrieve_response_code($r)===200?self::parse(json_decode(wp_remote_retrieve_body($r),true)):null;
        $data=$release?['status'=>'ok','release'=>$release]:['status'=>'unavailable'];
        set_site_transient(self::CACHE,$data,$release?900:300);
        return $data;
    }
    public static function offer($release,$installed) {
        if(!is_array($release)||!isset($release['version'],$release['package'],$release['url'])||!version_compare($release['version'],$installed,'>'))return false;
        return ['id'=>self::REPO,'slug'=>'dtr-marketing-studio','plugin'=>self::plugin(),'version'=>$release['version'],'new_version'=>$release['version'],'url'=>$release['url'],'package'=>$release['package'],'requires'=>'6.4','requires_php'=>'7.4','autoupdate'=>false];
    }
    public static function wp_offer($update,$plugin_data,$plugin_file) {
        if($plugin_file!==self::plugin())return $update;
        $latest=self::latest();
        return self::offer($latest['release']??null,DTR_Marketing_Studio::VERSION);
    }
    public static function checksum($body) {
        if(!is_string($body)||!preg_match('/^([a-fA-F0-9]{64})[ \t]+\*?dtr-marketing-studio\.zip\r?\n?$/D',$body,$match))return '';
        return strtolower($match[1]);
    }
    public static function verify_download($reply,$package,$upgrader=null,$extra=[]) {
        // Never intercept any other plugin or arbitrary package URL.
        $prefix=self::REPO.'/releases/download/';
        if(!is_string($package)||strpos($package,$prefix)!==0||!preg_match('/^v[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}\/dtr-marketing-studio\.zip$/D',substr($package,strlen($prefix))))return $reply;
        if(is_wp_error($reply))return $reply;
        $url=substr($package,0,-strlen('dtr-marketing-studio.zip')).'SHA256SUMS.txt';
        $r=wp_safe_remote_get($url,['timeout'=>15,'redirection'=>5,'limit_response_size'=>1024]);
        $expected=!is_wp_error($r)&&wp_remote_retrieve_response_code($r)===200?self::checksum(wp_remote_retrieve_body($r)):'';
        if(!$expected){if(is_string($reply)&&is_file($reply))unlink($reply);return new WP_Error('dtrms_checksum_unavailable','Studio update checksum could not be verified. No update installed.');}
        if($reply===false)$reply=download_url($package,120);
        if(is_wp_error($reply))return $reply;
        if(!is_string($reply)||!is_file($reply))return new WP_Error('dtrms_download_invalid','Studio update download is unavailable.');
        $actual=hash_file('sha256',$reply);
        if(!is_string($actual)||!hash_equals($expected,$actual)){unlink($reply);return new WP_Error('dtrms_checksum_mismatch','Studio update failed its checksum verification. No update installed.');}
        return $reply;
    }
    public static function status() {
        check_ajax_referer('dtrms_save','nonce');
        $latest=self::latest();$offer=self::offer($latest['release']??null,DTR_Marketing_Studio::VERSION);
        $data=['status'=>$latest['status'],'version'=>$offer?$offer['version']:'','canInstall'=>self::can_install()];
        if($offer&&$data['canInstall'])$data['installUrl']=wp_specialchars_decode(wp_nonce_url(admin_url('admin-post.php?action=dtrms_install_release'),'dtrms_install_release'),ENT_QUOTES);
        wp_send_json_success($data);
    }
    public static function install() {
        if(!is_ssl()||!self::can_install())wp_die('You do not have permission to install Studio updates.','Access denied',['response'=>403]);
        check_admin_referer('dtrms_install_release');
        $latest=self::latest();$offer=self::offer($latest['release']??null,DTR_Marketing_Studio::VERSION);
        if(!$offer)wp_die('No newer verified release is available. Return to Studio and check again.','Studio update unavailable',['response'=>409]);
        // Use the WordPress upgrader, with its filesystem credentials and rollback handling.
        $file=self::plugin();$updates=get_site_transient('update_plugins');
        if(!is_object($updates))$updates=new stdClass();
        if(!isset($updates->response)||!is_array($updates->response))$updates->response=[];
        if(isset($updates->no_update[$file]))unset($updates->no_update[$file]);
        $updates->response[$file]=(object)$offer;
        if(!isset($updates->last_checked))$updates->last_checked=time();
        set_site_transient('update_plugins',$updates);
        $url=add_query_arg(['action'=>'upgrade-plugin','plugin'=>$file],self_admin_url('update.php'));
        wp_safe_redirect(wp_specialchars_decode(wp_nonce_url($url,'upgrade-plugin_'.$file),ENT_QUOTES));exit;
    }
}
