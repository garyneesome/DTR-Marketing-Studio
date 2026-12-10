<?php
if (!defined('ABSPATH')) exit;
/** Appearance only. WordPress retains all login and recovery behaviour. */
final class DTRMS_Login {
    private static $active=false;
    public static function matches($redirect,$studio,$marker,$action) {
        if(is_string($redirect)&&$redirect!==''&&$redirect===$studio)return true;
        return $marker==='1'&&in_array($action,['lostpassword','retrievepassword'],true);
    }
    private static function param($name,$fallback='') {
        foreach ([$_POST,$_GET] as $source) if(isset($source[$name])&&is_string($source[$name]))return wp_unslash($source[$name]);
        return $fallback;
    }
    public static function init() {
        self::$active=self::matches(self::param('redirect_to'),DTR_Marketing_Studio::studio_url(),self::param('dtrms_login'),self::param('action','login'));
        if(!self::$active)return;
        add_action('login_enqueue_scripts',[__CLASS__,'assets']);
        add_filter('login_body_class',[__CLASS__,'body_class']);
        add_filter('login_headerurl',[__CLASS__,'header_url']);
        add_filter('login_headertext',[__CLASS__,'header_text']);
        add_filter('login_message',[__CLASS__,'message']);
        add_filter('lostpassword_url',[__CLASS__,'recovery_url']);
        add_action('lostpassword_form',[__CLASS__,'recovery_field']);
    }
    public static function assets() {
        wp_enqueue_style('dtrms-login',plugins_url('assets/login.css',dirname(__DIR__).'/dtr-marketing-studio.php'),[],DTR_Marketing_Studio::VERSION);
    }
    public static function body_class($classes) {$classes[]='dtrms-studio-login';return $classes;}
    public static function header_url($url) {return DTR_Marketing_Studio::studio_url();}
    public static function header_text($text) {return 'DTR Marketing Studio';}
    public static function message($message) {
        $action=self::param('action','login');
        $recovery=in_array($action,['lostpassword','retrievepassword'],true);
        $heading=$recovery?'Recover your access':'Welcome to Studio';
        $description=$recovery?'Use your WordPress account to recover access.':'Sign in to your private marketing workspace.';
        return '<div class="dtrms-login-intro"><span class="dtrms-login-kicker">DTR MARKETING STUDIO</span><h2>'.esc_html($heading).'</h2><p>'.esc_html($description).'</p></div>'.$message;
    }
    public static function recovery_url($url) {return add_query_arg('dtrms_login','1',$url);}
    public static function recovery_field() {echo '<input type="hidden" name="dtrms_login" value="1">';}
}
