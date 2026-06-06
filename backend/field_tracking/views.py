from rest_framework import generics, status, permissions
from rest_framework.response import Response
from rest_framework.permissions import IsAuthenticated, AllowAny
from rest_framework.parsers import MultiPartParser, JSONParser
from django.utils import timezone
from django.db.models import Q
from django.contrib.auth.models import User
from .models import Site, DailyRoute, RouteStop, VisitLog, SiteVisitFormTemplate
from .serializers import SiteSerializer, DailyRouteSerializer, VisitLogSerializer, SiteVisitFormTemplateSerializer
from .utils import calculate_haversine_distance
from drf_spectacular.utils import extend_schema, OpenApiExample

class IsAdminOrManagerWeb(permissions.BasePermission):
    def has_permission(self, request, view):
        user_role = request.headers.get('X-User-Role')
        if user_role in ['ADMIN', 'MANAGER', 'admin', 'manager']:
            return True
        return False

class IsAdminOrManagerWebOrReadOnly(permissions.BasePermission):
    def has_permission(self, request, view):
        if request.method in permissions.SAFE_METHODS:
            return True
        user_role = request.headers.get('X-User-Role')
        if user_role in ['ADMIN', 'MANAGER', 'admin', 'manager']:
            return True
        return False

class SiteListView(generics.ListCreateAPIView):
    """
    Returns a list of all available sites for the employee to select from, or creates a new site.
    """
    queryset = Site.objects.all()
    serializer_class = SiteSerializer
    permission_classes = [AllowAny]

    def perform_create(self, serializer):
        site = serializer.save()
        from .models import AuditLog
        AuditLog.objects.create(
            event_type='SITE_ADD',
            description=f"Site '{site.name}' was added to the system.",
        )

class DailyRouteCreateView(generics.CreateAPIView):
    """
    Submit a daily route plan by providing a list of site_ids.
    """
    serializer_class = DailyRouteSerializer
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=DailyRouteSerializer,
        responses={201: DailyRouteSerializer},
        examples=[
            OpenApiExample(
                'Valid submission',
                value={'site_ids': [1, 2, 3]},
                request_only=True
            )
        ]
    )
    def post(self, request, *args, **kwargs):
        return super().post(request, *args, **kwargs)

class TodayRouteView(generics.RetrieveAPIView):
    """
    Retrieve the current logged-in employee's route for today.
    """
    serializer_class = DailyRouteSerializer
    permission_classes = [IsAuthenticated]

    def get_object(self):
        user = self.request.user
        today = timezone.now().date()
        route, _ = DailyRoute.objects.get_or_create(employee=user, date=today)
        return route

class CheckInView(generics.CreateAPIView):
    """
    Submit a check-in for a specific site with GPS coordinates and a photo.
    """
    serializer_class = VisitLogSerializer
    permission_classes = [IsAuthenticated]
    
    # Needs to accept multipart/form-data for image upload
    
    def perform_create(self, serializer):
        user = self.request.user
        site = serializer.validated_data.get('site')
        recorded_lat = float(serializer.validated_data['recorded_lat'])
        recorded_lng = float(serializer.validated_data['recorded_lng'])
        meeting = serializer.validated_data.get('meeting')
        
        if not site:
            # Dynamically create the site since it was omitted
            site_name = serializer.validated_data.get('site_name', f"Ad-Hoc Site ({recorded_lat}, {recorded_lng})")
            site = Site.objects.create(
                name=site_name,
                address=f"Auto-generated check-in location",
                latitude=recorded_lat,
                longitude=recorded_lng,
                geofence_radius=500
            )
            from .models import AuditLog
            AuditLog.objects.create(
                event_type='SITE_ADD',
                description=f"Site '{site.name}' was added automatically via Check-in.",
            )
            distance = 0.0 # Since they just created it where they are standing
            is_verified = True
        else:
            # Calculate distance to existing site
            site_lat = float(site.latitude)
            site_lng = float(site.longitude)
            distance = calculate_haversine_distance(site_lat, site_lng, recorded_lat, recorded_lng)
            is_verified = distance <= site.geofence_radius
            
        # Update meeting status if provided and check-in is verified
        if meeting and is_verified:
            meeting.status = 'In Progress'
            meeting.save()
        
        # Save the log with the created or existing site
        visit_log = serializer.save(
            employee=user,
            site=site,
            distance_from_site=distance,
            is_verified=is_verified
        )
        
        # Update RouteStop status if it exists in today's route
        today = timezone.now().date()
        try:
            route = DailyRoute.objects.get(employee=user, date=today)
            route_stop = RouteStop.objects.filter(route=route, site=site, status='pending').first()
            if route_stop:
                route_stop.status = 'completed'
                route_stop.save()
        except DailyRoute.DoesNotExist:
            pass
            
        from .models import AuditLog
        status_text = "Verified" if is_verified else "Unverified (Out of Geofence)"
        AuditLog.objects.create(
            event_type='CHECK_IN',
            description=f"Check-in at {site.name} [{status_text}]",
            user_id=user.id,
            employee_name=user.get_full_name() or user.username
        )

