import { useEffect, useMemo, useState } from 'react';
import type {
  InventoryItem,
  KioskOrder,
  LocationId,
  LocationInfo,
  LocationStatus,
  LocationType,
} from '../types';
import { resolveLocationId } from '../lib/locationUtils';
import {
  AlertTriangle,
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Clock,
  Coffee,
  Cubes,
  Edit3,
  Eye,
  Grid,
  List,
  MapPin,
  MoreVertical,
  Plus,
  QrCode,
  Search,
  Trash2,
  Truck,
  User,
} from '../components/icons/Icons';
import {
  DeleteLocationConfirmModal,
  LocationDetailModal,
  LocationFormModal,
} from '../components/modals/LocationModals';

interface TrucksPageProps {
  locations: LocationInfo[];
  inventory: InventoryItem[];
  orders?: KioskOrder[];
  isAdmin?: boolean;
  assignedLocation?: string;
  onSelectLocationStock: (locationId: LocationId) => void;
  onSelectLocationOrders?: (locationId: LocationId) => void;
  onAddLocation?: (location: LocationInfo) => void;
  onUpdateLocation?: (location: LocationInfo) => void;
  onDeleteLocation?: (locationId: LocationId) => void;
  onDeleteMultipleLocations?: (locationIds: LocationId[]) => void;
  onBulkUpdateLocationStatus?: (locationIds: LocationId[], status: LocationStatus) => void;
  onAdjustInventoryItem?: (item: InventoryItem) => void;
  onTransferInventoryItem?: (item: InventoryItem) => void;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

function getUnitIcon(type: LocationType) {
  if (type === 'Mobile Food Truck') return Truck;
  if (type === 'Self-Service Kiosk') return QrCode;
  return Coffee;
}

function getConnectivityText(loc: LocationInfo): { label: string; color: string } {
  if (loc.status === 'Offline' || loc.posStatus === 'Offline') {
    return { label: 'Unit & POS Offline', color: '#ef4444' };
  }
  if (loc.status === 'Paused' || loc.status === 'Maintenance') {
    return {
      label: loc.status === 'Paused' ? 'Ordering Paused' : 'Under Maintenance',
      color: '#d97706',
    };
  }
  if (loc.type === 'Mobile Food Truck') {
    return { label: 'GPS & Truck POS Live', color: '#10b981' };
  }
  if (loc.type === 'Self-Service Kiosk') {
    return { label: 'Kiosk Terminal Online', color: '#10b981' };
  }
  return { label: 'Roastery POS Online', color: '#10b981' };
}

function sortByStockUrgency(items: InventoryItem[]): InventoryItem[] {
  const rank = (item: InventoryItem) => {
    if (item.status === 'Out of Stock' || item.stock === 0) return 0;
    if (item.status === 'Critical') return 1;
    if (item.status === 'Low Stock' || item.stock <= item.minThreshold) return 2;
    return 3;
  };

  return [...items].sort((a, b) => {
    const rankDiff = rank(a) - rank(b);
    if (rankDiff !== 0) return rankDiff;
    const ratioA = a.minThreshold > 0 ? a.stock / a.minThreshold : a.stock;
    const ratioB = b.minThreshold > 0 ? b.stock / b.minThreshold : b.stock;
    return ratioA - ratioB;
  });
}

function StatusBadge({ status }: { status: LocationStatus }) {
  if (status === 'Active') return <span className="rrm-badge rrm-badge-valid">● Active</span>;
  if (status === 'Paused' || status === 'Maintenance') {
    return <span className="rrm-badge rrm-badge-warning">▲ {status}</span>;
  }
  return <span className="rrm-badge rrm-badge-expired">✕ {status}</span>;
}

export function TrucksPage({
  locations,
  inventory,
  orders = [],
  isAdmin = true,
  assignedLocation,
  onSelectLocationStock,
  onSelectLocationOrders,
  onAddLocation,
  onUpdateLocation,
  onDeleteLocation,
  onDeleteMultipleLocations,
  onBulkUpdateLocationStatus,
  onAdjustInventoryItem,
  onTransferInventoryItem,
}: TrucksPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [typeFilter, setTypeFilter] = useState<LocationType | 'all'>('all');
  const [statusFilter, setStatusFilter] = useState<LocationStatus | 'all'>('all');
  const [viewMode, setViewMode] = useState<'card' | 'table'>('table');
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 20;
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<LocationId[]>([]);

  const [showFormModal, setShowFormModal] = useState(false);
  const [editingLocation, setEditingLocation] = useState<LocationInfo | null>(null);
  const [detailLocationId, setDetailLocationId] = useState<LocationId | null>(null);
  const [locationsToDelete, setLocationsToDelete] = useState<LocationInfo[]>([]);

  useEffect(() => {
    const closeDropdown = () => setOpenDropdownId(null);
    window.addEventListener('click', closeDropdown);
    return () => window.removeEventListener('click', closeDropdown);
  }, []);

  const resolvedStaffLocId = resolveLocationId(assignedLocation, locations);

  const scopedLocations = useMemo(() => {
    if (isAdmin) return locations;
    if (resolvedStaffLocId === 'all') return [];
    return locations.filter((loc) => loc.id === resolvedStaffLocId);
  }, [isAdmin, locations, resolvedStaffLocId]);

  const metricsByLocation = useMemo(() => {
    const map = new Map<
      LocationId,
      {
        stock: InventoryItem[];
        urgentStock: InventoryItem[];
        lowCount: number;
        openOrdersCount: number;
        paidRevenue: number;
      }
    >();

    for (const loc of scopedLocations) {
      const locStock = inventory.filter((item) => item.locationId === loc.id);
      const locOrders = orders.filter((ord) => ord.locationId === loc.id);
      const openOrdersCount = locOrders.filter(
        (ord) => ord.orderStatus !== 'Completed' && ord.orderStatus !== 'Cancelled'
      ).length;
      const paidRevenue = locOrders
        .filter((ord) => ord.stripeStatus === 'Paid' && ord.orderStatus !== 'Cancelled')
        .reduce((sum, ord) => sum + ord.totalAmount, 0);
      const lowCount = locStock.filter(
        (item) => item.status !== 'In Stock' || item.stock <= item.minThreshold
      ).length;

      map.set(loc.id, {
        stock: locStock,
        urgentStock: sortByStockUrgency(locStock),
        lowCount,
        openOrdersCount,
        paidRevenue,
      });
    }

    return map;
  }, [scopedLocations, inventory, orders]);

  const filteredLocations = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    return scopedLocations.filter((loc) => {
      const matchesType = typeFilter === 'all' || loc.type === typeFilter;
      const matchesStatus = statusFilter === 'all' || loc.status === statusFilter;
      const matchesQuery =
        !query ||
        loc.name.toLowerCase().includes(query) ||
        loc.address.toLowerCase().includes(query) ||
        (loc.managerName || '').toLowerCase().includes(query) ||
        (loc.gpsZone || '').toLowerCase().includes(query);
      return matchesType && matchesStatus && matchesQuery;
    });
  }, [scopedLocations, typeFilter, statusFilter, searchQuery]);

  const totalPages = Math.ceil(filteredLocations.length / pageSize) || 1;
  const safePage = Math.min(currentPage, totalPages);
  const paginatedLocations = filteredLocations.slice(
    (safePage - 1) * pageSize,
    safePage * pageSize
  );

  const validSelectedIds = useMemo(
    () => selectedIds.filter((id) => filteredLocations.some((loc) => loc.id === id)),
    [selectedIds, filteredLocations]
  );

  const allVisibleSelected =
    paginatedLocations.length > 0 &&
    paginatedLocations.every((loc) => validSelectedIds.includes(loc.id));

  const toggleSelectLocation = (locationId: LocationId) => {
    setSelectedIds((prev) =>
      prev.includes(locationId) ? prev.filter((id) => id !== locationId) : [...prev, locationId]
    );
  };

  const toggleSelectAllVisible = (checked: boolean) => {
    if (checked) {
      const visibleIds = paginatedLocations.map((loc) => loc.id);
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleIds])));
    } else {
      const visibleSet = new Set(paginatedLocations.map((loc) => loc.id));
      setSelectedIds((prev) => prev.filter((id) => !visibleSet.has(id)));
    }
  };

  // KPI summary values across scoped locations
  const totalUnits = scopedLocations.length;
  const activeUnits = scopedLocations.filter((loc) => loc.status === 'Active').length;
  const totalOpenOrders = scopedLocations.reduce(
    (sum, loc) => sum + (metricsByLocation.get(loc.id)?.openOrdersCount ?? 0),
    0
  );
  const unitsWithAlerts = scopedLocations.filter(
    (loc) => (metricsByLocation.get(loc.id)?.lowCount ?? 0) > 0
  ).length;

  const detailLocation = detailLocationId
    ? scopedLocations.find((loc) => loc.id === detailLocationId) ?? null
    : null;

  const handleSaveLocation = (saved: LocationInfo) => {
    if (editingLocation) {
      onUpdateLocation?.(saved);
    } else {
      onAddLocation?.(saved);
    }
    setEditingLocation(null);
  };

  const handleStatusToggle = (loc: LocationInfo, nextStatus: LocationStatus) => {
    onUpdateLocation?.({
      ...loc,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.15rem', width: '100%' }}>
      {/* Top KPI Summary Strip */}
      <div className="stats-grid">
        <div
          className="rrm-card kpi-card-hover kpi-card-primary"
          onClick={() => {
            setTypeFilter('all');
            setStatusFilter('all');
            setCurrentPage(1);
          }}
          style={{ padding: '0.9rem 1rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
                {isAdmin ? 'Total Locations' : 'Assigned Location'}
              </span>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '2px' }}>{totalUnits}</div>
              <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>
                {scopedLocations.filter((l) => l.type === 'Mobile Food Truck').length} Trucks ·{' '}
                {scopedLocations.filter((l) => l.type !== 'Mobile Food Truck').length} Fixed
              </span>
            </div>
            <div className="kpi-icon-box" style={{ padding: '8px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <MapPin size={18} style={{ color: 'var(--primary)' }} />
            </div>
          </div>
        </div>

        <div
          className="rrm-card kpi-card-hover kpi-card-emerald"
          onClick={() => {
            setStatusFilter(statusFilter === 'Active' ? 'all' : 'Active');
            setCurrentPage(1);
          }}
          style={{ padding: '0.9rem 1rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
                Active &amp; Online
              </span>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '2px', color: '#10b981' }}>
                {activeUnits} / {totalUnits}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>
                {totalUnits - activeUnits === 0 ? 'All units accepting orders' : `${totalUnits - activeUnits} paused or offline`}
              </span>
            </div>
            <div className="kpi-icon-box" style={{ padding: '8px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <CheckCircle size={18} style={{ color: '#10b981' }} />
            </div>
          </div>
        </div>

        <div
          className="rrm-card kpi-card-hover kpi-card-blue"
          style={{ padding: '0.9rem 1rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
                Live Open Orders
              </span>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '2px' }}>{totalOpenOrders}</div>
              <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>
                Synced from live orders queue
              </span>
            </div>
            <div className="kpi-icon-box" style={{ padding: '8px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <ClipboardList size={18} style={{ color: '#3b82f6' }} />
            </div>
          </div>
        </div>

        <div
          className="rrm-card kpi-card-hover kpi-card-amber"
          style={{ padding: '0.9rem 1rem' }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <div>
              <span style={{ fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
                Units With Stock Alerts
              </span>
              <div style={{ fontSize: '1.5rem', fontWeight: 700, marginTop: '2px', color: unitsWithAlerts > 0 ? '#d97706' : 'var(--foreground)' }}>
                {unitsWithAlerts}
              </div>
              <span style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)' }}>
                Low / critical SKU thresholds
              </span>
            </div>
            <div className="kpi-icon-box" style={{ padding: '8px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <AlertTriangle size={18} style={{ color: '#d97706' }} />
            </div>
          </div>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '0.75rem',
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ position: 'relative', minWidth: '240px' }}>
            <Search
              size={14}
              style={{
                position: 'absolute',
                left: '10px',
                top: '50%',
                transform: 'translateY(-50%)',
                color: 'var(--muted-foreground)',
              }}
            />
            <input
              type="text"
              placeholder="Search unit, address, stop, lead..."
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="rrm-input"
              style={{ width: '100%', paddingLeft: '32px' }}
            />
          </div>

          {isAdmin && (
            <select
              value={typeFilter}
              onChange={(e) => {
                setTypeFilter(e.target.value as LocationType | 'all');
                setCurrentPage(1);
              }}
              className="rrm-input"
              style={{ cursor: 'pointer' }}
            >
              <option value="all">All Unit Types</option>
              <option value="Roastery Cafe">Roastery Cafe</option>
              <option value="Mobile Food Truck">Mobile Food Truck</option>
              <option value="Self-Service Kiosk">Self-Service Kiosk</option>
            </select>
          )}

          <select
            value={statusFilter}
            onChange={(e) => {
              setStatusFilter(e.target.value as LocationStatus | 'all');
              setCurrentPage(1);
            }}
            className="rrm-input"
            style={{ cursor: 'pointer' }}
          >
            <option value="all">All Statuses</option>
            <option value="Active">Active</option>
            <option value="Paused">Paused</option>
            <option value="Maintenance">Maintenance</option>
            <option value="Offline">Offline</option>
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          <div style={{ display: 'inline-flex', border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              style={{
                padding: '6px 10px',
                border: 'none',
                background: viewMode === 'table' ? 'var(--primary)' : 'transparent',
                color: viewMode === 'table' ? '#ffffff' : 'var(--muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
              title="Table View (Default)"
            >
              <List size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('card')}
              style={{
                padding: '6px 10px',
                border: 'none',
                borderLeft: '1px solid var(--border)',
                background: viewMode === 'card' ? 'var(--primary)' : 'transparent',
                color: viewMode === 'card' ? '#ffffff' : 'var(--muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
              }}
              title="Card View"
            >
              <Grid size={14} />
            </button>
          </div>

          {isAdmin && (
            <button
              type="button"
              onClick={() => {
                setEditingLocation(null);
                setShowFormModal(true);
              }}
              className="rrm-btn-primary"
              style={{ padding: '6px 12px', fontSize: '0.78rem' }}
            >
              <Plus size={14} /> Add Location
            </button>
          )}
        </div>
      </div>

      {/* Locations Content: Card View or Table View */}
      {scopedLocations.length === 0 ? (
        <div className="rrm-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <p style={{ margin: 0, fontWeight: 600 }}>
            {isAdmin ? 'No locations found in Supabase.' : 'No location assigned to your account.'}
          </p>
          <p style={{ margin: '0.35rem 0 1rem', fontSize: '0.78rem', color: 'var(--muted-foreground)' }}>
            {isAdmin
              ? 'Add a new location or seed public.locations in Supabase.'
              : 'Contact a Super Admin to assign a unit to your staff profile.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              className="rrm-btn-primary"
              onClick={() => {
                setEditingLocation(null);
                setShowFormModal(true);
              }}
            >
              <Plus size={14} /> Add First Location
            </button>
          )}
        </div>
      ) : filteredLocations.length === 0 ? (
        <div className="rrm-card" style={{ padding: '2.5rem', textAlign: 'center' }}>
          <p style={{ margin: 0, fontWeight: 600 }}>No locations match your current filters.</p>
          <p style={{ margin: '0.35rem 0 1rem', fontSize: '0.78rem', color: 'var(--muted-foreground)' }}>
            Try clearing the search query or unit type/status filters.
          </p>
          <button
            type="button"
            className="rrm-btn-outline"
            onClick={() => {
              setSearchQuery('');
              setTypeFilter('all');
              setStatusFilter('all');
            }}
          >
            Reset Filters
          </button>
        </div>
      ) : viewMode === 'card' ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
          <div className="two-col-grid">
            {paginatedLocations.map((loc) => {
              const metrics = metricsByLocation.get(loc.id) ?? {
                stock: [],
                urgentStock: [],
                lowCount: 0,
                openOrdersCount: 0,
                paidRevenue: 0,
              };
              const UnitIcon = getUnitIcon(loc.type);
              const connectivity = getConnectivityText(loc);

              return (
                <div
                  key={loc.id}
                  className="rrm-card"
                  onClick={() => setDetailLocationId(loc.id)}
                  style={{ cursor: 'pointer' }}
                >
                  <div className="rrm-card-header" style={{ alignItems: 'flex-start', gap: '0.75rem' }}>
                    <div style={{ display: 'flex', gap: '10px', minWidth: 0 }}>
                      <div
                        style={{
                          width: '34px',
                          height: '34px',
                          backgroundColor: 'var(--muted)',
                          border: '1px solid var(--border)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          flexShrink: 0,
                        }}
                      >
                        <UnitIcon size={17} />
                      </div>
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                          <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>{loc.name}</span>
                          <span
                            style={{
                              fontSize: '0.625rem',
                              padding: '2px 6px',
                              backgroundColor: 'var(--muted)',
                              border: '1px solid var(--border)',
                              textTransform: 'uppercase',
                              fontWeight: 600,
                            }}
                          >
                            {loc.type}
                          </span>
                          <StatusBadge status={loc.status} />
                        </div>
                        <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', margin: '3px 0 0' }}>
                          {loc.address}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectLocationOrders?.(loc.id);
                      }}
                      className={`rrm-badge ${metrics.openOrdersCount > 0 ? 'rrm-badge-warning' : 'rrm-badge-valid'}`}
                      style={{ cursor: onSelectLocationOrders ? 'pointer' : 'default', flexShrink: 0 }}
                      title="Open live orders for this location"
                    >
                      {metrics.openOrdersCount} Active {metrics.openOrdersCount === 1 ? 'Order' : 'Orders'}
                    </button>
                  </div>

                  <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.85rem' }}>
                    {/* 3-Column Metrics */}
                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px', fontSize: '0.75rem' }}>
                      <div style={{ padding: '8px 10px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: '0.625rem', color: 'var(--muted-foreground)', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>
                          Tracked SKUs
                        </span>
                        <span style={{ fontSize: '1.125rem', fontWeight: 700 }}>{metrics.stock.length}</span>
                      </div>

                      <div style={{ padding: '8px 10px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: '0.625rem', color: 'var(--muted-foreground)', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>
                          Low / Critical
                        </span>
                        <span
                          style={{
                            fontSize: '1.125rem',
                            fontWeight: 700,
                            color: metrics.lowCount > 0 ? '#d97706' : 'var(--foreground)',
                          }}
                        >
                          {metrics.lowCount}
                        </span>
                      </div>

                      <div style={{ padding: '8px 10px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
                        <span style={{ fontSize: '0.625rem', color: 'var(--muted-foreground)', textTransform: 'uppercase', fontWeight: 600, display: 'block' }}>
                          Paid Revenue
                        </span>
                        <span style={{ fontSize: '1.125rem', fontWeight: 700 }}>
                          {money.format(metrics.paidRevenue)}
                        </span>
                      </div>
                    </div>

                    {/* Operational Metadata Strip */}
                    <div
                      style={{
                        display: 'flex',
                        flexWrap: 'wrap',
                        gap: '0.6rem 1rem',
                        fontSize: '0.72rem',
                        color: 'var(--muted-foreground)',
                      }}
                    >
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <Clock size={12} /> {loc.operatingHours}
                      </span>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <User size={12} /> {loc.managerName || 'Unassigned'}
                      </span>
                      {loc.gpsZone && (
                        <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={12} /> {loc.gpsZone}
                        </span>
                      )}
                    </div>

                    {/* Key Supplies On Unit (Urgency Sorted) */}
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                      <div style={{ fontSize: '0.6875rem', fontWeight: 600, textTransform: 'uppercase', color: 'var(--muted-foreground)' }}>
                        Key Supplies On Unit:
                      </div>

                      {metrics.urgentStock.length === 0 ? (
                        <div
                          style={{
                            padding: '10px',
                            border: '1px dashed var(--border)',
                            fontSize: '0.75rem',
                            color: 'var(--muted-foreground)',
                            display: 'flex',
                            justifyContent: 'space-between',
                            alignItems: 'center',
                          }}
                        >
                          <span>No inventory SKUs assigned to this unit yet.</span>
                          <button
                            type="button"
                            className="rrm-btn-outline"
                            style={{ padding: '2px 8px', fontSize: '0.6875rem' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              onSelectLocationStock(loc.id);
                            }}
                          >
                            Assign Stock
                          </button>
                        </div>
                      ) : (
                        metrics.urgentStock.slice(0, 3).map((item) => {
                          const isAlert = item.status !== 'In Stock' || item.stock <= item.minThreshold;
                          return (
                            <div
                              key={item.id}
                              style={{
                                display: 'flex',
                                justifyContent: 'space-between',
                                alignItems: 'center',
                                fontSize: '0.75rem',
                                padding: '4px 0',
                                borderBottom: '1px solid var(--border)',
                              }}
                            >
                              <span style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                {isAlert && <AlertTriangle size={12} style={{ color: '#d97706', flexShrink: 0 }} />}
                                <span>{item.name}</span>
                              </span>
                              <span
                                style={{
                                  fontWeight: 600,
                                  color:
                                    item.status === 'Out of Stock' || item.status === 'Critical'
                                      ? '#ef4444'
                                      : isAlert
                                        ? '#d97706'
                                        : 'var(--foreground)',
                                }}
                              >
                                {item.stock} {item.unit}
                              </span>
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div
                    className="rrm-card-footer"
                    style={{ flexWrap: 'wrap', gap: '0.5rem' }}
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span
                      style={{
                        fontSize: '0.6875rem',
                        color: connectivity.color,
                        display: 'flex',
                        alignItems: 'center',
                        gap: '5px',
                        fontWeight: 600,
                      }}
                    >
                      ● {connectivity.label}
                    </span>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                      <button
                        type="button"
                        onClick={() => setDetailLocationId(loc.id)}
                        className="rrm-btn-outline"
                        style={{ padding: '4px 8px', fontSize: '0.6875rem' }}
                      >
                        <Eye size={12} /> Details
                      </button>
                      {onSelectLocationOrders && (
                        <button
                          type="button"
                          onClick={() => onSelectLocationOrders(loc.id)}
                          className="rrm-btn-outline"
                          style={{ padding: '4px 8px', fontSize: '0.6875rem' }}
                        >
                          <ClipboardList size={12} /> Orders
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => onSelectLocationStock(loc.id)}
                        className="rrm-btn-outline"
                        style={{ padding: '4px 8px', fontSize: '0.6875rem' }}
                      >
                        <Cubes size={12} /> View Unit Stock
                      </button>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingLocation(loc);
                            setShowFormModal(true);
                          }}
                          className="rrm-btn-outline"
                          style={{ padding: '4px 8px', fontSize: '0.6875rem' }}
                          title="Edit unit"
                        >
                          <Edit3 size={12} />
                        </button>
                      )}
                      {isAdmin && onDeleteLocation && (
                        <button
                          type="button"
                          onClick={() => setLocationsToDelete([loc])}
                          className="rrm-btn-outline"
                          style={{
                            padding: '4px 8px',
                            fontSize: '0.6875rem',
                            color: '#dc2626',
                            borderColor: '#fca5a5',
                          }}
                          title="Delete unit"
                        >
                          <Trash2 size={12} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Card View Pagination Footer */}
          <div
            className="rrm-card"
            style={{
              display: 'flex',
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 18px',
              fontSize: '0.75rem',
              color: 'var(--muted-foreground)',
            }}
          >
            <div>
              Showing{' '}
              <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
                {(safePage - 1) * pageSize + 1}
              </span>{' '}
              to{' '}
              <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
                {Math.min(safePage * pageSize, filteredLocations.length)}
              </span>{' '}
              of{' '}
              <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
                {filteredLocations.length}
              </span>{' '}
              locations
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                className="rrm-btn-outline"
                style={{
                  padding: '5px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  opacity: safePage <= 1 ? 0.45 : 1,
                  cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                }}
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>

              <span style={{ padding: '0 8px', fontWeight: 700, color: 'var(--foreground)' }}>
                Page {safePage} of {totalPages}
              </span>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                className="rrm-btn-outline"
                style={{
                  padding: '5px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  opacity: safePage >= totalPages ? 0.45 : 1,
                  cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
                }}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="rrm-card">
          <div className="rrm-card-header" style={{ flexWrap: 'wrap', gap: '0.75rem' }}>
            <div>
              <h3 className="rrm-card-title uppercase tracking-wide">Locations Directory</h3>
              <p className="rrm-card-description">
                Click any unit row to open its full operational details sheet
              </p>
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
              {isAdmin && validSelectedIds.length > 0 && (
                <div
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    padding: '4px 8px',
                    backgroundColor: 'var(--muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <span style={{ fontSize: '0.72rem', fontWeight: 700, color: 'var(--foreground)' }}>
                    {validSelectedIds.length} selected
                  </span>
                  {onBulkUpdateLocationStatus && (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onBulkUpdateLocationStatus(validSelectedIds, 'Active');
                          setSelectedIds([]);
                        }}
                        className="rrm-btn-outline"
                        style={{ padding: '3px 8px', fontSize: '0.7rem', color: '#059669' }}
                      >
                        Set Active
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          onBulkUpdateLocationStatus(validSelectedIds, 'Paused');
                          setSelectedIds([]);
                        }}
                        className="rrm-btn-outline"
                        style={{ padding: '3px 8px', fontSize: '0.7rem', color: '#d97706' }}
                      >
                        Pause
                      </button>
                    </>
                  )}
                  {(onDeleteMultipleLocations || onDeleteLocation) && (
                    <button
                      type="button"
                      onClick={() =>
                        setLocationsToDelete(
                          filteredLocations.filter((loc) => validSelectedIds.includes(loc.id))
                        )
                      }
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        padding: '3px 8px',
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        backgroundColor: '#fef2f2',
                        color: '#dc2626',
                        border: '1px solid #fecaca',
                        cursor: 'pointer',
                      }}
                    >
                      <Trash2 size={12} />
                      <span>Delete ({validSelectedIds.length})</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setSelectedIds([])}
                    className="rrm-btn-outline"
                    style={{ padding: '3px 7px', fontSize: '0.7rem' }}
                  >
                    Clear
                  </button>
                </div>
              )}

              <span style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)', fontWeight: 600 }}>
                Showing {paginatedLocations.length} of {filteredLocations.length} units
              </span>
            </div>
          </div>

          <div className="rrm-table-wrapper" style={{ border: 'none' }}>
            <table className="rrm-table">
              <thead>
                <tr>
                  {isAdmin && (
                    <th style={{ width: '40px', textAlign: 'center', padding: '0.65rem 0.5rem' }}>
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={(e) => toggleSelectAllVisible(e.target.checked)}
                        aria-label="Select all visible locations"
                        title="Select All"
                        style={{ width: '14px', height: '14px', cursor: 'pointer', accentColor: 'var(--primary)' }}
                      />
                    </th>
                  )}
                  <th style={{ padding: '0.65rem 1rem' }}>Unit &amp; Address</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Type</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Status</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>POS / Connectivity</th>
                  <th style={{ padding: '0.65rem 0.85rem', textAlign: 'center' }}>Active Orders</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Inventory</th>
                  <th style={{ padding: '0.65rem 0.85rem', textAlign: 'right' }}>Paid Revenue</th>
                  <th style={{ padding: '0.65rem 0.85rem' }}>Lead &amp; Hours</th>
                  <th style={{ padding: '0.65rem 1rem', textAlign: 'center', width: '64px' }}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {paginatedLocations.map((loc, rowIndex) => {
                  const openUpwards =
                    rowIndex >= paginatedLocations.length - 2 && paginatedLocations.length > 2;
                  const isChecked = validSelectedIds.includes(loc.id);
                  const metrics = metricsByLocation.get(loc.id) ?? {
                    stock: [],
                    urgentStock: [],
                    lowCount: 0,
                    openOrdersCount: 0,
                    paidRevenue: 0,
                  };
                  const UnitIcon = getUnitIcon(loc.type);
                  const connectivity = getConnectivityText(loc);

                  return (
                    <tr
                      key={loc.id}
                      onClick={() => setDetailLocationId(loc.id)}
                      style={{
                        cursor: 'pointer',
                        backgroundColor: isChecked ? 'rgba(28, 44, 96, 0.06)' : undefined,
                      }}
                      title="Click row to open location details sheet"
                    >
                      {isAdmin && (
                        <td
                          style={{ width: '40px', textAlign: 'center', padding: '0.75rem 0.5rem' }}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSelectLocation(loc.id)}
                            aria-label={`Select ${loc.name}`}
                            style={{ width: '14px', height: '14px', cursor: 'pointer', accentColor: 'var(--primary)' }}
                          />
                        </td>
                      )}
                      <td style={{ padding: '0.75rem 1rem' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div
                            style={{
                              width: '32px',
                              height: '32px',
                              backgroundColor: 'var(--muted)',
                              border: '1px solid var(--border)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                            }}
                          >
                            <UnitIcon size={15} />
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, color: 'var(--foreground)' }}>{loc.name}</div>
                            <div style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)' }}>
                              {loc.address}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td style={{ padding: '0.75rem 0.85rem', whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            fontSize: '0.6875rem',
                            padding: '3px 8px',
                            backgroundColor: 'var(--muted)',
                            border: '1px solid var(--border)',
                            fontWeight: 600,
                          }}
                        >
                          {loc.type}
                        </span>
                      </td>

                      <td style={{ padding: '0.75rem 0.85rem', whiteSpace: 'nowrap' }}>
                        <StatusBadge status={loc.status} />
                      </td>

                      <td style={{ padding: '0.75rem 0.85rem', whiteSpace: 'nowrap' }}>
                        <span style={{ fontSize: '0.75rem', fontWeight: 600, color: connectivity.color }}>
                          ● {connectivity.label}
                        </span>
                      </td>

                      <td
                        style={{ padding: '0.75rem 0.85rem', textAlign: 'center', whiteSpace: 'nowrap' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          type="button"
                          onClick={() => onSelectLocationOrders?.(loc.id)}
                          className={`rrm-badge ${metrics.openOrdersCount > 0 ? 'rrm-badge-warning' : 'rrm-badge-valid'}`}
                          style={{ cursor: onSelectLocationOrders ? 'pointer' : 'default' }}
                          title="Open orders for this location"
                        >
                          {metrics.openOrdersCount}
                        </button>
                      </td>

                      <td style={{ padding: '0.75rem 0.85rem', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 600 }}>{metrics.stock.length} SKUs</div>
                        <div
                          style={{
                            fontSize: '0.6875rem',
                            color: metrics.lowCount > 0 ? '#d97706' : 'var(--muted-foreground)',
                            fontWeight: metrics.lowCount > 0 ? 700 : 400,
                          }}
                        >
                          {metrics.lowCount > 0 ? `${metrics.lowCount} low/critical` : 'All healthy'}
                        </div>
                      </td>

                      <td style={{ padding: '0.75rem 0.85rem', textAlign: 'right', fontWeight: 700, whiteSpace: 'nowrap' }}>
                        {money.format(metrics.paidRevenue)}
                      </td>

                      <td style={{ padding: '0.75rem 0.85rem', whiteSpace: 'nowrap' }}>
                        <div style={{ fontWeight: 600 }}>{loc.managerName || 'Unassigned'}</div>
                        <div style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>
                          {loc.operatingHours}
                        </div>
                      </td>

                      <td
                        style={{ padding: '0.75rem 1rem', textAlign: 'center', position: 'relative' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div style={{ display: 'inline-block', position: 'relative' }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdownId(openDropdownId === loc.id ? null : loc.id);
                            }}
                            className="rrm-btn-outline"
                            style={{
                              padding: '5px 7px',
                              backgroundColor: openDropdownId === loc.id ? 'var(--muted)' : 'transparent',
                            }}
                            title="Unit Actions"
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openDropdownId === loc.id && (
                            <div
                              style={{
                                position: 'absolute',
                                right: 0,
                                ...(openUpwards
                                  ? { bottom: 'calc(100% + 4px)' }
                                  : { top: 'calc(100% + 4px)' }),
                                width: '148px',
                                backgroundColor: 'var(--popover)',
                                color: 'var(--popover-foreground)',
                                border: '1px solid var(--border)',
                                boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.16)',
                                zIndex: 100,
                                display: 'flex',
                                flexDirection: 'column',
                                textAlign: 'left',
                                padding: '4px 0',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  setDetailLocationId(loc.id);
                                }}
                                style={{
                                  padding: '8px 12px',
                                  fontSize: '0.78rem',
                                  fontWeight: 500,
                                  background: 'transparent',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: 'var(--foreground)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  width: '100%',
                                  textAlign: 'left',
                                }}
                              >
                                <Eye size={14} />
                                <span>View</span>
                              </button>

                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenDropdownId(null);
                                      setEditingLocation(loc);
                                      setShowFormModal(true);
                                    }}
                                    style={{
                                      padding: '8px 12px',
                                      fontSize: '0.78rem',
                                      fontWeight: 500,
                                      background: 'transparent',
                                      border: 'none',
                                      cursor: 'pointer',
                                      color: 'var(--foreground)',
                                      display: 'flex',
                                      alignItems: 'center',
                                      gap: '8px',
                                      width: '100%',
                                      textAlign: 'left',
                                    }}
                                  >
                                    <Edit3 size={14} />
                                    <span>Edit</span>
                                  </button>

                                  {onDeleteLocation && (
                                    <>
                                      <div style={{ height: '1px', backgroundColor: 'var(--border)', margin: '4px 0' }} />
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setOpenDropdownId(null);
                                          setLocationsToDelete([loc]);
                                        }}
                                        style={{
                                          padding: '8px 12px',
                                          fontSize: '0.78rem',
                                          fontWeight: 600,
                                          background: 'transparent',
                                          border: 'none',
                                          cursor: 'pointer',
                                          color: '#dc2626',
                                          display: 'flex',
                                          alignItems: 'center',
                                          gap: '8px',
                                          width: '100%',
                                          textAlign: 'left',
                                        }}
                                      >
                                        <Trash2 size={14} />
                                        <span>Delete</span>
                                      </button>
                                    </>
                                  )}
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Table View Pagination Footer */}
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              padding: '12px 18px',
              borderTop: '1px solid var(--border)',
              fontSize: '0.75rem',
              color: 'var(--muted-foreground)',
              backgroundColor: 'var(--card)',
            }}
          >
            <div>
              Showing{' '}
              <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
                {(safePage - 1) * pageSize + 1}
              </span>{' '}
              to{' '}
              <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
                {Math.min(safePage * pageSize, filteredLocations.length)}
              </span>{' '}
              of{' '}
              <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
                {filteredLocations.length}
              </span>{' '}
              locations
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
                className="rrm-btn-outline"
                style={{
                  padding: '5px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  opacity: safePage <= 1 ? 0.45 : 1,
                  cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                }}
              >
                <ChevronLeft size={14} />
                <span>Prev</span>
              </button>

              <span style={{ padding: '0 8px', fontWeight: 700, color: 'var(--foreground)' }}>
                Page {safePage} of {totalPages}
              </span>

              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
                className="rrm-btn-outline"
                style={{
                  padding: '5px 10px',
                  fontSize: '0.75rem',
                  fontWeight: 600,
                  opacity: safePage >= totalPages ? 0.45 : 1,
                  cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
                }}
              >
                <span>Next</span>
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Location Modal */}
      <LocationFormModal
        key={editingLocation?.id ?? (showFormModal ? 'new' : 'closed')}
        isOpen={showFormModal}
        onClose={() => {
          setShowFormModal(false);
          setEditingLocation(null);
        }}
        editingLocation={editingLocation}
        onSave={handleSaveLocation}
      />

      {/* Unit Details Modal */}
      <LocationDetailModal
        location={detailLocation}
        onClose={() => setDetailLocationId(null)}
        inventory={inventory}
        orders={orders}
        isAdmin={isAdmin}
        onEditClick={(loc) => {
          setEditingLocation(loc);
          setShowFormModal(true);
        }}
        onDeleteClick={onDeleteLocation ? (loc) => setLocationsToDelete([loc]) : undefined}
        onSelectLocationStock={onSelectLocationStock}
        onSelectLocationOrders={(locId) => onSelectLocationOrders?.(locId)}
        onAdjustInventoryItem={onAdjustInventoryItem}
        onTransferInventoryItem={onTransferInventoryItem}
        onUpdateStatus={handleStatusToggle}
      />

      {/* Delete Location Confirmation Modal (Single or Bulk) */}
      <DeleteLocationConfirmModal
        locations={locationsToDelete}
        ordersCount={
          locationsToDelete.length > 0
            ? orders.filter((o) => locationsToDelete.some((l) => l.id === o.locationId)).length
            : 0
        }
        inventoryCount={
          locationsToDelete.length > 0
            ? inventory.filter((i) => locationsToDelete.some((l) => l.id === i.locationId)).length
            : 0
        }
        onClose={() => setLocationsToDelete([])}
        onConfirmDelete={(locIds) => {
          if (detailLocationId && locIds.includes(detailLocationId)) {
            setDetailLocationId(null);
          }
          if (locIds.length > 1 && onDeleteMultipleLocations) {
            onDeleteMultipleLocations(locIds);
          } else {
            locIds.forEach((id) => onDeleteLocation?.(id));
          }
          setSelectedIds((prev) => prev.filter((id) => !locIds.includes(id)));
        }}
      />
    </div>
  );
}
