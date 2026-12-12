import React, { useMemo, useState } from 'react';
import {
  ComputedSafeRoute,
  EmergencyContact,
  LiveLocationState,
  Shelter,
  TravelMode,
} from '../types/emergency';
import { haversineDistanceKm } from '../utils/dijkstraRouter';
import { ShelterThumbnailSvg } from './ShelterThumbnailSvg';
import {
  AlertTriangle,
  ArrowRight,
  Bike,
  Car,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Footprints,
  Home,
  Info,
  LocateFixed,
  MapPin,
  PhoneCall,
  RefreshCw,
  Route,
  Wifi,
  WifiOff,
} from 'lucide-react';

interface CitizenRightPanelsProps {
  nearbyShelters: Shelter[];
  liveLocation: LiveLocationState;
  hasLiveGps: boolean;
  selectedShelterId: string | null;
  activeRoute: ComputedSafeRoute | null;
  travelMode: TravelMode;
  isOnline: boolean;
  currentClockTime: string;
  lastUpdatedTime: string;
  contacts: EmergencyContact[];
  onChangeTravelMode: (mode: TravelMode) => void;
  onRequestLiveLocation: () => void;
  onViewShelterDetails: (shelterId?: string) => void;
  onRefreshUpdates: () => void;
}

export const CitizenRightPanels: React.FC<CitizenRightPanelsProps> = ({
  nearbyShelters,
  liveLocation,
  hasLiveGps,
  selectedShelterId,
  activeRoute,
  travelMode,
  isOnline,
  currentClockTime,
  lastUpdatedTime,
  contacts,
  onChangeTravelMode,
  onRequestLiveLocation,
  onViewShelterDetails,
  onRefreshUpdates,
}) => {
  const [showLocalContacts, setShowLocalContacts] = useState(false);

  const featuredEntry = useMemo(() => {
    if (!hasLiveGps || liveLocation.lat === null || liveLocation.lng === null) {
      return null;
    }
    const withDist = nearbyShelters.map((shelter) => ({
      shelter,
      distKm: haversineDistanceKm(
        liveLocation.lat!,
        liveLocation.lng!,
        shelter.lat,
        shelter.lng
      ),
    }));
    withDist.sort((a, b) => {
      const aUsable = a.shelter.isOpen && a.shelter.availableBeds > 0;
      const bUsable = b.shelter.isOpen && b.shelter.availableBeds > 0;
      if (aUsable !== bUsable) return aUsable ? -1 : 1;
      return a.distKm - b.distKm;
    });

    if (selectedShelterId) {
      const selected = withDist.find((item) => item.shelter.id === selectedShelterId);
      if (selected) return selected;
    }
    return withDist[0] ?? null;
  }, [hasLiveGps, liveLocation.lat, liveLocation.lng, nearbyShelters, selectedShelterId]);

  const ModeIcon =
    travelMode === 'car'
      ? Car
      : travelMode === 'two_wheeler'
        ? Bike
        : Footprints;

  return (
    <aside aria-label="Shelter, route, and quick information" className="space-y-4">
      {/* 1. Nearby Shelter Card */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_-4px_rgba(15,41,74,0.08)] space-y-3.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="w-7 h-7 rounded-lg bg-green-100 text-green-700 flex items-center justify-center shrink-0">
              <Home className="w-4 h-4" aria-hidden="true" />
            </span>
            <h2 className="text-base sm:text-lg font-bold text-[#0E3A66]">
              Nearby Shelter
            </h2>
          </div>
          {hasLiveGps && nearbyShelters.length > 0 && (
            <span className="text-xs font-semibold text-slate-500">
              {nearbyShelters.length} within 5 km
            </span>
          )}
        </div>

        {!hasLiveGps ? (
          <div className="rounded-xl bg-[#F4F7FB] border border-slate-200 p-3.5 space-y-2.5">
            <p className="text-xs sm:text-sm text-slate-700 font-medium">
              Turn on GPS to find open shelters within 5 km of your live location.
            </p>
            <button
              type="button"
              onClick={onRequestLiveLocation}
              className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-[#0E3A66] hover:bg-[#0A2C4E] text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer"
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />
              <span>Use My Live Location</span>
            </button>
          </div>
        ) : !featuredEntry ? (
          <div className="rounded-xl bg-orange-50 border border-orange-200 p-3.5 space-y-1.5">
            <div className="flex items-center gap-2 text-sm font-bold text-[#0F294A]">
              <AlertTriangle className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
              <span>No available shelters within 5 km.</span>
            </div>
            <p className="text-xs text-slate-700">
              Call 112 or tap Emergency SOS if you need rescue.
            </p>
          </div>
        ) : (
          <>
            <div className="flex items-start gap-3.5">
              <ShelterThumbnailSvg className="w-24 h-[72px] rounded-xl border border-slate-200 shrink-0" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <h3 className="text-sm sm:text-base font-bold text-[#0E3A66] leading-snug line-clamp-2">
                  {featuredEntry.shelter.name}
                </h3>

                <div>
                  {featuredEntry.shelter.isOpen ? (
                    featuredEntry.shelter.availableBeds > 0 ? (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold tabular-nums">
                        <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Open · {featuredEntry.shelter.availableBeds} beds</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-orange-100 text-orange-800 text-xs font-bold">
                        Open · Full
                      </span>
                    )
                  ) : (
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-red-100 text-red-800 text-xs font-bold">
                      Closed
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
              <MapPin className="w-4 h-4 text-[#0E3A66] shrink-0" aria-hidden="true" />
              <span className="font-mono-data">
                {featuredEntry.distKm < 1
                  ? `${Math.round(featuredEntry.distKm * 1000)} m away`
                  : `${featuredEntry.distKm.toFixed(1)} km away`}
              </span>
            </div>

            <button
              type="button"
              onClick={() => onViewShelterDetails(featuredEntry.shelter.id)}
              className="w-full min-h-[44px] px-4 py-2.5 rounded-xl bg-[#0E3A66] hover:bg-[#0A2C4E] text-white text-sm font-bold inline-flex items-center justify-center gap-2 shadow-xs transition-colors cursor-pointer"
            >
              <span>View Details</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </button>
          </>
        )}
      </section>

      {/* 2. Route Information Card */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_-4px_rgba(15,41,74,0.08)] space-y-3.5">
        <div className="flex items-center gap-2">
          <Route className="w-5 h-5 text-[#0E3A66] shrink-0" aria-hidden="true" />
          <h2 className="text-base sm:text-lg font-bold text-[#0E3A66]">
            Route Information
          </h2>
        </div>

        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div className="flex items-center gap-2.5">
            <ModeIcon className="w-5 h-5 text-[#0E3A66] shrink-0" aria-hidden="true" />
            {activeRoute && activeRoute.reachable ? (
              <div className="flex items-baseline gap-2">
                <span className="text-xl font-extrabold text-[#0E3A66] font-mono-data">
                  {activeRoute.estimatedMinutes} min
                </span>
                <span className="text-sm font-semibold text-slate-600 font-mono-data">
                  {activeRoute.totalDistanceKm.toFixed(1)} km
                </span>
              </div>
            ) : (
              <div className="text-sm font-semibold text-slate-600">
                {activeRoute && !activeRoute.reachable
                  ? 'Roads blocked'
                  : 'Select a shelter'}
              </div>
            )}
          </div>

          {activeRoute && activeRoute.reachable ? (
            activeRoute.usesSevereHazard ? (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-100 text-orange-800 text-xs font-bold">
                <AlertTriangle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Caution</span>
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#DCFCE7] text-[#15803D] text-xs font-bold">
                <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Safe Route</span>
              </span>
            )
          ) : (
            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-slate-600 text-xs font-semibold">
              Green Route
            </span>
          )}
        </div>

        {/* Travel Mode Dropdown */}
        <div className="relative">
          <label htmlFor="sidebar-travel-mode" className="sr-only">
            Travel mode
          </label>
          <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#0E3A66]">
            <ModeIcon className="w-4 h-4" aria-hidden="true" />
          </span>
          <select
            id="sidebar-travel-mode"
            value={travelMode}
            onChange={(e) => onChangeTravelMode(e.target.value as TravelMode)}
            className="w-full min-h-[44px] pl-9 pr-8 py-2 rounded-xl border border-slate-200 bg-slate-50/70 hover:bg-white text-sm font-semibold text-[#0E3A66] focus:outline-2 focus:outline-[#0E3A66] cursor-pointer"
          >
            <option value="walking">Walking</option>
            <option value="two_wheeler">2-Wheeler</option>
            <option value="car">Car</option>
          </select>
        </div>

        <div className="space-y-1.5 pt-2 border-t border-slate-100 text-xs text-slate-600">
          <div className="flex items-center justify-between gap-2">
            <span>Current time</span>
            <span className="font-mono-data font-semibold text-[#0E3A66]">
              {currentClockTime}
            </span>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span>Route updated at</span>
            <span className="font-mono-data font-bold text-[#15803D]">
              {activeRoute ? activeRoute.computedAt : '--'}
            </span>
          </div>

          {activeRoute && activeRoute.reachable && activeRoute.steps.length > 0 && (
            <div className="flex items-center justify-between gap-2">
              <span>Road check</span>
              <span className="font-mono-data font-semibold text-[#0E3A66]">
                {activeRoute.steps.find((s) => s.distanceKm > 0)?.updatedAt ?? 'Just now'}
              </span>
            </div>
          )}
        </div>
      </section>

      {/* 3. Quick Information Card */}
      <section className="bg-white border border-slate-200/90 rounded-2xl p-4 sm:p-5 shadow-[0_4px_20px_-4px_rgba(15,41,74,0.08)] space-y-3">
        <div className="flex items-center gap-2">
          <Info className="w-5 h-5 text-[#0E3A66] shrink-0" aria-hidden="true" />
          <h2 className="text-base sm:text-lg font-bold text-[#0E3A66]">
            Quick Information
          </h2>
        </div>

        <div className="space-y-2.5 text-sm">
          {/* Emergency Helpline 112 */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              <PhoneCall className="w-4 h-4 text-[#0E3A66] shrink-0" aria-hidden="true" />
              <span>Emergency Helpline</span>
            </div>
            <a
              href="tel:112"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 font-extrabold font-mono-data text-xs transition-colors"
            >
              <PhoneCall className="w-3 h-3" aria-hidden="true" />
              <span>112</span>
            </a>
          </div>

          {/* Current Real Time */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              <Clock className="w-4 h-4 text-[#0E3A66] shrink-0" aria-hidden="true" />
              <span>Real Time</span>
            </div>
            <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-[#0E3A66] font-bold font-mono-data text-xs">
              {currentClockTime}
            </span>
          </div>

          {/* Last Sync */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              <RefreshCw className="w-4 h-4 text-[#0E3A66] shrink-0" aria-hidden="true" />
              <span>Last Sync</span>
            </div>
            <button
              type="button"
              onClick={onRefreshUpdates}
              title="Tap to refresh sync and route time"
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DCFCE7] hover:bg-green-200/80 text-[#15803D] font-bold font-mono-data text-xs cursor-pointer transition-colors"
            >
              <span>{lastUpdatedTime}</span>
            </button>
          </div>

          {/* Online / Offline Status */}
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-slate-700 font-medium">
              {isOnline ? (
                <Wifi className="w-4 h-4 text-green-700 shrink-0" aria-hidden="true" />
              ) : (
                <WifiOff className="w-4 h-4 text-orange-600 shrink-0" aria-hidden="true" />
              )}
              <span>Connection</span>
            </div>
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                isOnline
                  ? 'bg-slate-100 text-[#0E3A66]'
                  : 'bg-orange-100 text-orange-800'
              }`}
            >
              {isOnline ? 'Online' : 'Offline'}
            </span>
          </div>
        </div>

        {/* Local Demo Contacts Toggle */}
        <div className="pt-2 border-t border-slate-100">
          <button
            type="button"
            onClick={() => setShowLocalContacts((prev) => !prev)}
            className="w-full flex items-center justify-between text-xs font-semibold text-[#0E3A66] hover:text-blue-700 py-1 cursor-pointer"
          >
            <span>Local Relief Contacts (Demo)</span>
            {showLocalContacts ? (
              <ChevronUp className="w-4 h-4" aria-hidden="true" />
            ) : (
              <ChevronDown className="w-4 h-4" aria-hidden="true" />
            )}
          </button>

          {showLocalContacts && (
            <div className="mt-2 space-y-1.5">
              {contacts.map((contact) => (
                <a
                  key={contact.id}
                  href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                  className="flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg bg-[#F4F7FB] hover:bg-blue-50 text-xs transition-colors"
                >
                  <span className="font-semibold text-[#0E3A66] truncate">
                    {contact.role}
                  </span>
                  <span className="font-mono-data font-bold text-slate-700 shrink-0">
                    {contact.phone}
                  </span>
                </a>
              ))}
            </div>
          )}
        </div>
      </section>
    </aside>
  );
};
