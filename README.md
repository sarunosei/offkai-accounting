# Yoriai — Offkai Accounting

[日本語](README.ja.md)

An event accounting and reception tool for small meetups and community groups. Organizers can manage participant fees and manual cash receipts, expenses and reimbursements, issue individual e-ticket links, validate event-specific QR codes, and export participant summaries and a dated double-entry journal (CSV).

## Features

- Separate organizer-owned events and participant records.
- Manual cash payment recording (historical bank receipts can still be displayed).
- Participant-only links, revocable by regeneration; tickets and QR codes become available after confirmation.
- QR reception and duplicate check-in detection; ticket design image uploads.
- Expense/reimbursement tracking and CSV exports.

There is no automatic payment processing, bank integration, email delivery or shared organizer access.

## Local development

Requirements: Node.js 22.13+ (Node 24 recommended), npm. This app uses React, Vinext, Cloudflare Workers, D1 and R2. From a clean clone:

```sh
npm ci
npm test
npm run build
npm run db:migrate:local
npm run dev
```

Visit http://127.0.0.1:5173 and sign in using the local development mock account. The migration command applies all four migrations to a **fresh local database only**; do not rerun it on an existing database. In another terminal, run `npm run test:integration` to create fictional test records in the local database. The test also creates files under the ignored `outputs/` directory.

## Security and production

The local development login is a mock and must never be exposed publicly. Production authentication depends on a trusted authentication gateway (originally ChatGPT Sites) that strips client-supplied `oai-authenticated-user-*` headers and injects verified identity. **Do not deploy the Worker directly to the public internet without that gateway or an equivalent implementation.** The placeholder D1/R2 config is for local development; set up separate real bindings and secure auth for production.

Participant links confer access to one participant's data: share them only with that person, rotate leaked links, and avoid logging tokens. Real participant, payment, bank and image data, deployment identifiers, old Git history, dependency folders and build output are deliberately not included.

## Licensing

Project-authored source is licensed under MIT; see LICENSE. Existing third-party notices are preserved separately. Dependencies installed by npm retain their own licenses; review them before redistributing a compiled bundle. This repository is source code, not a hosted production service.

## Contributing

Open an issue describing the problem and reproduction steps with **fictional data only**. Please do not attach real receipts, participant information, credentials or ticket URLs.
