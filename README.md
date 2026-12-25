# Sauti ya Wananchi

**What they said. On the record.**

Sauti ya Wananchi is a lightweight, secure public archive of statements by Kenyan political leaders from the Gen Z led protests of June 2024 to today. Every record carries a plain text summary, speaker, political affiliation, location, date, source link and uploaded media. Records are sealed into a tamper evident hash chain and can never be edited or deleted through the application.

The archive is independent and nonpartisan. It is not affiliated with any political party or state office. The project is open source under the MIT License and welcomes issues and contributions on GitHub.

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

   Edit `.env` and set `APP_SECRET` to a long random value of at least 32 characters. The upload desk is open to the public.

   `.env` is ignored by git. Never commit it or share `APP_SECRET`.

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

For HTTPS deployments, terminate TLS in front of the app, bind `HOST=127.0.0.1`, set `ENABLE_HSTS=true` only when HTTPS is live, and keep `data/` outside any public web root.

## Scripts

* `npm start` runs the server with `node server.js`.
* `npm run dev` runs the server with Node watch mode.
* `npm run seed` validates and seals the sourced seed records into an empty archive.
* `npm run db:migrate:deploy` applies checked-in Prisma migrations to the configured PostgreSQL database.
* `npm run db:import-sqlite` imports the local SQLite archive into an empty PostgreSQL database and copies its media to private Vercel Blob storage.
* `npm run db:import-sqlite:reseal` imports into an empty database while creating a new HMAC chain with the configured `APP_SECRET`. Use it only when the original signing secret cannot be recovered; this changes every statement seal and is not a preservation of the original chain.
* `npm test` runs the security and behaviour test suite.

## Vercel database setup

Local development continues to use SQLite unless `DATABASE_URL` is set. Vercel deployments use Prisma Postgres and private Vercel Blob storage; public file URLs are never exposed, so archived media stays inaccessible through the application.

Configure these Vercel production environment variables:

* `DATABASE_URL` for application connections to Prisma Postgres.
* `PRISMA_DATABASE_URL` for direct Prisma schema migrations.
* `BLOB_READ_WRITE_TOKEN` from a Blob store connected to this Vercel project.
* `APP_SECRET`, set to the same value used by the existing local archive when importing its sealed records. Do not rotate it after import.

Migrations are explicit; application startup does not automatically seed or migrate the database. For the approved SQLite import, keep the local `data/` directory and add the production `DATABASE_URL`, `PRISMA_DATABASE_URL`, and `BLOB_READ_WRITE_TOKEN` to your ignored local `.env` without sharing or committing their values. Ensure the local `APP_SECRET` exactly matches the value configured in Vercel. Then run:

```sh
npm run db:migrate:deploy
npm run db:import-sqlite
```

The standard import verifies the source HMAC chain and every media file, refuses a non-empty PostgreSQL archive, preserves record IDs and seals, and uploads media privately. Blob requests retry transient network failures with bounded backoff, and the import verifies objects from earlier partial attempts before continuing. Mismatched existing objects cause it to stop. Keep the SQLite archive as a backup until the deployed PostgreSQL archive has passed `/api/integrity`.

If the original `APP_SECRET` cannot be recovered, do not use the standard import. The explicit `npm run db:import-sqlite:reseal` command preserves statement fields and media but generates new seals with the current `APP_SECRET`. Original seals cannot be validated or preserved in this mode; keep the SQLite archive unchanged as the historical source.

`vercel env run` does not provide Vercel Secret values to local commands. Retrieve any required production connection values through the Vercel/Prisma dashboard and place them only in the ignored local `.env`; never paste them into chat or commit them.

## Using the archive

The public page lets anyone browse, search and filter the ledger without signing in.

