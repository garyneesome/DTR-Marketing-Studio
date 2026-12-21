<?php
define('ABSPATH',__DIR__);
class WP_Error {
    private $data;
    private $message;
    function __construct($message,$data){$this->message=$message;$this->data=$data;}
    function get_error_data(){return $this->data;}
    function get_error_message(){return $this->message;}
}
function is_wp_error($error){return $error instanceof WP_Error;}
function is_email($email){return filter_var($email,FILTER_VALIDATE_EMAIL)!==false;}
function esc_html($value){return htmlspecialchars($value,ENT_QUOTES,'UTF-8');}
function esc_attr($value){return esc_html($value);}
function esc_url($value){return esc_html($value);}
function home_url($path,$scheme){return $scheme.'://preview.test'.$path;}
function add_query_arg($key,$value,$url){return $url.(strpos($url,'?')===false?'?':'&').rawurlencode($key).'='.rawurlencode($value);}

function sanitize_text_field($value){return trim(strip_tags($value));}
function add_action($event,$handler){$GLOBALS['hooks'][$event][]=$handler;}
function remove_action($event,$handler){
    foreach($GLOBALS['hooks'][$event] as $key=>$value)if($value===$handler)unset($GLOBALS['hooks'][$event][$key]);
}
final class ArtworkMailerFixture {
    public $Subject,$Body,$to;
    public function __construct($subject,$body,$to){$this->Subject=$subject;$this->Body=$body;$this->to=$to;}
    public function getToAddresses(){return [[$this->to,'']];}
    public function addStringEmbeddedImage($bytes,$cid,$filename,$encoding,$mime){
        $GLOBALS['embedded'][]=[$bytes,$cid,$filename,$encoding,$mime];return true;
    }
}
function wp_mail($to,$subject,$html,$headers){
    if($GLOBALS['mode']!=='bypass')foreach($GLOBALS['hooks']['phpmailer_init']??[] as $handler){
        $handler(new ArtworkMailerFixture('Other subject',$html,$to));
        $handler(new ArtworkMailerFixture($subject,$html,'elsewhere@example.test'));
        $handler(new ArtworkMailerFixture($subject,$html,$to));
    }
    if($GLOBALS['mode']==='bypass')return true;
    $GLOBALS['mail'][]=[$to,$subject,$html,$headers];
    if($GLOBALS['mode']==='throw')throw new RuntimeException('Mock transport exception');
    foreach($GLOBALS['hooks']['wp_mail_failed']??[] as $handler){
        $handler(new WP_Error('535 unrelated', ['to'=>[$to],'subject'=>'Unrelated message']));
        if($GLOBALS['mode']==='hostname'){
            $handler(new WP_Error("stream_socket_client(): Peer certificate CN=`private-smtp.example.test' did not match expected CN=`private-site.example.test'",['to'=>[$to],'subject'=>$subject]));
        }
        if($GLOBALS['mode']==='reject'){
            $handler(new WP_Error('5.1.1 private provider detail',['to'=>[$to],'subject'=>$subject]));
        }
    }
    return $GLOBALS['mode']==='accept';
}
require __DIR__.'/../includes/newsletter.php';
function verify($ok,$message){if(!$ok){fwrite(STDERR,$message.PHP_EOL);exit(1);}}
$method=new ReflectionMethod(DTRMS_Newsletter::class,'preview_test_notice');
$method->setAccessible(true);
$draft=['subject'=>'December preview','body'=>'Test content','url'=>'','topic'=>'music'];
$to='operator@example.test';
$GLOBALS['mail']=[];
$GLOBALS['mode']='accept';
$result=$method->invoke(null,$to,$draft);
verify(strpos($result,'Check your inbox and junk folder')!==false,'Acceptance was not distinguished from delivery');
verify(count($GLOBALS['mail'])===1,'Expected exactly one handoff');
[$recipient,$subject,$html,$headers]=$GLOBALS['mail'][0];
verify($recipient===$to&&$subject==='[Test] December preview','Preview address or subject changed');
verify(strpos($html,'Preview only')!==false&&strpos($html,'>Unsubscribe (preview only)</span>')!==false&&strpos($html,'view=unsubscribe')===false&&strpos($html,'https://preview.test/?dtrms_mail=subscribe')!==false,'Test email unexpectedly contains a subscriber link');
verify($headers===['Content-Type: text/html; charset=UTF-8'],'Preview content type changed');
verify(empty($GLOBALS['hooks']['wp_mail_failed']),'Failure handler leaked after success');

