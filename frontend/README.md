# Subband mobile app

Expo / React Native client for feed playback, uploads, voting, the leaderboard, and profile. Project overview lives in the [root README](../README.md). The API setup is in [`../server/README.md`](../server/README.md).

## Environment

Create `frontend/.env` with:

```
COGNITO_USER_POOL_ID="pool-id"
COGNITO_CLIENT_ID="client-id"
IDENTITY_POOL_ID="identity-pool-id"
S3_IMAGES_BUCKET="images-bucket"
S3_AUDIO_FILES_BUCKET="audio-bucket"
AWS_REGION="us-west-1"
API_URL="http://localhost:3000"
```

These names match [`app.config.ts`](app.config.ts). You need AWS access to copy the Cognito and S3 values.

Set `API_URL` to the local Express server. Use your machine's LAN IP instead of `localhost` when the app runs on a physical device. Point it at `https://api.stephenparsons.dev` to test against the deployed API.

## Run

```bash
npm install
npx expo start
```

The app uses a [development build](https://docs.expo.dev/develop/development-builds/introduction/) and native modules. Screens live under `app/` with [file-based routing](https://docs.expo.dev/router/introduction).

## iOS

Generate the native `/ios` folder and install the binary on a simulator or device:

```bash
npx expo run:ios
```

## Troubleshooting

If env values look stale after an edit, restart Metro with a cleared cache:

```bash
npx expo start --clear
```