* Search matches summaries, speakers, affiliations and locations.
* Political affiliation selectors are searchable comboboxes. Type a party name, abbreviation, registration code or known alias to narrow the list. Filters narrow by media type, affiliation and sort order.
* The affiliation register follows the Office of the Registrar of Political Parties (ORPP) register as at 30 November 2026, checked on 25 December 2026: 110 fully registered parties and 34 provisionally registered parties. The archive also includes the Linda Mwananchi Movement, Independent and Other affiliation for a total of 147 selectable affiliations. Affiliation selectors list each affiliation by party name only.
* Legacy records keep their original stored affiliation values. Known names such as `Linda Mwananchi Movement`, `Linda Mwananchi Movement (LMM)`, `UDM` and `Wiper Democratic Movement` map to their canonical affiliation for filtering and archive statistics while remaining readable in the ledger.
* Records are ordered by the time they were added to the archive. **Newest added first** is the default, and the featured card shows the latest added record rather than the record with the latest date said. Switch to **Oldest added first** to reverse the order.
* Selecting a public card opens the full record with its media, source link and current seal status.
* Every record has a **Share record** action. It uses the Web Share API where available and otherwise copies a direct link of the form `?statement=<record-id>` to the clipboard. Opening that link loads the record directly, and closing the record clears the query parameter.
* Shared links include server-rendered Open Graph and Twitter preview metadata. A record preview shows the speaker, affiliation and summary, and uses the record's first evidence image or video poster. Home links, videos without posters and missing or archived records use the branded `public/og-default.jpg` fallback image.
* **Verify the whole archive** recomputes the hash chain and checks every stored media file and video poster against its stored SHA256 fingerprint.

### Adding a statement

Choose **Add a statement** to open the public upload desk. No access key or account is needed. Complete the form, upload evidence, tick the attestation box and publish. The submission is checked, stored and sealed in one step. There is no edit or delete control afterwards.

Public submission rules:

* **Same origin.** The browser request must come from the archive itself.
* **One copy per network.** The same exact statement and evidence cannot be published twice from the same network connection. A different statement from the same network is still allowed. The rule is enforced inside the same database transaction as the insert, so simultaneous duplicate requests cannot both succeed.
* **Rate limited.** The upload desk allows a bounded number of submissions per network per hour. The default is 30 and is configurable with `UPLOAD_LIMIT_PER_HOUR`.
* **Attestation required.** The submitter confirms the statement is accurate to the best of their knowledge and that they may share the evidence.

Upload limits:

* **Video:** one MP4 or WebM file, up to 80 MB by default.
* **Images:** one to four JPEG, PNG or WebP files, up to 8 MB each by default.
* A record holds either one video or up to four images, never both.
* The request ceiling is 84 MiB by default.
* Limits can be changed with `MAX_VIDEO_MB`, `MAX_IMAGE_MB` and `MAX_REQUEST_MB`. The browser reads the active limits from `/api/config` and displays them in the upload desk.

File names and declared MIME types are not trusted. The server identifies the real format from the file signature and rejects SVG, HTML, scripts, GIF and disguised files.

## Security model

Sauti ya Wananchi is built so that public access is open but the record cannot be quietly rewritten.

### Append only ledger

* Statements, media metadata and submission guard records live in SQLite locally and PostgreSQL on Vercel. Both schemas reject `UPDATE` and `DELETE` operations on the append-only ledger tables.
* The application exposes only create, read and verify operations for records. There is no edit or delete route.
* Each record stores the previous record hash and its own HMAC SHA256 seal over the canonical statement and media metadata. The chain begins from a fixed genesis value.
* Each stored file has its own SHA256 and byte size recorded inside the sealed chain. Seeded video posters are sealed in the same way.
* Reordering, removing or rewriting database rows breaks the chain. Replacing, truncating or altering a stored file breaks its file check, and the media route refuses to serve it with an integrity error.
* Full verification recomputes the chain and hashes every stored media file and poster. Opening a single record checks its seal against the chain.

### Public submissions and duplicate refusal

