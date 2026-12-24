<?php
/**
 * Plugin Name: DTR Studio Newsletter Signup
 * Description: Connect the Cloudflare Marketing Studio newsletter form to a WordPress website and WooCommerce order confirmation, with optional confirmed checkout consent.
 * Version: 0.13.0
 * Requires PHP: 7.4
 * Requires at least: 6.4
 * Text Domain: dtr-studio-signup
 */
defined('ABSPATH') || exit;

final class DTR_Cloud_Signup {
    const OPTION = 'dtr_cloud_signup_settings';
    const PAGE = 'dtr-cloud-signup';
    private static $shown = false;
    private static $popup_shown = false;

    public static function boot() {
        add_action('admin_menu', array(__CLASS__, 'menu'));
        add_action('admin_post_dtr_cloud_export_optouts', array(__CLASS__, 'export_optouts'));
        add_action('admin_post_dtr_cloud_export_history', array(__CLASS__, 'export_history'));
        add_action('admin_post_dtr_cloud_export_draft', array(__CLASS__, 'export_draft'));
        add_action('rest_api_init', array(__CLASS__, 'report_route'));
        add_action('admin_init', array(__CLASS__, 'register'));
        add_action('admin_init', array(__CLASS__, 'install_visits'));
        add_action('template_redirect', array(__CLASS__, 'record_visit'), 99);
        add_action('dtr_cloud_visit_cleanup', array(__CLASS__, 'cleanup_visits'));
        add_action('init', array(__CLASS__, 'shortcode'));
        add_action('woocommerce_after_checkout_billing_form', array(__CLASS__, 'classic_checkbox'));
        add_action('woocommerce_checkout_create_order', array(__CLASS__, 'classic_save'), 10, 2);
        add_action('woocommerce_init', array(__CLASS__, 'block_checkbox'));
        add_action('woocommerce_payment_complete', array(__CLASS__, 'queue_checkout'));
        add_action('woocommerce_order_status_processing', array(__CLASS__, 'queue_checkout'));
        add_action('woocommerce_order_status_completed', array(__CLASS__, 'queue_checkout'));
        add_action('dtr_cloud_checkout_submit', array(__CLASS__, 'send_checkout'), 10, 2);
        add_action('woocommerce_thankyou', array(__CLASS__, 'thankyou'), 30);
        add_action('woocommerce_account_dashboard', array(__CLASS__, 'account_preferences'));
        add_action('wp_footer', array(__CLASS__, 'footer'), 5);
        add_action('wp_enqueue_scripts', array(__CLASS__, 'popup_assets'));
        add_action('wp_footer', array(__CLASS__, 'popup'), 8);
        add_action('elementor/theme/after_do_footer', array(__CLASS__, 'elementor_footer'), 10);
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
            'elementor_footer' => !empty($v['elementor_footer']),
            'popup' => !empty($v['popup']),
            'confirmed' => !empty($v['confirmed']),
            'reports' => !empty($v['reports']),
            'visits' => !empty($v['visits']),
            'report_key_hash' => is_string($v['report_key_hash']??null)&&preg_match('/^[a-f0-9]{64}$/D',$v['report_key_hash'])?$v['report_key_hash']:'',
            'optout_pair' => is_array($v['optout_pair']??null)?$v['optout_pair']:array(),
            'visit_start' => is_string($v['visit_start'] ?? null) && preg_match('/^\d{4}-\d{2}-\d{2}$/D',$v['visit_start']) ? $v['visit_start'] : '',
            'pair' => self::valid_pair($v['pair'] ?? null, self::valid_link($v['link'] ?? '')),
            'direct' => !empty($v['direct']),
            'preferences' => !empty($v['preferences'])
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
        $report_hash=$previous['report_key_hash'];
        $report_key=is_string($input['report_key']??null)?trim($input['report_key']):'';
        if (($input['revoke_report_key']??'')==='1') $report_hash='';
        elseif ($report_key!=='') {if(preg_match('/^[a-f0-9]{64}$/D',$report_key)) $report_hash=hash('sha256',$report_key);else add_settings_error(self::OPTION,'report_key_invalid','Reporting key was not valid; previous key retained.');}
        $optout_pair=$previous['optout_pair'];
        $legacy_code=is_string($input['optout_code']??null)?trim($input['optout_code']):'';
        if (($input['revoke_optout_pair']??'')==='1') $optout_pair=array();
        elseif($legacy_code!==''){
            $candidate=self::optout_pair_for_admin(json_decode($legacy_code,true));
            if($candidate)$optout_pair=$candidate;else add_settings_error(self::OPTION,'optout_pair_invalid','Opt-out pairing did not match this exact original mailing list. Previous key retained.');
        }
        // A new destination is stored disabled until the administrator has
        // opened the saved form and explicitly confirmed the matching business.
        $pair = $previous['link'] === $link ? $previous['pair'] : null;
        $code = is_string($input['pair_code'] ?? null) ? trim($input['pair_code']) : '';
        if ($code !== '') {
            $pair = self::valid_pair(json_decode($code,true),$link);
            if (!$pair) add_settings_error(self::OPTION,'pair_invalid','Checkout code did not match the saved signup link and this HTTPS site.');
        }
        $confirmed = $link !== '' && $link === $previous['link'] && ($input['confirmed'] ?? '') === '1';
        if ($link && !$confirmed) add_settings_error(self::OPTION, 'verify', 'Open the signup form, check the business name, then tick the confirmation to display links.', 'warning');
        return array(
            'link' => $link, 'label' => $label !== '' ? wp_html_excerpt($label, 100, '') : 'Join our newsletter',
            'checkout' => $confirmed && ($input['checkout'] ?? '') === '1',
            'footer' => $confirmed && (($input['footer_mode'] ?? '') === 'standard' || !isset($input['footer_mode']) && ($input['footer'] ?? '') === '1'),
            'elementor_footer' => $confirmed && ($input['footer_mode'] ?? '') === 'elementor' && self::elementor_available(),
            'popup' => $confirmed && ($input['popup'] ?? '') === '1',
            'confirmed' => $confirmed,
            'reports' => ($input['reports'] ?? '') === '1',
            'visits' => ($input['visits'] ?? '') === '1',
            'report_key_hash' => $report_hash,
            'optout_pair' => $optout_pair,
            'visit_start' => ($input['visits'] ?? '') === '1' ? ($previous['visits'] && $previous['visit_start'] ? $previous['visit_start'] : current_datetime()->format('Y-m-d')) : '',
            'pair' => $pair, 'direct' => $confirmed && $pair && ($input['direct'] ?? '') === '1',
            'preferences' => $confirmed && ($input['preferences'] ?? '') === '1'
        );
    }

