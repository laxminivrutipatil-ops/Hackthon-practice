import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import {
  ComputedSafeRoute,
  LiveLocationState,
  RoadCondition,
  RoadEdge,
  RoadNode,
  SafeZone,
  Shelter,
  VerifiedHazard,
} from '../types/emergency';
import { INDIA_REGIONS } from '../data/indiaNetwork';
import { haversineDistanceKm } from '../utils/dijkstraRouter';
import {
  AlertTriangle,
  ChevronRight,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
} from 'lucide-react';

interface CitizenEmergencyMapProps {
  nodes: RoadNode[];
  edges: RoadEdge[];
  shelters: Shelter[];
  hazards: VerifiedHazard[];
  safeZones: SafeZone[];
  liveLocation: LiveLocationState;
  manualStartPoint: { lat: number; lng: number } | null;
  activeRoute: ComputedSafeRoute | null;
  selectedShelterId: string | null;
  pickMode: 'none' | 'report_hazard' | 'manual_origin';
  pickedHazardLocation: { lat: number; lng: number } | null;
  selectedRegionId: string;
  isOnline: boolean;
  isVisible?: boolean;
  onRequestLiveLocation: () => void;
  onSelectRegion: (regionId: string) => void;
  onSelectShelter: (shelterId: string) => void;
  onMapPick: (lat: number, lng: number) => void;
  onCancelPickMode: () => void;
}

function getRoadColor(condition: RoadCondition): string {
  switch (condition) {
    case 'safe':
      return '#16A34A';
    case 'caution':
      return '#EAB308';
    case 'moderate':
      return '#EA580C';
    case 'severe':
      return '#DC2626';
    case 'blocked':
      return '#111827';
  }
}

function getConditionText(condition: RoadCondition): string {
  switch (condition) {
    case 'safe':
      return 'Safe road';
    case 'caution':
      return 'Caution';
    case 'moderate':
      return 'Moderate hazard';
    case 'severe':
      return 'Severe hazard';
    case 'blocked':
      return 'Blocked road';
  }
}

