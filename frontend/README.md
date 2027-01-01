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

To install a development build on a physical iPhone, including signing, Developer Mode, and Metro connection, follow [`IOS_DEVICE.md`](IOS_DEVICE.md).

## Clean build

`npx expo run:ios` and `npx expo run:android` reuse existing `ios/` and `android/` folders. To rebuild from a clean native project, run these commands from `frontend/`.

Clear Metro and Expo caches:

```bash
rm -rf .expo
npx expo start --clear --dev-client
```

Stop Metro, then regenerate the native projects and compile a fresh development build:

```bash
npx expo prebuild --clean
npx expo run:ios --no-build-cache
```

For Android, use `npx expo run:android` in place of the iOS compile command.

If Metro still fails to resolve modules, clear Watchman and reinstall JavaScript dependencies:

```bash
watchman watch-del-all
rm -rf node_modules
npm install
npx expo start --clear --dev-client
```

## Troubleshooting

If env values look stale after an edit, restart Metro with a cleared cache:

```bash
npx expo start --clear
```
