<?php
if (!defined('ABSPATH')) exit;
final class DTRMS_Providers {
    public static function val($name) {
        $value=defined($name)?constant($name):(class_exists('DTRMS_Config')?DTRMS_Config::value($name):null);
        return is_string($value)?trim($value):'';
    }
    public static function enabled($provider) {
        $name='DTRMS_'.strtoupper($provider).'_FREE_CONFIRMED';
        return (defined($name)?constant($name):(class_exists('DTRMS_Config')?DTRMS_Config::value($name):null))===true;
    }
    public static function model($provider) {
        $defaults=['gemini'=>'','groq'=>'openai/gpt-oss-20b','cloudflare'=>'@cf/meta/llama-3.1-8b-instruct'];
        $model=self::val('DTRMS_'.strtoupper($provider).'_MODEL') ?: ($defaults[$provider]??'');
        return preg_match('~^[A-Za-z0-9@._/-]{1,120}$~D',$model) && strpos($model,'..')===false ? $model : '';
    }
    public static function configured($p) {
        if (!self::enabled($p)) return false;
        if ($p==='gemini') return self::val('DTRMS_GEMINI_KEY')!=='' && preg_match('/^[a-zA-Z0-9._-]+$/D',self::model($p));
        if ($p==='groq') return self::val('DTRMS_GROQ_KEY')!=='' && self::model($p)!=='';
        if ($p==='cloudflare') return self::val('DTRMS_CLOUDFLARE_TOKEN')!=='' && preg_match('/^[a-f0-9]{32}$/iD',self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID')) && strpos(self::model($p),'@cf/')===0;
        if ($p==='cloudflare_image') return self::val('DTRMS_CLOUDFLARE_TOKEN')!=='' && preg_match('/^[a-f0-9]{32}$/iD',self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID'));
        if ($p==='tavily') return self::val('DTRMS_TAVILY_KEY')!=='';
        return false;
    }
    public static function cap($p) {
        $default=$p==='tavily'?100:($p==='cloudflare_image'?3:20);
        $name='DTRMS_'.strtoupper($p).'_LIMIT';
        $value=defined($name)?constant($name):(class_exists('DTRMS_Config')?DTRMS_Config::value($name):null);
        return $value!==null?max(1,min($default,(int)$value)):$default;
    }
    private static function counter($p,$time=null) {
        return '_dtrms_attempt_'.$p.'_'.gmdate($p==='tavily'?'Ym':'Ymd',$time??time());
    }
    public static function usage($p) {return (int)get_option(self::counter($p),0);}
    public static function reserve($p) {
        global $wpdb;
        $key=self::counter($p);
        add_option($key,'0','','no');
        $ok=$wpdb->query($wpdb->prepare("UPDATE {$wpdb->options} SET option_value = CAST(option_value AS UNSIGNED) + 1 WHERE option_name = %s AND CAST(option_value AS UNSIGNED) < %d",$key,self::cap($p)));
        wp_cache_delete($key,'options');
        delete_option(self::counter($p,time()-($p==='tavily'?90:7)*DAY_IN_SECONDS));
        return $ok===1;
    }
    public static function status() {
        $out=[];
        foreach (['gemini','groq','cloudflare','tavily','cloudflare_image'] as $p) {
            $configured=self::configured($p);
            $used=self::usage($p);$cap=self::cap($p);
            $out[$p]=['configured'=>(bool)$configured,'ready'=>$configured&&$used<$cap,'used'=>$used,'limit'=>$cap,'period'=>$p==='tavily'?'month':'day'];
        }
        return $out;
    }
    public static function fallback_eligible($code) {
        return in_array($code,['provider_cap','provider_busy'],true);
    }
    public static function route($primary,$alternative,$system,$prompt,$call=null,$clock=null) {
        $call=$call?:[__CLASS__,'call'];
        $clock=$clock?:'microtime';
        $started=$clock(true);
        $result=$call($primary,$system,$prompt);
        $attempts=[$primary];
        if (is_wp_error($result)&&$alternative&&$alternative!==$primary
            &&self::fallback_eligible($result->get_error_code())&&$clock(true)-$started<15) {
            $attempts[]=$alternative;
            $result=$call($alternative,$system,$prompt);
        }
        return ['result'=>$result,'provider'=>end($attempts),'attempts'=>$attempts];
    }
    public static function call($p,$system,$prompt) {
        if (!self::configured($p)||!self::reserve($p)) return new WP_Error('provider_cap','Provider not available or Studio cap reached. No request sent.');
        $model=self::model($p);
        $headers=['Content-Type'=>'application/json','Accept'=>'application/json'];
        $messages=[['role'=>'system','content'=>$system],['role'=>'user','content'=>$prompt]];
        if ($p==='gemini') {
            $url='https://generativelanguage.googleapis.com/v1beta/models/'.rawurlencode($model).':generateContent';
            $headers['x-goog-api-key']=self::val('DTRMS_GEMINI_KEY');
            $body=['systemInstruction'=>['parts'=>[['text'=>$system]]],'contents'=>[['role'=>'user','parts'=>[['text'=>$prompt]]]],'generationConfig'=>['maxOutputTokens'=>2048,'temperature'=>0.5]];
        } elseif ($p==='groq') {
            $url='https://api.groq.com/openai/v1/chat/completions';
            $headers['Authorization']='Bearer '.self::val('DTRMS_GROQ_KEY');
            $body=['model'=>$model,'messages'=>$messages,'max_completion_tokens'=>2048,'temperature'=>0.5,'stream'=>false];
            if (strpos($model,'gpt-oss')!==false) $body['reasoning_effort']='low';
        } elseif ($p==='cloudflare') {
            $url='https://api.cloudflare.com/client/v4/accounts/'.self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID').'/ai/run/'.$model;
            $headers['Authorization']='Bearer '.self::val('DTRMS_CLOUDFLARE_TOKEN');
            $body=['messages'=>$messages,'max_tokens'=>1600,'temperature'=>0.5,'stream'=>false];
        } else return new WP_Error('provider_invalid','Unknown writing provider.');
        $res=wp_remote_post($url,['timeout'=>30,'redirection'=>0,'limit_response_size'=>262144,'headers'=>$headers,'body'=>wp_json_encode($body)]);
        if (is_wp_error($res)) return new WP_Error('transport','Provider did not respond. The request may have been processed. No automatic retry was made.');
        $code=wp_remote_retrieve_response_code($res);
        if ($code!==200) return new WP_Error(in_array($code,[429,503],true)?'provider_busy':'provider_http',in_array($code,[429,503],true)?'Provider quota or availability limit. Choose another enabled provider or the free guide.':'Provider rejected the request. Check model, key and account settings.');
        $data=json_decode(wp_remote_retrieve_body($res),true);
        $text='';
        if ($p==='gemini') foreach (($data['candidates'][0]['content']['parts']??[]) as $part) {if (empty($part['thought'])&&is_string($part['text']??null)) $text.=$part['text'];}
        elseif ($p==='groq') $text=$data['choices'][0]['message']['content']??'';
        elseif ($p==='cloudflare') $text=$data['result']['response']??'';
        $text=is_string($text)?trim(wp_check_invalid_utf8(substr($text,0,16000))):'';
        return $text!==''?$text:new WP_Error('provider_empty','No usable advice returned. No automatic retry was made.');
    }
}
