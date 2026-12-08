<?php
/**
 * Plugin Name: DTR Marketing Studio
 * Description: Private guided campaign planning and promotion workspace.
 * Version: 0.10.0
 * Requires at least: 6.4
 * Requires PHP: 7.4
 * Author: DTR Studio
 * License: GPL-2.0-or-later
 */
if (!defined('ABSPATH')) exit;
require_once __DIR__.'/includes/providers.php';
require_once __DIR__.'/includes/assistant.php';
require_once __DIR__.'/includes/research.php';
require_once __DIR__.'/includes/artwork.php';
final class DTR_Marketing_Studio {
    const VERSION = '0.10.0';
    const META = '_dtr_marketing_studio_v1';
    public static function init() {
        add_action('admin_menu', [__CLASS__, 'menu']);
        add_action('admin_enqueue_scripts', [__CLASS__, 'assets']);
        add_action('wp_ajax_dtrms_save', [__CLASS__, 'save']);
        add_action('wp_ajax_dtrms_ai', ['DTRMS_Assistant','respond']);
        add_action('wp_ajax_dtrms_research', ['DTRMS_Research','search']);
        add_action('wp_ajax_dtrms_artwork', ['DTRMS_Artwork','generate']);
    }
    public static function menu() {
        add_menu_page('DTR Marketing Studio', 'Marketing Studio', 'manage_options', 'dtr-marketing-studio', [__CLASS__, 'page'], 'dashicons-megaphone', 58);
    }
    public static function assets($hook) {
        if ($hook !== 'toplevel_page_dtr-marketing-studio' || !current_user_can('manage_options')) return;
        wp_enqueue_style('dtrms', plugins_url('assets/studio.css', __FILE__), [], self::VERSION);
        wp_enqueue_script('dtrms-model', plugins_url('assets/model.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms-artwork', plugins_url('assets/artwork.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms-training', plugins_url('assets/training.js', __FILE__), [], self::VERSION, true);
        wp_enqueue_script('dtrms', plugins_url('assets/studio.js', __FILE__), ['dtrms-model','dtrms-artwork','dtrms-training'], self::VERSION, true);
        $state = get_user_meta(get_current_user_id(), self::META, true);
        wp_localize_script('dtrms', 'DTRMS', ['ajax'=>admin_url('admin-ajax.php'), 'nonce'=>wp_create_nonce('dtrms_save'), 'state'=>is_array($state)?$state:null, 'name'=>wp_get_current_user()->display_name, 'aiReady'=>DTRMS_Assistant::ready(), 'providers'=>DTRMS_Providers::status(), 'version'=>self::VERSION]);
    }
    public static function page() {
        if (!current_user_can('manage_options')) wp_die('Access denied.');
        echo '<div class="wrap dtrms-wrap"><div id="dtrms-app"><h1>Marketing Studio</h1><p>Opening your private workspace…</p></div><noscript>Please enable JavaScript to use Marketing Studio.</noscript></div>';
    }
    private static function clean($value, $depth=0) {
        if ($depth > 9) return null;
        if (is_string($value)) return wp_check_invalid_utf8(substr($value,0,64000));
        if (is_bool($value) || is_int($value) || is_float($value) || is_null($value)) return $value;
        if (!is_array($value)) return null;
        $out=[];
        foreach (array_slice($value,0,500,true) as $k=>$v) {
            if (is_string($k) && !preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$k)) continue;
            $out[$k]=self::clean($v,$depth+1);
        }
        return $out;
    }
    public static function save() {
        if (!current_user_can('manage_options')) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
        $raw=isset($_POST['state']) && is_string($_POST['state']) ? wp_unslash($_POST['state']) : '';
        if (strlen($raw)>1500000) wp_send_json_error(['message'=>'Workspace is too large. Export a backup before removing older items.'],413);
        $incoming=json_decode($raw,true,16);
        if (!is_array($incoming) || !isset($incoming['campaigns']) || !is_array($incoming['campaigns']) || count($incoming['campaigns'])>100) wp_send_json_error(['message'=>'Invalid workspace or campaign limit reached.'],400);
        $uid=get_current_user_id(); $old=get_user_meta($uid,self::META,true);
        $rev=is_array($old)?(int)($old['revision']??0):0;
        if ((int)($incoming['revision']??-1)!==$rev) wp_send_json_error(['message'=>'A newer version exists. Export your current changes, then reload this page.'],409);
        $clean=self::clean($incoming); $clean['revision']=$rev+1;
        $ok=is_array($old)?update_user_meta($uid,self::META,wp_slash($clean),$old):add_user_meta($uid,self::META,wp_slash($clean),true);
        if (!$ok) wp_send_json_error(['message'=>'Could not save. Export your work and retry.'],409);
        wp_send_json_success(['revision'=>$clean['revision']]);
    }
}
DTR_Marketing_Studio::init();
