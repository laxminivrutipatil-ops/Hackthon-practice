import React, { useState } from 'react';
import {
  CitizenHazardReport,
  HazardCategory,
  HazardSeverity,
  LiveLocationState,
  VerifiedHazard,
} from '../types/emergency';
import {
  Camera,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  ShieldAlert,
} from 'lucide-react';

interface RoadHazardReportSectionProps {
  liveLocation: LiveLocationState;
  verifiedHazards: VerifiedHazard[];
  submittedReports: CitizenHazardReport[];
  pickedLocation: { lat: number; lng: number } | null;
  isPickingOnMap: boolean;
  isOnline: boolean;
  onStartPickOnMap: () => void;
  onSetPickedLocation: (loc: { lat: number; lng: number } | null) => void;
  onSubmitReport: (
    report: Omit<CitizenHazardReport, 'id' | 'status' | 'submittedAt' | 'syncStatus'>
  ) => void;
}

const HAZARD_CATEGORIES: HazardCategory[] = [
  'Flooded road',
  'Blocked road',
  'Damaged bridge',
  'Fallen electric pole or power line',
  'Landslide',
  'Other',
];

export const RoadHazardReportSection: React.FC<RoadHazardReportSectionProps> = ({
  liveLocation,
  verifiedHazards,
  submittedReports,
  pickedLocation,
  isPickingOnMap,
  isOnline,
  onStartPickOnMap,
  onSetPickedLocation,
  onSubmitReport,
}) => {
  const [reportType, setReportType] = useState<'new_hazard' | 'road_clear'>('new_hazard');
  const [category, setCategory] = useState<HazardCategory>('Flooded road');
  const [severity, setSeverity] = useState<HazardSeverity>('Medium');
  const [targetHazardId, setTargetHazardId] = useState<string>(
    verifiedHazards.find((h) => h.isBlocked)?.id ?? ''
  );
  const [description, setDescription] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(undefined);
  const [formError, setFormError] = useState<string | null>(null);
  const [justSubmitted, setJustSubmitted] = useState(false);

  const blockedHazards = verifiedHazards.filter((h) => h.isBlocked);

  const handleUseCurrentGps = () => {
    setFormError(null);
    if (
      liveLocation.status === 'active' &&
      liveLocation.lat !== null &&
      liveLocation.lng !== null
    ) {
      onSetPickedLocation({ lat: liveLocation.lat, lng: liveLocation.lng });
    } else {
      setFormError('Turn on MY LOCATION first, or tap Pick on Map.');
    }
  };

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) {
      setPhotoDataUrl(undefined);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setPhotoDataUrl(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setJustSubmitted(false);

    if (!description.trim()) {
      setFormError('Please type a short note about the road.');
      return;
    }

    let finalLat = pickedLocation?.lat ?? null;
    let finalLng = pickedLocation?.lng ?? null;
    let locationLabel =
      finalLat !== null && finalLng !== null
        ? `${finalLat.toFixed(4)}, ${finalLng.toFixed(4)}`
        : 'Not pinned';

    if (reportType === 'road_clear' && targetHazardId) {
      const target = verifiedHazards.find((h) => h.id === targetHazardId);
      if (target) {
        finalLat = finalLat ?? target.lat;
        finalLng = finalLng ?? target.lng;
        locationLabel = target.roadName;
      }
    } else if (finalLat === null || finalLng === null) {
      setFormError('Please tap MY LOCATION or Pick on Map.');
      return;
    }

    onSubmitReport({
      reportType,
      category: reportType === 'road_clear' ? 'Road Clear' : category,
      severity: reportType === 'road_clear' ? 'Low' : severity,
      lat: finalLat,
      lng: finalLng,
      locationLabel,
      description: description.trim(),
      photoDataUrl,
      targetHazardId: reportType === 'road_clear' ? targetHazardId : undefined,
    });

    setDescription('');
    setPhotoDataUrl(undefined);
    onSetPickedLocation(null);
    setJustSubmitted(true);
  };

  return (
    <section
      id="report-section"
      aria-labelledby="report-hazard-heading"
      className="civic-card p-5 sm:p-7 space-y-6"
    >
      <div className="border-b border-slate-200 pb-4">
        <h2 id="report-hazard-heading" className="text-2xl font-extrabold text-[#0F294A]">
          Report Road Problem
        </h2>
        <p className="text-sm sm:text-base text-slate-600 mt-1">
          Sent for admin check before routes update.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Simple Form */}
        <form onSubmit={handleSubmit} className="lg:col-span-7 space-y-4">
          {/* 1. Report Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              onClick={() => setReportType('new_hazard')}
              className={`min-h-[54px] px-4 py-3 rounded-xl border-2 text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-150 ${
                reportType === 'new_hazard'
                  ? 'border-orange-500 bg-orange-50 text-[#0F294A]'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <ShieldAlert className="w-5 h-5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>Road Problem</span>
            </button>

            <button
              type="button"
              onClick={() => setReportType('road_clear')}
              className={`min-h-[54px] px-4 py-3 rounded-xl border-2 text-base font-bold flex items-center justify-center gap-2.5 cursor-pointer transition-all duration-150 ${
                reportType === 'road_clear'
                  ? 'border-green-700 bg-green-50 text-green-950'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              <CheckCircle2 className="w-5 h-5 text-green-700 shrink-0" aria-hidden="true" />
              <span>Road Is Clear</span>
            </button>
          </div>

          {reportType === 'new_hazard' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Problem Type Dropdown */}
              <div className="space-y-1.5">
                <label
                  htmlFor="hazard-category-select"
                  className="block text-sm font-bold text-[#0F294A]"
                >
                  Problem type (Required)
                </label>
                <select
                  id="hazard-category-select"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as HazardCategory)}
                  className="w-full min-h-[50px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-[#0F294A] text-base font-medium focus:outline-2 focus:outline-[#13315C]"
                >
                  {HAZARD_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>

              {/* Severity Dropdown */}
              <div className="space-y-1.5">
                <label
                  htmlFor="hazard-severity-select"
                  className="block text-sm font-bold text-[#0F294A]"
                >
                  Danger level (Required)
                </label>
                <select
                  id="hazard-severity-select"
                  value={severity}
                  onChange={(e) => setSeverity(e.target.value as HazardSeverity)}
                  className="w-full min-h-[50px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-[#0F294A] text-base font-medium focus:outline-2 focus:outline-[#13315C]"
                >
                  <option value="Low">Low</option>
                  <option value="Medium">Medium</option>
                  <option value="High">High</option>
                </select>
              </div>
            </div>
          ) : (
            <div className="space-y-1.5">
              <label
                htmlFor="blocked-road-select"
                className="block text-sm font-bold text-[#0F294A]"
              >
                Which road is clear? (Required)
              </label>
              <select
                id="blocked-road-select"
                value={targetHazardId}
                onChange={(e) => setTargetHazardId(e.target.value)}
                className="w-full min-h-[50px] px-3.5 py-2 rounded-xl border border-slate-300 bg-white text-[#0F294A] text-base font-medium focus:outline-2 focus:outline-[#13315C]"
              >
                {blockedHazards.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.roadName} — {h.title}
                  </option>
                ))}
                <option value="">Other road (tap Pick on Map)</option>
              </select>
            </div>
          )}

          {/* Location */}
          <div className="space-y-1.5">
            <span className="block text-sm font-bold text-[#0F294A]">
              Location (Required)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleUseCurrentGps}
                className="min-h-[48px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white hover:bg-[#EFF5FC] text-[#0F294A] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer"
              >
                <LocateFixed className="w-4 h-4 text-[#13315C]" aria-hidden="true" />
                <span>MY LOCATION</span>
              </button>

              <button
                type="button"
                onClick={onStartPickOnMap}
                className={`min-h-[48px] px-4 py-2.5 rounded-xl border text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer ${
                  isPickingOnMap
                    ? 'border-[#13315C] bg-[#13315C] text-white'
                    : 'border-slate-300 bg-white hover:bg-[#EFF5FC] text-[#0F294A]'
                }`}
              >
                <MapPin className="w-4 h-4" aria-hidden="true" />
                <span>{isPickingOnMap ? 'Tap Map Now' : 'Pick on Map'}</span>
              </button>
            </div>

            {pickedLocation && (
              <div className="text-xs text-slate-700 font-mono-data pt-1">
                Pinned: {pickedLocation.lat.toFixed(5)},{' '}
                {pickedLocation.lng.toFixed(5)}
              </div>
            )}
          </div>

          {/* Short Description */}
          <div className="space-y-1.5">
            <label
              htmlFor="hazard-description"
              className="block text-sm font-bold text-[#0F294A]"
            >
              Short note (Required)
            </label>
            <input
              id="hazard-description"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder={
                reportType === 'road_clear'
                  ? 'Example: Water gone, cars passing.'
                  : 'Example: Deep water near railway gate.'
              }
              className="w-full min-h-[50px] px-4 py-2.5 rounded-xl border border-slate-300 bg-white text-[#0F294A] text-base focus:outline-2 focus:outline-[#13315C]"
            />
          </div>

          {/* Optional Photo */}
          <div className="space-y-1.5">
            <span className="block text-sm font-semibold text-slate-700">
              Photo (Optional)
            </span>
            <label
              htmlFor="hazard-photo"
              className="min-h-[48px] px-4 py-2.5 rounded-xl border border-dashed border-blue-300 bg-[#EFF5FC] hover:bg-blue-100/70 text-[#0F294A] text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer"
            >
              <Camera className="w-4 h-4 text-[#13315C]" aria-hidden="true" />
              <span>{photoDataUrl ? 'Change Photo' : 'Add Photo'}</span>
              <input
                id="hazard-photo"
                type="file"
                accept="image/*"
                onChange={handlePhotoChange}
                className="sr-only"
              />
            </label>
            {photoDataUrl && (
              <div className="mt-2 flex items-center gap-3">
                <img
                  src={photoDataUrl}
                  alt="Uploaded hazard preview"
                  className="w-16 h-16 object-cover rounded-lg border border-slate-200"
                />
                <button
                  type="button"
                  onClick={() => setPhotoDataUrl(undefined)}
                  className="text-xs font-bold text-red-700 hover:underline cursor-pointer"
                >
                  Remove
                </button>
              </div>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="p-3.5 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 text-sm font-semibold"
            >
              {formError}
            </div>
          )}

          {justSubmitted && (
            <div
              role="status"
              className="p-3.5 rounded-xl bg-green-50 border border-green-300 text-green-950 text-sm"
            >
              <div className="font-bold">Report saved (Pending Verification)</div>
              <p className="text-xs sm:text-sm text-green-900 mt-0.5">
                {isOnline
                  ? 'Admin will review before updating routes.'
                  : 'Offline: Saved on phone until internet returns.'}
              </p>
            </div>
          )}

          <button
            type="submit"
            className="min-h-[54px] w-full px-6 py-3.5 rounded-xl bg-[#13315C] hover:bg-[#0D2344] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] text-white font-extrabold text-base sm:text-lg shadow-sm transition-all duration-150 cursor-pointer"
          >
            SUBMIT REPORT
          </button>
        </form>

        {/* Right: Soft Blue Submitted Reports Panel */}
        <div className="lg:col-span-5 civic-info-panel p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0F294A]">Your Reports</h3>
            <span className="text-xs font-mono-data text-[#13315C] font-semibold">
              {submittedReports.length} sent
            </span>
          </div>

          {submittedReports.length === 0 ? (
            <p className="text-sm text-slate-700 py-3">
              No reports sent yet.
            </p>
          ) : (
            <div className="divide-y divide-blue-200/70">
              {submittedReports.map((rep) => (
                <div key={rep.id} className="py-3 first:pt-0 last:pb-0 space-y-1">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1 font-bold text-orange-700">
                      <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{rep.status}</span>
                    </span>
                    <span className="text-slate-600 font-mono-data">
                      {rep.submittedAt} · {rep.syncStatus}
                    </span>
                  </div>

                  <div className="text-sm font-bold text-[#0F294A]">
                    {rep.reportType === 'road_clear'
                      ? 'Road Clear'
                      : `${rep.category} (${rep.severity})`}
                  </div>
                  <p className="text-xs text-slate-700">{rep.description}</p>
                  <div className="text-xs text-slate-600 font-mono-data">
                    {rep.locationLabel}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
