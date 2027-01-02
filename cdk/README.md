# Subband CDK

AWS CDK (TypeScript) for the backend: Express on Fargate, Postgres, Redis, plus imported Cognito/S3, SES verification email, and cross-account DNS for api.

## Architecture

```
Mobile / clients
       │ HTTPS
       ▼
Route53 (DNS account) ──► ALB (HTTPS) ──► ECS Fargate (Express)
                                              │
                         ┌────────────────────┼────────────────────┐
                         ▼                    ▼                    ▼
                   RDS Postgres            ElastiCache          Cognito / S3 / SES
                   (private)               Redis (private)      (Cognito imported)
```

| Piece            | Notes                                                                           |
| ---------------- | ------------------------------------------------------------------------------- |
| **Stack**        | `SubbandBackend` in `bin/cdk.ts`                                                |
| **S3 / Cognito** | Imported by ID (not created/destroyed by this stack)                            |
| **SES email**    | Domain identity for `stephenparsons.dev`; branded Cognito verification mail     |
| **Networking**   | VPC, ALB, Fargate (Docker image from `../server`), RDS, Redis                   |
| **DNS / TLS**    | ACM in the app account; validation + alias via assume-role into the DNS account |
| **Config**       | Resource IDs loaded from `../server/.env` (`lib/env.ts`)                        |

App container: entrypoint runs Prisma generate/migrate, then `node ./bin/www`. ALB health check is `/ping`; `/health` reports DB/Redis.

## Prerequisites

1. AWS SSO credentials for the app account (`aws sts get-caller-identity`).
2. Bootstrap once per account/region: `npx cdk bootstrap aws://$AWS_ACCOUNT_ID/$AWS_REGION`
3. `../server/.env` populated (see CDK identifiers at the bottom of that file).
4. From this directory: `npm i`

## Commands

```bash
cd cdk
npm run build          # type-check
npx cdk synth          # CloudFormation template
npx cdk diff           # pending changes vs deployed stack
npx cdk deploy SubbandBackend --require-approval never
npx cdk destroy SubbandBackend   # tear down (termination protection may need disabling first)
npx cdk gc --unstable=gc --type=ecr # Delete any unused images in ECR
```

Useful flags: `--progress events`, `--exclusively` (single stack).

## Deploy lifecycle

1. **Synth** — CDK loads `server/.env`, builds the app construct tree, packages the server Docker asset (linux/amd64).
2. **Diff** — Review creates/updates; confirm S3/Cognito are not destroyed (imports only).
3. **Deploy** — CloudFormation creates/updates VPC → RDS/Redis → ALB/cert/DNS → ECS service. First RDS create is the long pole (~10–15+ min).
4. **Rollout** — New task definition ships a new image; ECS drains old tasks. Entry point migrates DB before listen.
5. **Verify** — `/ping` and `/health`.

RDS uses a custom parameter group with `rds.force_ssl=0` so the app can connect without `sslmode` in the URL. Changing that parameter may require a reboot.

## Cognito verification email

Signup and password reset still use a code. After this stack is deployed, Cognito sends that code through Amazon SES in `us-west-1` from `Subband <noreply@stephenparsons.dev>`.

- HTML template: [`email/verification.html`](email/verification.html)
- Subject: [`email/subject.txt`](email/subject.txt)
- The user pool stays imported. A custom resource describes the live pool, then updates only email settings so other pool config is preserved.
- SES DKIM CNAMEs are written in the DNS account with the same assume-role path as ACM.

SES in `us-west-1` starts in the sandbox (`ProductionAccessEnabled` is false until AWS grants production access). While sandboxed, Cognito can only deliver to verified recipient addresses. Request production access before real users sign up. Until then, verify a test inbox in SES and use that address to confirm the branded message.

## Layout

- `bin/cdk.ts` — app entry, account/region
- `lib/main-backend-stack.ts` — stack wiring
- `lib/s3.ts` / `lib/cognito.ts` — imports
- `lib/cognito-email.ts` — SES identity + Cognito email custom resources
- `email/` — verification HTML, subject, and pool-update handler
- `lib/networking.ts` — VPC, data stores, Fargate
- `lib/cross-account-dns.ts` — ACM + Route53 alias helpers
- `lambda/cross-account-dns/` — custom resource handlers
