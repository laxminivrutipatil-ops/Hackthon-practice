import React, { useMemo } from 'react';
import {
  ComputedSafeRoute,
  LiveLocationState,
  RoadCondition,
  Shelter,
  TravelMode,
} from '../types/emergency';
import { haversineDistanceKm } from '../utils/dijkstraRouter';
import {
  BedDouble,
  Car,
  CheckCircle2,
  Footprints,
  Home,
  LocateFixed,
  MapPin,
  Navigation,
  ShieldAlert,
  Stethoscope,
  Utensils,
  Bike,
  XCircle,
  AlertTriangle,
} from 'lucide-react';

interface SafeRouteFinderProps {
  shelters: Shelter[];
  liveLocation: LiveLocationState;
  manualStartPoint: { lat: number; lng: number } | null;
  travelMode: TravelMode;
  selectedShelterId: string | null;
  activeRoute: ComputedSafeRoute | null;
  selectedRegionId: string;
  onChangeTravelMode: (mode: TravelMode) => void;
  onSelectShelter: (shelterId: string) => void;
  onRequestLiveLocation: () => void;
  onStartManualOriginPick: () => void;
  onClearManualOrigin: () => void;
}

function stepConditionBadge(condition: RoadCondition): {
  label: string;
  colorClass: string;
} {
  switch (condition) {
    case 'safe':
      return { label: 'Safe road', colorClass: 'text-green-700' };
    case 'caution':
      return { label: 'Caution', colorClass: 'text-orange-600' };
    case 'moderate':
      return { label: 'Moderate hazard', colorClass: 'text-orange-700' };
    case 'severe':
      return { label: 'Dangerous road', colorClass: 'text-red-700' };
    case 'blocked':
      return { label: 'Blocked road', colorClass: 'text-slate-900' };
  }
}

