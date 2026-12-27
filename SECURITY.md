# Security

This is a source-code release, not a production-ready authentication service.

- Run the mock login only on loopback with fictional development data.
- Production requires a trusted identity-aware gateway. It must strip incoming client identity headers, inject verified identity, and prevent access to the origin except through the gateway.
- Participant links are bearer credentials; protect and rotate them. Do not log URL query parameters containing tokens. Do not post real event or participant data in GitHub issues.
- Use private D1 and R2 bindings with access controls, retention rules and backups. Configure HTTPS in production.
- Report suspected security issues privately to the maintainer, avoiding real personal data and credentials.
