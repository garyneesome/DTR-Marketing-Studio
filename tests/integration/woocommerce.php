<?php
// Run by WP-CLI only on the disposable CI database. No gateway or mailer runs.
if (!defined('WP_CLI') || !WP_CLI || home_url() !== 'https://studio.test' || !defined('WP_HTTP_BLOCK_EXTERNAL') || !WP_HTTP_BLOCK_EXTERNAL) {
    throw new RuntimeException('The WooCommerce fixture requires the isolated Studio CI site.');
}
function dtrms_wc_check($ok, $label) { if (!$ok) throw new RuntimeException($label); }
dtrms_wc_check(class_exists('WooCommerce') && class_exists('DTRMS_Newsletter'), 'WooCommerce and Studio must be active.');
dtrms_wc_check(\Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled(), 'Expected WooCommerce order tables to be active.');
add_filter('pre_wp_mail', '__return_true', PHP_INT_MAX);
add_filter('pre_http_request', static function () { return new WP_Error('fixture_offline', 'No outbound HTTP in WooCommerce integration.'); }, PHP_INT_MAX);
wp_set_current_user((int) get_user_by('login', 'studioadmin')->ID);
update_option('dtrms_mail_enabled', true);
update_option('dtrms_mail_sales', true);
dtrms_wc_check(DTRMS_Newsletter::install_sales(), 'Newsletter sales table is missing.');
update_option('dtrms_mail_sales_ready', true);
$campaign = wp_generate_uuid4();
update_option(DTRMS_Newsletter::JOB, [
    'id' => wp_generate_uuid4(), 'state' => 'complete', 'start' => time() - 60, 'total' => 0,
    'accepted' => 0, 'failed' => 0, 'skipped' => 0, 'uncertain' => 0, 'draft' => ['subject' => 'CI fixture', 'topic' => 'music'],
    'archive' => [['id' => $campaign, 'sales' => true]],
], false);
$method = new ReflectionMethod(DTRMS_Newsletter::class, 'tag_links');
$method->setAccessible(true);
$tagged = $method->invoke(null, ['url' => home_url('/release/'), 'topic' => 'music'], $campaign, true);
parse_str((string) wp_parse_url($tagged['url'], PHP_URL_QUERY), $utm);
dtrms_wc_check(($utm['utm_campaign'] ?? '') === $campaign, 'Newsletter campaign tag is missing.');

$product = new WC_Product_Simple();
$product->set_name('Hidden CI course');
$product->set_catalog_visibility('hidden');
$product->set_sku('DTR-CI-OLD');
$product->set_regular_price('50.00');
$product->set_price('50.00');
$product->set_virtual(true);
$product->set_status('publish');
$product->set_stock_status('instock');
$product->save();
$native = DTRMS_Shop::row(wc_get_product($product->get_id()));
$lookup = DTRMS_Shop::search_args(['post_type' => 'product'], 'sku:DTR-CI-OLD');
dtrms_wc_check($lookup['post__in'] === [$product->get_id()] && $native['visibility'] === 'hidden' && $native['inStock'] && $native['link'], 'Hidden product is not available to authorised SKU selection.');
$product->set_stock_status('outofstock');
$product->save();
dtrms_wc_check(!DTRMS_Shop::row(wc_get_product($product->get_id()))['inStock'], 'Changed stock was not visible to Studio.');
$product->set_stock_status('onbackorder');$product->save();
$backorder=DTRMS_Shop::row(wc_get_product($product->get_id()));
dtrms_wc_check($backorder['stockStatus']==='onbackorder'&&!$backorder['promotionReady'],'Backordered product recommended as immediately sellable');
$product->set_stock_status('outofstock');$product->save();


