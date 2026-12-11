import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from '../hooks/useAuth';
import { donorService, trackingService } from '../services';
import { getApiErrorMessage } from '../utils/formatters';

export const LiveTrackingContext = createContext(null);

const SEND_INTERVAL_MS = 6500;

function formatGeoError(err) {
  if (!err) return 'Unable to read your device location.';
  if (err.code === 1) {
    return 'Location permission was denied. Please allow location access in your browser settings to share live tracking.';
  }
  if (err.code === 2) {
    return 'GPS is turned off or location is unavailable. Please enable Location Services on your device.';
  }
  if (err.code === 3) {
    return 'Poor GPS signal — waiting for a stronger location fix...';
  }
  return 'Unable to access GPS right now. Please check your device settings.';
}

export function LiveTrackingProvider({ children }) {
  const { user, isAuthenticated } = useAuth();
  const [activeSharing, setActiveSharing] = useState(null); // { requestId, requestCode, hospitalName, status }
  const [geoError, setGeoError] = useState('');
  const [lastSentAt, setLastSentAt] = useState(null);
  const [sending, setSending] = useState(false);

  const watchIdRef = useRef(null);
  const intervalRef = useRef(null);
  const latestCoordsRef = useRef(null);
  const lastSentTimeRef = useRef(0);
  const activeRequestIdRef = useRef(null);

  const clearWatchers = useCallback(() => {
    if (watchIdRef.current !== null && typeof navigator !== 'undefined' && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    latestCoordsRef.current = null;
  }, []);

  const stopSharing = useCallback(
    async (permissionChoice = 'revoked', { preserveError = false } = {}) => {
      const reqId = activeRequestIdRef.current;
      clearWatchers();
      activeRequestIdRef.current = null;
      setActiveSharing(null);
      if (!preserveError) {
        setGeoError('');
      }

      if (reqId) {
        try {
          await trackingService.updateSharing(reqId, {
            sharing: false,
            permissionChoice,
          });
        } catch {
          // Ignore errors when stopping (e.g. session already ended)
        }
      }
    },
    [clearWatchers]
  );

  const pushLatestLocation = useCallback(
    async (coords) => {
      const reqId = activeRequestIdRef.current;
      if (!reqId || !coords) return;

      const now = Date.now();
      if (now - lastSentTimeRef.current < SEND_INTERVAL_MS - 500) {
        return;
      }

      lastSentTimeRef.current = now;
      setSending(true);
      try {
        const result = await trackingService.sendLocation(reqId, {
          lat: coords.lat,
          lng: coords.lng,
        });
        setLastSentAt(new Date());
        setGeoError('');

        const updatedStatus = result?.session?.status;
        const stillSharing = result?.session?.sharing;

        if (
          !stillSharing ||
          ['arrived', 'completed', 'cancelled'].includes(updatedStatus)
        ) {
          clearWatchers();
          activeRequestIdRef.current = null;
          setActiveSharing(null);
        } else {
          setActiveSharing((prev) => (prev ? { ...prev, status: updatedStatus } : prev));
        }
      } catch (err) {
        const status = err?.response?.status;
        if (status === 403 || status === 400) {
          // Session closed, arrived, or sharing turned off server-side
          clearWatchers();
          activeRequestIdRef.current = null;
          setActiveSharing(null);
        } else if (status !== 429) {
          setGeoError(getApiErrorMessage(err, 'Unable to send location update.'));
        }
      } finally {
        setSending(false);
      }
    },
    [clearWatchers]
  );

  const startSharing = useCallback(
    (requestMeta) => {
      if (!requestMeta?.requestId) return false;
      clearWatchers();
      setGeoError('');

      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        setGeoError('Your browser does not support live geolocation.');
        return false;
      }

      activeRequestIdRef.current = requestMeta.requestId;
      lastSentTimeRef.current = 0;
      setActiveSharing({
        requestId: requestMeta.requestId,
        requestCode: requestMeta.requestCode || '',
        hospitalName: requestMeta.hospitalName || 'Hospital',
        status: requestMeta.status || 'accepted',
      });

      watchIdRef.current = navigator.geolocation.watchPosition(
        (pos) => {
          const coords = {
            lat: pos.coords.latitude,
            lng: pos.coords.longitude,
          };
          latestCoordsRef.current = coords;
          setGeoError('');
          pushLatestLocation(coords);
        },
        (err) => {
          setGeoError(formatGeoError(err));
          if (err?.code === 1) {
            stopSharing('browser_denied', { preserveError: true });
          }
        },
        {
          enableHighAccuracy: true,
          maximumAge: 5000,
          timeout: 15000,
        }
      );

      intervalRef.current = setInterval(() => {
        if (latestCoordsRef.current) {
          pushLatestLocation(latestCoordsRef.current);
        }
      }, SEND_INTERVAL_MS);

      return true;
    },
    [clearWatchers, pushLatestLocation, stopSharing]
  );

  // Resume active sharing session on reload if donor is logged in
  useEffect(() => {
    if (!isAuthenticated || user?.role !== 'donor') {
      clearWatchers();
      activeRequestIdRef.current = null;
      setActiveSharing(null);
      setGeoError('');
      return;
    }

    let cancelled = false;
    donorService
      .getIncomingRequests()
      .then((data) => {
        if (cancelled) return;
        const active = (data?.requests || []).find(
          (r) =>
            r.myResponse === 'accepted' &&
            r.trackingSession?.sharing === true &&
            ['accepted', 'on_the_way'].includes(r.trackingSession?.status)
        );
        if (active && !activeRequestIdRef.current) {
          startSharing({
            requestId: active._id,
            requestCode: active.requestCode,
            hospitalName: active.hospitalName,
            status: active.trackingSession.status,
          });
        }
      })
      .catch(() => {
        // ignore initial check errors
      });

    return () => {
      cancelled = true;
    };
  }, [clearWatchers, isAuthenticated, startSharing, user?.role]);

  useEffect(() => () => clearWatchers(), [clearWatchers]);

  return (
    <LiveTrackingContext.Provider
      value={{
        activeSharing,
        geoError,
        lastSentAt,
        sending,
        startSharing,
        stopSharing,
      }}
    >
      {children}
    </LiveTrackingContext.Provider>
  );
}

export function useLiveTracking() {
  return useContext(LiveTrackingContext);
}
