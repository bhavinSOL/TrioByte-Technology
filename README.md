# TrioByte Technology

React, TypeScript, Tailwind and Vite with a Vercel form API. Both forms require Cloudflare Turnstile verification on the server.

## Setup and deployment

For local development, copy `.env.development.example` to `.env.development.local`, then run `npm run dev`. Open the localhost URL printed by Vite. Restart the server after changing environment values. The local template uses Cloudflare's official always-pass test widget; it is not bot protection. Vite now runs the form API locally as well. Add EmailJS/Google credentials to that ignored file to send or store real submissions; no fake success is returned when those settings are missing. For actual CAPTCHA testing, use a separate real widget registered for localhost and turn off `TURNSTILE_LOCAL_TEST_MODE`.

The development API accepts only loopback requests. Test secrets are rejected outside explicit local development mode. Production builds do not load `.env.development.local`; configure real production keys separately. See [Cloudflare test keys](https://developers.cloudflare.com/turnstile/troubleshooting/testing/).

1. Run `npm ci`. Use Node 22 or newer. `npm run dev` starts the frontend and local form API. Production deployments require the Vercel function; a static-only host cannot process forms.
2. Create a Cloudflare Turnstile Managed widget for your hostnames. Set `VITE_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in Vercel using `.env.example`. Set `TURNSTILE_ALLOWED_HOSTNAMES` to exact comma-separated names (without scheme/path). Configure preview hosts separately. For local development use localhost and documented test keys; never use test secrets in production. Rebuild after changing a `VITE_` variable.
3. Set the four `EMAILJS_` variables. Enable non-browser API requests and private-key authorization; disable public browser sends for this service/account or migrate to a new private-key-only service. The old public configuration has already shipped; removing it from source cannot stop direct calls to the old service. Preserve template parameters `from_name`, `from_email`, `company`, `message`, and `to_name`.
4. Replace the Google Apps Script with `google-apps-script/Code.gs`. Set Script Properties: `FORM_SECRET` (a long random secret), `SPREADSHEET_ID`, `SHEET_NAME` (defaults to `Applications`) and `RESUME_FOLDER_ID`. Use a new empty sheet with the supplied column order. Restrict sheet/folder access to hiring staff; do not make resumes public.
5. Deploy the script as the owner, accessible to web requests. Set its URL as `GOOGLE_SHEET_URL` and the same secret as `GOOGLE_SHEET_SECRET` in Vercel. Update or disable ALL older Apps Script deployments that accepted unauthenticated submissions, including the URL previously embedded in the frontend, to close that CAPTCHA bypass.
6. Deploy to Vercel. The handler rejects missing secrets; forms intentionally remain unavailable until configured.

## Submission behavior

- Turnstile validates token, action and explicit hostname allowlist before external side effects. Expired/failed attempts require fresh verification. A honeypot adds a spam signal. CAPTCHA reduces abuse; use Vercel Firewall rate limiting on `/api/submit` for additional quota protection.
- Client/server field validation and server upload size, extension, MIME and signature checks are included. These checks do not scan for malware; treat resumes as untrusted files.
- Resume limit is 2 MB so Base64 JSON fits within default Vercel request limits.
- Applications succeed only after confirmed sheet/file storage. Email notification failure after storage does not encourage a duplicate submission; monitor function logs. Sheet hashes deduplicate identical retries. Contact succeeds only after EmailJS accepts the request; acceptance does not guarantee inbox delivery.
- Logs omit applicant data and secrets. Sheets values are escaped to prevent formula execution.
- Supabase remains an unused optional scaffold, initialized only via `getSupabaseClient()`.

## Checks

`npm run build`, `npm run lint`, `npx tsc -p tsconfig.app.json --noEmit`, `npm test`.
Mocked API checks do not prove live provider integration. Submit both forms on a configured deployment before publishing. Have the business owner confirm the phone number, privacy text, recruitment retention and staff access.

References: [Turnstile validation](https://developers.cloudflare.com/turnstile/get-started/server-side-validation/), [EmailJS REST API](https://www.emailjs.com/docs/rest-api/send/), [Vercel limits](https://vercel.com/docs/functions/limitations).
