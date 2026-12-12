import {
  ComputedSafeRoute,
  RoadCondition,
  RoadEdge,
  RoadNode,
  RouteStep,
  Shelter,
  TravelMode,
} from '../types/emergency';

export function haversineDistanceKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function formatClockTime(date: Date = new Date()): string {
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function getSpeedKmH(mode: TravelMode): number {
  if (mode === 'walking') return 4.5;
  if (mode === 'two_wheeler') return 22;
  return 28;
}

function getSafetyMultiplier(
  edge: RoadEdge,
  mode: TravelMode,
  allowSevereFallback: boolean
): number {
  // Rule 1: Never use confirmed blocked roads
  if (edge.condition === 'blocked') {
    return Infinity;
  }

  // Vehicles cannot use pedestrian-only walkways
  if (edge.pedestrianOnly && mode !== 'walking') {
    return Infinity;
  }

  // Rule 2: Avoid high-severity hazards unless strictly no other route exists
  if (edge.condition === 'severe') {
    return allowSevereFallback ? 100 : Infinity;
  }

  // Rule 3: Apply strong penalties to medium (moderate) and low (caution) hazards
  let penalty = 1.0;
  if (edge.condition === 'caution') {
    penalty = mode === 'car' ? 2.5 : mode === 'two_wheeler' ? 2.2 : 2.0;
  } else if (edge.condition === 'moderate') {
    penalty = mode === 'car' ? 6.0 : mode === 'two_wheeler' ? 5.2 : 4.5;
  }

  return penalty;
}

interface GraphEdgeRef {
  to: string;
  edge: RoadEdge;
}

function runDijkstra(
  startNodeId: string,
  targetNodeId: string,
  nodesById: Map<string, RoadNode>,
  adjacency: Map<string, GraphEdgeRef[]>,
  mode: TravelMode,
  allowSevereFallback: boolean
): { pathEdges: RoadEdge[]; pathNodes: RoadNode[] } | null {
  const dist = new Map<string, number>();
  const prevNode = new Map<string, string>();
  const prevEdge = new Map<string, RoadEdge>();
  const visited = new Set<string>();

  for (const id of nodesById.keys()) {
    dist.set(id, Infinity);
  }
  dist.set(startNodeId, 0);

  while (true) {
    let currentId: string | null = null;
    let smallest = Infinity;

    for (const [id, d] of dist.entries()) {
      if (!visited.has(id) && d < smallest) {
        smallest = d;
        currentId = id;
      }
    }

    if (currentId === null || smallest === Infinity) {
      break;
    }

    if (currentId === targetNodeId) {
      break;
    }

    visited.add(currentId);
    const neighbors = adjacency.get(currentId) || [];

    for (const { to, edge } of neighbors) {
      if (visited.has(to)) continue;
      const multiplier = getSafetyMultiplier(edge, mode, allowSevereFallback);
      if (!Number.isFinite(multiplier)) continue;

      const weightedCost = edge.distanceKm * multiplier;
      const candidate = smallest + weightedCost;
      if (candidate < (dist.get(to) ?? Infinity)) {
        dist.set(to, candidate);
        prevNode.set(to, currentId);
        prevEdge.set(to, edge);
      }
    }
  }

  if ((dist.get(targetNodeId) ?? Infinity) === Infinity) {
    return null;
  }

  const pathEdges: RoadEdge[] = [];
  const pathNodes: RoadNode[] = [];
  let cursor: string | undefined = targetNodeId;

  while (cursor) {
    const node = nodesById.get(cursor);
    if (node) pathNodes.unshift(node);
    const edge = prevEdge.get(cursor);
    if (edge) pathEdges.unshift(edge);
    cursor = prevNode.get(cursor);
  }

  return { pathEdges, pathNodes };
}

function conditionLabel(condition: RoadCondition): string {
  switch (condition) {
    case 'safe':
      return 'Safe road';
    case 'caution':
      return 'Caution';
    case 'moderate':
      return 'Moderate hazard';
    case 'severe':
      return 'Severe hazard (Extreme caution)';
    case 'blocked':
      return 'Blocked';
  }
}

export function computeSafeRouteToShelter(params: {
  originLat: number;
  originLng: number;
  shelter: Shelter;
  nodes: RoadNode[];
  edges: RoadEdge[];
  mode: TravelMode;
}): ComputedSafeRoute {
  const { originLat, originLng, shelter, nodes, edges, mode } = params;

  const computedAt = formatClockTime();

  // Rule 5: Do not recommend closed or full shelters
  if (!shelter.isOpen || shelter.availableBeds <= 0) {
    return {
      shelterId: shelter.id,
      reachable: false,
      usesSevereHazard: false,
      totalDistanceKm: 0,
      estimatedMinutes: 0,
      safetySummary: !shelter.isOpen
        ? 'This shelter is currently closed.'
        : 'This shelter has 0 available beds.',
      avoidedHazardsCount: 0,
      coordinates: [],
      steps: [],
      computedAt,
    };
  }

  const nodesById = new Map<string, RoadNode>();
  const adjacency = new Map<string, GraphEdgeRef[]>();

  for (const n of nodes) {
    nodesById.set(n.id, n);
    adjacency.set(n.id, []);
  }

  for (const e of edges) {
    adjacency.get(e.from)?.push({ to: e.to, edge: e });
    adjacency.get(e.to)?.push({ to: e.from, edge: e });
  }

  // Create virtual citizen origin node and link to the 3 closest road nodes
  const virtualStartId = '__citizen_origin__';
  const virtualNode: RoadNode = {
    id: virtualStartId,
    name: 'Your Starting Location',
    lat: originLat,
    lng: originLng,
    regionId: 'origin',
  };
  nodesById.set(virtualStartId, virtualNode);
  adjacency.set(virtualStartId, []);

  const nearestNodes = [...nodes]
    .map((n) => ({
      node: n,
      distKm: haversineDistanceKm(originLat, originLng, n.lat, n.lng),
    }))
    .sort((a, b) => a.distKm - b.distKm)
    .slice(0, 3);

  const closestDistKm = nearestNodes[0]?.distKm ?? 0;

  for (const item of nearestNodes) {
    const approachEdge: RoadEdge = {
      id: `approach-${item.node.id}`,
      from: virtualStartId,
      to: item.node.id,
      name: `Approach road to ${item.node.name}`,
      condition: 'safe',
      distanceKm: Math.max(0.05, item.distKm),
      updatedAt: `Live GPS (${computedAt})`,
    };
    adjacency.get(virtualStartId)?.push({ to: item.node.id, edge: approachEdge });
  }

  // First try strictly avoiding blocked AND severe hazard roads
  let result = runDijkstra(
    virtualStartId,
    shelter.nodeId,
    nodesById,
    adjacency,
    mode,
    false
  );
  let usesSevereHazard = false;

  // Fallback only if no safe/moderate route exists at all
  if (!result) {
    result = runDijkstra(
      virtualStartId,
      shelter.nodeId,
      nodesById,
      adjacency,
      mode,
      true
    );
    usesSevereHazard = Boolean(
      result?.pathEdges.some((e) => e.condition === 'severe')
    );
  }

  if (!result) {
    return {
      shelterId: shelter.id,
      reachable: false,
      usesSevereHazard: false,
      totalDistanceKm: 0,
      estimatedMinutes: 0,
      safetySummary:
        'No safe passable road route found right now due to blocked roads. Please call 112 or send SOS.',
      avoidedHazardsCount: edges.filter(
        (e) => e.condition === 'blocked' || e.condition === 'severe'
      ).length,
      coordinates: [],
      steps: [],
      computedAt,
    };
  }

  const coordinates: [number, number][] = result.pathNodes.map((n) => [n.lat, n.lng]);
  // Ensure final segment ends cleanly at the shelter coordinates
  const lastCoord = coordinates[coordinates.length - 1];
  if (
    !lastCoord ||
    Math.abs(lastCoord[0] - shelter.lat) > 0.0001 ||
    Math.abs(lastCoord[1] - shelter.lng) > 0.0001
  ) {
    coordinates.push([shelter.lat, shelter.lng]);
  }

  const totalRoadDistanceKm = result.pathEdges.reduce(
    (sum, e) => sum + e.distanceKm,
    0
  );
  const speed = getSpeedKmH(mode);
  const estimatedMinutes = Math.max(
    1,
    Math.round((totalRoadDistanceKm / speed) * 60)
  );

  const verb =
    mode === 'walking' ? 'Walk' : mode === 'two_wheeler' ? 'Ride' : 'Drive';

  const steps: RouteStep[] = result.pathEdges.map((edge, idx) => {
    const targetNode = result.pathNodes[idx + 1];
    const distLabel =
      edge.distanceKm < 1
        ? `${Math.round(edge.distanceKm * 1000)} m`
        : `${edge.distanceKm.toFixed(1)} km`;

    return {
      instruction: `${verb} via ${edge.name} toward ${targetNode?.name ?? shelter.name} (${distLabel}) — ${conditionLabel(edge.condition)}`,
      roadName: edge.name,
      distanceKm: edge.distanceKm,
      condition: edge.condition,
      updatedAt: edge.updatedAt,
      hazardNote: edge.hazardNote,
    };
  });

  steps.push({
    instruction: `Arrive at ${shelter.name} (${shelter.availableBeds} beds available)`,
    roadName: shelter.address,
    distanceKm: 0,
    condition: 'safe',
    updatedAt: shelter.lastUpdated,
  });

  const blockedOrSevereTotal = edges.filter(
    (e) => e.condition === 'blocked' || e.condition === 'severe'
  ).length;

  const hasModerate = result.pathEdges.some((e) => e.condition === 'moderate');
  const hasCaution = result.pathEdges.some((e) => e.condition === 'caution');

  let safetySummary = 'Safe route verified — avoids all blocked and high-severity roads.';
  if (usesSevereHazard) {
    safetySummary =
      'Warning: Every safe detour is blocked. This fallback route passes near a severe hazard — consider calling 112.';
  } else if (hasModerate) {
    safetySummary =
      'Safe detour selected — avoids blocked roads, includes a moderate-hazard stretch with caution.';
  } else if (hasCaution) {
    safetySummary =
      'Safe route selected — avoids blocked & severe roads, brief caution area ahead.';
  }

  return {
    shelterId: shelter.id,
    reachable: true,
    usesSevereHazard,
    totalDistanceKm: totalRoadDistanceKm,
    estimatedMinutes,
    safetySummary,
    avoidedHazardsCount: blockedOrSevereTotal,
    coordinates,
    steps,
    computedAt,
    approachNote:
      closestDistKm > 25
        ? `Your GPS is ${closestDistKm.toFixed(0)} km from the closest predefined demo road hub (${nearestNodes[0]?.node.name}). Showing approach + verified road network.`
        : undefined,
  };
}