// Exercise the real WooCommerce product query and dates without reading any order records.
$operator=get_current_user_id();
$dexOn='dtrms_dex_week_'.$operator.'_on';
$dexShop='dtrms_dex_week_'.$operator.'_shop_on';
$dexQueue='dtrms_dex_week_'.$operator.'_shop_queue';
$pickProduct=static function($name,$days,$visibility='visible'){
    $item=new WC_Product_Simple();
    $item->set_name($name);
    $item->set_status('publish');
    $item->set_stock_status('instock');
    $item->set_catalog_visibility($visibility);
    $item->set_date_created(time()-30*DAY_IN_SECONDS);
    $item->set_regular_price('30');
    $item->set_sale_price('20');
    $item->set_price('20');
    $item->set_date_on_sale_from(time()-HOUR_IN_SECONDS);
    $item->set_date_on_sale_to(time()+$days*DAY_IN_SECONDS);
    $item->save();
    return $item;
};
$saleHidden=$pickProduct('Hidden CI sale',1,'hidden');
$saleNext=$pickProduct('Next CI sale',2);
$saleLater=$pickProduct('Later CI sale',4);
update_option($dexOn,1,false);update_option($dexShop,1,false);delete_option($dexQueue);
DTRMS_Dex_Weekly::run($operator);
$suggested=DTRMS_Dex_Weekly::read($operator)['shop'];
dtrms_wc_check($suggested&&$suggested['productId']===$saleNext->get_id()&&$suggested['reason']==='sale'&&!isset($suggested['salePrice']),'Dex did not prioritise the nearest eligible WooCommerce sale.');
$saleNext->set_sale_price('19');$saleNext->set_price('19');$saleNext->save();
dtrms_wc_check(!DTRMS_Dex_Weekly::read($operator)['shop'],'Changed WooCommerce sale price left the old recommendation available.');
DTRMS_Dex_Weekly::run($operator);
dtrms_wc_check(!DTRMS_Dex_Weekly::read($operator)['shop'],'Changed recommendation unexpectedly rotated this week.');
$next=DTRMS_Dex_Weekly::read($operator);
dtrms_wc_check($next['shopReplacementKey']==='shop-'.$saleNext->get_id(),'The changed sale should allow an explicit replacement.');
$replaceShop=new ReflectionMethod(DTRMS_Dex_Weekly::class,'prepare_shop');
$replaceShop->setAccessible(true);
$replaceShop->invoke(null,$operator,current_datetime(),$next['shopReplacementKey']);
$suggested=DTRMS_Dex_Weekly::read($operator)['shop'];
dtrms_wc_check($suggested&&$suggested['productId']===$saleLater->get_id(),'Explicit replacement should choose the next eligible sale, not reselect the changed sale.');
foreach([$saleHidden,$saleNext,$saleLater] as $item)$item->delete(true);
$variable=new WC_Product_Variable();
$variable->set_name('CI T-shirt with options');
$variable->set_status('publish');
$attribute=new WC_Product_Attribute();
$attribute->set_name('Size');$attribute->set_options(['Small','Large']);$attribute->set_visible(true);$attribute->set_variation(true);
$variable->set_attributes([$attribute]);$parentId=$variable->save();
$variants=[];
foreach(['Small'=>'onbackorder','Large'=>'instock'] as $size=>$stock){
    $variation=new WC_Product_Variation();
    $variation->set_parent_id($parentId);
    $variation->set_attributes(['size'=>$size]);
    $variation->set_status('publish');
    $variation->set_regular_price('25');
    $variation->set_stock_status($stock);
    $variation->save();
    $variants[$size]=$variation;
}
WC_Product_Variable::sync($parentId);
delete_option($dexQueue);
DTRMS_Dex_Weekly::run($operator);
$suggested=DTRMS_Dex_Weekly::read($operator)['shop'];
dtrms_wc_check($suggested&&$suggested['productId']===$parentId&&$suggested['hasOptions']&&$suggested['reason']==='new'&&$suggested['link']===wc_get_product($parentId)->get_permalink(),'Dex did not recommend the parent listing when one purchasable option was in stock.');
$variants['Large']->set_stock_status('outofstock');$variants['Large']->save();
WC_Product_Variable::sync($parentId);
dtrms_wc_check(!DTRMS_Dex_Weekly::read($operator)['shop'],'Dex kept a variable recommendation with only backordered or sold-out options.');
foreach($variants as $variant)$variant->delete(true);
$variable->delete(true);
DTRMS_Dex_Weekly::delete_user($operator);
WP_CLI::success('Dex WooCommerce: most urgent eligible sale, changed price, variation stock and no automatic rotation passed.');

