# GA4 and analytics preferences

Application version remains 1.3.1. This implementation does not publish or configure a remote GA4 account.

## Required production setup before publication

1. In the Vercel project, add `VITE_GA_MEASUREMENT_ID=G-8CLEX87EH6` to **Production only**. Vite embeds this public configuration at build time; a later approved production build is required. Do not enable it in Preview/Development. The code also requires a production build and the exact hostname `marikristel.com`.
2. In the GA4 web stream, disable automatic browser-history page views and automatic scroll under Enhanced Measurement. `send_page_view: false` suppresses config pageviews but does not disable history-based measurement by itself.
3. For the exact eight-event contract, disable the other optional Enhanced Measurement features as well (outbound clicks, form interactions, site search, downloads and video interactions), and review any Google tag settings/custom event creation that could add events. Do not add GTM, Ads or another Google tag.
4. Keep Google Signals, advertising personalization and user-provided-data collection disabled. Code also sets Google Signals/ad personalization flags false; all three advertising consent values remain denied.
5. After the explicitly approved production deployment, mark **generate_lead only** as the primary GA4 Key Event. Do not mark clicks, channel links or form-start as confirmed leads. No arbitrary revenue/value is sent.

Remote Vercel environment and GA4 admin settings are not changed by the repository implementation. These are publication prerequisites, not actions performed by a local test.

## Basic Consent Mode v2

Before a choice or after Decline, there is no Google script, no Google request and no event queue. Vercel Web Analytics continues unchanged and independently; the bilingual information panel states this. Only the consent enum is persisted in `mk-analytics-consent-v1`; there are no contact values, timestamps, marketing profiles or IDs in that record.

On explicit Allow (or a previously saved Allow), the tag is added asynchronously once. Its queue starts with `analytics_storage`, `ad_storage`, `ad_user_data`, `ad_personalization` all denied. Only analytics storage is then granted. The loader uses a no-referrer policy. Page context is explicitly sanitized before config/events. No production events are sent from localhost, preview, www, or the retained legacy Vercel hostname, even with stored permission.

Choices survive route/language changes and reloads. Cross-tab storage changes update collection immediately. Blocked storage never grants automatically; an explicit current-tab choice can still be honored, and the next visit asks again if it could not be persisted.

Footer and Home expose Analytics preferences. Withdrawal immediately sets `ga-disable-<Measurement ID>`, stops application events, clears unprocessed queued events and updates consent to denied. Only the integration's own host-only `mk_ga` / `mk_ga_<stream>` cookies are expired where readable; unrelated cookies are untouched. Existing in-flight requests cannot be recalled. Regrant reuses the tag and does not replay pre-consent actions or duplicate the current pageview. Contact values and separate permission to contact the client remain unchanged.

The mobile consent slot reserves banner height so content can scroll above it. The nonmodal panel does not lock scroll or trap focus. Pending consent is hidden during the fullscreen photo viewer and restored after closing. Allow and Decline have equal visual weight.

## Controlled events

| Event | Trigger / explicitly allowed event parameters |
|---|---|
| page_view | Current route after permission, then each actual pathname change; known page title/location/referrer and en/uk. Redirect aliases are ignored. StrictMode/rerenders/search/hash changes do not add views. |
| scroll | One 90% event per tracked view, after actual scroll movement with recent wheel/touch/scroll-key intent; never modal scrolling. `percent_scrolled: 90`, language. |
| portfolio_filter | Actual change only. category: all/portrait/fashion/personal/commercial; language. |
| gallery_open | Once on opening, not next/previous. category: portrait/fashion/personal/commercial; language. |
| contact_cta_click | Approved Contact CTA on Home/Series. source_section: home/series; language. |
| contact_form_start | First pointer/keyboard interaction with a real form control, once per attempt, not initial values or rerenders. language only. A confirmed success resets the attempt marker. |
| contact_channel_click | instagram/telegram/viber/email enum; language. Instagram QR shares instagram. No actual href/contact identifiers. |
| generate_lead | Only after response.ok and result.success === true, with an empty trimmed honeypot. language and existing shoot_type enum only. No validation/error/rate-limit/network/timeout/unconfirmed/honeypot conversion. |

Event payloads are constructed from allowlisted enums plus controlled public page context. Names, contact details, free text, requested date/location, FormData, request/response bodies, IDs, credentials and revenue are never custom analytics parameters. Analytics failures do not change delivery success or navigation.

Example application payload (no contact data):

