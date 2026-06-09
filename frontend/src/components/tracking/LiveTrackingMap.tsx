import React, { useState, useEffect, useCallback, useRef } from 'react';
import { GoogleMap, useJsApiLoader, Marker, Polyline, DirectionsRenderer } from '@react-google-maps/api';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navigation, Clock, MapPin, User, CheckCircle2, AlertCircle, Calendar } from 'lucide-react';
import { apiClient } from '@/services/api';
import { format } from 'date-fns';
import { Input } from "@/components/ui/input";
import { GlassModal } from "@/components/ui/GlassModal";
import { Button } from "@/components/ui/button";

class MapErrorBoundary extends React.Component<any, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }
  static getDerivedStateFromError(error: any) { return { hasError: true }; }
  componentDidCatch(error: any, errorInfo: any) { console.error("Map Error:", error, errorInfo); }
  render() {
    if (this.state.hasError) {
      return (
        <div className="w-full h-full flex items-center justify-center bg-muted/20">
          <div className="text-center p-6 bg-white rounded-xl shadow-lg border border-red-200">
            <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
            <h3 className="text-lg font-bold text-slate-800 mb-2">Map Display Error</h3>
            <p className="text-slate-600 mb-4 max-w-md">Google Maps encountered a rendering error. This is likely due to the Maps JavaScript API not being activated in your Google Cloud Console.</p>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const containerStyle = { width: '100%', height: '100%' };
const defaultCenter = { lat: 19.1136, lng: 72.8697 };

export function LiveTrackingMap() {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  });

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("none");
  const [trackingData, setTrackingData] = useState<any>(null);
  const [viewMode, setViewMode] = useState<string>("today"); // 'today' | 'current'
  const [selectedDate, setSelectedDate] = useState<string>(format(new Date(), "yyyy-MM-dd"));
  const [selectedMeeting, setSelectedMeeting] = useState<any>(null);

  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);

  const isInitialLoad = useRef(true);
  const lastDirectionsQuery = useRef('');

  useEffect(() => {
    isInitialLoad.current = true;
    lastDirectionsQuery.current = '';
    setDirectionsResponse(null);
  }, [selectedEmployeeId, viewMode, selectedDate]);

  // Fetch employees list
  useEffect(() => {
    apiClient.get('/employees/').then((data) => {
      if (data) {
        const filtered = data.filter((emp: any) =>
          emp.id !== 'admin' && emp.employeeId !== 'admin' && !emp.fullName.toLowerCase().includes('admin')
        );
        setEmployees(filtered);
      }
    }).catch(console.error);
  }, []);

  // Fetch real live tracking data for the selected employee
  const fetchLiveTrackingData = useCallback(async () => {
    if (!selectedEmployeeId || selectedEmployeeId === "none") {
      try {
        const response = await apiClient.get(`/field-tracking/admin/live/?date=${selectedDate}`);
        const data = Array.isArray(response) ? response : [];
        setTrackingData({ all_employees: data });
        if (map && window.google) {
          const bounds = new window.google.maps.LatLngBounds();
          let hasPoints = false;
          data.forEach((emp: any) => {
            if (emp.current_location) {
              bounds.extend(new window.google.maps.LatLng(Number(emp.current_location.lat), Number(emp.current_location.lng)));
              hasPoints = true;
            }
          });
          if (hasPoints && isInitialLoad.current) {
            map.fitBounds(bounds);
            isInitialLoad.current = false;
          }
        }
      } catch (e) { console.error(e); }
      setDirectionsResponse(null);
      return;
    }
    try {
      const response = await apiClient.get(`/field-tracking/admin/live/${selectedEmployeeId}/?date=${selectedDate}`);
      const data = response || {};
      setTrackingData(data);

      // Calculate directions to current meeting
      if (window.google) {
        const inProgress = data.meetings?.find((m: any) => m.status === 'In Progress');
        const upcoming = data.meetings?.find((m: any) => m.status === 'Upcoming');
        const activeMeeting = inProgress || upcoming;

        if (data.current_location && activeMeeting && activeMeeting.destination_lat) {
          const queryKey = `${data.current_location.lat},${data.current_location.lng}-${activeMeeting.destination_lat},${activeMeeting.destination_lng}`;
          if (lastDirectionsQuery.current !== queryKey) {
            lastDirectionsQuery.current = queryKey;
            const directionsService = new window.google.maps.DirectionsService();
            directionsService.route(
              {
                origin: { lat: Number(data.current_location.lat), lng: Number(data.current_location.lng) },
                destination: { lat: Number(activeMeeting.destination_lat), lng: Number(activeMeeting.destination_lng) },
                travelMode: window.google.maps.TravelMode.DRIVING,
              },
              (result, status) => {
                if (status === window.google.maps.DirectionsStatus.OK && result) {
                  setDirectionsResponse(result);
                } else {
                  console.error("Directions request failed due to " + status);
                }
              }
            );
          }
        } else {
          lastDirectionsQuery.current = '';
          setDirectionsResponse(null);
        }
      }

      // Auto-adjust map bounds if not using DirectionsRenderer bounds
      if (map && window.google && !directionsResponse) {
        const bounds = new window.google.maps.LatLngBounds();
        let hasPoints = false;

        if (data.current_location) {
          bounds.extend(new window.google.maps.LatLng(data.current_location.lat, data.current_location.lng));
          hasPoints = true;
        }

        if (viewMode === 'today') {
          data.meetings?.forEach((m: any) => {
            if (m.destination_lat && m.destination_lng) {
              bounds.extend(new window.google.maps.LatLng(Number(m.destination_lat), Number(m.destination_lng)));
              hasPoints = true;
            }
          });
          data.visit_logs?.forEach((v: any) => {
            if (v.latitude && v.longitude) {
              bounds.extend(new window.google.maps.LatLng(Number(v.latitude), Number(v.longitude)));
              hasPoints = true;
            }
          });
        }

        if (hasPoints && isInitialLoad.current) {
          map.fitBounds(bounds);
          isInitialLoad.current = false;
        }
      }
    } catch (e) {
      console.error("Failed to fetch live tracking data", e);
    }
  }, [selectedEmployeeId, map, viewMode, directionsResponse, selectedDate]);

  useEffect(() => {
    fetchLiveTrackingData();
    const intervalId = setInterval(fetchLiveTrackingData, 15000);
    return () => clearInterval(intervalId);
  }, [fetchLiveTrackingData]);

  const onMapLoad = useCallback((mapInstance: google.maps.Map) => {
    setMap(mapInstance);
  }, []);

  if (loadError) {
    return (
      <div className="relative w-full h-[600px] md:h-[700px] rounded-xl overflow-hidden shadow-xl border border-border flex items-center justify-center bg-muted/20">
        <div className="text-center p-6 bg-white rounded-xl shadow-lg border border-red-200">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-800 mb-2">Map Loading Error</h3>
          <p className="text-slate-600 mb-4 max-w-md">Google Maps could not be loaded. Please ensure your API key is valid.</p>
        </div>
      </div>
    );
  }

  const empName = employees.find(e => e.employeeId === selectedEmployeeId || e.id === selectedEmployeeId)?.fullName || "Employee";

  const currentLocation = trackingData?.current_location;
  let meetings = trackingData?.meetings || [];
  const visitLogs = trackingData?.visit_logs || [];
  const status = trackingData?.status || "Offline";

  const activeMeeting = meetings.find((m: any) => m.status === 'In Progress') || meetings.find((m: any) => m.status === 'Upcoming');

  if (viewMode === 'current') {
    meetings = activeMeeting ? [activeMeeting] : [];
  }

  const getMarkerIcon = (statusStr: string) => {
    if (statusStr === 'Completed' || statusStr === 'Closed') return 'http://maps.google.com/mapfiles/ms/icons/green-dot.png';
    if (statusStr === 'In Progress') return 'http://maps.google.com/mapfiles/ms/icons/orange-dot.png';
    if (statusStr === 'Delayed') return 'http://maps.google.com/mapfiles/ms/icons/yellow-dot.png';
    return 'http://maps.google.com/mapfiles/ms/icons/red-dot.png';
  };

  const pathPoints: any[] = [];
  if (viewMode === 'today') {
    visitLogs.forEach((v: any) => {
      if (v.latitude && v.longitude) {
        pathPoints.push({ lat: Number(v.latitude), lng: Number(v.longitude), time: new Date(v.check_in_time).getTime() });
      }
    });
    trackingData?.meetings?.forEach((m: any) => {
      if (m.current_lat && m.current_lng) {
        pathPoints.push({ lat: Number(m.current_lat), lng: Number(m.current_lng), time: new Date(`1970-01-01T${m.time}`).getTime() });
      }
    });
    pathPoints.sort((a, b) => a.time - b.time);
    if (currentLocation) {
      pathPoints.push({ lat: Number(currentLocation.lat), lng: Number(currentLocation.lng), time: Infinity });
    }
  }

  return (
    <div className="flex flex-col gap-6 w-full">
      {/* Map Section */}
      <div className="relative w-full rounded-xl overflow-hidden shadow-xl border border-border h-[400px] md:h-[450px] shrink-0">
      {isLoaded ? (
        <MapErrorBoundary>
          <GoogleMap
            mapContainerStyle={containerStyle}
            center={defaultCenter}
            zoom={11}
            onLoad={onMapLoad}
            options={{ disableDefaultUI: true, zoomControl: true }}
          >
            {/* Live Directions Route */}
            {directionsResponse && (
              <DirectionsRenderer
                directions={directionsResponse}
                options={{
                  suppressMarkers: true,
                  preserveViewport: true, // Do not auto-zoom to directions
                  polylineOptions: { strokeColor: "#3b82f6", strokeWeight: 6, strokeOpacity: 0.8 }
                }}
              />
            )}

            {/* AdHocMeeting Markers */}
            {meetings.map((m: any) => m.destination_lat && m.destination_lng ? (
              <Marker
                key={`meeting-${m.id}`}
                position={{ lat: Number(m.destination_lat), lng: Number(m.destination_lng) }}
                icon={getMarkerIcon(m.status)}
                title={`Meeting: ${m.meeting_title} (${m.status})`}
              />
            ) : null)}

            {/* Today's History Log */}
            {viewMode === 'today' && visitLogs.map((v: any) => v.latitude && v.longitude ? (
              <Marker
                key={`visit-${v.id}`}
                position={{ lat: Number(v.latitude), lng: Number(v.longitude) }}
                icon="http://maps.google.com/mapfiles/ms/icons/purple-dot.png"
                title={`Visit: ${v.site_name}`}
              />
            ) : null)}

            {viewMode === 'today' && trackingData?.meetings?.map((m: any) => m.current_lat && m.current_lng ? (
              <Marker
                key={`meeting-start-${m.id}`}
                position={{ lat: Number(m.current_lat), lng: Number(m.current_lng) }}
                icon="http://maps.google.com/mapfiles/ms/icons/yellow-dot.png"
                title={`Started Meeting from here: ${m.meeting_title}`}
              />
            ) : null)}

            {viewMode === 'today' && pathPoints.length > 1 && (
              <Polyline
                path={pathPoints.map(p => ({ lat: p.lat, lng: p.lng }))}
                options={{ strokeColor: "#9ca3af", strokeOpacity: 0.5, strokeWeight: 3, borderStyle: 'dashed' }}
              />
            )}

            {/* Current Location Marker - Animated Real Estate Agent/Broker Icon */}
            {currentLocation && selectedEmployeeId !== "none" && (
              <Marker
                position={{ lat: Number(currentLocation.lat), lng: Number(currentLocation.lng) }}
                icon={{
                  url: '/employee-marker.png',
                  scaledSize: window.google ? new window.google.maps.Size(40, 40) : undefined
                }}
                animation={window.google ? window.google.maps.Animation.BOUNCE : undefined}
                title={`${empName}'s Latest Location`}
              />
            )}

            {/* All Employees Markers (when none selected) */}
            {selectedEmployeeId === "none" && trackingData?.all_employees?.map((emp: any) => emp.current_location ? (
              <Marker
                key={`all-emp-${emp.employee_id}`}
                position={{ lat: Number(emp.current_location.lat), lng: Number(emp.current_location.lng) }}
                icon={{
                  url: '/employee-marker.png',
                  scaledSize: window.google ? new window.google.maps.Size(40, 40) : undefined
                }}
                animation={window.google ? window.google.maps.Animation.BOUNCE : undefined}
                title={`${emp.employee_name} (${emp.status})`}
              />
            ) : null)}
          </GoogleMap>
        </MapErrorBoundary>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-muted/20">
          <p>Loading Map...</p>
        </div>
      )}
      </div>

      {/* Bottom Panel Dashboard */}
      <div className="w-full flex flex-col gap-4 overflow-y-auto max-h-[400px] pr-2">
        <Card className="shadow-lg border border-border">
          <CardContent className="p-5 space-y-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Navigation className="w-5 h-5 text-primary" />
                Live Tracking
              </h3>
              {selectedEmployeeId !== "none" && (
                <Badge variant={status === "Traveling" || status === "At Site" ? "default" : "secondary"}>
                  {status}
                </Badge>
              )}
            </div>

            <div className="mb-4">
              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <Calendar className="w-3 h-3" /> Select Date
              </p>
              <Input 
                type="date" 
                value={selectedDate} 
                onChange={(e) => setSelectedDate(e.target.value)} 
                className="w-full"
              />
            </div>

            <div className="mb-4">
              <p className="text-xs text-muted-foreground mb-1 flex items-center gap-1">
                <User className="w-3 h-3" /> Select Employee to Track
              </p>
              <Select value={selectedEmployeeId} onValueChange={setSelectedEmployeeId}>
                <SelectTrigger className="bg-background w-full">
                  <SelectValue placeholder="Select an Employee" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">None (Stop Tracking)</SelectItem>
                  {employees.map(emp => (
                    <SelectItem key={emp.employeeId || emp.id} value={emp.id.toString()}>
                      {emp.fullName} ({emp.employeeId || emp.id})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedEmployeeId !== "none" && (
              <div className="mb-4">
                <p className="text-xs text-muted-foreground mb-1">Map View Filter</p>
                <Select value={viewMode} onValueChange={setViewMode}>
                  <SelectTrigger className="bg-background w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="today">View All Today's History</SelectItem>
                    <SelectItem value="current">View Current Meeting Only</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {selectedEmployeeId !== "none" && trackingData && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Meetings
                    </p>
                    <p className="font-semibold text-lg">{trackingData.meetings?.length || 0}</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" /> Completed
                    </p>
                    <p className="font-semibold text-lg">{trackingData.meetings?.filter((m: any) => m.status === 'Completed' || m.status === 'Closed').length || 0}</p>
                  </div>
                </div>

                <div className="space-y-3">
                  {meetings.map((m: any) => {
                    let colorClass = "bg-red-500/10 border-red-500/30 text-red-600 dark:text-red-400";
                    let icon = <MapPin className="w-4 h-4" />;
                    if (m.status === 'Completed' || m.status === 'Closed') {
                      colorClass = "bg-green-500/10 border-green-500/30 text-green-600 dark:text-green-400";
                      icon = <CheckCircle2 className="w-4 h-4" />;
                    } else if (m.status === 'In Progress') {
                      colorClass = "bg-orange-500/10 border-orange-500/30 text-orange-600 dark:text-orange-400";
                      icon = <Clock className="w-4 h-4" />;
                    } else if (m.status === 'Delayed') {
                      colorClass = "bg-yellow-500/10 border-yellow-500/30 text-yellow-600 dark:text-yellow-400";
                    }

                    return (
                      <div 
                        key={m.id} 
                        className="pt-3 border-t border-border animate-in slide-in-from-bottom-4 cursor-pointer hover:opacity-80 transition-opacity"
                        onClick={() => setSelectedMeeting(m)}
                      >
                        <div className={`p-3 rounded-lg border text-center ${colorClass}`}>
                          <p className="text-sm font-semibold mb-1 flex items-center justify-center gap-1">
                            {icon} {m.meeting_title} ({m.status})
                          </p>
                          <p className="text-xs text-muted-foreground">{m.client_name}</p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Meeting Detail Modal */}
      {selectedMeeting && (
        <GlassModal
          isOpen={!!selectedMeeting}
          onClose={() => setSelectedMeeting(null)}
          title="Meeting Overview"
          subtitle={selectedMeeting.meeting_title}
          size="md"
          footerContent={
            <Button onClick={() => setSelectedMeeting(null)} className="w-full">
              Close
            </Button>
          }
        >
          <div className="space-y-4 p-2">
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Meeting Name</p>
                <p className="text-sm font-medium">{selectedMeeting.meeting_title}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Client Name</p>
                <p className="text-sm font-medium">{selectedMeeting.client_name}</p>
              </div>
              <div className="space-y-1">
                <p className="text-xs text-muted-foreground">Status</p>
                <Badge variant="outline" className="bg-primary/10 text-primary border-primary/20">
                  {selectedMeeting.status}
                </Badge>
              </div>
            </div>
            
            {selectedMeeting.attachment_url && (
              <div className="pt-4 border-t border-border">
                <p className="text-xs text-muted-foreground mb-2">Photo Verification</p>
                <img 
                  src={selectedMeeting.attachment_url} 
                  alt="Meeting Proof" 
                  className="w-full h-48 object-cover rounded-lg border border-border"
                />
              </div>
            )}
          </div>
        </GlassModal>
      )}
    </div>
  );
}