$GLOBALS['mode']='reject';
$result=$method->invoke(null,$to,$draft);
verify(strpos($result,'Possible invalid mailbox')!==false&&strpos($result,'FluentSMTP')!==false,'Expected safe diagnosis and next action');
verify(strpos($result,'private provider detail')===false,'Raw provider details leaked');
verify(empty($GLOBALS['hooks']['wp_mail_failed']),'Failure handler leaked after rejection');

$GLOBALS['mode']='unrelated';
$result=$method->invoke(null,$to,$draft);
verify(strpos($result,'Check the mail connection')!==false&&strpos($result,'authentication')===false,'An unrelated failure affected preview');
verify(strpos($method->invoke(null,'invalid',$draft),'valid email')!==false&&count($GLOBALS['mail'])===3,'Invalid preview address reached mailer');

$GLOBALS['mode']='throw';
$threw=false;
try{$method->invoke(null,$to,$draft);}catch(RuntimeException $e){$threw=true;}
verify($threw&&empty($GLOBALS['hooks']['wp_mail_failed']),'Transport exception left the failure handler attached');
echo "Newsletter preview handoff and failure diagnostics passed\n";

function get_current_blog_id(){return $GLOBALS['preview_blog'];}
function wp_get_current_user(){return (object)['user_email'=>$GLOBALS['preview_email']];}
function wp_salt($scheme){return 'fixture-salt-'.$scheme;}
function wp_json_encode($value){return json_encode($value);}
function get_user_meta($id,$key,$single){return $GLOBALS['preview_meta'][$id][$key]??'';}
function update_user_meta($id,$key,$value,$previous=null){
    if($previous!==null&&get_user_meta($id,$key,true)!==$previous)return false;
    $GLOBALS['preview_meta'][$id][$key]=$value;return true;
}
function wp_generate_uuid4(){static $id=0;return 'fixture-attempt-'.++$id;}
function get_transient($key){return $GLOBALS['preview_transients'][$key]??false;}
function set_transient($key,$value,$seconds){$GLOBALS['preview_transients'][$key]=$value;return $seconds===60;}
$GLOBALS['preview_blog']=1;
$GLOBALS['preview_email']=$to;
$GLOBALS['preview_meta']=[];
$savedTest=new ReflectionMethod(DTRMS_Newsletter::class,'test_saved_preview');
$savedTest->setAccessible(true);
$history=new ReflectionMethod(DTRMS_Newsletter::class,'preview_history');
$history->setAccessible(true);
$GLOBALS['mode']='accept';
$savedTest->invoke(null,17,$draft,$to);
verify(strpos($history->invoke(null,17,$draft),'WordPress accepted')!==false,'Acceptance not recorded for saved version');
verify(strpos($history->invoke(null,18,$draft),'No test recorded')!==false,'Another account can see preview evidence');
$GLOBALS['preview_blog']=2;
verify(strpos($history->invoke(null,17,$draft),'No test recorded')!==false,'Another site can see preview evidence');
$GLOBALS['preview_blog']=1;
$GLOBALS['preview_email']='new-address@example.test';
verify(strpos($history->invoke(null,17,$draft),'No test recorded')!==false,'Old test shown for changed mailbox');
$GLOBALS['preview_email']=$to;
verify(strpos($history->invoke(null,17,['topic'=>'shop']+$draft),'No test recorded')!==false,'Old test shown for changed audience');
$GLOBALS['mode']='reject';
$savedTest->invoke(null,17,$draft,$to);
verify(strpos($history->invoke(null,17,$draft),'Possible invalid mailbox')!==false,'Latest failure diagnostic did not replace acceptance');
$GLOBALS['mode']='hostname';
$savedTest->invoke(null,17,$draft,$to);
$diagnosis=$history->invoke(null,17,$draft);
verify(strpos($diagnosis,'SMTP server name does not match its certificate')!==false&&strpos($diagnosis,'keep certificate verification enabled')!==false,'Certificate hostname failure did not survive refresh with safe advice');
verify(strpos($diagnosis,'private-')===false&&strpos(json_encode($GLOBALS['preview_meta']),'private-')===false,'Raw certificate details were displayed or stored');
verify(strpos($history->invoke(null,17,['subject'=>'New version']+$draft),'No test recorded')!==false,'TLS diagnosis transferred to another draft');
verify(strpos(DTRMS_Newsletter::failure_hint('certificate verify failed'),'could not verify the SMTP certificate')!==false,'General TLS error was not classified separately');
verify(strpos(DTRMS_Newsletter::failure_hint('535 5.7.8'), 'authentication')!==false,'Authentication diagnosis regressed');
$GLOBALS['mode']='throw';
$savedTest->invoke(null,17,$draft,$to);
verify(strpos($history->invoke(null,17,$draft),'outcome is unknown')!==false&&empty($GLOBALS['hooks']['wp_mail_failed']),'Uncertain test was misreported or hook leaked');
verify(strpos(json_encode($GLOBALS['preview_meta']),$to)===false,'Preview evidence stored a raw address');
echo "Newsletter test history passed\n";

