from fastapi import FastAPI
from routes.symptom import router

app = FastAPI()

app.include_router(router)


@app.get("/")
def home():
    return {
        "message": "SheSignal Backend Running"
    }