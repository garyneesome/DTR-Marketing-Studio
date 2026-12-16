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
    public static function default_model($provider) {
        $defaults=['gemini'=>'gemini-3.8-flash','groq'=>'openai/gpt-oss-20b','cloudflare'=>'@cf/meta/llama-3.1-8b-instruct'];
        return $defaults[$provider]??'';
    }
    public static function model($provider) {
        $model=self::val('DTRMS_'.strtoupper($provider).'_MODEL') ?: self::default_model($provider);
        return preg_match('~^[A-Za-z0-9@._/-]{1,120}$~D',$model) && strpos($model,'..')===false ? $model : '';
    }
    public static function configured($p) {
        if (!self::enabled($p)) return false;
        if ($p==='gemini') return self::val('DTRMS_GEMINI_KEY')!=='' && preg_match('/^[a-zA-Z0-9._-]+$/D',self::model($p));
        if ($p==='groq') return self::val('DTRMS_GROQ_KEY')!=='' && self::model($p)!=='';
        if ($p==='cloudflare') return self::val('DTRMS_CLOUDFLARE_TOKEN')!=='' && preg_match('/^[a-f0-9]{32}$/iD',self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID')) && strpos(self::model($p),'@cf/')===0;
        if ($p==='cloudflare_image') return self::val('DTRMS_CLOUDFLARE_TOKEN')!=='' && preg_match('/^[a-f0-9]{32}$/iD',self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID'));
        if ($p==='pollinations_image') return preg_match('/^sk_[A-Za-z0-9_.-]+$/D',self::val('DTRMS_POLLINATIONS_IMAGE_KEY'));
        if ($p==='tavily') return self::val('DTRMS_TAVILY_KEY')!=='';
        return false;
    }
    public static function cap($p) {
        $default=$p==='tavily'?100:(in_array($p,['cloudflare_image','pollinations_image'],true)?3:20);
        $name='DTRMS_'.strtoupper($p).'_LIMIT';
        $value=defined($name)?constant($name):(class_exists('DTRMS_Config')?DTRMS_Config::value($name):null);
        return self::resolve_cap($p,$value,$default);
    }
    public static function resolve_cap($p,$value,$default) {
        if($value===null)return $default;
        // Zero is an explicit administrator opt-in to provider-managed limits, not a billing guarantee.
        return max($p==='tavily'?1:0,min(in_array($p,['cloudflare_image','pollinations_image'],true)?200:$default,(int)$value));
    }
    public static function within_cap($used,$cap){return $cap===0||$used<$cap;}
    private static function counter($p,$time=null) {
        return '_dtrms_attempt_'.$p.'_'.gmdate($p==='tavily'?'Ym':'Ymd',$time??time());
    }
    public static function usage($p) {return (int)get_option(self::counter($p),0);}
    public static function reserve($p) {
        global $wpdb;
        $key=self::counter($p);
        add_option($key,'0','','no');
        $cap=self::cap($p);
        $sql="UPDATE {$wpdb->options} SET option_value = CAST(option_value AS UNSIGNED) + 1 WHERE option_name = %s";
        $ok=$wpdb->query($cap===0?$wpdb->prepare($sql,$key):$wpdb->prepare($sql." AND CAST(option_value AS UNSIGNED) < %d",$key,$cap));
        wp_cache_delete($key,'options');
        delete_option(self::counter($p,time()-($p==='tavily'?90:7)*DAY_IN_SECONDS));
        return $ok===1;
    }
    public static function image_reason($enabled,$credentials,$used,$cap) {
        if (!$enabled) return 'disabled';
        if (!$credentials) return 'credentials';
        return self::within_cap($used,$cap)?'ready':'local_cap';
    }
    public static function writing_cooldown_seconds($code) {
        return (int)$code===429?120:((int)$code===503?30:0);
    }
    private static function writing_cooling($p) {
        return in_array($p,['gemini','groq','cloudflare'],true)&&get_transient('dtrms_writing_cooldown_'.$p);
    }
    public static function status() {
        $out=[];
        foreach (['gemini','groq','cloudflare','tavily','cloudflare_image','pollinations_image'] as $p) {
            $configured=self::configured($p);
            $used=self::usage($p);$cap=self::cap($p);
            $out[$p]=['configured'=>(bool)$configured,'ready'=>$configured&&self::within_cap($used,$cap),'used'=>$used,'limit'=>$cap,'period'=>$p==='tavily'?'month':'day'];
            if(in_array($p,['gemini','groq','cloudflare'],true)){
                $out[$p]['model']=self::model($p);
                if(self::writing_cooling($p)){$out[$p]['ready']=false;$out[$p]['cooldown']=true;}
            }
            if(in_array($p,['cloudflare_image','pollinations_image'],true)){
                $credentials=$p==='cloudflare_image'?self::val('DTRMS_CLOUDFLARE_TOKEN')!==''&&preg_match('/^[a-f0-9]{32}$/iD',self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID')):preg_match('/^sk_[A-Za-z0-9_.-]+$/D',self::val('DTRMS_POLLINATIONS_IMAGE_KEY'));
                $out[$p]['reason']=self::image_reason(self::enabled($p),$credentials,$used,$cap);
                if(get_transient('dtrms_image_cooldown_'.$p)){$out[$p]['ready']=false;$out[$p]['cooldown']=true;if($out[$p]['reason']==='ready')$out[$p]['reason']='provider_rate_limit';}
                $out[$p]['resetUtc']=gmdate('Y-m-d\TH:i:s\Z',strtotime('tomorrow 00:00 UTC'));
            }
        }
        return $out;
    }
    public static function http_error($code) {
        $code=(int)$code;
        $messages=[400=>'Request rejected: check the selected model and API configuration.',401=>'Authentication rejected: check the saved API key.',403=>'Access denied: check API permissions, project eligibility and provider account settings.',404=>'Model or resource unavailable: choose a supported model for your project.',429=>'Provider quota or rate limit reached.',503=>'Provider temporarily unavailable.'];
        return new WP_Error(in_array($code,[429,503],true)?'provider_busy':'provider_http','Provider HTTP '.$code.'. '.($messages[$code]??'Provider rejected the request. Check account settings.'));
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
    public static function timeout($p,$test=false) {return $p==='gemini'?25:($test?8:12);}
    public static function gemini_generation($model,$test=false,$structured=false) {
        $config=['maxOutputTokens'=>$test?512:($structured?4096:2048),'temperature'=>$test?0:0.5];
        if ($model==='gemini-3.8-flash') $config['thinkingConfig']=['thinkingLevel'=>'LOW','includeThoughts'=>false];
        if ($structured&&!$test) $config['responseMimeType']='application/json';
        return $config;
    }
    public static function call($p,$system,$prompt,$test=false,$structured=false) {
        if (!$test&&self::writing_cooling($p)) return new WP_Error('provider_busy','Provider is temporarily cooling down after a rate limit. No request sent.');
        if (!self::configured($p)||!self::reserve($p)) return new WP_Error('provider_cap','Provider not available or Studio cap reached. No request sent.');
        $model=self::model($p);
        $headers=['Content-Type'=>'application/json','Accept'=>'application/json'];
        $messages=[['role'=>'system','content'=>$system],['role'=>'user','content'=>$prompt]];
        if ($p==='gemini') {
            $url='https://generativelanguage.googleapis.com/v1beta/models/'.rawurlencode($model).':generateContent';
            $headers['x-goog-api-key']=self::val('DTRMS_GEMINI_KEY');
            $body=['systemInstruction'=>['parts'=>[['text'=>$system]]],'contents'=>[['role'=>'user','parts'=>[['text'=>$prompt]]]],'generationConfig'=>self::gemini_generation($model,false,$structured)];
        } elseif ($p==='groq') {
            $url='https://api.groq.com/openai/v1/chat/completions';
            $headers['Authorization']='Bearer '.self::val('DTRMS_GROQ_KEY');
            $body=['model'=>$model,'messages'=>$messages,'max_completion_tokens'=>$structured?4096:2048,'temperature'=>0.5,'stream'=>false];
            if (strpos($model,'gpt-oss')!==false) $body['reasoning_effort']='low';
        } elseif ($p==='cloudflare') {
            $url='https://api.cloudflare.com/client/v4/accounts/'.self::val('DTRMS_CLOUDFLARE_ACCOUNT_ID').'/ai/run/'.$model;
            $headers['Authorization']='Bearer '.self::val('DTRMS_CLOUDFLARE_TOKEN');
            $body=['messages'=>$messages,'max_tokens'=>$structured?3000:1600,'temperature'=>0.5,'stream'=>false];
        } else return new WP_Error('provider_invalid','Unknown writing provider.');
        if ($test) {
            if ($p==='gemini') $body=['contents'=>[['role'=>'user','parts'=>[['text'=>'Reply with exactly DTR_OK']]]],'generationConfig'=>self::gemini_generation($model,true)];
            elseif ($p==='groq') {$body['max_completion_tokens']=256;$body['temperature']=0;}
            elseif ($p==='cloudflare') {$body['max_tokens']=32;$body['temperature']=0;}
        }
        $res=wp_remote_post($url,['timeout'=>self::timeout($p,$test),'redirection'=>0,'limit_response_size'=>262144,'headers'=>$headers,'body'=>wp_json_encode($body)]);
        if (is_wp_error($res)) return new WP_Error('transport','No response within the '.self::timeout($p,$test).'-second provider network window, or outbound HTTPS failed. The request may have been processed.');
        $code=wp_remote_retrieve_response_code($res);
        $code=(int)$code;
        if ($code!==200) {
            $cooldown=self::writing_cooldown_seconds($code);
            if($cooldown&&!$test) set_transient('dtrms_writing_cooldown_'.$p,1,$cooldown);
            return self::http_error($code);
        }
        if($test&&in_array($p,['gemini','groq','cloudflare'],true)) delete_transient('dtrms_writing_cooldown_'.$p);
        $data=json_decode(wp_remote_retrieve_body($res),true);
        if (!is_array($data)) return new WP_Error('provider_empty','Provider returned an unreadable response.');
        $finish=$p==='gemini'?($data['candidates'][0]['finishReason']??''):($p==='groq'?($data['choices'][0]['finish_reason']??''):'');
        if (in_array($finish,['MAX_TOKENS','length'],true)) return new WP_Error('provider_empty','Provider output was truncated by its token limit.');
        $text='';
        if ($p==='gemini') foreach (($data['candidates'][0]['content']['parts']??[]) as $part) {if (empty($part['thought'])&&is_string($part['text']??null)) $text.=$part['text'];}
        elseif ($p==='groq') $text=$data['choices'][0]['message']['content']??'';
        elseif ($p==='cloudflare') $text=$data['result']['response']??'';
        $text=is_string($text)?trim(wp_check_invalid_utf8(substr($text,0,16000))):'';
        return $text!==''?$text:new WP_Error('provider_empty','No usable advice returned. No automatic retry was made.');
    }
}
