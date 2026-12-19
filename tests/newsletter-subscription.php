<?php
// Exercise the actual public route in a child process with a disposable database and mailer.
define('ABSPATH',__DIR__);
define('HOUR_IN_SECONDS',3600);
define('DAY_IN_SECONDS',86400);
function get_option($key){return $key==='dtrms_mail_enabled'&&!in_array($GLOBALS['fixture_mode']??'',['closed','paused'],true);}
function nocache_headers(){}
function esc_html($s){return htmlspecialchars($s,ENT_QUOTES,'UTF-8');}
function esc_attr($s){return esc_html($s);}
function esc_url($s){return esc_html($s);}
function is_ssl(){return true;}
function absint($n){return abs((int)$n);}
function wp_die($text,$status){echo $text;exit;}
function checked($a,$b,$echo){return $a===$b?'checked':'';}
function home_url($path,$scheme='https'){return $scheme.'://fixture.test'.$path;}
function add_query_arg($key,$value,$url){return $url.(strpos($url,'?')===false?'?':'&').http_build_query([$key=>$value]);}
function get_the_privacy_policy_link(){return '<a href="/privacy">Privacy policy</a>';}
function wp_create_nonce($value){return hash('sha256','test nonce:'.$value);}
function wp_verify_nonce($token,$value){return hash_equals(wp_create_nonce($value),$token);}
function wp_nonce_field($action,$name,$ref,$echo){return '<input type="hidden" name="'.esc_attr($name).'" value="'.wp_create_nonce($action).'">';}
function wp_salt($scope='auth'){return 'fixture-'.$scope;}
function wp_unslash($s){return $s;}
function is_email($s){return filter_var($s,FILTER_VALIDATE_EMAIL)!==false;}
function get_transient($key){return false;}
function set_transient($key,$value,$timeout){return true;}
function wp_html_excerpt($text,$size){return substr($text,0,$size);}
function sanitize_text_field($text){return trim(strip_tags($text));}
function wp_mail($to,$subject,$html,$headers){$GLOBALS['mail'][]=compact('to','subject','html');return true;}
final class SubscriptionStore {
    public $prefix='wp_',$history=[],$row;
    function __construct($proof){$this->row=(object)['id'=>12,'email'=>'original@example.test','proof'=>$proof,'status'=>'active','topics'=>'music','open_consent'=>0];}
    function prepare($sql,...$args){return [$sql,$args];}
    function get_row($query){
        if(strpos($query[0],'WHERE email=')!==false)return null;
        if($this->row->status!=='active')return null;
        return $query[1][0]===$this->row->proof||$query[1][0]===$this->row->id?$this->row:null;
    }
    function insert($table,$record){$this->history[]=['insert',$record];return 1;}
    function update($table,$record,$where){
        $this->history[]=['update',$record,$where];
        foreach($where as $field=>$value)if($this->row->$field!==$value)return 0;
        foreach($record as $field=>$value)$this->row->$field=$value;
        return 1;
    }
}
require dirname(__DIR__).'/includes/newsletter.php';

