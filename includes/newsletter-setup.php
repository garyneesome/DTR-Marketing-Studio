<?php
if (!defined('ABSPATH')) exit;

trait DTRMS_Newsletter_Setup {
    // Match Studio’s saved palette on the standalone private email desk.
    private static function desk_palette($prefs){
        $rgb=function($value,$fallback){
            $hex=is_string($value)&&preg_match('/^#[0-9a-f]{6}$/iD',$value)?$value:$fallback;
            return array_map('hexdec',str_split(substr($hex,1),2));
        };
        $hex=function($value){return sprintf('#%02x%02x%02x',...array_map(function($channel){return (int)round($channel);},$value));};
        $lum=function($value){
            $v=array_map(function($channel){$n=$channel/255;return $n<=.04045?$n/12.92:pow(($n+.055)/1.055,2.4);},$value);
            return .2126*$v[0]+.7152*$v[1]+.0722*$v[2];
        };
        $readable=function($value,$background=1)use($lum){
            while(($background+.05)/($lum($value)+.05)<4.5)$value=array_map(function($n){return (int)floor($n*.94);},$value);
            return $value;
        };
        $wash=function($value,$strength){return array_map(function($n)use($strength){return (int)round(255*(1-$strength)+$n*$strength);},$value);};
        $accent=$readable($rgb($prefs['accent']??null,'#137855'));
        $base=$rgb($prefs['background']??null,'#f1f5f9');
        $surface=$wash($base,.34);$panel=$wash($base,.08);$tint=$wash($accent,.085);$strong=$wash($accent,.15);
        $contrast=min($lum($surface),$lum($panel),$lum($strong));
        $ink=$readable($rgb($prefs['text']??null,'#162333'),$contrast);
        $muted=$readable($wash($ink,.75),$contrast);
        return ['accent'=>$hex($accent),'deep'=>$hex(array_map(function($n){return $n*.57;},$accent)),
            'surface'=>$hex($surface),'panel'=>$hex($panel),'tint'=>$hex($tint),'tint-strong'=>$hex($strong),
            'line'=>$hex($wash($accent,.23)),'ink'=>$hex($ink),'muted'=>$hex($muted)];
    }
    private static function mail_screen($screen){
        return add_query_arg('mail_step',$screen,self::url());
    }
    // Configuration forms return to a GET for the current step; refresh never saves again.
    private static function setup_redirect($step,$saved){
        if(wp_safe_redirect(add_query_arg('mail_saved',$saved,self::mail_screen($step)),303))exit;
    }
    private static function setup_saved_notice($step,$saved,$on,$limits){
        if($step==='placement'&&$saved==='signups')
            return $on?'Local signup is on. Choose where people can find it.':'Local signup is off. You can still prepare and test emails.';
        if($step!=='delivery')return '';
        if($saved==='placements')return 'Signup placements saved. Next, review delivery.';
        if($saved==='delivery')return $limits?'Saved limits: up to '.(int)$limits['hour'].' per hour and '.(int)$limits['day'].' per day. No newsletter was queued by saving settings.':'Subscriber sending is off. Drafts and tests are still available.';
        if($saved==='reporting')return 'Reporting settings saved.';
        return '';
    }
    private static function checkout_type(){
        if(!function_exists('wc_get_page_id'))return 'none';
        $id=wc_get_page_id('checkout');
        $page=$id>0?get_post($id):null;
        if(!$page||$page->post_status!=='publish')return 'none';
        if(function_exists('has_block')&&has_block('woocommerce/checkout',$page))
            return function_exists('woocommerce_register_additional_checkout_field')?'block':'unsupported';
        if(has_shortcode($page->post_content,'woocommerce_checkout'))return 'classic';
        // Elementor stores widgets separately from post_content. Match only known checkout widgets.
        $layout=get_post_meta($id,'_elementor_data',true);
        if(is_string($layout)&&preg_match('/"widgetType"\s*:\s*"woocommerce-checkout-page"|\[woocommerce_checkout(?:\s|\])/',$layout))return 'classic';
        return 'unknown';
    }
    private static function checkout_enabled($type){
        if(!get_option('dtrms_mail_enabled'))return false;
        if(get_option('dtrms_mail_checkout_auto',null)!==null)
            return get_option('dtrms_mail_checkout_auto')&&self::checkout_type()===$type;
        // Preserve previously saved choices until the new guided controls are saved.
        return get_option($type==='block'?'dtrms_mail_checkout_block':'dtrms_mail_checkout');
    }
    private static function elementor_footer_available(){
        return function_exists('elementor_theme_do_location');
    }
    static function elementor_footer($location){
        if(!get_option('dtrms_mail_footer')||!get_option('dtrms_mail_enabled')||!is_ssl()||is_preview()||is_customize_preview()||isset($_GET['elementor-preview']))return;
        foreach(['is_checkout','is_cart','is_account_page'] as $condition)if(function_exists($condition)&&$condition())return;
        if(!is_callable([$location,'did_location'])||!$location->did_location('footer')||self::$signup_rendered)return;
        $form=self::form(['layout'=>'compact']);
        if($form!=='')echo '<aside aria-label="'.esc_attr(self::brand_name()).' newsletter" class="dtrms-footer-signup" style="background:#101913;padding:4px 16px">'.$form.'</aside>';
    }
    private static function pause_for_settings(){
        $current=get_option(self::JOB,[]);
        if(($current['state']??'')==='queued')self::transition('pause',[],$current['id']);
    }
    private static function delivery_interval($limits){
        // Preserve legacy pacing up to 60/hour and keep a gap between single sends.
        return (int)ceil(3600/max(60,min(150,(int)($limits['hour']??60))));
    }
    private static function delivery_limits($enable,$confirmed,$hour,$day,$preset=false){
        if(!$enable)return false;
        $hour=max(1,min($confirmed?150:60,absint($preset&&$confirmed?150:$hour)));
        return ['hour'=>$hour,'day'=>min(500,max(1,absint($day)))];
    }
    private static function setup_check($name,$label,$enabled){
        return '<label class="dm-check"><input type="checkbox" name="'.esc_attr($name).'" value="yes" '.checked($enabled,true,false).'> <span>'.esc_html($label).'</span></label>';
    }
    private static function setup_screen($step,$nonce,$on,$limits,$draft=[],$workspace=[]){
        $out='<nav class="dm-steps" aria-label="Setup steps">';
        foreach(['setup'=>'1 · Signups','placement'=>'2 · Where to show it','delivery'=>'3 · Sending'] as $id=>$label)
            $out.='<a '.($step===$id?'aria-current="step" ':'').'href="'.esc_url(self::mail_screen($id)).'">'.esc_html($label).'</a>';
        $out.='</nav>';
        if($step==='setup'){
            $brand=self::workspace_brand($workspace);
            $brandChoice='<p class="dm-notice">Mailing-list identity: <strong>'.esc_html(self::brand_name()).'</strong>. Subscriber consent is tied to this business.</p>';
            if($brand&&!self::business_mail()&&!$on){
                $brandChoice.='<section class="dm-option"><h3>Set up the mailing list for '.esc_html($brand['name']).'</h3><p>Only a new, empty list can change identity. Existing subscribers, including unsubscribed addresses, are never moved to a different business.</p><form method="post">'.$nonce.self::setup_check('confirm_business_mail','This is a new mailing list for '. $brand['name'],false).'<button name="task" value="business_mail_brand">Use this business for email</button></form></section>';
            }
            $existingChoice=$brand&&!self::business_mail()&&!$on?self::setup_check('keep_dtr_mail','Keep Dark Trooper Recordings as the mailing-list identity instead',false):'';
            return $out.'<section><span class="dm-kicker">STEP 1 OF 3</span><h2>Start your local mailing list</h2><p>Subscribers are stored here in WordPress. People choose their interests and confirm by email before they can receive a newsletter.</p>'.$brandChoice.'<form method="post">'.$nonce.$existingChoice.self::setup_check('enable','Accept new signups',$on).'<button name="task" value="signup_settings">Save and choose where to show it</button></form><p><a href="'.esc_url(self::mail_screen('welcome')).'">Edit the welcome email</a></p></section>';
        }
        if($step==='placement'){
            $type=self::checkout_type();
            $status=['none'=>'No published WooCommerce checkout was found on this WordPress site.','classic'=>'Found this site’s classic WooCommerce checkout.','block'=>'Found this site’s WooCommerce Checkout Block.','unsupported'=>'Found a Checkout Block, but this WooCommerce version does not support the signup field.','unknown'=>'The configured checkout uses a custom or unrecognised layout. No field will be added automatically.'];
            $local=in_array($type,['classic','block'],true);
            $footer=self::elementor_footer_available();
            $checkout=$local&&function_exists('wc_get_checkout_url')?wc_get_checkout_url():'';
            $old=get_option('dtrms_mail_checkout_auto',null)===null&&(get_option('dtrms_mail_checkout')||get_option('dtrms_mail_checkout_block'));
            return $out.'<section><span class="dm-kicker">STEP 2 OF 3</span><h2>Choose where people can join</h2><p>'.($on?'Each placement is optional.':'Signups are currently off. Placement takes effect when you turn them on.').'</p><form method="post">'.$nonce.
                ($on?'<div class="dm-option"><h3>Share the signup page</h3><p>Studio adds this link to newsletters automatically. You can share it anywhere, even without a checkout or footer form.</p><a href="'.esc_url(self::url('subscribe')).'" target="_blank" rel="noopener">Open newsletter signup page</a></div>':'').
                '<div class="dm-option"><h3>Checkout</h3><p>'.esc_html($status[$type]).($checkout?' <a href="'.esc_url($checkout).'" target="_blank" rel="noopener">Open checkout</a>':'').'</p>'.($local?self::setup_check('checkout_auto','Offer an unticked signup box at this checkout',$old||get_option('dtrms_mail_checkout_auto')):($old?'<small>Saving this step replaces the previous manual checkout setting.</small>':'')).'</div>'.
                '<div class="dm-option"><h3>Website footer</h3><p>'.($footer?'Studio can show a compact signup just below the Elementor Pro footer used on each page, without editing templates.':'No compatible Elementor Pro footer integration was found. For manual placement, add the shortcode below to a Shortcode widget.').'</p>'.($footer?self::setup_check('footer','Show the signup below Elementor footers',get_option('dtrms_mail_footer')):'').'<div class="dm-form-sample"><strong>Join the mailing list</strong><small>Opens an email signup form with topic choices and explicit consent.</small></div><details><summary>Place it manually instead</summary><p>Add an Elementor Shortcode widget where you want it, then paste:</p><code>[dtr_newsletter_signup layout="compact"]</code></details></div>'.
                '<details><summary>Optional: homepage invitation</summary>'.self::setup_check('popup','Show a homepage invitation to guests once per tab',get_option('dtrms_mail_popup')).'</details><button name="task" value="placement_settings">Save and review sending</button></form></section>';
        }
        $confirmed=get_option('dtrms_mail_provider_300');
        $saved=!empty($draft['subject'])&&!empty($draft['body']);
        $out.='<section><span class="dm-kicker">STEP 3 OF 3</span><h2>Test first, then set sending limits</h2>'.
            '<div class="dm-option"><h3>1. Check email delivery</h3><p>Studio uses the same mail connection as WordPress. A private test only goes to your WordPress account email. Check it arrived before enabling subscriber sending.</p>'.
            '<p><a href="'.esc_url(self::mail_screen($saved?'preview':'compose')).'">'.($saved?'Open saved preview and test':'Create a test draft').'</a></p>'.
            '<details><summary>Help with the mail connection</summary><p>If you use FluentSMTP, open its Email Test in WordPress to check the connection separately. If WordPress accepts a test but it does not arrive, check junk and your mail log before retrying. Studio does not change the connection or verify delivery for you.</p></details></div>'.
            '<form method="post">'.$nonce.'<h3>2. Set your sending pace</h3>'.
            self::setup_check('delivery','Allow an administrator to schedule a reviewed newsletter',(bool)$limits).
            '<div class="dm-option"><h3>Choose a pace</h3><p>Keep the limits low until you verify your actual sending service. Other mail, such as WooCommerce receipts, uses the same allowance.</p>'.
            '<div class="dm-limits"><label>Emails per hour<input type="number" min="1" max="150" name="hourly_limit" value="'.(int)($limits['hour']??10).'" required></label><label>Emails per day<input type="number" min="1" max="500" name="daily_limit" value="'.(int)($limits['day']??50).'" required></label></div>'.
            '<details '.($confirmed?'open':'').'><summary>Use 150/hour on a confirmed 300/hour plan</summary><p>This is a Studio cap, not a NameHero plan check. Verify the SMTP account actually allows 300/hour and check its daily limit. The daily cap you entered still applies. WordPress scheduling controls the actual pace.</p>'.self::setup_check('provider300','I verified at least 300 emails/hour for this SMTP account',$confirmed).'<button class="dm-secondary" name="task" value="delivery_150">Save with the 150/hour cap</button></details></div>'.
            '<button name="task" value="delivery_settings">Save sending settings</button></form></section>';
        return $out.'<details><summary>Advanced: newsletter reporting</summary><p>All tracking is optional. Leave it off if you do not need it.</p><form method="post">'.$nonce.
            self::setup_check('visits','Count newsletter visits to this website',get_option('dtrms_mail_visits')).
            self::setup_check('opens','Offer optional image-load counting to subscribers (needs visit counting)',get_option('dtrms_mail_opens')).
            self::setup_check('sales','Link newsletter visits to paid WooCommerce orders (needs visit counting)',get_option('dtrms_mail_sales')).
            '<button name="task" value="tracking_settings">Save reporting choices</button></form></details>';
    }
    private static function hub($admin,$on,$limits,$subject){
        $out='<section class="dm-hero"><span class="dm-kicker">NEWSLETTER STUDIO</span><h2>Give your news an inbox.</h2>';
        if($subject){
            $out.='<div class="dm-resume"><span class="dm-kicker">SAVED EMAIL DRAFT</span><h3>'.esc_html($subject).'</h3><p>Pick up where you left off.</p><a class="dm-button" href="'.esc_url(self::mail_screen('compose')).'">Continue your draft</a> <a class="dm-button dm-secondary" href="'.esc_url(self::mail_screen('preview')).'">Open saved preview &amp; test</a></div>';
        }else{
            $out.='<p>Write an email, preview it, then send a test to yourself. Nothing goes to subscribers without review and approval.</p><a class="dm-button" href="'.esc_url(self::mail_screen('compose')).'">Create an email</a>';
        }
        $out.='</section>';
        if($admin)$out.='<section class="dm-op"><span class="dm-kicker">SETUP</span><h2>'.($on?'Your mailing list is open':'Set up your mailing list').'</h2><p>'.($on?($limits?'Signup and scheduling are enabled.':'People can join. Subscriber sending is still off.'):'Choose where people can join and test your mail connection before enabling sending.').'</p><a class="dm-button dm-secondary" href="'.esc_url(self::mail_screen('setup')).'">'.($on?'Review setup':'Start guided setup').' &rarr;</a></section>';
        if($on||$admin)$out.='<p><a href="'.esc_url(self::mail_screen('manage')).'">Subscribers, reporting &amp; queue</a></p>';
        return $out;
    }
}
