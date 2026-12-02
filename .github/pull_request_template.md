## What this changes

<!-- What it does and why, in a few lines. Link the issue if there is one. -->

## The privacy checklist

From [the privacy promises](../documentation/privacy-promises.md#3-checklist-for-every-change). Tick each, or say why it does not hold.

- [ ] It collects, derives, stores and logs nothing new about the people measured, or only a family or an aggregate, added to the lists in §1.11.
- [ ] No new column, event property, log field or error message holds an IP address, a User-Agent, a full URL or query string, a full referrer, a token, or the email address of a person being measured.
- [ ] Anything it logs goes through `request.log`, and never logs headers, the IP, the URL or a collector request body.
- [ ] A secret in a new route's path is masked in the logs.
- [ ] It adds no identifier, and joins nothing across projects or accounts.
- [ ] In the extension SDK, no code is fetched at runtime, and consent is still honoured.
- [ ] A public claim it changes is changed in the same pull request.

## Before merging

- [ ] `pnpm test`, `pnpm typecheck`, `pnpm lint` and `pnpm fmt:check` pass.
- [ ] Text a person reads is in English, French, Spanish, Portuguese and German, or the pull request says which languages are missing.
