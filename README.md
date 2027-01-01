# Subband

Subband is a mobile audio app where independent artists upload tracks, listeners vote, and a live most/least liked board updates over WebSockets. The public site is at [https://stephenparsons.dev](https://stephenparsons.dev). The API is at [https://api.stephenparsons.dev](https://api.stephenparsons.dev).

Auth is Cognito. Track files live in S3. Postgres stores users, songs, votes, tags, and feedback. Redis ranks the leaderboard. Production runs the API on Fargate.

## Repository

- [`frontend/`](frontend/) — Expo / React Native app: feed, upload, leaderboard, profile
- [`server/`](server/) — Express API, Prisma/Postgres, Redis, Cognito, S3
- [`web/`](web/) — Vite marketing site and public leaderboard
- [`cdk/`](cdk/) — AWS CDK for the backend stack

## Setup

- Mobile app: [`frontend/README.md`](frontend/README.md)
- iPhone development build: [`frontend/IOS_DEVICE.md`](frontend/IOS_DEVICE.md)
- API server: [`server/README.md`](server/README.md)
- Infrastructure: [`cdk/README.md`](cdk/README.md)
