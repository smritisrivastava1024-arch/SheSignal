# SheSignal

SheSignal is an AI-powered symptom intelligence platform for journaling health experiences, extracting structured symptoms, detecting patterns, and generating doctor-ready evidence.

## Project Structure

- `backend/` - FastAPI backend for symptom extraction, voice transcription, pattern detection, reports, and research-paper lookup.
- `mobile/` - Expo React Native frontend for journaling, AI symptom analysis, patterns, evidence packs, and research.

## Quick Start

### Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn main:app --reload --port 8000
```

Optional environment variables can be added in `backend/.env`, such as API keys used by the AI services.

### Mobile App

```powershell
cd mobile
npm install
npx expo start
```

The mobile app expects the backend to be running on port `8000`.

## Main Features

- Login screen and tab-based mobile app experience
- Text and voice symptom journaling
- Voice transcription into editable English journal text
- Trigger selection with custom "Other" trigger support
- AI symptom extraction and symptom analysis
- Pattern detection from backend data
- Doctor evidence pack generation
- Research paper discovery for symptom and condition context

## Notes

Do not commit local `.env`, `node_modules`, virtual environments, cache folders, or generated runtime data.
