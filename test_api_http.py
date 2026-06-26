import urllib.request
import json

req = urllib.request.Request('http://127.0.0.1:8000/api/field-tracking/mom-form-template/')
req.add_header('X-User-Role', 'ADMIN')
try:
    response = urllib.request.urlopen(req)
    print("Status:", response.status)
    print(response.read().decode())
except Exception as e:
    print("Error:", e)