$request=new ReflectionMethod(DTRMS_Newsletter::class,'preview_request_signature');
$submit=new ReflectionMethod(DTRMS_Newsletter::class,'submit_preview_test');
$recipientInfo=new ReflectionMethod(DTRMS_Newsletter::class,'preview_recipient');
$testForm=new ReflectionMethod(DTRMS_Newsletter::class,'preview_test_form');
foreach([$request,$submit,$recipientInfo,$testForm] as $method)$method->setAccessible(true);
$signature=$request->invoke(null,17,$draft,$to);
$form=$testForm->invoke(null,17,$draft,'nonce',$to);
verify(strpos($recipientInfo->invoke(null,$to),'Test recipient: <strong>'.$to.'</strong>')!==false,'Account email not visible in recipient copy');
verify(strpos($form,$signature)!==false&&strpos($form,$to)===false,'Send form does not bind the preview or includes an editable destination');
verify($testForm->invoke(null,17,$draft,'nonce','')===''&&strpos($recipientInfo->invoke(null,''),'valid email address')!==false,'No address should show guidance and no send button');
$before=count($GLOBALS['mail']);
$GLOBALS['preview_email']='another@example.test';
verify(strpos($submit->invoke(null,17,$draft,$signature),'account email changed')!==false,'Stale recipient did not fail closed');
$GLOBALS['preview_email']=$to;
verify(strpos($submit->invoke(null,17,['body'=>'Edited']+$draft,$signature),'Nothing was sent')!==false,'Stale draft did not fail closed');
verify(strpos($submit->invoke(null,17,$draft,''),'Nothing was sent')!==false,'Legacy form without a recipient binding did not fail closed');
verify(strpos($submit->invoke(null,18,$draft,$signature),'Nothing was sent')!==false,'Another account was allowed to reuse the form');
$GLOBALS['preview_blog']=2;
verify(strpos($submit->invoke(null,17,$draft,$signature),'Nothing was sent')!==false,'Another site was allowed to reuse the form');
$GLOBALS['preview_blog']=1;
verify(count($GLOBALS['mail'])===$before&&empty($GLOBALS['preview_transients']),'Stale form attempted mail or consumed the test cooldown');
$GLOBALS['mode']='accept';
verify(strpos($submit->invoke(null,17,$draft,$signature),'Test accepted')!==false&&count($GLOBALS['mail'])===$before+1&&end($GLOBALS['mail'])[0]===$to,'Valid preview did not send exactly once to the account');
verify(strpos($submit->invoke(null,17,$draft,$signature),'one minute')!==false&&count($GLOBALS['mail'])===$before+1,'Cooldown did not prevent immediate repeats');
echo "Newsletter preview recipient and submission guard passed\n";

$status=new ReflectionMethod(DTRMS_Newsletter::class,'queue_status');
$status->setAccessible(true);
$job=['state'=>'complete','pending'=>[],'failed'=>0,'uncertain'=>0];
[$label,$advice]=$status->invoke(null,$job);
verify($label==='Finished'&&strpos($advice,'does not confirm inbox delivery')!==false,'Finished overstates delivery');
foreach(['failed','uncertain'] as $field){
    [$label,$advice]=$status->invoke(null,array_replace($job,[$field=>1]));
    verify($label==='Finished · review needed'&&strpos($advice,'do not resend')!==false,'Finished queue hid a delivery problem');
}
[$label,$advice]=$status->invoke(null,array_replace($job,['state'=>'paused','pending'=>[17=>'test']]));
verify($label==='Paused'&&strpos($advice,'Only the 1 waiting email can continue')!==false,'Paused status could mislead about retries');
[$label,$advice]=$status->invoke(null,array_replace($job,['state'=>'cancelled']));
verify($label==='Cancelled'&&strpos($advice,'cannot be recalled')!==false,'Cancellation overstates what was stopped');
[$label,$advice]=$status->invoke(null,array_replace($job,['state'=>'queued']));
verify($label==='Queued'&&strpos($advice,'Sending limits can delay')!==false,'Queued status promises a send time');
echo "Newsletter status fixtures passed\n";

