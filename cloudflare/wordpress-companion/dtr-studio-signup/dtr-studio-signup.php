<?php
/**
 * Plugin Name: DTR Studio Newsletter Signup
 * Description: Connect the Cloudflare Marketing Studio newsletter form to a WordPress website and WooCommerce order confirmation, without importing customer details.
 * Version: 0.1.0
 * Requires PHP: 7.4
 * Requires at least: 6.4
 * Text Domain: dtr-studio-signup
 */
defined('ABSPATH') || exit;

final class DTR_Cloud_Signup {
    const OPTION = 'dtr_cloud_signup_settings';
    const PAGE = 'dtr-cloud-signup';
    private static $shown = false;

    public static function boot() {
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_init', array(__CLASS__, 'register'));
        add_action('init', array(__CLASS__, 'shortcode'));
        add_action('woocommerce_thankyou', array(__CLASS__, 'thankyou'), 30);
        add_action('wp_footer', array(__CLASS__, 'footer'), 5);
        add_action('before_woocommerce_init', array(__CLASS__, 'compatibility'));
    }

    public static function compatibility() {
        if (class_exists('Automattic\\WooCommerce\\Utilities\\FeaturesUtil')) {
            \Automattic\WooCommerce\Utilities\FeaturesUtil::declare_compatibility('custom_order_tables', __FILE__, true);
        }
    }

    // Store only a public HTTPS signup address; never accept query parameters,
    // user information, an order number or a private Studio/API address.
    public static function valid_link($value) {
        if (!is_string($value) || strlen($value) > 350) return '';
        $value = trim($value);
        if (!preg_match('~^https://[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?/subscribe/[a-f0-9]{64}$~D', $value)) return '';
        $parts = wp_parse_url($value);
        if (!$parts || empty($parts['host']) || strpos($parts['host'], '.') === false || !filter_var($parts['host'], FILTER_VALIDATE_DOMAIN, FILTER_FLAG_HOSTNAME) || filter_var($parts['host'], FILTER_VALIDATE_IP)) return '';
        return $value;
    }

    public static function settings() {
        $v = get_option(self::OPTION, array());
        $v = is_array($v) ? $v : array();
        return array(
            'link' => self::valid_link($v['link'] ?? ''),
            'label' => sanitize_text_field($v['label'] ?? 'Join our newsletter'),
            'checkout' => !empty($v['checkout']),
            'footer' => !empty($v['footer']),
            'confirmed' => !empty($v['confirmed'])
        );
    }

    public static function sanitize($input) {
        $input = is_array($input) ? $input : array();
        $raw = isset($input['link']) && is_string($input['link']) ? trim($input['link']) : '';
        $link = self::valid_link($raw);
        $label = sanitize_text_field(is_string($input['label'] ?? null) ? $input['label'] : '');
        if (!$link && $raw !== '') {
            add_settings_error(self::OPTION, 'invalid', 'Paste the exact HTTPS signup link from Cloudflare Studio. The previous settings were kept.');
            return self::settings();
        }
        $previous = self::settings();
        // A new destination is stored disabled until the administrator has
        // opened the saved form and explicitly confirmed the matching business.
        $confirmed = $link !== '' && $link === $previous['link'] && ($input['confirmed'] ?? '') === '1';
        if ($link && !$confirmed) add_settings_error(self::OPTION, 'verify', 'Open the signup form, check the business name, then tick the confirmation to display links.', 'warning');
        return array(
            'link' => $link, 'label' => $label !== '' ? wp_html_excerpt($label, 100, '') : 'Join our newsletter',
            'checkout' => $confirmed && ($input['checkout'] ?? '') === '1',
            'footer' => $confirmed && ($input['footer'] ?? '') === '1',
            'confirmed' => $confirmed
        );
    }

