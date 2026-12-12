import { useCallback, useEffect, useRef, useState } from 'react';
import { LiveLocationState } from '../types/emergency';

export function useLiveLocation() {
  const [location, setLocation] = useState<LiveLocationState>({
    status: 'idle',
    lat: null,
    lng: null,
    accuracyMeters: null,
    updatedAt: null,
    errorMessage: null,
  });

  const watchIdRef = useRef<number | null>(null);

  const stopWatching = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, []);

  const requestLiveLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocation({
        status: 'unavailable',
        lat: null,
        lng: null,
        accuracyMeters: null,
        updatedAt: null,
        errorMessage:
          'Your browser or device does not support GPS location. You can still browse the map or pick a point manually.',
      });
      return;
    }

    stopWatching();

    setLocation((prev) => ({
      ...prev,
      status: 'requesting',
      errorMessage: null,
    }));

    const onSuccess = (pos: GeolocationPosition) => {
      setLocation({
        status: 'active',
        lat: pos.coords.latitude,
        lng: pos.coords.longitude,
        accuracyMeters: Math.round(pos.coords.accuracy),
        updatedAt: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        }),
        errorMessage: null,
      });
    };

    const onError = (err: GeolocationPositionError) => {
      if (err.code === err.PERMISSION_DENIED) {
        setLocation({
          status: 'denied',
          lat: null,
          lng: null,
          accuracyMeters: null,
          updatedAt: null,
          errorMessage:
            'Location permission was blocked. Please allow location access in your browser settings, or pick your area on the map.',
        });
        stopWatching();
      } else if (err.code === err.POSITION_UNAVAILABLE) {
        setLocation({
          status: 'unavailable',
          lat: null,
          lng: null,
          accuracyMeters: null,
          updatedAt: null,
          errorMessage:
            'GPS signal is currently unavailable. Move near a window or open sky and try again.',
        });
      } else {
        setLocation({
          status: 'unavailable',
          lat: null,
          lng: null,
          accuracyMeters: null,
          updatedAt: null,
          errorMessage:
            'Location request timed out. Please try again or pick your starting location on the map.',
        });
      }
    };

    const options: PositionOptions = {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 5000,
    };

    navigator.geolocation.getCurrentPosition(onSuccess, onError, options);
    watchIdRef.current = navigator.geolocation.watchPosition(
      onSuccess,
      onError,
      options
    );
  }, [stopWatching]);

  useEffect(() => {
    return () => {
      stopWatching();
    };
  }, [stopWatching]);

  return { location, requestLiveLocation, stopWatching };
}
