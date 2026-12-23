<?php
define('ABSPATH',__DIR__);
define('DB_NAME','fixture');
define('ARRAY_A','ARRAY_A');
const FIXTURE_PNG='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
define('DAY_IN_SECONDS',86400);
function wp_cache_delete($key,$group){}
function wp_next_scheduled($hook,$args){return false;}
function wp_schedule_single_event($at,$hook,$args){$GLOBALS['test_schedule'][]=$at;return true;}
class DTR_Marketing_Studio {
    const VERSION='fixture';
    const META='workspace';
    static function studio_url(){return 'https://desk.test/studio/';}
}
function esc_html($s){return htmlspecialchars($s,ENT_QUOTES,'UTF-8');}
function esc_attr($s){return esc_html($s);}
function esc_url($s){return esc_html($s);}
function esc_textarea($s){return esc_html($s);}
function checked($a,$b,$echo=false){return $a==$b?'checked':'';}
function selected($a,$b,$echo=false){return $a===$b?'selected':'';}
function absint($v){return abs((int)$v);}
function get_option($key,$default=false){return $GLOBALS['opts'][$key]??$default;}
function update_option($key,$value,$autoload=null){$GLOBALS['opts'][$key]=$value;return true;}
function wp_safe_redirect($url,$status){
    echo json_encode(['url'=>$url,'status'=>$status,'options'=>$GLOBALS['opts'],'meta'=>$GLOBALS['test_meta']??[],
        'transients'=>$GLOBALS['test_transients']??[],'mail'=>$GLOBALS['test_mail']??[],'scheduled'=>$GLOBALS['test_schedule']??[]]);
    return true;
}
function get_the_privacy_policy_link(){return '<a href="/privacy">Privacy policy</a>';}
function wp_create_nonce($v){return $v.'-stub';}
function wp_verify_nonce($nonce,$action){return hash_equals(wp_create_nonce($action),$nonce);}
function wp_nonce_field($action,$name,$referer,$display){return '<input type="hidden" name="_wpnonce" value="fixture">';}
function wp_date($v,$stamp=null){return gmdate($v,$stamp??time());}
function wp_timezone_string(){return "Europe/London";}
function wp_timezone(){return new DateTimeZone('UTC');}
function wp_get_current_user(){return (object)['user_email'=>'studio-operator@example.test'];}
function get_current_user_id(){return $GLOBALS['test_operator']??7;}
function wp_generate_uuid4(){return sprintf('00000000-0000-4000-8000-%012d',++$GLOBALS['test_uuid']);}
function set_transient($key,$value,$expiry){$GLOBALS['test_transients'][$key]=$value;return true;}
function get_transient($key){return $GLOBALS['test_transients'][$key]??false;}
function add_action($event,$callback){}
function remove_action($event,$callback){}
function wp_mail($to,$subject,$html,$headers){
    $GLOBALS['test_mail'][]=['to'=>$to,'subject'=>$subject];
    return ($GLOBALS['test_transport']??'accept')==='accept';
}
function get_current_blog_id(){return 9;}
function current_user_can($cap){return ($cap==='manage_options'&&empty($GLOBALS['test_not_admin']))||($cap==='edit_products'&&!empty($GLOBALS['test_shop']));}
function wc_get_product($id){return null;}
function get_posts($args){return [];}
class DTRMS_Shop { static function search_args($args,$query){return $args;} }
function get_user_meta($id,$key,$single){return $GLOBALS['test_meta'][$key]??[];}
function update_user_meta($id,$key,$value){if(!empty($GLOBALS['test_save_failure']))return false;$GLOBALS['test_meta'][$key]=$value;return true;}
function is_email($address){return filter_var($address,FILTER_VALIDATE_EMAIL);}
function wp_json_encode($value){return json_encode($value);}
function wp_salt($key='auth'){return 'fixture-'.$key;}
function wp_die($message,$title='',$args=[]){echo esc_html($message);exit;}
function check_admin_referer($action){if(($_POST['_wpnonce']??'')!=='fixture')throw new LogicException('Missing fixture nonce');}
function wp_unslash($v){return $v;}
function wp_slash($v){return $v;}
function sanitize_text_field($s){return trim(strip_tags($s));}
function sanitize_textarea_field($s){return trim(strip_tags($s));}
function wp_html_excerpt($s,$length){return substr($s,0,$length);}
function wp_parse_url($url,$component=-1){return parse_url($url,$component);}
function esc_url_raw($s,$protocols){return $s===''||parse_url($s,PHP_URL_SCHEME)==='https'?$s:'';}
function wp_http_validate_url($s){return filter_var($s,FILTER_VALIDATE_URL);}

