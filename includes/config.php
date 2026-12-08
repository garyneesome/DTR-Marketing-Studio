<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Config {
    const OPTION='_dtrms_provider_config_v1';
    private static $cache=null;
    public static function schema() {
        return [
            'gemini'=>['key'=>'DTRMS_GEMINI_KEY','model'=>'DTRMS_GEMINI_MODEL','free'=>'DTRMS_GEMINI_FREE_CONFIRMED','limit'=>'DTRMS_GEMINI_LIMIT'],
            'groq'=>['key'=>'DTRMS_GROQ_KEY','model'=>'DTRMS_GROQ_MODEL','free'=>'DTRMS_GROQ_FREE_CONFIRMED','limit'=>'DTRMS_GROQ_LIMIT'],
            'cloudflare'=>['key'=>'DTRMS_CLOUDFLARE_TOKEN','account'=>'DTRMS_CLOUDFLARE_ACCOUNT_ID','model'=>'DTRMS_CLOUDFLARE_MODEL','free'=>'DTRMS_CLOUDFLARE_FREE_CONFIRMED','limit'=>'DTRMS_CLOUDFLARE_LIMIT'],
            'cloudflare_image'=>['key'=>'DTRMS_CLOUDFLARE_TOKEN','account'=>'DTRMS_CLOUDFLARE_ACCOUNT_ID','free'=>'DTRMS_CLOUDFLARE_IMAGE_FREE_CONFIRMED','limit'=>'DTRMS_CLOUDFLARE_IMAGE_LIMIT'],
            'tavily'=>['key'=>'DTRMS_TAVILY_KEY','free'=>'DTRMS_TAVILY_FREE_CONFIRMED','limit'=>'DTRMS_TAVILY_LIMIT']
        ];
    }
    public static function crypto_ready() {
        return function_exists('openssl_encrypt')&&function_exists('openssl_decrypt')&&function_exists('openssl_get_cipher_methods')&&in_array('aes-256-gcm',openssl_get_cipher_methods(),true)&&function_exists('wp_salt');
    }
    private static function secret($name) {return in_array($name,['DTRMS_GEMINI_KEY','DTRMS_GROQ_KEY','DTRMS_CLOUDFLARE_TOKEN','DTRMS_TAVILY_KEY'],true);}
    private static function encryption_key() {return hash_hmac('sha256','dtrms-provider-v1|'.get_current_blog_id(),wp_salt('auth').wp_salt('secure_auth'),true);}
    public static function encrypt($value,$name) {
        if (!self::crypto_ready()) return false;
        try {$iv=random_bytes(12);} catch (Throwable $e) {return false;}
        $tag='';$cipher=openssl_encrypt($value,'aes-256-gcm',self::encryption_key(),OPENSSL_RAW_DATA,$iv,$tag,$name,16);
        return $cipher!==false&&strlen($tag)===16?'v1:'.base64_encode($iv.$tag.$cipher):false;
    }
    public static function decrypt($value,$name) {
        if (!self::crypto_ready()||!is_string($value)||strpos($value,'v1:')!==0) return '';
        $raw=base64_decode(substr($value,3),true);
        if ($raw===false||strlen($raw)<29) return '';
        $plain=openssl_decrypt(substr($raw,28),'aes-256-gcm',self::encryption_key(),OPENSSL_RAW_DATA,substr($raw,0,12),substr($raw,12,16),$name);
        return is_string($plain)?$plain:'';
    }
    private static function data() {
        if (self::$cache===null) {$stored=get_option(self::OPTION,[]);self::$cache=is_array($stored)?$stored:[];}
        return self::$cache;
    }
    public static function value($name) {
        if (defined($name)) return constant($name);
        $data=self::data();$v=$data[$name]??null;
        return self::secret($name)?self::decrypt($v,$name):$v;
    }
    private static function guard() {
        if (!current_user_can('manage_options')) wp_send_json_error(['message'=>'Access denied.'],403);
        check_ajax_referer('dtrms_save','nonce');
    }
    public static function overview() {
        $out=[];
        foreach (self::schema() as $p=>$fields) {
            $row=['locked'=>[]];
            foreach ($fields as $field=>$name) {
                $v=self::value($name);
                $row['locked'][$field]=defined($name);
                if ($field==='key') {$row['hasKey']=is_string($v)&&trim($v)!=='';$row['keyUnreadable']=!defined($name)&&!empty(self::data()[$name])&&!$row['hasKey'];}
                elseif ($field==='free') $row['free']=$v===true;
                elseif ($field==='limit') $row['limit']=DTRMS_Providers::cap($p);
                elseif ($field==='model') {$row['model']=DTRMS_Providers::model($p);$row['defaultModel']=DTRMS_Providers::default_model($p);$row['modelOverride']=DTRMS_Providers::val($name);}
                elseif ($field==='account') $row['account']=is_string($v)?$v:'';
            }
            $out[$p]=$row;
        }
        return ['configuration'=>$out,'crypto'=>self::crypto_ready(),'https'=>is_ssl(),'providers'=>DTRMS_Providers::status()];
    }
    public static function read() {self::guard();wp_send_json_success(self::overview());}
    private static function input($key) {return isset($_POST[$key])&&is_string($_POST[$key])?trim(wp_unslash($_POST[$key])):'';}
    public static function save() {
        self::guard();
        if (!is_ssl()||!self::crypto_ready()) wp_send_json_error(['message'=>'HTTPS and OpenSSL AES-GCM are required for saving credentials in the wizard. Ask your host to enable them, or use wp-config.php.'],400);
        $p=self::input('provider');$schema=self::schema();
        if (!isset($schema[$p])) wp_send_json_error(['message'=>'Unknown provider.'],400);
        $fields=$schema[$p];$data=self::data();$old=$data;$key=self::input('key');$remove=self::input('remove')==='yes';
        if ($key!==''&&$remove) wp_send_json_error(['message'=>'Choose either replace or remove the key.'],400);
        if ($key!==''&&!defined($fields['key'])) {
            if (strlen($key)>512||!preg_match('/^[\x21-\x7E]+$/D',$key)) wp_send_json_error(['message'=>'The API key contains invalid characters or is too long.'],400);
            $encrypted=self::encrypt($key,$fields['key']);if (!$encrypted) wp_send_json_error(['message'=>'Encryption failed. Nothing was saved.'],500);
            $data[$fields['key']]=$encrypted;
        }
        if ($remove&&!defined($fields['key'])) {
            unset($data[$fields['key']]);
            foreach ($schema as $other=>$mapping) if ($mapping['key']===$fields['key']&&!defined($mapping['free'])) $data[$mapping['free']]=false;
        }
        if (isset($fields['account'])&&!defined($fields['account'])) {
            $v=self::input('account');if ($v!==''&&!preg_match('/^[a-f0-9]{32}$/iD',$v)) wp_send_json_error(['message'=>'Enter the 32-character Cloudflare account ID.'],400);
            $data[$fields['account']]=$v;
        }
        if (isset($fields['model'])&&!defined($fields['model'])) {
            $v=self::input('model');
            if ($v!==''&&(!preg_match('~^[A-Za-z0-9@._/-]{1,120}$~D',$v)||strpos($v,'..')!==false||($p==='gemini'&&!preg_match('/^[A-Za-z0-9._-]+$/D',$v))||($p==='cloudflare'&&strpos($v,'@cf/')!==0))) wp_send_json_error(['message'=>'Enter a valid provider model ID.'],400);
            $data[$fields['model']]=$v;
        }
        if (!defined($fields['limit'])) {
            $max=$p==='tavily'?100:($p==='cloudflare_image'?3:20);$v=self::input('limit');
            if (!ctype_digit($v)||(int)$v<1||(int)$v>$max) wp_send_json_error(['message'=>'Choose a request limit from 1 to '.$max.'.'],400);
            $data[$fields['limit']]=(int)$v;
        }
        if (!defined($fields['free'])) $data[$fields['free']]=!$remove&&self::input('free')==='yes';
        if ($data!==$old&&!update_option(self::OPTION,$data,false)) wp_send_json_error(['message'=>'Configuration could not be saved. Check the database and retry.'],409);
        self::$cache=$data;
        wp_send_json_success(self::overview());
    }
    public static function models() {
        self::guard();
        if (self::input('approved')!=='yes'||!is_ssl()) wp_send_json_error(['message'=>'Approve the model catalogue check over HTTPS.'],400);
        $key=DTRMS_Providers::val('DTRMS_GEMINI_KEY');
        if ($key===''||!DTRMS_Providers::enabled('gemini')) wp_send_json_error(['message'=>'Save your Gemini key and confirm the provider plan first.'],400);
        $lock='_dtrms_model_lookup_'.get_current_user_id();
        if (get_transient($lock)) wp_send_json_error(['message'=>'Please allow a minute between model catalogue checks.'],429);
        set_transient($lock,1,60);
        try {
            $r=wp_remote_get('https://generativelanguage.googleapis.com/v1beta/models?pageSize=100',['headers'=>['x-goog-api-key'=>$key,'Accept'=>'application/json'],'timeout'=>15,'redirection'=>0,'limit_response_size'=>524288]);
            if (is_wp_error($r)) wp_send_json_error(['message'=>'WordPress could not reach the Gemini model catalogue. Check outbound HTTPS access.'],502);
            $code=(int)wp_remote_retrieve_response_code($r);
            if ($code!==200) wp_send_json_error(['message'=>DTRMS_Providers::http_error($code)->get_error_message()],502);
            $data=json_decode(wp_remote_retrieve_body($r),true);
            $models=self::model_ids($data);
            if (!$models) wp_send_json_error(['message'=>'No supported Flash text models were found in this catalogue page. Check the provider dashboard or enter a model manually.'],502);
            wp_send_json_success(['models'=>$models,'partial'=>!empty($data['nextPageToken'])]);
        } catch (Throwable $e) {
            wp_send_json_error(['message'=>'WordPress could not complete the model catalogue check. Inspect the PHP error log locally.'],500);
        }
    }
    public static function model_ids($data) {
        $out=[];
        foreach (($data['models']??[]) as $m) {
            $name=$m['name']??'';
            if (!is_string($name)||!preg_match('~^models/(gemini-[A-Za-z0-9._-]+)$~D',$name,$match)||!in_array('generateContent',(array)($m['supportedGenerationMethods']??[]),true)) continue;
            $id=$match[1];
            if (strpos($id,'flash')===false||preg_match('/image|tts|audio|live|embedding|robotics/i',$id)) continue;
            $out[]=$id;
        }
        return array_slice(array_values(array_unique($out)),0,100);
    }
    public static function test() {
        self::guard();$p=self::input('provider');
        if (!in_array($p,['gemini','groq','cloudflare'],true)||self::input('approved')!=='yes') wp_send_json_error(['message'=>'Approve a writing-provider test first.'],400);
        $lock='_dtrms_ai_lock_'.get_current_user_id();
        if (!add_option($lock,time(),'','no')) {if(time()-(int)get_option($lock)>90) delete_option($lock); wp_send_json_error(['message'=>'Another writing request is active, or a stale lock was cleared. Try again shortly.'],429);}
        $level=ob_get_level();ob_start();
        try {$r=DTRMS_Providers::call($p,'Respond briefly in plain text.','Reply with OK. This is a connection test, not a campaign.');} catch (Throwable $e) {$r=new WP_Error('server_exception','WordPress encountered a PHP error during the connection test. Check the hosting PHP error log.');} finally {while(ob_get_level()>$level) ob_end_clean();delete_option($lock);}
        $status=DTRMS_Providers::status();
        if (is_wp_error($r)) wp_send_json_error(['message'=>$r->get_error_message(),'providers'=>$status],502);
        wp_send_json_success(['message'=>'The writing service returned a valid response. This does not confirm your billing allowance.','providers'=>$status]);
    }
}
