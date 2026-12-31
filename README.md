# Vercel deployment

This directory is the root of the frontend Git repository. In Vercel, use
project root `.`, Node.js 22.x, install command `npm ci`, build command
`npm run build`, and output directory `dist`. The checked-in `vercel.json`
contains these build settings and the SPA rewrite for React Router.

Set `VITE_API_BASE_URL` in Vercel's environment variables for every environment
that will build or deploy the app (Production, Preview, and Development as
needed). It must be the public Railway API HTTPS origin only, for example
`https://your-api.example.com`, with no path, credentials, query, fragment, or
trailing slash. The build intentionally fails if this value is missing or not
an HTTPS origin; the actual Railway domain must be supplied in Vercel rather
than hardcoded in source.

## Railway backend deployment

The backend is a separate repository rooted at `backend/`. For an existing
legacy Railway service, deploying from that repository root lets Railway read
`railway.json`. Its commands install `requirements.txt`, run
`python manage.py prepare_deployment` before deploy, then run `collectstatic`
and Gunicorn on Railway's `$PORT`. `prepare_deployment` applies committed
Django migrations, runs the idempotent `seed_initial_data` command, and
bootstraps an administrator only when the database has no superuser.

Railway has deprecated `railway.json`; its documented cutoff for existing
services is 2027-01-01, and new services do not use Config as Code. The file
uses Railway's current `RAILPACK` builder and remains suitable for an already
linked legacy service before that cutoff. For an existing service, use
Railway's current Config as Code migration workflow to import its settings
into IaC; review the generated configuration and `railway config plan` before
applying any changes. New services need the equivalent settings in Railway or
IaC. For a new service connected to this standalone backend repository, set
these service commands in Railway:

- Builder: Railpack.
- Build command: `pip install -r requirements.txt`.
- Pre-deploy command: `python manage.py prepare_deployment`.
- Start command: `python manage.py collectstatic --noinput && exec gunicorn config.wsgi:application --bind 0.0.0.0:$PORT --workers 2 --timeout 120`.
- Healthcheck path: `/healthz/`.

Railway provides `$PORT` at runtime. These settings must be reviewed against
the actual linked project before applying changes so existing service names,
variables, and database resources are preserved; it is not safe to guess
those resources from this repository or apply infrastructure changes
automatically.

Configure these Railway variables; never commit their values:

- `DJANGO_DEBUG=false` and a strong, persistent `DJANGO_SECRET_KEY`.
  Generate it once with
  `python -c "from django.core.management.utils import get_random_secret_key; print(get_random_secret_key())"`
  and keep it unchanged across releases.
- `DATABASE_URL` (Railway MySQL reference) or the supported
  Railway `MYSQL*` variables. Use a persistent Railway database service.
- `APPLICATION_CREDENTIALS_ENCRYPTION_KEY`, generated once with
  `python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"`.
  Keep the same key across releases and backups; changing it without a planned
  credential re-encryption makes stored integration credentials unreadable.
- `FRONTEND_URLS`, a comma-separated list of exact HTTPS Vercel origins. These
  origins drive credentialed CORS and CSRF trust.
- `RAILWAY_PUBLIC_DOMAIN` (normally provided by Railway) or
  `DJANGO_ALLOWED_HOSTS`.
- On the first deployment only, set strong
  `DJANGO_SUPERUSER_USERNAME`, `DJANGO_SUPERUSER_EMAIL`, and
  `DJANGO_SUPERUSER_PASSWORD` values. The bootstrap command leaves an existing
  superuser and password unchanged.

For Vercel preview deployments, use a narrowly scoped HTTPS-only
`FRONTEND_ORIGIN_REGEXES` pattern and add the exact preview origin to
`CSRF_TRUSTED_ORIGIN_EXTRA`. Keep `ENABLE_EXTERNAL_APPLICATION_APIS`,
`ENABLE_EVENT_DELIVERY`, and `ENABLE_SYNCHRONIZATION` false until deliberately
enabled.
Production rejects preview regexes that do not start with `^https://`.

Migrations and seed commands do not flush or replace the database. Seeded
application rows are created only when absent, and existing application
configuration is not overwritten. This initializes the baseline records; it
does not copy a local SQLite database or local credentials into Railway.
Keep Railway backups enabled before schema-changing releases. Do not run
`flush`, delete the Railway database service, or replace its `DATABASE_URL`
during redeployment.

Production session cookies require HTTPS. Use custom frontend/API domains
under the same registrable domain for reliable session authentication; direct
Vercel and Railway generated domains are cross-site and may be blocked by
third-party-cookie restrictions even with credentialed CORS enabled.

For local development, leave `VITE_API_BASE_URL` empty so Vite proxies `/api`
to `http://127.0.0.1:8001`. Do not use this local proxy as the production API
configuration.
