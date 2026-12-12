import React, { useState } from 'react';
import { LiveLocationState, SOSRequest } from '../types/emergency';
import {
  AlertOctagon,
  LocateFixed,
  PhoneCall,
  Users,
  WifiOff,
  X,
  CheckCircle2,
} from 'lucide-react';

interface SOSEmergencyModalProps {
  isOpen: boolean;
  isOnline: boolean;
  liveLocation: LiveLocationState;
  onClose: () => void;
  onRequestLiveLocation: () => void;
  onSubmitSOS: (payload: {
    citizenName: string;
    peopleCount: number;
    medicalNeeds: string[];
    additionalInfo: string;
  }) => SOSRequest;
}

const MEDICAL_NEED_OPTIONS = [
  'Injury',
  'Breathing trouble',
  'Trapped',
  'Child / Elderly',
  'Need medicine',
];

export const SOSEmergencyModal: React.FC<SOSEmergencyModalProps> = ({
  isOpen,
  isOnline,
  liveLocation,
  onClose,
  onRequestLiveLocation,
  onSubmitSOS,
}) => {
  const [citizenName, setCitizenName] = useState('');
  const [peopleCount, setPeopleCount] = useState(1);
  const [medicalNeeds, setMedicalNeeds] = useState<string[]>([]);
  const [additionalInfo, setAdditionalInfo] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [submittedSOS, setSubmittedSOS] = useState<SOSRequest | null>(null);

  if (!isOpen) return null;

  const hasGps =
    liveLocation.status === 'active' &&
    liveLocation.lat !== null &&
    liveLocation.lng !== null;

  const toggleMedicalNeed = (option: string) => {
    setMedicalNeeds((prev) =>
      prev.includes(option)
        ? prev.filter((item) => item !== option)
        : [...prev, option]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!citizenName.trim()) {
      setError('Please enter your name.');
      return;
    }

    const created = onSubmitSOS({
      citizenName: citizenName.trim(),
      peopleCount,
      medicalNeeds,
      additionalInfo: additionalInfo.trim(),
    });
    setSubmittedSOS(created);
  };

  const handleClose = () => {
    setSubmittedSOS(null);
    setError(null);
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="sos-modal-title"
      className="fixed inset-0 z-50 bg-[#0F294A]/55 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-2xl my-auto">
        {/* Emergency Header */}
        <div className="px-5 py-4 bg-red-600 text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertOctagon className="w-6 h-6 shrink-0" aria-hidden="true" />
            <h2 id="sos-modal-title" className="text-xl font-extrabold">
              SOS HELP
            </h2>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close SOS dialog"
            className="min-h-[44px] min-w-[44px] rounded-xl hover:bg-red-700 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 sm:p-6">
          {submittedSOS ? (
            <div className="space-y-4">
              {submittedSOS.status === 'Pending Sync' ? (
                <div className="p-4 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 space-y-2.5">
                  <div className="flex items-center gap-2 font-bold text-base">
                    <WifiOff className="w-5 h-5 text-orange-700 shrink-0" aria-hidden="true" />
                    <span>Offline — Saved (Pending Sync)</span>
                  </div>
                  <p className="text-sm font-medium">
                    Saved on your phone. Has NOT reached admin yet.
                  </p>
                  <a
                    href="tel:112"
                    className="min-h-[52px] w-full px-4 py-3 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-base inline-flex items-center justify-center gap-2 shadow-sm transition-all"
                  >
                    <PhoneCall className="w-5 h-5" aria-hidden="true" />
                    <span>CALL 112 NOW</span>
                  </a>
                </div>
              ) : (
                <div className="p-4 rounded-xl bg-green-50 border border-green-300 text-green-950 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-base">
                    <CheckCircle2 className="w-5 h-5 text-green-700 shrink-0" aria-hidden="true" />
                    <span>SOS Help Sent</span>
                  </div>
                  <p className="text-sm">
                    Request <span className="font-mono-data font-bold">{submittedSOS.id}</span> is <strong>{submittedSOS.status}</strong>. Rescue team sees it after assignment.
                  </p>
                </div>
              )}

              <div className="text-sm text-slate-700 space-y-1 border-t border-slate-200 pt-3">
                <div>
                  <strong>Name:</strong> {submittedSOS.citizenName}
                </div>
                <div>
                  <strong>People:</strong>{' '}
                  <span className="tabular-nums">{submittedSOS.peopleCount}</span>
                </div>
                <div>
                  <strong>GPS:</strong>{' '}
                  {submittedSOS.gpsAvailable &&
                  submittedSOS.lat !== null &&
                  submittedSOS.lng !== null ? (
                    <span className="font-mono-data">
                      {submittedSOS.lat.toFixed(5)}, {submittedSOS.lng.toFixed(5)}
                    </span>
                  ) : (
                    <span>Not attached</span>
                  )}
                </div>
              </div>

              <button
                type="button"
                onClick={handleClose}
                className="min-h-[50px] w-full px-4 py-3 rounded-xl bg-[#13315C] hover:bg-[#0D2344] text-white font-bold text-base transition-colors cursor-pointer"
              >
                Check SOS Status
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {!isOnline && (
                <div className="p-3.5 rounded-xl bg-orange-50 border border-orange-300 text-orange-950 text-sm font-semibold flex items-center gap-2">
                  <WifiOff className="w-4 h-4 text-orange-700 shrink-0" aria-hidden="true" />
                  <span>Offline: SOS saves locally. Call 112 if possible.</span>
                </div>
              )}

              {/* Soft Blue GPS Box */}
              <div className="civic-info-panel p-3.5 text-sm flex items-center justify-between gap-2">
                {hasGps && isOnline ? (
                  <div className="text-green-800 font-semibold flex items-center gap-2">
                    <LocateFixed className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Live GPS attached</span>
                  </div>
                ) : hasGps && !isOnline ? (
                  <div className="text-[#0F294A] font-semibold">
                    Phone GPS saved (offline)
                  </div>
                ) : (
                  <div className="text-[#0F294A] font-semibold">
                    GPS is off
                  </div>
                )}

                {!hasGps && (
                  <button
                    type="button"
                    onClick={onRequestLiveLocation}
                    className="min-h-[42px] px-3.5 py-2 rounded-xl bg-[#13315C] hover:bg-[#0D2344] text-white text-xs font-bold shrink-0 cursor-pointer"
                  >
                    MY LOCATION
                  </button>
                )}
              </div>

              {/* Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sos-citizen-name"
                  className="block text-sm font-bold text-[#0F294A]"
                >
                  Your Name (Required)
                </label>
                <input
                  id="sos-citizen-name"
                  type="text"
                  required
                  value={citizenName}
                  onChange={(e) => setCitizenName(e.target.value)}
                  placeholder="Enter your name"
                  className="w-full min-h-[50px] px-4 py-2.5 rounded-xl border border-slate-300 text-[#0F294A] text-base focus:outline-2 focus:outline-red-600"
                />
              </div>

              {/* People Count */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sos-people-count"
                  className="block text-sm font-bold text-[#0F294A]"
                >
                  People needing help (Optional)
                </label>
                <div className="flex items-center gap-3">
                  <Users className="w-5 h-5 text-[#13315C] shrink-0" aria-hidden="true" />
                  <input
                    id="sos-people-count"
                    type="number"
                    min={1}
                    max={100}
                    value={peopleCount}
                    onChange={(e) =>
                      setPeopleCount(Math.max(1, Number(e.target.value) || 1))
                    }
                    className="w-28 min-h-[48px] px-3.5 py-2 rounded-xl border border-slate-300 text-[#0F294A] font-mono-data text-base font-bold"
                  />
                </div>
              </div>

              {/* Medical Needs */}
              <div className="space-y-1.5">
                <span className="block text-sm font-bold text-[#0F294A]">
                  Medical help? (Optional)
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {MEDICAL_NEED_OPTIONS.map((opt) => {
                    const checked = medicalNeeds.includes(opt);
                    return (
                      <label
                        key={opt}
                        className={`min-h-[46px] px-3.5 py-2 rounded-xl border text-sm flex items-center gap-2.5 cursor-pointer transition-colors ${
                          checked
                            ? 'border-red-600 bg-red-50 text-red-950 font-bold'
                            : 'border-slate-300 bg-white text-[#0F294A] font-medium hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMedicalNeed(opt)}
                          className="w-4 h-4 accent-red-600"
                        />
                        <span>{opt}</span>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Landmark */}
              <div className="space-y-1.5">
                <label
                  htmlFor="sos-additional-info"
                  className="block text-sm font-bold text-[#0F294A]"
                >
                  Landmark or floor (Optional)
                </label>
                <input
                  id="sos-additional-info"
                  type="text"
                  value={additionalInfo}
                  onChange={(e) => setAdditionalInfo(e.target.value)}
                  placeholder="Example: 2nd floor near temple"
                  className="w-full min-h-[50px] px-4 py-2.5 rounded-xl border border-slate-300 text-[#0F294A] text-base focus:outline-2 focus:outline-red-600"
                />
              </div>

              {error && (
                <div role="alert" className="text-sm font-bold text-red-700">
                  {error}
                </div>
              )}

              <div className="pt-2 flex flex-col sm:flex-row gap-3">
                <button
                  type="submit"
                  className="min-h-[54px] flex-1 px-5 py-3 rounded-xl bg-red-600 hover:bg-red-700 active:scale-[0.99] text-white font-extrabold text-base sm:text-lg shadow-sm transition-all cursor-pointer"
                >
                  {isOnline ? 'SEND SOS HELP' : 'SAVE SOS OFFLINE'}
                </button>
                <a
                  href="tel:112"
                  className="min-h-[54px] px-5 py-3 rounded-xl border-2 border-red-600 bg-white hover:bg-red-50 text-red-700 font-extrabold text-base inline-flex items-center justify-center gap-2 transition-colors whitespace-nowrap"
                >
                  <PhoneCall className="w-5 h-5" aria-hidden="true" />
                  <span>CALL 112</span>
                </a>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
