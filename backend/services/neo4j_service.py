import os
import certifi
from neo4j import GraphDatabase
from dotenv import load_dotenv

# 🔥 Fix SSL certificate issue (IMPORTANT)
os.environ["SSL_CERT_FILE"] = certifi.where()

load_dotenv()

URI = os.getenv("NEO4J_URI")
USERNAME = os.getenv("NEO4J_USERNAME")
PASSWORD = os.getenv("NEO4J_PASSWORD")

print("URI loaded as:", URI)

# ✅ Clean driver (NO trust, NO encrypted flags)
driver = GraphDatabase.driver(
    URI,
    auth=(USERNAME, PASSWORD)
)

def close_driver():
    driver.close()

def save_symptom_graph(symptom, severity, trigger, notes, timestamp):
    with driver.session() as session:
        session.run(
            """
            CREATE (s:Symptom {
                symptom: $symptom,
                severity: $severity,
                notes: $notes,
                timestamp: $timestamp
            })
            WITH s
            MERGE (t:Trigger {name: $trigger})
            CREATE (s)-[:TRIGGERED_BY]->(t)
            """,
            symptom=symptom,
            severity=severity,
            trigger=trigger if trigger else "unknown",
            notes=notes,
            timestamp=timestamp
        )

def get_all_symptoms_graph():
    with driver.session() as session:
        result = session.run(
            """
            MATCH (s:Symptom)-[:TRIGGERED_BY]->(t:Trigger)
            RETURN s.symptom AS symptom, s.severity AS severity,
                   t.name AS trigger, s.notes AS notes, s.timestamp AS timestamp
            ORDER BY s.timestamp DESC
            """
        )
        return [dict(record) for record in result]

def get_trigger_correlation_graph():
    with driver.session() as session:
        result = session.run(
            """
            MATCH (s:Symptom)-[:TRIGGERED_BY]->(t:Trigger)
            RETURN t.name AS trigger,
                   count(s) AS occurrences,
                   avg(s.severity) AS avg_severity
            ORDER BY avg_severity DESC
            """
        )
        return [dict(record) for record in result]