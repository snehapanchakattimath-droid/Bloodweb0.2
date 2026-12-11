export const CITY_COORDINATES = {
  austin: [-97.7431, 30.2672],
  dallas: [-96.797, 32.7767],
  houston: [-95.3698, 29.7604],
  sanantonio: [-98.4936, 29.4241],
  newyork: [-74.006, 40.7128],
  chicago: [-87.6298, 41.8781],
  losangeles: [-118.2437, 34.0522],
  mumbai: [72.8777, 19.076],
  delhi: [77.209, 28.6139],
  bengaluru: [77.5946, 12.9716],
  hyderabad: [78.4867, 17.385],
  chennai: [80.2707, 13.0827],
};

const DEFAULT_COORDINATES = [-97.7431, 30.2672]; // Austin, TX fallback

export function isValidCoordinates(lat, lng) {
  return (
    typeof lat === 'number' &&
    typeof lng === 'number' &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

export function haversineMeters(lat1, lng1, lat2, lng2) {
  const R = 6371000;
  const toRad = (deg) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

export function calculateFallbackEtaMinutes(distanceMeters, speedKmh = 30) {
  if (!Number.isFinite(distanceMeters) || distanceMeters <= 0) return 1;
  const km = distanceMeters / 1000;
  return Math.max(1, Math.round((km / speedKmh) * 60));
}

export function hasKnownCityCoordinates(city) {
  if (!city || typeof city !== 'string') return false;
  const normalized = city.toLowerCase().replace(/[^a-z]/g, '');
  return Boolean(CITY_COORDINATES[normalized]);
}

export function getCityFallbackCoordinates(city) {
  if (!city || typeof city !== 'string') return DEFAULT_COORDINATES;
  const normalized = city.toLowerCase().replace(/[^a-z]/g, '');
  return CITY_COORDINATES[normalized] || DEFAULT_COORDINATES;
}

export function resolveHospitalLocation(hospital, bloodRequest) {
  if (
    bloodRequest?.hospitalLocation?.coordinates?.length === 2 &&
    isValidCoordinates(
      bloodRequest.hospitalLocation.coordinates[1],
      bloodRequest.hospitalLocation.coordinates[0]
    )
  ) {
    return {
      type: 'Point',
      coordinates: bloodRequest.hospitalLocation.coordinates,
    };
  }

  if (
    hospital?.location?.coordinates?.length === 2 &&
    isValidCoordinates(hospital.location.coordinates[1], hospital.location.coordinates[0])
  ) {
    return {
      type: 'Point',
      coordinates: hospital.location.coordinates,
    };
  }

  return {
    type: 'Point',
    coordinates: getCityFallbackCoordinates(hospital?.city || bloodRequest?.city),
  };
}
