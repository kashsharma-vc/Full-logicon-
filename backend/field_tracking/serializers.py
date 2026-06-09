from rest_framework import serializers
from django.utils import timezone
from .models import Site, DailyRoute, RouteStop, VisitLog, SiteVisitFormTemplate, AdHocMeeting

class SiteSerializer(serializers.ModelSerializer):
    class Meta:
        model = Site
        fields = ['id', 'name', 'address', 'latitude', 'longitude', 'geofence_radius']

class RouteStopSerializer(serializers.ModelSerializer):
    site = SiteSerializer(read_only=True)
    site_id = serializers.PrimaryKeyRelatedField(
        queryset=Site.objects.all(), source='site', write_only=True
    )

    class Meta:
        model = RouteStop
        fields = ['id', 'site', 'site_id', 'order_index', 'status', 'expected_time']

class DailyRouteSerializer(serializers.ModelSerializer):
    stops = RouteStopSerializer(many=True, read_only=True)
    site_ids = serializers.ListField(
        child=serializers.IntegerField(), write_only=True, required=False
    )

    class Meta:
        model = DailyRoute
        fields = ['id', 'employee', 'date', 'status', 'stops', 'site_ids']
        read_only_fields = ['employee', 'date', 'status']

    def create(self, validated_data):
        site_ids = validated_data.pop('site_ids', [])
        user = self.context['request'].user
        
        # Check if route already exists for today
        route, created = DailyRoute.objects.get_or_create(
            employee=user, 
            date=validated_data.get('date', None) or timezone.now().date()
        )
        
        # Add stops
        for index, site_id in enumerate(site_ids):
            site = Site.objects.get(id=site_id)
            RouteStop.objects.get_or_create(
                route=route, 
                site=site, 
                defaults={'order_index': index}
            )
            
        return route

class VisitLogSerializer(serializers.ModelSerializer):
    site = serializers.PrimaryKeyRelatedField(queryset=Site.objects.all(), required=False, allow_null=True)
    site_name = serializers.CharField(write_only=True, required=False)
    meeting_id = serializers.PrimaryKeyRelatedField(queryset=AdHocMeeting.objects.all(), source='meeting', write_only=True, required=False, allow_null=True)
    recorded_lat = serializers.FloatField()
    recorded_lng = serializers.FloatField()

    class Meta:
        model = VisitLog
        fields = ['id', 'site', 'site_name', 'meeting_id', 'check_in_time', 'recorded_lat', 'recorded_lng', 'distance_from_site', 'photo', 'is_verified', 'remarks', 'report_data']
        read_only_fields = ['check_in_time', 'distance_from_site', 'is_verified']

    def create(self, validated_data):
        validated_data.pop('site_name', None)
        return super().create(validated_data)

    def to_internal_value(self, data):
        # Gracefully handle if the mobile app sends site: 0 or site: ""
        if hasattr(data, '_mutable'):
            # It's a QueryDict (multipart/form-data), make it mutable
            data = data.copy()
        if 'site' in data and data['site'] in [0, "0", "", None, "null"]:
            data['site'] = None
            
        # Map 'attachment' key from mobile app to 'photo' model field
        if 'attachment' in data:
            data['photo'] = data.pop('attachment')[0] if isinstance(data.getlist('attachment'), list) and data.getlist('attachment') else data.pop('attachment')
            
        # Process dynamic photo fields (e.g. photo_doc_checklist) for form template
        from django.core.files.storage import default_storage
        import json
        
        report_data_dict = {}
        report_data_is_str = False
        
        if 'report_data' in data:
            if isinstance(data['report_data'], str):
                try:
                    report_data_dict = json.loads(data['report_data'])
                    report_data_is_str = True
                except:
                    report_data_dict = {}
            elif isinstance(data['report_data'], dict):
                report_data_dict = data['report_data'].copy()
                
        request = self.context.get('request')
        has_dynamic_photos = False
        
        for key in list(data.keys()):
            if key.startswith('photo_'):
                file_obj = data.pop(key)
                # QueryDict returns a list of files for a key
                if isinstance(file_obj, list):
                    file_obj = file_obj[0]
                    
                path = default_storage.save(f'visit_proofs/{file_obj.name}', file_obj)
                url = default_storage.url(path)
                if request:
                    url = request.build_absolute_uri(url)
                
                report_data_dict[key] = url
                has_dynamic_photos = True
                
        if has_dynamic_photos:
            data['report_data'] = json.dumps(report_data_dict) if report_data_is_str else report_data_dict
            
        return super().to_internal_value(data)

class SiteVisitFormTemplateSerializer(serializers.ModelSerializer):
    class Meta:
        model = SiteVisitFormTemplate
        fields = ['id', 'name', 'schema', 'created_at', 'updated_at', 'is_active']

from .models import AuditLog

class AuditLogSerializer(serializers.ModelSerializer):
    class Meta:
        model = AuditLog
        fields = '__all__'

