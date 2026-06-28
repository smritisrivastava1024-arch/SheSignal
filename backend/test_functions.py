from services.neo4j_service import (
    save_symptom_graph,
    get_all_symptoms_graph,
    get_trigger_correlation_graph
)

# 1. TEST INSERT
print("Inserting test data...")
save_symptom_graph(
    symptom="headache",
    severity=5,
    trigger="stress",
    notes="long screen time",
    timestamp="2026-06-19"
)

# 2. TEST READ ALL
print("\nFetching all symptoms...")
data = get_all_symptoms_graph()
for row in data:
    print(row)

# 3. TEST ANALYTICS
print("\nTrigger correlation...")
corr = get_trigger_correlation_graph()
for row in corr:
    print(row)