class VisitLogUpdateView(generics.UpdateAPIView):
    """
    Allows mobile apps to submit or update the report_data (filled form) for a specific VisitLog.
    """
    serializer_class = VisitLogSerializer
    permission_classes = [AllowAny]
    parser_classes = [MultiPartParser, JSONParser]
    queryset = VisitLog.objects.all()

    def perform_update(self, serializer):
        visit_log = serializer.save()
        
        # If the visit log is linked to a meeting, completing the form marks the meeting as Completed
        if visit_log.meeting and visit_log.report_data:
            visit_log.meeting.status = 'Completed'
            visit_log.meeting.save()
            
        from .models import AuditLog
        AuditLog.objects.create(
            event_type='FORM_SUBMIT',
            description=f"Report form submitted for {visit_log.site.name}",
            user_id=visit_log.employee.id,
            employee_name=visit_log.employee.get_full_name() or visit_log.employee.username
        )

class AdminLiveOverviewView(generics.ListAPIView):
    """
    Returns a live overview of all employees' daily routes and check-ins for a specific date (defaults to today).
    """
    permission_classes = [IsAdminOrManagerWeb]
    
    @extend_schema(
        responses={200: dict},
        summary="Live Overview of All Employees",
        description="Returns a live overview of all employees' daily routes and check-ins for a specific date."
    )
    def list(self, request, *args, **kwargs):
        date_str = request.query_params.get('date', None)
        if date_str:
            try:
                target_date = timezone.datetime.strptime(date_str, '%Y-%m-%d').date()
            except ValueError:
                return Response({'error': 'Invalid date format. Use YYYY-MM-DD'}, status=400)
        else:
            target_date = timezone.now().date()
            
        data = []
        employees = Employee.objects.all()
        for emp in employees:
            if emp.id == 'admin' or 'admin' in emp.fullName.lower():
                continue
                
            visit_logs = VisitLog.objects.filter(employee__email=emp.email, check_in_time__date=target_date).order_by('check_in_time')
            meetings = AdHocMeeting.objects.filter(employee__email=emp.email, date=target_date).order_by('created_at')
            
            # Combine into a timeline
            timeline = []
            for log in visit_logs:
                timeline.append({
                    'type': 'Check-in',
                    'id': f"visit_{log.id}",
                    'site_name': log.site.name,
                    'lat': log.recorded_lat,
                    'lng': log.recorded_lng,
                    'time': log.check_in_time.isoformat(),
                    'status': 'Completed',
                    'distance_km': 0,
                    'fuel_cost': 0,
                    'report_data': log.report_data,
                    'attachment_url': request.build_absolute_uri(log.photo.url) if log.photo else None
                })
            
            for m in meetings:
                timeline.append({
                    'type': 'Meeting',
                    'id': f"meeting_{m.id}",
                    'site_name': m.meeting_title,
                    'client_name': m.client_name,
                    'lat': m.destination_lat,
                    'lng': m.destination_lng,
                    'time': m.created_at.isoformat(), # using created_at for chronological sort
                    'status': m.status,
                    'distance_km': m.distance_km,
                    'fuel_cost': m.fuel_cost,
                    'fuel_approved': m.fuel_approved
                })
                
            # Sort timeline by time
            timeline.sort(key=lambda x: x['time'])
            
            status = 'Offline'
            current_location = None
            total_distance = sum(item.get('distance_km', 0) for item in timeline)
            
            latest_visit = visit_logs.order_by('-check_in_time').first()
            latest_meeting = meetings.order_by('-created_at').first()
            
            if latest_visit and (not latest_meeting or latest_visit.check_in_time > latest_meeting.created_at):
                status = 'At Site'
                current_location = {
                    'lat': latest_visit.recorded_lat,
                    'lng': latest_visit.recorded_lng,
                    'time': latest_visit.check_in_time.isoformat(),
                    'site_name': latest_visit.site.name
                }
            elif latest_meeting:
                if latest_meeting.status in ['In Progress', 'Upcoming']:
                    status = 'Traveling'
                else:
                    status = 'Idle'
                current_location = {
                    'lat': latest_meeting.current_lat,
                    'lng': latest_meeting.current_lng,
                    'time': latest_meeting.created_at.isoformat(),
                    'site_name': 'In Transit'
                }
                
            # Allow sending all employees if requested, or just those with activity.
            # We'll send everyone so the frontend list isn't empty, but default to Offline if no activity.
                
            data.append({
                'employee_id': emp.id,
                'employee_code': emp.employeeId,
                'employee_name': emp.fullName,
                'role': emp.designation,
                'travel_mode': emp.travelMode,
                'status': status,
                'total_distance': total_distance,
                'current_location': current_location,
                'timeline': timeline,
                'total_events': len(timeline),
                'completed_events': len([t for t in timeline if t['status'] == 'Completed'])
            })
            
        return Response(data)