    public static function register() {
        register_setting(self::OPTION, self::OPTION, array('type' => 'array', 'sanitize_callback' => array(__CLASS__, 'sanitize'), 'default' => array(), 'show_in_rest' => false));
    }
    public static function menu() {
        add_options_page('Studio newsletter signup', 'Studio newsletter', 'manage_options', self::PAGE, array(__CLASS__, 'screen'));
    }
    public static function elementor_available() {
        return function_exists('elementor_theme_do_location') && post_type_exists('elementor_library');
    }

    // Limit inspection to editable, published footer templates. A template is
    // a candidate, not proof that its display conditions match every page.
    public static function inspect_footer_data($data) {
        if (!is_string($data) || strlen($data)>1000000) return array('studio'=>false,'newsletter'=>false,'inspected'=>false);
        $decoded=json_decode($data,true,64);
        if (!is_array($decoded)) return array('studio'=>false,'newsletter'=>false,'inspected'=>false);
        $studio=false;$newsletter=false;$count=0;$stack=$decoded;
        while ($stack && $count<2000) {
            $node=array_pop($stack);$count++;
            if (!is_array($node)) continue;
            if (is_string($node['settings']['shortcode']??null) && preg_match('/\[dtr_cloud_newsletter(?:\s[^\]]*)?\]/i',$node['settings']['shortcode'])) $studio=true;
            if (($node['widgetType']??'')==='form') {
                $settings=$node['settings']??array();
                foreach (array('form_name','button_text','form_id') as $key) if (is_string($settings[$key]??null) && preg_match('/newsletter|subscribe|mailing list/i',$settings[$key])) $newsletter=true;
            }
            if (is_array($node['elements']??null)) foreach ($node['elements'] as $child) {$stack[]=$child;if (count($stack)>2000)return array('studio'=>$studio,'newsletter'=>$newsletter,'inspected'=>false);}
        }
        return array('studio'=>$studio,'newsletter'=>$newsletter,'inspected'=>!$stack);
    }
    public static function footer_candidates() {
        if (!self::elementor_available() || !current_user_can('manage_options')) return array();
        $ids=get_posts(array('post_type'=>'elementor_library','post_status'=>'publish','posts_per_page'=>20,'fields'=>'ids','no_found_rows'=>true,'meta_key'=>'_elementor_template_type','meta_value'=>'footer','orderby'=>'ID','order'=>'DESC'));
        $rows=array();
        foreach ($ids as $id) {
            if (!current_user_can('edit_post',$id)) continue;
            $info=self::inspect_footer_data(get_post_meta($id,'_elementor_data',true));
            $rows[]=array_merge($info,array('id'=>(int)$id,'title'=>get_the_title($id)));
        }
        return $rows;
    }