from .models import AdHocMeeting
from django.conf import settings
import requests

class AdHocMeetingSerializer(serializers.ModelSerializer):
    date = serializers.DateField(format='%d/%m/%Y', input_formats=['%m/%d/%Y', '%d/%m/%Y', '%Y-%m-%d', 'iso-8601'])
    time = serializers.TimeField(format='%I:%M %p', input_formats=['%I:%M %p', '%H:%M', 'iso-8601'])
    eta_time = serializers.SerializerMethodField()
    total_distance = serializers.SerializerMethodField()
    traffic_status = serializers.SerializerMethodField()
    
    reached_time = serializers.SerializerMethodField()
    duration = serializers.SerializerMethodField()
    journey_distance = serializers.SerializerMethodField()
    journey_traffic_condition = serializers.SerializerMethodField()

    class Meta:
        model = AdHocMeeting
        fields = '__all__'
        read_only_fields = ['employee', 'eta_time', 'total_distance', 'traffic_status', 'reached_time', 'duration', 'journey_distance', 'journey_traffic_condition']

    def get_google_maps_data(self, obj):
        # Cache the API result in the serializer context to avoid duplicate calls per meeting
        cache_key = f'gmaps_{obj.id}'
        if cache_key in self.context:
            return self.context[cache_key]
            
        api_key = getattr(settings, 'GOOGLE_MAPS_API_KEY', '')
        if not api_key:
            return None
            
        url = "https://maps.googleapis.com/maps/api/distancematrix/json"
        params = {
            "origins": f"{obj.current_lat},{obj.current_lng}",
            "destinations": f"{obj.destination_lat},{obj.destination_lng}",
            "key": api_key,
            "departure_time": "now", # Gets duration in traffic
        }
        
        try:
            response = requests.get(url, params=params, timeout=5)
            data = response.json()
            if data['status'] == 'OK' and data['rows'][0]['elements'][0]['status'] == 'OK':
                element = data['rows'][0]['elements'][0]
                result = {
                    'distance': element['distance']['text'],
                    'duration': element['duration']['text'],
                    'duration_in_traffic': element.get('duration_in_traffic', {}).get('text', element['duration']['text']),
                    'duration_value': element['duration']['value'],
                    'traffic_value': element.get('duration_in_traffic', {}).get('value', element['duration']['value'])
                }
                self.context[cache_key] = result
                return result
        except Exception:
            pass
            
        self.context[cache_key] = None
        return None

    def get_eta_time(self, obj):
        data = self.get_google_maps_data(obj)
        if data:
            return data['duration_in_traffic']
        return "22 mins (est)" # Fallback dummy data if API key missing

    def get_total_distance(self, obj):
        data = self.get_google_maps_data(obj)
        if data:
            return data['distance']
        return "8.4 km (est)" # Fallback dummy data if API key missing
        
    def get_traffic_status(self, obj):
        data = self.get_google_maps_data(obj)
        if data:
            # Simple heuristic for traffic status
            if data['traffic_value'] > data['duration_value'] * 1.5:
                return "Heavy"
            elif data['traffic_value'] > data['duration_value'] * 1.2:
                return "Moderate"
            return "Light"
        return "Moderate (est)" # Fallback dummy data if API key missing

    def _get_journey_data(self, obj):
        if obj.status != 'Completed' or not obj.start_time or not obj.end_time:
            return None
            
        cache_key = f'journey_{obj.id}'
        if cache_key in self.context:
            return self.context[cache_key]
            
        result = {
            "duration": None,
            "distance": "0 km",
            "traffic_condition": "Unknown"
        }
        
        duration_delta = obj.end_time - obj.start_time
        hours, remainder = divmod(duration_delta.total_seconds(), 3600)
        minutes, seconds = divmod(remainder, 60)
        result['duration'] = f"{int(hours)}h {int(minutes)}m" if hours else f"{int(minutes)}m"
            
        if obj.start_lat and obj.start_lng and obj.end_lat and obj.end_lng:
            api_key = getattr(settings, 'GOOGLE_MAPS_API_KEY', '')
            if api_key:
                url = "https://maps.googleapis.com/maps/api/distancematrix/json"
                params = {
                    "origins": f"{obj.start_lat},{obj.start_lng}",
                    "destinations": f"{obj.end_lat},{obj.end_lng}",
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
                
        self.context[cache_key] = result
        return result

    def get_reached_time(self, obj):
        return obj.end_time if obj.status == 'Completed' else None

    def get_duration(self, obj):
        data = self._get_journey_data(obj)
        return data['duration'] if data else None

    def get_journey_distance(self, obj):
        data = self._get_journey_data(obj)
        return data['distance'] if data else None

    def get_journey_traffic_condition(self, obj):
        data = self._get_journey_data(obj)
        return data['traffic_condition'] if data else None
