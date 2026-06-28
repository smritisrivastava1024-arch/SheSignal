import os
import requests
from dotenv import load_dotenv

load_dotenv()

SARVAM_API_KEY = os.getenv("SARVAM_API_KEY", "")
SARVAM_STT_URL = "https://api.sarvam.ai/speech-to-text"

def transcribe_audio(file_path, language_code="hi-IN"):
    """
    Sends an audio file to Sarvam's Speech-to-Text API
    and returns the transcribed text.
    """
    if not SARVAM_API_KEY:
        return {"error": "SARVAM_API_KEY not set in .env"}

    headers = {
        "api-subscription-key": SARVAM_API_KEY
    }

    with open(file_path, "rb") as audio_file:
        files = {
            "file": (file_path, audio_file, "audio/wav")
        }
        data = {
            "language_code": language_code,
            "model": "saarika:v2.5"
        }
        response = requests.post(SARVAM_STT_URL, headers=headers, files=files, data=data)

    if response.status_code == 200:
        result = response.json()
        return {"text": result.get("transcript", "")}
    else:
        return {"error": response.text, "status_code": response.status_code}