    public static function screen() {
        if (!current_user_can('manage_options')) return;
        $v = self::settings();
        $checkout = function_exists('wc_get_page_id') ? (int) wc_get_page_id('checkout') : 0;
        $checkout_title = $checkout > 0 ? get_the_title($checkout) : '';
        $elementor=self::elementor_available();$footers=self::footer_candidates();
        $review_footer=empty($footers);foreach($footers as $item) if (!$item['inspected']||$item['studio']||$item['newsletter']) $review_footer=true;
        ?>
        <div class="wrap"><h1>Connect your newsletter</h1>
        <p>Start with the signup link. Direct checkout signup is optional and sends only the consenting customer’s email address to the paired Studio.</p>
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
        <fieldset style="background:#fff;border:1px solid #c3c4c7;padding:16px;max-width:720px"><legend><strong>Website footer setup</strong></legend>
        <?php if ($elementor) : ?>
        <p><strong>Elementor Theme Builder detected.</strong> <?php echo count($footers) ? esc_html(count($footers).' editable published footer template(s) found.') : 'No editable published footer template was found. Check Theme Builder display conditions.'; ?></p>
        <?php if ($footers) : ?><ul><?php foreach ($footers as $item) : ?>
        <li><strong><?php echo esc_html($item['title'] ?: 'Untitled footer'); ?></strong> · <?php echo !$item['inspected'] ? 'Review manually' : ($item['studio'] ? 'Studio shortcode found' : ($item['newsletter'] ? 'Possible existing newsletter form — review first' : 'No Studio shortcode detected')); ?> <a href="<?php echo esc_url(admin_url('post.php?post='.$item['id'].'&action=elementor')); ?>">Open in Elementor</a></li>
        <?php endforeach; ?></ul><?php endif; ?>
        <p><strong>Suggested option:</strong> <?php echo $review_footer ? 'Manual placement. Review the possible existing signup or the template conditions first.' : 'Automatic Elementor footer placement. Preview the result before going live.'; ?></p><p>Templates may have different display conditions. Review the actual website footer before enabling an automatic invitation.</p>
        <p><label><input type="radio" name="<?php echo esc_attr(self::OPTION); ?>[footer_mode]" value="elementor" <?php checked($v['elementor_footer']); ?>> Automatically show the invitation immediately after an Elementor-rendered footer (no template edits)</label></p>
        <?php else : ?><p>Elementor Theme Builder was not detected. Use the standard website footer or manual shortcode.</p><?php endif; ?>
        <p><label><input type="radio" name="<?php echo esc_attr(self::OPTION); ?>[footer_mode]" value="standard" <?php checked($v['footer']&&!$v['elementor_footer']); ?>> Show a small invitation at the bottom of public pages</label></p>
        <p><label><input type="radio" name="<?php echo esc_attr(self::OPTION); ?>[footer_mode]" value="manual" <?php checked(!$v['footer']&&!$v['elementor_footer'] || !$elementor&&$v['elementor_footer']); ?>> Manual placement / no automatic invitation</label></p>
        <p>For a designed footer, choose manual placement and paste <code>[dtr_cloud_newsletter]</code> into an Elementor Shortcode widget. Existing templates are never edited automatically. The same Studio invitation is shown only once per page where possible. Preview desktop and mobile pages, then disable the option if the layout does not fit.</p></fieldset>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[popup]" value="1" <?php checked($v['popup']); ?>> Optional homepage newsletter invitation (once per browser tab)</label></p>
        <p>A small invitation appears after 12 seconds only for logged-out visitors on the secure homepage. It never interrupts form entry, checkout or another open dialog. It uses tab session storage to remember that it was shown, not tracking cookies; review your site privacy and caching settings before enabling.</p>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[preferences]" value="1" <?php checked($v['preferences']); ?>> Offer customers a Manage email preferences link in My Account and in the newsletter invitation.</label></p>
        <p>For Elementor use <code>[dtr_cloud_preferences]</code> separately if you prefer. No customer email is sent to Studio until the customer enters it and asks for a private link.</p>
        <h2>3. Optional direct checkout signup</h2>
        <p>In Studio, choose Email marketing → Checkout signup. Generate a private pairing code for this website. Paste it below, review the business identity and enable the optional unchecked box. No email is sent unless a paid order has explicitly opted in; subscription still requires email confirmation.</p>
        <p><label>Private pairing code<br><textarea name="<?php echo esc_attr(self::OPTION); ?>[pair_code]" rows="3" class="large-text" maxlength="1800" autocomplete="off" placeholder="Paste a new code only"></textarea></label></p>
        <?php if ($v['pair']) : ?><p>Paired business: <strong><?php echo esc_html($v['pair']['brand']); ?></strong></p><?php endif; ?>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[direct]" value="1" <?php checked($v['direct']); ?>> Enable the optional newsletter box at checkout. I have checked the business, privacy notice and consent wording.</label></p>
        <p>Classic checkout and the WooCommerce Checkout Block (where additional checkout fields are available). Unsupported checkout layouts retain the after-order invitation. Never require the newsletter box to place an order.</p>
        <h2>4. Optional campaign reports</h2>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[reports]" value="1" <?php checked($v['reports']); ?>> Allow authorised WooCommerce reporting accounts to read aggregate Studio campaign order counts</label></p>
        <p>Requires WooCommerce Order Attribution and high-performance order storage. The endpoint returns counts only, not order IDs, values, emails or other customer details. Keep it off until your consent and shop settings have been reviewed. It works independently of newsletter signup.</p>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[visits]" value="1" <?php checked($v['visits']); ?>> Count tagged public campaign page requests</label></p>
        <p>Optional and separate from order attribution. Records only day, campaign tag, channel and aggregate request count; no customer identity, IP address, cookie or browser identifier is stored by this feature. Review your privacy notice and caching configuration before enabling. Cache hits may bypass WordPress; reloads and automated link scanners may be counted. Results are not unique visitors.</p>
        <h3>Website-only reporting (no WooCommerce required)</h3><p>In Cloudflare Studio, open Website response and generate a private reporting key for this exact site. Paste it below and save. The key only authorises aggregate campaign page request counts, not WordPress administration or customer records.</p><p><label>Private website reporting key<br><input type="password" name="<?php echo esc_attr(self::OPTION); ?>[report_key]" maxlength="64" autocomplete="new-password" placeholder="Paste a new key only"></label></p><p><?php echo $v['report_key_hash']?'A reporting key is saved; its value is hidden.':'No website-only reporting key configured.'; ?></p><p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[revoke_report_key]" value="1"> Revoke the previous website reporting key</label></p><p>Keep the key private. Only enable counts above after reviewing your privacy notice and website cache.</p><h2>5. Make it your own</h2>
        <p><label for="dtr-cloud-label">Link wording</label><br><input id="dtr-cloud-label" name="<?php echo esc_attr(self::OPTION); ?>[label]" class="regular-text" maxlength="100" value="<?php echo esc_attr($v['label']); ?>"></p>
        <?php if(class_exists('DTRMS_Newsletter')&&class_exists('DTR_Marketing_Studio')): ?>
        <h3>Legacy opt-out connection</h3><p>After migrating the original subscriber list, generate a dedicated private pairing in Cloudflare Studio. It permits reading only historical unsubscribes and blocked addresses from this exact original business. Keep the original plugin and unsubscribe pages working. No subscriber is activated and no email is sent.</p>
        <p><label>Private opt-out pairing code<br><textarea class="large-text" rows="3" name="<?php echo esc_attr(self::OPTION); ?>[optout_code]" maxlength="1800" autocomplete="off" placeholder="Paste a new opt-out code only"></textarea></label></p>
        <p><?php echo !empty($v['optout_pair']['key_hash'])?'An opt-out key is saved; its value is hidden.':'No opt-out pairing saved.'; ?></p>
        <p><label><input type="checkbox" name="<?php echo esc_attr(self::OPTION); ?>[revoke_optout_pair]" value="1"> Revoke legacy opt-out pairing</label></p>
        <?php endif; ?>
        <?php submit_button('Save newsletter setup'); ?>
        </form>
        <h2>Move an existing WordPress newsletter draft</h2>
        <p>Download your own saved Marketing Studio email and artwork as a private review-only JSON file. Subscriber lists are exported separately in the original newsletter desk. No recipients, approval history, delivery keys or queue entries are included.</p>
        <?php if (class_exists('DTRMS_Newsletter') && class_exists('DTR_Marketing_Studio')) : ?>
        <p><a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=dtr_cloud_export_draft'),'dtr-cloud-export-draft')); ?>">Download saved WordPress email</a></p>
        <p><a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=dtr_cloud_export_history'),'dtr-cloud-export-history')); ?>">Download completed campaign history</a></p>
        <p>Historical aggregate mailer counts only, not inbox delivery or recipient details. Active queues are excluded.</p>
        <p><a class="button" href="<?php echo esc_url(wp_nonce_url(admin_url('admin-post.php?action=dtr_cloud_export_optouts'),'dtr-cloud-export-optouts')); ?>">Download latest opt-out snapshot</a></p>
        <p>After initial subscriber migration, use this private file to reconcile late withdrawals without transferring the entire subscriber list. Historical withdrawals remain blocked even if someone later signs up again in WordPress. Old WordPress unsubscribe links must remain available. Import within 30 minutes, or use the separately paired opt-out connection. No sending is performed here; Cloudflare Studio controls optional automatic checks.</p>
        <?php else : ?><p>No original Marketing Studio newsletter plugin detected.</p><?php endif; ?>
        <p>Customers choose their own interests and confirm by email on the Studio signup page. A purchase does not subscribe anybody. Test the footer and an order on staging before enabling on a live store.</p></div>
        <?php
    }

