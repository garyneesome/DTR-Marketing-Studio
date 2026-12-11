<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Access {
    const CAP='dtrms_use_studio';
    const ROLE='dtrms_manager';
    public static function allowed() {return current_user_can('manage_options')||current_user_can(self::CAP);}
    public static function can_configure() {return current_user_can('manage_options');}
    /** Shared entry gate for every Studio AJAX action, including session renewal. */
    public static function guard_ajax($admin=false) {
        nocache_headers();
        header('Cache-Control: private, no-store, max-age=0',true);
        header('X-Content-Type-Options: nosniff',true);
        if(($_SERVER['REQUEST_METHOD']??'')!=='POST') {
            header('Allow: POST');
            wp_send_json_error(['message'=>'Studio requests require POST.'],405);
        }
        if(!is_ssl())wp_send_json_error(['message'=>'Open Studio using a secure HTTPS connection.'],403);
        if(!is_user_logged_in())wp_send_json_error(['message'=>'Sign in again to continue.'],401);
        if(!self::allowed()||($admin&&!self::can_configure()))wp_send_json_error(['message'=>'Access denied.'],403);
        // Existing endpoint handlers still verify their nonce and resource ownership.
        // Read-only session renewal intentionally does not require an expired nonce.
    }
    public static function register_role() {
        if (!get_role(self::ROLE)) add_role(self::ROLE,'Marketing Studio Manager',['read'=>true,self::CAP=>true]);
    }
    public static function matches_route($request,$query,$occupied) {
        return $query==='1'||(!$occupied&&trim((string)$request,'/')==='studio');
    }
}
