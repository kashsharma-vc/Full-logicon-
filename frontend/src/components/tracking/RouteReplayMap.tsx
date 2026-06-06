import React, { useState, useEffect, useCallback } from "react";
import { GoogleMap, useJsApiLoader, Marker, DirectionsRenderer, InfoWindow } from "@react-google-maps/api";

const containerStyle = {
  width: "100%",
  height: "100%",
};

interface Location {
  lat: number;
  lng: number;
}

interface Stop {
  id: string;
  name: string;
  location: string;
  coordinates?: Location;
  time?: string;
  status?: string;
  travelMode?: string; // Optional travel mode (e.g., 'DRIVING', 'WALKING')
}

interface RouteReplayMapProps {
  apiKey: string;
  routeStops: Stop[];
  currentLocation?: Location;
  isPlaying: boolean;
  replayProgress: number;
}

// Helper to map app's travel_mode to Google Maps TravelMode
const getGoogleTravelMode = (mode?: string): google.maps.TravelMode => {
  if (!mode) return window.google.maps.TravelMode.DRIVING;
  const m = mode.toUpperCase();
  if (m.includes("WALK") || m.includes("FOOT")) return window.google.maps.TravelMode.WALKING;
  if (m.includes("BIKE") || m.includes("BICYCLE") || m.includes("TWO")) return window.google.maps.TravelMode.BICYCLING;
  if (m.includes("TRANSIT") || m.includes("BUS")) return window.google.maps.TravelMode.TRANSIT;
  return window.google.maps.TravelMode.DRIVING;
};