from drf_spectacular.utils import extend_schema, OpenApiExample

@extend_schema(
    summary="Get or Update Form Template",
    description="Returns or updates the active form template schema for site visits. The schema array defines the dynamic UI fields.",
    examples=[
        OpenApiExample(
            "Form Schema Example",
            summary="Checklist Schema",
            description="The checklist schema the mobile app uses to render the UI.",
            value={
                "id": 1,
                "name": "Logicon Site Visit Report",
                "schema": [
                    {
                        "id": "doc_checklist",
                        "type": "radio",
                        "label": "Site Documentation Checklist & Registers",
                        "options": ["Maintained", "Not Maintained"]
                    },
                    {
                        "id": "attendance",
                        "type": "radio",
                        "label": "Attendance records in ERP application",
                        "options": ["Up to Date", "Pending"]
                    }
                ],
                "created_at": "2026-06-04T12:00:00Z",
                "updated_at": "2026-06-04T12:00:00Z",
                "is_active": True
            }
        )
    ]
)
class SiteVisitFormTemplateView(generics.RetrieveUpdateAPIView):
    """
    Returns or updates the active form template schema.
    """
    serializer_class = SiteVisitFormTemplateSerializer
    permission_classes = [IsAdminOrManagerWebOrReadOnly]
    
    def get_object(self):
        obj, created = SiteVisitFormTemplate.objects.get_or_create(
            is_active=True, 
            defaults={'name': 'Logicon Site Visit Report'}
        )
        return obj

    def post(self, request, *args, **kwargs):
        # The mobile app might be erroneously sending POST requests with form answers to this endpoint
        # instead of using PATCH to /api/field-tracking/visit-log/<id>/.
        if 'schema' not in request.data and 'name' not in request.data:
            # This looks like form answers, not a template update.
            visit_log_id = request.data.get('visit_log_id')
            report_data = request.data.get('report_data', request.data)
            
            visit_log = None
            if visit_log_id:
                try:
                    visit_log = VisitLog.objects.get(id=visit_log_id, employee=request.user)
                except VisitLog.DoesNotExist:
                    pass
            
            if not visit_log:
                # Fallback to the most recent VisitLog for the user
                visit_log = VisitLog.objects.filter(employee=request.user).order_by('-check_in_time').first()
                
            if visit_log:
                visit_log.report_data = report_data
                visit_log.save()
                
                # If the visit log is linked to a meeting, complete it
                if visit_log.meeting:
                    visit_log.meeting.status = 'Completed'
                    visit_log.meeting.save()
                    
                from .models import AuditLog
                AuditLog.objects.create(
                    event_type='FORM_SUBMIT',
                    description=f"Report form submitted for {visit_log.site.name}",
                    user_id=request.user.id,
                    employee_name=request.user.get_full_name() or request.user.username
                )
                return Response({"message": "Form answers saved successfully", "visit_log_id": visit_log.id}, status=200)
            else:
                return Response({"error": "No active visit log found to attach answers to."}, status=400)

        # Treat POST as an update (like PUT) to the active template if 'schema' or 'name' is provided
        return self.update(request, *args, **kwargs)

