# Abhay Sinha — Game Developer Portfolio

A responsive black-and-red portfolio website built on the existing Abhay Sinha portfolio foundation. The original visual identity, page structure, frontend/backend architecture, admin dashboard, authentication, media upload flow, contact form and JSON persistence are retained and incrementally polished.

## Portfolio structure

1. **Hero** — portfolio identity and direct navigation to the work.
2. **About** — introduction and development interests.
3. **Technical Skills** — Unreal Engine 5, C++ and Visual Studio 2022.
4. **Combat Design Context** — traditional parry explanation and familiar game examples.
5. **My Approach** — the Offensive Parry design philosophy.
6. **Comparison & Industry References** — traditional defensive parry compared with attack-based parry concepts, including Metal Gear Rising: Revengeance as a relevant comparison rather than an originality claim.
7. **RhythmParry** — the original focused prototype, enemy-first gameplay rule, success/failure scenarios, rules table, dedicated video showcase and all six documented development limitations.
8. **OffensiveParry** — the expanded evolution of RhythmParry, including:
   - PlayerCharacter hack-and-slash combat and Soulsborne-inspired EnemyBoss combat.
   - The actual Offensive Parry gameplay sequence and unsuccessful timing conditions.
   - Counter Break as a separate emergency counterattack.
   - Phase 2 posture accumulation, Posture Break and contextual takedowns.
   - Front/back takedowns, stealth attack, Final Stun and lethal Deathblow.
   - Grab, struggle, squeeze and final slam interactions.
   - Two-phase boss encounter and custom C++ AI Controller.
   - Cinematic Clash, lock-on/camera, health/damage, animation-driven hit detection and configured combat feedback.
   - Modular C++ component architecture.
   - A separate gameplay video showcase.
9. **Contact** — contact form and GitHub/project repository links.

## Existing functionality retained

- Responsive navigation and the existing black/red visual identity.
- Node.js / Express backend.
- Admin authentication with session-scoped token storage in the browser.
- Project-selectable media uploads for RhythmParry and OffensiveParry.
- Project-entry management in the admin dashboard.
- Contact form with server-side validation, rate limiting and a honeypot field.
- Admin inbox with read/unread and delete actions.
- JSON-file persistence for local development.

## Run locally

1. Install Node.js 18 or later.
2. Copy `.env.example` to `.env`.
3. Set a strong unique `JWT_SECRET` and change `ADMIN_PASSWORD`.
4. In this folder, run:
   ```bash
   npm install
   npm start
   ```
5. Open `http://localhost:3000`.

## Admin dashboard

Choose **ADMIN LOGIN** in the footer. The username is `ADMIN_USERNAME` (default `admin`) and the password is the value configured as `ADMIN_PASSWORD` in `.env`.

In **Media Upload**, select the destination showcase (RhythmParry or OffensiveParry) before uploading. MP4, WebM and QuickTime videos are accepted, along with supported image formats. A newly uploaded video replaces the current featured video for the selected project; it does not create a multi-video gallery. Uploaded files remain in `/uploads`.

## Before public deployment

- Upload the final RhythmParry and OffensiveParry gameplay videos through the admin dashboard.
- Verify the direct GitHub repository URLs and ensure both repositories are public.
- Review the downloadable resume and replace the project links with direct repository URLs before applying.
- Configure a strong unique `JWT_SECRET`, a strong admin password and HTTPS. Never deploy the development defaults.
- Replace JSON-file persistence with a production database before using multiple application instances.
- Store gameplay videos in durable object storage or a hosting plan with persistent storage; do not rely on an ephemeral application filesystem.
- Confirm the hosting provider accepts the expected video upload size; the local 20 GB limit does not override provider or reverse-proxy limits.
- Add a privacy notice and configure retention/backups for contact submissions.
- Configure the hosting provider and domain DNS. Public deployment cannot be completed from the local project alone; it requires an account and deployment access controlled by the site owner.


## Independent gameplay showcase behaviour

RhythmParry and OffensiveParry have separate persisted video settings (`rhythmParryVideo` and `offensiveParryVideo`). Uploads are assigned using the project selector in Admin → Media Upload. A showcase displays either its placeholder or its video, never both; the player is only revealed after valid media metadata loads. Missing or unreadable media returns that showcase to its placeholder. The server does not guess a project's identity from the newest uploaded file.

## Project content coverage

The OffensiveParry page includes expanded implementation notes for Offensive Parry resolution, Counter Break, posture recovery and break, contextual takedowns, stealth eligibility, Final Stun/Deathblow, grab/struggle, weighted AI attack selection, Phase 2 behaviour, cinematic clash orchestration, lock-on camera thresholds, animation-driven swept hit detection and component responsibilities. RhythmParry remains explicitly presented as the original focused prototype, including its six documented development limitations; its features are not conflated with the expanded OffensiveParry systems.


### Large gameplay video uploads

The admin media uploader accepts files up to **20 GB per file** by default (`MAX_UPLOAD_MB=20480`). If you already have an older `.env` file containing a smaller `MAX_UPLOAD_MB` value (for example `300` or `2048`), that existing value overrides the default. Change that line to `MAX_UPLOAD_MB=20480`, save `.env`, and fully restart the Node.js server. Do not create a second duplicate `MAX_UPLOAD_MB` line. Ensure the computer has enough free disk space. The upload limit is enforced by the local Express/Multer server; hosting providers or reverse proxies may impose their own limits after deployment.


## Render deployment notes

This app is a Node/Express web service, not a static site. Configure Render with build command `npm install` and start command `npm start`. Set `NODE_ENV=production`, a unique `JWT_SECRET` (at least 32 characters), a strong `ADMIN_PASSWORD` (at least 16 characters), and `PORTFOLIO_DATA_DIR=/var/data` in the service environment. Attach a persistent disk mounted at `/var/data`; the app stores its JSON data and uploaded media under that directory. Do not upload `.env` or commit secrets. The 20 GB application upload setting does not override Render, browser, proxy, or plan limits; verify the actual plan's request-size limits before relying on large direct uploads.