    public static function legacy_archive($draft, $brand, $profile, $image = null) {
        if (!is_array($draft) || empty($draft['subject']) || empty($draft['body'])) return null;
        $parts = array();
        foreach (is_array($draft['sections'] ?? null) ? $draft['sections'] : array() as $part) {
            if (!is_array($part)) continue;
            $parts[] = array('title'=>(string)($part['subject']??''),'text'=>(string)($part['body']??''),'link'=>(string)($part['url']??''),'topic'=>(string)($part['topic']??''));
        }
        return array('format'=>'dtr-wordpress-newsletter-v1','brand'=>$brand,'profile'=>$profile,
            'subject'=>(string)$draft['subject'],'body'=>(string)$draft['body'],'link'=>(string)($draft['url']??''),'topic'=>(string)($draft['topic']??''),
            'personalised'=>!empty($draft['personalised']),'sections'=>$parts,
            'image'=>$image&&is_string($image['payload']??null)&&in_array($image['mime']??'',array('image/png','image/jpeg'),true)?array('data'=>'data:'.$image['mime'].';base64,'.$image['payload'],'alt'=>(string)($draft['image']['alt']??''),'position'=>($draft['image']['position']??'')==='below'?'below':'above'):null);
    }

    public static function export_draft() {
        if (!current_user_can('manage_options') || !class_exists('DTRMS_Newsletter') || !class_exists('DTR_Marketing_Studio') || !class_exists('DTRMS_Media') || !class_exists('DTRMS_Access') || !DTRMS_Access::allowed()) wp_die('Newsletter export is unavailable.', '', array('response'=>403));
        check_admin_referer('dtr-cloud-export-draft');
        $uid=get_current_user_id();$workspace=get_user_meta($uid,DTR_Marketing_Studio::META,true);
        $identity=DTRMS_Newsletter::identity_status(is_array($workspace)?$workspace:array());
        if (empty($identity['identityMatches']) || empty($identity['emailBrand'])) wp_die('Return to the matching mailing-list business before exporting.', '', array('response'=>409));
        $draft=get_user_meta($uid,'_dtrms_newsletter_draft_'.get_current_blog_id(),true);
        $id=$draft['image']['id']??'';$image=$id&&preg_match('/^[a-f0-9]{64}$/D',$id)?DTRMS_Media::read_for($uid,$id):null;
        if ($id&&!$image) wp_die('The original artwork is missing. Review the draft before exporting.', '', array('response'=>409));
        $archive=self::legacy_archive($draft,$identity['emailBrand'],$workspace['businessProfile']['id']??'dtr',$image);
        if (!$archive) wp_die('No saved email is available.');
        nocache_headers();header('Content-Disposition: attachment; filename="dtr-wordpress-newsletter.json"');wp_send_json($archive);
    }

    public static function legacy_history($job,$brand,$profile) {
        if (!is_array($job)) return null;
        $rows=array();$seen=array();
        $items=array_merge(array($job),array_slice(is_array($job['archive']??null)?$job['archive']:array(),0,29));
        foreach($items as $item) {
            if(!is_array($item)||!is_string($item['id']??null)||!preg_match('/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/iD',$item['id'])||isset($seen[strtolower($item['id'])])||!in_array($item['state']??'',array('complete','cancelled'),true)||!is_int($item['start']??null)||$item['start']<1||$item['start']>time())continue;
            $row=array('id'=>strtolower($item['id']),'start'=>$item['start'],'state'=>$item['state'],'subject'=>wp_html_excerpt(sanitize_text_field($item['draft']['subject']??$item['subject']??''),180,''));
            foreach(array('total','accepted','failed','skipped','uncertain') as $k){
                if(!is_int($item[$k]??null)||$item[$k]<0||$item[$k]>500)continue 2;
                $row[$k]=$item[$k];
            }
            if($row['accepted']+$row['failed']+$row['skipped']+$row['uncertain']>$row['total'])continue;
            $seen[$row['id']]=true;$rows[]=$row;
        }
        return $rows?array('format'=>'dtr-wordpress-newsletter-history-v1','brand'=>$brand,'profile'=>$profile,'campaigns'=>$rows):null;
    }
    public static function export_history(){
        if(!current_user_can('manage_options')||!class_exists('DTRMS_Newsletter')||!class_exists('DTR_Marketing_Studio')||!class_exists('DTRMS_Access')||!DTRMS_Access::allowed())wp_die('Newsletter history export is unavailable.','',array('response'=>403));
        check_admin_referer('dtr-cloud-export-history');
        $workspace=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        $identity=DTRMS_Newsletter::identity_status(is_array($workspace)?$workspace:array());
        if(empty($identity['identityMatches'])||empty($identity['emailBrand']))wp_die('Return to the matching mailing-list business before exporting.','',array('response'=>409));
        $archive=self::legacy_history(get_option(DTRMS_Newsletter::JOB,array()),$identity['emailBrand'],$workspace['businessProfile']['id']??'dtr');
        if(!$archive)wp_die('No completed or cancelled campaigns are available.');
        nocache_headers();header('Content-Disposition: attachment; filename="dtr-wordpress-newsletter-history.json"');wp_send_json($archive);
    }

