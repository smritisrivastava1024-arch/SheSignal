# SheSignal Mobile

React Native / Expo frontend for SheSignal, an AI-powered symptom journaling and evidence-building app.

## What It Does

- Login/demo entry screen
- Text symptom journaling
- Voice journaling with editable transcription
- Trigger selection with custom "Other" trigger
- AI symptom extraction through the backend
- Pattern detection dashboard
- Doctor evidence pack preview
- Research references matched to symptom overlap

## Tech Stack

- Expo SDK 54
- React Native
- Expo Router
- TypeScript
- Axios
- expo-audio

## Project Structure

```text
app/
  _layout.tsx
  (tabs)/
    index.tsx       Journal
    explore.tsx     Patterns
    evidence.tsx    Evidence Pack
    profile.tsx     Research & Trust
components/
services/
  shesignal-api.ts  Backend API client
```

## Prerequisites

- Node.js
- npm
- Expo Go app on phone, or Android/iOS simulator
- SheSignal backend running on port `8000`

## Install

```powershell
cd C:\Users\smrit\Documents\Codex\SheSignalMobile
npm.cmd install
```

## Run

```powershell
npm.cmd start -- --clear
```

Then scan the QR code with Expo Go.

## Backend Connection

The app automatically builds the backend URL from the Expo dev server host:

```text
http://<your-local-ip>:8000
```

You can override it with:

```powershell
$env:EXPO_PUBLIC_API_URL="http://YOUR_IP:8000"
npm.cmd start -- --clear
```

## Main Backend Endpoints Used

```text
POST /voice-to-symptom
POST /transcribe-voice
POST /voice-upload
GET  /get-patterns
GET  /trigger-correlation
GET  /condition-radar
GET  /summary
GET  /analyze-symptoms
GET  /generate-report
GET  /research-papers
```

## Voice Journaling Flow

Voice does not save directly.

```text
Record voice
-> backend transcribes and translates to English
-> text appears in editable journal box
-> trigger is auto-filled if detected
-> user edits text/trigger
-> user presses Extract and save symptoms
```

## Checks

```powershell
npm.cmd exec tsc -- --noEmit
npm.cmd run lint
```

## Troubleshooting

If the app cannot reach the backend:

- Make sure backend is running on port `8000`
- Make sure phone and laptop are on the same Wi-Fi
- Restart Expo with cache clear:

```powershell
npm.cmd start -- --clear
```

If microphone recording does not work:

- Confirm `expo-audio` is installed
- Restart Expo after installing native Expo packages
- Allow microphone permission on the phone