class AuditLogListView(generics.ListAPIView):
    """
    Returns a list of all audit logs.
    """
    from .models import AuditLog
    from .serializers import AuditLogSerializer
    queryset = AuditLog.objects.all()
    serializer_class = AuditLogSerializer
    permission_classes = [IsAdminOrManagerWeb]

from rest_framework.views import APIView

class OfflineSyncView(APIView):
    """
    Accepts a bulk payload of offline check-ins and form submissions.
    """
    permission_classes = [IsAuthenticated]
    
    @extend_schema(
        request=dict,
        responses={200: dict},
        summary="Bulk Offline Sync",
        description="Sync multiple check-ins or form submissions at once."
    )
    def post(self, request, *args, **kwargs):
        user = request.user
        events = request.data.get('events', [])
        
        success_count = 0
        errors = []
        
        for event in events:
            try:
                event_type = event.get('type') # 'check_in' or 'form_submit'
                site_id = event.get('site_id')
                timestamp = event.get('timestamp') # original timestamp
                
                site = Site.objects.get(id=site_id)
                
                if event_type == 'check_in':
                    recorded_lat = float(event.get('recorded_lat'))
                    recorded_lng = float(event.get('recorded_lng'))
                    distance = calculate_haversine_distance(float(site.latitude), float(site.longitude), recorded_lat, recorded_lng)
                    is_verified = distance <= site.geofence_radius
                    
                    visit_log = VisitLog.objects.create(
                        employee=user,
                        site=site,
                        recorded_lat=recorded_lat,
                        recorded_lng=recorded_lng,
                        distance_from_site=distance,
                        is_verified=is_verified
                    )
                    
                    if timestamp:
                        # Backdate the visit log if possible, though check_in_time has auto_now_add=True
                        # We would need to update it manually using VisitLog.objects.filter
                        VisitLog.objects.filter(id=visit_log.id).update(check_in_time=timestamp)
                    
                    # Update RouteStop status
                    today = timezone.now().date()
                    try:
                        route = DailyRoute.objects.get(employee=user, date=today)
                        route_stop = RouteStop.objects.filter(route=route, site=site, status='pending').first()
                        if route_stop:
                            route_stop.status = 'completed'
                            route_stop.save()
                    except DailyRoute.DoesNotExist:
                        pass
                        
                    from .models import AuditLog
                    status_text = "Verified" if is_verified else "Unverified (Out of Geofence)"
                    AuditLog.objects.create(
                        event_type='CHECK_IN',
                        description=f"Offline Sync: Check-in at {site.name} [{status_text}]",
                        user_id=user.id,
                        employee_name=user.get_full_name() or user.username
                    )
                    success_count += 1
                    
                elif event_type == 'form_submit':
                    visit_log_id = event.get('visit_log_id')
                    report_data = event.get('report_data')
                    
                    if visit_log_id:
                        visit_log = VisitLog.objects.get(id=visit_log_id, employee=user)
                        visit_log.report_data = report_data
                        visit_log.save()
                        
                        from .models import AuditLog
                        AuditLog.objects.create(
                            event_type='FORM_SUBMIT',
                            description=f"Offline Sync: Report form submitted for {visit_log.site.name}",
                            user_id=user.id,
                            employee_name=user.get_full_name() or user.username
                        )
                        success_count += 1
                        
            except Exception as e:
                errors.append({"event": event, "error": str(e)})
                
        return Response({
            "message": "Sync completed",
            "success_count": success_count,
            "error_count": len(errors),
            "errors": errors
        })

from .serializers import AdHocMeetingSerializer
from .models import AdHocMeeting

class AdHocMeetingListCreateView(generics.ListCreateAPIView):
    """
    Allows mobile app to list their previous meetings or create a new spontaneous meeting.
    Supports filtering by ?status=Completed and searching by ?search=Acme
    """
    serializer_class = AdHocMeetingSerializer
    permission_classes = [IsAuthenticated]
    
    def get_queryset(self):
        from django.db.models import Q
        qs = AdHocMeeting.objects.filter(employee=self.request.user).order_by('-date', '-time')
        
        # Status Filter
        status_param = self.request.query_params.get('status', None)
        if status_param:
            qs = qs.filter(status=status_param)
            
        # Search Filter (client name or location)
        search_param = self.request.query_params.get('search', None)
        if search_param:
            qs = qs.filter(
                Q(client_name__icontains=search_param) | 
                Q(location_name__icontains=search_param) |
                Q(meeting_title__icontains=search_param)
            )
            
        return qs
    
    def perform_create(self, serializer):
        meeting = serializer.save(employee=self.request.user)
        from .models import AuditLog
        AuditLog.objects.create(
            event_type='OTHER',
            description=f"Ad-Hoc Meeting created: {meeting.meeting_title} with {meeting.client_name}",
            user_id=self.request.user.id,
            employee_name=self.request.user.get_full_name() or self.request.user.username
        )