    public static function optout_archive($rows,$brand,$profile,$site,$at){
        if(!is_array($rows)||count($rows)>5000||!is_int($at)||$at<1||!is_string($site)||strlen($site)>350)return null;
        $url=wp_parse_url($site);
        if(!$url||($url['scheme']??'')!=='https'||empty($url['host'])||strpos($url['host'],'.')===false||isset($url['user'])||isset($url['pass'])||isset($url['query'])||isset($url['fragment']))return null;
        $records=array();$seen=array();
        foreach($rows as $r){
            $email=strtolower(trim((string)($r['email']??'')));$status=$r['status']??'';$withdrawn=$r['withdrawn']??null;
            if(!filter_var($email,FILTER_VALIDATE_EMAIL)||isset($seen[$email])||!is_numeric($withdrawn)||!preg_match('/^\d+$/D',(string)$withdrawn)||(int)$withdrawn>$at)return null;
            if(!in_array($status,array('blocked','unsubscribed'),true)){
                if(!in_array($status,array('active','pending'),true)||(int)$withdrawn===0)return null;
                // The legacy plugin retains withdrawal timestamps even after a new signup.
                // Never let later WordPress signups reactivate a migrated withdrawal.
                $status='unsubscribed';
            }
            $seen[$email]=true;$records[]=array('email'=>$email,'status'=>$status,'withdrawn'=>(int)$withdrawn);
        }
        return array('format'=>'dtr-wordpress-optouts-v1','brand'=>$brand,'profile'=>$profile,'source'=>$site,'exportedAt'=>$at,'records'=>$records);
    }
    // The dedicated key is unrelated to reporting and checkout credentials.
    // Confirm the original list while an authorised administrator is signed in.
    public static function optout_pair_for_admin($code){
        if(!current_user_can('manage_options')||!is_ssl()||!is_array($code)||($code['format']??'')!=='dtr-optout-bridge-v1'||($code['site']??'')!==home_url('/','https')||!class_exists('DTRMS_Newsletter')||!class_exists('DTR_Marketing_Studio')||!class_exists('DTRMS_Access')||!DTRMS_Access::allowed())return null;
        $uid=get_current_user_id();$workspace=get_user_meta($uid,DTR_Marketing_Studio::META,true);$workspace=is_array($workspace)?$workspace:array();
        $identity=DTRMS_Newsletter::identity_status($workspace);$brand=$identity['emailBrand']??'';$profile=$workspace['businessProfile']['id']??'dtr';$key=$code['key']??'';
        if(empty($identity['identityMatches'])||!is_string($brand)||$brand===''||($code['brand']??'')!==$brand||($code['profile']??'')!==$profile||!is_string($key)||!preg_match('/^[a-f0-9]{64}$/D',$key))return null;
        return array('owner'=>(int)$uid,'site'=>$code['site'],'brand'=>$brand,'profile'=>$profile,'key_hash'=>hash('sha256',$key));
    }
    public static function optout_permission($request){
        $pair=self::settings()['optout_pair'];$key=$request->get_header('x-dtr-optout-key');
        if(!is_ssl()||!class_exists('DTRMS_Newsletter')||!class_exists('DTR_Marketing_Studio')||empty($pair['owner'])||!user_can((int)$pair['owner'],'manage_options')||($pair['site']??'')!==home_url('/','https')||!is_string($key)||!preg_match('/^[a-f0-9]{64}$/D',$key)||!is_string($pair['key_hash']??null)||!hash_equals($pair['key_hash'],hash('sha256',$key)))return false;
        $workspace=get_user_meta((int)$pair['owner'],DTR_Marketing_Studio::META,true);$workspace=is_array($workspace)?$workspace:array();$identity=DTRMS_Newsletter::identity_status($workspace);
        return !empty($identity['identityMatches'])&&($identity['emailBrand']??'')===($pair['brand']??null)&&($workspace['businessProfile']['id']??'dtr')===($pair['profile']??null);
    }
    public static function optout_report($request){
        if(!self::optout_permission($request))return new WP_Error('studio_optouts_denied','Opt-out connection is unavailable.',array('status'=>403));
        $challenge=$request->get_param('challenge');
        if(!is_string($challenge)||!preg_match('/^[a-f0-9]{32}$/D',$challenge))return new WP_Error('studio_optouts_challenge','Invalid check.',array('status'=>400));
        $pair=self::settings()['optout_pair'];global $wpdb;$table=DTRMS_Newsletter::table();$at=time();
        $rows=$wpdb->get_results("SELECT email,status,withdrawn FROM $table WHERE status IN ('unsubscribed','blocked') OR withdrawn>0 ORDER BY id LIMIT 5001",ARRAY_A);
        if($wpdb->last_error||!is_array($rows)||!self::optout_permission($request))return new WP_Error('studio_optouts_unavailable','Complete snapshot unavailable.',array('status'=>503));
        $archive=self::optout_archive($rows,$pair['brand'],$pair['profile'],$pair['site'],$at);
        if(!$archive)return new WP_Error('studio_optouts_incomplete','Complete snapshot unavailable.',array('status'=>409));
        $archive['challenge']=$challenge;$response=rest_ensure_response($archive);$response->header('Cache-Control','private, no-store, max-age=0');$response->header('Vary','X-DTR-Optout-Key');return $response;
    }
    public static function export_optouts(){
        if(!current_user_can('manage_options')||!class_exists('DTRMS_Newsletter')||!class_exists('DTR_Marketing_Studio')||!class_exists('DTRMS_Access')||!DTRMS_Access::allowed()||!is_ssl())wp_die('Newsletter opt-out export is unavailable.','',array('response'=>403));
        check_admin_referer('dtr-cloud-export-optouts');
        $workspace=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        $identity=DTRMS_Newsletter::identity_status(is_array($workspace)?$workspace:array());
        if(empty($identity['identityMatches'])||empty($identity['emailBrand']))wp_die('Return to the matching mailing-list business before exporting.','',array('response'=>409));
        global $wpdb;
        $table=DTRMS_Newsletter::table();$at=time();
        $rows=$wpdb->get_results("SELECT email,status,withdrawn FROM $table WHERE status IN ('unsubscribed','blocked') OR withdrawn>0 ORDER BY id LIMIT 5001",ARRAY_A);
        if($wpdb->last_error||!is_array($rows))wp_die('Unable to read all withdrawals. No snapshot created.','',array('response'=>503));
        $archive=self::optout_archive($rows,$identity['emailBrand'],$workspace['businessProfile']['id']??'dtr',home_url('/','https'),$at);
        if(!$archive)wp_die('Unable to produce a complete snapshot. Check the list size and records, then retry.','',array('response'=>409));
        nocache_headers();header('Content-Disposition: attachment; filename="dtr-wordpress-optouts.json"');wp_send_json($archive);
    }

