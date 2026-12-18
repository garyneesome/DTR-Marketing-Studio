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
