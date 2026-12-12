import React from 'react';
import {
  SOSRequest,
  SOSStatus,
  Shelter,
  VerifiedHazard,
} from '../types/emergency';
import {
  AlertOctagon,
  Clock,
  Lock,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  UserCheck,
  Wifi,
  WifiOff,
} from 'lucide-react';

interface CitizenStatusSectionProps {
  activeSOS: SOSRequest | null;
  shelters: Shelter[];
  hasLiveGps: boolean;
  verifiedHazards: VerifiedHazard[];
  lastUpdatedTime: string;
  isOnline: boolean;
  onRefreshUpdates: () => void;
  onOpenSOS: () => void;
}

const SOS_PIPELINE_STEPS: SOSStatus[] = [
  'Pending',
  'Assigned',
  'Accepted',
  'Rescue In Progress',
  'Rescued',
];

function getSOSStatusDescription(status: SOSStatus): string {
  switch (status) {
    case 'Pending Sync':
      return 'Saved offline. Has NOT reached admin yet.';
    case 'Pending':
      return 'Sent. Waiting for admin to assign rescue team.';
    case 'Assigned':
      return 'Rescue officer assigned. Waiting for accept.';
    case 'Accepted':
      return 'Rescue team accepted your request.';
    case 'Rescue In Progress':
      return 'Rescue team is on the way.';
    case 'Rescued':
      return 'Marked safely rescued.';
    case 'Rejected or Reassignment Required':
      return 'Reassignment needed. Call 112 if urgent.';
  }
}