export function RouteReplayMap({ apiKey, routeStops, currentLocation, isPlaying, replayProgress }: RouteReplayMapProps) {
  const { isLoaded } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: apiKey,
  });

  const [map, setMap] = useState<google.maps.Map | null>(null);
  const [activeMarker, setActiveMarker] = useState<string | null>(null);
  const [directionsResponse, setDirectionsResponse] = useState<google.maps.DirectionsResult | null>(null);
  const [etaText, setEtaText] = useState<string | null>(null);

  const defaultCenter = { lat: 20.5937, lng: 78.9629 }; // Center of India
  
  // Extract all valid coordinates from stops
  const validStops = routeStops.filter((s) => s.coordinates && typeof s.coordinates.lat === 'number');
  const pathCoordinates = validStops.map((s) => s.coordinates as Location);

  const onLoad = useCallback(function callback(map: google.maps.Map) {
    if (pathCoordinates.length > 0) {
      const bounds = new window.google.maps.LatLngBounds();
      pathCoordinates.forEach((coord) => bounds.extend(coord));
      if (currentLocation) {
        bounds.extend(currentLocation);
      }
      map.fitBounds(bounds);
    }
    setMap(map);
  }, [pathCoordinates, currentLocation]);

  const onUnmount = useCallback(function callback(map: google.maps.Map) {
    setMap(null);
  }, []);

  // Fetch directions when valid stops change
  useEffect(() => {
    if (!isLoaded || validStops.length < 2) {
      setDirectionsResponse(null);
      setEtaText(null);
      return;
    }

    const directionsService = new window.google.maps.DirectionsService();
    
    // We calculate route from current location (or first stop) to the last stop
    const origin = currentLocation || validStops[0].coordinates!;
    const destination = validStops[validStops.length - 1].coordinates!;
    
    // Waypoints for intermediate stops
    const waypoints = [];
    let startIndex = currentLocation ? 0 : 1;
    for (let i = startIndex; i < validStops.length - 1; i++) {
      waypoints.push({
        location: validStops[i].coordinates!,
        stopover: true,
      });
    }

    // Determine travel mode (we take the travelMode of the latest valid stop, or default to DRIVING)
    const travelModeStr = validStops[validStops.length - 1].travelMode;
    const travelMode = getGoogleTravelMode(travelModeStr);

    directionsService.route(
      {
        origin,
        destination,
        waypoints,
        travelMode,
      },
      (result, status) => {
        if (status === window.google.maps.DirectionsStatus.OK && result) {
          setDirectionsResponse(result);
          // Calculate total ETA
          let totalDuration = 0;
          result.routes[0].legs.forEach((leg) => {
            totalDuration += leg.duration?.value || 0;
          });
          const mins = Math.floor(totalDuration / 60);
          setEtaText(`~${mins} mins (${travelMode.toString()})`);
        } else {
          console.error(`Error fetching directions: ${status}`);
          setDirectionsResponse(null);
          setEtaText(null);
        }
      }
    );
  }, [isLoaded, currentLocation, validStops]);

  // Calculate moving marker position based on replayProgress (0 to 100) using the simple polyline array
  const getMovingPosition = (): Location | null => {
    if (pathCoordinates.length < 2) return currentLocation || (pathCoordinates.length === 1 ? pathCoordinates[0] : null);
    
    const totalSegments = pathCoordinates.length - 1;
    const progressPerSegment = 100 / totalSegments;
    const currentSegmentIndex = Math.min(Math.floor(replayProgress / progressPerSegment), totalSegments - 1);
    
    const startCoord = pathCoordinates[currentSegmentIndex];
    const endCoord = pathCoordinates[currentSegmentIndex + 1];
    
    const segmentProgress = (replayProgress % progressPerSegment) / progressPerSegment;
    
    return {
      lat: startCoord.lat + (endCoord.lat - startCoord.lat) * segmentProgress,
      lng: startCoord.lng + (endCoord.lng - startCoord.lng) * segmentProgress,
    };
  };

  const movingPosition = getMovingPosition();

  if (!isLoaded) return <div className="w-full h-full flex items-center justify-center bg-muted/20">Loading Map...</div>;

  return (
    <div className="relative w-full h-full">
      {etaText && (
        <div className="absolute top-4 left-4 z-10 bg-card/90 backdrop-blur-md px-4 py-2 rounded-lg border border-border shadow-lg">
          <p className="text-sm font-semibold text-foreground">Est. Time to Next Site</p>
          <p className="text-xl font-bold text-primary">{etaText}</p>
        </div>
      )}
      <GoogleMap
        mapContainerStyle={containerStyle}
        center={pathCoordinates.length > 0 ? pathCoordinates[0] : defaultCenter}
        zoom={10}
        onLoad={onLoad}
        onUnmount={onUnmount}
        options={{
          disableDefaultUI: false,
          zoomControl: true,
        }}
      >
        {/* Real Directions Route */}
        {directionsResponse && (
          <DirectionsRenderer
            directions={directionsResponse}
            options={{
              suppressMarkers: true, // We draw our own markers
              polylineOptions: {
                strokeColor: "hsl(var(--primary))",
                strokeOpacity: 0.8,
                strokeWeight: 5,
              },
            }}
          />
        )}

        {/* Static Markers for Stops */}
        {validStops.map((stop, index) => (
          <Marker
            key={stop.id || index}
            position={stop.coordinates as Location}
            title={stop.name}
            onClick={() => setActiveMarker(stop.id)}
            icon={{
              url: "http://maps.google.com/mapfiles/ms/icons/red-dot.png"
            }}
          >
            {activeMarker === stop.id && (
              <InfoWindow onCloseClick={() => setActiveMarker(null)}>
                <div className="text-sm p-1">
                  <p className="font-bold">{stop.name}</p>
                  <p className="text-muted-foreground">{stop.location}</p>
                  {stop.time && <p>Time: {stop.time}</p>}
                  {stop.travelMode && <p>Vehicle: <span className="font-semibold">{stop.travelMode}</span></p>}
                </div>
              </InfoWindow>
            )}
          </Marker>
        ))}

        {/* Moving Marker for Replay or Current Live Location */}
        {(isPlaying || currentLocation) && movingPosition && (
          <Marker
            position={isPlaying ? movingPosition : currentLocation!}
            icon={{
              path: window.google.maps.SymbolPath.CIRCLE,
              scale: 8,
              fillColor: "hsl(var(--success))",
              fillOpacity: 1,
              strokeColor: "white",
              strokeWeight: 2,
            }}
            zIndex={999}
          />
        )}
      </GoogleMap>
    </div>
  );
}
