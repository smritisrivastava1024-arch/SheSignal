from fastapi import APIRouter
from pydantic import BaseModel
import json
import os
from datetime import datetime


router = APIRouter()

FILE = "data/symptoms.json"


class Symptom(BaseModel):
    symptom: str
    severity: int
    trigger: str = ""
    notes: str = ""


# ---------- LOG SYMPTOM ----------
@router.post("/log-symptom")
def log_symptom(data: Symptom):

    timestamp = datetime.now().strftime("%d-%m-%Y %H:%M")

    entry = {
        "symptom": data.symptom,
        "severity": data.severity,
        "trigger": data.trigger,
        "notes": data.notes,
        "timestamp": timestamp
    }

    if not os.path.exists(FILE):
        with open(FILE, "w") as f:
            json.dump([], f)

    with open(FILE, "r") as f:
        logs = json.load(f)

    logs.append(entry)

    with open(FILE, "w") as f:
        json.dump(logs, f, indent=4)

    return {
        "message": "saved"
    }


# ---------- GET ALL LOGS ----------
@router.get("/get-patterns")
def get_patterns():

    if not os.path.exists(FILE):
        return {
            "total_logs": 0,
            "data": []
        }

    with open(FILE, "r") as f:
        logs = json.load(f)

    return {
        "total_logs": len(logs),
        "data": logs
    }


# ---------- SUMMARY ----------
@router.get("/summary")
def summary():

    if not os.path.exists(FILE):
        return {
            "patterns_found": 0,
            "summary": {}
        }

    with open(FILE, "r") as f:
        logs = json.load(f)

    result = {}

    for log in logs:

        symptom = log.get("symptom")
        trigger = log.get("trigger", "unknown")

        key = f"{symptom} | {trigger}"

        if key not in result:

            result[key] = {
                "symptom": symptom,
                "trigger": trigger,
                "count": 1,
                "timestamps": [
                    log.get("timestamp")
                ]
            }

        else:

            result[key]["count"] += 1

            result[key]["timestamps"].append(
                log.get("timestamp")
            )

    return {
        "patterns_found": len(result),
        "summary": result
    }