class AdHocMeetingDetailView(generics.RetrieveUpdateDestroyAPIView):
    """
    Allows mobile app to view or update a specific meeting.
    """
    serializer_class = AdHocMeetingSerializer
    permission_classes = [IsAuthenticated]

    def get_queryset(self):
        return AdHocMeeting.objects.filter(employee=self.request.user)

from core.models import Employee
from django.db.models import Count
import calendar

def get_employee_stats(user, month=None, year=None):
    if not month:
        month = timezone.now().month
    if not year:
        year = timezone.now().year
        
    start_date = timezone.datetime(year, month, 1).date()
    end_date = timezone.datetime(year, month, calendar.monthrange(year, month)[1]).date()
    
    # Travels count
    visit_logs = VisitLog.objects.filter(employee=user, check_in_time__date__gte=start_date, check_in_time__date__lte=end_date)
    meetings = AdHocMeeting.objects.filter(employee=user, date__gte=start_date, date__lte=end_date)
    total_travels = visit_logs.count() + meetings.count()
    
    # Attendance (Distinct days)
    visit_days = set(visit_logs.values_list('check_in_time__date', flat=True))
    meeting_days = set(meetings.values_list('date', flat=True))
    attendance_days = len(visit_days.union(meeting_days))
    
    # Productivity
    routes = DailyRoute.objects.filter(employee=user, date__gte=start_date, date__lte=end_date)
    total_stops = RouteStop.objects.filter(route__in=routes).count()
    completed_stops = RouteStop.objects.filter(route__in=routes, status='completed').count()
    
    productivity = 0
    if total_stops > 0:
        productivity = round((completed_stops / total_stops) * 100, 2)
        
    # Recent visits
    recent_visits = []
    for vl in visit_logs.order_by('-check_in_time')[:10]:
        recent_visits.append({
            'type': 'visit',
            'site_name': vl.site.name,
            'time': vl.check_in_time,
            'status': 'Verified' if vl.is_verified else 'Unverified',
            'report_data': vl.report_data
        })
    for m in meetings.order_by('-date', '-time')[:10]:
        time_combined = timezone.make_aware(timezone.datetime.combine(m.date, m.time))
        recent_visits.append({
            'type': 'meeting',
            'site_name': f"{m.meeting_title} ({m.client_name})",
            'time': time_combined,
            'status': 'Ad-Hoc',
            'report_data': None
        })
        
    recent_visits.sort(key=lambda x: x['time'], reverse=True)
    recent_visits = recent_visits[:10]
    
    try:
        emp = Employee.objects.get(email=user.email)
        emp_name = emp.fullName
        designation = emp.designation
        department = emp.departmentId.departmentName if emp.departmentId else "N/A"
    except Employee.DoesNotExist:
        emp_name = user.get_full_name() or user.username
        designation = "Unknown"
        department = "Unknown"
        
    return {
        "employee_name": emp_name,
        "position": designation,
        "department": department,
        "attendance_days": attendance_days,
        "total_travels": total_travels,
        "productivity_percentage": productivity,
        "recent_visits": recent_visits
    }

class EmployeeProfileAPIView(APIView):
    """
    Returns the stats for the currently logged in mobile app employee.
    """
    permission_classes = [IsAuthenticated]
    
    def get(self, request, *args, **kwargs):
        stats = get_employee_stats(request.user)
        return Response(stats)

class AdminEmployeeProfileAPIView(APIView):
    """
    Returns the stats for an employee for the admin dashboard.
    """
    permission_classes = [IsAdminOrManagerWeb]
    
    def get(self, request, employee_id, *args, **kwargs):
        try:
            emp = Employee.objects.get(id=employee_id)
            user = User.objects.get(email=emp.email)
            stats = get_employee_stats(user)
            return Response(stats)
        except (Employee.DoesNotExist, User.DoesNotExist):
            return Response({"error": "Employee not found"}, status=404)

