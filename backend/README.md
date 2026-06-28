# SheSignal Backend

FastAPI backend for SheSignal, an AI-powered symptom intelligence platform.

## What It Does

- Logs symptoms
- Transcribes voice journals
- Translates voice transcripts into English for editing in the app
- Extracts structured symptoms using Groq
- Stores symptom entries in JSON and Neo4j
- Generates pattern summaries
- Calculates trigger correlations
- Produces condition radar matches
- Generates doctor evidence PDF reports
- Returns research references matched to symptom overlap

## Tech Stack

- FastAPI
- Uvicorn
- Groq API
- Sarvam speech-to-text API
- Neo4j
- ReportLab
- python-dotenv

## Project Structure

```text
backend/
  main.py
  routes/
    symptom.py
  services/
    neo4j_service.py
    sarvam_service.py
  models/
  data/
    symptoms.json
```

## Environment Variables

Create a `.env` file in `backend/`:

```text
GROQ_API_KEY=your_groq_key
SARVAM_API_KEY=your_sarvam_key
NEO4J_URI=your_neo4j_uri
NEO4J_USERNAME=your_neo4j_username
NEO4J_PASSWORD=your_neo4j_password
```

## Install

```powershell
cd C:\Users\smrit\Documents\Codex\SheSignal\backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
```

## Run

```powershell
cd C:\Users\smrit\Documents\Codex\SheSignal\backend
venv\Scripts\activate
uvicorn main:app --host 0.0.0.0 --port 8000
```

Open:

```text
http://127.0.0.1:8000
http://127.0.0.1:8000/docs
```

## API Endpoints

### Health

```text
GET /
```

### Journaling

```text
POST /log-symptom
POST /voice-to-symptom
POST /voice-upload
POST /transcribe-voice
```

`/transcribe-voice` is used by the mobile app for the editable voice journaling flow:

```text
voice audio
-> transcription
-> English translation
-> trigger detection
-> returned to mobile app for user review
```

### Patterns

```text
GET /get-patterns
GET /trigger-correlation
GET /condition-radar
GET /analyze-symptoms
GET /summary
```

### Evidence Pack

```text
GET /generate-report
GET /generate-report?language=hi
```

### Research

```text
GET /research-papers
```

Returns curated research references matched by symptom overlap. This is not a diagnosis.

## Development Checks

```powershell
venv\Scripts\python.exe -m py_compile main.py routes\symptom.py
```

## Notes

- The mobile app expects this backend on port `8000`.
- CORS is enabled for development.
- Diagnosis language should be avoided. Use terms like symptom overlap, condition radar, and research relevance.
