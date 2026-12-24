=== DTR Studio Newsletter Signup ===
Requires at least: 6.4
Requires PHP: 7.4
Stable tag: 0.13.0

This optional companion adds a public Cloudflare Marketing Studio newsletter signup link to your website. Install separately from the original Marketing Studio plugin. In Settings > Studio newsletter paste the exact signup URL, preview the correct business, confirm it and choose placement.

* WooCommerce: show an invitation on a successful order confirmation, including the standard block Additional Information area when it renders the WooCommerce thank-you hook.
* Elementor: add the shortcode [dtr_cloud_newsletter] to your footer.
* Other WordPress themes: shortcode or optional automatic footer (requires wp_footer).

Nothing is inserted into the payment form. There is no automatic subscription, order-data transfer, email prefill, external background request, remote script, cookie, credential or webhook in the companion. The customer enters their email and selects interests voluntarily on Studio, then confirms by email. The signup link is not a credential.

Both placements start disabled. Disable the plugin or clear the link to remove invitations. Clear page caches after changing placement. Test on a staging copy, including mobile, guest order confirmation and your chosen Elementor/Blocks templates. Custom order templates that omit the thank-you hook need a shortcode added manually; exact live template compatibility is not assumed.

Optional campaign reports: enable the separate reporting checkbox in Settings > Studio newsletter. WooCommerce Order Attribution and HPOS must already be enabled. The HTTPS read-only WC REST route requires an authenticated account with view_woocommerce_reports; it returns only exact tag counts for two complete 7- or 30-day periods. No customer data or order values are exposed. This does not install tracking cookies or change WooCommerce attribution/privacy options.

Optional migration: with the original Marketing Studio installed, an authorised site administrator can download their own saved matching-business email draft and image in Settings > Studio newsletter. Import into the current business in Cloudflare Email marketing. No subscriber data, mail credentials, queue approval or recipient history is included.

0.6.0: Optional exact email campaign attribution counts (utm_source=dtrms, utm_medium=email); social counts remain distinct.

0.7.0: Optional paired checkout opt-in for classic and block checkout; signed email-only request after paid order, then double opt-in. No transfer if unchecked, failed or unpaid.

0.13.0: Dedicated read-only legacy withdrawal pairing and secure fresh snapshot retrieval.
0.12.0: Private website-only reporting key and read-only aggregate endpoint without WooCommerce.
0.11.0: Optional delayed homepage invitation, guest-only, dismissible, once per tab with no tracking cookies.
0.10.0: Guided Elementor footer discovery, existing-form hints, editor links and optional automatic post-footer placement without editing templates.
0.9.0: Optional aggregate tagged public page request counts; separate reporting permission, no visitor identifiers or cookies, bounded daily counters and 60-day scheduled cleanup.
0.8.0: Optional My Account and newsletter invitation preferences link, plus [dtr_cloud_preferences] shortcode. An email address is never passed in a URL.
