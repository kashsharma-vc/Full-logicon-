import React, { useState, useEffect } from 'react';
import { GoogleMap, useJsApiLoader, Marker, Polyline } from '@react-google-maps/api';
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Navigation, Clock, MapPin, User, CheckCircle2, AlertCircle } from 'lucide-react';

class MapErrorBoundary extends React.Component<any, { hasError: boolean }> {
  constructor(props: any) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError(error: any) {
    return { hasError: true };
  }

  componentDidCatch(error: any, errorInfo: any) {
    console.error("Map Error caught by boundary:", error, errorInfo);
  }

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

const containerStyle = {
  width: '100%',
  height: '100%'
};

const center = {
  lat: 19.1136,
  lng: 72.8697
};

// Mock Route Data (Mumbai area)
const FULL_ROUTE = [
  { lat: 19.0596, lng: 72.8295 },
  { lat: 19.0800, lng: 72.8350 },
  { lat: 19.0980, lng: 72.8450 },
  { lat: 19.1136, lng: 72.8697 },
  { lat: 19.1350, lng: 72.8480 },
  { lat: 19.1650, lng: 72.8550 },
  { lat: 19.1850, lng: 72.8450 },
  { lat: 19.2050, lng: 72.8550 },
  { lat: 19.2307, lng: 72.8567 },
  { lat: 19.2500, lng: 72.8600 },
];

const PREDEFINED_LOCATIONS = [
  { id: 1, name: "Site 1 - Andheri East", lat: 19.1136, lng: 72.8697 },
  { id: 2, name: "Site 2 - Borivali West", lat: 19.2307, lng: 72.8567 }
];

const RATE_PER_KM = 5;

export function LiveTrackingMap() {
  const { isLoaded, loadError } = useJsApiLoader({
    id: 'google-map-script',
    googleMapsApiKey: import.meta.env.VITE_GOOGLE_MAPS_API_KEY || ''
  });

  const [detailedRoute, setDetailedRoute] = useState<any[]>(FULL_ROUTE);
  const [currentPathIndex, setCurrentPathIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [distance, setDistance] = useState(0); // km
  const [timeSpent, setTimeSpent] = useState(0); // minutes

  const [visitedSites, setVisitedSites] = useState<number[]>([]);
  const [activeSite, setActiveSite] = useState<any>(null);
  
  const [employees, setEmployees] = useState<any[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");

  useEffect(() => {
    import('@/services/api').then(({ apiClient }) => {
      apiClient.get('/employees/').then((data) => {
        if (data) {
          const filtered = data.filter((emp: any) => 
            emp.id !== 'admin' && 
            emp.employeeId !== 'admin' && 
            !emp.fullName.toLowerCase().includes('admin')
          );
          setEmployees(filtered);
        }
      });
    });
  }, []);

  const getDistanceFromLatLonInKm = (lat1: number, lon1: number, lat2: number, lon2: number) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * (Math.PI / 180);
    const dLon = (lon2 - lon1) * (Math.PI / 180);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(lat1 * (Math.PI / 180)) * Math.cos(lat2 * (Math.PI / 180)) *
      Math.sin(dLon / 2) * Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  useEffect(() => {
    const fetchRoute = async () => {
      try {
        const coordsStr = FULL_ROUTE.map(p => `${p.lng},${p.lat}`).join(';');
        const res = await fetch(`https://router.project-osrm.org/route/v1/driving/${coordsStr}?overview=full&geometries=geojson`);
        const data = await res.json();
        if (data.routes && data.routes.length > 0) {
          const highResPoints = data.routes[0].geometry.coordinates.map((c: number[]) => ({ lat: c[1], lng: c[0] }));
          setDetailedRoute(highResPoints);
        }
      } catch(e) {
        console.error("Failed to fetch route", e);
      }
    };
    fetchRoute();
  }, []);

  useEffect(() => {
    if (selectedEmployeeId && selectedEmployeeId !== "none") {
      setCurrentPathIndex(0);
      setDistance(0);
      setTimeSpent(0);
      setVisitedSites([]);
      setActiveSite(null);
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  }, [selectedEmployeeId]);

  useEffect(() => {
    let interval: any;
    if (isPlaying && currentPathIndex < detailedRoute.length) {
      interval = setInterval(() => {
        setCurrentPathIndex(prev => {
          const nextIndex = prev + 1;
          if (nextIndex >= detailedRoute.length) {
            setIsPlaying(false);
            return prev;
          }
          
          const nextPoint = detailedRoute[nextIndex];
          const lastPoint = detailedRoute[prev];
          
          if (lastPoint && nextPoint) {
             const dist = getDistanceFromLatLonInKm(lastPoint.lat, lastPoint.lng, nextPoint.lat, nextPoint.lng);
             setDistance(d => d + dist);
             setTimeSpent(t => t + (dist / 30) * 60);

             const siteMatch = PREDEFINED_LOCATIONS.find(loc => 
               getDistanceFromLatLonInKm(loc.lat, loc.lng, nextPoint.lat, nextPoint.lng) < 0.1
             );

             if (siteMatch && !visitedSites.includes(siteMatch.id)) {
                setIsPlaying(false);
                setActiveSite(siteMatch);
                
                setTimeout(() => {
                   setVisitedSites(prevSites => [...prevSites, siteMatch.id]);
                   setActiveSite(null);
                   setIsPlaying(true);
                }, 3000);
             }
          }
          return nextIndex;
        });
      }, 50);
    }
    return () => clearInterval(interval);
  }, [isPlaying, currentPathIndex, detailedRoute, visitedSites]);

  const currentPath = detailedRoute.slice(0, currentPathIndex + 1);
  const currentLocation = currentPath[currentPathIndex];
  
  const nextDestination = PREDEFINED_LOCATIONS.find(loc => !visitedSites.includes(loc.id) && loc.id !== activeSite?.id);
  let distanceToNext = 0;
  let etaToNext = 0;
  if (nextDestination && currentLocation) {
    distanceToNext = getDistanceFromLatLonInKm(currentLocation.lat, currentLocation.lng, nextDestination.lat, nextDestination.lng);
    etaToNext = (distanceToNext / 30) * 60;
  }

  const empName = employees.find(e => e.employeeId === selectedEmployeeId)?.fullName || "Employee";

  if (loadError) {
    return (
      <div className="relative w-full h-[600px] md:h-[700px] rounded-xl overflow-hidden shadow-xl border border-border flex items-center justify-center bg-muted/20">
        <div className="text-center p-6 bg-white rounded-xl shadow-lg border border-red-200">
          <AlertCircle className="w-12 h-12 text-red-500 mx-auto mb-4" />
          <h3 className="text-lg font-bold text-slate-800 mb-2">Map Loading Error</h3>
          <p className="text-slate-600 mb-4 max-w-md">Google Maps could not be loaded. Please ensure your API key is valid, the Maps JavaScript API is activated in Google Cloud, and no ad blockers are preventing the connection.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="relative w-full h-[600px] md:h-[700px] rounded-xl overflow-hidden shadow-xl border border-border">
      {isLoaded ? (
        <MapErrorBoundary>
          <GoogleMap
            mapContainerStyle={containerStyle}
            center={center}
            zoom={11}
            options={{
              disableDefaultUI: true,
              zoomControl: true,
            }}
          >
            {/* Predefined Location Checkpoints */}
            {PREDEFINED_LOCATIONS.map(loc => {
              const isVisited = visitedSites.includes(loc.id);
              const isCurrent = activeSite?.id === loc.id;
              const iconUrl = isVisited 
                ? 'http://maps.google.com/mapfiles/ms/icons/green-dot.png' 
                : isCurrent 
                ? 'http://maps.google.com/mapfiles/ms/icons/orange-dot.png' 
                : 'http://maps.google.com/mapfiles/ms/icons/red-dot.png';
              
              return (
                <Marker 
                  key={loc.id} 
                  position={{ lat: loc.lat, lng: loc.lng }}
                  icon={iconUrl}
                  title={loc.name}
                />
              );
            })}

            {/* Full Route Line (Faded) */}
            {detailedRoute && detailedRoute.length > 0 && (
              <Polyline 
                path={detailedRoute.map(p => ({ lat: p.lat, lng: p.lng }))} 
                options={{ strokeColor: "#94a3b8", strokeOpacity: 0.4, strokeWeight: 5 }} 
              />
            )}

            {/* Traversed Route Line */}
            {currentPath && currentPath.length > 0 && (
              <Polyline 
                path={currentPath.map(p => ({ lat: p.lat, lng: p.lng }))} 
                options={{ strokeColor: "#3b82f6", strokeOpacity: 1.0, strokeWeight: 6 }} 
              />
            )}
            
            {/* Current Location Marker */}
            {currentLocation && selectedEmployeeId && (
              <Marker 
                position={{ lat: currentLocation.lat, lng: currentLocation.lng }} 
                icon={{
                  url: 'http://maps.google.com/mapfiles/ms/icons/blue-dot.png'
                }}
                title={empName}
              />
            )}
          </GoogleMap>
        </MapErrorBoundary>
      ) : (
        <div className="w-full h-full flex items-center justify-center bg-muted/20">
          <p>Loading Map...</p>
        </div>
      )}

      {/* Dashboard Overlay */}
      <div className="absolute bottom-4 left-4 right-4 md:left-auto md:right-8 md:top-8 md:bottom-auto md:w-80 z-[10]">
        <Card className="glass-card shadow-2xl border border-white/20 dark:border-white/10 backdrop-blur-md">
          <CardContent className="p-5 space-y-4">
            <div className="flex justify-between items-center mb-2">
              <h3 className="font-bold text-lg flex items-center gap-2">
                <Navigation className="w-5 h-5 text-primary" />
                Live Tracking
              </h3>
              {selectedEmployeeId && (
                <Badge variant={isPlaying ? "default" : "secondary"} className={isPlaying ? "animate-pulse bg-success" : ""}>
                  {isPlaying ? "Traveling" : activeSite ? "On Site" : "Offline"}
                </Badge>
              )}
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
                    <SelectItem key={emp.employeeId} value={emp.employeeId}>
                      {emp.fullName} ({emp.employeeId})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            {selectedEmployeeId && selectedEmployeeId !== "none" && (
              <>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <MapPin className="w-3 h-3" /> Distance
                    </p>
                    <p className="font-semibold text-lg">{distance.toFixed(2)} km</p>
                  </div>
                  <div className="space-y-1">
                    <p className="text-xs text-muted-foreground flex items-center gap-1">
                      <Clock className="w-3 h-3" /> Duration
                    </p>
                    <p className="font-semibold text-lg">{timeSpent.toFixed(0)} mins</p>
                  </div>
                </div>

                {nextDestination && !activeSite && (
                  <div className="pt-3 border-t border-border">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-xs font-semibold text-primary mb-1 uppercase tracking-wider">Next Destination</p>
                        <p className="text-sm font-medium">{nextDestination.name}</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {distanceToNext.toFixed(1)} km away • ~{etaToNext.toFixed(0)} mins ETA
                        </p>
                      </div>
                    </div>
                  </div>
                )}

                {activeSite && (
                  <div className="pt-3 border-t border-border animate-in slide-in-from-bottom-4">
                    <div className="p-3 bg-green-500/10 rounded-lg border border-green-500/30 text-center">
                      <p className="text-sm font-semibold text-green-600 dark:text-green-400 mb-1 flex items-center justify-center gap-1">
                        <CheckCircle2 className="w-4 h-4" /> Destination Reached!
                      </p>
                      <p className="text-xs text-muted-foreground">{empName} is currently at {activeSite.name}</p>
                    </div>
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
