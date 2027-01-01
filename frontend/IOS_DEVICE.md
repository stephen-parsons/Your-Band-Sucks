# Install Subband on an iPhone

This guide walks through building the Subband development client on a Mac and installing it on a physical iPhone. After the first install, JavaScript changes load from Metro. Rebuild the native app only when native code or `app.json` changes.

Subband uses native modules such as `react-native-audio-api`. Expo Go cannot load those modules, so a development build is required.

## Prerequisites

- A Mac with Xcode and CocoaPods installed
- An iPhone running iOS 16 or later
- A data cable that fits both devices. This MacBook uses USB-C. An iPhone 12 uses Lightning, so you need a USB-C to Lightning data cable.
- An Apple ID. A free Personal Team can install the app on your own iPhone.
- `frontend/.env` filled in, with `API_URL` set to the Mac LAN IP when you test the local API on the phone

On iOS 26 and Xcode 26, the first pairing needs a cable. Wireless first pairing needs iOS 27 and Xcode 27.

## Sign in to Xcode

1. Open **Xcode → Settings → Accounts**.
2. Add your Apple ID.
3. Confirm a **Personal Team** appears.

This step creates the Apple Development certificate used to sign the app.

## Pair the iPhone and turn on Developer Mode

Developer Mode stays hidden until the iPhone starts pairing with the Mac.

1. Connect the iPhone with the data cable.
2. Unlock the phone and tap **Trust** if iOS asks.
3. Open **Xcode → Open Developer Tool → Device Hub**.
4. Select the iPhone and finish pairing if Device Hub asks.
5. On the iPhone, open **Settings → Privacy & Security**.
6. Scroll to the bottom and open **Developer Mode**.
7. Turn it on, restart, unlock, then tap **Turn On** and enter the passcode.

If Developer Mode is missing, close Settings completely, reopen it, and scroll to the bottom of **Privacy & Security**.

## Register the device and create a signing profile

Xcode cannot create a development provisioning profile until the iPhone is registered with your team.

1. Open the workspace:

```bash
open ios/Subband.xcworkspace
```

2. In the Xcode toolbar, find the run destination menu. It sits to the right of the **Run** and **Stop** buttons, next to the **Subband** scheme. The keyboard shortcut is **Control-Shift-0**.
3. Choose the physical iPhone. Do not leave a simulator selected.
4. Select the **Subband** target and open **Signing & Capabilities**.
5. Turn on **Automatically manage signing**.
6. Set **Team** to your Personal Team.
7. Click **Register Device** if that button appears.
8. Wait until the red signing errors clear.

A free Personal Team cannot add devices on [developer.apple.com](https://developer.apple.com/account/). Xcode registers the phone while it is connected and selected as the run destination.

If the bundle identifier `com.anonymous.subband` is rejected, change `ios.bundleIdentifier` in `app.json` to a unique value, then regenerate the native project:

```bash
npx expo prebuild --platform ios
```

## Build and install the app

From `frontend/`, with the iPhone unlocked and connected:

```bash
npx expo run:ios --device -- -allowProvisioningUpdates -allowProvisioningDeviceRegistration
```

Select the iPhone when Expo lists devices. The first native compile can take several minutes. The extra flags let Xcode create or refresh the development profile from the command line.

## Trust the developer on the iPhone

The first launch can show that the app does not trust unpublished developers.

1. Tap **Cancel** on that alert.
2. Keep the iPhone online.
3. Open **Settings → General → VPN & Device Management**.
4. Under **Developer App**, tap your Apple ID.
5. Tap **Trust**, or **Allow & Restart** if that button appears, then confirm.
6. Open **Subband** again.

## Connect the app to Metro

A debug development build loads JavaScript from Metro on the Mac. If the launcher says **No development servers found**, connect manually.

1. Leave Metro running. `npx expo run:ios --device` starts it. You can also start it yourself:

```bash
npx expo start --dev-client
```

2. Put the iPhone and Mac on the same Wi-Fi network.
3. On the Subband launcher, choose **Enter URL manually**.
4. Enter the Mac LAN address and port `8081`:

```text
http://192.168.4.27:8081
```

Replace `192.168.4.27` with the current address from `ipconfig getifaddr en0`. If that URL fails, try `exp://` with the same host and port.

5. Allow **Local Network** access if iOS asks. If you denied it earlier, enable **Settings → Privacy & Security → Local Network → Subband**.

You can also scan the Metro QR code with the iPhone Camera app.

## Day-to-day development

After the development client is installed, rebuild only when native code, config plugins, or `app.json` change. For JavaScript and TypeScript edits:

```bash
npx expo start --dev-client
```

Keep the phone and Mac on the same Wi-Fi, then reconnect to Metro if the app asks.

## Troubleshooting

**No profiles for `com.anonymous.subband` were found.** Automatic signing is off, or Xcode has not created a profile yet. Turn on automatic signing, select the iPhone as the run destination, and rebuild with `-allowProvisioningUpdates`.

**Your team has no devices from which to generate a provisioning profile.** The iPhone is not registered with the team. Plug it in, unlock it, select it as the run destination, then click **Register Device**.

**Developer Mode is missing from Privacy & Security.** Pairing has not started. Connect the phone, open Device Hub, and start pairing.

**The launcher cannot find a development server.** Enter the Metro URL manually and allow Local Network access. Confirm Metro is running and the phone is on the same Wi-Fi as the Mac.

**The app cannot reach the API.** On a physical iPhone, `localhost` points at the phone. Set `API_URL` in `frontend/.env` to the Mac LAN IP, restart Metro with a cleared cache, and keep the local API running.

Free Personal Team installs expire after 7 days. Rebuild and reinstall to refresh the app.