$report = new ReflectionMethod(DTRMS_Newsletter::class, 'sales_report');
$report->setAccessible(true);
$amount = static function ($expected, $label) use ($report, $campaign) {
    // Exact totals in the exported aggregate, independent of the order storage engine.
    $actual = $report->invoke(null)[$campaign][0] ?? '';
    dtrms_wc_check($actual === $expected, $label . ': ' . $actual);
};
$order = wc_create_order();
dtrms_wc_check($order instanceof WC_Order, 'Could not create the local fixture order.');
$order->set_billing_email('buyer@example.test');
$order->set_currency('GBP');
$order->add_product($product, 1);
$order->set_total('50.00');
// Simulate attribution captured on the order by checkout, not a real checkout request.
foreach (['source', 'medium', 'campaign'] as $key) {
    $order->update_meta_data('_wc_order_attribution_utm_' . $key, $utm['utm_' . $key]);
}
$order->save();
$amount('', 'Unpaid order counted');
$order->payment_complete();
$amount('1 paid · GBP 50.00', 'Attribution not recorded through WooCommerce payment hook');

$refund_args = ['order_id' => $order->get_id(), 'refund_payment' => false, 'restock_items' => false];
$partial = wc_create_refund(['amount' => 12.35] + $refund_args);
dtrms_wc_check($partial instanceof WC_Order_Refund, 'Could not create the partial fixture refund.');
$amount('1 paid · GBP 37.65', 'Partial refund was not subtracted');
$refund_id = $partial->get_id();
$partial->delete(true);
do_action('woocommerce_refund_deleted', $refund_id, $order->get_id());
$amount('1 paid · GBP 50.00', 'Deleting the partial refund did not restore the report total');
// This next refund represents a separate request, as in the WooCommerce admin.
wp_cache_flush();
$full = wc_create_refund(['amount' => 50] + $refund_args);
dtrms_wc_check($full instanceof WC_Order_Refund, 'Could not create the full fixture refund.');
$amount('', 'Fully refunded order remained in the report');
WP_CLI::success('WooCommerce HPOS: hidden SKU, payment hooks, partial/refund removal and full refund passed; no gateway or mail was used.');

