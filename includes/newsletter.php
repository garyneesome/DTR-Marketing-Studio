<?php
if (!defined('ABSPATH')) exit;

final class DTRMS_Newsletter {
    const TOPICS=['music'=>'Music releases','shop'=>'Merchandise and offers','radio'=>'Radio and events','education'=>'Mentoring and education'];
    const CONSENT='I agree to receive marketing emails from Dark Trooper Recordings about my selected topics. I can unsubscribe at any time.';
    static function init(){
        add_filter('wp_privacy_personal_data_exporters',static function($items){
            $items['dtrms-newsletter']=['exporter_friendly_name'=>'DTR newsletter','callback'=>[__CLASS__,'export']];
            return $items;
        });
        add_filter('wp_privacy_personal_data_erasers',static function($items){
            $items['dtrms-newsletter']=['eraser_friendly_name'=>'DTR newsletter','callback'=>[__CLASS__,'erase']];
            return $items;
        });
        add_shortcode('dtr_newsletter_signup',[__CLASS__,'form']);
        add_action('template_redirect',[__CLASS__,'route'],-10);
        if(get_option('dtrms_mail_checkout') && get_option('dtrms_mail_enabled')){
            add_action('woocommerce_after_order_notes',[__CLASS__,'checkout']);
            add_action('woocommerce_checkout_order_processed',[__CLASS__,'order'],10,3);
        }
    }
    private static function exists(){
        global $wpdb;
        $table=self::table();
        return $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($table)))===$table;
    }
    static function export($email,$page=1){
        global $wpdb;
        $data=[];
        if(self::exists()){
            $table=self::table();
            $row=$wpdb->get_row($wpdb->prepare("SELECT id,email,first_name,topics,status,source,wording,requested,confirmed,withdrawn FROM $table WHERE email=%s",$email),ARRAY_A);
            if($row){
                $fields=[];
                foreach($row as $name=>$value){
                    if($name==='id')continue;
                    if(in_array($name,['requested','confirmed','withdrawn'],true))$value=$value?gmdate('Y-m-d H:i:s',$value).' UTC':'';
                    $fields[]=['name'=>ucfirst(str_replace('_',' ',$name)),'value'=>esc_html($value)];
                }
                $data[]=['group_id'=>'dtrms-newsletter','group_label'=>'DTR newsletter','item_id'=>'subscription-'.$row['id'],'data'=>$fields];
            }
        }
        return ['data'=>$data,'done'=>true];
    }
    static function erase($email,$page=1){
        global $wpdb;
        $deleted=self::exists()?$wpdb->delete(self::table(),['email'=>$email]):0;
        return ['items_removed'=>(bool)$deleted,'items_retained'=>$deleted===false,'messages'=>$deleted===false?['Newsletter erasure failed. Check database access.']:[],'done'=>true];
    }
    static function table(){global $wpdb;return $wpdb->prefix.'dtrms_newsletter';}
    static function install(){
        global $wpdb;
        $table=self::table();
        require_once ABSPATH.'wp-admin/includes/upgrade.php';
        dbDelta("CREATE TABLE $table (
            id bigint(20) unsigned NOT NULL AUTO_INCREMENT,
            email varchar(191) NOT NULL,
            first_name varchar(100) NOT NULL DEFAULT '',
            topics varchar(100) NOT NULL DEFAULT '',
            status varchar(16) NOT NULL DEFAULT 'pending',
            source varchar(30) NOT NULL,
            wording text NOT NULL,
            requested bigint(20) NOT NULL,
            confirmed bigint(20) NOT NULL DEFAULT 0,
            withdrawn bigint(20) NOT NULL DEFAULT 0,
            proof char(64) NOT NULL,
            PRIMARY KEY  (id),
            UNIQUE KEY email (email),
            KEY proof (proof),
            KEY status (status)
        ) ".$wpdb->get_charset_collate().";");
        return $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($table)))===$table;
    }
    static function url($mode='desk'){return add_query_arg('dtrms_mail',$mode,home_url('/','https'));}
    private static function field($key){
        return isset($_POST[$key])&&is_string($_POST[$key])?trim(wp_unslash($_POST[$key])):'';
    }
    private static function interests(){
        return implode(',',array_intersect(array_keys(self::TOPICS),array_filter((array)($_POST['dtr_topics']??[]),'is_string')));
    }
    private static function choices($selected=[]){
        $out='<fieldset><legend>What interests you?</legend>';
        foreach(self::TOPICS as $key=>$label)$out.='<label style="display:block;padding:6px"><input type="checkbox" name="dtr_topics[]" value="'.$key.'" '.checked(in_array($key,$selected,true),true,false).'> '.esc_html($label).'</label>';
        return $out.'</fieldset>';
    }
    static function form(){
        if(!get_option('dtrms_mail_enabled')||!is_ssl())return '';
        return '<form method="post" action="'.esc_url(self::url('join')).'" style="background:#101913;color:white;padding:24px;border-radius:16px;max-width:580px;margin:auto">
        <strong style="color:#9ced72;font-size:1.35em">Join the Dark Trooper community</strong>
        <p><label>First name (optional)<input style="display:block;width:100%" name="first" maxlength="100" autocomplete="given-name"></label></p>
        <p><label>Email address<input style="display:block;width:100%" name="email" type="email" required maxlength="191" autocomplete="email"></label></p>
        <input type="text" name="contact_site" hidden tabindex="-1" autocomplete="off">'.
        self::choices().'<p><label><input type="checkbox" required name="agree" value="yes"> '.esc_html(self::CONSENT).'</label></p>'.
        get_the_privacy_policy_link().wp_nonce_field('dtr-join','join_key',false,false).'<p><button style="background:#9ced72;color:#111;padding:14px 20px;border-radius:10px">Join the mailing list</button></p></form>';
    }
    static function checkout(){
        echo '<p><label><input type="checkbox" name="dtr_join" value="yes"> Email me Dark Trooper Recordings news about music, merchandise, offers, radio and education. I can unsubscribe at any time.</label></p>';
    }
    static function order($id,$data,$order){
        if(is_ssl()&&self::field('dtr_join')==='yes'&&$order instanceof WC_Order)
            self::request($order->get_billing_email(),$order->get_billing_first_name(),implode(',',array_keys(self::TOPICS)),'checkout');
    }
    static function request($address,$name,$topics,$source){
        global $wpdb;
        $email=strtolower(trim($address));
        if(!get_option('dtrms_mail_enabled')||!is_email($email)||strlen($email)>191||!$topics)return false;
        $table=self::table();$now=time();
        $limit='dtrms_join_'.hash_hmac('sha256',$_SERVER['REMOTE_ADDR']??'local',wp_salt());
        $attempts=(int)get_transient($limit);
        if($attempts>=6)return false;
        set_transient($limit,$attempts+1,HOUR_IN_SECONDS);
        $token=bin2hex(random_bytes(32));
        $record=['email'=>$email,'first_name'=>wp_html_excerpt(sanitize_text_field($name),100),'source'=>$source,
            'wording'=>$source==='checkout'?'Email me Dark Trooper Recordings news about music, merchandise, offers, radio and education. I can unsubscribe at any time.':self::CONSENT,
            'topics'=>$topics,'requested'=>$now,'proof'=>hash('sha256',$token),'status'=>'pending','confirmed'=>0];
        $old=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE email=%s",$email));
        if($old){
            if($old->status==='active'||$old->requested>$now-3600)return false;
            $ok=$wpdb->update($table,$record,['id'=>$old->id,'status'=>$old->status,'requested'=>$old->requested]);
        }else $ok=$wpdb->insert($table,$record);
        if(!$ok)return false;
        $url=add_query_arg('key',$token,self::url('confirm'));
        return wp_mail($email,'Confirm your Dark Trooper subscription',"Please confirm within 24 hours. If you did not request this, ignore this message.\n\n".$url);
    }
    static function confirm($token){
        global $wpdb;
        if(!get_option('dtrms_mail_enabled')||!preg_match('/^[a-f0-9]{64}$/D',$token))return false;
        $table=self::table();$proof=hash('sha256',$token);
        $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE proof=%s AND status='pending' AND requested>=%d",$proof,time()-DAY_IN_SECONDS));
        if(!$row)return false;
        $manage=bin2hex(random_bytes(32));
        if(!$wpdb->update($table,['status'=>'active','confirmed'=>time(),'proof'=>hash('sha256',$manage)],['id'=>$row->id,'status'=>'pending','proof'=>$proof]))return false;
        wp_mail($row->email,'Welcome to Dark Trooper Recordings',"Your subscription is confirmed. Keep this private link to change your interests or unsubscribe.\n\n".add_query_arg('key',$manage,self::url('manage')));
        return true;
    }
    static function withdraw($id,$proof){
        global $wpdb;
        return $wpdb->update(self::table(),['status'=>'unsubscribed','withdrawn'=>time(),'proof'=>'','first_name'=>''],['id'=>$id,'proof'=>$proof,'status'=>'active']);
    }
    private static function page($title,$body){
        header('Content-Type: text/html; charset=UTF-8');
        echo '<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.esc_html($title).'</title>
        <style>body{background:#0b100e;color:#eef6ee;font:17px/1.5 system-ui;margin:auto;padding:22px;max-width:660px;overflow-wrap:anywhere}section,details{background:#17221c;border:1px solid #334439;border-radius:16px;padding:18px;margin:16px 0}a,summary,strong{color:#a2f481}button,input,textarea,select{font:inherit;padding:11px;border-radius:10px;border:none;max-width:100%;box-sizing:border-box}input:not([type=checkbox]),textarea,select{width:100%;margin-bottom:12px}button{background:#9ced72;color:#0a180e;margin:8px 0;font-weight:bold}button,summary{cursor:pointer}small{color:#bccabe}fieldset{border:0;padding:0}h1{line-height:1.15}</style><body><strong>DARK TROOPER RECORDINGS</strong><h1>'.esc_html($title).'</h1>'.$body.'</body></html>';
        exit;
    }
    static function route(){
        global $wpdb;
        if(!isset($_GET['dtrms_mail'])||!is_string($_GET['dtrms_mail']))return;
        nocache_headers();header('Referrer-Policy: no-referrer');header('X-Robots-Tag: noindex, nofollow');header('X-Frame-Options: DENY');
        if(!is_ssl())wp_die('HTTPS required.',403);
        $mode=$_GET['dtrms_mail'];$post=$_SERVER['REQUEST_METHOD']==='POST';
        if($mode==='desk'){
            if(!DTRMS_Access::allowed())wp_die('Studio access required.',403);
            self::desk($post);
        }
        $home='<p><a href="'.esc_url(home_url('/')).'">Return to website</a></p>';
        if($mode==='join'&&$post){
            if(!wp_verify_nonce(self::field('join_key'),'dtr-join')||!get_option('dtrms_mail_enabled'))self::page('Refresh the signup page','Please reload the form and try again.'.$home);
            if(self::field('agree')!=='yes'||!self::interests()||!is_email(self::field('email')))self::page('Check your details','Go back and enter a valid email, select a topic and confirm your consent.'.$home);
            if(!self::field('contact_site'))self::request(self::field('email'),self::field('first'),self::interests(),'signup');
            self::page('Check your inbox','If a new confirmation is needed, look for our email. Check spam too. If nothing arrives, try again in an hour.'.$home);
        }
        $token=is_string($_GET['key']??null)?$_GET['key']:'';
        if(!preg_match('/^[a-f0-9]{64}$/D',$token))self::page('Invalid link',$home);
        $proof=hash('sha256',$token);
        $nonce=wp_nonce_field('dtr-mail-'.$proof,'mail_key',false,false);
        if($post&&!wp_verify_nonce(self::field('mail_key'),'dtr-mail-'.$proof))self::page('Reopen your email link',$home);
        if($mode==='confirm'){
            if(!$post)self::page('Confirm your subscription','<form method="post">'.$nonce.'<button>Confirm subscription</button></form>');
            self::page(self::confirm($token)?'You’re subscribed':'Link expired or already used',$home);
        }
        $table=self::table();
        $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE proof=%s AND status='active'",$proof));
        if(!$row||$mode!=='manage')self::page('Link no longer active',$home);
        if($post){
            if(self::field('task')==='stop')self::page(self::withdraw($row->id,$proof)?'You’re unsubscribed':'Reopen your link',$home);
            if(self::interests()){
                $ok=$wpdb->update($table,['topics'=>self::interests()],['id'=>$row->id,'status'=>'active','proof'=>$proof]);
                self::page($ok===false?'Please try again':'Preferences saved',$home);
            }
        }
        self::page('Email preferences','<form method="post">'.$nonce.self::choices(explode(',',$row->topics)).'<button>Save selected topics</button><hr><button name="task" value="stop">Unsubscribe from all emails</button></form>');
    }
    private static function shop_available(){
        return function_exists('wc_get_product')&&current_user_can('edit_products');
    }
    private static function product($id){
        if(!self::shop_available()||!DTRMS_Shop::accessible($id))return null;
        $item=wc_get_product($id);
        if(!$item)return null;
        $row=DTRMS_Shop::row($item);
        $row['priceLabel']='';
        if($item->is_type('simple')&&$item->get_price()!==''){
            $amount=wc_get_price_to_display($item);
            $row['priceLabel']=html_entity_decode(wp_strip_all_tags(wc_price($amount)),ENT_QUOTES,'UTF-8');
        }
        $row['image']=wp_get_attachment_image_url($item->get_image_id(),'medium_large')?:'';
        return self::product_copy($row);
    }
    static function product_copy($p){
        if(($p['status']??'')!=='publish'||($p['passwordProtected']??true)!==false||empty($p['inStock'])||empty($p['title'])||empty($p['id'])||
            !in_array($p['visibility']??'',['visible','catalog','search','hidden'],true)||strpos($p['link']??'','https://')!==0)return null;
        $name=sanitize_text_field($p['title']);
        $topic=preg_match('/\b(mentoring|coaching|course|academy|tuition|lessons?)\b/i',$name)?'education':(preg_match('/\b(vinyl|album|ep|single|remix|download|track)\b/i',$name)?'music':'shop');
        $leads=['education'=>'Interested in developing your skills?','music'=>'Looking for your next listen?','shop'=>'Take a closer look at the Dark Trooper collection.'];
        $actions=['education'=>'Explore the course','music'=>'Explore the release','shop'=>'View product'];
        $description=sanitize_textarea_field(strip_shortcodes($p['summary']??''));
        $body=$leads[$topic]."\n\n".$name.($description?"\n\n".$description:'')."\n\n".'Follow the link below for current pricing and availability.';
        $card=['id'=>(int)$p['id'],'title'=>$name,'visibility'=>$p['visibility'],'price'=>sanitize_text_field($p['priceLabel']??''),'sale'=>!empty($p['onSale']),'action'=>$actions[$topic],
            'image'=>strpos($p['image']??'','https://')===0?esc_url_raw($p['image'],['https']):''];
        return ['subject'=>wp_html_excerpt($name.' | Dark Trooper Recordings',150),'topic'=>$topic,'body'=>$body,'url'=>$p['link'],'product'=>$card,
            'snapshot'=>hash('sha256',wp_json_encode([$card,$p['link'],$description,$p['price']??'',$p['saleEndsOn']??'']))];
    }
    private static function picker($nonce,$search){
        $out='<details '.($search?'open':'').'><summary>Let Dex write a product email</summary><form method="post">'.$nonce.'<label>Product name or sku:code<input name="product_query" maxlength="100" value="'.esc_attr(self::field('product_query')).'"></label><button name="task" value="search">Find products</button></form>';
        if($search){
            $query=DTRMS_Shop::search_args(['post_type'=>'product','post_status'=>'publish','has_password'=>false,'numberposts'=>24,'fields'=>'ids'],sanitize_text_field(self::field('product_query')));
            $options='';
            foreach(get_posts($query) as $id){
                $candidate=self::product($id);
                if(!$candidate)continue;
                $card=$candidate['product'];
                $label=$card['visibility']==='visible'?'':($card['visibility']==='hidden'?'Hidden · ':'Limited visibility · ');
                $options.='<option value="'.(int)$id.'">'.esc_html($label.$card['title']).'</option>';
            }
            $out.=$options?'<form method="post">'.$nonce.'<select required name="product_id" aria-label="Product"><option value="">Choose a product</option>'.$options.'</select><button name="task" value="generate">Prepare email</button></form>':'<p>No eligible products here. Try a more specific name or SKU.</p>';
        }
        return $out.'</details>';
    }
    private static function card($draft){
        $p=$draft['product']??null;
        if(!$p)return '';
        $image=!empty($draft['art'])&&$p['image']?'<img src="'.esc_url($p['image']).'" alt="'.esc_attr($p['title']).'" style="width:100%;max-width:480px;height:auto;display:block;margin:16px auto">':'';
        return $image.'<p style="color:#a2f481">'.esc_html($p['price']?($p['sale']?'Offer price · ':'').$p['price']:'See current prices in the shop').'</p>';
    }
    private static function preview($draft){
        $url=$draft['url'];
        return '<div style="padding:24px;background:#111c16;color:#fff;font:17px/1.6 Arial,sans-serif"><b style="color:#a2f481">DARK TROOPER RECORDINGS</b><h2>'.esc_html($draft['subject']).'</h2><p>'.nl2br(esc_html($draft['body'])).'</p>'.
            self::card($draft).($url?'<a style="display:inline-block;background:#9ced72;color:#111;padding:12px 20px;text-decoration:none" href="'.esc_url($url).'">'.esc_html($draft['product']['action']??'Find out more').'</a>':'').'<p>Preview only · No subscribers will receive this test.</p></div>';
    }
    static function sources($state){
        $sources=[];
        foreach(array_reverse((array)($state['campaigns']??[])) as $campaign){
            foreach(array_reverse((array)($campaign['drafts']??[])) as $draft){
                if(!in_array($draft['kind']??'',['Facebook post','Instagram post'],true)||empty($draft['approved'])||!is_string($draft['text']??null)||!trim($draft['text']))continue;
                $subject=wp_html_excerpt(sanitize_text_field($campaign['name']??''),150);
                $link=$draft['post']['postLink']??$campaign['link']??'';
                $body=sanitize_textarea_field($draft['text']);
                $id=hash('sha256',wp_json_encode([$subject,$body,$link,$draft['kind']]));
                $sources[$id]=['subject'=>$subject,'body'=>$body,'url'=>is_string($link)&&strpos($link,'https://')===0?esc_url_raw($link,['https']):'','kind'=>$draft['kind']];
                if(count($sources)>=30)return $sources;
            }
        }
        return $sources;
    }
    private static function desk($post){
        global $wpdb;
        $admin=current_user_can('manage_options');
        $table=self::table();$uid=get_current_user_id();$notice='';
        $sources=self::sources(get_user_meta($uid,DTR_Marketing_Studio::META,true));
        $copy=null;$task='';
        $key='_dtrms_newsletter_draft_'.get_current_blog_id();
        $draft=get_user_meta($uid,$key,true);
        if(!is_array($draft))$draft=['subject'=>'','body'=>'','url'=>'','topic'=>'music'];
        if($post){
            check_admin_referer('dtr-mail-desk');
            $task=self::field('task');
            if($admin&&$task==='settings'){
                if(self::field('enable')&&!self::install())wp_die('Could not create the local mailing list.');
                update_option('dtrms_mail_enabled',self::field('enable')==='yes');
                update_option('dtrms_mail_checkout',self::field('checkout')==='yes');
                $notice='Settings saved.';
            }
            if($admin&&$task==='remove'){
                $n=self::withdraw(absint(self::field('subscriber')),self::field('proof'));
                $notice=$n?'Subscription stopped.':'No change.';
            }
            if($task==='blank')$copy=['subject'=>'','body'=>'','url'=>'','topic'=>'music'];
            if($task==='generate'){
                $copy=self::product(absint(self::field('product_id')));
                $notice=$copy?'Dex prepared a draft. Check the wording, audience and price before saving.':'Product unavailable. Check stock and access.';
            }
            if($task==='reuse'){
                $copy=$sources[self::field('source')]??null;
                $notice=$copy?'Review the wording, audience and link. Your saved draft changes only when you save.':'This post changed. Choose another post.';
            }
            if($task==='save'){
                $draft=['subject'=>wp_html_excerpt(sanitize_text_field(self::field('subject')),150),'body'=>sanitize_textarea_field(self::field('body')),'url'=>esc_url_raw(self::field('url'),['https']),'topic'=>self::field('topic')];
                if(!$draft['subject']||!$draft['body']||!isset(self::TOPICS[$draft['topic']])||strlen($draft['body'])>30000||($draft['url']&&!wp_http_validate_url($draft['url'])))wp_die('Check subject, message and link.');
                if(self::field('product_id')){
                    $fresh=self::product(absint(self::field('product_id')));
                    if(!$fresh||!hash_equals($fresh['snapshot'],self::field('snapshot'))||$draft['url']!==$fresh['url'])wp_die('The product changed or is unavailable. Prepare the email again before saving.');
                    if($fresh['product']['visibility']!=='visible'&&self::field('direct')!=='yes')wp_die('Confirm the limited visibility link before saving.');
                    $draft['product']=$fresh['product'];
                    $draft['snapshot']=$fresh['snapshot'];
                    $draft['art']=self::field('art')==='yes';
                }
                update_user_meta($uid,$key,wp_slash($draft));
                $notice=get_user_meta($uid,$key,true)===$draft?'Saved your draft.':'Could not save. Please try again.';
            }
            if($task==='test'&&$draft['subject']&&hash_equals(hash('sha256',wp_json_encode($draft)),self::field('version'))){
                if(!empty($draft['product'])){
                    $fresh=self::product($draft['product']['id']);
                    if(!$fresh||!hash_equals($fresh['snapshot'],$draft['snapshot']))wp_die('The shop details changed. Prepare a fresh product email before testing.');
                }
                if(get_transient('dtrms_test_'.$uid))$notice='Wait one minute between tests.';
                else{
                    set_transient('dtrms_test_'.$uid,1,60);
                    $notice=wp_mail(wp_get_current_user()->user_email,'[Test] '.sanitize_text_field($draft['subject']),self::preview($draft),['Content-Type: text/html; charset=UTF-8'])?'Test handed to WordPress for delivery.':'WordPress could not send the test.';
                }
            }
        }
        $nonce=wp_nonce_field('dtr-mail-desk','_wpnonce',false,false);
        $on=get_option('dtrms_mail_enabled');
        $out='<a href="'.esc_url(DTR_Marketing_Studio::studio_url()).'">← Studio</a><p role="status">'.esc_html($notice).'</p>';
        if($admin)$out.='<details '.(!$on?'open':'').'><summary>Newsletter setup</summary><form method="post">'.$nonce.'<p><label><input type="checkbox" name="enable" value="yes" '.checked($on,true,false).'> Enable local signup</label></p><p><label><input type="checkbox" name="checkout" value="yes" '.checked(get_option('dtrms_mail_checkout'),true,false).'> Offer signup at classic WooCommerce checkout</label></p><button name="task" value="settings">Save settings</button><p>Paste this into an Elementor Shortcode widget</p><code>[dtr_newsletter_signup]</code></form></details>';
        if(self::shop_available())$out.=self::picker($nonce,$task==='search');
        if($copy)$draft=$copy+['topic'=>$draft['topic']];
        $options='';
        foreach(self::TOPICS as $topic=>$label){
            $count=$on?(int)$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $table WHERE status='active' AND FIND_IN_SET(%s,topics)",$topic)):0;
            $options.='<option value="'.$topic.'" '.selected($draft['topic'],$topic,false).'>'.esc_html($label).($on?' · '.$count.' confirmed':'').'</option>';
        }
        if($sources){
            $out.='<details><summary>Start from an approved social post</summary><form method="post">'.$nonce.'<select aria-label="Approved post" name="source">';
            foreach($sources as $id=>$item)$out.='<option value="'.esc_attr($id).'">'.esc_html($item['subject'].' · '.$item['kind'].' · '.wp_html_excerpt($item['body'],45)).'</option>';
            $out.='</select><button name="task" value="reuse">Use this post</button></form></details>';
        }
        $extra='';
        if(!empty($draft['product'])){
            $product=$draft['product'];
            $extra='<input type="hidden" name="product_id" value="'.(int)$product['id'].'"><input type="hidden" name="snapshot" value="'.esc_attr($draft['snapshot']).'"><p>'.esc_html($product['title'].' · '.($product['price']?:'See shop for current prices')).'</p>';
            if($product['visibility']!=='visible')$extra.='<p><label><input type="checkbox" name="direct" value="yes" required> I intend to promote this hidden or limited-visibility product by direct link.</label></p>';
            if($product['image'])$extra.='<p><label><input type="checkbox" name="art" value="yes" '.checked(!empty($draft['art']),true,false).'> Include the shop image. I have permission to use it.</label></p>';
            $out.='<form method="post">'.$nonce.'<button name="task" value="blank">Start a plain newsletter</button></form>';
        }
        $out.='<section><strong>Your newsletter draft</strong><p>Save and preview before testing. Subscriber sending is off.</p><form method="post">'.$nonce.'<label>Audience<select name="topic">'.$options.'</select></label><label>Subject<input name="subject" required maxlength="150" value="'.esc_attr($draft['subject']).'"></label><label>Message<textarea required name="body" rows="7">'.esc_textarea($draft['body']).'</textarea></label>'.$extra.'<label>Button link<input '.($extra?'readonly':'').' type="url" name="url" placeholder="https://" value="'.esc_attr($draft['url']).'"></label><button name="task" value="save">Save and preview</button></form></section>';
        if(!$copy&&$draft['subject'])$out.='<section><strong>Saved preview</strong>'.self::preview($draft).'<form method="post">'.$nonce.'<input type="hidden" name="version" value="'.esc_attr(hash('sha256',wp_json_encode($draft))).'"><button name="task" value="test">Email saved preview to myself</button></form></section>';
        if($admin&&$on){
            $page=max(1,absint($_GET['pg']??1));$offset=($page-1)*25;
            $out.='<details><summary>Subscribers · page '.$page.'</summary>';
            $rows=$wpdb->get_results($wpdb->prepare("SELECT * FROM $table ORDER BY id DESC LIMIT 26 OFFSET %d",$offset));
            foreach(array_slice($rows,0,25) as $r){
                $out.='<p>'.esc_html($r->email.' · '.$r->status).'<br><small>'.esc_html($r->source.' · '.$r->topics.' · requested '.gmdate('d/m/Y',$r->requested)).'</small></p>';
                if($r->status==='active')$out.='<details><summary>Manage</summary><form method="post">'.$nonce.'<input type="hidden" name="subscriber" value="'.(int)$r->id.'"><input type="hidden" name="proof" value="'.esc_attr($r->proof).'"><button name="task" value="remove">Unsubscribe this address</button></form></details>';
            }
            foreach([$page-1,$page+1] as $n)if($n>0&&($n<$page||count($rows)>25))$out.=' <a href="'.esc_url(add_query_arg('pg',$n,self::url())).'">Page '.$n.'</a>';
            $out.='</details>';
        }
        self::page('Email marketing',$out);
    }
}