* No shared secret or session is required to submit a statement.
* Mutating requests are checked for same origin using the `Origin` header or `Sec` fetch metadata where present.
* Upload routes are rate limited per client address.
* For each accepted submission the server stores a keyed HMAC hash of the client address and a content fingerprint built from the sanitised fields and media hashes. Raw IP addresses are never stored.
* The guard row is written in the same transaction as the statement. If the same hashed address and content fingerprint already exist, the submission is refused with HTTP 409 and any uploaded files are removed.
* The guard table is append only as well, so duplicate guards cannot be quietly cleared through the application.
* When `TRUST_PROXY=true`, client addresses are read from the `X` real address or forwarded address headers set by a trusted proxy. When it is false, those headers are ignored and the socket address is used. Never enable proxy trust when clients connect to the app directly.

### Text and link sanitisation

* Text fields are normalised with NFKC, stripped of control characters and invisible bidirectional marks, stripped of script and style blocks and markup tags, then whitespace collapsed.
* Length limits are enforced on both the browser and the server.
* All dynamic content is rendered with DOM text nodes, never raw HTML.
* Source links accept only plain `http` and `https` addresses, reject embedded login details and script characters, and are opened with `noopener noreferrer nofollow`.
* Party affiliations must be one of the affiliations in the official register served by `/api/config`. The register is maintained in `src/parties.js`. Free text affiliation names are accepted only for `other` and are sanitised like every other text field.

### Upload defence

* Uploads are parsed as a stream with strict part, field, file count and byte ceilings.
* Files are written to private temporary files and only moved into `data/uploads` after validation.
* Storage names are random hexadecimal names. Uploaded files live outside `public` and are never served as static assets.
* Media is served only through controlled API routes with Range support, byte range validation, `nosniff`, a sandboxed Content Security Policy and same origin resource policy.
* A mismatched file signature, disallowed type, oversized body, unexpected form field or missing attestation is rejected. Failed submissions leave no stored files behind.

### Request and privacy controls

* Listing, upload, integrity and media routes are rate limited.
* The page sends a strict Content Security Policy, frame denial, referrer policy, permissions policy and `nosniff` headers. There are no third party scripts, fonts, trackers or analytics.
* Client addresses used for rate limits and duplicate checks are kept in memory for rate limits and stored only as keyed HMAC hashes for duplicate guards.

## Open source and contributing

This project is open source under the [MIT License](LICENSE). Contributions of code, tests, documentation, accessibility fixes and sourced statements are welcome.

* Read [CONTRIBUTING.md](CONTRIBUTING.md) for setup, style and pull request guidance.
* Read [SECURITY.md](SECURITY.md) to report a vulnerability privately.
* Read [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md) for community expectations.
* Use the GitHub issue templates in `.github/ISSUE_TEMPLATE/` for bug reports and feature requests.
* Continuous integration runs `npm test` on pushes and pull requests through `.github/workflows/ci.yml`.

Set `GITHUB_REPO_URL` in `.env` or the deployment environment to your repository address, for example `https://github.com/yourorg/sauti`. When it is set, the footer shows links to the source code, the issue tracker and the contributing guide. When it is empty, those links stay hidden and a short setup note is shown instead.

## API overview

* `GET /api/config` returns public site configuration: repository links, active upload limits, the affiliation register metadata (`partyRegister`) and all searchable affiliations (`parties`), including status and registration date where available.
* `GET /api/statements` lists records. Query parameters: `q`, `party`, `type`, `sort`, `limit`, `offset`. `sort=newest` (default) orders by archive addition time, and `sort=oldest` reverses it. `party` accepts any affiliation slug from the register; legacy affiliation names stored under `other` are matched to their canonical affiliation. `stats.parties` counts distinct canonical affiliations.
* `GET /api/statements/:id` returns one public record with its current seal check.
* `POST /api/statements` publishes a multipart record. No session is needed; send `attest=yes`. Duplicate content from the same network returns 409.
* `GET /api/media/:id` serves verified media with Range support.
* `GET /api/media/:id/poster` serves a verified video poster when one exists.
* `GET /api/integrity` verifies the chain and every stored file.