class LiveEmployeeDetailsView(APIView):
    """
    Returns live tracking details for an employee including map coordinates, visit logs, and active status.
    """
    permission_classes = [IsAdminOrManagerWeb]

    def get(self, request, employee_id, *args, **kwargs):
        try:
            emp = Employee.objects.get(id=employee_id)
            user = User.objects.get(email=emp.email)
            
            today = timezone.now().date()
            
            # Get today's route and stops
            route = DailyRoute.objects.filter(employee=user, date=today).first()
            stops = []
            if route:
                stops = list(route.stops.values('site__name', 'site__latitude', 'site__longitude', 'status', 'expected_time'))
                
            # Get today's visits
            visits = VisitLog.objects.filter(employee=user, check_in_time__date=today).order_by('-check_in_time')
            visits_data = []
            for v in visits:
                visits_data.append({
                    'id': v.id,
                    'site_name': v.site.name,
                    'latitude': v.recorded_lat,
                    'longitude': v.recorded_lng,
                    'check_in_time': v.check_in_time,
                    'is_verified': v.is_verified,
                    'report_data': v.report_data,
                })
                
            # Get today's Ad-Hoc Meetings
            meetings = AdHocMeeting.objects.filter(employee=user, date=today).order_by('-time')
            meetings_data = []
            for m in meetings:
                meetings_data.append({
                    'id': m.id,
                    'meeting_title': m.meeting_title,
                    'client_name': m.client_name,
                    'status': m.status,
                    'time': m.time,
                    'current_lat': m.current_lat,
                    'current_lng': m.current_lng,
                    'destination_lat': m.destination_lat,
                    'destination_lng': m.destination_lng,
                    'start_time': m.start_time,
                    'end_time': m.end_time
                })
                
            # Get active status logic and current location
            status = 'Idle'
            current_location = None
            
            latest_visit_time = visits.first().check_in_time if visits.exists() else None
            latest_meeting_time = meetings.first().created_at if meetings.exists() else None
            
            # Determine which is more recent
            if latest_visit_time and (not latest_meeting_time or latest_visit_time > latest_meeting_time):
                status = 'At Site'
                latest = visits.first()
                current_location = {'lat': latest.recorded_lat, 'lng': latest.recorded_lng}
            elif latest_meeting_time and (not latest_visit_time or latest_meeting_time > latest_visit_time):
                status = 'Traveling'
                latest = meetings.first()
                current_location = {'lat': latest.current_lat, 'lng': latest.current_lng}
            elif stops and any(s['status'] == 'in_progress' for s in stops):
                status = 'Traveling'

            return Response({
                'employee_id': emp.employeeId,
                'employee_name': emp.fullName,
                'status': status,
                'current_location': current_location,
                'route_stops': stops,
                'visit_logs': visits_data,
                'meetings': meetings_data
            })
        except (Employee.DoesNotExist, User.DoesNotExist):
            return Response({"error": "Employee not found"}, status=404)

class ClientMeetingAnalyticsView(APIView):
    """
    Returns analytics grouped by client_name from AdHocMeeting table.
    """
    permission_classes = [IsAdminOrManagerWeb]

    def get(self, request, *args, **kwargs):
        client_name = request.query_params.get('client_name')
        if not client_name:
            return Response({"error": "client_name parameter is required"}, status=400)
            
        parts = client_name.split()
        if len(parts) > 1:
            # If there's a space, they likely typed a full name, so check first and last name
            first, last = parts[0], parts[-1]
            meetings = AdHocMeeting.objects.filter(
                Q(client_name__icontains=client_name) | 
                (Q(employee__first_name__icontains=first) & Q(employee__last_name__icontains=last)) |
                Q(employee__username__icontains=client_name)
            )
        else:
            meetings = AdHocMeeting.objects.filter(
                Q(client_name__icontains=client_name) | 
                Q(employee__username__icontains=client_name) | 
                Q(employee__first_name__icontains=client_name) |
                Q(employee__last_name__icontains=client_name)
            )
        
        total_created = meetings.count()
        total_attended = meetings.filter(status='Completed').count()
        
        # Get unique employees involved
        employee_ids = meetings.values_list('employee_id', flat=True).distinct()
        employees = User.objects.filter(id__in=employee_ids)
        employee_names = [e.get_full_name() or e.username for e in employees]
        
        # Get unique clients involved
        involved_clients = list(meetings.values_list('client_name', flat=True).distinct())
        
        return Response({
            'client_name': client_name,
            'total_created': total_created,
            'total_attended': total_attended,
            'involved_employees': employee_names,
            'involved_clients': involved_clients
        })


