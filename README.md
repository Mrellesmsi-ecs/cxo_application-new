# CXO_application

React Native (Expo) app with NativeWind (Tailwind CSS), Formik + Yup, Moti / Reanimated animations, and Ionicons.

## Folder structure

```
CXO_application/
├── App.tsx                 # Providers + root navigator
├── index.ts                # Entry point
├── global.css              # Tailwind directives
├── tailwind.config.js
├── babel.config.js
├── metro.config.js
└── src/
    ├── assets/images/
    ├── components/
    │   ├── common/         # FadeInView
    │   ├── layout/         # Layout (auto safe-area, scroll, keyboard)
    │   └── ui/             # Button, Input, StatCard
    ├── constants/          # theme colors
    ├── context/            # AuthContext
    ├── hooks/              # useAuth
    ├── navigation/         # RootNavigator, AuthStack, MainTabs
    ├── screens/            # auth / home / profile
    ├── services/           # api.ts
    ├── types/
    └── utils/              # validation (Yup)
```

## Setup

1. Install Node 18+ and Android Studio (with an SDK and an emulator created in Device Manager).
2. In this folder:
   ```bash
   npm install
   npx expo install --fix     # aligns package versions with the Expo SDK
   ```
3. Start the emulator in Android Studio, then:
   ```bash
   npx expo run:android
   ```
   This generates the native `android/` folder and builds the app on the emulator.

### Open in Android Studio
```bash
npx expo prebuild --platform android
```
Open the generated `android/` folder in Android Studio and press Run.
Keep Metro running with `npx expo start` in a terminal.

## Demo login
Any email + a password with 6+ characters.
