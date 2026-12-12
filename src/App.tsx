import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  DEMO_EMERGENCY_CONTACTS,
  INITIAL_ROAD_EDGES,
  INITIAL_ROAD_NODES,
  INITIAL_SAFE_ZONES,
  INITIAL_SHELTERS,
  INITIAL_VERIFIED_HAZARDS,
} from './data/indiaNetwork';
import {
  CitizenHazardReport,
  SOSRequest,
  TravelMode,
} from './types/emergency';
import { useLiveLocation } from './hooks/useLiveLocation';
import {
  computeSafeRouteToShelter,
  haversineDistanceKm,
} from './utils/dijkstraRouter';
import { CitizenEmergencyMap } from './components/CitizenEmergencyMap';
import { CitizenRightPanels } from './components/CitizenRightPanels';
import { SafeRouteFinder } from './components/SafeRouteFinder';
import { RoadHazardReportSection } from './components/RoadHazardReportSection';
import { SOSEmergencyModal } from './components/SOSEmergencyModal';
import { CitizenStatusSection } from './components/CitizenStatusSection';
import {
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  ChevronDown,
  Clock,
  Home,
  ListChecks,
  MapPin,
  PhoneCall,
  ShieldCheck,
  Siren,
  User,
  Wifi,
  WifiOff,
} from 'lucide-react';

type PortalTab = 'map' | 'shelters' | 'report' | 'status';

const SOS_STORAGE_KEY = 'jeevsetu_citizen_sos_v1';
const REPORTS_STORAGE_KEY = 'jeevsetu_citizen_reports_v1';
const CITIZEN_NAME_STORAGE_KEY = 'jeevsetu_citizen_name_v1';
const MAX_SHELTER_RADIUS_KM = 5;