function is_ssl(){return true;}
function is_preview(){return false;}
function is_customize_preview(){return false;}
function home_url($path,$scheme='https'){return $scheme.'://desk.test'.$path;}
function plugins_url($path,$entry){return home_url('/'.$path);}
function add_query_arg($name,$value,$url){return $url.(strpos($url,'?')===false?'?':'&').rawurlencode($name).'='.rawurlencode($value);}
function wc_get_page_id($name){return $name==='checkout'&&isset($GLOBALS['test_page'])?15:-1;}
function get_post($id){return $GLOBALS['test_page']??null;}
function has_shortcode($text,$type){return strpos($text,'['.$type.']')!==false;}
function has_block($block,$post){return strpos($post->post_content,'<!-- wp:'.$block.' ')!==false;}
function get_post_meta($id,$key,$one){return $GLOBALS['layout']??'';}
function woocommerce_register_additional_checkout_field($args){$GLOBALS['registered']=$args;}
function elementor_theme_do_location($name){}
require dirname(__DIR__).'/includes/media.php';
require dirname(__DIR__).'/includes/newsletter.php';
function must($ok,$message){if(!$ok){fwrite(STDERR,$message."\n");exit(1);}}
function invoke($name,...$args){$method=new ReflectionMethod(DTRMS_Newsletter::class,$name);$method->setAccessible(true);return $method->invoke(null,...$args);}
$GLOBALS['opts']=[];
$GLOBALS['test_uuid']=(int)(getenv('DTRMS_FIXTURE_UUID')?:0)*100;
if(isset($argv[1])){
    $GLOBALS['test_page']=(object)['post_status'=>'publish','post_content'=>'[woocommerce_checkout]'];
    $_GET=['mail_step'=>$argv[1]];
    if(in_array($argv[1],['welcome','welcome-preview','welcome-save','welcome-stale','welcome-no-access'],true)){
        $GLOBALS['test_not_admin']=$argv[1]==='welcome-no-access';
        if($argv[1]==='welcome-stale')$GLOBALS['opts'][DTRMS_Newsletter::WELCOME]=['subject'=>'Saved in another tab','body'=>'Do not overwrite.'];
        if(isset($argv[2]))$_POST=json_decode($argv[2],true);
        invoke('welcome_desk',isset($argv[2]));
    }
    if($argv[1]==='settings-post'){
        $GLOBALS['opts']=['dtrms_mail_enabled'=>true];
        $GLOBALS['wpdb']=new class { public $prefix='wp_'; };
        $_POST=json_decode($argv[2],true);
        invoke('desk',true);
    }
    $GLOBALS['opts']['dtrms_media_schema']='1';
    $GLOBALS['wpdb']=new class {
        public $prefix='wp_';public $last_error='';
        function esc_like($v){return $v;}
        function get_var($query){return null;}
        function prepare($query,...$args){return [$query,$args];}
        function get_row($query,$mode){
            if($query[1]===[7,hash('sha256',base64_decode(FIXTURE_PNG))])return ['mime'=>'image/png','payload'=>FIXTURE_PNG,'bytes'=>68];
            return null;
        }
    };
    if(in_array($argv[1],['preview-waiting','preview-received','preview-hostname','preview-missing-image','preview-uncertain','delivery-with-draft','preview-rejected','preview-receipt','preview-test','preview-result','queue-post','desk-result'],true)){
        $draft=['subject'=>'June release','body'=>'A Friday release from the practice shop.','url'=>'','topic'=>'music'];
        if($argv[1]==='preview-missing-image')$draft['image']=['id'=>str_repeat('a',64),'position'=>'above','alt'=>'Missing artwork'];
        $GLOBALS['test_meta']['_dtrms_newsletter_draft_9']=$draft;
        $GLOBALS['opts']=['dtrms_mail_enabled'=>true,'dtrms_mail_limits'=>['hour'=>150,'day'=>500]];
        $entry=['signature'=>invoke('preview_signature',$draft,wp_get_current_user()->user_email),
            'time'=>1700000000,'attempt'=>'fixture-attempt','outcome'=>in_array($argv[1],['preview-rejected','preview-hostname'],true)?'rejected':'accepted'];
        if($argv[1]==='preview-hostname')$entry['diagnosis']='hostname';
        if($argv[1]==='preview-uncertain')$entry['outcome']='uncertain';
        if($argv[1]==='preview-received')$entry['seen']=1700000010;
        $GLOBALS['test_meta'][invoke('preview_key')]=$entry;
        $GLOBALS['wpdb']=new class {
            public $prefix='wp_';
            function prepare($query,$values){return $query;}
            function get_results($query){return strpos($query,'LIMIT 501')!==false?[(object)['id'=>1,'topics'=>'music','proof'=>'fictional']]:[];}
            function get_var($query){return 1;}
            function get_row($query){return null;}
        };
        $_GET=['mail_step'=>$argv[1]==='delivery-with-draft'?'delivery':'preview'];
        if(in_array($argv[1],['preview-test','preview-receipt'],true)){
            $_POST=json_decode($argv[2],true);
            $GLOBALS['test_transport']=$argv[3]??'accept';
            invoke('desk',true);
        }
        if($argv[1]==='queue-post'){
            $_POST=json_decode($argv[2],true);
            if(isset($argv[3]))$GLOBALS['opts']=json_decode($argv[3],true);
            invoke('desk',true);
        }
        if(in_array($argv[1],['preview-result','desk-result'],true)){
            $result=json_decode($argv[2],true);
            $GLOBALS['opts']=$result['options'];
            if(!empty($result['meta']['_dtrms_newsletter_draft_9']['image']))$GLOBALS['wpdb']=new class {public $prefix='wp_';function prepare($query,...$args){return [$query,$args];}function get_row($query,$mode){return $query[1]===[7,hash('sha256',base64_decode(FIXTURE_PNG))]?['mime'=>'image/png','payload'=>FIXTURE_PNG,'bytes'=>68]:null;}};
            $GLOBALS['test_meta']=$result['meta'];
            $GLOBALS['test_transients']=$result['transients'];
            $GLOBALS['test_operator']=$result['operator']??7;
            $GLOBALS['test_not_admin']=$result['not_admin']??false;
            if(!empty($result['edit']))$GLOBALS['test_meta']['_dtrms_newsletter_draft_9']['body']='Edited draft';
            if(!empty($result['job_state']))$GLOBALS['opts'][DTRMS_Newsletter::JOB]['state']=$result['job_state'];
            $_GET['mail_result']=$result['ticket'];
            $_GET['mail_step']=$result['step']??'preview';
        }
        invoke('desk',false);
    }
    if($argv[1]==='theme'){
        $GLOBALS['test_meta']['workspace']=['studioTheme'=>['accent'=>'#4d3ab0','background'=>'#ffd0ba','text'=>'#281d57']];
        $_GET=['mail_step'=>'compose'];
    }
    if(in_array($argv[1],['promotion','replace','stale','reuse','save-failed'],true)){
        $GLOBALS['test_meta']['_dtrms_newsletter_draft_9']=['subject'=>$argv[1]==='stale'?'Saved in another tab':'Earlier plain draft','body'=>'Keep this copy.','url'=>'','topic'=>'music'];
    }
    if(in_array($argv[1],['business-compose','business-idea','business-setup','business-mismatch','business-mismatch-home','business-mismatch-manage','business-mismatch-welcome','business-mismatch-post'],true)){
        $GLOBALS['test_meta']['workspace']=['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee','label'=>'Coffee shop'],'defaultPromotionUrl'=>'https://desk.test/menu/'];
        if($argv[1]!=='business-setup')$GLOBALS['opts'][DTRMS_Newsletter::BRAND]=['name'=>'Riverside Café','type'=>'coffee'];
        $_GET=['mail_step'=>$argv[1]==='business-setup'?'setup':'compose'];
        if(strpos($argv[1],'business-mismatch')===0){
            $GLOBALS['test_meta']['workspace']['businessProfile']=['id'=>'restaurant'];
            $GLOBALS['test_meta']['_dtrms_newsletter_draft_9']=['subject'=>'Private earlier draft','body'=>'Private draft body','topic'=>'business_updates','url'=>''];
            $GLOBALS['opts']['dtrms_mail_enabled']=true;
            if($argv[1]==='business-mismatch-home')$_GET=['mail_step'=>'home'];
            if($argv[1]==='business-mismatch-manage')$_GET=['mail_step'=>'manage'];
            if($argv[1]==='business-mismatch-welcome'){$_GET=['mail_step'=>'welcome'];invoke('welcome_desk',false);}
            if($argv[1]==='business-mismatch-post'){$_POST=json_decode($argv[2],true);invoke('desk',true);}
        }
        if($argv[1]==='business-idea'){
            $GLOBALS['test_meta']['_dtrms_newsletter_draft_9']=['subject'=>'Earlier cafe email','body'=>'Keep until explicitly replaced.','url'=>'','topic'=>'business_updates'];
            $_POST=json_decode($argv[2],true);
        }
        invoke('desk',$argv[1]==='business-idea');
    }
    if(in_array($argv[1],['promotion','compose','reuse','shop-search'],true)){
        $GLOBALS['test_meta']['workspace']=['campaigns'=>[['id'=>'week-radio','name'=>'Friday radio','type'=>'Radio show','link'=>'https://example.test/listen','drafts'=>[
            ['batchId'=>'weekly-batch','batchLabel'=>'Dex weekly drafts','kind'=>'Facebook post','approved'=>true,'imageId'=>hash('sha256',base64_decode(FIXTURE_PNG)),'post'=>['postAlt'=>'Green Friday radio artwork','postLink'=>'https://example.test/listen?mix=vinyl%20edit&utm_source=facebook&utm_medium=social&utm_campaign=friday-live#play'],'text'=>"Tune in on Friday.\n\nSave the date and tag someone who should know. #IndependentMusic\n\nMore (https://example.test/listen?mix=vinyl%20edit&utm_source=facebook&utm_medium=social&utm_campaign=friday-live#play)."]
        ]]]];
        if($argv[1]==='promotion')$_GET=['promotion'=>'week-radio','batch'=>'weekly-batch'];
        if($argv[1]==='reuse'){
            $_GET=['mail_step'=>'compose'];
            $_POST=json_decode($argv[2],true);
            invoke('desk',true);
        }
        if(in_array($argv[1],['compose','shop-search'],true))$GLOBALS['test_shop']=true;
        if($argv[1]==='shop-search'){
            $_GET=['mail_step'=>'compose'];
            $_POST=['_wpnonce'=>'fixture','task'=>'search','product_query'=>'Vinyl'];
            invoke('desk',true);
        }
    }
    if(in_array($argv[1],['weekly','weekly-empty','compose-weekly'],true)){
        $today=wp_date('Y-m-d');
        $approved=['id'=>'weekly-approved','batchId'=>'weekly-approved-batch','batchLabel'=>'Dex weekly drafts','kind'=>'Instagram post','approved'=>true,'packageDate'=>$today,'text'=>'Approved show details.'];
        $GLOBALS['test_meta']['workspace']['campaigns'][]=['id'=>'weekly-approved-campaign','name'=>'Approved show','type'=>'Radio show','date'=>$today,'link'=>'https://example.test/show','drafts'=>[
            ['id'=>'not-approved','kind'=>'Facebook post','approved'=>false,'text'=>'Never use this private draft']+$approved,$approved,
        ]];
        if($argv[1]==='compose-weekly')$_GET=['mail_step'=>'compose'];
        if($argv[1]!=='compose-weekly'){
            $_GET=['mail_step'=>'compose','weekly_digest'=>'1'];
            $GLOBALS['test_meta']['_dtrms_newsletter_draft_9']=['subject'=>'Earlier plain draft','body'=>'Keep this copy.','url'=>'','topic'=>'music'];
            if($argv[1]==='weekly-empty')unset($GLOBALS['test_meta']['workspace']);
        }
    }
    if(in_array($argv[1],['save','replace','stale','save-failed'],true)){
        $_POST=json_decode($argv[2],true);
        $GLOBALS['test_save_failure']=$argv[1]==='save-failed';
        invoke('desk',true);
    }
    invoke('desk',false);
}
must(invoke('checkout_type')==='none','Do not offer a checkout on Studio-only sites');
$GLOBALS['test_page']=(object)['post_status'=>'draft','post_content'=>'[woocommerce_checkout]'];
must(invoke('checkout_type')==='none','Draft checkout not detected as live');
$GLOBALS['test_page']->post_status='publish';
$GLOBALS['opts']=['dtrms_mail_enabled'=>true,'dtrms_mail_checkout'=>true];
must(invoke('checkout_type')==='classic','Detect assigned checkout shortcode');
must(invoke('checkout_enabled','classic'),'Keep old saved settings until placement is reviewed');
$GLOBALS['opts']['dtrms_mail_checkout_auto']=true;
must(invoke('checkout_enabled','classic')&&!invoke('checkout_enabled','block'),'Only classic enabled for classic');
$GLOBALS['test_page']->post_content='<!-- wp:woocommerce/checkout {"fixture":true} /-->';
must(invoke('checkout_type')==='block','Detect assigned block checkout');
must(!invoke('checkout_enabled','classic')&&invoke('checkout_enabled','block'),'Automatically follow the configured type');
$GLOBALS['opts']['dtrms_mail_checkout_auto']='';
must(!invoke('checkout_enabled','classic')&&!invoke('checkout_enabled','block'),'Explicit off overrides older manual switches');
$GLOBALS['test_page']->post_content='[unknown_checkout_builder]';
must(invoke('checkout_type')==='unknown','Do not guess where custom checkouts have no known field hook');
$GLOBALS['layout']='[{"widgetType":"woocommerce-checkout-page"}]';
must(invoke('checkout_type')==='classic','Recognise the Elementor checkout widget');
must(invoke('delivery_limits',false,true,150,50,true)===false,'Preset never enables sending by itself');
must(invoke('delivery_limits',true,false,150,50,true)===['hour'=>60,'day'=>50],'Unconfirmed provider cannot raise the existing limit');
must(invoke('delivery_limits',true,true,10,50,true)===['hour'=>150,'day'=>50],'Confirmed preset does not raise daily limit');
must(invoke('delivery_interval',['hour'=>150])===24&&invoke('delivery_interval',['hour'=>60])===60,'Confirmed preset adjusts queue cadence without unbounded batches');
$tags='utm_source=facebook&utm_medium=social&utm_campaign=winter-release';
$tagged='https://example.test/play?mix=vinyl%20edit&'.$tags.'#listen';
$clean='https://example.test/play?mix=vinyl%20edit#listen';
$other='https://other.test/?'.$tags;
must(invoke('reuse_facebook_tags',$tagged,'Try ('.$tagged.'). Or '.$other)===['url'=>$clean,'body'=>'Try ('.$clean.'). Or '.$other,'campaign_label'=>'winter-release'],'Reuse only the matching URL and preserve untagged bytes');
must(invoke('reuse_facebook_tags','https://example.test/play?'.$tags,'Read it')['url']==='https://example.test/play','No stray query marker when there are only campaign tags');
foreach(['https://example.test/play?UtM_Source=newsletter&'.$tags,'https://example.test/play?%74oken=secret&'.$tags,'https://example.test/play?'.$tags.'&keep=yes','https://example.test/play?utm_source=partner&utm_medium=social&utm_campaign=winter-release','https://user@example.test/play?'.$tags] as $unchanged){
    must(invoke('reuse_facebook_tags',$unchanged,$unchanged)===null,'Leave other tracking or private links unchanged');
}
$plan=DTRMS_Newsletter::plan_copy(['campaigns'=>[['id'=>'radio','name'=>'Test radio','link'=>$clean,'drafts'=>[['batchId'=>'batch','batchLabel'=>'Dex weekly drafts','kind'=>'Facebook post','text'=>'More ('.$tagged.').','post'=>['postLink'=>$tagged]]]]]],'radio','batch');
must($plan['url']===$clean&&strpos($plan['body'],'More ('.$clean.').')!==false&&strpos($plan['body'],'utm_source=facebook')===false,'Dex email reuse does not copy attribution credits for a matched Facebook link');
$nonce='<input name="_wpnonce" value="fixture">';
must(strpos(invoke('hub',true,false,false,false),'name="delivery"')===false,'Do not show setup options on landing page');
must(strpos(invoke('setup_screen','placement',$nonce,true,false),'Show the signup below Elementor footers')!==false,'Placement documents reversible runtime footer option');
must(strpos(invoke('setup_screen','setup',$nonce,false,false),'name="visits"')===false,'Do not expose tracking in the first step');
must(strpos(invoke('setup_screen','delivery',$nonce,true,false),'name="provider300"')!==false,'Explain how the rate preset is approved');
$footer=new class { public $printed=false; function did_location($location){return $this->printed&&$location==='footer';} };
$GLOBALS['opts']['dtrms_mail_footer']=true;
ob_start();DTRMS_Newsletter::elementor_footer($footer);$html=ob_get_clean();
must($html==='','Nothing added unless Elementor rendered a footer here');
$footer->printed=true;
ob_start();DTRMS_Newsletter::elementor_footer($footer);DTRMS_Newsletter::elementor_footer($footer);$html=ob_get_clean();
must(substr_count($html,'dtrms-footer-signup')===1&&strpos($html,'name="agree"')!==false,'One compact footer form with explicit consent');
must(invoke('setup_saved_notice','placement','signups',true,false)==='Local signup is on. Choose where people can find it.','Successful GET explains current signup status');
must(invoke('setup_saved_notice','setup','delivery',true,['hour'=>150,'day'=>37])==='','A save notice does not appear on a different setup step');
must(strpos(invoke('setup_saved_notice','delivery','delivery',true,['hour'=>150,'day'=>37]),'150 per hour and 37 per day')!==false,'Success GET shows the saved limits');
$palette=invoke('desk_palette',['accent'=>'#4d3ab0','background'=>'#ffd0ba','text'=>'#281d57']);
must($palette['accent']==='#4d3ab0'&&$palette['surface']==='#ffefe8'&&$palette['ink']==='#281d57','Desk uses the saved workspace palette');
$palette=invoke('desk_palette',['accent'=>'</style>','background'=>['invalid'],'text'=>'#ffffff']);
must($palette['accent']==='#137855'&&$palette['ink']!=='#ffffff','Invalid CSS is discarded and very light text is adjusted');
echo "Newsletter desk setup, checkout selection, footer and rate fixtures passed.\n";

