import React from 'react';
import { EmergencyContact, LiveLocationState } from '../types/emergency';
import {
  PhoneCall,
  AlertOctagon,
  ShieldAlert,
  Home,
  LocateFixed,
} from 'lucide-react';

interface TopEmergencySectionProps {
  contacts: EmergencyContact[];
  isOnline: boolean;
  liveLocation: LiveLocationState;
  onOpenSOS: () => void;
  onRequestLiveLocation: () => void;
  onJumpToReport: () => void;
  onJumpToShelters: () => void;
}

export const TopEmergencySection: React.FC<TopEmergencySectionProps> = ({
  contacts,
  isOnline,
  liveLocation,
  onOpenSOS,
  onRequestLiveLocation,
  onJumpToReport,
  onJumpToShelters,
}) => {
  const isGpsActive = liveLocation.status === 'active';

  return (
    <section
      aria-labelledby="emergency-call-heading"
      className="civic-card p-5 sm:p-7"
    >
      <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-6">
        {/* Left: Primary Official Emergency Actions */}
        <div className="flex-1 space-y-4">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs sm:text-sm text-slate-600">
            <span className="font-semibold text-[#13315C]">
              JEEVSETU – Connecting Lives. Guiding Safety.
            </span>
            <span aria-hidden="true">·</span>
            <span
              className={
                isOnline
                  ? 'text-green-700 font-semibold'
                  : 'text-orange-700 font-bold'
              }
            >
              {isOnline ? 'Online' : 'Offline Mode'}
            </span>
          </div>

          <h1
            id="emergency-call-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#0F294A] tracking-tight"
          >
            Need emergency help?
          </h1>

          {/* Priority Order Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-3.5 pt-1">
            {/* 1. CALL 112 */}
            <a
              href="tel:112"
              className="min-h-[60px] px-5 py-3.5 rounded-xl bg-red-600 hover:bg-red-700 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] text-white font-extrabold text-lg inline-flex items-center justify-center gap-3 shadow-sm transition-all duration-150 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 whitespace-nowrap"
            >
              <PhoneCall className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span className="tabular-nums">CALL 112</span>
            </a>

            {/* 2. SOS HELP */}
            <button
              type="button"
              onClick={onOpenSOS}
              className="min-h-[60px] px-5 py-3.5 rounded-xl bg-red-50 hover:bg-red-100 hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] border-2 border-red-600 text-red-700 font-extrabold text-lg inline-flex items-center justify-center gap-3 shadow-xs transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700 whitespace-nowrap"
            >
              <AlertOctagon className="w-6 h-6 shrink-0" aria-hidden="true" />
              <span>SOS HELP</span>
            </button>

            {/* 3. MY LOCATION */}
            <button
              type="button"
              onClick={onRequestLiveLocation}
              className="min-h-[60px] px-5 py-3.5 rounded-xl bg-[#13315C] hover:bg-[#0D2344] hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.99] text-white font-bold text-base sm:text-lg inline-flex items-center justify-center gap-2.5 shadow-sm transition-all duration-150 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#13315C] whitespace-nowrap"
            >
              <LocateFixed className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span>{isGpsActive ? 'MY LOCATION (ON)' : 'MY LOCATION'}</span>
            </button>

            {/* 4. FIND SHELTER */}
            <button
              type="button"
              onClick={onJumpToShelters}
              className="min-h-[58px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-[#EFF5FC] hover:border-blue-300 hover:-translate-y-0.5 active:translate-y-0 text-[#0F294A] font-bold text-base inline-flex items-center justify-center gap-2.5 shadow-2xs transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <Home className="w-5 h-5 text-[#13315C] shrink-0" aria-hidden="true" />
              <span>FIND SHELTER</span>
            </button>

            {/* 5. REPORT ROAD PROBLEM */}
            <button
              type="button"
              onClick={onJumpToReport}
              className="min-h-[58px] px-5 py-3 rounded-xl border border-slate-300 bg-white hover:bg-orange-50/70 hover:border-orange-300 hover:-translate-y-0.5 active:translate-y-0 text-[#0F294A] font-bold text-base sm:col-span-2 xl:col-span-2 inline-flex items-center justify-center gap-2.5 shadow-2xs transition-all duration-150 cursor-pointer whitespace-nowrap"
            >
              <ShieldAlert className="w-5 h-5 text-orange-600 shrink-0" aria-hidden="true" />
              <span>REPORT ROAD PROBLEM</span>
            </button>
          </div>
        </div>

        {/* Right: Soft Blue Local Helplines Info Card */}
        <div className="lg:w-[360px] civic-info-panel p-4 sm:p-5 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-[#0F294A]">
              Local Helplines
            </h2>
            <span className="text-xs font-semibold text-orange-700">
              Demo Numbers
            </span>
          </div>

          <div className="divide-y divide-blue-200/70">
            {contacts.map((contact) => (
              <div
                key={contact.id}
                className="py-2.5 first:pt-0 last:pb-0 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="text-sm font-semibold text-[#0F294A] truncate">
                    {contact.role}
                  </div>
                  <div className="text-xs text-slate-600">
                    Demo until admin sets
                  </div>
                </div>
                <a
                  href={`tel:${contact.phone.replace(/\s+/g, '')}`}
                  className="min-h-[44px] px-3.5 py-2 rounded-xl border border-blue-200 bg-white hover:bg-blue-50 text-[#0F294A] font-mono-data text-xs font-bold inline-flex items-center gap-1.5 shadow-2xs transition-colors shrink-0"
                >
                  <PhoneCall className="w-4 h-4 text-[#13315C]" aria-hidden="true" />
                  <span>{contact.phone}</span>
                </a>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
