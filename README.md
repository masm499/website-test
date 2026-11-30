# Business Site Template (Next.js + Docker + Caddy)

Landing page, services page, privacy policy and a spam-protected contact form,
deployed with Docker Compose behind an existing Caddy on an EC2 instance.

**Stack:** Next.js (App Router), React 19, Tailwind 4, TypeScript 5, Node 22,
Cloudflare Turnstile, Nodemailer + Gmail, Docker Compose, Caddy.

## What's in this template

```
.
├── Dockerfile              multi-stage build, non-root, standalone output
├── docker-compose.yml      one service, joins the existing Caddy network
├── .dockerignore
├── next.config.ts          must contain: output: "standalone"
├── .env.example            copy to .env.local (dev) or .env (server)
└── src
    ├── components
    │   ├── header.tsx      responsive, active link, mobile menu
    │   └── footer.tsx      year is hardcoded (see Gotchas)
    └── app
        ├── layout.tsx      renders <Header />, {children}, <Footer />
        ├── page.tsx        landing page
        ├── robots.ts       generates /robots.txt (points to sitemap.xml)
        ├── sitemap.ts      generates /sitemap.xml from static routes
        ├── services
        │   └── page.tsx
        ├── privacy-policy
        │   └── page.tsx
        └── contact-us
            ├── page.tsx
            ├── contact-form.tsx    client component with Turnstile
            └── actions.ts          server action: verify captcha, send email
```

## Environment variables

```
NEXT_PUBLIC_TURNSTILE_SITE_KEY=
TURNSTILE_SECRET_KEY=
GMAIL_USER=
GMAIL_APP_PASSWORD=
# optional, defaults to the address hardcoded in actions.ts
CONTACT_TO_EMAIL=
```

Never commit `.env*`. The site key is public but is baked into the bundle at
build time, so it must be available when the image is built.

## Local development

```bash
npm install
npm i nodemailer && npm i -D @types/nodemailer   # first time only
cp .env.example .env.local                        # fill in values
npm run dev
```

Always run `npm run build` locally before deploying. It catches errors in
seconds instead of minutes on the server.

## Getting the keys

**Cloudflare Turnstile**
1. https://dash.cloudflare.com, then Turnstile, then Add widget.
2. Hostnames: `localhost` plus the production domain (the `www` redirect
   does not need its own entry).
3. Mode: Managed. Copy the site key and secret key.

**Gmail App Password**
1. Turn on 2-Step Verification for the sending account.
2. https://myaccount.google.com/apppasswords, name it, create it.
3. Copy the 16-character code (shown once). Changing the Google password
   revokes it.
4. Not available for Google Workspace accounts.

## Server prerequisites (one time)

- Security group: 80 and 443 open, 22 only from your IP. Do not open 3000.
- Elastic IP attached to the instance.
- Docker installed (`curl -fsSL https://get.docker.com | sudo sh`).
- Caddy running in Docker on the shared network (here: `n8nnet`).
- On small instances, add 2 GB swap so builds do not get killed:

```bash
sudo fallocate -l 2G /swapfile && sudo chmod 600 /swapfile
sudo mkswap /swapfile && sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
```

## First deployment

1. DNS: A records for `example.com` and `www.example.com` point to the instance.
2. Get the code onto the server (git clone, or rsync).
3. Create `.env` in the project folder with the four variables.
4. Build and start:

```bash
docker compose up -d --build
docker compose logs --tail 20 web
```

5. Add to the Caddyfile:

```
example.com {
        reverse_proxy innovative-site:3000
}

www.example.com {
        redir https://example.com{uri} permanent
}
```

6. Validate and reload Caddy:

```bash
docker exec <caddy-container> caddy validate --config /etc/caddy/Caddyfile
docker exec -w /etc/caddy <caddy-container> caddy reload
```

7. Add the domain to the Turnstile widget hostnames.
8. Test the live site and send a test message through the contact form.

## Updating the live site

If `.git` is still on the server:

```bash
cd ~/app && git pull && docker compose up -d --build
```

If you work without a permanent repo (clone and swap):

```bash
cd ~ && git clone <repo-url> app_new
cp app/.env app_new/.env
cd app_new && docker compose build
cd ~/app && docker compose down
cd ~/app_new && docker compose up -d
```

Docker Compose names the stack after the folder, so keep using the new folder
name afterwards instead of renaming it.

## New site checklist

- [ ] Copy this template, then set brand name, colors and copy text
- [ ] Update `header.tsx` links and brand
- [ ] Rewrite landing and services content
- [ ] Update `privacy-policy/page.tsx`: contact email, retention periods,
      cookies section, and have it reviewed legally
- [ ] `actions.ts`: sender name and default recipient address
- [ ] `robots.ts` and `sitemap.ts`: production domain URL and static routes
- [ ] `docker-compose.yml`: `container_name`, network name
- [ ] Caddyfile: new domain blocks use the new container name
- [ ] Footer year and all internal links (`/contact-us` everywhere)
- [ ] New Turnstile widget with the new domain
- [ ] New Gmail App Password if the sending account changes
- [ ] DNS records, then deploy

## Gotchas

- `NEXT_PUBLIC_*` values are inlined at build time, so pass them as build args
  (the compose file already does).
- With Cache Components on, `new Date()` in a prerendered component breaks
  the build. Hardcode the year, or wrap it in an async component that uses
  `"use cache"`.
- `docker compose up` does not return until the build finishes. A slow
  `npm ci` usually means low memory or exhausted CPU credits.
- `docker compose down -v` removes volumes. Do not run it on the n8n stack.
- Two containers cannot share a `container_name`, so stop the old stack
  before starting the new one during a swap.
- Standalone builds expect a `public` folder to exist.

## Useful commands

```bash
docker compose ps
docker compose logs -f web
docker stats --no-stream
free -h
docker network ls
nslookup example.com
curl -I https://www.example.com
```