// Mailing-list identity must not inherit DTR's existing consent or subscriber interests.
$GLOBALS['opts']=[];$workspace=['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee','label'=>'Coffee shop'],'defaultPromotionUrl'=>'https://desk.test/menu/'];
must(invoke('topics')===DTRMS_Newsletter::TOPICS&&invoke('consent')===DTRMS_Newsletter::CONSENT,'Existing Mike mailing list must retain its terms');
must(!invoke('workspace_can_send',$workspace),'A cafe workspace must not queue to a DTR list');
$brand=invoke('workspace_brand',$workspace);
must($brand===['name'=>'Riverside Café','type'=>'coffee'],'Wrong suggested newsletter identity');
must(strpos(invoke('setup_screen','setup',$nonce,false,false,[],$workspace),'Use this business for email')!==false,'New list branding option missing');
$GLOBALS['wpdb']=new class {public $prefix='wp_';public $last_error='';public $count=0;
    function esc_like($v){return $v;}
    function prepare($q,...$v){return $q;}
    function get_var($q){return strpos($q,'SHOW TABLES')===0?'wp_dtrms_newsletter':(string)$this->count;}
};
must(invoke('can_brand')===true,'Empty disabled list should be eligible');
must(invoke('can_begin_brand',$workspace)===true,'Unused list should offer initial identity setup');
$GLOBALS['wpdb']->count=1;
must(invoke('can_brand')===false,'Existing record silently rebranded');
must(invoke('can_begin_brand',$workspace)===false,'Existing record still permits a first-brand setup shortcut');
$GLOBALS['wpdb']->count=0;$GLOBALS['opts']['dtrms_mail_enabled']=true;
must(invoke('can_brand')===false,'Enabled mailing list rebranded');
$GLOBALS['opts']=[DTRMS_Newsletter::BRAND=>$brand];
must(!invoke('can_brand')&&invoke('workspace_can_send',$workspace),'Established brand must stay immutable');
must(!invoke('workspace_can_send',['brand'=>'Other shop','businessProfile'=>['id'=>'retail']]),'Another business cannot queue to this mailing list');
must(array_keys(invoke('topics'))===['business_updates','business_offers','business_events','business_tips'],'New topic IDs must be separate from legacy consent');
must(strpos(invoke('consent'),'Riverside Café')!==false&&strpos(invoke('consent'),'Dark Trooper')===false,'Wrong business consent');
must(invoke('join_nonce','signup')!=='dtr-join-signup'&&invoke('block_field')!==DTRMS_Newsletter::BLOCK_OPT_IN,'Old signup forms must not opt into new business');
$draft=invoke('business_idea_copy',0,'Cinnamon cake','Freshly baked cinnamon cake.','https://desk.test/menu/');
must($draft['topic']==='business_offers'&&$draft['subject']==='Cinnamon cake'&&strpos($draft['body'],'Riverside Café')!==false,'Business starter draft incorrect');
must(invoke('business_idea_copy',3,'Title','Details','')===null&&invoke('business_idea_copy',0,'','Details','')===null,'Invalid starter accepted');
$priorBrand=$GLOBALS['opts'][DTRMS_Newsletter::BRAND];
$GLOBALS['opts'][DTRMS_Newsletter::BRAND]=['name'=>'Garden Centre','type'=>'custom','label'=>'Garden centre'];
$custom=['brand'=>'Garden Centre','businessProfile'=>['id'=>'custom','label'=>'Garden centre','customSettings'=>['offers'=>['Plants','Garden design']]]];
$ideas=invoke('business_ideas',$custom);
must($ideas[0][0]==='Showcase Plants'&&$ideas[2][0]==='Share a helpful tip about Garden design','Custom email ideas did not follow supplied business details');
$draftCustom=invoke('business_idea_copy',0,'Plants','Choose a real plant.','',$custom);
must($draftCustom['topic']==='business_offers','Custom business changed subscriber topic IDs');
must(strpos(invoke('business_ideas',['brand'=>'Other business','businessProfile'=>$custom['businessProfile']])[0][0],'Plants')===false,'Other business answers leaked into email options');
$GLOBALS['opts'][DTRMS_Newsletter::BRAND]=$priorBrand;

