# Sauti ya Wananchi

**What they said. On the record.**

Sauti ya Wananchi is a lightweight, secure public archive of statements by Kenyan political leaders from the Gen Z led protests of June 2024 to today. Every record carries a plain text summary, speaker, political affiliation, location, date, source link and uploaded media. Records are sealed into a tamper evident hash chain and can never be edited or deleted through the application.

The archive is independent and nonpartisan. It is not affiliated with any political party or state office.

## What is in the archive

The seed archive contains 11 sourced records dated 20 June 2024 through 23 December 2026, covering six speakers and six affiliations: United Democratic Alliance, Orange Democratic Movement, Wiper Patriotic Front, Jubilee Party, Democracy for the Citizens Party and Linda Mwananchi Movement.

Each entry quotes a published report linked in its source field. The included images are **archive made quote cards**, and the included WebM clip is an **archive made motion card**. They are visual presentations of the reported quote, not original broadcast footage. The seed data lives in `seed/records.js`, and its media lives in `seed/media/`.

## Quick start

Requirements: Node.js 24 or newer (minimum 22.13 for `node:sqlite`) and npm.

1. Install dependencies:

   ```sh
   npm install
   ```

2. Create your private configuration:

   ```sh
   cp env.example .env
   ```

   Edit `.env` and replace both placeholder secrets with long random values. `ADMIN_KEY` must be at least 16 characters and `APP_SECRET` must be at least 32 characters. Use your password manager or another trusted random generator to create them.

   `.env` is ignored by git. Never commit it or share the access key.

3. Seed the archive on first run:

   ```sh
   npm run seed
   ```

   Seeding only runs on an empty archive. If records already exist, the script stops without touching the ledger.

4. Start the server:

   ```sh
   npm start
   ```

5. Open `http://localhost:3000`.

For HTTPS deployments, terminate TLS in front of the app, bind `HOST=127.0.0.1`, set `SECURE_COOKIES=true`, and keep `data/` outside any public web root.

## Scripts

* `npm start` runs the server with `node server.js`.
* `npm run dev` runs the server with Node watch mode.
* `npm run seed` validates and seals the sourced seed records into an empty archive.
* `npm test` runs the security and behaviour test suite.

## Using the archive

The public page lets anyone browse, search and filter the ledger without signing in.

* Search matches summaries, speakers, affiliations and locations.
* Filters narrow by media type, political affiliation and sort order.
* Selecting a card opens the full record with its media, source link and current seal status.
* **Verify the whole archive** recomputes the hash chain and checks every stored media file and video poster against its stored SHA256 fingerprint.

### Adding a statement

Choose **Add a statement**, enter the `ADMIN_KEY` from the server's `.env`, complete the form, upload evidence, tick the attestation box and publish. The submission is checked, stored and sealed in one step. There is no edit or delete control afterwards.

Upload limits:

* **Video:** one MP4 or WebM file, up to 80 MB.
* **Images:** one to four JPEG, PNG or WebP files, up to 8 MB each.
* A record holds either one video or up to four images, never both.
* The request ceiling is 84 MiB.

File names and declared MIME types are not trusted. The server identifies the real format from the file signature and rejects SVG, HTML, scripts, GIF and disguised files.

## Security model

Sauti ya Wananchi is built so that public access is open but the record cannot be quietly rewritten.

### Append only ledger

* Statements and media metadata live in SQLite tables with triggers that abort every `UPDATE` and `DELETE`.
* The application exposes only create, read and verify operations for records. There is no edit or delete route.
* Each record stores the previous record hash and its own HMAC SHA256 seal over the canonical statement and media metadata. The chain begins from a fixed genesis value.
* Each stored file has its own SHA256 and byte size recorded inside the sealed chain. Seeded video posters are sealed in the same way.
* Reordering, removing or rewriting database rows breaks the chain. Replacing, truncating or altering a stored file breaks its file check, and the media route refuses to serve it with an integrity error.
* Full verification recomputes the chain and hashes every stored media file and poster. Opening a single record checks its seal against the chain.

