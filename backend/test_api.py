import urllib.request
import json

url = "http://127.0.0.1:8000/api/field-tracking/sites/"
data = {
    "name": "Test Site",
    "address": "123 Test St",
    "latitude": "12.3456",
    "longitude": "78.9101",
    "geofence_radius": "100"
}
data_json = json.dumps(data).encode('utf-8')
req = urllib.request.Request(url, data=data_json, headers={'Content-Type': 'application/json', 'X-User-Role': 'ADMIN'})

try:
    response = urllib.request.urlopen(req)
    print("SUCCESS", response.read().decode('utf-8'))
except urllib.error.HTTPError as e:
    print("ERROR", e.code, e.read().decode('utf-8'))
