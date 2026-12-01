import type { LocationId, LocationInfo, LocationPosStatus, LocationStatus, LocationType } from '../types';

/**
 * Resolves any location ID or display string into a canonical LocationId from live locations.
 */
export function resolveLocationId(loc?: string, locations: LocationInfo[] = []): LocationId | 'all' {
  if (!loc || loc === 'all' || loc === 'All Locations') return 'all';
  const normalized = loc.trim().toLowerCase();

  const exactMatch = locations.find(
    (item) => item.id.toLowerCase() === normalized || item.name.toLowerCase() === normalized
  );
  if (exactMatch) return exactMatch.id;

  const partialMatch = locations.find(
    (item) =>
      item.name.toLowerCase().includes(normalized) ||
      normalized.includes(item.name.toLowerCase().split('(')[0].trim())
  );
  if (partialMatch) return partialMatch.id;

  return 'all';
}

/**
 * Returns the display name for a LocationId from the active locations list.
 */
export function getLocationName(id: LocationId, locations: LocationInfo[] = []): string {
  return locations.find((loc) => loc.id === id)?.name ?? id;
}

export function mapDbLocation(row: Record<string, any>): LocationInfo {
  const parsedChannels = Array.isArray(row.supported_channels)
    ? row.supported_channels.map(String)
    : typeof row.supported_channels === 'string'
      ? (() => {
          try {
            const json = JSON.parse(row.supported_channels);
            return Array.isArray(json) ? json.map(String) : [];
          } catch {
            return [];
          }
        })()
      : [];

  return {
    id: row.id,
    name: row.name,
    type: row.type as LocationType,
    address: row.address,
    activeOrders: Number(row.active_orders ?? 0),
    status: row.status as LocationStatus,
    posStatus: row.pos_status as LocationPosStatus,
    operatingHours: row.operating_hours || '',
    phone: row.phone ?? undefined,
    managerName: row.manager_name ?? undefined,
    supportedChannels: parsedChannels,
    gpsZone: row.gps_zone ?? undefined,
    updatedAt: row.updated_at,
  };
}