export const SafeRouteFinder: React.FC<SafeRouteFinderProps> = ({
  shelters,
  liveLocation,
  manualStartPoint,
  travelMode,
  selectedShelterId,
  activeRoute,
  onChangeTravelMode,
  onSelectShelter,
  onRequestLiveLocation,
  onStartManualOriginPick,
  onClearManualOrigin,
}) => {
  const hasLiveGps =
    liveLocation.status === 'active' &&
    liveLocation.lat !== null &&
    liveLocation.lng !== null;

  const activeOrigin = hasLiveGps
    ? { lat: liveLocation.lat!, lng: liveLocation.lng!, source: 'gps' as const }
    : manualStartPoint
      ? {
          lat: manualStartPoint.lat,
          lng: manualStartPoint.lng,
          source: 'manual' as const,
        }
      : null;

  // Calculate distance strictly from citizen's live GPS coordinates and limit to 5 km max
  const sortedShelters = useMemo(() => {
    if (!hasLiveGps || liveLocation.lat === null || liveLocation.lng === null) {
      return [];
    }

    const list = shelters
      .map((s) => {
        const distKm = haversineDistanceKm(
          liveLocation.lat!,
          liveLocation.lng!,
          s.lat,
          s.lng
        );
        return { shelter: s, distKm };
      })
      .filter((item) => item.distKm <= 5);

    return list.sort((a, b) => {
      const aUsable = a.shelter.isOpen && a.shelter.availableBeds > 0;
      const bUsable = b.shelter.isOpen && b.shelter.availableBeds > 0;
      if (aUsable !== bUsable) return aUsable ? -1 : 1;
      return a.distKm - b.distKm;
    });
  }, [shelters, hasLiveGps, liveLocation.lat, liveLocation.lng]);

  const selectedShelter =
    sortedShelters.find((item) => item.shelter.id === selectedShelterId)?.shelter ??
    null;

  return (
    <section
      id="shelters-section"
      aria-labelledby="safe-route-heading"
      className="civic-card p-5 sm:p-7 space-y-6"
    >
      {/* Header & Travel Mode */}
      <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h2 id="safe-route-heading" className="text-2xl font-extrabold text-[#0F294A]">
            Find Safe Shelter
          </h2>
          <p className="text-sm sm:text-base text-slate-600 mt-1">
            Open shelters within 5 km. Green line shows safest route.
          </p>
        </div>

        {/* Travel Mode */}
        <div className="flex flex-col gap-1.5">
          <span className="text-xs font-bold text-[#13315C]">Travel by</span>
          <div
            role="group"
            aria-label="Travel mode"
            className="inline-flex items-center p-1 bg-[#EFF5FC] border border-blue-200/80 rounded-xl gap-1"
          >
            <button
              type="button"
              onClick={() => onChangeTravelMode('walking')}
              className={`min-h-[46px] px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                travelMode === 'walking'
                  ? 'bg-[#13315C] text-white shadow-xs'
                  : 'text-[#13315C] hover:bg-white/80'
              }`}
            >
              <Footprints className="w-4 h-4" aria-hidden="true" />
              <span>Walk</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTravelMode('two_wheeler')}
              className={`min-h-[46px] px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                travelMode === 'two_wheeler'
                  ? 'bg-[#13315C] text-white shadow-xs'
                  : 'text-[#13315C] hover:bg-white/80'
              }`}
            >
              <Bike className="w-4 h-4" aria-hidden="true" />
              <span>2-Wheeler</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeTravelMode('car')}
              className={`min-h-[46px] px-4 py-2 rounded-lg text-sm font-bold inline-flex items-center gap-2 transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                travelMode === 'car'
                  ? 'bg-[#13315C] text-white shadow-xs'
                  : 'text-[#13315C] hover:bg-white/80'
              }`}
            >
              <Car className="w-4 h-4" aria-hidden="true" />
              <span>Car</span>
            </button>
          </div>
        </div>
      </div>

      {/* Soft Blue Location Status Strip */}
      <div className="civic-info-panel p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div className="text-sm sm:text-base font-semibold text-[#0F294A]">
          {activeOrigin?.source === 'gps' ? (
            <div className="flex items-center gap-2">
              <LocateFixed className="w-5 h-5 text-[#13315C] shrink-0" aria-hidden="true" />
              <span>Using your live GPS.</span>
            </div>
          ) : activeOrigin?.source === 'manual' ? (
            <div className="flex items-center gap-2">
              <MapPin className="w-5 h-5 text-[#13315C] shrink-0" aria-hidden="true" />
              <span>Using selected map point (not live GPS).</span>
            </div>
          ) : (
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-5 h-5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>Turn on GPS to find nearby shelters.</span>
            </div>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {activeOrigin?.source !== 'gps' && (
            <button
              type="button"
              onClick={onRequestLiveLocation}
              className="min-h-[46px] px-4 py-2 rounded-xl bg-[#13315C] hover:bg-[#0D2344] text-white text-sm font-bold inline-flex items-center gap-2 shadow-xs transition-all cursor-pointer whitespace-nowrap"
            >
              <LocateFixed className="w-4 h-4" aria-hidden="true" />
              <span>MY LOCATION</span>
            </button>
          )}
          <button
            type="button"
            onClick={onStartManualOriginPick}
            className="min-h-[46px] px-4 py-2 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-[#0F294A] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
          >
            <MapPin className="w-4 h-4 text-[#13315C]" aria-hidden="true" />
            <span>Pick on Map</span>
          </button>
          {manualStartPoint && activeOrigin?.source === 'manual' && (
            <button
              type="button"
              onClick={onClearManualOrigin}
              className="min-h-[44px] px-3 py-2 rounded-xl text-sm font-semibold text-slate-600 hover:text-[#0F294A] cursor-pointer"
            >
              Clear
            </button>
          )}
        </div>
      </div>

      {/* Main Split: Shelter List + Directions */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 divide-y divide-slate-200 border border-slate-200 rounded-xl overflow-hidden bg-white">
          {!hasLiveGps ? (
            <div className="p-7 bg-[#F8FAFC] text-center space-y-3">
              <LocateFixed className="w-8 h-8 text-[#13315C] mx-auto" aria-hidden="true" />
              <div className="text-lg font-bold text-[#0F294A]">
                Turn on GPS first
              </div>
              <p className="text-sm text-slate-600">
                Shows open shelters within 5 km of you.
              </p>
              <button
                type="button"
                onClick={onRequestLiveLocation}
                className="min-h-[50px] px-6 py-3 rounded-xl bg-[#13315C] hover:bg-[#0D2344] text-white font-bold text-base inline-flex items-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <LocateFixed className="w-5 h-5" aria-hidden="true" />
                <span>MY LOCATION</span>
              </button>
            </div>
          ) : sortedShelters.length === 0 ? (
            <div className="p-7 bg-orange-50/70 text-center space-y-2">
              <AlertTriangle className="w-8 h-8 text-orange-600 mx-auto" aria-hidden="true" />
              <div className="text-lg font-bold text-[#0F294A]">
                No available shelters within 5 km.
              </div>
              <p className="text-sm text-slate-700">
                Call 112 or tap SOS HELP if you need rescue.
              </p>
            </div>
          ) : (
            sortedShelters.map(({ shelter, distKm }) => {
              const isUsable = shelter.isOpen && shelter.availableBeds > 0;
              const isSelected = shelter.id === selectedShelterId;

              return (
                <div
                  key={shelter.id}
                  className={`p-4 sm:p-5 transition-colors ${
                    isSelected ? 'bg-green-50/70' : 'bg-white hover:bg-[#F8FAFD]'
                  }`}
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
                    <div className="space-y-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-sm">
                        {shelter.isOpen ? (
                          shelter.availableBeds > 0 ? (
                            <span className="inline-flex items-center gap-1 font-bold text-green-700">
                              <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                              <span>Open</span>
                            </span>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-bold text-orange-600">
                              <AlertTriangle className="w-4 h-4" aria-hidden="true" />
                              <span>Full</span>
                            </span>
                          )
                        ) : (
                          <span className="inline-flex items-center gap-1 font-bold text-red-700">
                            <XCircle className="w-4 h-4" aria-hidden="true" />
                            <span>Closed</span>
                          </span>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="font-mono-data font-bold text-[#0F294A]">
                          {distKm < 1
                            ? `${Math.round(distKm * 1000)} m`
                            : `${distKm.toFixed(1)} km`}
                        </span>
                      </div>

                      <h3 className="text-lg font-bold text-[#0F294A] flex items-center gap-2">
                        <span
                          className={`w-7 h-7 rounded-full text-white flex items-center justify-center shrink-0 ${
                            isUsable ? 'bg-green-600' : 'bg-slate-500'
                          }`}
                        >
                          <Home className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                        <span>{shelter.name}</span>
                      </h3>
                      <p className="text-sm text-slate-600">{shelter.address}</p>
                    </div>

                    <button
                      type="button"
                      disabled={!isUsable}
                      onClick={() => onSelectShelter(shelter.id)}
                      className={`min-h-[48px] px-5 py-2.5 rounded-xl text-sm font-bold inline-flex items-center justify-center gap-2 shrink-0 whitespace-nowrap transition-all duration-150 ${
                        !isUsable
                          ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                          : isSelected
                            ? 'bg-green-700 text-white shadow-xs cursor-pointer'
                            : 'bg-[#13315C] hover:bg-[#0D2344] hover:-translate-y-0.5 text-white shadow-xs cursor-pointer'
                      }`}
                    >
                      <Navigation className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span>
                        {!shelter.isOpen
                          ? 'Closed'
                          : shelter.availableBeds <= 0
                            ? 'Full'
                            : isSelected
                              ? 'Route Shown'
                              : 'Show Safe Route'}
                      </span>
                    </button>
                  </div>

                  {/* Essential Shelter Info */}
                  <div className="mt-3 pt-3 border-t border-slate-100 grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-sm text-slate-700">
                    <div className="flex items-center gap-2 font-semibold text-[#0F294A] tabular-nums">
                      <BedDouble className="w-4 h-4 text-[#13315C] shrink-0" aria-hidden="true" />
                      <span>{shelter.availableBeds} beds free</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Utensils className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{shelter.foodAvailable}</span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Stethoscope className="w-4 h-4 text-slate-600 shrink-0 mt-0.5" aria-hidden="true" />
                      <span>{shelter.medicalAvailable}</span>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Right: Soft Blue Step-by-step Directions */}
        <div className="lg:col-span-5 civic-info-panel p-4 sm:p-5 space-y-4 lg:sticky lg:top-20">
          <h3 className="text-lg font-bold text-[#0F294A]">Safe Directions</h3>

          {!activeOrigin ? (
            <div className="py-4 text-sm text-slate-700 space-y-3">
              <p>Turn on GPS, then tap a shelter.</p>
              <button
                type="button"
                onClick={onRequestLiveLocation}
                className="min-h-[48px] w-full px-4 py-2.5 rounded-xl bg-[#13315C] hover:bg-[#0D2344] text-white font-bold text-sm inline-flex items-center justify-center gap-2 shadow-xs transition-all cursor-pointer"
              >
                <LocateFixed className="w-4 h-4" aria-hidden="true" />
                <span>MY LOCATION</span>
              </button>
            </div>
          ) : !selectedShelter || !activeRoute ? (
            <p className="py-4 text-sm text-slate-700">
              Tap <strong>Show Safe Route</strong> on any open shelter.
            </p>
          ) : !activeRoute.reachable ? (
            <div className="p-4 rounded-xl bg-red-50 border border-red-200 text-red-900 space-y-2 text-sm">
              <div className="font-bold flex items-center gap-2">
                <ShieldAlert className="w-5 h-5 text-red-700 shrink-0" aria-hidden="true" />
                <span>All roads blocked</span>
              </div>
              <p>Call 112 or tap SOS HELP.</p>
            </div>
          ) : (
            <div className="space-y-4">
              <div
                className={`p-3.5 rounded-xl border text-sm ${
                  activeRoute.usesSevereHazard
                    ? 'bg-orange-50 border-orange-300 text-orange-950'
                    : 'bg-white border-green-300 text-slate-800 shadow-2xs'
                }`}
              >
                <div className="flex items-center gap-2 text-xs font-bold text-green-800 mb-1">
                  <span className="w-4 h-1.5 rounded-full bg-green-600 shrink-0" aria-hidden="true" />
                  <span>Green route on map</span>
                </div>
                <div className="font-bold text-base text-[#0F294A]">
                  {selectedShelter.name}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-data text-sm font-bold text-green-700">
                  <span>{activeRoute.totalDistanceKm.toFixed(1)} km</span>
                  <span aria-hidden="true">·</span>
                  <span>~{activeRoute.estimatedMinutes} mins</span>
                </div>
                <div className="mt-1 text-xs font-mono-data text-slate-600">
                  Route updated at {activeRoute.computedAt}
                </div>
              </div>

              <ol className="space-y-2.5">
                {activeRoute.steps.map((step, index) => {
                  const badge = stepConditionBadge(step.condition);
                  return (
                    <li
                      key={`${step.roadName}-${index}`}
                      className="p-3 rounded-xl bg-white border border-blue-200/70 flex items-start gap-3 text-sm shadow-2xs"
                    >
                      <span className="w-6 h-6 rounded-full bg-green-700 text-white text-xs font-bold flex items-center justify-center shrink-0 mt-0.5 tabular-nums">
                        {index + 1}
                      </span>
                      <div className="min-w-0 space-y-0.5">
                        <div className="text-[#0F294A] font-semibold">
                          {step.instruction}
                        </div>
                        <div className="text-xs font-semibold flex flex-wrap items-center gap-x-2 gap-y-0.5">
                          <span className={badge.colorClass}>{badge.label}</span>
                          <span aria-hidden="true" className="text-slate-400">·</span>
                          <span className="text-slate-600 font-mono-data">
                            Updated {step.updatedAt}
                          </span>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
