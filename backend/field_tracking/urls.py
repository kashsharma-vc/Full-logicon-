from django.urls import path
from .views import (
    SiteListView, DailyRouteCreateView, TodayRouteView, CheckInView, 
    AdminLiveOverviewView, SiteVisitFormTemplateView, VisitLogUpdateView, 
    AuditLogListView, OfflineSyncView, AdHocMeetingListCreateView, 
    AdHocMeetingDetailView,
    EmployeeProfileAPIView, AdminEmployeeProfileAPIView,
    LiveEmployeeDetailsView, ClientMeetingAnalyticsView,
    MobileDashboardAPIView, StartMeetingAPIView, EndMeetingAPIView
)

urlpatterns = [
    path('mobile/dashboard/', MobileDashboardAPIView.as_view(), name='mobile-dashboard'),
    path('sites/', SiteListView.as_view(), name='site-list'),
    path('routes/daily/', DailyRouteCreateView.as_view(), name='daily-route-create'),
    path('routes/today/', TodayRouteView.as_view(), name='today-route'),
    path('check-in/', CheckInView.as_view(), name='check-in'),
    path('admin/live/', AdminLiveOverviewView.as_view(), name='admin-live-overview'),
    path('admin/live/<str:employee_id>/', LiveEmployeeDetailsView.as_view(), name='admin-live-details'),
    path('analytics/client-meetings/', ClientMeetingAnalyticsView.as_view(), name='client-meetings-analytics'),
    path('form-template/', SiteVisitFormTemplateView.as_view(), name='form-template'),
    path('visit-log/<int:pk>/', VisitLogUpdateView.as_view(), name='visit-log-update'),
    path('audit-logs/', AuditLogListView.as_view(), name='audit-logs'),
    path('sync/', OfflineSyncView.as_view(), name='offline-sync'),
    path('meetings/', AdHocMeetingListCreateView.as_view(), name='adhoc-meeting-list-create'),
    path('meetings/<int:pk>/', AdHocMeetingDetailView.as_view(), name='adhoc-meeting-detail'),
    path('meetings/<int:pk>/start/', StartMeetingAPIView.as_view(), name='adhoc-meeting-start'),
    path('meetings/<int:pk>/end/', EndMeetingAPIView.as_view(), name='adhoc-meeting-end'),
    path('profile/', EmployeeProfileAPIView.as_view(), name='employee-profile'),
    path('admin/employees/<str:employee_id>/profile/', AdminEmployeeProfileAPIView.as_view(), name='admin-employee-profile'),
]
