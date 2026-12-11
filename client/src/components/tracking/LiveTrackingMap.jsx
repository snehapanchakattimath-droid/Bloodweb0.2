import { useEffect, useMemo, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { MapContainer, Marker, Polyline, Popup, TileLayer, useMap } from 'react-leaflet';
import { AlertTriangle } from 'lucide-react';

function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

const donorIcon = L.divIcon({
  className: 'donor-live-marker',
  html: `<div style="position:relative;display:flex;align-items:center;justify-content:center;width:36px;height:36px;">
    <span style="position:absolute;inset:0;border-radius:9999px;background:rgba(214,40,40,0.28);animation:ping 1.6s cubic-bezier(0,0,0.2,1) infinite;"></span>
    <span style="position:relative;display:flex;align-items:center;justify-content:center;width:28px;height:28px;border-radius:9999px;background:#D62828;color:#fff;font-weight:800;font-size:12px;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);">D</span>
  </div>`,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
});

const hospitalIcon = L.divIcon({
  className: 'hospital-dest-marker',
  html: `<div style="display:flex;align-items:center;justify-content:center;width:30px;height:30px;border-radius:9999px;background:#14213D;color:#fff;font-weight:800;font-size:13px;border:2.5px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);">H</div>`,
  iconSize: [30, 30],
  iconAnchor: [15, 15],
});

function FitBoundsController({ donorLatLng, hospitalLatLng }) {
  const map = useMap();

  useEffect(() => {
    if (!map) return;
    if (donorLatLng && hospitalLatLng) {
      const bounds = L.latLngBounds([donorLatLng, hospitalLatLng]);
      map.fitBounds(bounds, { padding: [50, 50], maxZoom: 15, animate: true });
    } else if (hospitalLatLng) {
      map.setView(hospitalLatLng, 14, { animate: true });
    }
  }, [map, donorLatLng?.[0], donorLatLng?.[1], hospitalLatLng?.[0], hospitalLatLng?.[1]]);

  return null;
}

export function LiveTrackingMap({
  donorCoordinates, // [lng, lat]
  hospitalCoordinates, // [lng, lat]
  donorFirstName = 'Donor',
  hospitalName = 'Hospital',
  isStale = false,
  onRouteCalculated,
}) {
  const [routePositions, setRoutePositions] = useState(null);
  const [usingFallbackRoute, setUsingFallbackRoute] = useState(false);

  const donorLatLng = useMemo(() => {
    if (!Array.isArray(donorCoordinates) || donorCoordinates.length !== 2) return null;
    return [donorCoordinates[1], donorCoordinates[0]];
  }, [donorCoordinates]);

  const hospitalLatLng = useMemo(() => {
    if (!Array.isArray(hospitalCoordinates) || hospitalCoordinates.length !== 2) return null;
    return [hospitalCoordinates[1], hospitalCoordinates[0]];
  }, [hospitalCoordinates]);

  useEffect(() => {
    if (!donorLatLng || !hospitalLatLng) {
      setRoutePositions(null);
      return;
    }

    const [dLat, dLng] = donorLatLng;
    const [hLat, hLng] = hospitalLatLng;
    const controller = new AbortController();

    async function fetchOsrm() {
      try {
        const url = `https://router.project-osrm.org/route/v1/driving/${dLng},${dLat};${hLng},${hLat}?overview=full&geometries=geojson`;
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error('OSRM failed');
        const json = await res.json();
        const route = json?.routes?.[0];
        const coords = route?.geometry?.coordinates;
        if (!Array.isArray(coords) || coords.length === 0) throw new Error('No geometry');

        const poly = coords.map(([lng, lat]) => [lat, lng]);
        setRoutePositions(poly);
        setUsingFallbackRoute(false);
        onRouteCalculated?.({
          distanceMeters: Math.round(route.distance),
          etaMinutes: Math.max(1, Math.round(route.duration / 60)),
          isFallback: false,
        });
      } catch (err) {
        if (err?.name === 'AbortError') return;
        const straightMeters = Math.round(haversineMeters(dLat, dLng, hLat, hLng));
        const fallbackEta = Math.max(1, Math.round((straightMeters / 1000 / 30) * 60));
        setRoutePositions([donorLatLng, hospitalLatLng]);
        setUsingFallbackRoute(true);
        onRouteCalculated?.({
          distanceMeters: straightMeters,
          etaMinutes: fallbackEta,
          isFallback: true,
        });
      }
    }

    fetchOsrm();
    return () => controller.abort();
  }, [donorLatLng?.[0], donorLatLng?.[1], hospitalLatLng?.[0], hospitalLatLng?.[1]]);

  if (!hospitalLatLng) {
    return null;
  }

  const center = donorLatLng || hospitalLatLng;

  return (
    <div className="relative overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
      {isStale && (
        <div className="absolute left-3 right-3 top-3 z-[400] flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50/95 px-3 py-2 text-xs font-semibold text-amber-900 shadow-sm backdrop-blur-sm">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600" />
          <span>Location not updating — no GPS signal received in the last 60 seconds.</span>
        </div>
      )}

      <div className="h-[320px] w-full sm:h-[380px]">
        <MapContainer
          center={center}
          zoom={13}
          scrollWheelZoom
          className="h-full w-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          <FitBoundsController
            donorLatLng={donorLatLng}
            hospitalLatLng={hospitalLatLng}
          />

          {hospitalLatLng && (
            <Marker position={hospitalLatLng} icon={hospitalIcon}>
              <Popup>
                <strong>{hospitalName}</strong>
                <br />
                Destination Hospital
              </Popup>
            </Marker>
          )}

          {donorLatLng && (
            <Marker position={donorLatLng} icon={donorIcon}>
              <Popup>
                <strong>{donorFirstName}</strong>
                <br />
                Live Donor Location
              </Popup>
            </Marker>
          )}

          {routePositions && routePositions.length >= 2 && (
            <Polyline
              positions={routePositions}
              pathOptions={{
                color: '#D62828',
                weight: 4,
                opacity: 0.85,
                dashArray: usingFallbackRoute ? '8 8' : undefined,
              }}
            />
          )}
        </MapContainer>
      </div>
    </div>
  );
}
