import os
import certifi

os.environ["SSL_CERT_FILE"] = certifi.where()

from neo4j import GraphDatabase
from dotenv import load_dotenv

load_dotenv()

URI = os.getenv("NEO4J_URI")
USERNAME = os.getenv("NEO4J_USERNAME")
PASSWORD = os.getenv("NEO4J_PASSWORD")

print("URI loaded as:", URI)

driver = GraphDatabase.driver(URI, auth=(USERNAME, PASSWORD))

try:
    with driver.session() as session:
        result = session.run("RETURN 'Connected to Neo4j ✅' AS message")
        for record in result:
            print(record["message"])
except Exception as e:
    print("CONNECTION FAILED:", e)
finally:
    driver.close()