// Exercise the rendered queue panel as well as its status calculation.
function get_option($key,$fallback=false){return $key==='dtrms_mail_enabled'?true:(($key==='dtrms_media_schema')?'1':($key===DTRMS_Newsletter::JOB?$GLOBALS['queue']:$fallback));}
function wp_date($format,$stamp){return gmdate($format,$stamp);}
$GLOBALS['queue']=array_replace($job,[
    'draft'=>['subject'=>'<script>bad</script>'],
    'start'=>1700000000,
    'failed'=>1,
    'accepted'=>2,
    'skipped'=>0,
    'note'=>'Check FluentSMTP Email Logs.'
]);
$panel=new ReflectionMethod(DTRMS_Newsletter::class,'queue_panel');
$panel->setAccessible(true);
$html=$panel->invoke(null,[],'',true);
verify(strpos($html,'Finished · review needed')!==false&&strpos($html,'1 failed')!==false,'Rendered queue does not flag a failed campaign');
verify(strpos($html,'<script>')===false&&strpos($html,'FluentSMTP')!==false,'Queue rendering lost escaping or guidance');
verify(strpos($html,'<button')===false,'Finished queue unexpectedly shows send controls');
echo "Newsletter queue rendering passed\n";

$page=new ReflectionMethod(DTRMS_Newsletter::class,'page_document');
$page->setAccessible(true);
$document=$page->invoke(null,'Café & records','<p>£25 · fête — vinyl</p>');
verify(strpos($document,'<head><meta charset="utf-8">')<1024&&strpos($document,'<head><meta charset="utf-8">')!==false,'Newsletter page needs its own early UTF-8 declaration');
verify(strpos($document,'<title>Café &amp; records</title>')!==false&&strpos($document,'<h1>Café &amp; records</h1>')!==false,'Newsletter title lost correct escaping or Unicode');
verify(strpos($document,'</head><body>')!==false&&strpos($document,'<p>£25 · fête — vinyl</p>')!==false,'Newsletter body lost its head boundary or Unicode text');
echo "Newsletter document encoding passed\n";

$readiness=new ReflectionMethod(DTRMS_Newsletter::class,'readiness_panel');
$receipt=new ReflectionMethod(DTRMS_Newsletter::class,'record_receipt');
foreach([$readiness,$receipt] as $method)$method->setAccessible(true);
$panelHtml=function($mailOn,$count,$admin=true,$limits=false)use($readiness,$draft,$to){
    return $readiness->invoke(null,17,$draft,'nonce',$to,$count,$admin,$mailOn,$limits);
};
$getReceipt=function($html){
    preg_match('/name="receipt" value="([a-f0-9]{64})"/',$html,$match);
    return $match[1]??'';
};
$off=$panelHtml(false,0);
verify(strpos($off,'Subscriber sending is off')!==false&&strpos($off,'Email saved preview to myself')!==false,'Disabled subscriber sending also hid private test');
$ready=$panelHtml(true,1,true,['hour'=>10,'day'=>50]);
$firstReceipt=$getReceipt($ready);
verify($firstReceipt&&strpos($ready,'1 confirmed subscriber matches')!==false&&strpos($ready,'Music releases')!==false&&strpos($ready,'10 per hour and 50 per day')!==false,'Readiness missed the receipt prompt, exact audience or limits');
verify(strpos($panelHtml(true,501),'Narrow the audience')!==false&&strpos($panelHtml(true,0),'No confirmed subscribers match')!==false,'Audience limits did not surface');
verify(strpos($panelHtml(true,1,false,['hour'=>10,'day'=>50]),'Sending limits:')===false&&strpos($ready,'value="queue"')===false,'Readiness leaked admin settings or included queue controls');
$before=count($GLOBALS['mail']);
$GLOBALS['preview_email']='changed@example.test';
verify(strpos($receipt->invoke(null,17,$draft,$firstReceipt),'test changed')!==false,'Receipt was portable to another mailbox');
$GLOBALS['preview_email']=$to;
verify(strpos($receipt->invoke(null,17,['body'=>'Edited']+$draft,$firstReceipt),'test changed')!==false,'Receipt was portable to another draft');
verify(strpos($receipt->invoke(null,18,$draft,$firstReceipt),'test changed')!==false,'Receipt was portable to another user');
$GLOBALS['preview_blog']=2;
verify(strpos($receipt->invoke(null,17,$draft,$firstReceipt),'test changed')!==false,'Receipt was portable to another site');
$GLOBALS['preview_blog']=1;
verify(strpos($receipt->invoke(null,17,$draft,$firstReceipt),'No email was sent or queued')!==false&&count($GLOBALS['mail'])===$before,'Recording receipt caused mail or failed');
verify(!$getReceipt($panelHtml(true,1))&&strpos($history->invoke(null,17,$draft),'does not verify delivery to subscribers')!==false,'Receipt overstates delivery or can be offered again');
verify(strpos($receipt->invoke(null,17,$draft,$firstReceipt),'already marked')!==false,'Duplicate receipt is not idempotent');
$savedTest->invoke(null,17,$draft,$to);
$nextReceipt=$getReceipt($panelHtml(true,1));
verify($nextReceipt&&$nextReceipt!==$firstReceipt&&strpos($receipt->invoke(null,17,$draft,$firstReceipt),'test changed')!==false,'Stale form marked a newer test received');
$GLOBALS['mode']='reject';
$savedTest->invoke(null,17,$draft,$to);
verify(!$getReceipt($panelHtml(true,1))&&strpos($receipt->invoke(null,17,$draft,$nextReceipt),'test changed')!==false,'Failed send can be treated as received');
echo "Newsletter readiness and exact test receipt passed
";