// Real Checkout Fields registry and HPOS order storage; emulate Store API hook
// sequencing without a browser, cart session, gateway, or external mail.
$_SERVER['HTTPS'] = 'on';
$field_id = DTRMS_Newsletter::BLOCK_OPT_IN;
$fields = \Automattic\WooCommerce\Blocks\Package::container()->get(\Automattic\WooCommerce\Blocks\Domain\Services\CheckoutFields::class);
DTRMS_Newsletter::register_block_opt_in();
dtrms_wc_check(!$fields->is_field($field_id), 'Checkout Block opt-in must default to disabled.');
update_option('dtrms_mail_checkout_block', true);
update_option('dtrms_mail_enabled', false);
DTRMS_Newsletter::register_block_opt_in();
dtrms_wc_check(!$fields->is_field($field_id), 'Disabled newsletter must not offer Checkout Block opt-in.');
update_option('dtrms_mail_enabled', true);
$_SERVER['HTTPS'] = 'off';
DTRMS_Newsletter::register_block_opt_in();
dtrms_wc_check(!$fields->is_field($field_id), 'Checkout Block opt-in must not be offered on HTTP.');
$_SERVER['HTTPS'] = 'on';
dtrms_wc_check(has_action('woocommerce_init', [DTRMS_Newsletter::class, 'register_block_opt_in']) !== false, 'The signup is not wired to WooCommerce startup.');
DTRMS_Newsletter::register_block_opt_in();
$field = $fields->get_fields_for_location('order')[$field_id] ?? [];
dtrms_wc_check(($field['type'] ?? '') === 'checkbox' && ($field['required'] ?? null) === false && ($field['label'] ?? '') === DTRMS_Newsletter::CHECKOUT_CONSENT, 'Expected optional order-level checkbox with exact consent wording.');
dtrms_wc_check(!isset($fields->get_fields_for_location('contact')[$field_id]), 'Opt-in must not be stored as an account preference.');
dtrms_wc_check(DTRMS_Newsletter::install(), 'Signup table missing.');
$mail = [];
add_filter('pre_wp_mail', static function ($sent, $atts) use (&$mail) {
    if ($atts['subject'] === 'Confirm your Dark Trooper subscription') $mail[] = $atts;
    return true;
}, PHP_INT_MAX, 2);
$checkout = wc_create_order();
$checkout->set_billing_email('block-newsletter-ci@example.test');
$checkout->set_billing_first_name('Checkout tester');
$checkout->save();
global $wpdb;
$row = static function () use ($wpdb, $checkout) {
    $table = DTRMS_Newsletter::table();
    return $wpdb->get_row($wpdb->prepare("SELECT status, source, wording, topics, confirmed FROM $table WHERE email=%s", $checkout->get_billing_email()));
};
dtrms_wc_check($fields->get_field_from_object($field_id, wc_get_order($checkout->get_id())) === false, 'WooCommerce defaults must leave the checkbox unchecked.');
$fields->persist_field_for_order($field_id, true, $checkout, 'other', false);
$checkout->save();
dtrms_wc_check($fields->get_field_from_object($field_id, wc_get_order($checkout->get_id())) === true, 'Expected an earlier value to be saved on the test order.');
$update = static function ($method, $value = null, $route = '/wc/store/v1/checkout') use ($field_id, $checkout) {
    $request = new WP_REST_Request($method, $route);
    if ($value !== null) $request->set_param('additional_fields', [$field_id => $value]);
    do_action('woocommerce_store_api_checkout_update_order_from_request', $checkout, $request);
};
$processed = static function () use ($checkout) { do_action('woocommerce_store_api_checkout_order_processed', $checkout); };
foreach ([['POST', null], ['POST', false], ['POST', 'true'], ['PUT', true], ['POST', true, '/wc/store/v1/checkout/1']] as $attempt) {
    $update(...$attempt);
    $processed();
    dtrms_wc_check(!$mail && !$row(), 'An omitted, unchecked, draft-only or unrelated checkout update must not opt in.');
}
$update('POST', true);
dtrms_wc_check(!$mail && !$row(), 'Draft order update alone must not send a confirmation.');
do_action('woocommerce_store_api_checkout_order_processed', $order);
$processed();
dtrms_wc_check(!$mail && !$row(), 'A choice must not be carried over to another order.');
$update('POST', true);
update_option('dtrms_mail_checkout_block', false);
$processed();
dtrms_wc_check(!$mail && !$row(), 'A disabled option must not send a confirmation.');
update_option('dtrms_mail_checkout_block', true);
$update('POST', true);
$processed();
$pending = $row();
dtrms_wc_check($pending && $pending->status === 'pending' && (int) $pending->confirmed === 0 && $pending->source === 'checkout-block' && $pending->wording === $field['label'] && $pending->topics === implode(',', array_keys(DTRMS_Newsletter::TOPICS)), 'Explicit consent must be stored with its source and wording, pending confirmation.');
dtrms_wc_check(count($mail) === 1 && $mail[0]['to'] === $checkout->get_billing_email(), 'Expected one intercepted confirmation to the actual billing address.');
$processed();
$update('POST', true);
$processed();
$update('POST', false);
$processed();
dtrms_wc_check(count($mail) === 1 && $row()->status === 'pending', 'Retries must not duplicate confirmation or silently alter a subscription.');
WP_CLI::success('Checkout Blocks: optional order checkbox, explicit opt-in, and one intercepted double opt-in confirmation passed.');

