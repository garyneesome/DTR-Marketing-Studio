<?php
if (!defined('ABSPATH')) exit;

require_once __DIR__.'/newsletter-setup.php';
require_once __DIR__.'/business-scope.php';

final class DTRMS_Newsletter {
    use DTRMS_Newsletter_Setup;
    private static $signup_rendered=false;
    const TOPICS=['music'=>'Music releases','shop'=>'Merchandise and offers','radio'=>'Radio and events','education'=>'Mentoring and education'];
    const CONSENT='I agree to receive marketing emails from Dark Trooper Recordings about my selected topics. I can unsubscribe at any time.';
    const CHECKOUT_CONSENT='Email me Dark Trooper Recordings news about music, merchandise, offers, radio and education. I can unsubscribe at any time.';
    const WELCOME='dtrms_newsletter_welcome';
    const BLOCK_OPT_IN='dtr-marketing-studio/newsletter-opt-in';
    // Request-local only. Never use an earlier draft's saved checkbox as consent.
    private static $block_opt_in_order=0;
    // A single non-autoloaded job. All transitions use the same database lock.
    const UPLOAD_LIMIT=2000000;
    const JOB='dtrms_newsletter_job';
    const TICK='dtrms_newsletter_tick';
    const BRAND='dtrms_newsletter_business_brand';
    const BUSINESS_TOPICS=['business_updates'=>'Business news and updates','business_offers'=>'Products, services and offers','business_events'=>'Events and appointments','business_tips'=>'Helpful tips and guides'];
    private static function brand(){
        $value=get_option(self::BRAND,[]);
        return is_array($value)&&is_string($value['name']??null)&&trim($value['name'])!==''&&is_string($value['type']??null)?$value:['name'=>'Dark Trooper Recordings','type'=>'dtr'];
    }
    private static function business_mail(){return self::brand()['type']!=='dtr';}
    private static function brand_name(){return self::brand()['name'];}
    // Keep the existing consent categories and stored topic keys. Examples merely
    // explain those categories; changing a business never migrates subscriptions.
    private static function sector_email(){
        $rows=[
            'hair'=>['Salon news','Treatments and haircare products','Appointments and consultations','Haircare advice','Thank you for joining us. Look out for the salon updates you have chosen, and manage your preferences whenever you like.'],
            'coffee'=>['Café news','Menu favourites and specials','Café events and visits','Coffee and baking tips','Thank you for joining us. We look forward to sharing the café news and menu updates you have chosen. You can update your interests at any time.'],
            'property'=>['Agency and local property news','Listings and property services','Viewings and open houses','Buying, selling and letting guides','Thank you for subscribing. We’ll share property news and guidance based on your selected interests. You can change those interests whenever you like.'],
            'retail'=>['Shop news','Collections and product offers','Shop visits and events','Gift and product guides','Thank you for supporting our shop. We’ll share the product news and updates you have chosen.'],
            'online'=>['Store news and stock updates','Products and collections','Launch events','Product guides and care tips','Thank you for joining our store updates. We’ll share news about the interests you selected, and you can change them whenever you like.'],
            'restaurant'=>['Restaurant news','Menus and dining offers','Reservations and events','Food and dining guides','Thank you for joining us. We look forward to sharing the dining updates you requested. You can update your preferences any time.'],
            'pub'=>['Venue news','Food and drink offers','Quiz nights and confirmed events','Venue and food guides','Thank you for joining us. Look out for the venue updates you have chosen, and manage your preferences whenever you like.'],
            'services'=>['Business and service news','Services and offers','Appointments and consultations','Customer advice and guides','Thank you for subscribing. We’ll share service updates and helpful information according to your chosen interests.'],
            'music'=>['Studio and release news','Recording and mixing services','Studio sessions and events','Production and recording tips','Thank you for joining our studio updates. We’ll share the recording, production and music news you have chosen.'],
            'custom'=>['Business news','Products and services','Events and appointments','Helpful customer guides','Thank you for joining us. We’ll share updates about the interests you selected.']
        ];
        return $rows[self::brand()['type']]??$rows['custom'];
    }
    private static function email_accent(){
        $colours=['dtr'=>'#a2f481','music'=>'#a2f481','hair'=>'#f8afca','coffee'=>'#ffd0a4','property'=>'#a8d9ff','retail'=>'#ffb7a5','online'=>'#c5b9ff','restaurant'=>'#d7e8a4','pub'=>'#ffd27e','services'=>'#9de7e5','custom'=>'#b5d7f0'];
        return $colours[self::brand()['type']]??$colours['custom'];
    }
    private static function topics(){
        if(!self::business_mail())return self::TOPICS;
        $topics=self::BUSINESS_TOPICS;$examples=self::sector_email();$i=0;
        foreach($topics as $key=>$label)$topics[$key]=$label.' (e.g. '.lcfirst($examples[$i++]).')';
        return $topics;
    }
    private static function consent($checkout=false){
        if(!self::business_mail())return $checkout?self::CHECKOUT_CONSENT:self::CONSENT;
        return $checkout?'Email me '.self::brand_name().' news about its products, services, offers, events and helpful tips. I can unsubscribe at any time.':'I agree to receive marketing emails from '.self::brand_name().' about my selected topics. I can unsubscribe at any time.';
    }
    private static function brand_key(){return hash('sha256',wp_json_encode(self::brand()));}
    private static function join_nonce($origin){return 'dtr-join-'.$origin.(self::business_mail()?'-'.self::brand_key():'');}
    private static function block_field(){return self::business_mail()?'dtr-marketing-studio/business-newsletter-opt-in':self::BLOCK_OPT_IN;}
    private static function workspace_brand($state){
        $profile=$state['businessProfile']??null;$name=$state['brand']??'';
        if(!is_array($profile)||!in_array($profile['id']??'', ['hair','coffee','property','retail','online','restaurant','pub','services','custom','music'],true)||!is_string($name)||trim($name)==='')return null;
        $name=wp_html_excerpt(sanitize_text_field($name),120);
        if(!$name||strcasecmp($name,'Dark Trooper Recordings')===0)return null;
        $brand=['name'=>$name,'type'=>$profile['id']];
        if($profile['id']==='custom')$brand['label']=wp_html_excerpt(sanitize_text_field(is_string($profile['label']??null)?$profile['label']:'Custom business'),100)?:'Custom business';
        return $brand;
    }
    private static function can_brand(){
        global $wpdb;
        // Never convert a list, even withdrawn or pending records, or repurpose a saved queue.
        if(get_option(self::BRAND)||get_option('dtrms_mail_enabled')||get_option(self::JOB)||get_option(self::WELCOME))return false;
        if(!self::exists()||$wpdb->last_error)return false;
        $count=$wpdb->get_var('SELECT COUNT(*) FROM '.self::table());
        return !$wpdb->last_error&&($count==='0'||$count===0);
    }
    // A first-time administrator may name a genuinely unused list, without
    // installing tables merely to display a setup page. Existing consent,
    // even inactive/pending records, always prevents changing the identity.
    private static function can_begin_brand($workspace){
        global $wpdb;
        if(!current_user_can('manage_options')||!self::workspace_brand($workspace)||get_option(self::BRAND)||get_option('dtrms_mail_enabled')||get_option(self::JOB)||get_option(self::WELCOME))return false;
        $exists=self::exists();
        if(!empty($wpdb->last_error))return false;
        return !$exists||self::can_brand();
    }
    private static function wrong_workspace_page($workspace){
        $out='<nav class="dm-nav" aria-label="Email marketing"><a href="'.esc_url(DTR_Marketing_Studio::studio_url()).'">&larr; Studio</a></nav><section class="dm-hero"><span class="dm-kicker">CHECK BUSINESS IDENTITY</span><h2>This mailing list belongs to a different workspace</h2><p>Return to the workspace for <strong>'.esc_html(self::brand_name()).'</strong> to view its drafts, subscriber settings, sending queue and reports. Nothing has been changed.</p><a class="dm-button" href="'.esc_url(add_query_arg('dtrms_switch_business','1',DTR_Marketing_Studio::studio_url())).'">Choose the correct business in Studio</a></section>';
        if(self::can_begin_brand($workspace)){
            $brand=self::workspace_brand($workspace);
            $out.='<section class="dm-option"><h3>Set up a new mailing list for '.esc_html($brand['name']).'</h3><p>This is only available for an unused mailing list. Existing subscribers and permission records cannot be transferred.</p><form method="post" action="'.esc_url(self::mail_screen('setup')).'">'.wp_nonce_field('dtr-mail-desk','_wpnonce',false,false).self::setup_check('confirm_business_mail','This is a new mailing list for '.$brand['name'],false).'<button name="task" value="business_mail_brand">Use this business for email</button></form></section>';
        }
        self::page('Email marketing',$out);
    }
    private static function workspace_can_send($state){
        $profile=self::workspace_brand($state);
        if(!self::business_mail()){
            $id=$state['businessProfile']['id']??'';
            return !$id||($id==='dtr'&&(empty($state['brand'])||strcasecmp(trim($state['brand']),self::brand_name())===0));
        }
        $brand=self::brand();
        return $profile&&$profile['type']===$brand['type']&&strcasecmp($profile['name'],$brand['name'])===0
            &&(empty($brand['label'])||strcasecmp($profile['label']??'',$brand['label'])===0);
    }
    public static function identity_status($state){
        return ['emailBrand'=>self::brand_name(),'identityMatches'=>(bool)self::workspace_can_send($state)];
    }
    private static function campaign_matches_brand($state,$c){
        if(!is_array($c)||!self::workspace_can_send($state))return false;
        $type=$c['businessType']??'';
        $identity=$c['businessBrand']??$c['identity']['name']??'';
        if(!self::business_mail()){
            // Untyped legacy DTR campaigns still work. An explicitly separate
            // recording studio, however, is never a DTR subscriber source.
            if($type&&!in_array($type,['dtr','Dark Trooper Recordings'],true))return false;
            if(!empty($c['businessBrand'])&&strcasecmp($c['businessBrand'],self::brand_name())!==0)return false;
            if(!empty($state['businessProfile']))return DTRMS_Business_Scope::campaign($state,$c);
            return true;
        }
        return $type!==''&&is_string($identity)&&trim($identity)!==''&&strcasecmp(trim($identity),self::brand_name())===0
            &&DTRMS_Business_Scope::campaign($state,$c);
    }
    private static function campaign_topic($type){
        if(self::business_mail()){
            // Explicit sector types take precedence over ambiguous words like
            // "launch", "service" or "event". Never expand a recipient's topics.
            $specific=[
                'hair'=>['Before & after'=>'business_offers','Appointments'=>'business_events','Salon service'=>'business_offers'],
                'coffee'=>['Seasonal special'=>'business_offers','Menu highlight'=>'business_offers','Local event'=>'business_events'],
                'property'=>['Lettings promotion'=>'business_offers','Valuation service'=>'business_offers','Market update'=>'business_tips','Property listing'=>'business_offers','Open house'=>'business_events'],
                'retail'=>['New arrivals'=>'business_offers','Seasonal collection'=>'business_offers','Shop event'=>'business_events'],
                'online'=>['Restock'=>'business_offers','Collection launch'=>'business_offers','Product guide'=>'business_tips'],
                'restaurant'=>['Takeaway promotion'=>'business_offers','Seasonal menu'=>'business_offers','Menu launch'=>'business_offers'],
                'pub'=>['Live music'=>'business_events','Quiz night'=>'business_events','Food special'=>'business_offers'],
                'services'=>['Availability'=>'business_events','Customer story'=>'business_tips'],
                'music'=>['Music release'=>'business_updates','Radio show'=>'business_events','Other'=>'business_events']
            ];
            if(isset($specific[self::brand()['type']][$type]))return $specific[self::brand()['type']][$type];
            if(preg_match('/event|show|quiz|open house|appointments|viewing|availability/i',$type))return 'business_events';
            if(preg_match('/guide|education|course|mentor|tip|market update|customer story/i',$type))return 'business_tips';
            if(preg_match('/product|offer|sale|merch|shop|service|menu|dish|restock|listing|collection/i',$type))return 'business_offers';
            return 'business_updates';
        }
        return preg_match('/radio|event|show/i',$type)?'radio':(preg_match('/mentor|education|course/i',$type)?'education':(preg_match('/merch|shop|product/i',$type)?'shop':'music'));
    }
    private static function default_topic(){return self::business_mail()?'business_updates':'music';}
    private static function business_ideas($workspace=null){
        $generic=[['Share a business update','business_updates','Choose a genuine update or introduction.'],['Showcase an offer or service','business_offers','Confirm the exact offer, price or service details.'],['Share a helpful tip','business_tips','Use real advice your customers will find useful.']];
        $specific=[
            'dtr'=>[['Share a music release','music','Confirm the actual release, artist and public listening link.'],['Promote a radio show','radio','Confirm the station, date and broadcast time.'],['Spotlight mentoring or education','education','Describe the real course or mentoring offer.']],
            'hair'=>[['Showcase a salon service','business_offers','Choose a real service and check the booking link.'],['Share available appointments','business_events','Confirm actual available dates and times.'],['Share a haircare tip','business_tips','Explain a genuine tip for your customers.']],
            'coffee'=>[['Showcase a menu favourite','business_offers','Choose a real drink or dish, and verify availability.'],['Invite customers to visit','business_updates','Confirm opening hours and location.'],['Promote a café event','business_events','Confirm the event, date and details.']],
            'property'=>[['Showcase a property','business_offers','Use a real listing and its exact link.'],['Invite customers to a viewing','business_events','Confirm the viewing arrangements.'],['Explain a valuation or buying tip','business_tips','Use verified local information.']],
            'restaurant'=>[['Showcase a dish or menu','business_offers','Choose a real dish and confirm menu details.'],['Invite table bookings','business_events','Confirm actual availability.'],['Share restaurant news','business_updates','Use an accurate business update.']],
            'pub'=>[['Showcase the menu','business_offers','Use a confirmed food offer.'],['Promote an event','business_events','Confirm the event, age rules and date.'],['Share pub news','business_updates','Use a real update.']],
            'retail'=>[['Showcase new arrivals','business_offers','Select actual in-stock products.'],['Invite people to visit','business_events','Confirm shop opening times or an event.'],['Share gift ideas','business_tips','Choose real products and verified details.']],
            'online'=>[['Showcase a product','business_offers','Select an actual product and direct link.'],['Share a stock update','business_updates','Confirm availability.'],['Share a product guide','business_tips','Explain a genuine product benefit.']],
            'services'=>[['Showcase a service','business_offers','Describe a genuine benefit.'],['Share availability','business_events','Confirm appointment times.'],['Answer a customer question','business_tips','Give a helpful, accurate answer.']],
            'music'=>[['Showcase a release','business_updates','Confirm the release and listening link.'],['Promote studio bookings','business_events','Confirm availability and appointment details.'],['Share a production tip','business_tips','Use a genuine technique.']]
        ];
        if(is_array($workspace)&&self::workspace_can_send($workspace)&&($workspace['businessProfile']['id']??'')==='custom'){
            $q=$workspace['businessProfile']['customSettings']??null;
            if(is_array($q)&&is_array($q['offers']??null)&&is_string($q['offers'][0]??null)){
                $offer=wp_html_excerpt(sanitize_text_field($q['offers'][0]),70);
                if($offer!==''){
                    $second=is_string($q['offers'][1]??null)?wp_html_excerpt(sanitize_text_field($q['offers'][1]),70):$offer;
                    return [['Showcase '.$offer,'business_offers','Confirm the real details and public link.'],['Share an update about '.$offer,'business_updates','Confirm what is genuinely new.'],['Share a helpful tip about '.$second,'business_tips','Use verified advice customers can act on.']];
                }
            }
        }
        return $specific[self::brand()['type']]??$generic;
    }
    private static function business_idea_copy($index,$subject,$details,$url,$workspace=null){
        $ideas=self::business_ideas($workspace);
        if(!isset($ideas[$index])||!is_string($subject)||!is_string($details)||!is_string($url))return null;
        $subject=wp_html_excerpt(sanitize_text_field($subject),150);
        $details=sanitize_textarea_field($details);
        if(!$subject||!$details||strlen($details)>3000||strlen($url)>1000||($url&&(!wp_http_validate_url($url)||wp_parse_url($url,PHP_URL_USER)||wp_parse_url($url,PHP_URL_PASS))))return null;
        return ['subject'=>$subject,'body'=>"Hello,\n\n".$details."\n\nThanks for supporting ".self::brand_name().'.','topic'=>$ideas[$index][1],'url'=>$url?esc_url_raw($url,['http','https']):''];
    }
    private static function business_idea_fields($nonce,$workspace){
        if(!is_array($workspace['businessProfile']??null))return '';
        if(!self::workspace_can_send($workspace))return '<p class="dm-notice">This mailing list belongs to '.esc_html(self::brand_name()).'. Use its business workspace before preparing a promotion.</p>';
        $rows='';
        foreach(self::business_ideas($workspace) as $i=>$idea)$rows.='<label class="dm-business-idea"><input type="radio" name="business_idea" value="'.$i.'" '.checked($i===0,true,false).'><span><strong>'.esc_html($idea[0]).'</strong><small>'.esc_html($idea[2]).'</small></span></label>';
        return '<details class="dm-business-start"><summary>Ideas for '.esc_html(self::brand_name()).'</summary><form method="post">'.$nonce.'<div class="dm-business-ideas">'.$rows.'</div><label>Real promotion title<input name="business_subject" required maxlength="150"></label><label>Accurate details<textarea name="business_details" required maxlength="1000" rows="3" placeholder="Describe the actual product, service or event."></textarea></label><label>Destination link (optional)<input type="url" name="business_url" maxlength="1000" value="'.esc_attr($workspace['defaultPromotionUrl']??'').'"></label><button name="task" value="business_idea">Prepare email draft</button></form></details>';
    }
    private static function topics_for($draft){
        if(empty($draft['sections']))return [$draft['topic']];
        return array_values(array_unique(array_column($draft['sections'],'topic')));
    }
    private static function personalised($draft){
        return !empty($draft['sections'])&&!empty($draft['personalised']);
    }
    private static function recipients($draft){
        return self::audience(self::topics_for($draft),self::personalised($draft));
    }
    private static function edition($draft,$allowed){
        if(!self::personalised($draft))return array_diff(self::topics_for($draft),$allowed)?null:$draft;
        $draft['sections']=array_values(array_filter($draft['sections'],static function($section)use($allowed){
            return in_array($section['topic'],$allowed,true);
        }));
        if(!$draft['sections'])return null;
        $draft['topic']=$draft['sections'][0]['topic'];
        return $draft;
    }
    private static function audience($topic,$any=false){
        global $wpdb;
        $topics=(array)$topic;
        if(!$topics||array_diff($topics,array_keys(self::topics())))return [];
        $filters=implode($any?' OR ':' AND ',array_fill(0,count($topics),'FIND_IN_SET(%s,topics)'));
        $table=self::table();
        $rows=$wpdb->get_results($wpdb->prepare("SELECT id,proof,topics FROM $table WHERE status='active' AND ($filters) ORDER BY id LIMIT 501",$topics));
        $ids=[];
        foreach((array)$rows as $row){
            $digest=hash('sha256',$row->proof);
            $ids[$row->id]=$any?['digest'=>$digest,'topics'=>array_values(array_intersect($topics,explode(',',$row->topics)))]:$digest;
        }
        return $ids;
    }
    private static function fingerprint($draft,$ids){
        return hash_hmac('sha256',wp_json_encode([$draft,$ids,get_current_user_id()]),wp_salt());
    }
    private static function arm($when){
        $args=[(int)$when];
        return wp_next_scheduled(self::TICK,$args)||wp_schedule_single_event($when,self::TICK,$args);
    }
    private static function fresh_product($draft,$owner){
        foreach($draft['sections']??[] as $section)if(!self::fresh_product($section,$owner))return false;
        if(empty($draft['product']))return true;
        $p=self::product($draft['product']['id'],$owner);
        return $p&&hash_equals($p['snapshot'],$draft['snapshot']);
    }
    public static function tick(){
        self::transition('tick');
    }
    private static function transition($task,$draft=[],$version='',$start=0,&$result=null){
        global $wpdb;
        $lock='dtrms_mail_'.md5(DB_NAME.$wpdb->prefix);
        if(!$wpdb->get_var($wpdb->prepare('SELECT GET_LOCK(%s,1)',$lock)))return 'Queue busy. Try again shortly.';
        try{
            wp_cache_delete(self::JOB,'options');
            wp_cache_delete('notoptions','options');
            $job=get_option(self::JOB,[]);
            $result=['job'=>self::queue_result_context($job),'saved'=>false];
            $now=time();
            if($task!=='tick'&&!current_user_can('manage_options'))return 'Administrator access required.';
            $active=in_array($job['state']??'',['queued','paused'],true);
            if($task==='queue'){
                if($active)return 'Finish or cancel the current campaign first.';
                if(!get_option('dtrms_mail_enabled')||!get_option('dtrms_mail_limits')||empty($draft['subject'])||empty($draft['body'])||$start<$now-60||$start>$now+90*DAY_IN_SECONDS)return 'Check sending settings and date.';
                $ids=self::recipients($draft);
                if(!$ids||count($ids)>500||!hash_equals(self::fingerprint($draft,$ids),$version))return 'Audience or draft changed. Review the latest preview.';
                $owner=get_current_user_id();
                if(!self::fresh_product($draft,$owner))return 'Product changed. Prepare a new draft.';
                if(!empty($draft['image'])&&($warning=self::image_queue_warning($draft,$owner)))return $warning;
                $identity=[$draft['subject'],$draft['body'],$draft['url'],$draft['topic']];
                if(!empty($draft['sections']))$identity[]=array_map(static function($part){return [$part['subject'],$part['body'],$part['url']];},$draft['sections']);
                $hash=hash('sha256',wp_json_encode($identity));
                $history=array_filter($job['history']??[],static function($at)use($now){return $at>$now-DAY_IN_SECONDS;});
                if(isset($history[$hash]))return 'This newsletter was already queued within 24 hours.';
                $history[$hash]=$now;
                $archive=$job?array_slice(array_merge([self::summary($job)],$job['archive']??[]),0,29):[];
                $job=['opens'=>(bool)get_option('dtrms_mail_opens'),'sales'=>(bool)get_option('dtrms_mail_sales'),'tracked'=>(bool)get_option('dtrms_mail_visits'),'archive'=>$archive,'id'=>wp_generate_uuid4(),'owner'=>$owner,'draft'=>$draft,'state'=>'queued','start'=>max($now+10,$start),'pending'=>$ids,'attempts'=>$job['attempts']??[],'history'=>$history,'total'=>count($ids),'accepted'=>0,'failed'=>0,'skipped'=>0,'uncertain'=>0,'note'=>''];
            }elseif(!$active)return 'No active campaign.';
            elseif($task!=='tick'){
                if(!hash_equals($job['id'],$version))return 'Refresh the campaign first.';
                if($task==='pause')$job['state']='paused';
                elseif($task==='cancel'){$job['state']='cancelled';$job['pending']=[];}
                elseif($task==='resume'&&get_option('dtrms_mail_enabled')&&get_option('dtrms_mail_limits')){
                    $job['state']='queued';$job['note']='';
                }else return 'Check queue settings.';
            }
            if($task!=='tick'){
                if($job['state']==='queued'&&!self::arm(max($now+10,$job['start'])))return 'WordPress could not schedule this job.';
                $saved=update_option(self::JOB,$job,false);
                if($saved&&$task==='queue'&&$job['tracked']){
                    $keep=array_merge([$job['id']],array_column($job['archive'],'id'));
                    $marks=implode(',',array_fill(0,count($keep),'%s'));
                    if(get_option('dtrms_mail_sales_ready'))$wpdb->query($wpdb->prepare("DELETE FROM ".self::sales_table()." WHERE campaign NOT IN ($marks)",$keep));
                    $table=self::visits_table();
                    $wpdb->query($wpdb->prepare("DELETE FROM $table WHERE campaign NOT IN ($marks)",$keep));
                }
                if($saved)$result=['job'=>self::queue_result_context($job),'saved'=>true];
                return $saved?'Campaign '.$job['state'].'.':'No change saved.';
            }
            if($job['state']!=='queued'||$job['start']>$now)return;
            $limits=get_option('dtrms_mail_limits');
            $draft=$job['draft'];
            if(!get_option('dtrms_mail_enabled')||!$limits||!user_can($job['owner'],'manage_options')||!self::fresh_product($draft,$job['owner'])){
                $job['state']='paused';$job['note']='Check settings, owner permissions and product details.';
                update_option(self::JOB,$job,false);return;
            }
            $image=self::email_image($draft,$job['owner']);
            if(!empty($draft['image'])&&!$image){
                $job['state']='paused';$job['note']='The saved email image is unavailable. Check it before sending.';
                update_option(self::JOB,$job,false);return;
            }
            if(!$job['pending']){$job['state']='complete';update_option(self::JOB,$job,false);return;}
            $interval=self::delivery_interval($limits);
            if(!empty($job['attempts'])&&max($job['attempts'])>$now-$interval){self::arm(max($job['attempts'])+$interval);return;}
            $job['attempts']=array_values(array_filter($job['attempts'],static function($at)use($now){return $at>$now-DAY_IN_SECONDS;}));
            $hour=array_values(array_filter($job['attempts'],static function($at)use($now){return $at>$now-HOUR_IN_SECONDS;}));
            $next=$now+$interval;
            if(count($hour)>=$limits['hour'])$next=max($next,$hour[0]+HOUR_IN_SECONDS+1);
            if(count($job['attempts'])>=$limits['day'])$next=max($next,$job['attempts'][0]+DAY_IN_SECONDS+1);
            if(!self::arm($next)){
                $job['state']='paused';$job['note']='Check WordPress scheduled events.';update_option(self::JOB,$job,false);return;
            }
            if(count($hour)>=$limits['hour']||count($job['attempts'])>=$limits['day'])return;
            $id=array_key_first($job['pending']);$digest=$job['pending'][$id];
            $table=self::table();
            $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE id=%d AND status='active'",$id));
            if($wpdb->last_error)return;
            unset($job['pending'][$id]);
            $allowed=$row?explode(',',$row->topics):[];
            if(self::personalised($draft)){
                $allowed=array_intersect($allowed,$digest['topics']??[]);
                $digest=$digest['digest']??'';
            }
            $edition=self::edition($draft,$allowed);
            if(!$row||!$edition||!hash_equals($digest,hash('sha256',$row->proof))||!is_email($row->email)){
                $job['skipped']++;
            }else{
                // Persist the claim before SMTP. An interrupted send is never retried.
                $job['uncertain']++;$job['attempts'][]=$now;
                if(!update_option(self::JOB,$job,false))return;
                $url=add_query_arg(['member'=>$id,'key'=>self::signature($row)],self::url('manage'));
                if(!empty($job['tracked'])&&get_option('dtrms_mail_visits'))$edition=self::tag_links($edition,$job['id'],!empty($job['sales'])&&get_option('dtrms_mail_sales'));
                $html=self::preview($edition,$url,$image,true).self::open_image($job,$row);
                try{
                    [$ok,$hint]=self::mail_result($row->email,sanitize_text_field($draft['subject']),$html,$image);
                    $job['uncertain']--;
                    if($ok)$job['accepted']++;
                    else{$job['failed']++;$job['state']='paused';$job['note']='WordPress rejected a message. '.$hint.' If using FluentSMTP, review Email Logs before taking further action. Do not resend the whole campaign.';}
                }catch(Throwable $e){
                    // The mailer may have received it. Keep the persisted claim and stop the remaining queue.
                    $job['state']='paused';
                    $job['note']='WordPress could not confirm the mailer’s response. Check your mail logs before resuming. This attempt will not be retried.';
                }
            }
            if(!$job['pending'])$job['state']='complete';
            update_option(self::JOB,$job,false);
        }finally{$wpdb->get_var($wpdb->prepare('SELECT RELEASE_LOCK(%s)',$lock));}
    }
    private static function signature($row){
        return hash_hmac('sha256','newsletter:'.$row->id.':'.$row->proof,wp_salt('auth'));
    }
    private static function mail_result($to,$subject,$html,$image=null){
        $diagnosis='connection';
        $capture=static function($error)use(&$diagnosis,$to,$subject){
            if(!is_wp_error($error))return;
            $data=$error->get_error_data();
            if(is_array($data)&&array_values((array)($data['to']??[]))===[$to]&&($data['subject']??null)===$subject){
                $diagnosis=self::failure_code($error->get_error_message());
            }
        };
        $embedded=false;
        $attach=static function($mailer)use($image,$to,$subject,$html,&$embedded){
            if($mailer->Subject!==$subject||$mailer->Body!==$html||array_column($mailer->getToAddresses(),0)!==[$to])return;
            $name='newsletter-artwork.'.($image['mime']==='image/png'?'png':'jpg');
            if(!$mailer->addStringEmbeddedImage(base64_decode($image['payload'],true),$image['cid'],$name,'base64',$image['mime'])){
                throw new RuntimeException('Email artwork could not be attached.');
            }
            $embedded=true;
        };
        if($image)add_action('phpmailer_init',$attach);
        add_action('wp_mail_failed',$capture);
        try{$ok=wp_mail($to,$subject,$html,['Content-Type: text/html; charset=UTF-8']);}
        finally{
            if($image)remove_action('phpmailer_init',$attach);
            remove_action('wp_mail_failed',$capture);
        }
        // A replacement transport may bypass PHPMailer. Do not claim the image went out,
        // and do not automatically retry a message the transport may already have accepted.
        if($ok&&$image&&!$embedded)throw new RuntimeException('Mailer did not confirm the inline image.');
        return [(bool)$ok,self::mail_advice($diagnosis),$diagnosis];
    }
    private static function preview_test_notice($to,$draft,&$outcome=null,&$diagnosis=null){
        $outcome=$diagnosis=null;
        if(!is_email($to))return 'Your WordPress account needs a valid email address before you can send yourself a test.';
        $image=!empty($draft['image'])?self::email_image($draft,get_current_user_id()):null;
        if(!empty($draft['image'])&&!$image){
            $outcome='rejected';
            return 'The email image is unavailable. Edit the draft to replace or remove it. Nothing was sent.';
        }
        [$ok,$hint,$code]=self::mail_result($to,'[Test] '.sanitize_text_field($draft['subject']),self::preview($draft,'',$image,true),$image);
        $outcome=$ok?'accepted':'rejected';
        if(!$ok)$diagnosis=$code;
        return $ok
            ? 'Test accepted by WordPress. Check your inbox and junk folder. No subscribers were contacted.'
            : 'WordPress could not send the test. '.$hint.' If using FluentSMTP, review Email Logs. No subscribers were contacted.';
    }
    private static function preview_key(){
        return '_dtrms_newsletter_test_'.get_current_blog_id();
    }
    private static function preview_signature($draft,$to){
        return hash_hmac('sha256',wp_json_encode(self::business_mail()?[$draft,strtolower($to),self::brand_key()]:[$draft,strtolower($to)]),wp_salt('auth'));
    }
    private static function preview_request_signature($uid,$draft,$to){
        return hash_hmac('sha256',wp_json_encode(self::business_mail()?['newsletter-preview',get_current_blog_id(),$uid,$draft,$to,self::brand_key()]:['newsletter-preview',get_current_blog_id(),$uid,$draft,$to]),wp_salt('nonce'));
    }
    private static function preview_recipient($to){
        return is_email($to)
            ? '<p>Test recipient: <strong>'.esc_html($to).'</strong> (your WordPress account). No subscribers will receive the test.</p>'
            : '<p>Add a valid email address to your WordPress account before testing.</p>';
    }
    private static function preview_test_form($uid,$draft,$nonce,$to){
        if(!is_email($to))return '';
        return '<form method="post">'.$nonce.'<input type="hidden" name="preview_request" value="'.esc_attr(self::preview_request_signature($uid,$draft,$to)).'"><button name="task" value="test">Email saved preview to myself</button></form>';
    }
    private static function submit_preview_test($uid,$draft,$request){
        $to=wp_get_current_user()->user_email;
        if(!is_email($to))return 'Add a valid email address to your WordPress account before testing.';
        if(empty($draft['subject'])||!hash_equals(self::preview_request_signature($uid,$draft,$to),$request))
            return 'Your saved draft or account email changed. Review the preview and test recipient before trying again. Nothing was sent.';
        if(!self::fresh_product($draft,$uid))return 'Shop details changed. Prepare a fresh email before testing. Nothing was sent.';
        if(get_transient('dtrms_test_'.$uid))return 'Wait one minute between tests.';
        set_transient('dtrms_test_'.$uid,1,60);
        return self::test_saved_preview($uid,$draft,$to);
    }
    private static function test_saved_preview($uid,$draft,$to){
        $outcome=$diagnosis=null;
        try{$notice=self::preview_test_notice($to,$draft,$outcome,$diagnosis);}
        catch(Throwable $e){
            $outcome='uncertain';
            $notice='WordPress could not confirm the test. Check your inbox, junk folder and FluentSMTP Email Logs before trying again. No subscribers were contacted.';
        }
        $entry=[
            'signature'=>self::preview_signature($draft,$to),'outcome'=>$outcome,'time'=>time(),'attempt'=>wp_generate_uuid4()
        ];
        // Store only an allow-listed category, never the mailer's error, host or account details.
        if($outcome==='rejected'&&$diagnosis!==null)$entry['diagnosis']=$diagnosis;
        update_user_meta($uid,self::preview_key(),$entry);
        return $notice;
    }
    private static function preview_entry($uid,$draft,$to){
        if(!is_email($to))return [];
        $entry=get_user_meta($uid,self::preview_key(),true);
        return is_array($entry)&&is_string($entry['signature']??null)&&!empty($entry['time'])&&
            hash_equals($entry['signature'],self::preview_signature($draft,$to))?$entry:[];
    }
    public static function delivery_status($uid){
        $to=wp_get_current_user()->user_email;
        if(!is_email($to))return 'account-email-needed';
        $draft=get_user_meta($uid,'_dtrms_newsletter_draft_'.get_current_blog_id(),true);
        if(!is_array($draft)||empty($draft['subject'])||empty($draft['body'])||empty($draft['topic'])||array_diff(self::topics_for($draft),array_keys(self::topics())))return 'no-draft';
        $entry=self::preview_entry($uid,$draft,$to);
        if(!$entry)return 'not-tested';
        if(!empty($entry['seen'])&&self::can_record_receipt($entry))return 'receipt-confirmed';
        return in_array($entry['outcome']??'',['accepted','rejected','uncertain'],true)?$entry['outcome']:'not-tested';
    }
    // Only a consent-matching workspace may see the newsletter journey.
    // No subjects, recipient addresses, draft body or queue identifiers leave
    // the server. This is guidance based on existing state, not a send.
    public static function journey_status($uid,$workspace){
        $identity=self::identity_status(is_array($workspace)?$workspace:[]);
        $signups=(bool)get_option('dtrms_mail_enabled');$limits=get_option('dtrms_mail_limits');
        $matches=$identity['identityMatches']&&DTRMS_Access::allowed()&&(int)$uid===get_current_user_id();
        $delivery=$matches?self::delivery_status($uid):'no-draft';$queue='none';
        if($matches){
            $job=get_option(self::JOB,[]);$status=$job['state']??'';
            if(in_array($status,['queued','paused'],true))$queue=$status;
            elseif(in_array($status,['complete','cancelled'],true)){
                $draft=get_user_meta($uid,'_dtrms_newsletter_draft_'.get_current_blog_id(),true);
                if($delivery==='no-draft'||(is_array($draft)&&isset($job['draft'])&&$draft===$job['draft']))$queue=$status;
            }
        }
        return ['signups'=>$signups,'sending'=>$signups&&is_array($limits)&&!empty($limits['hour'])&&!empty($limits['day']),'deliveryCheck'=>$delivery]+$identity+['queueState'=>$queue];
    }
    private static function preview_history($uid,$draft){
        $to=wp_get_current_user()->user_email;
        if(!is_email($to))return '';
        $entry=self::preview_entry($uid,$draft,$to);
        if(!$entry)return 'No test recorded for this saved version. Send yourself a preview after changes.';
        $messages=[
            'accepted'=>'WordPress accepted the last test. Check your inbox or junk folder to confirm it arrived.',
            'rejected'=>'WordPress reported that the last test failed. '.self::mail_advice($entry['diagnosis']??'connection').' If using FluentSMTP, check Email Logs.',
            'uncertain'=>'The last test outcome is unknown. Check your inbox and mail logs before trying again.'
        ];
        $message=!empty($entry['seen'])?'You marked this test as received. This does not verify delivery to subscribers.':($messages[$entry['outcome']??'']??'Test result unavailable.');
        return $message.' Test time: '.wp_date('d M Y H:i',(int)$entry['time']).' (site time).';
    }
    private static function receipt_token($uid,$entry){
        return hash_hmac('sha256',wp_json_encode(['newsletter-receipt',get_current_blog_id(),$uid,$entry['signature'],$entry['attempt']??'',(int)$entry['time'],$entry['outcome']]),wp_salt('nonce'));
    }
    private static function can_record_receipt($entry){
        return in_array($entry['outcome']??'',['accepted','uncertain'],true);
    }
    private static function record_receipt($uid,$draft,$token){
        $entry=self::preview_entry($uid,$draft,wp_get_current_user()->user_email);
        if(!$entry||!self::can_record_receipt($entry)||!hash_equals(self::receipt_token($uid,$entry),$token))
            return 'This test changed. Check the latest saved preview before marking it received.';
        if(!empty($entry['seen']))return 'This test was already marked as received.';
        if(!update_user_meta($uid,self::preview_key(),['seen'=>time()]+$entry,$entry))
            return 'Could not record this test. Refresh the saved preview and check the latest result.';
        return 'Test marked as received. No email was sent or queued.';
    }
    private static function desk_notice_key($uid,$ticket){
        return 'dtrms_desk_notice_'.$uid.'_'.$ticket;
    }
    private static function queue_result_context($job){
        return [$job['id']??'',$job['state']??''];
    }
    private static function desk_result_stamp($step,$context){
        return hash_hmac('sha256',wp_json_encode([$step,$context]),wp_salt('auth'));
    }
    private static function result_redirect($uid,$step,$context,$notice){
        // The short-lived result stays server-side, scoped to this operator and exact view.
        $ticket=wp_generate_uuid4();
        $key=self::desk_notice_key($uid,$ticket);
        $saved=set_transient($key,[
            'stamp'=>self::desk_result_stamp($step,$context),'message'=>$notice
        ],180);
        $url=self::mail_screen($step);
        if($saved)$url=add_query_arg('mail_result',$ticket,$url);
        if(wp_safe_redirect($url,303))exit;
    }
    private static function desk_result($uid,$step,$context,$ticket){
        if(!is_string($ticket)||!preg_match('/^[a-f0-9-]{36}$/D',$ticket))return '';
        $saved=get_transient(self::desk_notice_key($uid,$ticket));
        if(!is_array($saved)||!is_string($saved['stamp']??null)||!hash_equals(self::desk_result_stamp($step,$context),$saved['stamp']))return '';
        return is_string($saved['message']??null)?$saved['message']:'';
    }
    private static function readiness_panel($uid,$draft,$nonce,$to,$count,$admin,$on,$limits,$missing_image=false){
        $history=self::preview_history($uid,$draft);
        $entry=self::preview_entry($uid,$draft,$to);
        $receipt=self::can_record_receipt($entry)&&empty($entry['seen'])&&!$missing_image;
        $testForm=$missing_image?'':self::preview_test_form($uid,$draft,$nonce,$to);
        $state=!empty($entry['seen'])?'Test received':($receipt?'Check your inbox':(!empty($entry)?'Test failed':'Not tested yet'));
        if(($entry['outcome']??'')==='uncertain'&&empty($entry['seen']))$state='Check before retrying';
        if(!is_email($to))$state='Account email needed';
        if($missing_image)$state='Image needs fixing';
        $out='<div class="dm-review" data-dtr-mail-readiness><section class="dm-test-check" aria-labelledby="dm-test-title"><span class="dm-kicker">PRIVATE TEST</span><h2 id="dm-test-title" tabindex="-1">Test it yourself</h2><strong class="dm-review-state"'.(!$missing_image&&!empty($entry['seen'])?' data-dm-received':'').'>'.esc_html($state).'</strong>';
        if($missing_image){
            $out.='<p>The saved image can’t be opened. Replace or remove it before testing.</p><a class="dm-next-setup" href="'.esc_url(self::mail_screen('compose')).'">Edit the email image &rarr;</a>';
        }elseif(!$receipt){
            if($history)$out.='<p>'.esc_html($history).'</p>';
            $out.=self::preview_recipient($to);
        }
        if($receipt){
            $out.='<p class="dm-inbox-check">Check the inbox or junk folder for <strong>'.esc_html($to).'</strong>. Open the test on your phone and check its text, links'.(!empty($draft['image'])?' and image':'').'.</p>';
            $out.='<form method="post">'.$nonce.'<input type="hidden" name="receipt" value="'.esc_attr(self::receipt_token($uid,$entry)).'"><button name="task" value="receipt">Mark test as received</button></form>';
        }
        if($testForm){
            $out.=($receipt||!empty($entry['seen']))
                ?'<details class="dm-retest"><summary>Send another test</summary>'.($receipt?'<p>'.esc_html($history).'</p><p>The test’s Unsubscribe label is for preview only.</p>':'').'<p>If the test is missing, check junk and your mail logs before trying again.</p>'.$testForm.'</details>'
                :$testForm;
        }
        $out.='</section><section class="dm-audience-check" aria-labelledby="dm-audience-title"><span class="dm-kicker">SUBSCRIBER SEND</span><h2 id="dm-audience-title">Check the audience</h2>';
        if($on){
            $audience=$count>500?'More than 500 confirmed subscribers match. Narrow the audience.':
                ($count?$count.' confirmed '.($count===1?'subscriber matches':'subscribers match').' the saved draft.':'No confirmed subscribers match the saved draft.');
            $topics=implode(self::personalised($draft)?' or ':' + ',array_intersect_key(self::topics(),array_flip(self::topics_for($draft))));
            $out.='<p><strong>'.esc_html($topics).'</strong><br>'.esc_html($audience).'</p>';
        }else $out.='<p>Local signup is off. You can still send yourself a test.</p>';
        if($admin){
            if(!$limits||!$on)$out.='<p>Subscriber sending is off. Testing does not enable it.</p><a class="dm-next-setup" href="'.esc_url(self::mail_screen($on?'delivery':'setup')).'">'.($on?'Open sending setup':'Set up local signup').' &rarr;</a>';
            else $out.='<details class="dm-send-limits"><summary>Sending limits</summary><p>Sending limits: '.(int)$limits['hour'].' per hour and '.(int)$limits['day'].' per day.</p></details>';
        }
        return $out.'</section></div>';
    }
    public static function failure_hint($message){
        return self::mail_advice(self::failure_code($message));
    }
    private static function failure_code($message){
        if(preg_match('/peer certificate.{0,300}did not match expected|certificate.{0,100}(?:hostname|host name).{0,40}mismatch|hostname mismatch/i',$message))return 'hostname';
        if(preg_match('/certificate (?:verify failed|verification failed|has expired|is not yet valid)|self[- ]signed certificate/i',$message))return 'certificate';
        if(preg_match('/\b(?:535|5\.7\.8)\b/i',$message))return 'authentication';
        if(preg_match('/\b(?:421|450|451|452|4\.\d\.\d)\b/',$message))return 'temporary';
        if(preg_match('/\b5\.1\.1\b/',$message))return 'mailbox';
        return 'connection';
    }
    private static function mail_advice($code){
        $advice=[
            'hostname'=>'The SMTP server name does not match its certificate. Use the outgoing server name listed by your mail provider and keep certificate verification enabled.',
            'certificate'=>'WordPress could not verify the SMTP certificate. Ask your mail provider to check the certificate for the configured outgoing server.',
            'authentication'=>'Check mail account authentication.',
            'temporary'=>'Possible temporary rejection. Check sending limits and availability.',
            'mailbox'=>'Possible invalid mailbox. Confirm the recipient in the provider log before blocking.'
        ];
        return (is_string($code)?($advice[$code]??null):null)??'Check the mail connection and provider response.';
    }
    private static function queue_status($job){
        $waiting=count($job['pending']);
        $review=!empty($job['failed'])||!empty($job['uncertain']);
        switch($job['state']){
            case 'queued':
                return ['Queued','WordPress processes the queue in the background. Sending limits can delay the next email.'];
            case 'paused':
                return ['Paused','Only the '.$waiting.' waiting '.($waiting===1?'email can':'emails can').' continue when you resume. Failed or uncertain attempts are not retried.'];
            case 'cancelled':
                return ['Cancelled','Remaining emails were cancelled. Messages already handed to the mailer cannot be recalled.'];
            case 'complete':
                return $review
                    ? ['Finished · review needed','No emails are waiting. Check failed or uncertain attempts in your mail logs, and do not resend the whole campaign.']
                    : ['Finished','No emails are waiting. A mailer handoff does not confirm inbox delivery.'];
            default:
                return ['Status unavailable','Refresh the page before taking any action.'];
        }
    }
    private static function image_queue_warning($draft,$owner){
        if(!self::email_image($draft,$owner))return 'The email image is unavailable. Replace or remove it and review the draft again.';
        $test=self::preview_entry($owner,$draft,wp_get_current_user()->user_email);
        return empty($test['seen'])?'Send yourself a test and confirm the image appears before scheduling.':'';
    }
    private static function queue_panel($draft,$nonce,$can_send,$ids=null){
        $job=get_option(self::JOB,[]);$limits=get_option('dtrms_mail_limits');
        $out='';
        if($job){
            [$label,$advice]=self::queue_status($job);
            $out.='<section><strong>'.esc_html($job['draft']['subject']).'</strong><p><b>'.esc_html($label).'</b> · Start: '.esc_html(wp_date('d M Y H:i',$job['start'])).'</p><p>'.count($job['pending']).' waiting · '.$job['accepted'].' handed to mailer · '.$job['skipped'].' skipped · '.$job['failed'].' failed · '.$job['uncertain'].' uncertain</p><p>'.esc_html($advice).'</p>';
            if(!empty($job['note'])&&$job['state']!=='cancelled')$out.='<p>'.esc_html($job['note']).'</p>';
            if(in_array($job['state'],['queued','paused'],true)){
                $action=$job['state']==='queued'?'pause':'resume';
                $out.='<form method="post">'.$nonce.'<input type="hidden" name="version" value="'.esc_attr($job['id']).'"><button name="task" value="'.$action.'">'.ucfirst($action).'</button><details><summary>Stop campaign</summary><button name="task" value="cancel">Cancel remaining emails</button></details></form></section>';
                return $out;
            }
            $out.='</section>';
        }
        if(!$limits||!$can_send||!get_option('dtrms_mail_enabled')||empty($draft['subject']))return $out;
        $ids=$ids??self::recipients($draft);
        if(!$ids||count($ids)>500)return $out;
        if(!empty($draft['image'])&&($warning=self::image_queue_warning($draft,get_current_user_id())))
            return $out.'<p class="dm-notice">'.esc_html($warning).'</p>';
        $count=count($ids);
        $people=$count===1?'subscriber':'subscribers';
        return $out.'<details class="dm-schedule"><summary>Schedule saved newsletter</summary><form method="post">'.$nonce.'<input type="hidden" name="version" value="'.esc_attr(self::fingerprint($draft,$ids)).'"><p>'.esc_html($draft['subject']).' · '.esc_html(implode(self::personalised($draft)?' or ':' + ',array_intersect_key(self::topics(),array_flip(self::topics_for($draft))))).'</p><label>Start time ('.esc_html(wp_timezone_string()).', blank for next queue run)<input type="datetime-local" name="start"></label><p><label><input type="checkbox" name="approve" value="yes" required> I checked the saved preview and approve sending to '.$count.' confirmed '.$people.'.</label></p><button name="task" value="queue">Queue for '.$count.' '.$people.'</button></form></details>';
    }
    static function init(){
        foreach(['woocommerce_order_status_changed','woocommerce_order_refunded','woocommerce_payment_complete','woocommerce_update_order'] as $hook)add_action($hook,[__CLASS__,'update_sale'],99,1);
        add_action('woocommerce_refund_deleted',static function($refund_id,$order_id){self::update_sale($order_id,true);},99,2);
        foreach(['woocommerce_delete_order','woocommerce_trash_order'] as $hook)add_action($hook,[__CLASS__,'forget_order'],10,1);
        add_action(self::TICK,[__CLASS__,'tick'],10,0);
        add_filter('wp_privacy_personal_data_exporters',static function($items){
            $items['dtrms-newsletter']=['exporter_friendly_name'=>'DTR newsletter','callback'=>[__CLASS__,'export']];
            return $items;
        });
        add_filter('wp_privacy_personal_data_erasers',static function($items){
            $items['dtrms-newsletter']=['eraser_friendly_name'=>'DTR newsletter','callback'=>[__CLASS__,'erase']];
            return $items;
        });
        add_shortcode('dtr_newsletter_signup',[__CLASS__,'form']);
        add_action('woocommerce_account_dashboard',[__CLASS__,'account']);
        add_action('wp_footer',[__CLASS__,'popup']);
        add_action('elementor/theme/after_do_footer',[__CLASS__,'elementor_footer']);
        add_action('template_redirect',[__CLASS__,'route'],-10);
        add_action('template_redirect',[__CLASS__,'record_visit'],20);
        if(get_option('dtrms_mail_enabled')){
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
            open_consent bigint(20) NOT NULL DEFAULT 0,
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
        return implode(',',array_intersect(array_keys(self::topics()),array_filter((array)($_POST['dtr_topics']??[]),'is_string')));
    }
    private static function choices($selected=[]){
        $out='<fieldset><legend>What interests you?</legend>';
        foreach(self::topics() as $key=>$label)$out.='<label style="display:block;padding:6px"><input type="checkbox" name="dtr_topics[]" value="'.$key.'" '.checked(in_array($key,$selected,true),true,false).'> '.esc_html($label).'</label>';
        return $out.'</fieldset>';
    }
    static function popup(){
        if(!get_option('dtrms_mail_popup')||!get_option('dtrms_mail_enabled')||!is_ssl()||is_user_logged_in()||!is_front_page()||is_preview()||is_customize_preview())return;
        foreach(['is_checkout','is_cart','is_account_page'] as $condition)if(function_exists($condition)&&$condition())return;
        $key=wp_json_encode('dtrms-newsletter-'.get_current_blog_id());
        echo '<dialog id="dtrms-join-dialog" aria-label="'.esc_attr(self::brand_name()).' newsletter" style="padding:0;border:1px solid #344239;border-radius:18px;color:white;background:#101913;width:min(92vw,480px);max-height:88vh;overflow:auto"><form method="dialog" style="text-align:right;margin:0"><button autofocus style="background:transparent;color:white;padding:12px 18px;border:0;cursor:pointer">Close ×</button></form>'.self::form(['origin'=>'popup']).'</dialog>';
        echo '<script>(function(){
            const box=document.getElementById("dtrms-join-dialog"),key='.$key.';
            if(!box||!box.showModal)return;
            try{
                if(sessionStorage.getItem(key))return;
                setTimeout(function(){
                    if(document.hidden||document.activeElement!==document.body||document.querySelector("dialog[open],[aria-modal=true]")||location.hash)return;
                    try{sessionStorage.setItem(key,"shown");box.showModal();}catch(ignore){}
                },12000);
            }catch(ignore){}
        })();</script>';
    }
    static function account(){
        if(!is_ssl()||!is_user_logged_in()||!get_option('dtrms_mail_enabled'))return;
        echo '<details style="margin:20px 0"><summary style="cursor:pointer">Newsletter preferences</summary><p>Already subscribed? We can email a private link to your account address to change interests or unsubscribe.</p><form method="post" action="'.esc_url(self::url('account')).'">'.wp_nonce_field('dtrms-mail-account','account_key',false,false).'<button type="submit">Email my preferences link</button></form>'.self::form(['layout'=>'compact','origin'=>'account']).'</details>';
    }
    private static function send_preferences(){
        global $wpdb;
        if(!is_user_logged_in()||!get_option('dtrms_mail_enabled'))return false;
        $email=wp_get_current_user()->user_email;
        if(!is_email($email))return false;
        $key='dtrms_prefs_'.hash_hmac('sha256',strtolower($email),wp_salt());
        if(get_transient($key))return false;
        set_transient($key,1,15*MINUTE_IN_SECONDS);
        $table=self::table();
        $row=$wpdb->get_row($wpdb->prepare("SELECT id,proof FROM $table WHERE email=%s AND status='active'",$email));
        if(!$row)return false;
        $link=add_query_arg(['member'=>$row->id,'key'=>self::signature($row)],self::url('manage'));
        return self::subscriber_mail($email,self::business_mail()?'Your '.self::brand_name().' newsletter preferences':'Your Dark Trooper newsletter preferences','Use your private link to manage your newsletter subscription.','',$link,'Change interests or unsubscribe','If you didn’t request this link, ignore this email.');
    }
    static function form($atts=[]){
        if(!get_option('dtrms_mail_enabled')||!is_ssl())return '';
        self::$signup_rendered=true;
        $compact=($atts['layout']??'')==='compact';
        $origin=in_array($atts['origin']??'',['popup','account'],true)?$atts['origin']:($compact?'footer':'signup');
        $form='<form method="post" action="'.esc_url(self::url('join')).'" style="background:#101913;color:white;padding:24px;border-radius:16px;max-width:580px;margin:auto">
        <strong style="color:#9ced72;font-size:1.35em">Join the '.esc_html(self::business_mail()?self::brand_name():'Dark Trooper').' community</strong>
        '.($compact?'':'<p><label>First name (optional)<input style="display:block;width:100%" name="first" maxlength="100" autocomplete="given-name"></label></p>').'
        <input type="hidden" name="origin" value="'.$origin.'">
        <p><label>Email address<input style="display:block;width:100%" name="email" type="email" required maxlength="191" autocomplete="email"></label></p>
        <input type="text" name="contact_site" hidden tabindex="-1" autocomplete="off">'.
        self::choices().'<p><label><input type="checkbox" required name="agree" value="yes"> '.esc_html(self::consent()).'</label></p>'.
        get_the_privacy_policy_link().'<input type="hidden" name="join_key" value="'.esc_attr(wp_create_nonce(self::join_nonce($origin))).'">'.'<p><button style="background:#9ced72;color:#111;padding:14px 20px;border-radius:10px">Join the mailing list</button></p></form>';
        return $compact?'<details style="background:#101913;border-radius:12px;margin:12px 0"><summary style="padding:14px;color:#9ced72;cursor:pointer">Join the mailing list</summary>'.$form.'</details>':$form;
    }
    static function checkout(){
        if(is_ssl()&&self::checkout_enabled('classic'))echo '<p><label><input type="checkbox" name="dtr_join" value="yes"> '.esc_html(self::consent(true)).'</label>'.(self::business_mail()?'<input type="hidden" name="dtr_join_brand" value="'.esc_attr(self::brand_key()).'">':'').'</p>';
    }
    static function order($id,$data,$order){
        if(is_ssl()&&self::checkout_enabled('classic')&&self::field('dtr_join')==='yes'&&(!self::business_mail()||hash_equals(self::brand_key(),self::field('dtr_join_brand')))&&$order instanceof WC_Order)
            self::request($order->get_billing_email(),$order->get_billing_first_name(),implode(',',array_keys(self::topics())),'checkout');
    }
    private static function block_signup_enabled(){
        return is_ssl()&&self::checkout_enabled('block');
    }
    static function register_block_opt_in(){
        if(!self::block_signup_enabled()||!function_exists('woocommerce_register_additional_checkout_field'))return;
        woocommerce_register_additional_checkout_field([
            'id'=>self::block_field(),'location'=>'order','type'=>'checkbox','required'=>false,
            'label'=>self::consent(true),
        ]);
        add_action('woocommerce_store_api_checkout_update_order_from_request',[__CLASS__,'capture_block_opt_in'],10,2);
        add_action('woocommerce_store_api_checkout_order_processed',[__CLASS__,'block_order'],10,1);
    }
    static function capture_block_opt_in($order,$request){
        self::$block_opt_in_order=0;
        if(!self::block_signup_enabled()||!($order instanceof WC_Order)||!($request instanceof WP_REST_Request)||
            $request->get_method()!=='POST'||$request->get_route()!=='/wc/store/v1/checkout')return;
        $fields=$request->get_param('additional_fields');
        if(is_array($fields)&&($fields[self::block_field()]??false)===true)self::$block_opt_in_order=$order->get_id();
    }
    static function block_order($order){
        $approved=self::$block_opt_in_order;
        self::$block_opt_in_order=0;
        if(!self::block_signup_enabled()||!$approved||!($order instanceof WC_Order)||$order->get_id()!==$approved)return;
        self::request($order->get_billing_email(),$order->get_billing_first_name(),implode(',',array_keys(self::topics())),'checkout-block');
    }
    private static function default_welcome(){
        return ['subject'=>'Welcome to '.self::brand_name(),'body'=>self::business_mail()?('Your subscription is confirmed.'."\n\n".self::sector_email()[4]):'Thanks for joining us. Your subscription is confirmed.'];
    }
    private static function welcome_copy($subject,$body){
        if(!is_string($subject)||!is_string($body))return null;
        $subject=sanitize_text_field($subject);
        $body=sanitize_textarea_field(str_replace(["\r\n","\r"],"\n",$body));
        if(strlen($subject)>600||strlen($body)>4000||!preg_match('/^.{1,150}$/usD',$subject)||!preg_match('/^.{1,1000}$/usD',$body))return null;
        return ['subject'=>$subject,'body'=>$body];
    }
    private static function welcome_message(){
        $stored=get_option(self::WELCOME,[]);
        return (is_array($stored)?self::welcome_copy($stored['subject']??null,$stored['body']??null):null)??self::default_welcome();
    }
    private static function welcome_review_key($current,$copy){
        return 'dtr-welcome-copy-'.hash('sha256',wp_json_encode([$current,$copy]));
    }
    private static function welcome_desk($post){
        if(!current_user_can('manage_options'))wp_die('Administrator access required.',403);
        $workspace=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        if(!self::workspace_can_send($workspace)){if($post)wp_die('Return to the mailing-list business before changing its welcome email.',403);self::wrong_workspace_page($workspace);}
        $current=self::welcome_message();
        $url=self::mail_screen('welcome');
        $draft=(!$post&&($_GET['original']??'')==='1')?self::default_welcome():$current;
        $review=false;
        $notice=(!$post&&($_GET['welcome_saved']??'')==='1')?'Welcome wording saved for future confirmations. No email was sent.':'';
        if($post){
            check_admin_referer('dtr-mail-desk');
            $task=self::field('task');
            $subject=self::field('welcome_subject');$body=self::field('welcome_body');
            $copy=self::welcome_copy($subject,$body);
            if(!$copy){
                $draft=['subject'=>$subject,'body'=>$body];
                $notice='Enter a subject of up to 150 characters and a message of up to 1,000 characters.';
            }elseif($task==='welcome_preview'){
                $draft=$copy;$review=true;
            }elseif($task==='welcome_save'){
                $draft=$copy;
                if(!wp_verify_nonce(self::field('welcome_review'),self::welcome_review_key($current,$copy))){
                    $notice='The saved wording or this preview changed. Review the message again before saving.';
                }elseif($copy===$current||update_option(self::WELCOME,$copy,false)){
                    wp_safe_redirect(add_query_arg('welcome_saved','1',$url),303);exit;
                }else $notice='The wording could not be saved. Preview it again to retry.';
            }
        }
        $nonce=wp_nonce_field('dtr-mail-desk','_wpnonce',false,false);
        $out='<nav class="dm-nav" aria-label="Welcome email"><a href="'.esc_url(self::mail_screen('setup')).'">&larr; Signup setup</a><a href="'.esc_url(self::url()).'">Email home</a></nav><section><h2>Welcome email</h2><p>This is the email people already get after they confirm their signup. You can change its wording without adding another email. Subscribers’ interests and the private unsubscribe link are added automatically.</p>';
        if($notice)$out.='<p class="dm-notice" role="status">'.esc_html($notice).'</p>';
        if($review){
            $out.='<h3>Preview of your welcome email</h3><p>Example interests only. No address or unsubscribe link is used in this preview.</p>'.
                self::subscriber_html($draft['subject'],$draft['body'],'music,shop','','Change interests or unsubscribe','Keep this private link for future changes.',true);
            $out.='<form method="post" action="'.esc_url($url).'">'.$nonce.
                '<input type="hidden" name="welcome_review" value="'.esc_attr(wp_create_nonce(self::welcome_review_key($current,$draft))).'">'.
                '<input type="hidden" name="welcome_subject" value="'.esc_attr($draft['subject']).'"><textarea hidden name="welcome_body">'.esc_textarea($draft['body']).'</textarea>'.
                '<button name="task" value="welcome_save">Save welcome wording</button><p>No email is sent when you save. The wording applies only when someone confirms a future signup.</p></form>';
        }
        $out.='<form method="post" action="'.esc_url($url).'">'.$nonce.
            '<label>Welcome subject<input name="welcome_subject" required maxlength="150" value="'.esc_attr($draft['subject']).'"></label>'.
            '<label>Welcome message<textarea name="welcome_body" required maxlength="1000" rows="5">'.esc_textarea($draft['body']).'</textarea></label>'.
            '<button name="task" value="welcome_preview">'.($review?'Preview revised wording':'Preview welcome email').'</button></form>'.
            '<p><a href="'.esc_url(add_query_arg('original','1',$url)).'">Use original wording</a></p></section>';
        self::page('Email marketing',$out);
    }
    private static function subscription_footer($manage=''){
        // The signup link is public and independent of the recipient; forwarding never forwards the reader’s signup identity.
        $style=' style="color:'.self::email_accent().';text-decoration:underline;display:inline-block;padding:8px 0"';
        $subscribe=get_option('dtrms_mail_enabled')?'<a'.$style.' href="'.esc_url(self::url('subscribe')).'">Subscribe</a>':'<span>Subscribe (signup is off)</span>';
        $unsubscribe=$manage?'<a'.$style.' href="'.esc_url(add_query_arg('view','unsubscribe',$manage)).'">Unsubscribe</a>':'<span>Unsubscribe (preview only)</span>';
        $preferences=$manage?'<span aria-hidden="true"> · </span><a'.$style.' href="'.esc_url($manage).'">Email preferences</a>':'';
        return '<div style="border-top:1px solid #43564a;margin-top:22px;padding-top:10px;color:#d6e5da;font-size:15px"><p style="margin:0">'.($manage?'You received this because you subscribed to '.esc_html(self::brand_name()).'. Forwarded to you? Choose Subscribe to get your own copy. The other links are private to the original recipient.':'Preview only · No subscribers will receive this test.').'</p><p style="margin:5px 0">'.$subscribe.'<span aria-hidden="true"> · </span>'.$unsubscribe.$preferences.'</p></div>';
    }
    private static function subscriber_html($subject,$intro,$topics,$url,$action,$note,$welcome=false){
        $chosen=array_intersect_key(self::topics(),array_flip(explode(',',$topics)));
        $list=$chosen?'<p style="color:#d6e5da">Your interests<br><strong>'.esc_html(implode(' · ',$chosen)).'</strong></p>':'';
        $style=' style="display:inline-block;background:'.self::email_accent().';color:#101914;padding:14px 20px;border-radius:10px;font-weight:bold;text-decoration:none"';
        $button=$url?'<a'.$style.' href="'.esc_url($url).'">'.esc_html($action).'</a>':'<span'.$style.'>'.esc_html($action).'</span>';
        return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#101914;max-width:580px;margin:auto;color:white;font:17px/1.6 Arial,sans-serif"><tr><td style="border-top:5px solid '.self::email_accent().';padding:26px"><strong style="color:'.self::email_accent().'">'.esc_html(strtoupper(self::brand_name())).'</strong><h2 style="color:white;line-height:1.2">'.esc_html($subject).'</h2><p>'.nl2br(esc_html($intro),false).'</p>'.$list.'<p>'.$button.'</p><p style="font-size:14px;color:#c1d0c5">'.esc_html($note).'</p>'.($welcome?self::subscription_footer($url):'').'</td></tr></table>';
    }
    private static function subscriber_mail($email,$subject,$intro,$topics,$url,$action,$note,$welcome=false){
        $html=self::subscriber_html($subject,$intro,$topics,$url,$action,$note,$welcome);
        return wp_mail($email,$subject,$html,['Content-Type: text/html; charset=UTF-8']);
    }
    static function request($address,$name,$topics,$source){
        global $wpdb;
        $email=strtolower(trim($address));
        if(!get_option('dtrms_mail_enabled')||!is_email($email)||strlen($email)>191||!$topics||array_diff(explode(',',$topics),array_keys(self::topics())))return false;
        $table=self::table();$now=time();
        $limit='dtrms_join_'.hash_hmac('sha256',$_SERVER['REMOTE_ADDR']??'local',wp_salt());
        $attempts=(int)get_transient($limit);
        if($attempts>=6)return false;
        set_transient($limit,$attempts+1,HOUR_IN_SECONDS);
        $token=bin2hex(random_bytes(32));
        $record=['email'=>$email,'first_name'=>wp_html_excerpt(sanitize_text_field($name),100),'source'=>$source,
            'wording'=>in_array($source,['checkout','checkout-block'],true)?self::consent(true):self::consent(),
            'topics'=>$topics,'requested'=>$now,'proof'=>hash('sha256',$token),'status'=>'pending','confirmed'=>0];
        $old=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE email=%s",$email));
        if($old){
            if(in_array($old->status,['active','blocked'],true)||$old->requested>$now-3600)return false;
            if(property_exists($old,'open_consent'))$record['open_consent']=0;
            $ok=$wpdb->update($table,$record,['id'=>$old->id,'status'=>$old->status,'requested'=>$old->requested]);
        }else $ok=$wpdb->insert($table,$record);
        if(!$ok)return false;
        $url=add_query_arg('key',$token,self::url('confirm'));
        return self::subscriber_mail($email,self::business_mail()?'Confirm your '.self::brand_name().' subscription':'Confirm your Dark Trooper subscription','Open the link and confirm your choice within 24 hours.',$topics,$url,'Review and confirm','If you didn’t request these emails, ignore this message.');
    }
    static function confirm($token){
        global $wpdb;
        if(!get_option('dtrms_mail_enabled')||!preg_match('/^[a-f0-9]{64}$/D',$token))return false;
        $table=self::table();$proof=hash('sha256',$token);
        $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE proof=%s AND status='pending' AND requested>=%d",$proof,time()-DAY_IN_SECONDS));
        if(!$row||array_diff(explode(',',$row->topics),array_keys(self::topics())))return false;
        $manage=bin2hex(random_bytes(32));
        if(!$wpdb->update($table,['status'=>'active','confirmed'=>time(),'proof'=>hash('sha256',$manage)],['id'=>$row->id,'status'=>'pending','proof'=>$proof]))return false;
        $welcome=self::welcome_message();
        self::subscriber_mail($row->email,$welcome['subject'],$welcome['body'],$row->topics,add_query_arg('key',$manage,self::url('manage')),'Change interests or unsubscribe','Keep this private link for future changes.',true);
        return true;
    }
    // A trusted server adapter must verify its provider event before signing this payload.
    private static function bounce($body,$signature,$secret){
        global $wpdb;
        if(!is_string($secret)||strlen($secret)<32||!is_string($body)||strlen($body)>2048||!is_string($signature)||!hash_equals(hash_hmac('sha256',$body,$secret),$signature))return false;
        $event=json_decode($body,true);
        if(!is_array($event)||($event['type']??'')!=='hard_bounce'||!is_int($event['timestamp']??null)||abs(time()-$event['timestamp'])>300||
            !is_string($event['email']??null)||!is_email($event['email'])||!is_int($event['failed_at']??null)||$event['failed_at']>$event['timestamp'])return false;
        $table=self::table();
        $row=$wpdb->get_row($wpdb->prepare("SELECT id,proof FROM $table WHERE email=%s AND status='active' AND confirmed>0 AND confirmed<=%d",strtolower($event['email']),$event['failed_at']));
        if($wpdb->last_error)return false;
        return !$row||self::block($row->id,$row->proof)!==false;
    }
    private static function block($id,$proof){
        global $wpdb;
        return $wpdb->update(self::table(),['status'=>'blocked','proof'=>'','first_name'=>''],['id'=>$id,'proof'=>$proof,'status'=>'active']);
    }
    private static function csv_cell($value){
        $value=str_replace(["\r","\n","\t"],' ',(string)$value);
        return preg_match('/^[\s\p{Z}\p{Cf}]*[=+@-]/u',$value)?"'".$value:$value;
    }
    private static function download(){
        global $wpdb;
        if(!current_user_can('manage_options')||!self::exists())wp_die('Administrator access required.',403);
        header('Content-Type: text/csv; charset=UTF-8');
        header('Content-Disposition: attachment; filename="dtr-newsletter-'.gmdate('Y-m-d').'.csv"');
        $file=fopen('php://output','w');
        $table=self::table();$last=0;
        fputcsv($file,['Email','First name','Status','Topics','Source','Requested UTC','Confirmed UTC','Withdrawn UTC','Consent wording'],',','"','');
        do{
            $rows=$wpdb->get_results($wpdb->prepare("SELECT id,email,first_name,status,topics,source,requested,confirmed,withdrawn,wording FROM $table WHERE id>%d ORDER BY id LIMIT 250",$last),ARRAY_A);
            foreach((array)$rows as $row){
                $last=(int)$row['id'];unset($row['id']);
                foreach(['requested','confirmed','withdrawn'] as $key)$row[$key]=$row[$key]?gmdate('Y-m-d H:i:s',$row[$key]):'';
                fputcsv($file,array_map([__CLASS__,'csv_cell'],$row),',','"','');
            }
        }while(count((array)$rows)===250);
        fclose($file);exit;
    }
    static function withdraw($id,$proof){
        global $wpdb;
        return $wpdb->update(self::table(),['status'=>'unsubscribed','withdrawn'=>time(),'proof'=>'','first_name'=>''],['id'=>$id,'proof'=>$proof,'status'=>'active']);
    }
    private static function page_document($title,$body){
        $desk=$title==='Email marketing';
        if($desk){
            $workspace=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
            $prefs=is_array($workspace)?($workspace['studioTheme']??[]):[];
            $palette=self::desk_palette(is_array($prefs)?$prefs:[]);
            $vars='';foreach($palette as $name=>$colour)$vars.='--desk-'.$name.':'.$colour.';';
            $entry=dirname(__DIR__).'/dtr-marketing-studio.php';
            $script=add_query_arg('ver',DTR_Marketing_Studio::VERSION,plugins_url('assets/newsletter-desk.js',$entry));
            return '<!doctype html><html lang="en" class="dm-page" style="'.esc_attr($vars).'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="'.esc_attr($palette['deep']).'"><title>'.esc_html($title).'</title><style>'.file_get_contents(__DIR__.'/../assets/newsletter-desk.css').'</style><script defer src="'.esc_url($script).'"></script></head><body class="dm-desk"><header class="dm-brand"><span class="dm-lettermark">DTR</span><span>Marketing Studio</span></header><main aria-labelledby="dm-title"><h1 id="dm-title">'.esc_html($title).'</h1>'.$body.'</main></body></html>';
        }
        return '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>'.esc_html($title).'</title>
        <style>body{background:#0b100e;color:#eef6ee;font:17px/1.5 system-ui;margin:auto;padding:22px;max-width:660px;overflow-wrap:anywhere}section,details{background:#17221c;border:1px solid #334439;border-radius:16px;padding:18px;margin:16px 0}a,summary,strong{color:#a2f481}button,input,textarea,select{font:inherit;padding:11px;border-radius:10px;border:none;max-width:100%;box-sizing:border-box}input:not([type=checkbox]),textarea,select{width:100%;margin-bottom:12px}button{background:#9ced72;color:#0a180e;margin:8px 0;font-weight:bold}button,summary{cursor:pointer}small{color:#bccabe}fieldset{border:0;padding:0}h1{line-height:1.15}</style></head><body><strong>'.esc_html(strtoupper(self::brand_name())).'</strong><h1>'.esc_html($title).'</h1>'.$body.'</body></html>';
    }
    private static function page($title,$body){
        header('Content-Type: text/html; charset=UTF-8');
        echo self::page_document($title,$body);
        exit;
    }
    static function route(){
        global $wpdb;
        if(!isset($_GET['dtrms_mail'])||!is_string($_GET['dtrms_mail']))return;
        nocache_headers();header('Referrer-Policy: no-referrer');header('X-Robots-Tag: noindex, nofollow');header('X-Frame-Options: DENY');
        if(!is_ssl())wp_die('HTTPS required.',403);
        $mode=$_GET['dtrms_mail'];$post=$_SERVER['REQUEST_METHOD']==='POST';
        if($mode==='bounce'){
            if(!$post||!defined('DTRMS_BOUNCE_SECRET')||!get_option('dtrms_mail_enabled')){status_header(404);exit;}
            $raw=file_get_contents('php://input',false,null,0,2049);
            $ok=self::bounce($raw,$_SERVER['HTTP_X_DTRMS_SIGNATURE']??'',DTRMS_BOUNCE_SECRET);
            status_header($ok?204:403);exit;
        }
        if($mode==='image'){
            self::record_visit();
            header('Content-Type: image/gif');
            echo base64_decode('R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==');exit;
        }
        if($mode==='desk'){
            if(!DTRMS_Access::allowed())wp_die('Studio access required.',403);
            if(($_GET['mail_step']??'')==='welcome')self::welcome_desk($post);
            self::desk($post);
        }
        $home='<p><a href="'.esc_url(home_url('/')).'">Return to website</a></p>';
        if($mode==='account'&&$post){
            if(!is_user_logged_in()||!wp_verify_nonce(self::field('account_key'),'dtrms-mail-account'))wp_die('Reopen My Account to continue.',403);
            self::send_preferences();
            self::page('Newsletter preferences','If your account email has an active subscription, look for a private link in your inbox. Please allow 15 minutes before requesting another.'.$home);
        }
        if($mode==='subscribe'&&!$post){
            if(!get_option('dtrms_mail_enabled'))self::page('Newsletter signups are closed','<p>Please check back later.</p>'.$home);
            self::page('Subscribe to the newsletter','<p>Choose what you want to hear about. We’ll email you a link to confirm before you’re added to the list.</p>'.self::form().$home);
        }
        if($mode==='join'&&$post){
            $origin=self::field('origin');
            if(!in_array($origin,['footer','account','popup','signup'],true))$origin='signup';
            if(!wp_verify_nonce(self::field('join_key'),self::join_nonce($origin))||!get_option('dtrms_mail_enabled'))self::page('Refresh the signup page','Please reload the form and try again.'.$home);
            if(self::field('agree')!=='yes'||!self::interests()||!is_email(self::field('email')))self::page('Check your details','Go back and enter a valid email, select a topic and confirm your consent.'.$home);
            if(!self::field('contact_site'))self::request(self::field('email'),self::field('first'),self::interests(),$origin);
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
        if(isset($_GET['member'])){
            $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE id=%d AND status='active'",absint($_GET['member'])));
            if(!$row||!hash_equals(self::signature($row),$token))self::page('Link no longer active',$home);
            $proof=$row->proof;
        }else $row=$wpdb->get_row($wpdb->prepare("SELECT * FROM $table WHERE proof=%s AND status='active'",$proof));
        if(!$row||$mode!=='manage'||array_diff(explode(',',$row->topics),array_keys(self::topics())))self::page('Link no longer active',$home);
        $unsubscribe=($_GET['view']??'')==='unsubscribe';
        if($unsubscribe){
            if(!$post)self::page('Unsubscribe from the newsletter','<p>Stop marketing emails from '.esc_html(self::brand_name()).'. This won’t affect order or account emails.</p><form method="post">'.$nonce.'<button name="task" value="stop">Confirm unsubscribe</button></form>'.$home);
            if(self::field('task')!=='stop')self::page('Reopen your email link',$home);
        }
        if($post){
            if(self::field('task')==='stop')self::page(self::withdraw($row->id,$proof)?'You’re unsubscribed':'Reopen your link',$home);
            if(self::interests()){
                $changes=['topics'=>self::interests()];
                if(property_exists($row,'open_consent'))$changes['open_consent']=get_option('dtrms_mail_opens')&&self::field('count_images')==='yes'?time():0;
                $ok=$wpdb->update($table,$changes,['id'=>$row->id,'status'=>'active','proof'=>$proof]);
                self::page($ok===false?'Please try again':'Preferences saved',$home);
            }
        }
        self::page('Email preferences','<form method="post">'.$nonce.self::choices(explode(',',$row->topics)).(get_option('dtrms_mail_opens')?'<p><label><input type="checkbox" name="count_images" value="yes" '.checked(!empty($row->open_consent),true,false).'> Allow a small image in future newsletters so '.esc_html(self::business_mail()?self::brand_name():'Dark Trooper').' can count image loads by campaign. Optional. Untick and save to stop future inclusion.</label></p>':'').'<button>Save selected topics</button><hr><button name="task" value="stop">Unsubscribe from marketing emails</button></form>');
    }
    private static function shop_available(){
        return function_exists('wc_get_product')&&current_user_can('edit_products')&&DTRMS_Business_Scope::native_shop(get_current_user_id());
    }
    private static function product($id,$owner=0){
        if($owner){
            if(!function_exists('wc_get_product')||get_post_type($id)!=='product'||!user_can($owner,'edit_products')||!user_can($owner,'edit_post',$id))return null;
        }elseif(!self::shop_available()||!DTRMS_Shop::accessible($id))return null;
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
        if(($p['status']??'')!=='publish'||($p['passwordProtected']??true)!==false||empty($p['inStock'])||($p['promotionReady']??true)===false||empty($p['title'])||empty($p['id'])||
            !in_array($p['visibility']??'',['visible','catalog','search','hidden'],true)||strpos($p['link']??'','https://')!==0)return null;
        $name=sanitize_text_field($p['title']);
        $topic=self::business_mail()?'business_offers':(preg_match('/\b(mentoring|coaching|course|academy|tuition|lessons?)\b/i',$name)?'education':(preg_match('/\b(vinyl|album|ep|single|remix|download|track)\b/i',$name)?'music':'shop'));
        $leads=['education'=>'Interested in developing your skills?','music'=>'Looking for your next listen?','shop'=>'Take a closer look at the Dark Trooper collection.','business_offers'=>'Take a closer look at this product.'];
        $actions=['education'=>'Explore the course','music'=>'Explore the release','shop'=>'View product','business_offers'=>'View product'];
        $description=sanitize_textarea_field(strip_shortcodes($p['summary']??''));
        $body=$leads[$topic]."\n\n".$name.($description?"\n\n".$description:'')."\n\n".'Follow the link below for current pricing and availability.';
        $card=['id'=>(int)$p['id'],'title'=>$name,'visibility'=>$p['visibility'],'price'=>sanitize_text_field($p['priceLabel']??''),'sale'=>!empty($p['onSale']),'action'=>$actions[$topic],
            'image'=>strpos($p['image']??'','https://')===0?esc_url_raw($p['image'],['https']):''];
        return ['subject'=>wp_html_excerpt($name.' | '.self::brand_name(),150),'topic'=>$topic,'body'=>$body,'url'=>$p['link'],'product'=>$card,
            'snapshot'=>hash('sha256',wp_json_encode([$card,$p['link'],$description,$p['price']??'',$p['saleEndsOn']??'']))];
    }
    private static function announcement($copy,$published,$now){
        if(!$copy||$copy['product']['visibility']!=='visible')return null;
        $card=$copy['product'];
        if($card['sale']&&$card['price']!==''){
            $label='Special offer';
            $lead='There’s a special price on '.$card['title'].'.';
        }elseif($published>0&&$published<=$now&&$published>=$now-14*DAY_IN_SECONDS){
            $label='New in the shop';
            $lead='We’ve just added '.$card['title'].(self::business_mail()?' to the shop at '.self::brand_name().'.':' to the Dark Trooper shop.');
        }else return null;
        $copy['subject']=wp_html_excerpt($label.' | '.$card['title'],150);
        $parts=explode("\n\n",$copy['body']);
        $copy['body']=implode("\n\n",array_merge([$lead],array_slice($parts,2)));
        $copy['announcement']=$label;
        return $copy;
    }
    private static function suggestion($id){
        $copy=self::product($id);
        if(!$copy)return null;
        return self::announcement($copy,(int)get_post_time('U',true,$id),time());
    }
    private static function ideas($nonce){
        $query=['post_type'=>'product','post_status'=>'publish','has_password'=>false,'fields'=>'ids','numberposts'=>12];
        $recent=get_posts($query);
        $sales=function_exists('wc_get_product_ids_on_sale')?wc_get_product_ids_on_sale():[];
        $offers=$sales?get_posts($query+['post__in'=>$sales]):[];
        $options=[];
        foreach(array_unique(array_merge($recent,$offers)) as $id){
            $idea=self::suggestion($id);
            if(!$idea)continue;
            $kind=$idea['announcement'];
            if(isset($options[$kind]))continue;
            $options[$kind]='<form method="post">'.$nonce.'<input type="hidden" name="product_id" value="'.(int)$id.'"><input type="hidden" name="idea" value="'.esc_attr(hash('sha256',$idea['subject'].$idea['snapshot'])).'"><p>'.esc_html($idea['subject']).'</p><button name="task" value="announce">Prepare email</button></form>';
            if(count($options)===2)break;
        }
        return $options?'<details><summary>Dex shop suggestions · '.count($options).'</summary>'.implode('',$options).'</details>':'';
    }
    private static function picker($nonce,$search){
        $out='<details '.($search?'open':'').'><summary>Let Dex write a product email</summary><p>Search this shop by name or SKU. Dex fills in the product details for you to review.</p><form method="post">'.$nonce.'<label>Product name or SKU<input name="product_query" placeholder="e.g. DTR mug or sku:MUG01" maxlength="100" value="'.esc_attr(self::field('product_query')).'"></label><button name="task" value="search">Find products</button></form>';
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
    private static function email_image($draft,$uid){
        $ref=$draft['image']['id']??'';
        if(!$ref)return null;
        $image=DTRMS_Media::read_for($uid,$ref);
        if(!$image||!in_array($image['mime'],['image/png','image/jpeg'],true))return null;
        $image['cid']='dtr-newsletter-'.$ref.'@studio.local';
        return $image;
    }
    private static function image_markup($image,$alt,$mail=false){
        if(!$image)return '';
        $src=$mail?'cid:'.$image['cid']:'data:'.$image['mime'].';base64,'.$image['payload'];
        // Both forms are composed from owner-scoped validated media, never an arbitrary URL.
        return '<img src="'.esc_attr($src).'" alt="'.esc_attr($alt).'" width="480" style="width:100%;max-width:480px;height:auto;display:block;margin:16px auto">';
    }
    private static function image_seal($id,$uid){
        return hash_hmac('sha256',wp_json_encode([get_current_blog_id(),$uid,'newsletter-image',$id]),wp_salt('nonce'));
    }
    private static function upload_email_image($uid,$file){
        if((int)($file['error']??UPLOAD_ERR_NO_FILE)!==UPLOAD_ERR_OK||!is_string($file['tmp_name']??null)||!is_uploaded_file($file['tmp_name']))return new WP_Error('image_upload','The image could not be uploaded. Choose a JPG or PNG up to 2 MB.');
        $raw=file_get_contents($file['tmp_name'],false,null,0,self::UPLOAD_LIMIT+1);
        if(!$raw||strlen($raw)>self::UPLOAD_LIMIT)return new WP_Error('image_upload','Choose a JPG or PNG up to 2 MB.');
        $info=@getimagesizefromstring($raw);
        $mime=$info['mime']??'';
        if(!in_array($mime,['image/jpeg','image/png'],true))return new WP_Error('image_upload','Choose a JPG or PNG image.');
        $image=DTRMS_Media::validate('data:'.$mime.';base64,'.base64_encode($raw));
        return $image?DTRMS_Media::store_for($uid,$image):new WP_Error('image_upload','This image could not be read. Try a smaller JPG or PNG.');
    }
    private static function image_fields($draft,$uid){
        $image=self::email_image($draft,$uid);
        $ref=$draft['image']['id']??'';
        $alt=$draft['image']['alt']??'';
        $above=($draft['image']['position']??'above')==='above';
        $out='<details class="dm-image-editor"'.($ref?' open':'').'><summary>Image <small>'.($image?'Included':($ref?'Check image':'Optional')).'</small></summary>';
        if($image){
            $out.='<div data-dm-image-source>'.self::image_markup($image,$alt).'</div><input type="hidden" name="email_image_id" value="'.esc_attr($ref).'"><input type="hidden" name="email_image_seal" value="'.esc_attr(self::image_seal($ref,$uid)).'"><label><input type="checkbox" name="email_image_keep" value="yes" checked> Include this image</label>';
        }elseif($ref)$out.='<p role="status">This artwork is unavailable or not a JPG/PNG. You can add a different image or save without one.</p>';
        return $out.'<div class="dm-image-fields"><label><span>'.($image?'Replace image':'Add an image').'</span><small id="dm-image-upload-help">JPG or PNG, up to 2 MB. Only use images you can email.</small><input type="file" name="email_image_upload" accept="image/jpeg,image/png" aria-describedby="dm-image-upload-help"></label><label><span>Image description (optional)</span><small id="dm-image-alt-help">Describe the image for people who can’t see it.</small><input name="email_image_alt" maxlength="200" value="'.esc_attr($alt).'" aria-describedby="dm-image-alt-help"></label><label><span>Image placement</span><select name="email_image_position" aria-label="Image placement"><option value="above"'.($above?' selected':'').'>Above the message</option><option value="below"'.(!$above?' selected':'').'>Below the message</option></select></label></div></details>';
    }
    private static function card($draft){
        $p=$draft['product']??null;
        if(!$p)return '';
        $image=!empty($draft['art'])&&$p['image']?'<img src="'.esc_url($p['image']).'" alt="'.esc_attr($p['title']).'" style="width:100%;max-width:480px;height:auto;display:block;margin:16px auto">':'';
        return $image.'<p style="color:#a2f481">'.esc_html($p['price']?($p['sale']?'Offer price · ':'').$p['price']:'See current prices in the shop').'</p>';
    }
    private static function preview($draft,$manage='',$image=null,$mail=false){
        $url=$draft['url'];
        if(!$mail&&!empty($draft['image'])&&!$image)$image=self::email_image($draft,get_current_user_id());
        $picture=self::image_markup($image,$draft['image']['alt']??'',$mail);
        $above=($draft['image']['position']??'above')==='above';
        $themes=[
            'music'=>['RELEASE NEWS','Listen now','#a2f481'],
            'shop'=>['FROM THE SHOP','Explore the shop','#ffcb79'],
            'education'=>['MENTORING & EDUCATION','Explore the programme','#b8acff'],
            'radio'=>['RADIO & EVENTS','Show details','#80e5ee'],
            'business_updates'=>['BUSINESS NEWS','Find out more','#a2f481'],
            'business_offers'=>['PRODUCTS & SERVICES','Find out more','#ffcb79'],
            'business_events'=>['EVENTS & APPOINTMENTS','View details','#80e5ee'],
            'business_tips'=>['TIPS & GUIDES','Read more','#b8acff']
        ];
        if(self::business_mail()){
            $sector=self::sector_email();$i=0;
            foreach(array_keys(self::BUSINESS_TOPICS) as $topic)$themes[$topic][0]=strtoupper($sector[$i++]);
        }
        list($label,$action,$colour)=$themes[$draft['topic']??'music']??$themes['music'];
        $stories='';
        if(!empty($draft['sections'])){
            $label=self::business_mail()?'BUSINESS ROUNDUP':'DTR ROUNDUP';$colour=self::email_accent();
            foreach($draft['sections'] as $section){
                list($title,$cta,$accent)=$themes[$section['topic']];
                $stories.='<div style="border-top:2px solid '.$accent.';margin-top:24px;padding:18px 0"><small style="color:'.$accent.'">'.esc_html($title).'</small><h3>'.esc_html($section['subject']).'</h3><p>'.nl2br(esc_html($section['body'])).'</p>'.self::card($section);
                if($section['url'])$stories.='<a style="color:'.$accent.'" href="'.esc_url($section['url']).'">'.esc_html($section['product']['action']??$cta).'</a>';
                $stories.='</div>';
            }
        }
        $button=$url?'<p style="margin:24px 0"><a style="display:inline-block;background:'.$colour.';color:#111;padding:14px 22px;border-radius:8px;text-decoration:none;font-weight:bold" href="'.esc_url($url).'">'.esc_html($draft['product']['action']??$action).'</a></p>':'';
        return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;margin:auto;background:#111c16;color:#fff;font:17px/1.6 Arial,sans-serif"><tr><td style="padding:24px;border-top:5px solid '.$colour.'"><b style="color:'.self::email_accent().'">'.esc_html(strtoupper(self::brand_name())).'</b><p style="font-size:13px;letter-spacing:2px;color:'.$colour.'">'.$label.'</p><h2 style="color:white;line-height:1.2">'.esc_html($draft['subject']).'</h2>'.($above?$picture:'').'<p>'.nl2br(esc_html($draft['body'])).'</p>'.($above?'':$picture).self::card($draft).$button.$stories.self::subscription_footer($manage).'</td></tr></table>';
    }
    // Read-only suggestions. A visit never changes the saved draft or queue.
    static function monthly($workspace,$today){
        $start=new DateTimeImmutable($today,wp_timezone());
        $next=$start->modify('first day of next month');
        $end=$next->modify('first day of next month')->format('Y-m-d');
        $available=[];
        foreach((array)($workspace['campaigns']??[]) as $campaign){
            if(!self::campaign_matches_brand($workspace,$campaign))continue;
            foreach((array)($campaign['drafts']??[]) as $post){
                $day=$post['packageDate']??'';
                if(!is_string($day)||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)||$day<$today||$day>=$end)continue;
                if(!checkdate((int)substr($day,5,2),(int)substr($day,8,2),(int)substr($day,0,4)))continue;
                if(!in_array($post['batchLabel']??'',['Dex monthly promotion','Dex weekly promotion'],true)||empty($campaign['id'])||empty($post['batchId']))continue;
                $month=substr($day,0,7);
                $id=$campaign['id'];
                if(!isset($available[$month][$id])||$day<$available[$month][$id]['day'])
                    $available[$month][$id]=['day'=>$day,'ref'=>[$id,$post['batchId']]];
            }
        }
        foreach([$start,$next] as $period){
            $choices=$available[$period->format('Y-m')]??[];
            if(count($choices)<2)continue;
            usort($choices,static function($a,$b){return strcmp($a['day'],$b['day']);});
            $refs=[];
            foreach(array_slice($choices,0,24) as $choice){
                list($cid,$batch)=$choice['ref'];
                $item=self::plan_copy($workspace,$cid,$batch);
                if(!$item||($item['product']['visibility']??'visible')!=='visible')continue;
                $refs[]=$choice['ref'];
                if(count($refs)===8)break;
            }
            if(count($refs)<2)continue;
            $draft=self::roundup($workspace,$refs);
            if(!$draft)continue;
            $draft['subject']=self::brand_name().' | '.wp_date('F Y',$period->getTimestamp());
            return $draft;
        }
        return null;
    }
    // A private draft assembled from current approved material, never a send or a saved draft.
    static function weekly_digest($workspace,$today){
        $zone=wp_timezone();
        $start=DateTimeImmutable::createFromFormat('!Y-m-d',$today,$zone);
        if(!$start||$start->format('Y-m-d')!==$today)return null;
        $end=$start->modify('+6 days')->format('Y-m-d');
        $rows=[];
        $types=['Facebook post'=>0,'Instagram post'=>1];
        foreach((array)($workspace['campaigns']??[]) as $campaign){
            if(!self::campaign_matches_brand($workspace,$campaign))continue;
            $cid=$campaign['id']??'';
            if(!is_string($cid)||!preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$cid))continue;
            $campaignDay=$campaign['date']??'';
            if(empty($campaign['nativeProductId'])&&is_string($campaignDay)&&preg_match('/^\d{4}-\d{2}-\d{2}$/D',$campaignDay)&&$campaignDay<$today)continue;
            foreach((array)($campaign['drafts']??[]) as $post){
                $kind=$post['kind']??'';$day=$post['packageDate']??'';$batch=$post['batchId']??'';$id=$post['id']??'';
                if(($post['approved']??false)!==true||!empty($post['contactId'])||!is_string($kind)||!isset($types[$kind])||
                    !is_string($day)||$day<$today||$day>$end||!preg_match('/^\d{4}-\d{2}-\d{2}$/D',$day)||!checkdate((int)substr($day,5,2),(int)substr($day,8,2),(int)substr($day,0,4))||
                    !is_string($id)||!preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$id)||!is_string($batch)||!preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$batch)||
                    !in_array($post['batchLabel']??'',['Dex weekly promotion','Dex weekly drafts','Dex shop suggestion','Dex monthly promotion'],true)||
                    !is_string($post['text']??null)||!trim($post['text']))continue;
                $rows[]=[$day,$types[$kind],$cid,$batch,$id];
            }
        }
        sort($rows);
        $sections=[];$seen=[];$products=[];
        foreach(array_slice($rows,0,32) as $row){
            list(,,$cid,$batch,$id)=$row;
            if(isset($seen[$cid]))continue;
            $item=self::plan_copy($workspace,$cid,$batch,$id);
            if(!$item)continue;
            if(isset($item['product'])){
                $pid=$item['product']['id'];
                if($item['product']['visibility']!=='visible'||isset($products[$pid]))continue;
                $products[$pid]=true;
            }
            $seen[$cid]=true;
            $sections[]=self::roundup_section($item);
            if(count($sections)===3)break;
        }
        if(!$sections)return null;
        return ['subject'=>self::brand_name().' | Coming up this week','body'=>'Here’s what’s coming up at '.self::brand_name().'.',
            'url'=>'','topic'=>$sections[0]['topic'],'sections'=>$sections,'personalised'=>true];
    }
    private static function sales_table(){
        global $wpdb;
        return $wpdb->prefix.'dtrms_newsletter_sales';
    }
    static function install_sales(){
        global $wpdb;
        $table=self::sales_table();
        require_once ABSPATH.'wp-admin/includes/upgrade.php';
        dbDelta("CREATE TABLE $table (
            order_id bigint(20) unsigned NOT NULL,
            campaign char(36) NOT NULL,
            currency varchar(8) NOT NULL,
            amount decimal(22,6) NOT NULL,
            PRIMARY KEY  (order_id),
            KEY campaign (campaign)
        ) ".$wpdb->get_charset_collate().";");
        return $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($table)))===$table;
    }
    static function forget_order($id){
        global $wpdb;
        if(get_option('dtrms_mail_sales_ready'))$wpdb->delete(self::sales_table(),['order_id'=>absint($id)]);
    }
    static function update_sale($id,$refund_removed=false){
        if(!function_exists('wc_get_order')||!get_option('dtrms_mail_sales_ready'))return;
        $order=wc_get_order($id);
        if($order&&$order->get_type()==='shop_order')self::save_sale($order,$refund_removed);
    }
    private static function save_sale($order,$refund_removed=false){
        global $wpdb;
        $id=$order->get_id();
        if(!$order->is_paid()){self::forget_order($id);return;}
        $meta='_wc_order_attribution_utm_';
        $code=(string)$order->get_meta($meta.'campaign');
        if($order->get_meta($meta.'source')!=='dtrms'||$order->get_meta($meta.'medium')!=='email'||!wp_is_uuid($code)){
            self::forget_order($id);return;
        }
        $job=get_option(self::JOB,[]);
        if(!$job)return;
        foreach(array_merge([self::summary($job)],$job['archive']??[]) as $item){
            if(empty($item['sales'])||($item['id']??'')!==$code)continue;
            $table=self::sales_table();
            // Some WooCommerce stores clear the refund list but retain the cached
            // aggregate during deletion. Read the remaining refunds for this event.
            $refunded=$refund_removed?array_sum(array_map(static function($refund){return (float)$refund->get_amount();},$order->get_refunds())):(float)$order->get_total_refunded();
            $amount=max(0,(float)$order->get_total()-$refunded);
            if(!$amount){self::forget_order($id);return;}
            if(!get_option('dtrms_mail_sales')||!get_option('dtrms_mail_enabled')){
                $wpdb->update($table,['amount'=>$amount],['order_id'=>$id,'campaign'=>$code]);
                return;
            }
            $wpdb->replace($table,['order_id'=>$id,'campaign'=>$code,'currency'=>$order->get_currency(),'amount'=>$amount]);
            return;
        }
    }
    private static function sales_report(){
        global $wpdb;
        $totals=[];
        if(!get_option('dtrms_mail_sales'))return $totals;
        $table=self::sales_table();
        foreach((array)$wpdb->get_results("SELECT campaign,currency,COUNT(*) AS orders_count,SUM(amount) AS amount FROM $table GROUP BY campaign,currency") as $row){
            $totals[$row->campaign][]=(int)$row->orders_count.' paid · '.$row->currency.' '.number_format_i18n((float)$row->amount,2);
        }
        return $totals;
    }
    private static function visits_table(){
        global $wpdb;
        return $wpdb->prefix.'dtrms_newsletter_visits';
    }
    static function install_visits(){
        global $wpdb;
        $table=self::visits_table();
        require_once ABSPATH.'wp-admin/includes/upgrade.php';
        dbDelta("CREATE TABLE $table (
            campaign char(36) NOT NULL,
            topic varchar(16) NOT NULL,
            visits bigint(20) unsigned NOT NULL DEFAULT 0,
            PRIMARY KEY  (campaign,topic)
        ) ".$wpdb->get_charset_collate().";");
        return $wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($table)))===$table;
    }
    private static function visit_key($id,$topic){
        $key=$id.'.'.$topic;
        return $key.'.'.hash_hmac('sha256',get_current_blog_id().'|'.$key,wp_salt('auth'));
    }
    private static function tag_links($draft,$id,$sales=false){
        if(!empty($draft['sections'])){
            foreach($draft['sections'] as $i=>$section)$draft['sections'][$i]=self::tag_links($section,$id,$sales);
        }elseif(!empty($draft['url'])&&wp_parse_url($draft['url'],PHP_URL_SCHEME)==='https'&&
            strtolower((string)wp_parse_url($draft['url'],PHP_URL_HOST))===strtolower((string)wp_parse_url(home_url(),PHP_URL_HOST))){
            if($sales&&!preg_match('/[?&]utm_/i',$draft['url']))$draft['url']=add_query_arg(['utm_source'=>'dtrms','utm_medium'=>'email','utm_campaign'=>$id,'utm_content'=>$draft['topic']],$draft['url']);
            $draft['url']=add_query_arg('dtrms_visit',self::visit_key($id,$draft['topic']),$draft['url']);
        }
        return $draft;
    }
    private static function open_image($job,$row){
        if(empty($job['opens'])||empty($row->open_consent)||!get_option('dtrms_mail_opens')||!get_option('dtrms_mail_visits'))return '';
        $src=add_query_arg('dtrms_visit',self::visit_key($job['id'],'loads'),self::url('image'));
        return '<img width="1" height="1" alt="" src="'.esc_url($src).'">';
    }
    static function record_visit(){
        global $wpdb;
        if(!isset($_GET['dtrms_visit'])||!is_string($_GET['dtrms_visit'])||($_SERVER['REQUEST_METHOD']??'')!=='GET'||is_404()||is_preview()||!get_option('dtrms_mail_visits')||!get_option('dtrms_mail_enabled'))return;
        $key=$_GET['dtrms_visit'];
        $parts=explode('.',$key);
        if(count($parts)!==3||!wp_is_uuid($parts[0])||(!isset(self::topics()[$parts[1]])&&$parts[1]!=='loads')||!hash_equals(self::visit_key($parts[0],$parts[1]),$key))return;
        $job=get_option(self::JOB,[]);
        if(!$job)return;
        foreach(array_merge([self::summary($job)],$job['archive']??[]) as $item){
            if(($item['id']??'')!==$parts[0]||empty($item['tracked'])||$item['start']<time()-90*DAY_IN_SECONDS)continue;
            if($parts[1]==='loads'&&(!get_option('dtrms_mail_opens')||empty($item['opens'])||($_GET['dtrms_mail']??'')!=='image'))return;
            $table=self::visits_table();
            $wpdb->query($wpdb->prepare("INSERT INTO $table (campaign,topic,visits) VALUES (%s,%s,1) ON DUPLICATE KEY UPDATE visits=visits+1",$parts[0],$parts[1]));
            return;
        }
    }
    private static function visit_totals(){
        global $wpdb;
        if(!get_option('dtrms_mail_visits'))return [];
        $table=self::visits_table();$counts=[];
        foreach((array)$wpdb->get_results("SELECT campaign,topic,visits FROM $table") as $row){
            if(isset(self::topics()[$row->topic]))$counts[$row->campaign][$row->topic]=(int)$row->visits;
        }
        return $counts;
    }
    private static function advice($items,$counts){
        global $wpdb;
        $table=self::table();
        $recent=[];$interest=[];
        foreach($items as $item){
            if(!$item['accepted']||$item['start']<time()-30*DAY_IN_SECONDS)continue;
            foreach($item['topics']??[] as $topic)$recent[$topic]=true;
            foreach($counts[$item['id']??'']??[] as $topic=>$n)$interest[$topic]=($interest[$topic]??0)+$n;
        }
        $sizes=[];
        foreach(self::topics() as $topic=>$label){
            $size=(int)$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $table WHERE status='active' AND FIND_IN_SET(%s,topics)",$topic));
            if($size>0&&!isset($recent[$topic]))$sizes[$topic]=$size;
        }
        if($sizes){
            arsort($sizes);$topic=array_key_first($sizes);
            return 'Consider '.self::topics()[$topic].'. Active subscribers interested in this topic · '.$sizes[$topic].'. No recent handoff appears in the available topic history.';
        }
        if($interest){
            arsort($interest);$topic=array_key_first($interest);
            return 'Review '.self::topics()[$topic].' for a follow-up. Recent campaigns recorded '.$interest[$topic].' website visits for this topic.';
        }
        return '';
    }
    private static function summary($job){
        return ['id'=>$job['id'],'opens'=>!empty($job['opens']),'sales'=>!empty($job['sales']),'tracked'=>!empty($job['tracked']),'topics'=>self::topics_for($job['draft']),'start'=>$job['start'],'state'=>$job['state'],'total'=>$job['total'],'accepted'=>$job['accepted'],'failed'=>$job['failed'],'skipped'=>$job['skipped'],'uncertain'=>$job['uncertain'],'subject'=>$job['draft']['subject']];
    }
    // Read-only, aggregate list activity for the current consent-bound brand.
    // Job counters are cumulative per campaign; they are not dated deliveries.
    public static function weekly_report($workspace,$now){
        global $wpdb;
        if(!DTRMS_Access::allowed()||!is_array($workspace)||!self::workspace_can_send($workspace)||!get_option('dtrms_mail_enabled')||!self::exists()||!($now instanceof DateTimeImmutable))return null;
        $end=$now->setTime(0,0,0);$from=$end->modify('-7 days');$table=self::table();
        $stats=$wpdb->get_row($wpdb->prepare("SELECT COUNT(CASE WHEN status='active' THEN 1 END) active_total, COUNT(CASE WHEN confirmed >= %d AND confirmed < %d THEN 1 END) joined, COUNT(CASE WHEN withdrawn >= %d AND withdrawn < %d THEN 1 END) left_count FROM $table",$from->getTimestamp(),$end->getTimestamp(),$from->getTimestamp(),$end->getTimestamp()));
        if(!$stats||$wpdb->last_error)return null;
        $job=get_option(self::JOB,[]);$items=[];$seen=[];
        if(is_array($job)&&isset($job['id']))$items=array_merge([$job],is_array($job['archive']??null)?array_slice($job['archive'],0,29):[]);
        $rows=[];$visitTable=self::visits_table();
        $visitsReady=get_option('dtrms_mail_visits')&&$wpdb->get_var($wpdb->prepare('SHOW TABLES LIKE %s',$wpdb->esc_like($visitTable)))===$visitTable;
        foreach($items as $i=>$item){
            if(!is_array($item)||!is_string($item['id']??null)||!wp_is_uuid($item['id'])||isset($seen[$item['id']])||!is_int($item['start']??null)||$item['start']<1||!in_array($item['state']??'',['queued','paused','complete','cancelled'],true))continue;
            // Include the active job even if its start was older or is upcoming.
            if($item['start']<$now->modify('-30 days')->getTimestamp()&&!($i===0&&in_array($item['state'],['queued','paused'],true)))continue;
            $counts=[];foreach(['total','accepted','failed','skipped','uncertain'] as $key){
                if(!is_int($item[$key]??null)||$item[$key]<0||$item[$key]>500)continue 2;
                $counts[$key]=$item[$key];
            }
            if($counts['accepted']+$counts['failed']+$counts['skipped']+$counts['uncertain']>$counts['total'])continue;
            $seen[$item['id']]=true;$visits=null;
            if($visitsReady&&!empty($item['tracked'])){
                $topics=array_keys(self::topics());$marks=implode(',',array_fill(0,count($topics),'%s'));
                $n=$wpdb->get_var($wpdb->prepare("SELECT COALESCE(SUM(visits),0) FROM $visitTable WHERE campaign=%s AND topic IN ($marks)",array_merge([$item['id']],$topics)));
                if(!$wpdb->last_error&&is_numeric($n)&&$n>=0&&$n<=1000000000)$visits=(int)$n;
            }
            $subject=current_user_can('manage_options')?wp_html_excerpt(sanitize_text_field($item['draft']['subject']??$item['subject']??''),150):'';
            $rows[]=array_merge(['start'=>wp_date('Y-m-d',$item['start'],$now->getTimezone()),'state'=>$item['state'],'subject'=>$subject,'visits'=>$visits],$counts);
            if(count($rows)>=6)break;
        }
        return ['from'=>$from->format('Y-m-d'),'to'=>$end->modify('-1 day')->format('Y-m-d'),'timezone'=>$now->getTimezone()->getName(),'checkedAt'=>$now->format(DATE_ATOM),
            'active'=>(int)$stats->active_total,'joined'=>(int)$stats->joined,'withdrawn'=>(int)$stats->left_count,'campaigns'=>$rows];
    }
    public static function weekly_report_ajax(){
        DTRMS_Access::guard_ajax(false);check_ajax_referer('dtrms_save','nonce');nocache_headers();
        $state=get_user_meta(get_current_user_id(),DTR_Marketing_Studio::META,true);
        $result=self::weekly_report($state,current_datetime());
        if(!$result)wp_send_json_error(['message'=>'Email reporting is unavailable for this workspace. Check that its business matches the configured mailing list and email marketing is enabled.'],403);
        wp_send_json_success($result);
    }
    private static function report($admin){
        global $wpdb;
        $table=self::table();
        $since=time()-30*DAY_IN_SECONDS;
        $stats=$wpdb->get_row($wpdb->prepare("SELECT COUNT(CASE WHEN status='active' THEN 1 END) active_total, COUNT(CASE WHEN confirmed >= %d THEN 1 END) joined, COUNT(CASE WHEN withdrawn >= %d THEN 1 END) left_count FROM $table",$since,$since));
        if(!$stats)return '';
        $out='<details><summary>Email report · '.(int)$stats->active_total.' active subscriber'.((int)$stats->active_total===1?'':'s').'</summary><p>Last 30 days · '.(int)$stats->joined.' confirmations · '.(int)$stats->left_count.' unsubscribes</p><small>Based on the latest dates held for each address.</small>';
        $labels=['signup'=>'Signup form','footer'=>'Compact form','account'=>'My Account','popup'=>'Homepage popup','checkout'=>'Classic checkout','checkout-block'=>'Checkout Block'];
        $sources=$wpdb->get_results($wpdb->prepare("SELECT source,COUNT(*) AS n FROM $table WHERE confirmed >= %d GROUP BY source ORDER BY n DESC,source",$since));
        if($sources){
            $out.='<p>Confirmations by signup route</p><ul>';
            foreach($sources as $source)$out.='<li>'.esc_html($labels[$source->source]??'Other').' · '.(int)$source->n.'</li>';
            $out.='</ul>';
        }
        $job=get_option(self::JOB,[]);
        $items=$job?array_merge([self::summary($job)],$job['archive']??[]):[];
        $counts=self::visit_totals();
        $sales=$admin?self::sales_report():[];
        $loads=get_option('dtrms_mail_opens')?$wpdb->get_results("SELECT campaign,visits FROM ".self::visits_table()." WHERE topic='loads'",OBJECT_K):[];
        $advice=self::advice($items,$counts);
        if($advice)$out.='<p><strong>Dex suggests</strong><br>'.esc_html($advice).'</p>';
        if($job){
            if(get_option('dtrms_mail_visits'))$out.='<small>Visits include repeats and automated requests. Cached pages can be missed.</small>';
            $out.='<p>Recent campaigns · mailer acceptance does not confirm inbox delivery.</p>';
            foreach($items as $item){
                $out.='<p><strong>'.esc_html(wp_date('d M Y',$item['start']).' · '.$item['state']).'</strong>'.($admin?'<br>'.esc_html($item['subject']):'').'<br>'.(int)$item['accepted'].' of '.(int)$item['total'].' handed to mailer · '.(int)$item['failed'].' failed · '.(int)$item['skipped'].' skipped · '.(int)$item['uncertain'].' uncertain</p>';
                if(isset($loads[$item['id']??'']))$out.='<p>Opt-in image loads · '.(int)$loads[$item['id']]->visits.' (includes preloads and repeats)</p>';
                if(isset($sales[$item['id']??'']))$out.='<p>Attributed orders · '.esc_html(implode(' / ',$sales[$item['id']])).'</p>';
                if(!empty($item['tracked'])&&get_option('dtrms_mail_visits')){
                    $lines=[];
                    foreach($counts[$item['id']]??[] as $topic=>$number)$lines[]=self::topics()[$topic].' · '.$number;
                    $out.='<small>Website visits · '.esc_html($lines?implode(' / ',$lines):'none recorded').'</small>';
                }
            }
        }
        return $out.'</details>';
    }
    static function roundup($workspace,$refs){
        if(!is_array($refs)||count($refs)<2||count($refs)>8)return null;
        $sections=[];$seen=[];
        foreach($refs as $pair){
            if(!is_array($pair)||!is_string($pair[0]??null)||!is_string($pair[1]??null)||isset($seen[$pair[0]]))return null;
            $seen[$pair[0]]=true;
            $item=self::plan_copy($workspace,$pair[0],$pair[1]);
            if(!$item)return null;
            $sections[]=self::roundup_section($item);
        }
        return ['subject'=>self::brand_name().' | Your roundup','body'=>'Here’s what’s happening at '.self::brand_name().'.','url'=>'','topic'=>$sections[0]['topic'],'sections'=>$sections,'personalised'=>true];
    }
    private static function roundup_section($item){
        if(empty($item['product']))$item['body']=preg_replace('/^Hello,\s*|\s*Thanks for supporting '.preg_quote(self::brand_name(),'/').'\.$/u','',$item['body']);
        else $item['subject']=$item['product']['title'];
        return $item;
    }
    private static function section_key($data){
        return hash_hmac('sha256',get_current_blog_id().':'.get_current_user_id().':'.$data,wp_salt());
    }
    private static function section_fields($draft){
        $data=base64_encode(wp_json_encode($draft['sections']));
        $html='<input type="hidden" name="stories" value="'.esc_attr($data).'"><input type="hidden" name="seal" value="'.self::section_key($data).'">';
        foreach($draft['sections'] as $i=>$item){
            $limited=isset($item['product'])&&$item['product']['visibility']!=='visible';
            $html.='<section><label><input type="checkbox" name="keep_'.$i.'" value="yes" '.checked(!$limited,true,false).'> Include '.esc_html($item['subject']).'</label>';
            if($limited)$html.='<p>Hidden or limited visibility. Select only to promote the direct link.</p>';
            $html.='<small>'.esc_html(self::topics()[$item['topic']].' · '.$item['url']).'</small><textarea aria-label="Section '.($i+1).'" name="story_'.$i.'" maxlength="4500" rows="5">'.esc_textarea($item['body']).'</textarea>';
            if(!empty($item['product']['image']))$html.='<label><input type="checkbox" name="art_'.$i.'" value="yes" '.checked(!empty($item['art']),true,false).'> Use the shop image with permission</label>';
            $html.='</section>';
        }
        return $html;
    }
    private static function read_sections(){
        $data=self::field('stories');
        if(!hash_equals(self::section_key($data),self::field('seal')))wp_die('Reopen the original plan.');
        $items=json_decode(base64_decode($data,true),true);
        $sections=[];
        foreach($items as $i=>$item){
            if(self::field('keep_'.$i)!=='yes')continue;
            if(!isset(self::topics()[$item['topic']??'']))wp_die('The mailing-list identity changed. Prepare the email again.');
            $item['body']=sanitize_textarea_field(self::field('story_'.$i));
            if(!$item['body']||strlen($item['body'])>18000)wp_die('Check your section wording.');
            $item['art']=self::field('art_'.$i)==='yes';
            if(!self::fresh_product($item,get_current_user_id()))wp_die('Product changed. Prepare the roundup again.');
            $sections[]=$item;
        }
        if(!$sections)wp_die('Select at least one section.');
        return $sections;
    }
    static function plan_copy($state,$campaign,$batch,$approved_id=null){
        foreach([$campaign,$batch] as $ref)if(!is_string($ref)||!preg_match('/^[A-Za-z0-9_-]{1,80}$/D',$ref))return null;
        foreach((array)($state['campaigns']??[]) as $c){
            if(($c['id']??null)!==$campaign||!self::campaign_matches_brand($state,$c))continue;
            $text='';$found=false;
            $labels=['Dex weekly promotion','Dex monthly promotion','Dex weekly drafts','Dex shop suggestion'];
            foreach((array)($c['drafts']??[]) as $d){
                if(!empty($d['contactId'])||($d['batchId']??null)!==$batch||!in_array($d['batchLabel']??'',$labels,true))continue;
                if($approved_id!==null&&(($d['id']??null)!==$approved_id||($d['approved']??false)!==true))continue;
                if($approved_id===null&&in_array($d['batchLabel'],['Dex weekly promotion','Dex monthly promotion'],true))$found=true;
                if(!in_array($d['kind']??'',['Facebook post','Instagram post'],true)||!is_string($d['text']??null)||!trim($d['text']))continue;
                $found=true;
                $text=sanitize_textarea_field($d['text']);
                if($d['kind']==='Facebook post'&&($converted=self::reuse_facebook_tags($d['post']['postLink']??'',$text)))$text=$converted['body'];
                if($approved_id!==null||$d['kind']==='Facebook post')break;
            }
            if(!$found)return null;
            if(!empty($c['nativeProductId'])){
                $product=self::product(absint($c['nativeProductId']));
                return $product&&$product['url']===($c['link']??'')?$product:null;
            }
            $name=sanitize_text_field($c['name']??'');
            if(!$name)return null;
            $type=$c['type']??'';
            $topic=self::campaign_topic($type);
            $link=$c['link']??'';
            $url=is_string($link)&&strpos($link,'https://')===0?esc_url_raw($link,['https']):'';
            if($url)$text=preg_replace('/^\\h*'.preg_quote($url,'/').'\\h*$/m','',$text);
            $text=trim(preg_replace('/(?:^|\s)#[\p{L}\p{N}_]+/u',' ',$text));
            // Strip only the known boilerplate on its own line; keep edited public wording.
            $text=trim(preg_replace('/^\h*(?:Who would you share this with\?|Save the date and tag someone who should know\.)\h*$/m','',$text));
            if(self::business_mail())$text=trim(str_replace('Find out more via the link in our bio.','',$text));
            if(!$text)$text='Here’s the latest from '.self::brand_name().' about '.$name.'.';
            return ['subject'=>wp_html_excerpt($name,150),'body'=>"Hello,\n\n".$text."\n\nThanks for supporting ".self::brand_name().".",'topic'=>$topic,'url'=>$url];
        }
        return null;
    }
    // Lift only the exact trailing Facebook tag set produced by the Studio editor.
    // Leave third-party campaigns, duplicate tags and private/signed links untouched.
    private static function reuse_facebook_tags($link,$body){
        if(!is_string($link)||strpos($link,'https://')!==0||strpos($link,'\\')!==false||preg_match('/[\s\x00-\x1f]/',$link))return null;
        $hash=strpos($link,'#');
        $base=$hash===false?$link:substr($link,0,$hash);
        $fragment=$hash===false?'':substr($link,$hash);
        $q=strpos($base,'?');
        if($q===false||!preg_match('/^(?:(.*)&)?utm_source=facebook&utm_medium=social&utm_campaign=([a-z0-9]+(?:-[a-z0-9]+)*)$/D',substr($base,$q+1),$m)||strlen($m[2])>60)return null;
        $parts=wp_parse_url($link);
        if(empty($parts['host'])||isset($parts['user'])||isset($parts['pass']))return null;
        foreach(explode('&',$m[1]) as $param){
            $key=strtolower(urldecode(explode('=',$param,2)[0]));
            if(preg_match('/^(?:utm_|x-amz-|x-goog-|token$|access_token$|signature$|sig$|preview$|preview_nonce$|_wpnonce$|key$|nonce$|auth$|expires$|policy$)/',$key))return null;
        }
        $clean=substr($base,0,$q).($m[1]!==''?'?'.$m[1]:'').$fragment;
        $body=preg_replace_callback('~https?://[^\s<>"\']+~i',static function($match)use($link,$clean){
            $token=$match[0];
            $trimmed=rtrim($token,'.,;!?)]}');
            if($token===$link)return $clean;
            if($trimmed===$link)return $clean.substr($token,strlen($trimmed));
            return $token;
        },$body);
        return ['url'=>$clean,'body'=>$body,'campaign_label'=>$m[2]];
    }
    static function sources($state){
        $sources=[];
        foreach(array_reverse((array)($state['campaigns']??[])) as $campaign){
            if(!self::campaign_matches_brand($state,$campaign))continue;
            foreach(array_reverse((array)($campaign['drafts']??[])) as $draft){
                if(!empty($draft['contactId'])||!in_array($draft['kind']??'',['Facebook post','Instagram post'],true)||empty($draft['approved'])||!is_string($draft['text']??null)||!trim($draft['text']))continue;
                $subject=wp_html_excerpt(sanitize_text_field($campaign['name']??''),150);
                $link=$draft['post']['postLink']??$campaign['link']??'';
                $body=sanitize_textarea_field($draft['text']);
                $art=$draft['imageId']??'';
                $id=hash('sha256',wp_json_encode([$campaign['id']??'',$draft['id']??'',$subject,$body,$link,$draft['kind'],$art]));
                $type=$campaign['type']??'';
                $topic=self::campaign_topic($type);
                $sources[$id]=['subject'=>$subject,'body'=>$body,'topic'=>$topic,'url'=>is_string($link)&&strpos($link,'https://')===0?esc_url_raw($link,['https']):'','kind'=>$draft['kind']];
                if($draft['kind']==='Facebook post'&&($converted=self::reuse_facebook_tags($sources[$id]['url'],$body))){
                    $sources[$id]=$converted+$sources[$id];
                }
                if(is_string($art)&&preg_match('/^[a-f0-9]{64}$/D',$art)){
                    $alt=wp_html_excerpt(sanitize_text_field($draft['post']['postAlt']??''),200);
                    $sources[$id]['image']=['id'=>$art,'alt'=>$alt,'position'=>'above'];
                }
                if(count($sources)>=30)return $sources;
            }
        }
        return $sources;
    }
    private static function draft_stamp($draft,$replacement){
        return hash_hmac('sha256',wp_json_encode([get_current_blog_id(),get_current_user_id(),$replacement,$draft]),wp_salt('nonce'));
    }
    private static function desk($post){
        global $wpdb;
        $admin=current_user_can('manage_options');
        $table=self::table();$uid=get_current_user_id();$notice='';
        $workspace=get_user_meta($uid,DTR_Marketing_Studio::META,true);
        if(!self::workspace_can_send($workspace)){
            if(!$post)self::wrong_workspace_page($workspace);
            check_admin_referer('dtr-mail-desk');
            if(self::field('task')!=='business_mail_brand'||!self::can_begin_brand($workspace))wp_die('Return to the mailing-list business before changing its email settings, draft, subscribers or queue.',403);
        }
        $sources=self::sources($workspace);
        $copy=null;$task='';
        $monthly=null;$weekly=null;
        $weekly_requested=!$post&&($_GET['weekly_digest']??'')==='1';
        if(!$post&&(($_GET['mail_step']??'')==='compose'||$weekly_requested)&&!isset($_GET['roundup'])&&!isset($_GET['promotion'])&&!isset($_GET['monthly']))$weekly=self::weekly_digest($workspace,wp_date('Y-m-d'));
        if(!$post&&(($_GET['mail_step']??'')==='compose'||isset($_GET['monthly']))&&!$weekly_requested&&!isset($_GET['roundup'])&&!isset($_GET['promotion']))$monthly=self::monthly($workspace,wp_date('Y-m-d'));
        if($weekly_requested){
            $copy=$weekly;
            $notice=$copy?'Dex used approved promotions from the next seven days. Review each section and its linked product, then save to check the subscriber audience. Nothing has been queued.':'No eligible approved promotions for the next seven days. Your saved draft is unchanged.';
        }elseif(!$post&&isset($_GET['monthly'])){
            if(!$monthly||!is_string($_GET['monthly'])||!hash_equals(hash('sha256',wp_json_encode($monthly)),$_GET['monthly']))self::page('Your plan changed','<a href="'.esc_url(self::url()).'">Refresh newsletter ideas</a>');
            $copy=$monthly;
            $notice='Check each section, especially dates and offers. Save to replace your current draft. Nothing has been queued.';
        }elseif(!$post&&isset($_GET['roundup'])){
            $copy=self::roundup($workspace,json_decode(wp_unslash((string)$_GET['roundup']),true));
            if(!$copy)self::page('Reopen your marketing plan','Check the selected campaigns and shop availability.');
            $notice='Review each section. Save to check the audience and preview each topic.';
        }elseif(!$post&&isset($_GET['promotion'],$_GET['batch'])){
            $copy=self::plan_copy($workspace,wp_unslash($_GET['promotion']),wp_unslash($_GET['batch']));
            if(!$copy)self::page('Promotion unavailable','Check the saved plan, product and permissions. <a href="'.esc_url(self::url()).'">Open email marketing</a>');
            $notice='Dex prepared a starting point from your saved promotion. Check the wording, subscriber topic and link before saving. Nothing has been sent.';
        }
        $key='_dtrms_newsletter_draft_'.get_current_blog_id();
        $stored=get_user_meta($uid,$key,true);
        $draft=(is_array($stored)?$stored:[])+['subject'=>'','body'=>'','url'=>'','topic'=>self::default_topic()];
        $step=is_string($_GET['mail_step']??null)?$_GET['mail_step']:'home';
        if(!in_array($step,['home','setup','placement','delivery','compose','preview','manage'],true))$step='home';
        if($copy)$step='compose';
        if(isset($_GET['pg']))$step='manage';
        if($post){
            check_admin_referer('dtr-mail-desk');
            $task=self::field('task');
            if(in_array($task,['queue','blank','search','generate','reuse','announce','business_idea','save','save_later','test','receipt'],true)&&!self::workspace_can_send($workspace))wp_die('This workspace does not match the mailing-list business. Return to its business setup before preparing or sending email. Your saved draft is unchanged.');
            if($admin&&in_array($task,['queue','pause','resume','cancel'],true)){
                $start=time();
                if($task==='queue'){
                    if(self::field('approve')!=='yes')wp_die('Confirm the subscriber count first.');
                    if(self::field('start')){
                        $local=DateTimeImmutable::createFromFormat('!Y-m-d\TH:i',self::field('start'),wp_timezone());
                        if(!$local||$local->format('Y-m-d\TH:i')!==self::field('start'))wp_die('Choose a valid local time.');
                        $start=$local->getTimestamp();
                    }
                }
                $queue_result=null;
                $notice=self::transition($task,$draft,self::field('version'),$start,$queue_result);
                if($task==='queue'&&empty($queue_result['saved'])){
                    $step='preview';
                    self::result_redirect($uid,$step,self::preview_signature($draft,wp_get_current_user()->user_email),$notice);
                }else{
                    $step='manage';
                    self::result_redirect($uid,$step,$queue_result['job']??self::queue_result_context(get_option(self::JOB,[])),$notice);
                }
            }
            if($admin&&$task==='business_mail_brand'){
                $brand=self::workspace_brand($workspace);
                if(!$brand||self::field('confirm_business_mail')!=='yes'||get_option('dtrms_mail_enabled')||!self::install()||!self::can_brand()||!add_option(self::BRAND,$brand,'',false))
                    wp_die('A new email identity can only be set before accepting signups, with no existing subscriber records, welcome customisation or queued campaigns. Existing mail settings are unchanged.');
                $step='setup';
                $notice='Business email identity saved. Review signups before opening the mailing list.';
            }
            if($admin&&$task==='signup_settings'){
                $enable=self::field('enable')==='yes';
                if($enable&&self::workspace_brand($workspace)&&!self::business_mail()&&self::field('keep_dtr_mail')!=='yes'&&!get_option('dtrms_mail_enabled'))wp_die('Choose the business email identity or explicitly keep the existing Dark Trooper mailing list before enabling signups.');
                if($enable&&!self::install())wp_die('Could not create the local mailing list.');
                update_option('dtrms_mail_enabled',$enable);
                if(!$enable)self::pause_for_settings();
                $step='placement';
                $notice=self::setup_saved_notice($step,'signups',$enable,false);
                self::setup_redirect($step,'signups');
            }
            if($admin&&$task==='placement_settings'){
                update_option('dtrms_mail_checkout_auto',in_array(self::checkout_type(),['classic','block'],true)&&self::field('checkout_auto')==='yes');
                update_option('dtrms_mail_footer',self::elementor_footer_available()&&self::field('footer')==='yes');
                update_option('dtrms_mail_popup',self::field('popup')==='yes');
                $step='delivery';
                $notice=self::setup_saved_notice($step,'placements',false,false);
                self::setup_redirect($step,'placements');
            }
            if($admin&&in_array($task,['delivery_settings','delivery_150'],true)){
                $confirmed=self::field('provider300')==='yes';
                $step='delivery';
                if($task==='delivery_150'&&(!$confirmed||self::field('delivery')!=='yes'||!get_option('dtrms_mail_enabled'))){
                    $notice='To use the 150/hour preset, enable signups, allow scheduling and confirm your SMTP allowance.';
                }else{
                    $enabled=get_option('dtrms_mail_enabled')&&self::field('delivery')==='yes';
                    $cap=self::delivery_limits($enabled,$confirmed,self::field('hourly_limit'),self::field('daily_limit'),$task==='delivery_150');
                    update_option('dtrms_mail_limits',$cap,false);
                    update_option('dtrms_mail_provider_300',$confirmed,false);
                    if(!$enabled)self::pause_for_settings();
                    $notice=self::setup_saved_notice($step,'delivery',$enabled,$cap);
                    self::setup_redirect($step,'delivery');
                }
            }
            if($admin&&$task==='tracking_settings'){
                $visits=self::field('visits')==='yes';
                if($visits&&!self::install_visits())wp_die('Could not create the local visit report.');
                $sales=$visits&&self::field('sales')==='yes';
                if($sales&&!self::install_sales())wp_die('Unable to create the sales report table.');
                if($sales)update_option('dtrms_mail_sales_ready',true);
                update_option('dtrms_mail_sales',$sales);
                update_option('dtrms_mail_opens',$visits&&self::field('opens')==='yes');
                update_option('dtrms_mail_visits',$visits);
                $step='delivery';
                $notice=self::setup_saved_notice($step,'reporting',false,false);
                self::setup_redirect($step,'reporting');
            }
            if($admin&&$task==='csv')self::download();
            if($admin&&$task==='block'){
                $notice=self::block(absint(self::field('subscriber')),self::field('proof'))?'Address blocked from new signups and delivery.':'No change.';
            }
            if($admin&&$task==='remove'){
                $n=self::withdraw(absint(self::field('subscriber')),self::field('proof'));
                $notice=$n?'Subscription stopped.':'No change.';
            }
            if($task==='business_idea'){
                $index=self::field('business_idea');
                if(is_array($workspace['businessProfile']??null)&&self::workspace_can_send($workspace)&&preg_match('/^[0-2]$/D',$index))
                    $copy=self::business_idea_copy((int)$index,self::field('business_subject'),self::field('business_details'),self::field('business_url'),$workspace);
                $notice=$copy?'Review this suggested email. No draft has been replaced or sent.':'Check the title, details, link and mailing-list business.';
                $step='compose';
            }
            if($task==='blank')$copy=['subject'=>'','body'=>'','url'=>'','topic'=>self::default_topic()];
            if($task==='announce'){
                $idea=self::suggestion(absint(self::field('product_id')));
                if($idea&&hash_equals(hash('sha256',$idea['subject'].$idea['snapshot']),self::field('idea'))){
                    $copy=$idea;
                    $notice='Review the audience, product and any offer dates. No email has been queued.';
                }else $notice='This suggestion changed. Reopen Email marketing to refresh the options.';
            }
            if($task==='generate'){
                $copy=self::product(absint(self::field('product_id')));
                $notice=$copy?'Dex prepared a draft. Check the wording, audience and price before saving.':'Product unavailable. Check stock and access.';
            }
            if($task==='reuse'){
                $copy=$sources[self::field('source')]??null;
                $notice=$copy?'Review the wording, image and audience. Your saved draft changes only when you save.':'This post changed. Choose another post.';
                if(!empty($copy['campaign_label']))$notice.=' Facebook tags were removed from the reused link. Open Button link to reuse the campaign label for email.';
            }
            if(in_array($task,['save','save_later'],true)){
                $replacement=self::field('replacement')==='yes';
                if(!hash_equals(self::draft_stamp($draft,$replacement),self::field('draft_stamp')))wp_die('Your saved draft changed. Use Back to copy any edits you want to keep, then reopen Email marketing.', '', ['response'=>409]);
                if($replacement&&self::field('confirm_replace')!=='yes')wp_die('Confirm that you want to replace the saved draft, or go back to keep it.', '', ['response'=>409]);
                $draft=['subject'=>wp_html_excerpt(sanitize_text_field(self::field('subject')),150),'body'=>sanitize_textarea_field(self::field('body')),'url'=>esc_url_raw(self::field('url'),['https']),'topic'=>self::field('topic')];
                if(!$draft['subject']||!$draft['body']||!isset(self::topics()[$draft['topic']])||strlen($draft['body'])>30000||($draft['url']&&!wp_http_validate_url($draft['url'])))wp_die('Check subject, message and link.');
                if(self::field('stories')){
                    $draft['sections']=self::read_sections();
                    $draft['personalised']=self::field('personalised')==='yes';
                    $draft['topic']=$draft['sections'][0]['topic'];
                    $draft['url']='';
                }elseif(self::field('product_id')){
                    $fresh=self::product(absint(self::field('product_id')));
                    if(!$fresh||!hash_equals($fresh['snapshot'],self::field('snapshot'))||$draft['url']!==$fresh['url'])wp_die('The product changed or is unavailable. Prepare the email again before saving.');
                    if($fresh['product']['visibility']!=='visible'&&self::field('direct')!=='yes')wp_die('Confirm the limited visibility link before saving.');
                    $draft['product']=$fresh['product'];
                    $draft['snapshot']=$fresh['snapshot'];
                    $draft['art']=self::field('art')==='yes';
                }else{
                    $image_id='';
                    $upload=$_FILES['email_image_upload']??[];
                    if(isset($upload['error'])&&(int)$upload['error']!==UPLOAD_ERR_NO_FILE){
                        $image_id=self::upload_email_image($uid,$upload);
                        if(is_wp_error($image_id))wp_die(esc_html($image_id->get_error_message().' Your saved draft is unchanged. Use Back to keep editing.'));
                    }elseif(self::field('email_image_keep')==='yes'){
                        $image_id=self::field('email_image_id');
                        if(!preg_match('/^[a-f0-9]{64}$/D',$image_id)||!hash_equals(self::image_seal($image_id,$uid),self::field('email_image_seal'))||!self::email_image(['image'=>['id'=>$image_id]],$uid))wp_die('The email image is unavailable. Reopen the draft and replace or remove it.');
                    }
                    if($image_id)$draft['image']=['id'=>$image_id,'alt'=>wp_html_excerpt(sanitize_text_field(self::field('email_image_alt')),200),'position'=>self::field('email_image_position')==='below'?'below':'above'];
                }
                update_user_meta($uid,$key,wp_slash($draft),$stored);
                $latest=get_user_meta($uid,$key,true);
                if($latest===$draft){
                    $step=$task==='save_later'?'home':'preview';
                    $notice=$task==='save_later'?'Draft saved. Nothing was sent.':'Saved your draft.';
                    $context=$step==='home'?self::draft_stamp($draft,false):self::preview_signature($draft,wp_get_current_user()->user_email);
                    self::result_redirect($uid,$step,$context,$notice);
                }else{
                    // Preserve submitted edits for retry without exposing test or scheduling controls for an unsaved draft.
                    $copy=$draft;
                    $draft=(is_array($latest)?$latest:[])+['subject'=>'','body'=>'','url'=>'','topic'=>self::default_topic()];
                    $notice='Could not save. Your edits are still here. Review them before trying again.';
                    $task='';$step='compose';
                }
            }
            if(in_array($task,['test','receipt'],true)){
                $notice=$task==='test'
                    ?self::submit_preview_test($uid,$draft,self::field('preview_request'))
                    :self::record_receipt($uid,$draft,self::field('receipt'));
                self::result_redirect($uid,'preview',self::preview_signature($draft,wp_get_current_user()->user_email),$notice);
            }
        }
        $nonce=wp_nonce_field('dtr-mail-desk','_wpnonce',false,false);
        $on=get_option('dtrms_mail_enabled');$limits=get_option('dtrms_mail_limits');
        if(!$post&&$admin&&is_string($_GET['mail_saved']??null))$notice=self::setup_saved_notice($step,$_GET['mail_saved'],$on,$limits);
        if(!$post&&isset($_GET['mail_result'])){
            if($step==='preview')$notice=self::desk_result($uid,$step,self::preview_signature($draft,wp_get_current_user()->user_email),$_GET['mail_result']);
            elseif($step==='home')$notice=self::desk_result($uid,$step,self::draft_stamp($draft,false),$_GET['mail_result']);
            elseif($step==='manage'&&$admin)$notice=self::desk_result($uid,$step,self::queue_result_context(get_option(self::JOB,[])),$_GET['mail_result']);
        }
        if($copy||in_array($task,['search','generate','reuse','blank','announce','business_idea'],true))$step='compose';
        if(in_array($task,['save','test','receipt'],true))$step='preview';
        if(in_array($task,['find','block','remove'],true))$step='manage';
        $out='<nav class="dm-nav" aria-label="Email marketing"><a href="'.esc_url(DTR_Marketing_Studio::studio_url()).'">&larr; Studio</a><a href="'.esc_url(self::url()).'">Email home</a></nav>';
        if(!self::workspace_can_send($workspace))$out.='<p class="dm-notice">Your workspace and mailing-list business differ. Subscriber sending is unavailable until the correct mailing-list identity is selected. '.($admin?'<a href="'.esc_url(self::mail_screen('setup')).'">Review email setup</a>':'Ask a site administrator.').'</p>';
        if($notice!=='')$out.='<p class="dm-notice" role="status">'.esc_html($notice).'</p>';
        if($step==='home')self::page('Email marketing',$out.self::hub($admin,$on,$limits,$draft['subject']));
        if(in_array($step,['setup','placement','delivery'],true)){
            if(!$admin)wp_die('Administrator access required.',403);
            self::page('Email marketing',$out.self::setup_screen($step,$nonce,$on,$limits,$draft,$workspace));
        }
        if(in_array($step,['compose','preview'],true)&&!self::workspace_can_send($workspace)){
            self::page('Email marketing',$out.'<p>Return to the workspace for <strong>'.esc_html(self::brand_name()).'</strong> to prepare or review its email draft. No draft has been changed.</p><p><a href="'.esc_url(DTR_Marketing_Studio::studio_url()).'">Return to Studio</a></p>');
        }
        if($step==='preview'&&empty($draft['subject']))$step='compose';
        if($step==='compose'){
            $replacement=$copy&&!empty($draft['subject']);
            $draftFields='<input type="hidden" name="draft_stamp" value="'.esc_attr(self::draft_stamp($draft,(bool)$replacement)).'"><input type="hidden" name="replacement" value="'.($replacement?'yes':'no').'">';
            if($replacement)$draftFields.='<p class="dm-notice"><label><input type="checkbox" name="confirm_replace" value="yes" required> Replace the saved draft “'.esc_html($draft['subject']).'” when I save.</label> <a data-dm-leave href="'.esc_url(self::mail_screen('preview')).'">View saved draft instead</a></p>';
            $out.='<nav class="dm-steps" aria-label="Compose steps"><span aria-current="step">1 · Write</span>'.(!empty($draft['subject'])?'<a href="'.esc_url(self::mail_screen('preview')).'">2 · Saved preview &amp; test</a>':'<span>2 · Preview &amp; test</span>').'</nav>';
            if($copy)$draft=$copy+['topic'=>$draft['topic']];
            elseif(!$post&&!is_array($stored)){
                $default=$workspace['defaultPromotionUrl']??'';
                if(is_string($default)&&strlen($default)<=300&&preg_match('~^https?://~i',$default)&&!wp_parse_url($default,PHP_URL_USER)&&!wp_parse_url($default,PHP_URL_PASS))
                    $draft['url']=esc_url_raw($default,['http','https']);
            }
            $starter='';
            $shop=self::workspace_can_send($workspace)&&self::shop_available();
            if(!$copy&&($sources||$monthly||$weekly||$shop||!empty($workspace['businessProfile']))){
                $starter='<details class="dm-start" data-dm-starter'.($task==='search'||!empty($workspace['businessProfile'])&&empty($draft['subject'])?' open':'').'><summary>Start with Dex <small>Optional</small></summary><p>Pick a starting point below. You can edit the draft before saving.</p>';
                $starter.=self::business_idea_fields($nonce,$workspace);
                if($shop)$starter.=self::picker($nonce,$task==='search');
                if($sources){
                    $starter.='<details><summary>Reuse an approved social post</summary><form method="post">'.$nonce.'<label>Choose a saved post<select name="source">';
                    foreach($sources as $id=>$item)$starter.='<option value="'.esc_attr($id).'">'.esc_html($item['subject'].' · '.$item['kind'].' · '.wp_html_excerpt($item['body'],45).(!empty($item['image'])?' · Artwork':'')).'</option>';
                    $starter.='</select></label><button name="task" value="reuse">Use this post</button></form></details>';
                }
                if($weekly)$starter.='<p><a href="'.esc_url(add_query_arg('weekly_digest','1',self::mail_screen('compose'))).'">Review Dex’s weekly newsletter draft &rarr;</a></p>';
                if($monthly)$starter.='<p><a href="'.esc_url(add_query_arg('monthly',hash('sha256',wp_json_encode($monthly)),self::mail_screen('compose'))).'">Review Dex’s monthly newsletter idea &rarr;</a></p>';
                if(!$post&&$shop)$starter.=self::ideas($nonce);
                $starter.='</details>';
            }
            $options='';
            foreach(self::topics() as $topic=>$label){
                $count=$on?(int)$wpdb->get_var($wpdb->prepare("SELECT COUNT(*) FROM $table WHERE status='active' AND FIND_IN_SET(%s,topics)",$topic)):0;
                $options.='<option value="'.$topic.'" '.selected($draft['topic'],$topic,false).'>'.esc_html($label).($on?' · '.$count.' confirmed':'').'</option>';
            }
            $extra='';
            $multi=!empty($draft['sections']);
            if($multi){
                $extra=self::section_fields($draft);
                $out.='<form class="dm-plain" data-dm-starter method="post">'.$nonce.'<button class="dm-secondary" name="task" value="blank">Write a plain email instead</button></form>';
            }
            if(!empty($draft['product'])){
                $product=$draft['product'];
                $extra='<input type="hidden" name="product_id" value="'.(int)$product['id'].'"><input type="hidden" name="snapshot" value="'.esc_attr($draft['snapshot']).'"><p>'.esc_html($product['title'].' · '.($product['price']?:'See shop for current prices')).'</p>';
                if($product['visibility']!=='visible')$extra.='<p><label><input type="checkbox" name="direct" value="yes" required> I intend to promote this hidden or limited-visibility product by direct link.</label></p>';
                if($product['image'])$extra.='<p><label><input type="checkbox" name="art" value="yes" '.checked(!empty($draft['art']),true,false).'> Include the shop image. I have permission to use it.</label></p>';
                $out.='<form class="dm-plain" data-dm-starter method="post">'.$nonce.'<button class="dm-secondary" name="task" value="blank">Write a plain email instead</button></form>';
            }
            $imageFields=!$multi&&empty($draft['product'])?self::image_fields($draft,$uid):'';
            $audience=$multi
                ?'<input type="hidden" name="topic" value="'.esc_attr($draft['topic']).'"><p><label><input type="checkbox" name="personalised" value="yes" '.checked(self::personalised($draft),true,false).'> Personalise sections by subscriber interests</label></p><small>Everyone receives the same subject and introduction. Keep both general. Turn this off to reach only subscribers who chose every topic.</small>'
                :'<label class="dm-recipient"><span>Who’s it for?</span><small>Only confirmed subscribers to this topic can receive it.</small><select name="topic">'.$options.'</select></label>';
            $linkTags=$extra?'':'<details class="dm-link-tags" data-dm-link-tags hidden><summary>Measure visits from this email</summary><p>Use a short, public campaign label. Your website analytics can group visits from this button. Studio doesn’t add a tracker or count clicks itself.</p><label>Campaign label<input type="text" data-dm-link-label maxlength="60" placeholder="e.g. Winter release" autocomplete="off" value="'.esc_attr($draft['campaign_label']??'').'"></label><div class="dm-link-actions"><button type="button" class="dm-secondary" data-dm-link-apply>Add campaign tags</button><button type="button" class="dm-secondary" data-dm-link-undo hidden>Undo tags</button></div><small data-dm-link-notice role="status"></small></details>';
            $buttonLink=$multi?'':'<details class="dm-link-editor"><summary>Button link <small data-dm-link-state>'.($draft['url']?'Added':'Optional').'</small></summary><p>Link to the page you want people to visit.</p><label>Destination<input '.($extra?'readonly':'').' type="url" name="url" placeholder="https://" value="'.esc_attr($draft['url']).'"></label>'.$linkTags.'</details>';
            $out.='<div class="dm-composer"><section class="dm-write"><span class="dm-kicker">YOUR DRAFT</span><h2>Write your email</h2>'.$starter.
                '<form method="post" enctype="multipart/form-data" action="'.esc_url(self::mail_screen('compose')).'" data-dm-compose>'.$nonce.
                '<label>Subject line<input name="subject" placeholder="e.g. News from your business" required maxlength="150" value="'.esc_attr($draft['subject']).'"></label>'.
                '<label>Message<textarea required name="body" rows="6" placeholder="Lead with the news and tell people what they can do next.">'.esc_textarea($draft['body']).'</textarea></label>'.
                $audience.$extra.($imageFields||$buttonLink?'<div class="dm-compose-extras" role="group" aria-label="Optional extras">'.$imageFields.$buttonLink.'</div>':'').$draftFields.
                '<div class="dm-save-area"><div class="dm-save-actions"><button name="task" value="save">Save and preview &rarr;</button><button class="dm-secondary" name="task" value="save_later">Save for later</button></div><small>Nothing is sent from this screen.</small></div></form></section>'.
                '<details class="dm-live" data-dm-live hidden><summary>Quick preview</summary><div class="dm-envelope"><small>'.esc_html(strtoupper(self::brand_name())).'</small><p data-dm-topic></p><h3 data-dm-subject></h3><img class="dm-preview-image" alt="" data-dm-preview-image hidden><p data-dm-body></p><span class="dm-button" data-dm-link hidden>Open link</span></div><p>Save to see the full email, including any shop images or roundup sections.</p></details></div>';
            self::page('Email marketing',$out);
        }
        $testTo=wp_get_current_user()->user_email;
        $showPreview=$step==='preview'&&$draft['subject'];
        $saved_ids=$showPreview&&$on?self::recipients($draft):null;
        if($showPreview){
            $image=!empty($draft['image'])?self::email_image($draft,$uid):null;
            $missing_image=!empty($draft['image'])&&!$image;
            $test=self::preview_entry($uid,$draft,$testTo);
            // On return from testing, put the inbox result within reach instead of
            // making the operator scroll through the whole email again.
            $expanded=(!$test&&!$missing_image)?' open':'';
            $out.='<nav class="dm-steps" aria-label="Compose steps"><a href="'.esc_url(self::mail_screen('compose')).'">&larr; 1 · Edit draft</a><span aria-current="step">2 · Preview &amp; test</span></nav>';
            $out.='<div class="dm-review-grid"><details class="dm-saved"'.$expanded.'><summary>Review your email</summary><div class="dm-review-intro"><p>Check the saved wording, links and footer before you send yourself a test.</p>'.
                (!$missing_image?'<a class="dm-review-jump" href="#dm-test-title">Go to private test <span aria-hidden="true">↓</span></a>':'').'</div>'.self::preview($draft,'',$image);
            if(self::personalised($draft)&&count(self::topics_for($draft))>1){
                $out.='<details><summary>Preview by subscriber interest</summary>';
                foreach(self::topics_for($draft) as $topic){
                    $out.='<details><summary>'.esc_html(self::topics()[$topic]).' only</summary>'.self::preview(self::edition($draft,[$topic])).'</details>';
                }
                $out.='</details>';
            }
            $out.='</details>';
            $out.=self::readiness_panel($uid,$draft,$nonce,$testTo,count($saved_ids??[]),$admin&&self::workspace_can_send($workspace),$on,$limits,$missing_image).'</div>';
        }
        if($admin)$out.=self::queue_panel($draft,$nonce,$showPreview&&self::workspace_can_send($workspace),$saved_ids);
        if($step==='manage'&&$on)$out.=self::report($admin);
        if($step==='manage'&&$admin&&$on){
            $page=max(1,absint($_GET['pg']??1));$offset=($page-1)*25;
            $search=$task==='find'?self::field('address'):'';
            $out.='<details '.($search?'open':'').'><summary>Subscribers · page '.$page.'</summary><form method="post" action="'.esc_url(self::mail_screen('manage')).'">'.$nonce.'<label>Find by email<input name="address" type="email" required value="'.esc_attr($search).'"></label><button name="task" value="find">Find subscriber</button></form><form method="post">'.$nonce.'<button name="task" value="csv">Export all statuses as CSV</button></form>';
            $rows=$search?$wpdb->get_results($wpdb->prepare("SELECT * FROM $table WHERE email=%s",$search)):$wpdb->get_results($wpdb->prepare("SELECT * FROM $table ORDER BY id DESC LIMIT 26 OFFSET %d",$offset));
            if($search&&!$rows)$out.='<p>No matching subscriber.</p>';
            foreach(array_slice($rows,0,25) as $r){
                $out.='<p>'.esc_html($r->email.' · '.$r->status).'<br><small>'.esc_html($r->source.' · '.$r->topics.' · requested '.gmdate('d/m/Y',$r->requested)).'</small></p>';
                if($r->status==='active')$out.='<details><summary>Manage</summary><form method="post">'.$nonce.'<input type="hidden" name="subscriber" value="'.(int)$r->id.'"><input type="hidden" name="proof" value="'.esc_attr($r->proof).'"><button name="task" value="remove">Unsubscribe this address</button></form><details><summary>Confirmed hard bounce</summary><form method="post">'.$nonce.'<input type="hidden" name="subscriber" value="'.(int)$r->id.'"><input type="hidden" name="proof" value="'.esc_attr($r->proof).'"><button name="task" value="block">Block delivery and future signups</button></form></details></details>';
            }
            foreach([$page-1,$page+1] as $n)if($n>0&&($n<$page||count($rows)>25))$out.=' <a href="'.esc_url(add_query_arg('pg',$n,self::mail_screen('manage'))).'">Page '.$n.'</a>';
            $out.='</details>';
        }
        self::page('Email marketing',$out);
    }
}
