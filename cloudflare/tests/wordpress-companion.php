<?php
// Local contract fixtures; no WordPress server, WooCommerce orders or external
// services used here. CI also lints the actual bundled plugin.
define('ABSPATH', __DIR__);
$settings = array(); $actions = array(); $messages = array(); $checkout = false; $received = false; $orderstatus = 'processing';
function add_action($hook, $cb, $priority = 10) { $GLOBALS['actions'][$hook] = $cb; }
function get_option($key, $default) { return $GLOBALS['settings']; }
function wp_parse_url($url) { return parse_url($url); }
function sanitize_text_field($v) { return is_string($v) ? trim(strip_tags($v)) : ''; }
function wp_html_excerpt($v,$n,$more) { return substr($v,0,$n); }
function add_settings_error($name,$code,$message,$type='error') { $GLOBALS['messages'][]=$code; }
function esc_url($v) { return htmlspecialchars($v,ENT_QUOTES); }
function esc_html($v) { return htmlspecialchars($v,ENT_QUOTES); }
function is_admin() { return false; }
function is_feed() { return false; }
function is_404() { return false; }
function is_checkout() { return $GLOBALS['checkout']; }
function is_order_received_page() { return $GLOBALS['received']; }
function wc_get_order($id) { return $id ? new class { function has_status($statuses) { return in_array($GLOBALS['orderstatus'],$statuses,true); } } : false; }
function add_shortcode($tag,$cb) { $GLOBALS['shortcode'] = $tag; }
function check($value,$message) { if (!$value) throw new RuntimeException($message); }
function render($method,...$args) { ob_start(); DTR_Cloud_Signup::$method(...$args); return ob_get_clean(); }
function reset_view() { $p=new ReflectionProperty('DTR_Cloud_Signup','shown');$p->setAccessible(true);$p->setValue(null,false); }
require __DIR__.'/../wordpress-companion/dtr-studio-signup/dtr-studio-signup.php';
$link='https://newsletter.example.test/subscribe/'.str_repeat('a',64);
check(DTR_Cloud_Signup::valid_link($link)===$link,'valid exact URL');
foreach (array('http://newsletter.example.test/subscribe/'.str_repeat('a',64),$link.'?email=private@example.test',$link.'#x','https://user@newsletter.example.test/subscribe/'.str_repeat('a',64),'https://127.0.0.1/subscribe/'.str_repeat('a',64),'https://newsletter.example.test/api/studio') as $bad) check(DTR_Cloud_Signup::valid_link($bad)==='','reject nonpublic exact address');
check(DTR_Cloud_Signup::shortcode_html()==='','disabled initially');
$input=array('link'=>$link,'label'=>'Join the news','confirmed'=>'1','checkout'=>'1','footer'=>'1');
$settings=DTR_Cloud_Signup::sanitize($input);check(!$settings['confirmed']&&!$settings['checkout'],'new destination initially disabled');
$settings=DTR_Cloud_Signup::sanitize($input);check($settings['confirmed']&&$settings['checkout']&&$settings['footer'],'confirm saved destination');
check(DTR_Cloud_Signup::sanitize(array_merge($input,array('link'=>$link.'?email=x')))===DTR_Cloud_Signup::settings(),'invalid destination retains existing settings');
$checkout=true;check(DTR_Cloud_Signup::shortcode_html()==='','no link during checkout');check(render('footer')==='','no footer in checkout');
$received=true;$orderstatus='failed';check(render('thankyou',1)==='','failed order no signup invitation');
$orderstatus='processing';$html=render('thankyou',1);check(strpos($html,$link)!==false&&strpos($html,'referrerpolicy="no-referrer"')!==false,'successful order signup link');check(strpos($html,'email=')===false,'no customer address transfer');check(render('thankyou',1)===''&&DTR_Cloud_Signup::shortcode_html()==='','duplicate invitation suppressed');
reset_view();$checkout=false;$received=false;check(strpos(DTR_Cloud_Signup::shortcode_html(),'Join the news')!==false,'shortcode link');check(render('footer')==='','footer skips already rendered shortcode');
reset_view();check(strpos(render('footer'),$link)!==false,'automatic footer');
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('link'=>'https://other.example.test/subscribe/'.str_repeat('b',64))));reset_view();check(DTR_Cloud_Signup::shortcode_html()==='','changed link needs fresh confirmation');
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('link'=>'')));check(!$settings['confirmed'],'clear link disables');
check(isset($actions['woocommerce_thankyou'],$actions['wp_footer']),'standard hooks registered');
echo "WordPress companion contract fixtures passed.\n";