### Text and link sanitisation

* Text fields are normalised with NFKC, stripped of control characters and invisible bidirectional marks, stripped of script and style blocks and markup tags, then whitespace collapsed.
* Length limits are enforced on both the browser and the server.
* All dynamic content is rendered with DOM text nodes, never raw HTML.
* Source links accept only plain `http` and `https` addresses, reject embedded login details and script characters, and are opened with `noopener noreferrer nofollow`.
* Party affiliations come from a server side allowlist. Free text affiliation names are sanitised like every other text field.

### Upload defence

* Uploads are parsed as a stream with strict part, field, file count and byte ceilings.
* Files are written to private temporary files and only moved into `data/uploads` after validation.
* Storage names are random hexadecimal names. Uploaded files live outside `public` and are never served as static assets.
* Media is served only through controlled API routes with Range support, byte range validation, `nosniff`, a sandboxed Content Security Policy and same origin resource policy.
* A mismatched file signature, disallowed type, oversized body, unexpected form field or missing attestation is rejected. Failed submissions leave no stored files behind.

### Access and request controls

* The upload desk requires the admin key. Comparison is constant time over fixed length digests.
* A successful sign in issues an HttpOnly, SameSite Strict session cookie with an eight hour lifetime and a random CSRF token held in server memory.
* Every mutation requires the matching CSRF header and a same origin request check.
* Login, upload, listing, integrity and media routes are rate limited.
* The page sends a strict Content Security Policy, frame denial, referrer policy, permissions policy and nosniff headers. There are no third party scripts, fonts, trackers or analytics.

## API overview

* `GET /api/statements` lists records. Query parameters: `q`, `party`, `type`, `sort`, `limit`, `offset`.
* `GET /api/statements/:id` returns one record with its current seal check.
* `POST /api/statements` publishes a multipart record. Requires session cookie, CSRF header and `attest=yes`.
* `GET /api/media/:id` serves verified media with Range support.
* `GET /api/media/:id/poster` serves a verified video poster when one exists.
* `GET /api/integrity` verifies the chain and every stored file.
* `GET /api/session`, `POST /api/session` and `DELETE /api/session` inspect, create and end an upload desk session.

Multipart fields: `summary`, `speaker`, `party`, optional `partyOther`, `location`, `saidOn`, optional `sourceUrl`, `attest`, and one or more `media` files.

## Data and backups

Runtime data is stored in `data/`, which is ignored by git:

* `data/sauti.db` holds the statements and media metadata.
* `data/uploads/` holds stored media and sealed posters, with random file names.
* `data/tmp/` holds private temporary upload files during parsing.

Back up `data/`, `.env` and your `APP_SECRET` together. `APP_SECRET` is required to verify existing seals, so rotating it will make old records fail their seal checks. Deleting `data/` and running `npm run seed` again creates a fresh seeded archive with new IDs and seals.

## Project layout

* `server.js` starts the application.
* `src/config.js` loads `.env` and validates configuration.
* `src/security.js` holds sanitisation, validation, media signature detection, party definitions and rate limiting.
* `src/db.js` owns the SQLite schema, append only triggers, hash chain and queries.
* `src/uploads.js` streams multipart uploads into private temporary files and checks file integrity.
* `src/app.js` is the HTTP server, routing, sessions, CSRF checks, media serving and security headers.
* `src/seed.js` validates and inserts the sourced seed records.
* `seed/records.js` and `seed/media/` hold the sourced seed data and archive made visuals.
* `public/` holds the static frontend, bundled fonts and styles.
* `tests/security.test.js` covers sanitisation, uploads, auth, rate limits, integrity and tamper detection.

Fonts bundled in `public/fonts/` are Fraunces and Manrope under the SIL Open Font License; see `public/fonts/OFL.txt`.