must(strpos(invoke('preview',$draft),'RIVERSIDE CAF')!==false&&strpos(invoke('preview',$draft),'DARK TROOPER RECORDINGS')===false,'Wrong preview identity');
$GLOBALS['opts']['dtrms_mail_enabled']=true;
must(strpos(DTRMS_Newsletter::form(),'value="business_offers"')!==false&&strpos(DTRMS_Newsletter::form(),'value="music"')===false,'Generic signup offers legacy interests');
must(!DTRMS_Newsletter::request('fixture@example.test','','music','signup'),'Legacy topics accepted on a new business list');
$workspace['campaigns']=[['id'=>'cafe','name'=>'Cafe menu','type'=>'Menu highlight','businessType'=>'Coffee shop','identity'=>['name'=>'Riverside Café'],'link'=>'https://desk.test/menu/','drafts'=>[['id'=>'cafe-post','approved'=>true,'batchId'=>'batch','batchLabel'=>'Dex weekly drafts','kind'=>'Facebook post','text'=>'See our menu']]],['id'=>'wrong','name'=>'Wrong business','type'=>'Music release','businessType'=>'Dark Trooper Recordings','identity'=>['name'=>'Dark Trooper Recordings'],'drafts'=>[['id'=>'wrong-post','approved'=>true,'kind'=>'Facebook post','text'=>'New release']]]];
must(count(DTRMS_Newsletter::sources($workspace))===1&&DTRMS_Newsletter::plan_copy($workspace,'cafe','batch')['topic']==='business_offers','Wrong promotion source or consent topic');
must(!DTRMS_Newsletter::plan_copy($workspace,'wrong','batch'),'Wrong business reused');
echo "Business email identity, topic isolation, starter copy and preview checks passed.\n";
// The saved list's sector as well as its name is binding. Artist aliases do
// not hide their own studio's content; other businesses never enter the list.
must(!invoke('workspace_can_send',['brand'=>'Riverside Café','businessProfile'=>['id'=>'restaurant']]),'Same name but wrong industry authorised');
$alias=$workspace['campaigns'][0];$alias['businessBrand']='Riverside Café';$alias['identity']['name']='Chef alias';
$foreign=$alias;$foreign['businessType']='Restaurant';$foreign['id']='wrong-industry';
$foreign['drafts'][0]['text']='Do not include this restaurant promotion';
$workspace['campaigns']=[$alias,$foreign];
must(count(DTRMS_Newsletter::sources($workspace))===1&&DTRMS_Newsletter::plan_copy($workspace,'cafe','batch'),'Own brand alias not recognised');
must(DTRMS_Newsletter::plan_copy($workspace,'wrong-industry','batch')===null,'Mismatched industry entered same-name list');
$wrongWorkspace=['brand'=>'Riverside Café','businessProfile'=>['id'=>'restaurant'],'campaigns'=>$workspace['campaigns']];
must(!DTRMS_Newsletter::sources($wrongWorkspace)&&DTRMS_Newsletter::weekly_digest($wrongWorkspace,'2026-12-23')===null,'Foreign workspace leaked email sources');
$draft=['subject'=>'Fixture promotion','body'=>'Verified menu update','topic'=>'business_offers','url'=>'https://desk.test/menu/'];
must(strpos(invoke('preview',$draft),'MENU FAVOURITES AND SPECIALS')!==false,'Sector email heading missing');
must(strpos(invoke('default_welcome')['body'],'café news and menu updates')!==false,'Sector welcome not configured');
must(strpos(invoke('topics')['business_offers'],'menu favourites')!==false,'Sector signup examples missing');
$prior=$GLOBALS['opts'];
foreach([
 ['hair','Appointments','business_events','salon'],
 ['coffee','Seasonal special','business_offers','café'],
 ['property','Lettings promotion','business_offers','property'],
 ['retail','New arrivals','business_offers','shop'],
 ['online','Product guide','business_tips','store'],
 ['restaurant','Takeaway promotion','business_offers','restaurant'],
 ['pub','Live music','business_events','venue'],
 ['services','Availability','business_events','service'],
 ['music','Other','business_events','studio'],
 ['custom','Announcement','business_updates','business']
] as $row){
 [$sector,$type,$topic,$term]=$row;
 $GLOBALS['opts'][DTRMS_Newsletter::BRAND]=['name'=>'Fixture business','type'=>$sector];
 $labels=invoke('topics');
 must(array_keys($labels)===array_keys(DTRMS_Newsletter::BUSINESS_TOPICS),'Consent category IDs changed for '.$sector);
 must(stripos(implode(' ',$labels),$term)!==false,'Sector interests missing for '.$sector);
 must(invoke('campaign_topic',$type)===$topic,'Incorrect marketing topic for '.$sector);
 must(stripos(invoke('default_welcome')['body'],'subscription is confirmed')!==false,'No confirmation welcome for '.$sector);
 must(strpos(invoke('subscriber_html','Welcome','Fixture','business_updates','','Preferences','Note',true),'Unsubscribe')!==false,'Welcome footer missing for '.$sector);
}
$GLOBALS['opts'][DTRMS_Newsletter::BRAND]=['name'=>'Local brand','type'=>'custom','label'=>'Garden centre'];
must(!invoke('workspace_can_send',['brand'=>'Local brand','businessProfile'=>['id'=>'custom','label'=>'Dog grooming']]),'Custom industry scope leaked');
$GLOBALS['opts']=[];
$dtr=['brand'=>'Dark Trooper Recordings','businessProfile'=>['id'=>'dtr']];
must(!invoke('campaign_matches_brand',$dtr,['businessType'=>'Recording studio','businessBrand'=>'Other recording studio','identity'=>['name'=>'Dark Trooper Recordings']]),'Independent studio leaked into DTR list');
must(invoke('campaign_matches_brand',$dtr,['businessType'=>'Dark Trooper Recordings','businessBrand'=>'Dark Trooper Recordings','identity'=>['name'=>'DJ alias']]),'DTR artist aliases lost');
must(invoke('topics')===DTRMS_Newsletter::TOPICS&&invoke('default_welcome')['body']==='Thanks for joining us. Your subscription is confirmed.','Mike’s original welcome or consent changed');
$GLOBALS['opts']=$prior;
echo "Sector-specific newsletter preferences, welcome, preview, and exact brand isolation passed.\n";