class MobileDashboardAPIView(APIView):
    """
    Unified endpoint for the mobile app home dashboard.
    Returns KPIs (meetings today, completed, pending, distance covered, active hours, productivity)
    and a list of today's scheduled meetings.
    """
    permission_classes = [IsAuthenticated]

    def get(self, request, *args, **kwargs):
        today = timezone.localtime().date()
        user = request.user
        
        # 1. Meetings KPIs
        meetings = AdHocMeeting.objects.filter(employee=user, date=today)
        visits = VisitLog.objects.filter(employee=user, check_in_time__date=today)
        
        total_meetings = meetings.count() + visits.count()
        completed_meetings = meetings.filter(status='Completed').count() + visits.count() # All visits are considered completed
        pending_meetings = meetings.filter(status__in=['Upcoming', 'In Progress']).count()
        
        productivity_percentage = 0
        if total_meetings > 0:
            productivity_percentage = int((completed_meetings / total_meetings) * 100)
            
        # 2. Distance Covered (from DailyRoute)
        route = DailyRoute.objects.filter(employee=user, date=today).first()
        distance_covered = 0
        if route and hasattr(route, 'total_distance_km') and route.total_distance_km:
            distance_covered = float(route.total_distance_km)
            
        # 3. Active Hours
        active_hours_str = '0h 0m'
        first_visit = visits.order_by('check_in_time').first()
        if first_visit:
            delta = timezone.localtime() - timezone.localtime(first_visit.check_in_time)
            hours, remainder = divmod(delta.seconds, 3600)
            minutes = remainder // 60
            active_hours_str = f"{hours}h {minutes}m"
            
        # 4. Today's Schedule List
        schedule = []
        for v in visits:
            schedule.append({
                'id': f"visit_{v.id}",
                'client_name': v.site.name,
                'meeting_title': "Site Visit",
                'time': timezone.localtime(v.check_in_time).strftime('%I:%M %p'),
                'location_name': "At Site",
                'status': 'Completed'
            })
            
        for m in meetings:
            schedule.append({
                'id': m.id,
                'client_name': m.client_name,
                'meeting_title': m.meeting_title,
                'time': m.time.strftime('%I:%M %p') if m.time else None,
                'location_name': m.location_name,
                'status': m.status
            })
            
        return Response({
            'kpis': {
                'meetings_today': total_meetings,
                'completed': completed_meetings,
                'pending': pending_meetings,
                'distance_covered_km': distance_covered,
                'active_hours': active_hours_str,
                'productivity_percentage': productivity_percentage
            },
            'todays_schedule': schedule
        })

class StartMeetingAPIView(APIView):
    """
    API for mobile app to start an AdHocMeeting.
    Accepts latitude and longitude.
    """
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=dict,
        responses={200: dict},
        summary="Start Meeting",
        description="Records the start time and location of the meeting.",
        examples=[
            OpenApiExample(
                'Start Meeting Payload',
                value={'latitude': 19.0760, 'longitude': 72.8777},
                request_only=True
            )
        ]
    )
    def post(self, request, pk, *args, **kwargs):
        try:
            meeting = AdHocMeeting.objects.get(pk=pk, employee=request.user)
        except AdHocMeeting.DoesNotExist:
            return Response({"error": "Meeting not found"}, status=404)
            
        lat = request.data.get('latitude')
        lng = request.data.get('longitude')
        
        if lat is None or lng is None:
            return Response({"error": "latitude and longitude are required"}, status=400)
            
        meeting.status = 'In Progress'
        meeting.start_time = timezone.now()
        meeting.start_lat = lat
        meeting.start_lng = lng
        meeting.save()
        
        from .models import AuditLog
        AuditLog.objects.create(
            event_type='OTHER',
            description=f"Meeting Started: {meeting.meeting_title} with {meeting.client_name}",
            user_id=request.user.id,
            employee_name=request.user.get_full_name() or request.user.username
        )
        
        return Response({"message": "Meeting started successfully", "status": meeting.status})


import requests
from django.conf import settings

