from pydantic import BaseModel


class SymptomLog(BaseModel):
    symptom: str
    severity: int
    trigger: str
    notes: str