# Welcome to your Expo app 👋

This is an [Expo](https://expo.dev) project created with [`create-expo-app`](https://www.npmjs.com/package/create-expo-app).

## Prereqs

### Cognito

Create a file `.env` with the following variables:

```
COGNITO_USER_POOL_ID = "pool-id"
COGNITO_CLIENT_ID = "client-id"
IDENTITY_POOL_ID = "..."
S3_IMAGES_BUCKET = "..."
S3_AUDIO_FILES_BUCKET = "..."
AWS_REGION = "..."
API_URL = "..."
```

You will need aws access to grab the correct values.

### Dev server

Point `API_URL` at the local Express server, or at `https://api.stephenparsons.dev` when testing against the deployed API. The public web app is served from `https://stephenparsons.dev`.

## Get started

1. Install dependencies

   ```bash
   npm install
   ```

2. Start the app

   ```bash
   npx expo start
   ```

In the output, you'll find options to open the app in a

- [development build](https://docs.expo.dev/develop/development-builds/introduction/)
- [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
- [iOS simulator](https://docs.expo.dev/workflow/ios-simulator/)
- [Expo Go](https://expo.dev/go), a limited sandbox for trying out app development with Expo

You can start developing by editing the files inside the **app** directory. This project uses [file-based routing](https://docs.expo.dev/router/introduction).

## iOS

1.  For iOS Simulator / Device:
    Run the compilation command to generate the native `/ios` folder and push the app binary:

```bash
npx expo run:ios
```

## Troubleshooting

Run `npx expo start --clear` to clear out the cache if you are having trouble loading env variables.
