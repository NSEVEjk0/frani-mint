# Contributing to Frani Mint

Thank you for taking the time to improve Frani Mint. The project values careful changes over quick ones, especially where ownership, payments, and provenance are concerned.

## 1. Before you start

- Open an issue describing the problem or proposal before beginning a large change. For security issues, follow [SECURITY.md](SECURITY.md) instead of opening a public issue.
- Search existing issues and pull requests to avoid duplication.
- For user-facing changes, include a short description of the intended experience and any copy changes.

## 2. Development setup

```bash
git clone https://github.com/NSEVEjk0/frani-mint.git
cd frani-mint
npm ci
cp .env.example .env.local
# Add AUTH_SECRET and REGISTRY_SIGNING_KEY; leave Turso empty to use local SQLite.
npm run dev
```

Useful commands:

```bash
npm run typecheck
npm test
npm run build
npm run seed          # Only against a disposable database; requires SEED_MNEMONIC.
npm run verify:cert -- path/to/certificate.json <registryPublicKey>
```

Node.js 22 is recommended. The test suite runs against a temporary file database and does not require network access.

## 3. Project conventions

### TypeScript and modules

- Strict TypeScript; avoid `any`. Use shared types from `src/lib/shared/types.ts`.
- Client code lives under `src/lib/client` and `src/components` with `"use client"` where needed. Server-only code lives under `src/lib/server`; never import server modules from client components.
- Shared pure logic (money, canonical JSON, validation, message builders, generative specs) lives under `src/lib/shared` and must be safe in both environments.
- Use the `@/` path alias.

### Server services

- Routes validate input with Zod and delegate business logic to `src/lib/server/*`.
- Service functions throw `DomainError` (or `ApiError`) with a safe message and stable code; `handleApiError` converts them to JSON.
- Database access goes through `dbQuery`, `dbOne`, `dbRun`, and `dbBatch`. Use parameter binding; never interpolate user values into SQL.
- Multi-step state changes that must be atomic belong in a `dbBatch`.
- Any new column must be added idempotently to the schema and to existing databases through a safe migration strategy.

### Money and signatures

- Never use floating point for UCT amounts or splits. Use `toBaseUnits`, `fromBaseUnits`, `buildPaymentSplit`, and `bpsOf`.
- Any new signed action needs a shared message builder in `src/lib/shared/messages.ts`, verification on the server, and an entry in `docs/API.md` and `docs/PROVENANCE.md`.
- Registry-signed payloads use canonical JSON; keep key ordering deterministic.
- DIRECT addresses are canonicalized with the uppercase `DIRECT://` prefix and lowercase hex. Never lowercase the whole string.

### UI and copy

- Follow the design system in [docs/DESIGN.md](docs/DESIGN.md): warm ink, champagne accent, editorial serif display, full-sentence descriptions.
- Use existing primitives in `src/components/ui` and shared components before adding new patterns.
- New screens must work at 360 px width, have sensible loading and empty states, and respect reduced motion.
- Avoid marketing hype and unexplained jargon. Label clues should be plain.
- Do not add tool or generator attribution, generated-code badges, or placeholder copy.

### Accessibility

- Use semantic elements; every icon-only button needs an accessible name.
- Dialogs and menus should use Radix primitives for focus and escape handling.
- Errors must use `role="alert"` and be announced.
- Test keyboard navigation on new interactive elements.

## 4. Testing expectations

Add or update tests when changing:

- Money math, splits, or fees — extend `tests/money.test.ts`.
- Auth, minting, certificates, listings, offers, orders, or auctions — extend `tests/integration.test.ts` or add a focused test file using the same setup.
- UI state machines — test critical flows in a browser against a disposable database.

Tests must pass with `npm test`, and the project must pass `npm run typecheck` and `npm run build` before review. Integration tests use real secp256k1 signatures and a temporary libSQL file. Do not mock the signing library in the core registry tests.

## 5. Pull request process

1. Branch from `main` with a descriptive name (`fix/auction-extension`, `feat/collection-drops`).
2. Keep commits focused and write clear, conventional messages. Explain the reason in the body when the change is not obvious.
3. Ensure no secrets, `.env.local`, `.secrets/`, database files, or generated screenshots with private data are committed.
4. Include in the PR description: what changed, why, how it was tested, and any risks or follow-ups. Add screenshots for visual changes.
5. A reviewer will check correctness, security implications, copy quality, and test coverage. Address review comments in follow-up commits.
6. Do not merge your own PR without review unless you are the maintainer.

## 6. Changes that need extra review

Treat these as high-risk and expect deeper scrutiny:

- Anything touching `src/lib/server/auth.ts`, `signing.ts`, `orders.ts`, `listings.ts`, `offers.ts`, or `certificates.ts`.
- Schema changes and migrations.
- DNS, deployment, or environment changes.
- New external network calls or upload paths.
- Changes to fee, royalty, or payout calculations.
- Copy that makes security, financial, or legal claims.

## 7. Documentation

Update the relevant file when behaviour changes:

- User-facing flows and rules → `README.md`, `/docs` page.
- Endpoints and payloads → `docs/API.md`.
- Signatures, manifests, certificates → `docs/PROVENANCE.md`.
- Security controls or limitations → `SECURITY.md`.
- Deployment and operations → `docs/DEPLOYMENT.md`, `docs/OPERATIONS.md`.
- Release summary → `CHANGELOG.md`.

## 8. Code of conduct

Be direct, generous with context, and respectful of the time of others. Critique ideas and code rather than people. Harassment, discrimination, and disclosure of another person's private keys or personal information are not tolerated. Maintainers may remove comments or contributions that violate these expectations.

## 9. Licensing

By contributing, you agree that your contributions are licensed under the MIT License in [LICENSE](LICENSE).
