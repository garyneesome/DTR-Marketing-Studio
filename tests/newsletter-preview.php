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
function sanitize_text_field($value){return trim(strip_tags($value));}
function add_action($event,$handler){$GLOBALS['hooks'][$event][]=$handler;}
function remove_action($event,$handler){
    foreach($GLOBALS['hooks'][$event] as $key=>$value)if($value===$handler)unset($GLOBALS['hooks'][$event][$key]);
}
function wp_mail($to,$subject,$html,$headers){
    $GLOBALS['mail'][]=[$to,$subject,$html,$headers];
    if($GLOBALS['mode']==='throw')throw new RuntimeException('Mock transport exception');
    foreach($GLOBALS['hooks']['wp_mail_failed']??[] as $handler){
        $handler(new WP_Error('535 unrelated', ['to'=>[$to],'subject'=>'Unrelated message']));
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
verify(strpos($html,'Preview only')!==false&&strpos($html,'Unsubscribe')===false,'Test email unexpectedly contains a subscriber link');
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
function get_option($key,$fallback=false){return $key===DTRMS_Newsletter::JOB?$GLOBALS['queue']:$fallback;}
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