```json
{"event":"generate_lead","parameters":{"language":"uk","shoot_type":"Portrait","page_location":"https://marikristel.com/uk/contacts","page_title":"Замовити фотосесію в Києві — MK Photography","page_referrer":"https://marikristel.com/uk/home"}}
```

GA4's own standard technical/session events and consented first-party cookie identifiers are separate from custom contact/customer identifiers. No `user_id`, user properties or user-provided contact data are configured.

## URLs, referrers and UTM

Only entries from the existing public metadata map are emitted. Unknown paths become `/404`. Hashes and all unknown queries are dropped. External referrers are reduced to registered referral origins; unknown origins are empty. Same-site referrers must be known public paths, with no query/hash.

UTM uses an intentionally conservative, exact registry in `src/analytics/privacy.ts`. Values must be lowercase hyphenated slugs, at most 48 characters, unique per parameter, and present in the registry. Unknown campaign/content values are discarded, rather than guessing whether an arbitrary string contains personal data. Add future reviewed campaign slugs to that registry explicitly.

Supported keys: utm_source, utm_medium, utm_campaign, utm_content. No gclid, fbclid, email, phone, token or arbitrary query is forwarded. Sanitized initial attribution is held only in memory for the current document; it is not persisted before consent, and it cannot recover a campaign after a reload without UTM in the URL. No navigation URL, canonical or SEO data is rewritten.

Examples:

```
https://marikristel.com/home?utm_source=instagram&utm_medium=social&utm_campaign=portrait-kyiv&utm_content=bio
https://marikristel.com/uk/collections?utm_source=telegram&utm_medium=social&utm_campaign=portfolio&utm_content=post
```

## Verification after an approved publication

Use a clean browser context, inspect Network before choosing (no Google script/collect), Decline, then reopen/Allow. Verify one loader and manual pageviews across SPA/back/forward. Revoke and confirm no subsequent collection, own cookies cleared, and inquiry fields retained. Clear the saved consent before testing first-visit behavior again.

For GA4 Realtime, use a controlled consenting visit only after publication and admin setup. DebugView can be used with Google's debugging tools in an explicitly authorized QA session; debug mode is not enabled by this application. Do not submit real test inquiries. All repository tests use mocked delivery and tags; browser QA intercepts collection so no test events reach the production property. A successful local/intercepted test does not prove account-side reporting or Key Event configuration.

This is an implementation description, not a GDPR/legal-compliance certification.

## Official references

- [Google Basic Consent Mode and updates](https://developers.google.com/tag-platform/security/guides/consent)
- [Manual pageviews / Enhanced Measurement history](https://developers.google.com/analytics/devguides/collection/ga4/views)
- [GA4 configuration/privacy fields](https://developers.google.com/analytics/devguides/collection/ga4/reference/config)
- [Disabling Analytics collection](https://developers.google.com/analytics/devguides/collection/ga4/disable-analytics)
- [Google privacy](https://policies.google.com/privacy)
- [Vercel Analytics privacy](https://vercel.com/docs/analytics/privacy-policy)

## Existing font requests

The original Google Fonts stylesheet/preconnect links have been replaced with local copies of the same DM Sans and Playfair Display resources requested by that stylesheet, including their OFL licenses. This removes pre-consent Google Fonts connections without changing the typography. There are no external Google font requests; external Google privacy links load only if a visitor chooses to open them.

## Real-SDK re-verification after Enhanced Measurement was disabled

The owner confirmed all Enhanced Measurement features were disabled. Fresh-context checks with the real unmodified Google SDK then passed for all eight manual event names, SPA/back-forward pageview counts, one 90% scroll per tested view, safe URL/referrer/UTM handling and no new collection after same-tab or cross-tab withdrawal. All collection/diagnostic requests were intercepted; no test events reached the production property. SDK byte fingerprints and results are stored outside the repository in outputs/ga4.

The recheck exposed a separate cookie-scope issue: destination-only cookie settings were not applied by the current SDK, which created default `_ga` cookies. The integration now also sets its cookie prefix/domain/path globally via `gtag('set')` before initialization. Real-SDK checks confirm host-only `mk_ga` and `mk_ga_<stream>` cookies, and their removal on withdrawal. Unrelated cookies are untouched. Regression tests assert the global cookie settings as well as destination settings. This fix changes no page design, API or event contract.

The earlier Enhanced Measurement blocker is resolved in the tested contexts. Admin settings must stay disabled; changes to account-side collection settings require repeating real-SDK network checks. Vercel Production environment configuration, approved publication and subsequent Realtime/DebugView/Key Event confirmation remain separate steps. No remote settings or deployments were changed by this verification.
