<?php
// Local contract fixtures; no WordPress server, WooCommerce orders or external
// services used here. CI also lints the actual bundled plugin.
define('ABSPATH', __DIR__);
$settings = array(); $actions = array(); $messages = array(); $checkout = false; $received = false; $orderstatus = 'processing';
function add_action($hook, $cb, $priority = 10) { $GLOBALS['actions'][$hook] = $cb; }
function get_option($key, $default) { return $key==='dtr_cloud_visit_schema'?($GLOBALS['visit_schema']??$default):$GLOBALS['settings']; }
function wp_parse_url($url) { return parse_url($url); }
function sanitize_text_field($v) { return is_string($v) ? trim(strip_tags($v)) : ''; }
function wp_html_excerpt($v,$n,$more) { return substr($v,0,$n); }
function add_settings_error($name,$code,$message,$type='error') { $GLOBALS['messages'][]=$code; }
function esc_url($v) { return htmlspecialchars($v,ENT_QUOTES); }
function esc_html($v) { return htmlspecialchars($v,ENT_QUOTES); }
function is_admin() { return false; }
function is_feed() { return false; }
function is_404() { return false; }
function is_preview() { return $GLOBALS['preview']??false; }
function is_customize_preview(){return false;}
function is_front_page(){return $GLOBALS['front_page']??false;}
function plugins_url($path,$file){return 'https://fixture.example.test/plugin/'.$path;}
function wp_enqueue_style(...$args){$GLOBALS['enqueued'][]=$args;}
function wp_enqueue_script(...$args){$GLOBALS['enqueued'][]=$args;}
function is_search() { return false; }
function is_checkout() { return $GLOBALS['checkout']; }
function is_order_received_page() { return $GLOBALS['received']; }
function is_ssl() { return true; }
function is_user_logged_in() { return $GLOBALS['logged_in'] ?? false; }
function current_user_can($cap,...$args) { return $cap==='view_woocommerce_reports' ? ($GLOBALS['can_report'] ?? false) : ($cap==='manage_options' ? ($GLOBALS['manage_options']??false) : ($cap==='edit_post' && ($args[0]??0)===101)); }
function elementor_theme_do_location($name){return true;}
function post_type_exists($name){return $name==='elementor_library' && ($GLOBALS['elementor_active']??false);}
function get_posts($args){$GLOBALS['footer_query']=$args;return array(101,102);}
function get_post_meta($id,$key,$single){return json_encode(array(array('elements'=>array(array('widgetType'=>'shortcode','settings'=>array('shortcode'=>'[dtr_cloud_newsletter]'))))));}
function get_the_title($id){return 'Fixture footer';}
function current_datetime() { return new DateTimeImmutable('2026-12-23 15:00:00',new DateTimeZone('Europe/London')); }
function wc_get_orders($args) { $GLOBALS['query_args'][]=$args; return (object)array('total'=>2,'orders'=>array(1234)); }
class WooFeatures { static function feature_is_enabled($name) { return $name==='order_attribution'; } }
class WooOrderUtil { static function custom_orders_table_usage_is_enabled() { return true; } }
class_alias('WooFeatures','Automattic\\WooCommerce\\Utilities\\FeaturesUtil');
class_alias('WooOrderUtil','Automattic\\WooCommerce\\Utilities\\OrderUtil');
class WP_Error { public $code; function __construct($code,$message,$data) { $this->code=$code; } }
class FixtureResponse { public $data; public $headers=array(); function __construct($data){$this->data=$data;} function header($name,$value){$this->headers[$name]=$value;} }
function rest_ensure_response($data){return new FixtureResponse($data);}
class FixtureRequest { private $params; function __construct($params){$this->params=$params;}function get_param($key){return $this->params[$key]??null;}function get_header($key){return $this->params['_headers'][$key]??'';} }
function home_url($path,$scheme) { return 'https://cafe.example.test/'; }
function esc_attr($v) { return htmlspecialchars($v,ENT_QUOTES); }
function woocommerce_form_field($key,$args,$value) { $GLOBALS['classic_field']=array($key,$args,$value); }
function woocommerce_register_additional_checkout_field($args) {$GLOBALS['block_field']=$args;}
function is_email($v) { return filter_var($v,FILTER_VALIDATE_EMAIL); }
function wp_json_encode($v) {return json_encode($v);}
function wp_safe_remote_post($url,$args) {$GLOBALS['checkout_posts'][]=array($url,$args);return array('response'=>array('code'=>202));}
function is_wp_error($v) {return $v instanceof WP_Error;}
function wp_remote_retrieve_response_code($v) {return $v['response']['code'];}
function wp_next_scheduled($hook,$args) {return false;}
function wp_schedule_single_event($time,$hook,$args) {$GLOBALS['scheduled'][]=array($hook,$args);return true;}
class FixtureOrder {
 public $meta=array();
 function has_status($statuses) {return in_array($GLOBALS['orderstatus'],$statuses,true);}
 function is_paid(){return $this->has_status(array('processing','completed'));}
 function get_date_paid(){return new DateTimeImmutable();}
 function update_meta_data($key,$value){$this->meta[$key]=$value;}
 function get_meta($key){return $this->meta[$key]??'';}
 function save(){}
 function get_billing_email(){return 'fixture-reader@example.test';}
}
function wc_get_order($id) {if(!$id)return false; return $GLOBALS['fixture_order']??new FixtureOrder();}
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
$request=new FixtureRequest(array('tag'=>'dtrms-'.str_repeat('c',32),'source'=>'instagram','days'=>'7'));
check(!DTR_Cloud_Signup::report_permission(),'disabled report endpoint');
$settings['reports']=true;$logged_in=true;check(!DTR_Cloud_Signup::report_permission(),'no reporting capability');
$can_report=true;check(DTR_Cloud_Signup::report_permission(),'authorised report user');
$r=DTR_Cloud_Signup::report($request);check($r instanceof FixtureResponse,'aggregate response');
check($r->data['paidOrders']===2&&$r->data['previousPaidOrders']===2&&$r->data['from']==='2026-12-16'&&$r->data['to']==='2026-12-22','equal complete periods');check(!isset($r->data['orders'])&&$r->headers['Cache-Control']==='private, no-store, max-age=0','private aggregates only');
check(count($query_args)===2&&$query_args[0]['return']==='ids'&&$query_args[0]['limit']===1&&$query_args[0]['meta_query'][0]['value']==='dtrms-'.str_repeat('c',32)&&$query_args[0]['meta_query'][1]['value']==='social'&&$query_args[0]['meta_query'][2]['value']==='instagram','exact matching metadata');
$email_report=DTR_Cloud_Signup::report(new FixtureRequest(array('tag'=>'dtrms-'.str_repeat('d',32),'source'=>'email','days'=>'30')));
check($email_report instanceof FixtureResponse&&$email_report->data['source']==='email','email aggregate report');
check($query_args[2]['meta_query'][1]['value']==='email'&&$query_args[2]['meta_query'][2]['value']==='dtrms','email exact medium and source');
check(DTR_Cloud_Signup::report(new FixtureRequest(array('tag'=>'anything','source'=>'all','days'=>'7'))) instanceof WP_Error,'reject arbitrary tag');
$archive=DTR_Cloud_Signup::legacy_archive(array('subject'=>'Fixture email','body'=>'Fixture body','topic'=>'business_offers','url'=>'https://example.test/shop','personalised'=>false,'image'=>array('id'=>'old','alt'=>'Photo','position'=>'below'),'product'=>array('price'=>'999'),'recipients'=>array('private@example.test'),'approved'=>true),'Fixture business','coffee',array('mime'=>'image/png','payload'=>'fixture'));
check($archive['format']==='dtr-wordpress-newsletter-v1'&&$archive['brand']==='Fixture business'&&$archive['topic']==='business_offers','legacy draft export identity');
check($archive['image']['position']==='below'&&!isset($archive['product'])&&!isset($archive['recipients'])&&!isset($archive['approved']),'export excludes prices, recipients and approvals');
$finished=array('id'=>'a2345678-1234-1234-1234-123456789012','start'=>1700000000,'state'=>'complete','total'=>5,'accepted'=>3,'failed'=>1,'skipped'=>1,'uncertain'=>0,'draft'=>array('subject'=>'Old newsletter','body'=>'Private body'),'pending'=>array('private@example.test'));
$history=DTR_Cloud_Signup::legacy_history(array_merge($finished,array('state'=>'queued','archive'=>array($finished))), 'Fixture business','coffee');
check(count($history['campaigns'])===1&&$history['campaigns'][0]['accepted']===3,'only finished campaigns exported');
check(!isset($history['campaigns'][0]['pending'])&&!isset($history['campaigns'][0]['draft']),'no queue or email body exported');
$withdrawals=array(array('email'=>'OLD@example.test','status'=>'unsubscribed','withdrawn'=>'1700000000','name'=>'Private','proof'=>'secret'),array('email'=>'blocked@example.test','status'=>'blocked','withdrawn'=>'0'));
$snapshot=DTR_Cloud_Signup::optout_archive($withdrawals,'Fixture business','coffee','https://cafe.example.test/',1700000010);
check($snapshot['format']==='dtr-wordpress-optouts-v1'&&count($snapshot['records'])===2&&$snapshot['records'][0]['email']==='old@example.test','private opt-out-only export');
check(!isset($snapshot['records'][0]['name'])&&!isset($snapshot['records'][0]['proof']),'no unnecessary subscriber fields');
check(DTR_Cloud_Signup::optout_archive(array(array('email'=>'active@example.test','status'=>'active','withdrawn'=>0)),'Fixture business','coffee','https://cafe.example.test/',1700000010)===null,'reject active records');
check(DTR_Cloud_Signup::optout_archive(array(array('email'=>'pending@example.test','status'=>'pending','withdrawn'=>1700000000)),'Fixture business','coffee','https://cafe.example.test/',1700000010)['records'][0]['status']==='unsubscribed','retain legacy withdrawal despite pending resubscription');
check(DTR_Cloud_Signup::optout_archive(array(),'Fixture business','coffee','https://cafe.example.test/',1700000010)['records']===array(),'empty snapshot permitted');
$pair=array('format'=>'dtr-checkout-v1','site'=>home_url('/','https'),'brand'=>'Fixture Cafe','signup'=>$link,'key'=>str_repeat('a',64));
check(DTR_Cloud_Signup::valid_pair($pair,$link)===$pair,'exact site pairing');
check(DTR_Cloud_Signup::valid_pair(array_merge($pair,array('site'=>'https://other.example.test/')),$link)===null,'reject mismatched site');
$settings=DTR_Cloud_Signup::sanitize($input);$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('pair_code'=>json_encode($pair),'direct'=>'1')));
check($settings['direct'],'explicit direct checkout setup');
render('classic_checkbox',null);check($classic_field[1]['required']===false&&$classic_field[2]===0,'classic checkbox optional and unchecked');
DTR_Cloud_Signup::block_checkbox();check($block_field['required']===false&&$block_field['location']==='order','block checkbox order only');
$fixture_order=new FixtureOrder();$orderstatus='processing';$checkout_posts=array();$scheduled=array();
$_POST=array();DTR_Cloud_Signup::classic_save($fixture_order,array());DTR_Cloud_Signup::queue_checkout(1);check(count($scheduled)===0,'unchecked checkout does not queue');
$_POST=array('dtr_cloud_newsletter_consent'=>'1','dtr_cloud_pair_stamp'=>hash('sha256',$pair['key']));DTR_Cloud_Signup::classic_save($fixture_order,array());
$orderstatus='pending';DTR_Cloud_Signup::queue_checkout(1);check(count($scheduled)===0,'unpaid checkout does not queue');
$orderstatus='processing';DTR_Cloud_Signup::queue_checkout(1);check(count($scheduled)===1,'paid consent queues');
DTR_Cloud_Signup::send_checkout(...$scheduled[0][1]);check(count($checkout_posts)===1,'signed confirmation submitted once');
$req=$checkout_posts[0];$body=json_decode($req[1]['body'],true);
check(array_keys($body)===array('site','email','consent')&&$body['consent']==='yes'&&strpos($req[0],'/checkout-signup/')!==false,'no order details in signed request');
check(hash_hmac('sha256',$req[1]['headers']['X-Studio-Timestamp'].'.'.$req[1]['body'],$pair['key'])===$req[1]['headers']['X-Studio-Signature'],'exact body HMAC');
DTR_Cloud_Signup::send_checkout(...$scheduled[0][1]);check(count($checkout_posts)===1,'no repeated attempt');
$fixture_order=new FixtureOrder();$fixture_order->update_meta_data('_wc_other/'.$block_field['id'],'1');DTR_Cloud_Signup::queue_checkout(2);check(count($scheduled)===2,'block order-specific consent queues');
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('preferences'=>'1')));
$pref=DTR_Cloud_Signup::preferences_html();check(strpos($pref,'/preferences/')!==false&&strpos($pref,'email=')===false,'optional private preferences recovery link');
$checkout=true;$received=false;check(DTR_Cloud_Signup::preferences_html()==='','preferences link not in active checkout');
$checkout=false;
$tag='dtrms-'.str_repeat('a',32);
check(DTR_Cloud_Signup::visit_tags(array('utm_campaign'=>$tag,'utm_source'=>'dtrms','utm_medium'=>'email'))===array($tag,'email'),'exact aggregate email tag');
check(DTR_Cloud_Signup::visit_tags(array('utm_campaign'=>$tag,'utm_source'=>'facebook','utm_medium'=>'social'))===array($tag,'facebook'),'exact social tag');
check(DTR_Cloud_Signup::visit_tags(array('utm_campaign'=>array($tag),'utm_source'=>'facebook','utm_medium'=>'social'))===null,'reject malformed tag');
check(DTR_Cloud_Signup::visit_tags(array('utm_campaign'=>$tag,'utm_source'=>'facebook','utm_medium'=>'email'))===null,'reject mixed attribution');
class VisitFixtureDB {
 public $prefix='wp_'; public $queries=array();
 function prepare($sql,...$args) {return array($sql,$args);}
 function query($sql){$this->queries[]=$sql;return 1;}
 function get_var($sql){$this->queries[]=$sql;return '12';}
}
$wpdb=new VisitFixtureDB();$visit_schema='1';
$settings['visits']=false;$logged_in=true;
check(!DTR_Cloud_Signup::visit_permission(),'visit reports separately off');
$settings['visits']=true;$settings['visit_start']='2026-11-01';
check(DTR_Cloud_Signup::visit_permission(),'authorised aggregate requests');
$vr=DTR_Cloud_Signup::visit_report(new FixtureRequest(array('tag'=>$tag,'source'=>'email','days'=>'7')));
check($vr->data['requests']===12&&$vr->data['previousRequests']===12,'complete periods');
$settings['visit_start']='2026-12-20';
$vr=DTR_Cloud_Signup::visit_report(new FixtureRequest(array('tag'=>$tag,'source'=>'email','days'=>'7')));
check($vr->data['requests']===null&&$vr->data['previousRequests']===null,'partial periods unknown');
$logged_in=false;$_SERVER['REQUEST_METHOD']='GET';$_GET=array('utm_campaign'=>$tag,'utm_source'=>'facebook','utm_medium'=>'social','email'=>'private@example.test');
$wpdb->queries=array();DTR_Cloud_Signup::record_visit();
check(count($wpdb->queries)===1&&strpos(json_encode($wpdb->queries),'private@example.test')===false&&strpos(json_encode($wpdb->queries),'ON DUPLICATE KEY UPDATE')!==false,'aggregate only, atomic increment');
$settings['visits']=false;DTR_Cloud_Signup::record_visit();check(count($wpdb->queries)===1,'disabled collection');
$elementor_active=true;$manage_options=true;$logged_in=true;
$footers=DTR_Cloud_Signup::footer_candidates();
check(count($footers)===1&&$footers[0]['id']===101&&$footers[0]['studio']&&$footer_query['post_status']==='publish'&&$footer_query['meta_value']==='footer','only editable published footer detected');
check(DTR_Cloud_Signup::inspect_footer_data(json_encode(array(array('widgetType'=>'form','settings'=>array('form_name'=>'Newsletter signup')))))['newsletter'],'detect possible existing signup');
check(!DTR_Cloud_Signup::inspect_footer_data('{broken')['inspected'],'invalid template never claimed inspected');
$settings=DTR_Cloud_Signup::sanitize($input);
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('footer_mode'=>'elementor')));
check($settings['elementor_footer']&&!$settings['footer'],'exclusive automatic placement');
reset_view();check(render('footer')==='','standard hook disabled in elementor mode');
check(strpos(render('elementor_footer'),$link)!==false&&render('elementor_footer')==='','automatic invitation on rendered Elementor footer once');
reset_view();check(strpos(DTR_Cloud_Signup::shortcode_html(),$link)!==false&&render('elementor_footer')==='','existing shortcode suppresses automatic invitation');
reset_view();$checkout=true;check(render('elementor_footer')==='','exclude checkout');$checkout=false;
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('footer_mode'=>'manual')));
reset_view();check(render('elementor_footer')===''&&render('footer')==='','manual mode disables automated placement');
$elementor_active=false;$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('footer_mode'=>'elementor')));
check(!$settings['elementor_footer'],'unavailable Elementor cannot enable placement');
$manage_options=false;
check(DTR_Cloud_Signup::footer_candidates()===array(),'no template inventory without admin permission');
$logged_in=false;$front_page=true;$checkout=false;$received=false;$enqueued=array();
$settings=DTR_Cloud_Signup::sanitize($input);
check(!DTR_Cloud_Signup::popup_eligible(),'popup disabled by default');
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('popup'=>'1')));
check($settings['popup']&&DTR_Cloud_Signup::popup_eligible(),'explicit confirmed homepage popup');
DTR_Cloud_Signup::popup_assets();check(count($enqueued)===2&&strpos($enqueued[0][1],'newsletter-popup.css')!==false&&strpos($enqueued[1][1],'newsletter-popup.js')!==false,'local popup assets only');
$popup=render('popup');check(strpos($popup,'<dialog')!==false&&strpos($popup,'Not now')!==false&&strpos($popup,$link)!==false&&strpos($popup,'<script')===false,'accessible local dialogue with verified signup link');
check(render('popup')==='','duplicate popup suppressed');
$checkout=true;check(!DTR_Cloud_Signup::popup_eligible(),'no checkout popup');$checkout=false;
$logged_in=true;check(!DTR_Cloud_Signup::popup_eligible(),'no logged-in popup');$logged_in=false;
$front_page=false;check(!DTR_Cloud_Signup::popup_eligible(),'homepage only');$front_page=true;
$preview=true;check(!DTR_Cloud_Signup::popup_eligible(),'no preview popup');$preview=false;
$settings=DTR_Cloud_Signup::sanitize(array_merge($input,array('link'=>'https://other.example.test/subscribe/'.str_repeat('b',64),'popup'=>'1')));
check(!$settings['popup'],'new signup destination resets popup');
$report_key=str_repeat('e',64);$settings=DTR_Cloud_Signup::sanitize(array('link'=>'','visits'=>'1','report_key'=>$report_key));
check($settings['report_key_hash']===hash('sha256',$report_key)&&strpos(json_encode($settings),$report_key)===false,'only standalone key digest saved');
$logged_in=false;$can_report=false;
$settings['visit_start']='2026-11-01';
$req=new FixtureRequest(array('tag'=>$tag,'source'=>'facebook','days'=>'7','_headers'=>array('x-dtr-report-key'=>$report_key)));
check(DTR_Cloud_Signup::standalone_visit_permission($req)&&!DTR_Cloud_Signup::visit_permission(),'separate key requires no Woo user');
$vr=DTR_Cloud_Signup::standalone_visit_report($req);check($vr instanceof FixtureResponse&&$vr->data['requests']===12,'standalone aggregate only');
check(!DTR_Cloud_Signup::standalone_visit_permission(new FixtureRequest(array('_headers'=>array('x-dtr-report-key'=>str_repeat('f',64))))),'wrong key denied');
$settings=DTR_Cloud_Signup::sanitize(array('link'=>'','visits'=>'1','revoke_report_key'=>'1'));
check(!DTR_Cloud_Signup::standalone_visit_permission($req),'revocation blocks immediately');
// Original plugin identity is evaluated against the administrator's saved
// workspace even on anonymous REST requests; only the dedicated digest is stored.
function get_current_user_id(){return 17;}
function user_can($id,$cap){return $id===17&&$cap==='manage_options'&&($GLOBALS['legacy_admin']??false);}
function get_user_meta($id,$key,$single){return $GLOBALS['legacy_workspace'];}
class DTR_Marketing_Studio { const META='fixture_workspace'; }
class DTRMS_Access { static function allowed(){return $GLOBALS['legacy_admin']??false;} }
class DTRMS_Newsletter {
 static function identity_status($workspace){return array('identityMatches'=>($workspace['brand']??'')==='Fixture Cafe','emailBrand'=>'Fixture Cafe');}
 static function table(){return 'fixture_newsletter';}
}
$legacy_admin=true;$manage_options=true;$legacy_workspace=array('brand'=>'Fixture Cafe','businessProfile'=>array('id'=>'coffee'));
$legacy_key=str_repeat('d',64);$legacy_pair=array('format'=>'dtr-optout-bridge-v1','site'=>home_url('/','https'),'brand'=>'Fixture Cafe','profile'=>'coffee','key'=>$legacy_key);
check(DTR_Cloud_Signup::optout_pair_for_admin(array_merge($legacy_pair,array('brand'=>'Other Cafe')))===null,'wrong legacy identity rejected');
$settings=DTR_Cloud_Signup::sanitize(array('link'=>'','optout_code'=>json_encode($legacy_pair)));
check($settings['optout_pair']['key_hash']===hash('sha256',$legacy_key)&&strpos(json_encode($settings),$legacy_key)===false,'only legacy key digest saved');
$legacy_request=new FixtureRequest(array('challenge'=>str_repeat('a',32),'_headers'=>array('x-dtr-optout-key'=>$legacy_key)));
check(DTR_Cloud_Signup::optout_permission($legacy_request),'dedicated old list key');
if(!defined('ARRAY_A'))define('ARRAY_A','ARRAY_A');
class LegacyFixtureDB { public $last_error=''; public $sql=''; function get_results($sql,$format){$this->sql=$sql;return $GLOBALS['withdrawals'];} }
$wpdb=new LegacyFixtureDB();
$legacy_response=DTR_Cloud_Signup::optout_report($legacy_request);
check($legacy_response instanceof FixtureResponse&&$legacy_response->data['challenge']===str_repeat('a',32)&&count($legacy_response->data['records'])===2,'complete challenge-bound private snapshot');
check($legacy_response->headers['Cache-Control']==='private, no-store, max-age=0'&&strpos($wpdb->sql,"WHERE status IN ('unsubscribed','blocked') OR withdrawn>0")!==false&&!isset($legacy_response->data['records'][0]['proof']),'no cache, opt-out-only query and fields');

check(!DTR_Cloud_Signup::optout_permission(new FixtureRequest(array('_headers'=>array('x-dtr-optout-key'=>$report_key)))),'report key cannot read legacy addresses');
$legacy_workspace['brand']='Other Cafe';check(!DTR_Cloud_Signup::optout_permission($legacy_request),'changed original business denied');$legacy_workspace['brand']='Fixture Cafe';
$legacy_admin=false;check(!DTR_Cloud_Signup::optout_permission($legacy_request),'revoked original admin denied');$legacy_admin=true;
$settings=DTR_Cloud_Signup::sanitize(array('link'=>'','revoke_optout_pair'=>'1'));check(!DTR_Cloud_Signup::optout_permission($legacy_request),'revocation blocks opt-outs');
echo "WordPress companion contract fixtures passed.\n";