$mime=new ReflectionMethod(DTRMS_Newsletter::class,'mail_result');$mime->setAccessible(true);
$htmlPreview=new ReflectionMethod(DTRMS_Newsletter::class,'preview');$htmlPreview->setAccessible(true);
$png='iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aX9sAAAAASUVORK5CYII=';
$art=['mime'=>'image/png','payload'=>$png,'cid'=>'fixture-art@studio.local'];
$withImage=$draft+['image'=>['id'=>str_repeat('a',64),'position'=>'below','alt'=>'<green artwork>']];
$html=$htmlPreview->invoke(null,$withImage,'',$art,true);
verify(strpos($html,'cid:fixture-art@studio.local')>strpos($html,'Test content')&&strpos($html,'&lt;green artwork&gt;')!==false,'Artwork positions and escaped descriptions must match the draft');
verify(strpos($html,'data:image')===false,'Sent HTML must not use an inline data URL');
$GLOBALS['mode']='accept';
$GLOBALS['embedded']=[];
verify($mime->invoke(null,$to,'Artwork test',$html,$art)[0],'Mailer should accept a message with valid inline art');
verify($GLOBALS['embedded']===[[base64_decode($png),'fixture-art@studio.local','newsletter-artwork.png','base64','image/png']],'The attachment should be embedded once for the matching recipient and message');
verify(empty($GLOBALS['hooks']['phpmailer_init']),'No embed hook should leak after sending');
$GLOBALS['mode']='bypass';
$uncertain=false;
try{$mime->invoke(null,$to,'Artwork test',$html,$art);}catch(RuntimeException $e){$uncertain=true;}
verify($uncertain&&empty($GLOBALS['hooks']['phpmailer_init']),'An alternate mailer bypass must be uncertain, never a confirmed artwork send');
echo "Private newsletter artwork placement and mail embedding passed\n";

require __DIR__.'/../includes/media.php';
define('ARRAY_A','ARRAY_A');
$GLOBALS['wpdb']=new class{
    public $prefix='wp_';
    function prepare($sql,...$args){return $args;}
    function get_row($query,$format){return $query===[17,str_repeat('a',64)]?['mime'=>'image/png','payload'=>'fixture']:null;}
};
$warning=new ReflectionMethod(DTRMS_Newsletter::class,'image_queue_warning');$warning->setAccessible(true);
$GLOBALS['preview_email']=$to;
verify(strpos($warning->invoke(null,$withImage,18),'unavailable')!==false,'Another user must not resolve private artwork');
verify(strpos($warning->invoke(null,$withImage,17),'Send yourself a test')!==false,'Image mail requires receipt on the exact version');
$GLOBALS['preview_meta'][17][invoke_preview_key()]=[
    'signature'=>invoke_preview_signature($withImage,$to),'outcome'=>'accepted','time'=>time()-60,'attempt'=>'fictional','seen'=>time()
];
verify($warning->invoke(null,$withImage,17)==='','After receiving the same draft with image, queue may be offered');
$edited=$withImage;$edited['image']['position']='above';
verify(strpos($warning->invoke(null,$edited,17),'Send yourself a test')!==false,'Changing the artwork placement invalidates the old test');
function invoke_preview_key(){ $method=new ReflectionMethod(DTRMS_Newsletter::class,'preview_key');$method->setAccessible(true);return $method->invoke(null); }
function invoke_preview_signature($draft,$to){ $method=new ReflectionMethod(DTRMS_Newsletter::class,'preview_signature');$method->setAccessible(true);return $method->invoke(null,$draft,$to); }
