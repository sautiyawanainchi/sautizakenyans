# Contributing to Sauti ya Wananchi

Thank you for helping build a public record of what Kenyan leaders have said. This project is open source under the MIT License and welcomes issues, corrections and pull requests from anyone.

## Ways to contribute

* Open an issue for a bug, an accessibility problem, a source correction or a feature idea.
* Submit a pull request for code, copy, tests or documentation improvements.
* Suggest a sourced statement with a link to the published report, broadcast or original post.
* Report security problems privately as described in [SECURITY.md](SECURITY.md).

## Ground rules

* Keep the archive independent, nonpartisan and respectful of every Kenyan.
* Every statement needs evidence: clear media, a named speaker, an affiliation, a place, a date and a source link where one exists.
* Never commit `.env`, `data/`, private keys, access tokens or personal information.
* Keep the stack lightweight. Prefer Node built ins, vanilla browser code and the single existing upload dependency.
* Avoid hyphens in new file names, identifiers, commit messages and visible copy where you can.
* Explain your change and how you tested it.

## Development setup

Requirements: Node.js 24 or newer (minimum 22.13 for `node:sqlite`) and npm.

```sh
npm install
cp env.example .env
```

Set a long random `APP_SECRET` of at least 32 characters in `.env`. Then seed and test:

```sh
npm run seed
npm test
npm start
```

Open `http://localhost:3000`. Public submission works without any access key. The upload desk enforces same origin requests, rate limits, duplicate refusal for the same network and strict text and media validation.

## Submitting changes

1. Fork the repository and create a branch with a clear name.
2. Make focused changes that match the existing style and patterns.
3. Add or update tests when behaviour changes.
4. Run `npm test` and confirm every test passes.
5. Open a pull request describing what changed, why it matters and how you checked it.

Small, well explained pull requests are easier to review than large ones.

## Reporting sourced statements

Statements are published through the public upload desk on the site. If you are suggesting a record in an issue instead, include:

* The exact words said, with a translation note if needed.
* Who said it and their affiliation at the time.
* Where and when it was said.
* A working source link to a published report, broadcast or original post.
* The media evidence you can share.

## License

By contributing you agree that your contribution is licensed under the MIT License in [LICENSE](LICENSE).