if(isset($argv[1])){
    $mode=$GLOBALS['fixture_mode']=$argv[1];
    $raw=str_repeat('a',64);$proof=hash('sha256',$raw);
    $wpdb=new SubscriptionStore($proof);$GLOBALS['mail']=[];
    register_shutdown_function(static function()use($wpdb){
        echo "\n<!-- fixture:".base64_encode(json_encode(['history'=>$wpdb->history,'mail'=>$GLOBALS['mail'],'state'=>$wpdb->row->status]))." -->\n";
    });
    $_SERVER['REQUEST_METHOD']=in_array($mode,['signup','no-consent','unsubscribe','signed','paused','bad-nonce','bad-key','wrong-task'],true)?'POST':'GET';
    $_POST=[];$_GET=['dtrms_mail'=>'subscribe'];
    if(in_array($mode,['signup','no-consent'],true)){
        $_GET=['dtrms_mail'=>'join'];
        $_POST=['origin'=>'signup','join_key'=>wp_create_nonce('dtr-join-signup'),'email'=>'forwarded@example.test','dtr_topics'=>['shop']];
        if($mode==='signup')$_POST['agree']='yes';
    }
    if(in_array($mode,['scan','unsubscribe','signed','paused','bad-nonce','bad-key','wrong-task','preferences'],true)){
        $signed=in_array($mode,['signed','scan','bad-key'],true);
        $key=$signed?hash_hmac('sha256','newsletter:12:'.$proof,wp_salt('auth')):$raw;
        if($mode==='bad-key')$key=str_repeat('0',64);
        $_GET=['dtrms_mail'=>'manage','key'=>$key];
        if($signed)$_GET['member']='12';
        if($mode!=='preferences')$_GET['view']='unsubscribe';
        $_POST=['task'=>$mode==='wrong-task'?'save':'stop','mail_key'=>$mode==='bad-nonce'?'wrong':wp_create_nonce('dtr-mail-'.hash('sha256',$key)),'dtr_topics'=>['education']];
    }
    DTRMS_Newsletter::route();
    exit;
}
function verify($valid,$why){if(!$valid){fwrite(STDERR,$why.PHP_EOL);exit(1);}}
function route_result($mode){
    $cmd=escapeshellarg(PHP_BINARY).' -n '.escapeshellarg(__FILE__).' '.escapeshellarg($mode);
    $lines=[];exec($cmd,$lines,$status);$output=implode("\n",$lines);
    verify($status===0&&preg_match('/<!-- fixture:([A-Za-z0-9+\/=]+) -->/',$output,$match),'Route fixture failed: '.$mode);
    return [$output,json_decode(base64_decode($match[1]),true)];
}
[$html,$data]=route_result('form');
verify(strpos($html,'Subscribe to the newsletter')!==false&&strpos($html,'dtrms_mail=join')!==false&&strpos($html,'name="agree"')!==false&&strpos($html,'dtr_topics[]')!==false&&!$data['history']&&!$data['mail'],'Public signup should be an unticked form, not a registration');
[$html,$data]=route_result('closed');
verify(strpos($html,'Newsletter signups are closed')!==false&&strpos($html,'name="email"')===false&&!$data['mail'],'Closed list offered signup');
[$html,$data]=route_result('no-consent');
verify(strpos($html,'Check your details')!==false&&!$data['history']&&!$data['mail'],'Missing consent must not register an address');
[$html,$data]=route_result('signup');
verify(count($data['history'])===1&&$data['history'][0][1]['status']==='pending'&&$data['history'][0][1]['topics']==='shop'&&count($data['mail'])===1&&$data['mail'][0]['to']==='forwarded@example.test'&&strpos($data['mail'][0]['html'],'dtrms_mail=confirm')!==false,'A new subscriber must confirm their own address and topics');
[$html,$data]=route_result('scan');
verify(strpos($html,'Confirm unsubscribe')!==false&&!$data['history']&&$data['state']==='active'&&!$data['mail'],'Visiting or scanning a valid link must not opt anybody out');
foreach(['unsubscribe','signed','paused'] as $case){
    [$html,$data]=route_result($case);
    verify(strpos($html,'You’re unsubscribed')!==false&&count($data['history'])===1&&$data['state']==='unsubscribed'&&$data['history'][0][2]['id']===12&&!$data['mail'],'Private confirmation did not unsubscribe the intended subscriber: '.$case);
}
foreach(['bad-nonce','bad-key','wrong-task'] as $case){
    [$html,$data]=route_result($case);
    verify(!$data['history']&&$data['state']==='active'&&!$data['mail'],'An invalid request changed a subscription: '.$case);
}
[$html,$data]=route_result('preferences');
verify(strpos($html,'Email preferences')!==false&&strpos($html,'Save selected topics')!==false&&!$data['history'],'Older management links must continue to work');
echo "Newsletter subscription links: consent, opt-in email, no GET writes, valid confirmation, invalid token rejection and legacy preferences passed.\n";