Multipart fields: `summary`, `speaker`, `party`, optional `partyOther`, `location`, `saidOn`, optional `sourceUrl`, `attest`, and one or more `media` files.

## Data and backups

Runtime data is stored in `data/`, which is ignored by git:

* `data/sauti.db` holds the local SQLite statements, media metadata and hashed submission guards.
* `data/uploads/` holds local media and sealed posters, with random file names. Vercel media is stored privately in Blob.
* `data/tmp/` holds private temporary upload files during parsing.

Back up the local `data/` directory, `.env`, and `APP_SECRET` together. PostgreSQL data and private Blob objects require backups through their providers. `APP_SECRET` is required to verify existing seals and submission guard hashes, so rotating it will make old records fail their seal checks. Deleting local `data/` and running `npm run seed` again creates a fresh seeded archive with new IDs and seals.

## Configuration reference

* `HOST` and `PORT` set the local listening address and port.
* `APP_SECRET` is the signing secret for record seals and hashed client addresses. Minimum 32 characters.
* `DATABASE_URL` enables Prisma Postgres instead of local SQLite.
* `PRISMA_DATABASE_URL` is the direct connection used by Prisma migrations.
* `BLOB_READ_WRITE_TOKEN` enables private Vercel Blob storage for media.
* `DATA_DIR` selects the local database and upload directory. On Vercel, temporary files are always placed under writable `/tmp`; durable records and media live in PostgreSQL and private Blob storage.
* `UPLOAD_LIMIT_PER_HOUR` caps submissions per client address per hour.
* `MAX_VIDEO_MB`, `MAX_IMAGE_MB` and `MAX_REQUEST_MB` set upload byte ceilings.
* `TRUST_PROXY` enables reading the client address from trusted proxy headers.
* `ENABLE_HSTS` sends HSTS headers when the site is served over HTTPS.
* `AUTO_SEED` seeds an empty archive at startup when explicitly enabled. It is off by default.
* `GITHUB_REPO_URL` sets repository links for issues and contributions in the footer.

## Project layout

* `server.js` starts the local Node server.
* `src/config.js` loads `.env` and validates configuration.
* `src/parties.js` holds the official affiliation register, status metadata and canonical legacy-name mapping.
* `src/security.js` holds sanitisation, validation, media signature detection and rate limiting, and validates affiliations against the register.
* `src/db.js` selects the local SQLite or Prisma Postgres repository.
* `src/dbPrisma.js` implements the PostgreSQL ledger and transactional queries.
* `src/ledger.js` owns the shared HMAC/hash-chain serialization.
* `src/mediaStorage.js` stores local media or private Vercel Blob objects.
* `src/uploads.js` streams multipart uploads into private temporary files and checks file integrity.
* `src/app.js` is the HTTP handler, routing, upload checks, media serving and security headers.
* `src/seed.js` is the seed script entry point and `src/seedArchive.js` contains the seeding logic.
* `src/migrateSqliteToPostgres.js` performs the guarded one-time SQLite import.
* `seed/records.js` and `seed/media/` hold the sourced seed data and archive made visuals.
* `views/index.html` holds the HTML template. The server injects default or record-specific link preview metadata before serving `/` and `/index.html`.
* `public/` holds the static frontend assets, bundled fonts, styles and the branded `og-default.jpg` fallback preview image.
* `tests/security.test.js` covers sanitisation, uploads, public submissions, duplicate refusal, rate limits, integrity, tamper detection and link preview metadata.
* `LICENSE`, `CONTRIBUTING.md`, `SECURITY.md` and `CODE_OF_CONDUCT.md` cover open source participation.
* `.github/` holds issue templates, the pull request template and the continuous integration workflow.

Fonts bundled in `public/fonts/` are Fraunces and Manrope under the SIL Open Font License; see `public/fonts/OFL.txt`.
