import os, django
os.environ.setdefault('DJANGO_SETTINGS_MODULE', 'config.settings')
django.setup()
from django.test import RequestFactory
from field_tracking.views import AdminLiveOverviewView
from core.models import Employee

request = RequestFactory().get('/api/field-tracking/admin/live/')
view = AdminLiveOverviewView.as_view()
response = view(request)
data = response.data

found = []
for emp in data:
    timeline_sites = [t['site_name'] for t in emp['timeline']]
    if any('Samruddhi' in s for s in timeline_sites):
        found.append(emp['employee_name'])

print(f"Employees with Samruddhi: {found}")