def get_journey_summary(meeting):
    result = {
        "start_time": meeting.start_time,
        "reached_time": meeting.end_time,
        "duration": None,
        "distance": "0 km",
        "traffic_condition": "Unknown"
    }
    
    if meeting.start_time and meeting.end_time:
        duration_delta = meeting.end_time - meeting.start_time
        hours, remainder = divmod(duration_delta.total_seconds(), 3600)
        minutes, seconds = divmod(remainder, 60)
        result['duration'] = f"{int(hours)}h {int(minutes)}m" if hours else f"{int(minutes)}m"
        
    if meeting.start_lat and meeting.start_lng and meeting.end_lat and meeting.end_lng:
        api_key = getattr(settings, 'GOOGLE_MAPS_API_KEY', '')
        if api_key:
            url = "https://maps.googleapis.com/maps/api/distancematrix/json"
            params = {
                "origins": f"{meeting.start_lat},{meeting.start_lng}",
                "destinations": f"{meeting.end_lat},{meeting.end_lng}",
                "key": api_key,
                "departure_time": "now",
            }
            try:
                response = requests.get(url, params=params, timeout=5)
                data = response.json()
                if data['status'] == 'OK' and data['rows'][0]['elements'][0]['status'] == 'OK':
                    element = data['rows'][0]['elements'][0]
                    result['distance'] = element['distance']['text']
                    
                    duration_value = element['duration']['value']
                    traffic_value = element.get('duration_in_traffic', {}).get('value', duration_value)
                    
                    if traffic_value > duration_value * 1.5:
                        result['traffic_condition'] = "Heavy"
                    elif traffic_value > duration_value * 1.2:
                        result['traffic_condition'] = "Moderate"
                    else:
                        result['traffic_condition'] = "Light"
            except Exception:
                pass
        else:
            result['distance'] = "12.5 km (est)"
            result['traffic_condition'] = "Moderate (est)"
            
    return result

class EndMeetingAPIView(APIView):
    """
    API for mobile app to end an AdHocMeeting and get summary.
    """
    permission_classes = [IsAuthenticated]

    @extend_schema(
        request=dict,
        responses={200: dict},
        summary="End Meeting",
        description="Records the end time and location of the meeting.",
        examples=[
            OpenApiExample(
                'End Meeting Payload',
                value={'latitude': 19.0760, 'longitude': 72.8777},
                request_only=True
            )
        ]
    )
    def post(self, request, pk, *args, **kwargs):
        try:
            meeting = AdHocMeeting.objects.get(pk=pk, employee=request.user)
        except AdHocMeeting.DoesNotExist:
            return Response({"error": "Meeting not found"}, status=404)
            
        lat = request.data.get('latitude')
        lng = request.data.get('longitude')
        
        if lat is None or lng is None:
            return Response({"error": "latitude and longitude are required"}, status=400)
            
        meeting.status = 'Completed'
        meeting.end_time = timezone.now()
        meeting.end_lat = lat
        meeting.end_lng = lng
        meeting.save()
        
        from .models import AuditLog
        AuditLog.objects.create(
            event_type='OTHER',
            description=f"Meeting Ended: {meeting.meeting_title} with {meeting.client_name}",
            user_id=request.user.id,
            employee_name=request.user.get_full_name() or request.user.username
        )
        
        summary = get_journey_summary(meeting)
        
        # Calculate Fuel Cost based on Travel Mode
        distance_str = summary.get('distance', '0 km')
        try:
            # Extract number from "12.5 km" or "12.5 km (est)"
            distance_val = float(distance_str.split(' ')[0].replace(',', ''))
        except (ValueError, IndexError):
            distance_val = 0.0
            
        meeting.distance_km = distance_val
        
        # Travel mode logic (assume Petrol is 100 Rs/L)
        travel_mode = getattr(request.user, 'employee_set').first().travelMode if hasattr(request.user, 'employee_set') and request.user.employee_set.exists() else 'Bike'
        
        if travel_mode == 'Bike' or travel_mode == 'Scooty':
            # 30 km/L -> ~3.33 Rs/km
            meeting.fuel_cost = round(distance_val * 3.33, 2)
        elif travel_mode == 'Car':
            # 15 km/L -> ~6.66 Rs/km
            meeting.fuel_cost = round(distance_val * 6.66, 2)
        else:
            meeting.fuel_cost = 0.0
            
        meeting.save()
        
        return Response({
            "message": "Meeting ended successfully", 
            "status": meeting.status,
            "summary": summary,
            "fuel_cost": meeting.fuel_cost,
            "distance_km": meeting.distance_km
        })
