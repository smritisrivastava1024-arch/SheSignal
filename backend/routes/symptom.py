from fastapi import APIRouter, Response, UploadFile, File, Query
from pydantic import BaseModel
from datetime import datetime, timezone, timedelta
from collections import Counter
from dotenv import load_dotenv
import json, os, io
from groq import Groq
from services.neo4j_service import save_symptom_graph
from services.sarvam_service import transcribe_audio
from services.neo4j_service import save_symptom_graph, get_trigger_correlation_graph, get_all_symptoms_graph

load_dotenv()

router = APIRouter()

FILE = "data/symptoms.json"
TRIGGERS_FILE = "data/triggers.json"

GROQ_API_KEY = os.getenv("GROQ_API_KEY", "")

IST = timezone(timedelta(hours=5, minutes=30))

def now_ist():
    return datetime.now(IST).strftime("%d-%m-%Y %H:%M")

# ─────────────────────────────────────────
# MODELS
# ─────────────────────────────────────────

class Symptom(BaseModel):
    symptom: str
    severity: int
    trigger: str = ""
    notes: str = ""

class TriggerLog(BaseModel):
    trigger_type: str
    value: str
    notes: str = ""

class VoiceText(BaseModel):
    text: str
    language: str = "en"

# ─────────────────────────────────────────
# HELPERS
# ─────────────────────────────────────────

def read_json(path):
    if not os.path.exists(path):
        return []
    with open(path, "r") as f:
        return json.load(f)

