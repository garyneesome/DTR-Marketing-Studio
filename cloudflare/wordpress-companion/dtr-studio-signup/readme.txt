=== DTR Studio Newsletter Signup ===
Requires at least: 6.4
Requires PHP: 7.4
Stable tag: 0.1.0

This optional companion adds a public Cloudflare Marketing Studio newsletter signup link to your website. Install separately from the original Marketing Studio plugin. In Settings > Studio newsletter paste the exact signup URL, preview the correct business, confirm it and choose placement.

* WooCommerce: show an invitation on a successful order confirmation, including the standard block Additional Information area when it renders the WooCommerce thank-you hook.
* Elementor: add the shortcode [dtr_cloud_newsletter] to your footer.
* Other WordPress themes: shortcode or optional automatic footer (requires wp_footer).

Nothing is inserted into the payment form. There is no automatic subscription, order-data transfer, email prefill, external background request, remote script, cookie, credential or webhook in the companion. The customer enters their email and selects interests voluntarily on Studio, then confirms by email. The signup link is not a credential.

Both placements start disabled. Disable the plugin or clear the link to remove invitations. Clear page caches after changing placement. Test on a staging copy, including mobile, guest order confirmation and your chosen Elementor/Blocks templates. Custom order templates that omit the thank-you hook need a shortcode added manually; exact live template compatibility is not assumed.