export const CitizenStatusSection: React.FC<CitizenStatusSectionProps> = ({
  activeSOS,
  shelters,
  hasLiveGps,
  verifiedHazards,
  lastUpdatedTime,
  isOnline,
  onRefreshUpdates,
  onOpenSOS,
}) => {
  const openSheltersCount = shelters.filter(
    (s) => s.isOpen && s.availableBeds > 0
  ).length;
  const totalFreeBeds = shelters
    .filter((s) => s.isOpen)
    .reduce((sum, s) => sum + s.availableBeds, 0);

  return (
    <section
      id="status-section"
      aria-labelledby="status-updates-heading"
      className="civic-card p-5 sm:p-7 space-y-6"
    >
      {/* Header */}
      <div className="border-b border-slate-200 pb-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h2 id="status-updates-heading" className="text-2xl font-extrabold text-[#0F294A]">
            Emergency Updates
          </h2>
          <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-slate-600">
            <span
              className={`inline-flex items-center gap-1.5 font-bold ${
                isOnline ? 'text-green-700' : 'text-orange-700'
              }`}
            >
              {isOnline ? (
                <Wifi className="w-4 h-4" aria-hidden="true" />
              ) : (
                <WifiOff className="w-4 h-4" aria-hidden="true" />
              )}
              <span>{isOnline ? 'Online' : 'Offline'}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span className="inline-flex items-center gap-1.5 font-mono-data">
              <Clock className="w-4 h-4 text-slate-500" aria-hidden="true" />
              <span>Updated {lastUpdatedTime}</span>
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={onRefreshUpdates}
          className="min-h-[46px] px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-[#EFF5FC] text-[#0F294A] text-sm font-bold inline-flex items-center gap-2 transition-colors cursor-pointer shrink-0 whitespace-nowrap"
        >
          <RefreshCw className="w-4 h-4 text-[#13315C]" aria-hidden="true" />
          <span>Refresh</span>
        </button>
      </div>

      {/* Soft Blue SOS Status Panel */}
      <div className="civic-info-panel p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
          <h3 className="text-lg font-bold text-[#0F294A]">Your SOS Status</h3>
          {activeSOS && (
            <span className="text-xs font-mono-data text-[#13315C] font-semibold">
              {activeSOS.id} · {activeSOS.createdAt}
            </span>
          )}
        </div>

        {!activeSOS ? (
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 py-1">
            <p className="text-sm sm:text-base text-slate-700">
              No active SOS request.
            </p>
            <button
              type="button"
              onClick={onOpenSOS}
              className="min-h-[48px] px-5 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-sm inline-flex items-center gap-2 shadow-xs transition-all shrink-0 cursor-pointer whitespace-nowrap"
            >
              <AlertOctagon className="w-4 h-4" aria-hidden="true" />
              <span>SOS HELP</span>
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            <div
              className={`p-4 rounded-xl border bg-white ${
                activeSOS.status === 'Pending Sync' ||
                activeSOS.status === 'Rejected or Reassignment Required'
                  ? 'border-orange-300'
                  : 'border-blue-200/80'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-base font-extrabold text-[#0F294A]">
                  {activeSOS.status}
                </span>
                <span className="text-xs font-mono-data text-slate-500">
                  {activeSOS.updatedAt}
                </span>
              </div>
              <p className="text-sm text-slate-700 mt-1">
                {getSOSStatusDescription(activeSOS.status)}
              </p>

              {activeSOS.status === 'Pending Sync' && (
                <div className="mt-3">
                  <a
                    href="tel:112"
                    className="min-h-[48px] px-4 py-2.5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-extrabold text-sm inline-flex items-center gap-2"
                  >
                    <PhoneCall className="w-4 h-4" aria-hidden="true" />
                    <span>CALL 112</span>
                  </a>
                </div>
              )}

              <div className="mt-4 pt-3 border-t border-slate-100 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                {SOS_PIPELINE_STEPS.map((stepName) => {
                  const activeIdx = SOS_PIPELINE_STEPS.indexOf(activeSOS.status);
                  const stepIdx = SOS_PIPELINE_STEPS.indexOf(stepName);
                  const isDoneOrCurrent = activeIdx >= 0 && stepIdx <= activeIdx;

                  return (
                    <div
                      key={stepName}
                      className={`p-2 rounded-lg border text-center font-semibold ${
                        isDoneOrCurrent
                          ? 'border-[#13315C] bg-[#EFF5FC] text-[#0F294A]'
                          : 'border-slate-200 bg-slate-50 text-slate-500'
                      }`}
                    >
                      {stepName}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rescue Officer */}
            <div className="p-4 rounded-xl border border-blue-200/80 bg-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div className="flex items-start gap-3">
                <UserCheck className="w-5 h-5 text-[#13315C] shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="text-sm font-bold text-[#0F294A]">
                    Rescue Officer
                  </div>
                  {activeSOS.assignedOfficer ? (
                    <div className="text-sm text-slate-700 mt-0.5">
                      {activeSOS.assignedOfficer.name} ·{' '}
                      {activeSOS.assignedOfficer.unit}
                    </div>
                  ) : (
                    <div className="text-sm text-slate-600 mt-0.5">
                      Waiting for officer assignment.
                    </div>
                  )}
                </div>
              </div>

              {activeSOS.assignedOfficer && (
                <a
                  href={`tel:${activeSOS.assignedOfficer.phoneDemo.replace(/\s+/g, '')}`}
                  className="min-h-[44px] px-4 py-2 rounded-xl border border-slate-300 bg-[#EFF5FC] hover:bg-blue-100 text-[#0F294A] font-mono-data text-xs font-bold inline-flex items-center gap-1.5 shrink-0"
                >
                  <PhoneCall className="w-4 h-4" aria-hidden="true" />
                  <span>{activeSOS.assignedOfficer.phoneDemo}</span>
                </a>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Nearby Shelters (5 km) + Verified Hazards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="border border-slate-200 rounded-xl p-4 sm:p-5 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0F294A]">
              Shelters Within 5 km
            </h3>
            {hasLiveGps && (
              <span className="text-xs font-mono-data font-bold text-[#13315C]">
                {openSheltersCount} open · {totalFreeBeds} beds
              </span>
            )}
          </div>

          {!hasLiveGps ? (
            <p className="text-sm text-slate-600 py-2">
              Turn on MY LOCATION to see shelters within 5 km.
            </p>
          ) : shelters.length === 0 ? (
            <p className="text-sm font-bold text-orange-700 py-2">
              No available shelters within 5 km.
            </p>
          ) : (
            <div className="divide-y divide-slate-200">
              {shelters.slice(0, 5).map((shelter) => (
                <div key={shelter.id} className="py-2.5 first:pt-0 last:pb-0 text-sm">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-[#0F294A] truncate">
                      {shelter.name}
                    </span>
                    <span
                      className={`text-xs font-bold shrink-0 tabular-nums ${
                        shelter.isOpen && shelter.availableBeds > 0
                          ? 'text-green-700'
                          : 'text-red-700'
                      }`}
                    >
                      {shelter.isOpen ? `${shelter.availableBeds} beds` : 'Closed'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="border border-slate-200 rounded-xl p-4 sm:p-5 bg-white space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-bold text-[#0F294A]">
              Verified Road Hazards
            </h3>
            <span className="text-xs font-mono-data font-bold text-orange-700">
              {verifiedHazards.length} active
            </span>
          </div>

          <div className="divide-y divide-slate-200">
            {verifiedHazards.slice(0, 5).map((haz) => (
              <div key={haz.id} className="py-2.5 first:pt-0 last:pb-0 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <ShieldAlert
                      className={`w-4 h-4 shrink-0 ${
                        haz.isBlocked ? 'text-[#0F294A]' : 'text-orange-600'
                      }`}
                      aria-hidden="true"
                    />
                    <span className="font-semibold text-[#0F294A] truncate">
                      {haz.title}
                    </span>
                  </div>
                  <span className="text-xs font-bold text-orange-700 shrink-0">
                    {haz.isBlocked ? 'Blocked' : haz.severity}
                  </span>
                </div>
                <div className="text-xs text-slate-600 mt-0.5">{haz.roadName}</div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="text-xs text-slate-600 flex items-center gap-2">
        <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
        <span>Only admins can verify official updates.</span>
      </div>
    </section>
  );
};