function formatNowTime(): string {
  return new Date().toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

export default function App() {
  const { location: liveLocation, requestLiveLocation } = useLiveLocation();

  const [activeTab, setActiveTab] = useState<PortalTab>('map');
  const [isOnline, setIsOnline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine : true
  );
  const [currentClockTime, setCurrentClockTime] = useState<string>(() =>
    formatNowTime()
  );
  const [lastUpdatedTime, setLastUpdatedTime] = useState<string>(() =>
    formatNowTime()
  );
  const [routeRefreshCount, setRouteRefreshCount] = useState<number>(0);

  const [citizenName, setCitizenName] = useState<string>(() => {
    try {
      const saved = localStorage.getItem(CITIZEN_NAME_STORAGE_KEY);
      return saved && saved.trim() ? saved.trim() : 'Citizen';
    } catch {
      return 'Citizen';
    }
  });
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [nameDraft, setNameDraft] = useState(citizenName);

  // Official read-only demo datasets
  const [nodes] = useState(INITIAL_ROAD_NODES);
  const [edges] = useState(INITIAL_ROAD_EDGES);
  const [shelters] = useState(INITIAL_SHELTERS);
  const [verifiedHazards] = useState(INITIAL_VERIFIED_HAZARDS);
  const [safeZones] = useState(INITIAL_SAFE_ZONES);

  // Map & Routing UI state
  const [selectedRegionId, setSelectedRegionId] = useState<string>('all');
  const [travelMode, setTravelMode] = useState<TravelMode>('car');
  const [selectedShelterId, setSelectedShelterId] = useState<string | null>(null);
  const [manualStartPoint, setManualStartPoint] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [pickMode, setPickMode] = useState<
    'none' | 'report_hazard' | 'manual_origin'
  >('none');
  const [pickedHazardLocation, setPickedHazardLocation] = useState<{
    lat: number;
    lng: number;
  } | null>(null);

  // Citizen SOS & Road Hazard Reports (persisted locally for offline resilience)
  const [sosRequests, setSosRequests] = useState<SOSRequest[]>(() => {
    try {
      const raw = localStorage.getItem(SOS_STORAGE_KEY);
      return raw ? (JSON.parse(raw) as SOSRequest[]) : [];
    } catch {
      return [];
    }
  });

  const [submittedReports, setSubmittedReports] = useState<CitizenHazardReport[]>(
    () => {
      try {
        const raw = localStorage.getItem(REPORTS_STORAGE_KEY);
        return raw ? (JSON.parse(raw) as CitizenHazardReport[]) : [];
      } catch {
        return [];
      }
    }
  );

  const [isSOSModalOpen, setIsSOSModalOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(SOS_STORAGE_KEY, JSON.stringify(sosRequests));
    } catch {
      // Ignore quota errors
    }
  }, [sosRequests]);

  useEffect(() => {
    try {
      localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(submittedReports));
    } catch {
      // Ignore quota errors
    }
  }, [submittedReports]);

  useEffect(() => {
    try {
      localStorage.setItem(CITIZEN_NAME_STORAGE_KEY, citizenName);
    } catch {
      // Ignore quota errors
    }
  }, [citizenName]);

  // Live real-time clock ticking every second
  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentClockTime(formatNowTime());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Listen to browser online/offline state and sync Pending Sync items when online returns
  useEffect(() => {
    const handleOnline = () => {
      setIsOnline(true);
      setLastUpdatedTime(formatNowTime());

      setSosRequests((prev) =>
        prev.map((item) =>
          item.status === 'Pending Sync'
            ? {
                ...item,
                status: 'Pending',
                updatedAt: formatNowTime(),
              }
            : item
        )
      );

      setSubmittedReports((prev) =>
        prev.map((rep) =>
          rep.syncStatus === 'Pending Sync'
            ? { ...rep, syncStatus: 'Synced' }
            : rep
        )
      );
    };

    const handleOffline = () => {
      setIsOnline(false);
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  const hasLiveGps =
    liveLocation.status === 'active' &&
    liveLocation.lat !== null &&
    liveLocation.lng !== null;

  // Strictly show only shelters within 5 km of the citizen's actual live GPS location
  const nearbyShelters = useMemo(() => {
    if (!hasLiveGps || liveLocation.lat === null || liveLocation.lng === null) {
      return [];
    }
    return shelters.filter(
      (s) =>
        haversineDistanceKm(
          liveLocation.lat!,
          liveLocation.lng!,
          s.lat,
          s.lng
        ) <= MAX_SHELTER_RADIUS_KM
    );
  }, [shelters, hasLiveGps, liveLocation.lat, liveLocation.lng]);

  // Map displays strictly 5 km shelters when live GPS is active; regional reference shelters before GPS is enabled
  const mapShelters = useMemo(() => {
    if (hasLiveGps) {
      return nearbyShelters;
    }
    if (selectedRegionId === 'all') {
      return shelters;
    }
    return shelters.filter((s) => s.regionId === selectedRegionId);
  }, [hasLiveGps, nearbyShelters, shelters, selectedRegionId]);

  // Auto-select nearest open shelter when live GPS activates and none is selected yet
  useEffect(() => {
    if (!hasLiveGps || liveLocation.lat === null || liveLocation.lng === null) {
      return;
    }
    if (
      selectedShelterId &&
      !nearbyShelters.some((s) => s.id === selectedShelterId)
    ) {
      setSelectedShelterId(null);
      return;
    }
    if (!selectedShelterId && nearbyShelters.length > 0) {
      const usable = nearbyShelters
        .filter((s) => s.isOpen && s.availableBeds > 0)
        .sort(
          (a, b) =>
            haversineDistanceKm(liveLocation.lat!, liveLocation.lng!, a.lat, a.lng) -
            haversineDistanceKm(liveLocation.lat!, liveLocation.lng!, b.lat, b.lng)
        );
      if (usable[0]) {
        setSelectedShelterId(usable[0].id);
      }
    }
  }, [hasLiveGps, liveLocation.lat, liveLocation.lng, nearbyShelters, selectedShelterId]);

  const routeOrigin = useMemo(() => {
    if (hasLiveGps && liveLocation.lat !== null && liveLocation.lng !== null) {
      return { lat: liveLocation.lat, lng: liveLocation.lng };
    }
    return manualStartPoint;
  }, [hasLiveGps, liveLocation.lat, liveLocation.lng, manualStartPoint]);

  const activeRoute = useMemo(() => {
    if (!routeOrigin || !selectedShelterId) return null;
    const shelter = nearbyShelters.find((s) => s.id === selectedShelterId);
    if (!shelter) return null;

    return computeSafeRouteToShelter({
      originLat: routeOrigin.lat,
      originLng: routeOrigin.lng,
      shelter,
      nodes,
      edges,
      mode: travelMode,
    });
  }, [routeOrigin, selectedShelterId, nearbyShelters, nodes, edges, travelMode, routeRefreshCount]);

  const handleMapPick = useCallback(
    (lat: number, lng: number) => {
      if (pickMode === 'report_hazard') {
        setPickedHazardLocation({ lat, lng });
        setPickMode('none');
        setActiveTab('report');
      } else if (pickMode === 'manual_origin') {
        setManualStartPoint({ lat, lng });
        setPickMode('none');
        setActiveTab('shelters');
      }
    },
    [pickMode]
  );

  const handleSelectShelterAndShowMap = useCallback((shelterId: string) => {
    setSelectedShelterId(shelterId);
    setActiveTab('map');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleViewShelterDetails = useCallback((shelterId?: string) => {
    if (shelterId) {
      setSelectedShelterId(shelterId);
    }
    setActiveTab('shelters');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, []);

  const handleSubmitReport = useCallback(
    (
      payload: Omit<
        CitizenHazardReport,
        'id' | 'status' | 'submittedAt' | 'syncStatus'
      >
    ) => {
      const newReport: CitizenHazardReport = {
        ...payload,
        id: `REP-${Math.floor(1000 + Math.random() * 9000)}`,
        status: 'Pending Verification',
        submittedAt: formatNowTime(),
        syncStatus: isOnline ? 'Synced' : 'Pending Sync',
      };
      setSubmittedReports((prev) => [newReport, ...prev]);
    },
    [isOnline]
  );

  const handleSubmitSOS = useCallback(
    (payload: {
      citizenName: string;
      peopleCount: number;
      medicalNeeds: string[];
      additionalInfo: string;
    }): SOSRequest => {
      const gpsReady =
        liveLocation.status === 'active' &&
        liveLocation.lat !== null &&
        liveLocation.lng !== null;
      const now = formatNowTime();

      if (payload.citizenName.trim()) {
        setCitizenName(payload.citizenName.trim());
        setNameDraft(payload.citizenName.trim());
      }

      const newSOS: SOSRequest = {
        id: `SOS-${Math.floor(10000 + Math.random() * 90000)}`,
        citizenName: payload.citizenName,
        lat: gpsReady ? liveLocation.lat : null,
        lng: gpsReady ? liveLocation.lng : null,
        gpsAvailable: gpsReady,
        peopleCount: payload.peopleCount,
        medicalNeeds: payload.medicalNeeds,
        additionalInfo: payload.additionalInfo,
        status: isOnline ? 'Pending' : 'Pending Sync',
        assignedOfficer: null,
        createdAt: now,
        updatedAt: now,
        offlineCreated: !isOnline,
      };

      setSosRequests((prev) => [newSOS, ...prev]);
      setLastUpdatedTime(now);
      return newSOS;
    },
    [isOnline, liveLocation]
  );

  const handleRefreshUpdates = useCallback(() => {
    setLastUpdatedTime(formatNowTime());
    setRouteRefreshCount((prev) => prev + 1);
    if (navigator.onLine) {
      setIsOnline(true);
    }
  }, []);

  const handleSaveProfileName = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = nameDraft.trim() || 'Citizen';
    setCitizenName(cleaned);
    setNameDraft(cleaned);
    setIsProfileOpen(false);
  };

  const activeSOS = sosRequests[0] ?? null;
  const openNearbyCount = nearbyShelters.filter(
    (s) => s.isOpen && s.availableBeds > 0
  ).length;

  const safetyBannerText = useMemo(() => {
    if (activeSOS && activeSOS.status !== 'Rescued') {
      return `Active SOS (${activeSOS.status}): Stay in a safe place or call 112 if urgent.`;
    }
    if (hasLiveGps) {
      if (openNearbyCount > 0) {
        return `GPS active. ${openNearbyCount} open shelter${openNearbyCount > 1 ? 's' : ''} within 5 km. Stay alert and follow official updates.`;
      }
      return 'No available shelters within 5 km. Stay alert and call 112 if you need rescue.';
    }
    return 'Turn on GPS to check your nearby safe status and shelters within 5 km.';
  }, [activeSOS, hasLiveGps, openNearbyCount]);

  return (
    <div className="min-h-screen flex flex-col bg-[#F3F6FA] text-[#0E3A66]">
      {/* 1. White Top Header */}
      <header className="sticky top-0 z-40 bg-white border-b border-slate-200/90 shadow-[0_2px_12px_-3px_rgba(15,41,74,0.08)]">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 h-16 sm:h-[72px] flex items-center justify-between gap-2 sm:gap-4">
          {/* Left: Official Emblem + Brand + Tagline */}
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className="flex items-center gap-2.5 sm:gap-3 text-left cursor-pointer shrink-0"
          >
            {/* Shield + Handshake Emblem */}
            <svg
              viewBox="0 0 44 48"
              className="w-9 h-10 sm:w-10 sm:h-11 shrink-0"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
              aria-hidden="true"
            >
              <path
                d="M22 2L40 9.5V23.5C40 34.8 32.3 43.3 22 46C11.7 43.3 4 34.8 4 23.5V9.5L22 2Z"
                fill="#0E3A66"
                stroke="#1D4ED8"
                strokeWidth="2"
              />
              <circle cx="22" cy="23" r="11" fill="#FFFFFF" />
              <path
                d="M14.5 23.5L18.5 19.5L22 22.5L25.5 19.5L29.5 23.5"
                stroke="#EA580C"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M16.5 25.5L20 28.5C21.1 29.4 22.9 29.4 24 28.5L27.5 25.5"
                stroke="#15803D"
                strokeWidth="2.4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <div>
              <div className="font-display text-lg sm:text-2xl font-extrabold tracking-tight text-[#0E3A66] leading-none">
                Jeevsetu
              </div>
              <div className="text-[11px] sm:text-xs font-medium text-slate-600 mt-0.5">
                Navigate Smart, Stay Safe.
              </div>
            </div>
          </button>

          {/* Center: Truthful GPS + Online Status Pills */}
          <div className="hidden md:flex items-center gap-2.5">
            {hasLiveGps ? (
              <span className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#EDF7F0] border border-[#BBF7D0] text-[#15803D] text-xs font-bold">
                <span className="w-2.5 h-2.5 rounded-full bg-green-600" aria-hidden="true" />
                <span>GPS Active</span>
              </span>
            ) : (
              <button
                type="button"
                onClick={requestLiveLocation}
                className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-orange-50 hover:bg-orange-100 border border-orange-200 text-orange-800 text-xs font-bold cursor-pointer transition-colors"
              >
                <span className="w-2.5 h-2.5 rounded-full bg-orange-500" aria-hidden="true" />
                <span>
                  {liveLocation.status === 'requesting'
                    ? 'Locating GPS...'
                    : 'GPS Off · Enable'}
                </span>
              </button>
            )}

            <span
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border text-xs font-bold ${
                isOnline
                  ? 'bg-[#F4F7FB] border-slate-200 text-[#0E3A66]'
                  : 'bg-orange-50 border-orange-200 text-orange-800'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-3.5 h-3.5 text-[#0E3A66]" aria-hidden="true" />
              ) : (
                <WifiOff className="w-3.5 h-3.5 text-orange-700" aria-hidden="true" />
              )}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>

            <span
              aria-label="Current real time"
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full border border-slate-200 bg-[#F4F7FB] text-[#0E3A66] text-xs font-mono-data font-bold"
            >
              <Clock className="w-3.5 h-3.5 text-[#0E3A66]" aria-hidden="true" />
              <span>{currentClockTime}</span>
            </span>
          </div>

          {/* Right: Citizen Profile Dropdown */}
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => setIsProfileOpen((prev) => !prev)}
              aria-expanded={isProfileOpen}
              className="inline-flex items-center gap-2 px-2.5 sm:px-3 py-1.5 rounded-full hover:bg-slate-100 transition-colors cursor-pointer"
            >
              <span className="w-8 h-8 rounded-full bg-slate-200 text-[#0E3A66] flex items-center justify-center shrink-0">
                <User className="w-4 h-4" aria-hidden="true" />
              </span>
              <span className="hidden sm:inline text-sm font-semibold text-[#0E3A66] max-w-[140px] truncate">
                Hello, {citizenName}
              </span>
              <ChevronDown className="w-4 h-4 text-slate-500" aria-hidden="true" />
            </button>

            {isProfileOpen && (
              <div className="absolute right-0 mt-2 w-72 bg-white border border-slate-200 rounded-2xl shadow-xl p-4 z-50 space-y-3">
                <form onSubmit={handleSaveProfileName} className="space-y-2">
                  <label
                    htmlFor="citizen-profile-name"
                    className="block text-xs font-bold text-[#0E3A66]"
                  >
                    Your Display Name
                  </label>
                  <div className="flex gap-2">
                    <input
                      id="citizen-profile-name"
                      type="text"
                      value={nameDraft}
                      onChange={(e) => setNameDraft(e.target.value)}
                      placeholder="Citizen"
                      className="flex-1 min-w-0 px-3 py-2 rounded-xl border border-slate-300 text-sm text-[#0E3A66] focus:outline-2 focus:outline-[#0E3A66]"
                    />
                    <button
                      type="submit"
                      className="px-3 py-2 rounded-xl bg-[#0E3A66] hover:bg-[#0A2C4E] text-white text-xs font-bold cursor-pointer"
                    >
                      Save
                    </button>
                  </div>
                </form>

                {/* Mobile GPS & Online summary inside popover */}
                <div className="md:hidden pt-2 border-t border-slate-100 flex flex-wrap gap-2">
                  {hasLiveGps ? (
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#EDF7F0] text-[#15803D] text-xs font-bold">
                      <span className="w-2 h-2 rounded-full bg-green-600" />
                      <span>GPS Active</span>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        requestLiveLocation();
                        setIsProfileOpen(false);
                      }}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-orange-50 text-orange-800 text-xs font-bold cursor-pointer"
                    >
                      <span>Enable GPS</span>
                    </button>
                  )}
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-slate-100 text-[#0E3A66] text-xs font-bold">
                    {isOnline ? 'Online' : 'Offline'}
                  </span>
                </div>

                <div className="pt-2 border-t border-slate-100">
                  <a
                    href="tel:112"
                    className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-extrabold inline-flex items-center justify-center gap-2"
                  >
                    <PhoneCall className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Call National Helpline 112</span>
                  </a>
                </div>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2. Main Workspace (extra bottom padding for fixed bottom bar) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-3 sm:px-6 pt-4 sm:pt-5 pb-24">
        {/* Compact Mobile GPS Bar */}
        <div className="md:hidden mb-3 flex items-center justify-between gap-2 bg-white border border-slate-200 rounded-xl px-3 py-2">
          {hasLiveGps ? (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[#15803D]">
              <span className="w-2 h-2 rounded-full bg-green-600" />
              <span>GPS Active</span>
            </span>
          ) : (
            <button
              type="button"
              onClick={requestLiveLocation}
              className="inline-flex items-center gap-1.5 text-xs font-bold text-orange-700 cursor-pointer"
            >
              <span className="w-2 h-2 rounded-full bg-orange-500" />
              <span>GPS Off · Tap to Turn On</span>
            </button>
          )}
          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono-data font-bold text-[#0E3A66]">
              {currentClockTime}
            </span>
            <span className="text-xs font-semibold text-slate-600">
              {isOnline ? 'Online' : 'Offline'}
            </span>
            <a
              href="tel:112"
              className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-extrabold"
            >
              112
            </a>
          </div>
        </div>

        {/* MAP TAB (Kept mounted so Leaflet state/zoom persists cleanly) */}
        <div className={activeTab === 'map' ? 'block' : 'hidden'}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Left Column: Map + 3 Action Cards + Green Safety Status Strip */}
            <div className="lg:col-span-8 space-y-4">
              <CitizenEmergencyMap
                nodes={nodes}
                edges={edges}
                shelters={mapShelters}
                hazards={verifiedHazards}
                safeZones={safeZones}
                liveLocation={liveLocation}
                manualStartPoint={manualStartPoint}
                activeRoute={activeRoute}
                selectedShelterId={selectedShelterId}
                pickMode={pickMode}
                pickedHazardLocation={pickedHazardLocation}
                selectedRegionId={selectedRegionId}
                isOnline={isOnline}
                isVisible={activeTab === 'map'}
                onRequestLiveLocation={requestLiveLocation}
                onSelectRegion={setSelectedRegionId}
                onSelectShelter={setSelectedShelterId}
                onMapPick={handleMapPick}
                onCancelPickMode={() => setPickMode('none')}
              />

              {/* 3 Main Action Cards Below Map */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                {/* Find Shelter (Navy Blue) */}
                <button
                  type="button"
                  onClick={() => setActiveTab('shelters')}
                  className="group min-h-[76px] px-4 py-3.5 rounded-2xl bg-[#0E3A66] hover:bg-[#0A2C4E] active:scale-[0.99] text-white shadow-md flex items-center gap-3.5 text-left transition-all cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
                    <Home className="w-6 h-6 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-base sm:text-lg font-extrabold leading-tight">
                      Find Shelter
                    </div>
                    <div className="text-xs text-blue-100 mt-0.5 truncate">
                      Locate nearby shelters
                    </div>
                  </div>
                </button>

                {/* Report Hazard (Orange) */}
                <button
                  type="button"
                  onClick={() => setActiveTab('report')}
                  className="group min-h-[76px] px-4 py-3.5 rounded-2xl bg-[#F59E0B] hover:bg-[#D97706] active:scale-[0.99] text-white shadow-md flex items-center gap-3.5 text-left transition-all cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <AlertTriangle className="w-6 h-6 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-base sm:text-lg font-extrabold leading-tight">
                      Report Hazard
                    </div>
                    <div className="text-xs text-amber-50 mt-0.5 truncate">
                      Inform about dangers
                    </div>
                  </div>
                </button>

                {/* Emergency SOS (Red) */}
                <button
                  type="button"
                  onClick={() => setIsSOSModalOpen(true)}
                  className="group min-h-[76px] px-4 py-3.5 rounded-2xl bg-[#DC2626] hover:bg-[#B91C1C] active:scale-[0.99] text-white shadow-md flex items-center gap-3.5 text-left transition-all cursor-pointer"
                >
                  <span className="w-11 h-11 rounded-xl bg-white/20 flex items-center justify-center shrink-0">
                    <Siren className="w-6 h-6 text-white" aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-base sm:text-lg font-extrabold leading-tight">
                      Emergency SOS
                    </div>
                    <div className="text-xs text-red-100 mt-0.5 truncate">
                      Request immediate help
                    </div>
                  </div>
                </button>
              </div>

              {/* Green Safety Notification Strip */}
              <div
                role="status"
                className="rounded-xl bg-[#E9F5EC] border border-[#B7E4C7] px-4 py-3 flex items-center gap-3 text-sm font-semibold text-[#14532D] shadow-2xs"
              >
                <span className="w-7 h-7 rounded-lg bg-[#16A34A] text-white flex items-center justify-center shrink-0">
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                </span>
                <span>{safetyBannerText}</span>
              </div>
            </div>

            {/* Right Column: Nearby Shelter, Route Information, Quick Information */}
            <div className="lg:col-span-4">
              <CitizenRightPanels
                nearbyShelters={nearbyShelters}
                liveLocation={liveLocation}
                hasLiveGps={hasLiveGps}
                selectedShelterId={selectedShelterId}
                activeRoute={activeRoute}
                travelMode={travelMode}
                isOnline={isOnline}
                currentClockTime={currentClockTime}
                lastUpdatedTime={lastUpdatedTime}
                contacts={DEMO_EMERGENCY_CONTACTS}
                onChangeTravelMode={setTravelMode}
                onRequestLiveLocation={requestLiveLocation}
                onViewShelterDetails={handleViewShelterDetails}
                onRefreshUpdates={handleRefreshUpdates}
              />
            </div>
          </div>
        </div>

        {/* SHELTERS TAB */}
        {activeTab === 'shelters' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => setActiveTab('map')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-bold text-[#0E3A66] shadow-2xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Map</span>
              </button>

              {activeRoute && activeRoute.reachable && (
                <button
                  type="button"
                  onClick={() => setActiveTab('map')}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-green-700 hover:bg-green-800 text-white text-sm font-bold shadow-xs cursor-pointer"
                >
                  <span>View Green Route on Map</span>
                </button>
              )}
            </div>

            <SafeRouteFinder
              shelters={nearbyShelters}
              liveLocation={liveLocation}
              manualStartPoint={manualStartPoint}
              travelMode={travelMode}
              selectedShelterId={selectedShelterId}
              activeRoute={activeRoute}
              selectedRegionId={selectedRegionId}
              onChangeTravelMode={setTravelMode}
              onSelectShelter={handleSelectShelterAndShowMap}
              onRequestLiveLocation={requestLiveLocation}
              onStartManualOriginPick={() => {
                setPickMode('manual_origin');
                setActiveTab('map');
              }}
              onClearManualOrigin={() => setManualStartPoint(null)}
            />
          </div>
        )}

        {/* REPORT TAB */}
        {activeTab === 'report' && (
          <div className="space-y-4">
            <div>
              <button
                type="button"
                onClick={() => setActiveTab('map')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-bold text-[#0E3A66] shadow-2xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Map</span>
              </button>
            </div>

            <RoadHazardReportSection
              liveLocation={liveLocation}
              verifiedHazards={verifiedHazards}
              submittedReports={submittedReports}
              pickedLocation={pickedHazardLocation}
              isPickingOnMap={pickMode === 'report_hazard'}
              isOnline={isOnline}
              onStartPickOnMap={() => {
                setPickMode('report_hazard');
                setActiveTab('map');
              }}
              onSetPickedLocation={setPickedHazardLocation}
              onSubmitReport={handleSubmitReport}
            />
          </div>
        )}

        {/* MY STATUS TAB */}
        {activeTab === 'status' && (
          <div className="space-y-5">
            <div>
              <button
                type="button"
                onClick={() => setActiveTab('map')}
                className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-white border border-slate-200 hover:bg-slate-50 text-sm font-bold text-[#0E3A66] shadow-2xs cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                <span>Back to Map</span>
              </button>
            </div>

            <CitizenStatusSection
              activeSOS={activeSOS}
              shelters={nearbyShelters}
              hasLiveGps={hasLiveGps}
              verifiedHazards={verifiedHazards}
              lastUpdatedTime={lastUpdatedTime}
              isOnline={isOnline}
              onRefreshUpdates={handleRefreshUpdates}
              onOpenSOS={() => setIsSOSModalOpen(true)}
            />

            {/* Emergency & Local Relief Helplines Card */}
            <section className="civic-card p-5 sm:p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div>
                  <h2 className="text-lg font-extrabold text-[#0E3A66]">
                    Emergency &amp; Local Relief Contacts
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    National Emergency Helpline 112 and configurable local demo contacts.
                  </p>
                </div>
                <a
                  href="tel:112"
                  className="min-h-[46px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm inline-flex items-center justify-center gap-2 shrink-0"
                >
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  <span>CALL 112</span>
                </a>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {DEMO_EMERGENCY_CONTACTS.map((contact) => (
                  <div
                    key={contact.id}
                    className="p-4 rounded-xl bg-[#F4F7FB] border border-slate-200 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[#0E3A66]">
                        {contact.role}
                      </div>
                      <div className="text-xs text-slate-600 mt-0.5">
                        {contact.note}
                      </div>
                    </div>
                    <a
                      href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                      className="px-3 py-2 rounded-lg bg-white border border-slate-200 text-xs font-mono-data font-bold text-[#0E3A66] hover:bg-blue-50 shrink-0"
                    >
                      {contact.phone}
                    </a>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}
      </main>

      {/* 3. Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Bottom portal navigation"
        className="fixed bottom-0 inset-x-0 z-40 bg-white border-t border-slate-200 shadow-[0_-4px_20px_-4px_rgba(15,41,74,0.08)]"
      >
        <div className="max-w-7xl mx-auto px-2 sm:px-6 pr-20 sm:pr-28 py-1.5 grid grid-cols-4 gap-1.5 sm:gap-3">
          <button
            type="button"
            onClick={() => setActiveTab('map')}
            className={`min-h-[52px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'map'
                ? 'bg-[#0E3A66] text-white shadow-xs'
                : 'text-[#0E3A66] hover:bg-slate-100'
            }`}
          >
            <MapPin className="w-5 h-5" aria-hidden="true" />
            <span>Map</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('shelters')}
            className={`min-h-[52px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'shelters'
                ? 'bg-[#0E3A66] text-white shadow-xs'
                : 'text-[#0E3A66] hover:bg-slate-100'
            }`}
          >
            <BedDouble className="w-5 h-5" aria-hidden="true" />
            <span>Shelters</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('report')}
            className={`min-h-[52px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'report'
                ? 'bg-[#0E3A66] text-white shadow-xs'
                : 'text-[#0E3A66] hover:bg-slate-100'
            }`}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
            <span>Report</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('status')}
            className={`min-h-[52px] px-2 py-1.5 rounded-xl flex flex-col items-center justify-center gap-1 text-xs font-bold transition-colors cursor-pointer ${
              activeTab === 'status'
                ? 'bg-[#0E3A66] text-white shadow-xs'
                : 'text-[#0E3A66] hover:bg-slate-100'
            }`}
          >
            <ListChecks className="w-5 h-5" aria-hidden="true" />
            <span>My Status</span>
          </button>
        </div>
      </nav>

      {/* 4. Floating Circular Red SOS Button at Bottom-Right */}
      <button
        type="button"
        onClick={() => setIsSOSModalOpen(true)}
        aria-label="Emergency SOS"
        className="fixed bottom-3 right-3 sm:bottom-4 sm:right-6 z-50 w-16 h-16 sm:w-[70px] sm:h-[70px] rounded-full bg-[#DC2626] hover:bg-[#B91C1C] active:scale-95 text-white border-4 border-white shadow-[0_8px_24px_rgba(220,38,38,0.45)] flex flex-col items-center justify-center gap-0.5 transition-all cursor-pointer"
      >
        <Siren className="w-6 h-6" aria-hidden="true" />
        <span className="text-xs font-extrabold tracking-wide leading-none">
          SOS
        </span>
      </button>

      {/* SOS Emergency Request Modal */}
      <SOSEmergencyModal
        isOpen={isSOSModalOpen}
        isOnline={isOnline}
        liveLocation={liveLocation}
        onClose={() => setIsSOSModalOpen(false)}
        onRequestLiveLocation={requestLiveLocation}
        onSubmitSOS={handleSubmitSOS}
      />
    </div>
  );
}