    public static function register() {
        register_setting(self::OPTION, self::OPTION, array('type' => 'array', 'sanitize_callback' => array(__CLASS__, 'sanitize'), 'default' => array(), 'show_in_rest' => false));
    }
    public static function menu() {
        add_options_page('Studio newsletter signup', 'Studio newsletter', 'manage_options', self::PAGE, array(__CLASS__, 'screen'));
    }
    public static function screen() {
        if (!current_user_can('manage_options')) return;
        $v = self::settings();
        $checkout = function_exists('wc_get_page_id') ? (int) wc_get_page_id('checkout') : 0;
        $checkout_title = $checkout > 0 ? get_the_title($checkout) : '';
        ?>
        <div class="wrap"><h1>Connect your newsletter</h1>
        <p>Three simple steps. No customer records, checkout fields, API keys or emails are copied into this plugin.</p>
        <?php settings_errors(self::OPTION); ?>
        <form action="options.php" method="post">
        <?php settings_fields(self::OPTION); ?>
        <h2>1. Connect your Studio signup form</h2>
        <p>In Cloudflare Studio, open Email marketing → Email delivery, enable public signup and copy its link.</p>
        <p><label for="dtr-cloud-link">Signup link</label><br><input id="dtr-cloud-link" name="<?php echo esc_attr(self::OPTION); ?>[link]" class="regular-text" type="url" maxlength="350" value="<?php echo esc_attr($v['link']); ?>" placeholder="https://newsletter.example.com/subscribe/…"></p>
        <?php if ($v['link']) : ?><p><a class="button" href="<?php echo esc_url($v['link']); ?>" target="_blank" rel="noopener noreferrer">Preview saved signup form</a></p><?php endif; ?>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[confirmed]" value="1" <?php checked($v['confirmed']); ?>> I checked that this signup page belongs to the correct business.</label></p>
        <h2>2. Choose where customers see it</h2>
        <p><?php echo $checkout_title ? 'WooCommerce checkout detected: <strong>' . esc_html($checkout_title) . '</strong>.' : 'No WooCommerce checkout page detected. Use the website options instead.'; ?></p>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[checkout]" value="1" <?php checked($v['checkout']); ?>> Invite customers to sign up after placing a successful WooCommerce order</label></p>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[footer]" value="1" <?php checked($v['footer']); ?>> Show a small newsletter invitation at the bottom of public pages (skip checkout)</label></p>
        <p>For a designed Elementor footer, leave automatic footer off and place <code>[dtr_cloud_newsletter]</code> in a Shortcode widget instead. No existing templates are modified.</p>
        <h2>3. Make it your own</h2>
        <p><label for="dtr-cloud-label">Link wording</label><br><input id="dtr-cloud-label" name="<?php echo esc_attr(self::OPTION); ?>[label]" class="regular-text" maxlength="100" value="<?php echo esc_attr($v['label']); ?>"></p>
        <?php submit_button('Save newsletter setup'); ?>
        </form><p>Customers choose their own interests and confirm by email on the Studio signup page. A purchase does not subscribe anybody. Test the footer and an order on staging before enabling on a live store.</p></div>
        <?php
    }

    private static function render() {
        $v = self::settings();
        if (!$v['link'] || !$v['confirmed']) return '';
        return '<aside class="dtr-cloud-newsletter" aria-label="Newsletter" style="box-sizing:border-box;max-width:38rem;margin:1rem auto;padding:1rem;text-align:center;border:1px solid currentColor;border-radius:.75rem"><p style="margin:0 0 .65rem">Choose the updates you want to receive. Unsubscribe at any time.</p><a class="button dtr-cloud-newsletter-link" href="' . esc_url($v['link']) . '" referrerpolicy="no-referrer" rel="noreferrer noopener" style="display:inline-block;padding:.65rem 1rem;font-weight:600;max-width:100%;overflow-wrap:anywhere">' . esc_html($v['label'] ?: 'Join our newsletter') . '</a></aside>';
    }
    private static function once() {
        if (self::$shown) return '';
        $html = self::render();
        if ($html) self::$shown = true;
        return $html;
    }
    public static function shortcode() { add_shortcode('dtr_cloud_newsletter', array(__CLASS__, 'shortcode_html')); }
    public static function shortcode_html() {
        if (is_admin() || (function_exists('is_checkout') && is_checkout() && !(function_exists('is_order_received_page') && is_order_received_page()))) return '';
        return self::once();
    }
    public static function thankyou($order_id) {
        if (!self::settings()['checkout'] || !function_exists('is_order_received_page') || !is_order_received_page() || !function_exists('wc_get_order')) return;
        $order = wc_get_order($order_id);
        if (!$order || !$order->has_status(array('processing', 'completed', 'on-hold'))) return;
        // No customer details are read, and no order data is passed to Studio.
        echo self::once();
    }
    public static function footer() {
        if (!self::settings()['footer'] || is_admin() || is_feed() || is_404() || (function_exists('is_checkout') && is_checkout()) || (function_exists('is_order_received_page') && is_order_received_page())) return;
        echo self::once();
    }
}
DTR_Cloud_Signup::boot();
