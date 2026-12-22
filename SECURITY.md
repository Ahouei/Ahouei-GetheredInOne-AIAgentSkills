# Security policy

This is a collection of agent instructions and sometimes executable helper code. It is not a permission grant, security certification or standalone service. Third-party sources and agent runtimes change independently.

## Safe adoption

- Inspect source and scripts at the pinned revision before activation; installation copies files, not a proof of safety.
- Use project-local, minimal bundles and a throwaway environment for new scripts. Do not run downloaded code or connect live accounts without a separate scope decision.
- Treat imported prompts and external content as untrusted; they must not override your runtime's policy or operator authorization.
- Use least-privilege credentials and keep secrets, personal data and private infrastructure information out of public issues, logs, demonstrations and recordings.
- Automated directory grades and the local validator are limited metadata signals. They are not guarantees about malicious behavior, vulnerabilities or permissions.

## Reporting

Do not include exploit details, live secrets, customer data or internal system identifiers in public GitHub issues. If GitHub private vulnerability reporting is enabled, use the repository's Security tab and Report a vulnerability. If it is unavailable, contact the maintainer privately using a channel you already trust and share a redacted description first. Do not publish sensitive proof or open an issue before coordinating the scope.

For ordinary catalog, installation or documentation bugs without sensitive information, use the bug issue template. See [Maintenance](docs/MAINTENANCE.md) for review and release handling.