def write_json(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        json.dump(data, f, indent=2)

def ask_groq(prompt):
    client = Groq(api_key=GROQ_API_KEY)
    response = client.chat.completions.create(
        model="llama-3.3-70b-versatile",
        messages=[{"role": "user", "content": prompt}]
    )
    return response.choices[0].message.content

def clean_json(result):
    clean = result.strip().replace("```json", "").replace("```", "").strip()
    return json.loads(clean)

def symptom_extraction_prompt(text):
    return f"""
Extract symptom information from this text: "{text}"

The text may be in English, Hindi written in Devanagari, or Hinglish written with Latin letters.
Understand Hindi/Hinglish symptom words such as dard, thakaan, pet, sar, bukhar, chakkar, ulti, sujan, jalan, cramps, bleeding, periods, and similar phrases.
Return the extracted JSON values in English so downstream pattern matching still works.

Return ONLY this JSON with no extra text:
{{
  "symptom": "extracted symptom in English",
  "severity": 5,
  "trigger": "extracted trigger in English or empty string",
  "notes": "any extra details in English"
}}

If severity not mentioned estimate from:
little/mild/thoda = 3, moderate/medium = 5, severe/bahut zyada = 8, unbearable/asahniya = 10
"""

def translate_report_entries_to_hindi(symptoms):
    if not GROQ_API_KEY:
        return symptoms

    prompt = f"""
Translate these symptom log fields into natural Hindi for a patient-facing doctor report.
Keep severity numbers and timestamps unchanged. Return ONLY a JSON array.

Input:
{json.dumps(symptoms)}

Each returned item must keep:
id, timestamp, severity, symptom, trigger, notes
"""

    try:
        translated = clean_json(ask_groq(prompt))
        return translated if isinstance(translated, list) else symptoms
    except Exception:
        return symptoms

def translate_voice_text_to_english(text):
    if not GROQ_API_KEY or not text.strip():
        return text

    prompt = f"""
Translate this symptom journal transcript into clear, natural English.
Keep symptom details, timing, severity words, and possible triggers.
Do not diagnose. Return only the translated text.

Transcript:
{text}
"""

    try:
        return ask_groq(prompt).strip()
    except Exception:
        return text

def build_trigger_correlations_from_logs(symptoms):
    grouped = {}

    for symptom in symptoms:
        trigger = str(symptom.get("trigger", "")).strip()
        if not trigger:
            continue

        severity = symptom.get("severity", 0)
        try:
            severity_value = float(severity)
        except (TypeError, ValueError):
            severity_value = 0

        key = trigger.lower()
        if key not in grouped:
            grouped[key] = {
                "trigger": trigger,
                "occurrences": 0,
                "severity_total": 0,
            }

        grouped[key]["occurrences"] += 1
        grouped[key]["severity_total"] += severity_value

    correlations = []
    for item in grouped.values():
        occurrences = item["occurrences"]
        correlations.append({
            "trigger": item["trigger"],
            "occurrences": occurrences,
            "avg_severity": round(item["severity_total"] / occurrences, 1) if occurrences else 0,
        })

    return sorted(correlations, key=lambda item: item["avg_severity"], reverse=True)

def draw_wrapped_text(c, text, x, y, max_chars=86, line_height=14):
    text = str(text or "")
    lines = []
    current = ""

    for word in text.split():
        candidate = f"{current} {word}".strip()
        if len(candidate) > max_chars and current:
            lines.append(current)
            current = word
        else:
            current = candidate

    if current:
        lines.append(current)

    for line in lines or [""]:
        c.drawString(x, y, line)
        y -= line_height

    return y

# ─────────────────────────────────────────
# ROUTE 1 — HOME
# ─────────────────────────────────────────

@router.get("/")
def home():
    return {"status": "SheSignal API running ✅", "version": "1.0.0"}

# ─────────────────────────────────────────
# ROUTE 2 — LOG SYMPTOM
# ─────────────────────────────────────────

@router.post("/log-symptom")
def log_symptom(data: Symptom):
    symptoms = read_json(FILE)
    entry = {
        "id": len(symptoms) + 1,
        "symptom": data.symptom,
        "severity": data.severity,
        "trigger": data.trigger,
        "notes": data.notes,
        "timestamp": now_ist()
    }
    symptoms.append(entry)
    write_json(FILE, symptoms)
    save_symptom_graph(data.symptom, data.severity, data.trigger, data.notes, entry["timestamp"])
    return {"message": "Symptom logged ✅", "entry": entry}
# ─────────────────────────────────────────
# ROUTE 3 — GET PATTERNS
# ─────────────────────────────────────────

@router.get("/get-patterns")
def get_patterns():
    symptoms = read_json(FILE)
    if not symptoms:
        return {"message": "No symptoms logged yet"}

    names = [s["symptom"].lower() for s in symptoms]
    triggers = [s.get("trigger", "").lower() for s in symptoms if s.get("trigger", "")]
    severities = [s["severity"] for s in symptoms]

    return {
        "total_logged": len(symptoms),
        "most_common_symptoms": Counter(names).most_common(5),
        "most_common_triggers": Counter(triggers).most_common(5),
        "average_severity": round(sum(severities) / len(severities), 1),
        "high_severity_count": len([s for s in severities if s >= 7])
    }

# ─────────────────────────────────────────
# ROUTE 4 — SUMMARY
# ─────────────────────────────────────────

@router.get("/summary")
def get_summary():
    symptoms = read_json(FILE)
    if not symptoms:
        return {"message": "No data yet"}
    return {
        "total": len(symptoms),
        "latest": symptoms[-1],
        "oldest": symptoms[0]
    }

# ─────────────────────────────────────────
# ROUTE 5 — LOG TRIGGER
# ─────────────────────────────────────────

@router.post("/log-trigger")
def log_trigger(data: TriggerLog):
    triggers = read_json(TRIGGERS_FILE)
    entry = {
        "id": len(triggers) + 1,
        "trigger_type": data.trigger_type,
        "value": data.value,
        "notes": data.notes,
        "timestamp": now_ist()
    }
    triggers.append(entry)
    write_json(TRIGGERS_FILE, entry)
    return {"message": "Trigger logged ✅", "entry": entry}

# ─────────────────────────────────────────
# ROUTE 6 — TRIGGER CORRELATION
# ─────────────────────────────────────────

@router.get("/trigger-correlation")
def trigger_correlation():
    formatted = []

    try:
        result = get_trigger_correlation_graph()
        formatted = [
            {
                "trigger": r["trigger"],
                "occurrences": r["occurrences"],
                "avg_severity": round(r["avg_severity"], 1)
            }
            for r in result
        ]
    except Exception:
        formatted = build_trigger_correlations_from_logs(read_json(FILE))

    if not formatted:
        formatted = build_trigger_correlations_from_logs(read_json(FILE))

    if not formatted:
        return {"message": "No data yet", "trigger_correlations": []}

    return {"trigger_correlations": formatted}
# ─────────────────────────────────────────
# ROUTE 7 — CONDITION RADAR
# ─────────────────────────────────────────

@router.get("/condition-radar")
def condition_radar():
    symptoms = read_json(FILE)
    if not symptoms:
        return {"message": "No symptoms logged yet"}

    if len(symptoms) < 3:
        return {"message": "Log at least 3 symptoms for a reliable condition match"}

    symptom_weights = {s["symptom"].lower(): s["severity"] for s in symptoms}

    conditions = {
        "Endometriosis": {"pelvic pain": 3, "cramps": 2, "bloating": 1, "fatigue": 1, "back pain": 2},
        "PCOS": {"irregular periods": 3, "bloating": 1, "fatigue": 1, "acne": 2, "weight gain": 2},
        "Lupus": {"joint pain": 3, "rash": 3, "fever": 2, "fatigue": 1, "headache": 1},
        "Thyroid Disorder": {"weight gain": 2, "cold": 3, "brain fog": 2, "hair loss": 3, "fatigue": 1},
        "Fibromyalgia": {"muscle pain": 3, "sleep issues": 2, "brain fog": 2, "headache": 1, "fatigue": 1},
        "Migraine": {"headache": 3, "nausea": 2, "light sensitivity": 3, "dizziness": 2, "fatigue": 1},
        "IBS": {"bloating": 2, "cramps": 2, "nausea": 2, "stomach pain": 3, "fatigue": 1}
    }

    radar = []
    for condition, weighted_keywords in conditions.items():
        score = 0
        max_score = sum(weighted_keywords.values())
        matched = []

        for keyword, weight in weighted_keywords.items():
            for logged_symptom, severity in symptom_weights.items():
                if keyword in logged_symptom:
                    score += weight * (severity / 10)
                    matched.append(keyword)
                    break

        if score > 0:
            match_score = round((score / max_score) * 100)
            radar.append({
                "condition": condition,
                "match_score": min(match_score, 100),
                "matched_symptoms": matched,
                "total_logs_considered": len(symptoms)
            })

    radar.sort(key=lambda x: x["match_score"], reverse=True)

    return {
        "disclaimer": "This is NOT a diagnosis. Share this with your doctor.",
        "top_conditions": radar[:3],
        "all_conditions": radar
    }
# ─────────────────────────────────────────
# ROUTE 8 — ANALYZE WITH GROQ AI
# ─────────────────────────────────────────

@router.get("/analyze-symptoms")
def analyze_symptoms():
    symptoms = read_json(FILE)
    if not symptoms:
        return {"message": "No symptoms to analyze"}

    if not GROQ_API_KEY:
        return {"error": "GROQ_API_KEY not set in .env"}

    prompt = f"""
You are a medical data analyst. Analyze these symptom logs.

Symptoms data: {json.dumps(symptoms)}

Return ONLY this JSON with no extra text:
{{
  "pattern_summary": "2-3 sentence summary",
  "recurring_symptoms": ["symptom1", "symptom2"],
  "top_triggers": ["trigger1", "trigger2"],
  "severity_trend": "improving or worsening or stable",
  "urgency_level": "low or medium or high",
  "urgency_reason": "brief reason",
  "recommended_specialist": "type of doctor",
  "key_insight": "most important insight"
}}
"""
    result = ask_groq(prompt)
    try:
        return clean_json(result)
    except Exception:
        return {"raw_analysis": result}

# ─────────────────────────────────────────
# ROUTE 9 — VOICE TO SYMPTOM
# ─────────────────────────────────────────

@router.post("/voice-to-symptom")
def voice_to_symptom(data: VoiceText):
    if not GROQ_API_KEY:
        return {"error": "GROQ_API_KEY not set in .env"}

    result = ask_groq(symptom_extraction_prompt(data.text))
    try:
        extracted = clean_json(result)
        symptoms = read_json(FILE)
        entry = {
            "id": len(symptoms) + 1,
            **extracted,
            "timestamp": now_ist(),
            "source": "voice"
        }
        symptoms.append(entry)
        write_json(FILE, symptoms)
        return {"message": "Voice symptom logged ✅", "extracted": extracted}
    except Exception as e:
        return {"error": str(e), "raw": result}

# ─────────────────────────────────────────
# ROUTE 10 — GENERATE PDF REPORT
# ─────────────────────────────────────────

@router.get("/generate-report")
def generate_report(language: str = Query("en")):
    try:
        from reportlab.lib.pagesizes import letter
        from reportlab.pdfbase import pdfmetrics
        from reportlab.pdfbase.ttfonts import TTFont
        from reportlab.pdfgen import canvas
    except ImportError:
        return {"error": "Run: pip install reportlab"}

    symptoms = read_json(FILE)
    if not symptoms:
        return {"message": "No symptoms to report"}

    is_hindi = language.lower().startswith("hi")
    report_symptoms = translate_report_entries_to_hindi(symptoms) if is_hindi else symptoms

    buffer = io.BytesIO()
    c = canvas.Canvas(buffer, pagesize=letter)
    width, height = letter
    font_regular = "Helvetica"
    font_bold = "Helvetica-Bold"

    if is_hindi:
        try:
            pdfmetrics.registerFont(TTFont("Nirmala", "C:/Windows/Fonts/Nirmala.ttc"))
            font_regular = "Nirmala"
            font_bold = "Nirmala"
        except Exception:
            font_regular = "Helvetica"
            font_bold = "Helvetica-Bold"

    labels = {
        "title": "SheSignal - Doctor's Evidence Pack",
        "generated": "Generated",
        "disclaimer": "This is NOT a diagnosis. For discussion with your doctor only.",
        "log": "Symptom Log",
        "severity": "Severity",
        "trigger": "Trigger",
        "notes": "Notes",
        "summary": "Summary Statistics",
        "total": "Total symptoms logged",
        "average": "Average severity",
        "high": "High severity episodes",
        "filename": "shesignal_report.pdf",
    }

    if is_hindi:
        labels = {
            "title": "SheSignal - डॉक्टर एविडेंस पैक",
            "generated": "बनाया गया",
            "disclaimer": "यह diagnosis नहीं है. इसे केवल डॉक्टर से चर्चा के लिए इस्तेमाल करें.",
            "log": "लक्षण लॉग",
            "severity": "गंभीरता",
            "trigger": "ट्रिगर",
            "notes": "नोट्स",
            "summary": "सारांश",
            "total": "कुल लक्षण",
            "average": "औसत गंभीरता",
            "high": "उच्च गंभीरता वाले एपिसोड",
            "filename": "shesignal_report_hindi.pdf",
        }

    c.setFillColorRGB(0.4, 0.1, 0.5)
    c.rect(0, height - 80, width, 80, fill=True, stroke=False)
    c.setFillColorRGB(1, 1, 1)
    c.setFont(font_bold, 20)
    c.drawString(40, height - 45, labels["title"])
    c.setFont(font_regular, 11)
    c.drawString(40, height - 65, f"{labels['generated']}: {datetime.now().strftime('%d %B %Y')}")

    c.setFillColorRGB(0.8, 0.1, 0.1)
    c.setFont(font_bold, 10)
    draw_wrapped_text(c, labels["disclaimer"], 40, height - 100, 90, 13)

    c.setFillColorRGB(0, 0, 0)
    c.setFont(font_bold, 14)
    c.drawString(40, height - 130, labels["log"])

    y = height - 155
    c.setFont(font_regular, 10)

    for s in report_symptoms:
        if y < 80:
            c.showPage()
            y = height - 60
            c.setFont(font_regular, 10)

        severity = s.get("severity", 0)
        if severity >= 8:
            c.setFillColorRGB(0.8, 0.1, 0.1)
        elif severity >= 5:
            c.setFillColorRGB(0.9, 0.5, 0.0)
        else:
            c.setFillColorRGB(0.1, 0.6, 0.1)

        y = draw_wrapped_text(
            c,
            f"[{s.get('timestamp','')}] {s.get('symptom','')} - {labels['severity']}: {severity}/10",
            40,
            y,
            88,
            14,
        )
        c.setFillColorRGB(0, 0, 0)
        if s.get("trigger"):
            y = draw_wrapped_text(c, f"{labels['trigger']}: {s['trigger']}", 55, y - 2, 82, 13)
        if s.get("notes"):
            y = draw_wrapped_text(c, f"{labels['notes']}: {s['notes']}", 55, y - 2, 82, 13)
        y -= 18

    severities = [s["severity"] for s in symptoms]
    if y > 150:
        c.setFont(font_bold, 14)
        c.drawString(40, y - 20, labels["summary"])
        c.setFont(font_regular, 11)
        c.drawString(40, y - 40, f"{labels['total']}: {len(symptoms)}")
        c.drawString(40, y - 56, f"{labels['average']}: {round(sum(severities)/len(severities), 1)}/10")
        c.drawString(40, y - 72, f"{labels['high']}: {len([s for s in severities if s >= 7])}")

    c.save()
    buffer.seek(0)

    return Response(
        content=buffer.getvalue(),
        media_type="application/pdf",
        headers={"Content-Disposition": f"attachment; filename={labels['filename']}"}
    )
@router.post("/voice-upload")
async def voice_upload(file: UploadFile = File(...)):
    temp_path = f"data/{file.filename}"
    with open(temp_path, "wb") as f:
        f.write(await file.read())

    transcription = transcribe_audio(temp_path)
    os.remove(temp_path)

    if "error" in transcription:
        return transcription

    text = transcription.get("text", "")
    if not text:
        return {"error": "No text transcribed"}

    if not GROQ_API_KEY:
        return {"error": "GROQ_API_KEY not set in .env"}

    result = ask_groq(symptom_extraction_prompt(text))
    try:
        extracted = clean_json(result)
        symptoms = read_json(FILE)
        entry = {
            "id": len(symptoms) + 1,
            **extracted,
            "timestamp": now_ist(),
            "source": "voice"
        }
        symptoms.append(entry)
        write_json(FILE, symptoms)
        save_symptom_graph(extracted["symptom"], extracted["severity"], extracted.get("trigger", ""), extracted.get("notes", ""), entry["timestamp"])
        return {"message": "Voice symptom logged ✅", "transcribed_text": text, "extracted": extracted}
    except Exception as e:
        return {"error": str(e), "raw": result, "transcribed_text": text}


@router.post("/transcribe-voice")
async def transcribe_voice(file: UploadFile = File(...)):
    temp_path = f"data/{file.filename}"
    with open(temp_path, "wb") as f:
        f.write(await file.read())

    transcription = transcribe_audio(temp_path)
    os.remove(temp_path)

    if "error" in transcription:
        return transcription

    text = transcription.get("text", "")
    if not text:
        return {"error": "No text transcribed"}

    english_text = translate_voice_text_to_english(text)

    trigger_keywords = {
        "Food": ["food", "eat", "ate", "lunch", "dinner", "breakfast", "spicy", "dairy", "gluten", "coffee", "chai"],
        "Sleep": ["sleep", "slept", "insomnia", "night", "tired", "exhausted"],
        "Cycle": ["period", "cycle", "cramp", "ovulation", "pms", "bleeding"],
        "Stress": ["stress", "anxious", "anxiety", "workload", "pressure", "panic"],
        "Medication": ["medicine", "medication", "tablet", "pill", "dose", "antibiotic"],
    }
    lower_text = english_text.lower()
    detected_triggers = [
        trigger for trigger, keywords in trigger_keywords.items()
        if any(keyword in lower_text for keyword in keywords)
    ]

    return {
        "message": "Voice transcribed. Review before saving.",
        "transcribed_text": english_text,
        "original_text": text,
        "detected_triggers": detected_triggers,
    }


RESEARCH_LIBRARY = [
    {
        "id": "endometriosis-delay",
        "condition": "Endometriosis",
        "title": "Endometriosis diagnostic delay and symptom patterns",
        "summary": "Research commonly links endometriosis suspicion with chronic pelvic pain, painful periods, bloating, bowel or urinary symptoms around the cycle, and long delays before diagnosis.",
        "keywords": ["pelvic pain", "cramps", "bloating", "fatigue", "back pain", "painful periods", "bowel changes", "urination", "cycle"],
        "source": "PubMed",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/?term=endometriosis+diagnostic+delay+symptoms",
    },
    {
        "id": "pcos-guidelines",
        "condition": "PCOS",
        "title": "PCOS diagnostic criteria, metabolic features, and patient experience",
        "summary": "PCOS research often focuses on irregular periods, acne, weight change, fatigue, excess androgen signs, metabolic risk, and diagnostic criteria used in clinical care.",
        "keywords": ["irregular periods", "bloating", "fatigue", "acne", "weight gain", "cycle", "mood", "skin changes"],
        "source": "PubMed",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/?term=polycystic+ovary+syndrome+diagnosis+criteria+symptoms",
    },
    {
        "id": "lupus-diagnostic-delay",
        "condition": "Lupus",
        "title": "Systemic lupus erythematosus symptoms and diagnostic delay",
        "summary": "Lupus research frequently discusses fatigue, joint pain, rash, fever, headache, flares, and the challenge of recognizing multisystem autoimmune symptoms.",
        "keywords": ["joint pain", "rash", "fever", "fatigue", "headache", "skin changes", "mood"],
        "source": "PubMed",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/?term=systemic+lupus+erythematosus+diagnostic+delay+symptoms",
    },
    {
        "id": "thyroid-symptoms",
        "condition": "Thyroid Disorder",
        "title": "Thyroid dysfunction symptom presentation",
        "summary": "Thyroid research often examines fatigue, weight change, cold intolerance, brain fog, hair changes, mood symptoms, and the need for laboratory confirmation.",
        "keywords": ["weight gain", "cold", "brain fog", "hair loss", "fatigue", "mood", "skin changes"],
        "source": "PubMed",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/?term=thyroid+disorder+fatigue+brain+fog+symptoms",
    },
    {
        "id": "fibromyalgia-central-sensitization",
        "condition": "Fibromyalgia",
        "title": "Fibromyalgia, chronic pain, fatigue, and central sensitization",
        "summary": "Fibromyalgia research commonly covers widespread muscle pain, sleep disturbance, fatigue, brain fog, headaches, and central sensitization mechanisms.",
        "keywords": ["muscle pain", "sleep issues", "brain fog", "headache", "fatigue", "sleep", "stress"],
        "source": "PubMed",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/?term=fibromyalgia+fatigue+brain+fog+central+sensitization",
    },
    {
        "id": "ibs-symptom-patterns",
        "condition": "IBS",
        "title": "IBS symptom patterns and gut-brain triggers",
        "summary": "IBS research frequently studies bloating, cramps, nausea, abdominal pain, bowel changes, stress, food triggers, and gut-brain interaction.",
        "keywords": ["bloating", "cramps", "nausea", "stomach pain", "fatigue", "bowel changes", "food", "stress"],
        "source": "PubMed",
        "source_url": "https://pubmed.ncbi.nlm.nih.gov/?term=irritable+bowel+syndrome+bloating+food+stress+symptoms",
    },
]


@router.get("/research-papers")
def research_papers():
    symptoms = read_json(FILE)
    if not symptoms:
        return {
            "message": "Log symptoms to get research matched to your patterns",
            "disclaimer": "Research relevance is not a diagnosis. Use this to prepare questions for a clinician.",
            "papers": RESEARCH_LIBRARY[:3],
        }

    logged_terms = []
    for symptom in symptoms:
        logged_terms.append(symptom.get("symptom", "").lower())
        logged_terms.append(symptom.get("trigger", "").lower())
        logged_terms.append(symptom.get("notes", "").lower())

    text_blob = " ".join(logged_terms)
    matched = []

    for paper in RESEARCH_LIBRARY:
        hits = [keyword for keyword in paper["keywords"] if keyword.lower() in text_blob]
        if hits:
            overlap_score = min(100, round((len(hits) / len(paper["keywords"])) * 100))
            matched.append({
                **paper,
                "matched_terms": hits,
                "symptom_overlap": overlap_score,
            })

    matched.sort(key=lambda item: item["symptom_overlap"], reverse=True)

    return {
        "disclaimer": "Research relevance is not a diagnosis. It shows symptom overlap with published research topics and should be discussed with a clinician.",
        "papers": matched[:6],
        "total_logs_considered": len(symptoms),
    }