$GLOBALS['test_shop']=true;
$GLOBALS['test_meta']['workspace']=['brand'=>'Riverside Café','businessProfile'=>['id'=>'coffee'],'sourceWebsite'=>'https://foreign.example.test/'];
must(!invoke('shop_available'),'Email composer offered an unrelated local catalogue');
$GLOBALS['test_meta']['workspace']['sourceWebsite']='https://desk.test/';
must(invoke('shop_available'),'Configured local business catalogue unavailable in email');

$GLOBALS['opts']=[];$GLOBALS['test_meta']=[];
must(DTRMS_Newsletter::delivery_status(7)==='no-draft','Unwritten newsletter marked tested');
$draft=['subject'=>'June release','body'=>'Private preview','url'=>'','topic'=>'music'];
$GLOBALS['test_meta']['_dtrms_newsletter_draft_9']=$draft;
must(DTRMS_Newsletter::delivery_status(7)==='not-tested','Saved draft marked tested without history');
$key=invoke('preview_key');
$GLOBALS['test_meta'][$key]=['signature'=>invoke('preview_signature',$draft,wp_get_current_user()->user_email),'time'=>1700000000,'attempt'=>'fixture','outcome'=>'accepted'];
must(DTRMS_Newsletter::delivery_status(7)==='accepted','Accepted status misreported');
$GLOBALS['test_meta'][$key]['seen']=1700000010;
must(DTRMS_Newsletter::delivery_status(7)==='receipt-confirmed','Confirmed private receipt missing');
$GLOBALS['test_meta'][$key]['outcome']='rejected';
must(DTRMS_Newsletter::delivery_status(7)==='rejected','Rejected test marked confirmed');
$GLOBALS['test_meta']['_dtrms_newsletter_draft_9']['body']='Edited';
must(DTRMS_Newsletter::delivery_status(7)==='not-tested','Old test reused after draft changed');
echo "Read-only private delivery status checks passed.\n";
