export type RoadCondition = 'safe' | 'caution' | 'moderate' | 'severe' | 'blocked';

export type TravelMode = 'walking' | 'two_wheeler' | 'car';

export type HazardCategory =
  | 'Flooded road'
  | 'Blocked road'
  | 'Damaged bridge'
  | 'Fallen electric pole or power line'
  | 'Landslide'
  | 'Other';

export type HazardSeverity = 'Low' | 'Medium' | 'High';

export type SOSStatus =
  | 'Pending Sync'
  | 'Pending'
  | 'Assigned'
  | 'Accepted'
  | 'Rescue In Progress'
  | 'Rescued'
  | 'Rejected or Reassignment Required';

export interface RoadNode {
  id: string;
  name: string;
  lat: number;
  lng: number;
  regionId: string;
}

export interface RoadEdge {
  id: string;
  from: string;
  to: string;
  name: string;
  condition: RoadCondition;
  distanceKm: number;
  updatedAt: string;
  pedestrianOnly?: boolean;
  hazardNote?: string;
}

export interface Shelter {
  id: string;
  name: string;
  regionId: string;
  regionName: string;
  nodeId: string;
  lat: number;
  lng: number;
  address: string;
  isOpen: boolean;
  availableBeds: number;
  totalBeds: number;
  foodAvailable: string;
  medicalAvailable: string;
  contactDemo: string;
  lastUpdated: string;
}

export interface VerifiedHazard {
  id: string;
  title: string;
  category: HazardCategory;
  severity: HazardSeverity;
  lat: number;
  lng: number;
  regionId: string;
  roadName: string;
  description: string;
  isBlocked: boolean;
  verifiedAt: string;
  kind: 'flood' | 'blocked' | 'bridge' | 'power' | 'landslide' | 'danger_zone';
}

export interface SafeZone {
  id: string;
  name: string;
  lat: number;
  lng: number;
  radiusMeters: number;
  regionId: string;
  description: string;
}

export interface CitizenHazardReport {
  id: string;
  reportType: 'new_hazard' | 'road_clear';
  category: HazardCategory | 'Road Clear';
  severity: HazardSeverity;
  lat: number | null;
  lng: number | null;
  locationLabel: string;
  description: string;
  photoDataUrl?: string;
  targetHazardId?: string;
  status: 'Pending Verification';
  submittedAt: string;
  syncStatus: 'Synced' | 'Pending Sync';
}

export interface RescueOfficerInfo {
  name: string;
  unit: string;
  phoneDemo: string;
}

export interface SOSRequest {
  id: string;
  citizenName: string;
  lat: number | null;
  lng: number | null;
  gpsAvailable: boolean;
  peopleCount: number;
  medicalNeeds: string[];
  additionalInfo: string;
  status: SOSStatus;
  assignedOfficer: RescueOfficerInfo | null;
  createdAt: string;
  updatedAt: string;
  offlineCreated: boolean;
}

export interface EmergencyContact {
  id: string;
  role: string;
  label: string;
  phone: string;
  isDemo: boolean;
  note: string;
}

export interface RouteStep {
  instruction: string;
  roadName: string;
  distanceKm: number;
  condition: RoadCondition;
  updatedAt: string;
  hazardNote?: string;
}

export interface ComputedSafeRoute {
  shelterId: string;
  reachable: boolean;
  usesSevereHazard: boolean;
  totalDistanceKm: number;
  estimatedMinutes: number;
  safetySummary: string;
  avoidedHazardsCount: number;
  coordinates: [number, number][];
  steps: RouteStep[];
  computedAt: string;
  approachNote?: string;
}

export interface LiveLocationState {
  status: 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable';
  lat: number | null;
  lng: number | null;
  accuracyMeters: number | null;
  updatedAt: string | null;
  errorMessage: string | null;
}