    public static function valid_pair($value,$link) {
        if (!is_array($value) || !$link || ($value['format'] ?? '') !== 'dtr-checkout-v1' || ($value['signup'] ?? '') !== $link || !function_exists('home_url')) return null;
        $site=home_url('/','https');
        $brand=$value['brand']??'';$key=$value['key']??'';
        if (($value['site']??'')!==$site || !is_string($brand)||trim($brand)===''||strlen($brand)>480||!is_string($key)||!preg_match('/^[a-f0-9]{64}$/D',$key)) return null;
        return array('format'=>'dtr-checkout-v1','site'=>$site,'brand'=>sanitize_text_field($brand),'signup'=>$link,'key'=>$key);
    }
    private static function direct_pair() {
        $v=self::settings();return $v['confirmed']&&$v['direct']&&$v['pair']?$v['pair']:null;
    }
    private static function consent_label($p) {return 'I would like marketing emails from '.$p['brand'].' (optional). I can unsubscribe at any time. Please confirm by email.';}
    public static function classic_checkbox($checkout) {
        $p=self::direct_pair();if (!$p||!function_exists('woocommerce_form_field')) return;
        woocommerce_form_field('dtr_cloud_newsletter_consent',array('type'=>'checkbox','required'=>false,'label'=>self::consent_label($p)),0);
        echo '<input type="hidden" name="dtr_cloud_pair_stamp" value="'.esc_attr(hash('sha256',$p['key'])).'">';
    }
    public static function classic_save($order,$data) {
        $p=self::direct_pair();if (!$p||!is_object($order)||!method_exists($order,'update_meta_data'))return;
        // WooCommerce validates the checkout request; never infer consent from
        // account creation or a billing email. Bind consent to the exact pairing.
        $value=$_POST['dtr_cloud_newsletter_consent']??'';
        $order->update_meta_data('_dtr_cloud_newsletter_pair', $value==='1'&&($_POST['dtr_cloud_pair_stamp']??'')===hash('sha256',$p['key'])?hash('sha256',$p['key']):'');
    }
    public static function block_checkbox() {
        $p=self::direct_pair();if(!$p||!function_exists('woocommerce_register_additional_checkout_field'))return;
        woocommerce_register_additional_checkout_field(array('id'=>self::block_id($p),'label'=>self::consent_label($p),'location'=>'order','type'=>'checkbox','required'=>false));
    }
    private static function block_id($p) {return 'dtr-cloud/newsletter-'.substr(hash('sha256',$p['key']),0,24);}
    private static function opted($order,$p) {
        if ($order->get_meta('_dtr_cloud_newsletter_pair')===hash('sha256',$p['key']))return true;
        $v=$order->get_meta('_wc_other/'.self::block_id($p));
        return $v==='1'||$v===true||$v===1;
    }
    public static function queue_checkout($id) {
        $p=self::direct_pair();if(!$p||!function_exists('wc_get_order'))return;
        $order=wc_get_order($id);
        if(!$order||!method_exists($order,'is_paid')||!$order->is_paid()||!$order->get_date_paid()||!$order->has_status(array('processing','completed'))||!self::opted($order,$p)||$order->get_meta('_dtr_cloud_newsletter_attempt'))return;
        $args=array((int)$id,hash('sha256',$p['key']));
        if (!wp_next_scheduled('dtr_cloud_checkout_submit',$args))wp_schedule_single_event(time()+10,'dtr_cloud_checkout_submit',$args);
    }
    public static function send_checkout($id,$stamp) {
        $p=self::direct_pair();if(!$p||!hash_equals(hash('sha256',$p['key']),(string)$stamp)||!function_exists('wc_get_order'))return;
        $order=wc_get_order($id);
        if(!$order||!$order->is_paid()||!$order->has_status(array('processing','completed'))||!self::opted($order,$p)||$order->get_meta('_dtr_cloud_newsletter_attempt'))return;
        $paid=$order->get_date_paid();if(!$paid||time()-$paid->getTimestamp()>86400)return;
        $email=$order->get_billing_email();if(!is_email($email))return;
        $body=wp_json_encode(array('site'=>$p['site'],'email'=>$email,'consent'=>'yes'));
        $time=(string)time();$url=str_replace('/subscribe/','/checkout-signup/',$p['signup']);
        // Mark before submitting; ambiguous/failed attempts never automatically retry.
        $order->update_meta_data('_dtr_cloud_newsletter_attempt','attempted');$order->save();
        $response=wp_safe_remote_post($url,array('timeout'=>10,'redirection'=>0,'headers'=>array('Content-Type'=>'application/json','X-Studio-Timestamp'=>$time,'X-Studio-Signature'=>hash_hmac('sha256',$time.'.'.$body,$p['key'])),'body'=>$body));
        $order->update_meta_data('_dtr_cloud_newsletter_attempt',!is_wp_error($response)&&(int)wp_remote_retrieve_response_code($response)===202?'submitted':'not_confirmed');$order->save();
    }
    public static function report_route() {
        register_rest_route('dtr-studio/v1', '/legacy-optouts', array('methods'=>'GET','permission_callback'=>array(__CLASS__,'optout_permission'),'callback'=>array(__CLASS__,'optout_report')));
        register_rest_route('dtr-studio/v1', '/visits', array('methods'=>'GET','permission_callback'=>array(__CLASS__,'standalone_visit_permission'),'callback'=>array(__CLASS__,'standalone_visit_report')));
        register_rest_route('wc/v3', '/dtr-studio-visits', array('methods'=>'GET','permission_callback'=>array(__CLASS__,'visit_permission'),'callback'=>array(__CLASS__,'visit_report')));
        register_rest_route('wc/v3', '/dtr-studio-attribution', array(
            'methods' => 'GET', 'permission_callback' => array(__CLASS__, 'report_permission'),
            'callback' => array(__CLASS__, 'report')
        ));
    }

