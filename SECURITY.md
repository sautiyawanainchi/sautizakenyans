# Security policy

## Reporting a vulnerability

Please do not open a public issue for a suspected security problem.

Use the private vulnerability reporting feature on the repository's Security tab. Include:

* The affected route, file or configuration.
* Clear steps to reproduce the problem.
* The impact you expect.
* Any suggested fix or mitigation.

Maintainers aim to acknowledge reports within a few days and will coordinate a fix and disclosure with you.

## Scope

In scope:

* Upload parsing, file type checks and storage handling.
* Text sanitisation and output rendering.
* The append only ledger, seal chain and media verification.
* Rate limiting, client address handling and proxy trust.
* Security headers, static file serving and deployment configuration.

Out of scope:

* Social engineering.
* Attacks against third party sites linked as sources.
* Traffic floods against infrastructure outside this project's control.

## Hardening notes for operators

* Keep `APP_SECRET` secret and stable. Changing it breaks verification of every existing seal.
* Never commit `.env` or the `data/` directory.
* Enable `TRUST_PROXY` only behind a trusted reverse proxy or on Vercel. Never enable it when clients connect directly.
* Enable `ENABLE_HSTS` only when the site is served over HTTPS.
* Keep upload and rate limits at sensible values for your deployment.
* Back up the database and uploads together before moving or restoring an archive.