// Verify the actual WooCommerce paid-date query in HPOS. Whole-shop totals
// are returned separately from campaign reports, with no customer/order rows.
$previousWorkspace=get_user_meta($operator,DTR_Marketing_Studio::META,true);
$fixtureOrders=[];
try{
    update_user_meta($operator,DTR_Marketing_Studio::META,['businessProfile'=>['id'=>'online'],'brand'=>'CI shop','sourceWebsite'=>home_url('/')]);
    dtrms_wc_check(DTRMS_Shop::report_access()&&DTRMS_Business_Scope::native_shop($operator,true),'Authorised local WooCommerce reporting denied');
    $now=current_datetime();
    $baseline=DTRMS_Shop::payment_summary(7,$now);
    dtrms_wc_check(is_array($baseline),'Actual WooCommerce order count query failed');
    foreach([[-2,'processing'],[-3,'completed'],[-10,'completed'],[-2,'pending'],[-2,'refunded'],[0,'completed']] as [$offset,$status]){
        $fixture=wc_create_order();$fixtureOrders[]=$fixture;
        $fixture->set_date_created($now->modify('-20 days')->getTimestamp());
        $fixture->set_status($status);
        $fixture->set_date_paid($now->modify($offset.' days')->setTime(12,0,0)->getTimestamp());
        $fixture->save();
    }
    $fresh=DTRMS_Shop::payment_summary(7,$now);
    dtrms_wc_check($fresh['paidOrders']===$baseline['paidOrders']+2&&$fresh['previousPaidOrders']===$baseline['previousPaidOrders']+1,'Actual paid-date or current status filtering incorrect');
    dtrms_wc_check(array_keys($fresh)===['days','from','to','previousFrom','previousTo','paidOrders','previousPaidOrders','timezone','checkedAt'],'Unexpected private fields in aggregate output');
    // Actual HPOS metadata filtering must never count whole-shop or email
    // orders as campaign-linked. Stored tags emulate Woo's existing checkout
    // attribution fields, not a live tracking script or payment.
    $testCampaign='ci-tracking-fixture';$tag=DTRMS_Shop::campaign_tag($operator,$testCampaign);
    dtrms_wc_check(preg_match('/^dtrms-[a-f0-9]{32}$/D',$tag)&&$tag!==DTRMS_Shop::campaign_tag($operator+1,$testCampaign),'Campaign tracking tags are not isolated');
    dtrms_wc_check(DTRMS_Shop::campaign_destination(home_url('/'))===home_url('/')&&DTRMS_Shop::campaign_destination('https://external.test/')===''&&DTRMS_Shop::campaign_destination(home_url('/').'?token=private')==='','Unsafe tracking destination accepted');
    foreach($fixtureOrders as $i=>$fixture){
        $platform=['facebook','instagram','tiktok','facebook','facebook','facebook'][$i];
        $fixture->update_meta_data('_wc_order_attribution_utm_campaign',$tag);
        $fixture->update_meta_data('_wc_order_attribution_utm_medium','social');
        $fixture->update_meta_data('_wc_order_attribution_utm_source',$platform);
        $fixture->save();
    }
    $unrelated=wc_create_order();$fixtureOrders[]=$unrelated;
    $unrelated->set_status('completed');$unrelated->set_date_paid($now->modify('-2 days')->getTimestamp());
    $unrelated->update_meta_data('_wc_order_attribution_utm_campaign',$tag);
    $unrelated->update_meta_data('_wc_order_attribution_utm_medium','email');
    $unrelated->update_meta_data('_wc_order_attribution_utm_source','facebook');
    $unrelated->save();
    $tagged=DTRMS_Shop::campaign_payment_summary($operator,$testCampaign,7,'all',$now);
    dtrms_wc_check($tagged&&$tagged['paidOrders']===2&&$tagged['previousPaidOrders']===1,'HPOS tag/medium filters counted an unrelated or non-paid order');
    $facebook=DTRMS_Shop::campaign_payment_summary($operator,$testCampaign,7,'facebook',$now);
    dtrms_wc_check($facebook&&$facebook['paidOrders']===1&&$facebook['previousPaidOrders']===0,'HPOS platform filtering incorrect');
    $missing=DTRMS_Shop::campaign_payment_summary($operator,'unrelated-campaign',7,'all',$now);
    dtrms_wc_check($missing&&$missing['paidOrders']===0&&$missing['previousPaidOrders']===0,'Another campaign inherited tracked orders');
    update_user_meta($operator,DTR_Marketing_Studio::META,['businessProfile'=>['id'=>'online'],'brand'=>'CI shop','sourceWebsite'=>home_url('/'),'campaigns'=>[
        ['id'=>$testCampaign,'businessType'=>'Online shop','businessBrand'=>'CI shop','link'=>home_url('/')],
        ['id'=>'unrelated-campaign','businessType'=>'Online shop','businessBrand'=>'CI shop','link'=>home_url('/')],
        ['id'=>'archived-campaign','businessType'=>'Online shop','businessBrand'=>'Other brand','link'=>home_url('/')],
        ['id'=>'external-campaign','businessType'=>'Online shop','businessBrand'=>'CI shop','link'=>'https://external.test/']
    ]]);
    $weekly=DTRMS_Shop::weekly_campaign_summary($operator,[$testCampaign,'unrelated-campaign','archived-campaign','external-campaign'],$now);
    dtrms_wc_check($weekly&&count($weekly['rows'])===4&&$weekly['rows'][0]['report']['paidOrders']===2&&$weekly['rows'][1]['report']['paidOrders']===0,'Weekly reports must return exact tagged counts for each current campaign');
    dtrms_wc_check($weekly['rows'][2]['report']===null&&$weekly['rows'][3]['report']===null,'Weekly reports exposed an archived or external campaign');
    dtrms_wc_check(DTRMS_Shop::weekly_campaign_summary($operator,[$testCampaign,$testCampaign],$now)===null&&DTRMS_Shop::weekly_campaign_summary($operator,array_fill(0,7,$testCampaign),$now)===null,'Weekly report bounds or duplicate check failed');


    update_user_meta($operator,DTR_Marketing_Studio::META,['businessProfile'=>['id'=>'online'],'brand'=>'Foreign shop','sourceWebsite'=>'https://different-store.test/']);
    dtrms_wc_check(!DTRMS_Business_Scope::native_shop($operator,true),'External business could read local shop reports');
    update_user_meta($operator,DTR_Marketing_Studio::META,[]);
    dtrms_wc_check(!DTRMS_Business_Scope::native_shop($operator,true),'Unconfigured legacy workspace could read local shop reports');
    $manager=wp_insert_user(['user_login'=>'ci-report-manager-'.wp_rand(10000,99999),'user_pass'=>wp_generate_password(),'role'=>DTRMS_Access::ROLE]);
    dtrms_wc_check(!is_wp_error($manager),'Could not create least-privilege reporting fixture');
    wp_set_current_user($manager);
    dtrms_wc_check(!DTRMS_Shop::report_access(),'Studio Manager inherited WooCommerce report access');
    $user=get_user_by('id',$manager);$user->add_cap('view_woocommerce_reports');
    wp_set_current_user(0);wp_set_current_user($manager);
    dtrms_wc_check(DTRMS_Shop::report_access(),'Explicit WooCommerce report permission not accepted');
    wp_set_current_user($operator);if(!function_exists('wp_delete_user'))require_once ABSPATH.'wp-admin/includes/user.php';wp_delete_user($manager);
}finally{
    wp_set_current_user($operator);
    foreach($fixtureOrders as $fixture)$fixture->delete(true);
    update_user_meta($operator,DTR_Marketing_Studio::META,wp_slash($previousWorkspace));
}
WP_CLI::success('WooCommerce shop-wide payment summaries: HPOS actual counts, equal dates, excluded statuses, scope and report permission passed.');