    public static function install_visits() {
        if (!current_user_can('manage_options')) return;
        if (!wp_next_scheduled('dtr_cloud_visit_cleanup')) wp_schedule_event(time()+3600,'daily','dtr_cloud_visit_cleanup');
        if (get_option('dtr_cloud_visit_schema','') === '1') return;
        global $wpdb;
        $table = $wpdb->prefix . 'dtr_cloud_visits';
        require_once ABSPATH . 'wp-admin/includes/upgrade.php';
        dbDelta("CREATE TABLE $table (
            day date NOT NULL,
            tag varchar(38) NOT NULL,
            source varchar(12) NOT NULL,
            hits int unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (day,tag,source)
        ) " . $wpdb->get_charset_collate() . ";");
        if ($wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($table))) === $table) update_option('dtr_cloud_visit_schema','1',false);
    }
    public static function cleanup_visits() {
        if (get_option('dtr_cloud_visit_schema','')!=='1') return;
        global $wpdb; $table=$wpdb->prefix.'dtr_cloud_visits';
        $wpdb->query($wpdb->prepare("DELETE FROM $table WHERE day < %s",current_datetime()->modify('-60 days')->format('Y-m-d')));
    }
    public static function visit_tags($query) {
        $tag=$query['utm_campaign']??''; $source=$query['utm_source']??''; $medium=$query['utm_medium']??'';
        if (!is_string($tag) || !preg_match('/^dtrms-[a-f0-9]{32}$/D',$tag) || !is_string($source) || !is_string($medium)) return null;
        if ($medium==='email' && $source==='dtrms') return array($tag,'email');
        return $medium==='social' && in_array($source,array('facebook','instagram','tiktok'),true) ? array($tag,$source) : null;
    }
    public static function record_visit() {
        if (($_SERVER['REQUEST_METHOD']??'')!=='GET' || is_admin() || is_user_logged_in() || is_feed() || is_404() || is_preview() || is_search() || (function_exists('is_checkout') && is_checkout()) || (function_exists('is_cart') && is_cart()) || (function_exists('is_account_page') && is_account_page()) || (function_exists('is_order_received_page') && is_order_received_page())) return;
        $tags=self::visit_tags($_GET);
        if (!$tags || !self::settings()['visits'] || get_option('dtr_cloud_visit_schema','')!=='1') return;
        global $wpdb;
        $table=$wpdb->prefix.'dtr_cloud_visits'; $now=current_datetime(); $day=$now->format('Y-m-d');
        // Bound retained data and daily cardinality; no individual visit rows.
        // Older/disabled periods are not reported as zeros.
        $wpdb->query($wpdb->prepare("INSERT INTO $table (day,tag,source,hits) SELECT %s,%s,%s,1 FROM DUAL WHERE EXISTS (SELECT 1 FROM $table WHERE day=%s AND tag=%s AND source=%s) OR (SELECT COUNT(*) FROM $table WHERE day=%s)<500 ON DUPLICATE KEY UPDATE hits=LEAST(hits+1,1000000)",$day,$tags[0],$tags[1],$day,$tags[0],$tags[1],$day));
    }
    public static function visit_permission() {
        return is_ssl() && self::settings()['visits'] && is_user_logged_in() && current_user_can('view_woocommerce_reports');
    }
    public static function standalone_visit_permission($request) {
        $v=self::settings();$key=$request->get_header('x-dtr-report-key');
        return is_ssl() && $v['visits'] && $v['report_key_hash'] && is_string($key) && preg_match('/^[a-f0-9]{64}$/D',$key) && hash_equals($v['report_key_hash'],hash('sha256',$key));
    }
    public static function standalone_visit_report($request){return self::visit_report($request,true);}
    public static function visit_report($request,$standalone=false) {
        if (!($standalone?self::standalone_visit_permission($request):self::visit_permission())) return new WP_Error('studio_visits_denied','Visit counts are disabled or unavailable to this account.',array('status'=>403));
        $tag=$request->get_param('tag'); $source=$request->get_param('source'); $days=$request->get_param('days');
        if (!is_string($tag)||!preg_match('/^dtrms-[a-f0-9]{32}$/D',$tag)||!in_array($source,array('all','facebook','instagram','tiktok','email'),true)||!in_array($days,array('7','30'),true)) return new WP_Error('studio_visits_input','Choose a valid campaign and period.',array('status'=>400));
        $start=self::settings()['visit_start'];
        if (!$start || get_option('dtr_cloud_visit_schema','')!=='1') return new WP_Error('studio_visits_unavailable','Visit collection is not ready.',array('status'=>409));
        $now=current_datetime(); $end=$now->setTime(0,0,0); $from=$end->modify('-'.(int)$days.' days'); $before=$from->modify('-'.(int)$days.' days');
        global $wpdb;$table=$wpdb->prefix.'dtr_cloud_visits';
        $read=function($a,$b) use ($wpdb,$table,$tag,$source,$start) {
            if ($a->format('Y-m-d') <= $start) return null;
            $sql="SELECT COALESCE(SUM(hits),0) FROM $table WHERE day >= %s AND day < %s AND tag=%s AND ";
            $args=array($a->format('Y-m-d'),$b->format('Y-m-d'),$tag);
            if ($source==='all') $sql.="source IN ('facebook','instagram','tiktok')"; else {$sql.='source=%s';$args[]=$source;}
            $n=$wpdb->get_var($wpdb->prepare($sql,$args));
            return is_numeric($n) && $n>=0 && $n<=1000000000 ? (int)$n : null;
        };
        $response=rest_ensure_response(array('tag'=>$tag,'source'=>$source,'days'=>(int)$days,'from'=>$from->format('Y-m-d'),'to'=>$end->modify('-1 day')->format('Y-m-d'),'previousFrom'=>$before->format('Y-m-d'),'previousTo'=>$from->modify('-1 day')->format('Y-m-d'),'requests'=>$read($from,$end),'previousRequests'=>$read($before,$from),'trackingSince'=>$start,'timezone'=>$now->getTimezone()->getName(),'checkedAt'=>$now->format(DATE_ATOM)));
        $response->header('Cache-Control','private, no-store, max-age=0');return $response;
    }

    public static function report_permission() {
        return is_ssl() && self::settings()['reports'] && is_user_logged_in() && current_user_can('view_woocommerce_reports');
    }

    public static function report_ready() {
        return function_exists('wc_get_orders')
            && class_exists('Automattic\\WooCommerce\\Utilities\\FeaturesUtil')
            && \Automattic\WooCommerce\Utilities\FeaturesUtil::feature_is_enabled('order_attribution')
            && class_exists('Automattic\\WooCommerce\\Utilities\\OrderUtil')
            && \Automattic\WooCommerce\Utilities\OrderUtil::custom_orders_table_usage_is_enabled();
    }

    public static function paid_count($start, $end, $tag, $source) {
        $sources = array('facebook', 'instagram', 'tiktok');
        try {
            $r = wc_get_orders(array(
                'type' => 'shop_order', 'status' => array('wc-processing', 'wc-completed'),
                'date_paid' => $start->getTimestamp() . '...' . ($end->getTimestamp() - 1),
                'return' => 'ids', 'limit' => 1, 'paginate' => true,
                'meta_query' => array('relation' => 'AND',
                    array('key' => '_wc_order_attribution_utm_campaign', 'value' => $tag, 'compare' => '='),
                    array('key' => '_wc_order_attribution_utm_medium', 'value' => $source === 'email' ? 'email' : 'social', 'compare' => '='),
                    array('key' => '_wc_order_attribution_utm_source', 'value' => $source === 'all' ? $sources : ($source === 'email' ? 'dtrms' : $source), 'compare' => $source === 'all' ? 'IN' : '=')
                )
            ));
            $total = is_object($r) ? ($r->total ?? null) : null;
            return (is_int($total) || is_string($total) && preg_match('/^[0-9]+$/D', $total)) && $total >= 0 && $total <= 1000000000 ? (int) $total : null;
        } catch (Throwable $ex) { return null; }
    }

    public static function report($request) {
        if (!self::report_permission()) return new WP_Error('studio_report_denied', 'Reports are disabled or unavailable to this account.', array('status' => 403));
        $tag = $request->get_param('tag'); $source = $request->get_param('source'); $days = $request->get_param('days');
        if (!is_string($tag) || !preg_match('/^dtrms-[a-f0-9]{32}$/D', $tag) || !is_string($source) || !in_array($source, array('all','facebook','instagram','tiktok','email'), true) || !is_string($days) || !in_array($days, array('7','30'), true)) return new WP_Error('studio_report_input', 'Choose a valid campaign tag, period and platform.', array('status' => 400));
        if (!self::report_ready()) return new WP_Error('studio_report_unavailable', 'Enable WooCommerce Order Attribution and HPOS after reviewing consent and your shop setup.', array('status' => 409));
        $now = current_datetime(); $end = $now->setTime(0,0,0); $from = $end->modify('-' . (int) $days . ' days'); $before = $from->modify('-' . (int) $days . ' days');
        $current = self::paid_count($from, $end, $tag, $source); $previous = self::paid_count($before, $from, $tag, $source);
        if ($current === null || $previous === null) return new WP_Error('studio_report_failed', 'The shop could not verify both counts.', array('status' => 503));
        $response = rest_ensure_response(array('tag'=>$tag,'source'=>$source,'days'=>(int)$days,'from'=>$from->format('Y-m-d'),'to'=>$end->modify('-1 day')->format('Y-m-d'),'previousFrom'=>$before->format('Y-m-d'),'previousTo'=>$from->modify('-1 day')->format('Y-m-d'),'paidOrders'=>$current,'previousPaidOrders'=>$previous,'timezone'=>$now->getTimezone()->getName(),'checkedAt'=>$now->format(DATE_ATOM)));
        $response->header('Cache-Control','private, no-store, max-age=0');
        return $response;
    }

    private static function render() {
        $v = self::settings();
        if (!$v['link'] || !$v['confirmed']) return '';
        return '<aside class="dtr-cloud-newsletter" aria-label="Newsletter" style="box-sizing:border-box;max-width:38rem;margin:1rem auto;padding:1rem;text-align:center;border:1px solid currentColor;border-radius:.75rem"><p style="margin:0 0 .65rem">Choose the updates you want to receive. Unsubscribe at any time.</p><a class="button dtr-cloud-newsletter-link" href="' . esc_url($v['link']) . '" referrerpolicy="no-referrer" rel="noreferrer noopener" style="display:inline-block;padding:.65rem 1rem;font-weight:600;max-width:100%;overflow-wrap:anywhere">' . esc_html($v['label'] ?: 'Join our newsletter') . '</a>' . self::preferences_html() . '</aside>';
    }
    private static function once() {
        if (self::$shown) return '';
        $html = self::render();
        if ($html) self::$shown = true;
        return $html;
    }
    public static function shortcode() {
        add_shortcode('dtr_cloud_newsletter', array(__CLASS__, 'shortcode_html'));
        add_shortcode('dtr_cloud_preferences', array(__CLASS__, 'preferences_html'));
    }
    public static function preferences_html() {
        $v=self::settings();
        if(!$v['confirmed']||!$v['preferences']||!$v['link']||is_admin()||(function_exists('is_checkout')&&is_checkout()&&!(function_exists('is_order_received_page')&&is_order_received_page())))return '';
        $link=str_replace('/subscribe/','/preferences/',$v['link']);
        return '<p><a class="dtr-cloud-preferences-link" href="'.esc_url($link).'" referrerpolicy="no-referrer" rel="noreferrer noopener">Manage email preferences</a></p>';
    }
    public static function account_preferences(){echo self::preferences_html();}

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
    public static function popup_eligible() {
        $v=self::settings();
        if (!$v['popup'] || !$v['confirmed'] || !$v['link'] || !is_ssl() || is_admin() || is_user_logged_in() || !is_front_page() || is_preview() || is_customize_preview() || is_feed() || is_404()) return false;
        foreach (array('is_checkout','is_cart','is_account_page','is_order_received_page') as $condition) if (function_exists($condition) && $condition()) return false;
        return true;
    }
    public static function popup_assets() {
        if (!self::popup_eligible()) return;
        wp_enqueue_style('dtr-cloud-newsletter-popup',plugins_url('newsletter-popup.css',__FILE__),array(),'0.11.0');
        wp_enqueue_script('dtr-cloud-newsletter-popup',plugins_url('newsletter-popup.js',__FILE__),array(),'0.11.0',true);
    }
    public static function popup() {
        if (self::$popup_shown || !self::popup_eligible()) return;
        $v=self::settings();self::$popup_shown=true;
        echo '<dialog id="dtr-cloud-newsletter-popup" aria-labelledby="dtr-cloud-popup-title"><div class="dtr-cloud-popup-inner"><form class="dtr-cloud-popup-close" method="dialog"><button autofocus type="submit">Not now</button></form><h2 id="dtr-cloud-popup-title">Keep in touch</h2><p>Choose the news and offers you want to receive. You can unsubscribe at any time.</p><a class="dtr-cloud-popup-action" href="'.esc_url($v['link']).'" referrerpolicy="no-referrer" rel="noreferrer noopener">'.esc_html($v['label']).'</a></div></dialog>';
    }
    public static function elementor_footer() {
        if (!self::settings()['elementor_footer'] || !self::elementor_available() || is_admin() || is_feed() || is_404() || is_preview() || (function_exists('is_checkout') && is_checkout()) || (function_exists('is_order_received_page') && is_order_received_page())) return;
        echo self::once();
    }
    public static function footer() {
        if (!self::settings()['footer'] || self::settings()['elementor_footer'] || is_admin() || is_feed() || is_404() || (function_exists('is_checkout') && is_checkout()) || (function_exists('is_order_received_page') && is_order_received_page())) return;
        echo self::once();
    }
}
DTR_Cloud_Signup::boot();
