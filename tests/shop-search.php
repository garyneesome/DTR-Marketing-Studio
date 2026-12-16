<?php
define('ABSPATH',__DIR__);
function wc_get_product_id_by_sku($sku){return ['PARENT'=>10,'VAR-RED'=>11,'DENIED'=>20][$sku]??0;}
function get_post_type($id){return [10=>'product',11=>'product_variation',20=>'product'][$id]??false;}
function wp_get_post_parent_id($id){return $id===11?10:0;}
function current_user_can($cap,$id){return $cap==='edit_post'&&$id===10;}
require __DIR__.'/../includes/shop.php';
function verify($ok,$message){if(!$ok){fwrite(STDERR,$message.PHP_EOL);exit(1);}}
$base=['post_type'=>'product','post_status'=>['publish'],'tax_query'=>[['taxonomy'=>'product_cat','terms'=>[55]]]];
verify(DTRMS_Shop::search_args($base,'hoodie')===$base+['s'=>'hoodie'],'Name search changed');
verify(DTRMS_Shop::search_args($base,'SKU: PARENT')===$base+['post__in'=>[10]],'Exact SKU not found');
verify(DTRMS_Shop::search_args($base,'sku:VAR-RED')===$base+['post__in'=>[10]],'Variation SKU did not select parent');
foreach(['sku:DENIED','sku:missing','sku:'] as $q)verify(DTRMS_Shop::search_args($base,$q)===$base+['post__in'=>[0]],'Missing or inaccessible SKU widened query');
echo "Shop SKU search and catalogue filter fixtures passed\n";