export const CitizenEmergencyMap: React.FC<CitizenEmergencyMapProps> = ({
  nodes,
  edges,
  shelters,
  hazards,
  safeZones,
  liveLocation,
  manualStartPoint,
  activeRoute,
  selectedShelterId,
  pickMode,
  pickedHazardLocation,
  selectedRegionId,
  isOnline,
  isVisible = true,
  onRequestLiveLocation,
  onSelectRegion,
  onSelectShelter,
  onMapPick,
  onCancelPickMode,
}) => {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layersRef = useRef<{
    safeZones: L.LayerGroup;
    roads: L.LayerGroup;
    route: L.LayerGroup;
    hazards: L.LayerGroup;
    shelters: L.LayerGroup;
    user: L.LayerGroup;
  } | null>(null);

  const hasCenteredOnLiveGpsRef = useRef(false);
  const onMapPickRef = useRef(onMapPick);
  const pickModeRef = useRef(pickMode);
  const onSelectShelterRef = useRef(onSelectShelter);

  useEffect(() => {
    onMapPickRef.current = onMapPick;
  }, [onMapPick]);

  useEffect(() => {
    pickModeRef.current = pickMode;
  }, [pickMode]);

  useEffect(() => {
    onSelectShelterRef.current = onSelectShelter;
  }, [onSelectShelter]);

  // Initialize Leaflet map centered on India
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) return;

    const map = L.map(mapContainerRef.current, {
      center: [22.5937, 78.9629],
      zoom: 5,
      minZoom: 4,
      maxZoom: 18,
      zoomControl: false,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map);

    const safeZonesLayer = L.layerGroup().addTo(map);
    const roadsLayer = L.layerGroup().addTo(map);
    const routeLayer = L.layerGroup().addTo(map);
    const hazardsLayer = L.layerGroup().addTo(map);
    const sheltersLayer = L.layerGroup().addTo(map);
    const userLayer = L.layerGroup().addTo(map);

    map.on('click', (e: L.LeafletMouseEvent) => {
      if (pickModeRef.current !== 'none') {
        onMapPickRef.current(e.latlng.lat, e.latlng.lng);
      }
    });

    mapRef.current = map;
    layersRef.current = {
      safeZones: safeZonesLayer,
      roads: roadsLayer,
      route: routeLayer,
      hazards: hazardsLayer,
      shelters: sheltersLayer,
      user: userLayer,
    };

    return () => {
      map.remove();
      mapRef.current = null;
      layersRef.current = null;
    };
  }, []);

  // Update cursor style during map pick mode
  useEffect(() => {
    if (!mapContainerRef.current) return;
    mapContainerRef.current.style.cursor = pickMode !== 'none' ? 'crosshair' : '';
  }, [pickMode]);

  // Recalculate Leaflet container dimensions when returning to Map tab
  useEffect(() => {
    if (isVisible && mapRef.current) {
      const timer = window.setTimeout(() => {
        mapRef.current?.invalidateSize();
      }, 60);
      return () => window.clearTimeout(timer);
    }
  }, [isVisible]);

  // Center map on selected region
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    const region = INDIA_REGIONS.find((r) => r.id === selectedRegionId);
    if (region) {
      map.flyTo(region.center, region.zoom, { duration: 0.7 });
    }
  }, [selectedRegionId]);

  // Fly to actual live GPS location once on first real fix
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (
      liveLocation.status === 'active' &&
      liveLocation.lat !== null &&
      liveLocation.lng !== null &&
      !hasCenteredOnLiveGpsRef.current
    ) {
      hasCenteredOnLiveGpsRef.current = true;
      map.flyTo([liveLocation.lat, liveLocation.lng], 13, { duration: 0.9 });
    }
  }, [liveLocation]);

  // Render Safe Zones, Roads, Hazards, Shelters
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;

    layers.safeZones.clearLayers();
    layers.roads.clearLayers();
    layers.hazards.clearLayers();
    layers.shelters.clearLayers();

    const nodesById = new Map(nodes.map((n) => [n.id, n]));

    // 1. Safe Zones (green shaded safe areas)
    for (const sz of safeZones) {
      L.circle([sz.lat, sz.lng], {
        radius: sz.radiusMeters,
        color: '#15803D',
        weight: 1.5,
        dashArray: '4 4',
        fillColor: '#22C55E',
        fillOpacity: 0.14,
      })
        .bindPopup(
          `<div>
            <div style="font-weight:700;color:#166534;">Safe Zone: ${sz.name}</div>
            <div style="margin-top:4px;color:#334155;">${sz.description}</div>
          </div>`
        )
        .addTo(layers.safeZones);
    }

    // 2. Road Network Edges
    for (const edge of edges) {
      const fromNode = nodesById.get(edge.from);
      const toNode = nodesById.get(edge.to);
      if (!fromNode || !toNode) continue;

      const isNationalCorridor = edge.id.startsWith('e-nat-');
      const color = getRoadColor(edge.condition);

      // Subtle white casing for local roads so green/yellow/orange/red/black stand out clearly
      if (!isNationalCorridor) {
        L.polyline(
          [
            [fromNode.lat, fromNode.lng],
            [toNode.lat, toNode.lng],
          ],
          {
            color: '#FFFFFF',
            weight: 7,
            opacity: 0.85,
          }
        ).addTo(layers.roads);
      }

      const line = L.polyline(
        [
          [fromNode.lat, fromNode.lng],
          [toNode.lat, toNode.lng],
        ],
        {
          color,
          weight: isNationalCorridor ? 2 : edge.condition === 'blocked' ? 5 : 4.5,
          opacity: isNationalCorridor ? 0.35 : 0.92,
          dashArray:
            edge.condition === 'blocked'
              ? '8 6'
              : edge.condition === 'severe'
                ? '10 4'
                : edge.pedestrianOnly
                  ? '3 5'
                  : undefined,
        }
      );

      line.bindTooltip(
        `<div style="font-size:11px;font-weight:600;color:#0F294A;">
          ${edge.name} · <span style="color:${color};">${getConditionText(edge.condition)}</span> · <span style="color:#475569;">Updated ${edge.updatedAt}</span>
        </div>`,
        { sticky: true, direction: 'top', opacity: 0.96 }
      );

      line.bindPopup(
        `<div>
          <div style="font-weight:700;color:#0F172A;">${edge.name}</div>
          <div style="margin-top:3px;font-weight:600;color:${color};">Condition: ${getConditionText(edge.condition)}</div>
          <div style="margin-top:2px;color:#475569;">Distance: ${edge.distanceKm.toFixed(1)} km${edge.pedestrianOnly ? ' · Walking path only' : ''}</div>
          <div style="margin-top:2px;font-size:11px;font-weight:600;color:#0E3A66;">Road status timestamp: ${edge.updatedAt}</div>
          ${edge.hazardNote ? `<div style="margin-top:4px;color:#B91C1C;">Note: ${edge.hazardNote}</div>` : ''}
        </div>`
      );
      line.addTo(layers.roads);

      // Explicit crossed X mark at midpoint of blocked roads
      if (edge.condition === 'blocked') {
        const midLat = (fromNode.lat + toNode.lat) / 2;
        const midLng = (fromNode.lng + toNode.lng) / 2;
        const crossIcon = L.divIcon({
          className: '',
          html: `<div style="width:26px;height:26px;border-radius:9999px;background:#DC2626;color:#FFFFFF;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;box-shadow:0 3px 8px rgba(0,0,0,0.35);">✕</div>`,
          iconSize: [26, 26],
          iconAnchor: [13, 13],
        });
        L.marker([midLat, midLng], { icon: crossIcon })
          .bindPopup(
            `<div>
              <div style="font-weight:700;color:#991B1B;">Road Blocked: ${edge.name}</div>
              <div style="margin-top:2px;font-size:11px;font-weight:600;color:#0E3A66;">Updated: ${edge.updatedAt}</div>
              <div style="margin-top:4px;color:#475569;">${edge.hazardNote ?? 'Confirmed blocked — safe routes never use this road.'}</div>
            </div>`
          )
          .addTo(layers.roads);
      }
    }

    // 3. Verified Road Hazards
    for (const haz of hazards) {
      let markerHtml = '';
      if (haz.isBlocked) {
        markerHtml = `<div style="width:28px;height:28px;border-radius:9999px;background:#DC2626;color:#FFFFFF;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:14px;box-shadow:0 3px 8px rgba(15,23,42,0.32);">✕</div>`;
      } else {
        const fill =
          haz.severity === 'High'
            ? '#DC2626'
            : haz.severity === 'Medium'
              ? '#F59E0B'
              : '#EAB308';
        const innerSymbol =
          haz.kind === 'power'
            ? '⚡'
            : haz.kind === 'flood'
              ? '!'
              : '!';
        markerHtml = `<div style="width:30px;height:28px;display:flex;align-items:center;justify-content:center;filter:drop-shadow(0 3px 5px rgba(15,23,42,0.32));">
          <svg viewBox="0 0 32 28" width="30" height="28">
            <path d="M16 2L30 26H2L16 2Z" fill="${fill}" stroke="#FFFFFF" stroke-width="2.2" stroke-linejoin="round"/>
            <text x="16" y="22" text-anchor="middle" fill="#FFFFFF" font-size="13" font-weight="800" font-family="sans-serif">${innerSymbol}</text>
          </svg>
        </div>`;
      }

      const hazIcon = L.divIcon({
        className: '',
        html: markerHtml,
        iconSize: [30, 28],
        iconAnchor: [15, 14],
      });

      L.marker([haz.lat, haz.lng], { icon: hazIcon })
        .bindPopup(
          `<div>
            <div style="font-weight:700;color:#0F172A;">${haz.title}</div>
            <div style="margin-top:2px;font-size:12px;color:#475569;">${haz.category} · Severity: <strong>${haz.severity}</strong></div>
            <div style="margin-top:4px;color:#334155;">${haz.description}</div>
            <div style="margin-top:4px;font-size:11px;font-weight:600;color:#0E3A66;">Updated ${haz.verifiedAt} · Road: ${haz.roadName}</div>
          </div>`
        )
        .addTo(layers.hazards);
    }

    const hasLiveGpsOrigin =
      liveLocation.status === 'active' &&
      liveLocation.lat !== null &&
      liveLocation.lng !== null;

    // 4. Relief Shelters (Green circular house icon matching figure, with live distance badge)
    for (const shelter of shelters) {
      const isSelected = shelter.id === selectedShelterId;
      const isUsable = shelter.isOpen && shelter.availableBeds > 0;
      const bg = isUsable ? '#16A34A' : '#64748B';
      const borderRing = isSelected
        ? '0 0 0 4px rgba(22,163,74,0.35), 0 4px 12px rgba(15,23,42,0.32)'
        : '0 3px 8px rgba(15,23,42,0.28)';

      const distKm = hasLiveGpsOrigin
        ? haversineDistanceKm(
            liveLocation.lat!,
            liveLocation.lng!,
            shelter.lat,
            shelter.lng
          )
        : null;

      const distText =
        distKm !== null
          ? distKm < 1
            ? `${Math.round(distKm * 1000)} m`
            : `${distKm.toFixed(1)} km`
          : null;

      const houseSvg = `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="#FFFFFF" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M3 10.5L12 3l9 7.5" fill="#FFFFFF" fill-opacity="0.18"/>
        <path d="M5 10v10h14V10"/>
        <path d="M9.5 20v-6h5v6"/>
      </svg>`;

      const pinPointer = isSelected
        ? `<div style="width:0;height:0;border-left:6px solid transparent;border-right:6px solid transparent;border-top:7px solid ${bg};margin-top:-2px;"></div>`
        : '';

      const distanceBadge = distText
        ? `<div style="margin-top:2px;padding:1px 6px;border-radius:9999px;background:#FFFFFF;border:1px solid #CBD5E1;color:#0E3A66;font-size:10px;font-weight:800;line-height:1.3;white-space:nowrap;box-shadow:0 1px 4px rgba(15,23,42,0.18);">${distText}</div>`
        : '';

      const iconHeight = distText ? (isSelected ? 62 : 56) : isSelected ? 44 : 36;

      const shelterIcon = L.divIcon({
        className: '',
        html: `<div style="display:flex;flex-direction:column;align-items:center;">
          <div style="width:${isSelected ? 38 : 34}px;height:${isSelected ? 38 : 34}px;border-radius:9999px;background:${bg};color:#FFFFFF;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;box-shadow:${borderRing};">
            ${houseSvg}
          </div>
          ${pinPointer}
          ${distanceBadge}
        </div>`,
        iconSize: [68, iconHeight],
        iconAnchor: [34, isSelected ? 40 : 17],
      });

      const marker = L.marker([shelter.lat, shelter.lng], { icon: shelterIcon });
      const popupEl = document.createElement('div');
      popupEl.innerHTML = `
        <div style="min-width:215px;">
          <div style="font-weight:700;color:#0F172A;font-size:14px;">${shelter.name}</div>
          <div style="margin-top:3px;font-size:12px;color:${isUsable ? '#15803D' : '#B91C1C'};font-weight:600;">
            ${shelter.isOpen ? (shelter.availableBeds > 0 ? `Open · ${shelter.availableBeds} beds free` : 'Open · Full (0 beds)') : 'Closed'}${distText ? ` · ${distText}` : ''}
          </div>
          <div style="margin-top:4px;font-size:12px;color:#475569;">${shelter.address}</div>
          <div style="margin-top:4px;font-size:12px;color:#334155;"><strong>Food:</strong> ${shelter.foodAvailable}</div>
          <div style="margin-top:2px;font-size:12px;color:#334155;"><strong>Medical:</strong> ${shelter.medicalAvailable}</div>
          <div style="margin-top:3px;font-size:11px;color:#64748B;">Updated ${shelter.lastUpdated}</div>
        </div>
      `;

      if (isUsable) {
        const btn = document.createElement('button');
        btn.textContent = 'Show Safe Route Here';
        btn.style.cssText =
          'margin-top:8px;width:100%;padding:7px 10px;border-radius:8px;background:#0E3A66;color:#FFFFFF;font-weight:600;font-size:12px;border:none;cursor:pointer;';
        btn.onclick = () => {
          onSelectShelterRef.current(shelter.id);
        };
        popupEl.appendChild(btn);
      }

      if (isSelected && (activeRoute?.reachable || distText)) {
        const isRouteTarget =
          activeRoute && activeRoute.reachable && activeRoute.shelterId === shelter.id;
        const summaryLine = isRouteTarget
          ? `${activeRoute.totalDistanceKm.toFixed(1)} km · ${activeRoute.estimatedMinutes} min`
          : `${distText} away`;
        const updatedLine = isRouteTarget
          ? `<div style="margin-top:2px;font-size:10px;font-weight:600;color:#475569;">Route updated: ${activeRoute.computedAt}</div>`
          : '';
        marker.bindTooltip(
          `<div style="padding:2px 4px;min-width:145px;max-width:220px;white-space:normal;">
            <div style="font-weight:700;color:#0E3A66;font-size:12px;line-height:1.25;">${shelter.name}</div>
            <div style="margin-top:2px;font-size:11px;font-weight:700;color:#15803D;">${summaryLine}</div>
            ${updatedLine}
          </div>`,
          {
            permanent: true,
            direction: 'top',
            offset: [0, -24],
            opacity: 1,
          }
        );
      }

      marker.bindPopup(popupEl).addTo(layers.shelters);
    }
  }, [nodes, edges, hazards, shelters, safeZones, selectedShelterId, liveLocation, activeRoute]);

  // Render Active Recommended Safest Route in clearly visible GREEN
  useEffect(() => {
    const layers = layersRef.current;
    const map = mapRef.current;
    if (!layers || !map) return;

    layers.route.clearLayers();

    if (activeRoute && activeRoute.reachable && activeRoute.coordinates.length >= 2) {
      // Soft green outer glow to separate from ordinary roads
      L.polyline(activeRoute.coordinates, {
        color: '#15803D',
        weight: 16,
        opacity: 0.22,
      }).addTo(layers.route);

      // Crisp white halo casing
      L.polyline(activeRoute.coordinates, {
        color: '#FFFFFF',
        weight: 11,
        opacity: 0.98,
      }).addTo(layers.route);

      // Primary vivid GREEN safest route line
      const routeLine = L.polyline(activeRoute.coordinates, {
        color: '#16A34A',
        weight: 7,
        opacity: 1,
      }).addTo(layers.route);

      // Bright inner directional dashes to distinguish from ordinary flat roads
      L.polyline(activeRoute.coordinates, {
        color: '#DCFCE7',
        weight: 2.5,
        opacity: 0.95,
        dashArray: '10 10',
      }).addTo(layers.route);

      const bounds = routeLine.getBounds();
      if (bounds.isValid()) {
        map.fitBounds(bounds, { padding: [48, 48], maxZoom: 15 });
      }
    }
  }, [activeRoute]);

  // Render Live GPS Marker (with 5 km shelter search boundary), Manual Start Point, or Picked Report Pin
  useEffect(() => {
    const layers = layersRef.current;
    if (!layers) return;

    layers.user.clearLayers();

    if (
      liveLocation.status === 'active' &&
      liveLocation.lat !== null &&
      liveLocation.lng !== null
    ) {
      // 5 km Shelter Search Radius boundary
      L.circle([liveLocation.lat, liveLocation.lng], {
        radius: 5000,
        color: '#1D4ED8',
        weight: 1.5,
        dashArray: '6 6',
        fillColor: '#3B82F6',
        fillOpacity: 0.04,
      })
        .bindPopup('5 km shelter search radius around your live GPS location')
        .addTo(layers.user);

      if (liveLocation.accuracyMeters && liveLocation.accuracyMeters < 5000) {
        L.circle([liveLocation.lat, liveLocation.lng], {
          radius: liveLocation.accuracyMeters,
          color: '#2563EB',
          weight: 1,
          fillColor: '#3B82F6',
          fillOpacity: 0.14,
        }).addTo(layers.user);
      }

      const gpsIcon = L.divIcon({
        className: '',
        html: `<div style="width:20px;height:20px;border-radius:9999px;background:#2563EB;border:3.5px solid #FFFFFF;box-shadow:0 0 0 3px rgba(37,99,235,0.35);"></div>`,
        iconSize: [20, 20],
        iconAnchor: [10, 10],
      });

      L.marker([liveLocation.lat, liveLocation.lng], { icon: gpsIcon })
        .bindPopup(
          `<div>
            <div style="font-weight:700;color:#1D4ED8;">Your Live GPS Location</div>
            <div style="font-size:12px;color:#475569;margin-top:2px;">Lat ${liveLocation.lat.toFixed(5)}, Lng ${liveLocation.lng.toFixed(5)}</div>
            <div style="font-size:12px;color:#475569;">Accuracy: ±${liveLocation.accuracyMeters ?? '--'} m · Updated ${liveLocation.updatedAt}</div>
          </div>`
        )
        .addTo(layers.user);
    } else if (manualStartPoint) {
      const manualIcon = L.divIcon({
        className: '',
        html: `<div style="width:24px;height:24px;border-radius:9999px;background:#0F172A;color:#FFFFFF;border:3px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:11px;box-shadow:0 2px 8px rgba(0,0,0,0.3);">A</div>`,
        iconSize: [24, 24],
        iconAnchor: [12, 12],
      });

      L.marker([manualStartPoint.lat, manualStartPoint.lng], { icon: manualIcon })
        .bindPopup(
          `<div>
            <div style="font-weight:700;color:#0F172A;">Manual Route Start Point</div>
            <div style="font-size:12px;color:#475569;">Live GPS is not active. Using this selected map point for shelter route preview.</div>
          </div>`
        )
        .addTo(layers.user);
    }

    if (pickedHazardLocation) {
      const reportIcon = L.divIcon({
        className: '',
        html: `<div style="width:26px;height:26px;border-radius:9999px;background:#EA580C;color:#FFFFFF;border:2.5px solid #FFFFFF;display:flex;align-items:center;justify-content:center;font-weight:800;font-size:13px;box-shadow:0 2px 8px rgba(0,0,0,0.3);">?</div>`,
        iconSize: [26, 26],
        iconAnchor: [13, 13],
      });

      L.marker([pickedHazardLocation.lat, pickedHazardLocation.lng], {
        icon: reportIcon,
      })
        .bindPopup('Selected location for your road hazard report')
        .addTo(layers.user);
    }
  }, [liveLocation, manualStartPoint, pickedHazardLocation]);

  const handleZoomIn = () => {
    mapRef.current?.zoomIn();
  };

  const handleZoomOut = () => {
    mapRef.current?.zoomOut();
  };

  const handleLocateControl = () => {
    if (
      mapRef.current &&
      liveLocation.status === 'active' &&
      liveLocation.lat !== null &&
      liveLocation.lng !== null
    ) {
      mapRef.current.flyTo([liveLocation.lat, liveLocation.lng], 14, { duration: 0.7 });
    } else {
      onRequestLiveLocation();
    }
  };

  const activeShelter = shelters.find((s) => s.id === selectedShelterId) ?? null;

  return (
    <section
      id="map-section"
      aria-label="Interactive emergency map"
      className="bg-white border border-slate-200/90 rounded-2xl overflow-hidden shadow-[0_4px_20px_-4px_rgba(15,41,74,0.08)]"
    >
      {/* Status / Pick-mode Banners (shown only when needed) */}
      {liveLocation.errorMessage && (
        <div
          role="status"
          className="px-4 py-2.5 bg-orange-50 border-b border-orange-200 text-orange-950 text-xs sm:text-sm flex items-start gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0 mt-0.5" aria-hidden="true" />
          <span>{liveLocation.errorMessage}</span>
        </div>
      )}

      {pickMode !== 'none' && (
        <div
          role="status"
          className="px-4 py-2.5 bg-[#EFF5FC] border-b border-blue-200 text-[#0F294A] text-xs sm:text-sm flex flex-wrap items-center justify-between gap-2"
        >
          <div className="flex items-center gap-2 font-semibold">
            <MapPin className="w-4 h-4 text-[#13315C] shrink-0" aria-hidden="true" />
            <span>
              {pickMode === 'report_hazard'
                ? 'Tap anywhere on the map to pin the road problem.'
                : 'Tap anywhere on the map to set your starting point.'}
            </span>
          </div>
          <button
            type="button"
            onClick={onCancelPickMode}
            className="px-3 py-1 rounded-lg bg-white border border-blue-300 text-[#0F294A] font-bold text-xs hover:bg-blue-50 cursor-pointer"
          >
            Cancel
          </button>
        </div>
      )}

      {liveLocation.status === 'active' && shelters.length === 0 && (
        <div
          role="status"
          className="px-4 py-2 bg-orange-50 border-b border-orange-200 text-orange-950 text-xs sm:text-sm font-semibold flex items-center gap-2"
        >
          <AlertTriangle className="w-4 h-4 text-orange-700 shrink-0" aria-hidden="true" />
          <span>No available shelters within 5 km.</span>
        </div>
      )}

      {!isOnline && (
        <div
          role="status"
          className="px-4 py-2 bg-[#0F294A] text-white text-xs flex items-center gap-2"
        >
          <span>Offline: Saved roads, shelters, and routes still work.</span>
        </div>
      )}

      {/* Map Canvas with Screenshot-Matched Floating Overlays */}
      <div className="relative w-full h-[380px] sm:h-[440px] lg:h-[470px]">
        <div
          ref={mapContainerRef}
          className="w-full h-full"
          aria-label="Interactive disaster safety map of India"
        />

        {/* Top-Left Compact Legend Overlay */}
        <div className="absolute top-3 left-3 z-20 bg-white/95 backdrop-blur-sm border border-slate-200/90 rounded-xl px-3 py-2.5 shadow-md text-xs text-slate-800 space-y-1.5 pointer-events-auto">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-green-600 shrink-0" aria-hidden="true" />
            <span className="font-medium">Safe / Green Route</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-orange-500 shrink-0" aria-hidden="true" />
            <span className="font-medium">Caution</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-red-600 shrink-0" aria-hidden="true" />
            <span className="font-medium">Danger</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-full bg-slate-900 shrink-0" aria-hidden="true" />
            <span className="font-medium">Blocked</span>
          </div>
          <div className="flex items-center gap-2 pt-1 border-t border-slate-100">
            <span className="w-4 h-4 rounded-full bg-green-600 text-white flex items-center justify-center shrink-0" aria-hidden="true">
              <svg viewBox="0 0 24 24" className="w-2.5 h-2.5" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M3 10.5L12 3l9 7.5M5 10v10h14V10" />
              </svg>
            </span>
            <span className="font-medium">
              {liveLocation.status === 'active' ? 'Shelter (5 km)' : 'Shelter (Demo)'}
            </span>
          </div>
        </div>

        {/* Top-Right Region Selector & Active Route Pill */}
        <div className="absolute top-3 right-3 z-20 flex flex-col items-end gap-2 pointer-events-auto">
          <div className="flex items-center gap-2">
            {liveLocation.status !== 'active' && (
              <button
                type="button"
                onClick={onRequestLiveLocation}
                className="min-h-[38px] px-3 py-1.5 rounded-xl bg-[#13315C] hover:bg-[#0D2344] text-white text-xs font-bold inline-flex items-center gap-1.5 shadow-md cursor-pointer"
              >
                <LocateFixed className="w-3.5 h-3.5" aria-hidden="true" />
                <span>Use My Live Location</span>
              </button>
            )}
            <label className="sr-only" htmlFor="region-jump-select">
              View region on India map
            </label>
            <select
              id="region-jump-select"
              value={selectedRegionId}
              onChange={(e) => onSelectRegion(e.target.value)}
              className="min-h-[38px] px-2.5 py-1.5 rounded-xl border border-slate-200 bg-white/95 backdrop-blur-sm text-[#0F294A] text-xs font-semibold shadow-md focus:outline-2 focus:outline-[#13315C]"
            >
              {INDIA_REGIONS.map((region) => (
                <option key={region.id} value={region.id}>
                  {region.name}
                </option>
              ))}
            </select>
          </div>

          {activeShelter && activeRoute && activeRoute.reachable && (
            <button
              type="button"
              onClick={() => onSelectShelter(activeShelter.id)}
              className="max-w-[230px] text-left bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl px-3.5 py-2.5 shadow-md flex items-center justify-between gap-2 hover:bg-slate-50 cursor-pointer"
            >
              <div className="min-w-0">
                <div className="text-xs font-bold text-[#0F294A] truncate">
                  {activeShelter.name}
                </div>
                <div className="text-[11px] font-mono-data font-semibold text-green-700 mt-0.5">
                  {activeRoute.totalDistanceKm.toFixed(1)} km · {activeRoute.estimatedMinutes} min
                </div>
                <div className="text-[10px] font-mono-data text-slate-500 mt-0.5">
                  Updated {activeRoute.computedAt}
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
            </button>
          )}
        </div>

        {/* Left-Edge Zoom & GPS Locate Controls */}
        <div className="absolute bottom-4 left-3 z-20 flex flex-col gap-2 pointer-events-auto">
          <div className="bg-white/95 backdrop-blur-sm border border-slate-200 rounded-xl shadow-md overflow-hidden flex flex-col divide-y divide-slate-200">
            <button
              type="button"
              onClick={handleZoomIn}
              aria-label="Zoom in map"
              className="w-10 h-10 flex items-center justify-center text-[#0F294A] hover:bg-slate-100 cursor-pointer"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={handleZoomOut}
              aria-label="Zoom out map"
              className="w-10 h-10 flex items-center justify-center text-[#0F294A] hover:bg-slate-100 cursor-pointer"
            >
              <Minus className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>

          <button
            type="button"
            onClick={handleLocateControl}
            aria-label="Center on live GPS location"
            className={`w-10 h-10 rounded-xl border shadow-md flex items-center justify-center cursor-pointer ${
              liveLocation.status === 'active'
                ? 'bg-[#13315C] border-[#13315C] text-white'
                : 'bg-white/95 border-slate-200 text-[#0F294A] hover:bg-slate-100'
            }`}
          >
            <LocateFixed className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </section>
  );
};
