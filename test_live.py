import requests

base_url = "https://fieldops.vibecopilot.ai"
login_url = f"{base_url}/api/auth/login/"

# User we created earlier (assuming it exists on live server? No, we created it locally)
# Wait, let's just test what happens if we call Swagger/OpenAPI schema
schema_url = f"{base_url}/api/schema/"
try:
    schema = requests.get(schema_url).json()
    paths = schema.get("paths", {})
    meeting_path = paths.get("/api/field-tracking/meetings/{id}/", {})
    get_meeting = meeting_path.get("get", {})
    responses = get_meeting.get("responses", {})
    print("Schema for /api/field-tracking/meetings/{id}/:")
    # print(responses)
    print("Successfully fetched schema.")
except Exception as e:
    print(e)
