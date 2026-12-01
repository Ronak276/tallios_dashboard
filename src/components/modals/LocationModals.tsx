import React, { useEffect, useState } from 'react';
import type {
  InventoryItem,
  KioskOrder,
  LocationId,
  LocationInfo,
  LocationPosStatus,
  LocationStatus,
  LocationType,
} from '../../types';
import {
  AlertTriangle,
  CheckCircle,
  Clock,
  Coffee,
  MapPin,
  Phone,
  QrCode,
  Trash2,
  Truck,
  User,
  X,
} from '../icons/Icons';

const CHANNEL_OPTIONS = [
  'Mobile App',
  'Website',
  'Self-Service Kiosk',
  'Walk-in / Counter',
  'QR Code Table',
  'Mobile Food Truck Counter',
] as const;

const UNIT_TYPE_OPTIONS: { value: LocationType; label: string; icon: typeof Coffee }[] = [
  { value: 'Roastery Cafe', label: 'Roastery Cafe', icon: Coffee },
  { value: 'Mobile Food Truck', label: 'Food Truck', icon: Truck },
  { value: 'Self-Service Kiosk', label: 'Express Kiosk', icon: QrCode },
];

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

interface LocationFormModalProps {
  isOpen: boolean;
  onClose: () => void;
  editingLocation: LocationInfo | null;
  onSave: (location: LocationInfo) => void;
}

export function LocationFormModal({
  isOpen,
  onClose,
  editingLocation,
  onSave,
}: LocationFormModalProps) {
  const [name, setName] = useState(editingLocation?.name ?? '');
  const [type, setType] = useState<LocationType>(editingLocation?.type ?? 'Mobile Food Truck');
  const [address, setAddress] = useState(editingLocation?.address ?? '');
  const [gpsZone, setGpsZone] = useState(editingLocation?.gpsZone ?? '');
  const [operatingHours, setOperatingHours] = useState(editingLocation?.operatingHours ?? '07:00 AM - 06:00 PM');
  const [managerName, setManagerName] = useState(editingLocation?.managerName ?? '');
  const [phone, setPhone] = useState(editingLocation?.phone ?? '');
  const [status, setStatus] = useState<LocationStatus>(editingLocation?.status ?? 'Active');
  const [posStatus, setPosStatus] = useState<LocationPosStatus>(editingLocation?.posStatus ?? 'Online');
  const [supportedChannels, setSupportedChannels] = useState<string[]>(
    editingLocation?.supportedChannels ?? ['Mobile App', 'Mobile Food Truck Counter', 'Walk-in / Counter']
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const toggleChannel = (channel: string) => {
    setSupportedChannels((prev) =>
      prev.includes(channel) ? prev.filter((c) => c !== channel) : [...prev, channel]
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !address.trim()) {
      setErrorMsg('Unit name and address/current stop are required.');
      return;
    }
    if (supportedChannels.length === 0) {
      setErrorMsg('Select at least one supported ordering channel.');
      return;
    }

    const generatedId = editingLocation?.id || `loc-${Date.now().toString(36)}`;
    onSave({
      id: generatedId,
      name: name.trim(),
      type,
      address: address.trim(),
      activeOrders: editingLocation?.activeOrders ?? 0,
      status,
      posStatus,
      operatingHours: operatingHours.trim() || '07:00 AM - 06:00 PM',
      phone: phone.trim() || undefined,
      managerName: managerName.trim() || undefined,
      supportedChannels,
      gpsZone: gpsZone.trim() || undefined,
      updatedAt: new Date().toISOString(),
    });
    onClose();
  };

  const ActiveTypeIcon =
    type === 'Mobile Food Truck' ? Truck : type === 'Self-Service Kiosk' ? QrCode : Coffee;

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="rrm-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-sheet-title"
      >
        <form onSubmit={handleSubmit} className="rrm-sheet-form">
          {/* Sticky Sheet Header */}
          <header className="rrm-sheet-header">
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: 'var(--card)',
                  border: '1px solid var(--border)',
                  color: 'var(--primary)',
                  flexShrink: 0,
                }}
              >
                <ActiveTypeIcon size={18} />
              </div>
              <div>
                <h2
                  id="location-sheet-title"
                  style={{ margin: 0, fontSize: '1.05rem', fontWeight: 700, color: 'var(--foreground)' }}
                >
                  {editingLocation ? `Edit Location: ${editingLocation.name}` : 'Add New Location'}
                </h2>
                <p style={{ margin: '3px 0 0', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                  Configure unit identity, operating schedule, and accepted order channels
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close"
              className="rrm-btn-outline"
              style={{ width: '34px', height: '34px', padding: 0, flexShrink: 0 }}
            >
              <X size={16} />
            </button>
          </header>

          {/* Spacious Scrollable Body */}
          <div className="rrm-sheet-body">
            {errorMsg && (
              <div
                className="rrm-badge rrm-badge-expired"
                style={{ padding: '10px 12px', textTransform: 'none', fontSize: '0.78rem' }}
              >
                <AlertTriangle size={14} /> {errorMsg}
              </div>
            )}

            {/* Section 1: Unit Identity & Type */}
            <section className="rrm-sheet-section">
              <h3 className="rrm-sheet-section-title">1. Unit Identity &amp; Address</h3>

              <div className="rrm-sheet-field">
                <label>Unit Type *</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: '0.6rem' }}>
                  {UNIT_TYPE_OPTIONS.map((option) => {
                    const OptionIcon = option.icon;
                    const active = type === option.value;
                    return (
                      <button
                        key={option.value}
                        type="button"
                        onClick={() => setType(option.value)}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: '6px',
                          height: '40px',
                          padding: '0 10px',
                          fontSize: '0.76rem',
                          fontWeight: 600,
                          border: `1px solid ${active ? 'var(--primary)' : 'var(--border)'}`,
                          backgroundColor: active ? 'var(--primary)' : 'var(--card)',
                          color: active ? '#ffffff' : 'var(--foreground)',
                          cursor: 'pointer',
                        }}
                      >
                        <OptionIcon size={14} />
                        <span>{option.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="rrm-sheet-grid-2">
                <div className="rrm-sheet-field">
                  <label>Unit Name *</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Mobile Food Truck #3"
                    className="rrm-input"
                  />
                </div>

                <div className="rrm-sheet-field">
                  <label>Route Zone / Floor Label</label>
                  <input
                    type="text"
                    value={gpsZone}
                    onChange={(e) => setGpsZone(e.target.value)}
                    placeholder="e.g. Tech Hub Corridor • Stop A"
                    className="rrm-input"
                  />
                </div>
              </div>

              <div className="rrm-sheet-field">
                <label>
                  {type === 'Mobile Food Truck' ? 'Current Stop / Street Address *' : 'Street Address / Building *'}
                </label>
                <input
                  type="text"
                  required
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                  placeholder="e.g. 442 Market St, Central Quarter"
                  className="rrm-input"
                />
              </div>
            </section>

            {/* Section 2: Operations & Connectivity */}
            <section className="rrm-sheet-section">
              <h3 className="rrm-sheet-section-title">2. Operations, Lead &amp; Status</h3>

              <div className="rrm-sheet-grid-2">
                <div className="rrm-sheet-field">
                  <label>Assigned Lead / Manager</label>
                  <input
                    type="text"
                    value={managerName}
                    onChange={(e) => setManagerName(e.target.value)}
                    placeholder="e.g. Bayview Shift Lead"
                    className="rrm-input"
                  />
                </div>

                <div className="rrm-sheet-field">
                  <label>Unit Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+1 (415) 555-0105"
                    className="rrm-input"
                  />
                </div>

                <div className="rrm-sheet-field">
                  <label>Operating Hours</label>
                  <input
                    type="text"
                    value={operatingHours}
                    onChange={(e) => setOperatingHours(e.target.value)}
                    placeholder="07:00 AM - 06:00 PM"
                    className="rrm-input"
                  />
                </div>

                <div className="rrm-sheet-field">
                  <label>POS / Terminal Connectivity</label>
                  <select
                    value={posStatus}
                    onChange={(e) => setPosStatus(e.target.value as LocationPosStatus)}
                    className="rrm-input"
                  >
                    <option value="Online">Online</option>
                    <option value="Offline">Offline</option>
                  </select>
                </div>
              </div>

              <div className="rrm-sheet-field">
                <label>Operational Status</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as LocationStatus)}
                  className="rrm-input"
                >
                  <option value="Active">Active (Accepting Orders)</option>
                  <option value="Paused">Paused (Orders Hold)</option>
                  <option value="Maintenance">Maintenance</option>
                  <option value="Offline">Offline / Archived</option>
                </select>
              </div>
            </section>

            {/* Section 3: Ordering Channels */}
            <section className="rrm-sheet-section">
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <h3 className="rrm-sheet-section-title">3. Supported Ordering Channels *</h3>
                <span style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)', fontWeight: 600 }}>
                  {supportedChannels.length} selected
                </span>
              </div>

              <div className="rrm-sheet-grid-2" style={{ gap: '0.65rem' }}>
                {CHANNEL_OPTIONS.map((channel) => {
                  const selected = supportedChannels.includes(channel);
                  return (
                    <button
                      key={channel}
                      type="button"
                      onClick={() => toggleChannel(channel)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: '8px',
                        padding: '10px 12px',
                        fontSize: '0.78rem',
                        fontWeight: 600,
                        textAlign: 'left',
                        border: `1px solid ${selected ? 'var(--primary)' : 'var(--border)'}`,
                        backgroundColor: selected ? 'var(--primary)' : 'var(--card)',
                        color: selected ? '#ffffff' : 'var(--foreground)',
                        cursor: 'pointer',
                      }}
                    >
                      <span>{channel}</span>
                      {selected && <CheckCircle size={14} />}
                    </button>
                  );
                })}
              </div>
            </section>
          </div>

          {/* Sticky Sheet Footer */}
          <footer className="rrm-sheet-footer">
            <span style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)' }}>
              {editingLocation ? 'Changes sync directly to Supabase' : 'Saved directly to public.locations'}
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
              <button
                type="button"
                onClick={onClose}
                className="rrm-btn-outline"
                style={{ height: '38px', padding: '0 16px' }}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rrm-btn-primary"
                style={{ height: '38px', padding: '0 18px' }}
              >
                {editingLocation ? 'Save Changes' : 'Create Location'}
              </button>
            </div>
          </footer>
        </form>
      </aside>
    </div>
  );
}

interface LocationDetailModalProps {
  location: LocationInfo | null;
  onClose: () => void;
  inventory: InventoryItem[];
  orders: KioskOrder[];
  isAdmin: boolean;
  onEditClick: (location: LocationInfo) => void;
  onDeleteClick?: (location: LocationInfo) => void;
  onSelectLocationStock: (locationId: LocationId) => void;
  onSelectLocationOrders: (locationId: LocationId) => void;
  onAdjustInventoryItem?: (item: InventoryItem) => void;
  onTransferInventoryItem?: (item: InventoryItem) => void;
  onUpdateStatus?: (location: LocationInfo, nextStatus: LocationStatus) => void;
}

export function LocationDetailModal({
  location,
  onClose,
  inventory,
  orders,
  isAdmin,
  onEditClick,
  onDeleteClick,
  onSelectLocationStock,
  onSelectLocationOrders,
  onAdjustInventoryItem,
  onTransferInventoryItem,
  onUpdateStatus,
}: LocationDetailModalProps) {
  useEffect(() => {
    if (!location) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [location, onClose]);

  if (!location) return null;

  const unitStock = inventory.filter((item) => item.locationId === location.id);
  const unitOrders = orders.filter((order) => order.locationId === location.id);
  const activeUnitOrders = unitOrders.filter(
    (order) => order.orderStatus !== 'Completed' && order.orderStatus !== 'Cancelled'
  );
  const paidRevenue = unitOrders
    .filter((order) => order.stripeStatus === 'Paid' && order.orderStatus !== 'Cancelled')
    .reduce((sum, order) => sum + order.totalAmount, 0);
  const lowItems = unitStock.filter((item) => item.status !== 'In Stock');

  const UnitIcon =
    location.type === 'Mobile Food Truck'
      ? Truck
      : location.type === 'Self-Service Kiosk'
        ? QrCode
        : Coffee;

  return (
    <div
      className="sheet-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside
        className="rrm-sheet rrm-sheet-wide"
        role="dialog"
        aria-modal="true"
        aria-labelledby="location-detail-title"
      >
        <header className="rrm-sheet-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', minWidth: 0, flex: 1 }}>
            <div
              style={{
                width: '44px',
                height: '44px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: 'var(--card)',
                border: '1px solid var(--border)',
                color: 'var(--primary)',
                flexShrink: 0,
              }}
            >
              <UnitIcon size={20} />
            </div>
            <div style={{ minWidth: 0, flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                <span
                  style={{
                    fontSize: '0.6875rem',
                    fontWeight: 700,
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em',
                    color: 'var(--muted-foreground)',
                  }}
                >
                  {location.type}
                </span>
                <span
                  className={`rrm-badge ${
                    location.status === 'Active'
                      ? 'rrm-badge-valid'
                      : location.status === 'Paused' || location.status === 'Maintenance'
                        ? 'rrm-badge-warning'
                        : 'rrm-badge-expired'
                  }`}
                >
                  {location.status}
                </span>
              </div>
              <h2
                id="location-detail-title"
                style={{
                  margin: '3px 0 0',
                  fontSize: '1.15rem',
                  fontWeight: 800,
                  lineHeight: 1.25,
                  color: 'var(--foreground)',
                }}
              >
                {location.name}
              </h2>
              <div
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '5px',
                  marginTop: '3px',
                  fontSize: '0.75rem',
                  lineHeight: 1.35,
                  color: 'var(--muted-foreground)',
                }}
              >
                <MapPin size={12} style={{ flexShrink: 0 }} />
                <span>{location.address}</span>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="rrm-btn-outline"
            style={{ width: '34px', height: '34px', padding: 0, flexShrink: 0 }}
          >
            <X size={16} />
          </button>
        </header>

        <div className="rrm-sheet-body">
          {/* Quick KPI Row */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: '0.75rem' }}>
            <div style={{ padding: '12px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: '0.625rem', textTransform: 'uppercase', color: 'var(--muted-foreground)', fontWeight: 600, display: 'block' }}>
                Active Orders
              </span>
              <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>{activeUnitOrders.length}</span>
            </div>
            <div style={{ padding: '12px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: '0.625rem', textTransform: 'uppercase', color: 'var(--muted-foreground)', fontWeight: 600, display: 'block' }}>
                Paid Revenue
              </span>
              <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>{money.format(paidRevenue)}</span>
            </div>
            <div style={{ padding: '12px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: '0.625rem', textTransform: 'uppercase', color: 'var(--muted-foreground)', fontWeight: 600, display: 'block' }}>
                Tracked SKUs
              </span>
              <span style={{ fontSize: '1.25rem', fontWeight: 700 }}>{unitStock.length}</span>
            </div>
            <div style={{ padding: '12px', backgroundColor: 'var(--muted)', border: '1px solid var(--border)' }}>
              <span style={{ fontSize: '0.625rem', textTransform: 'uppercase', color: 'var(--muted-foreground)', fontWeight: 600, display: 'block' }}>
                Low / Critical
              </span>
              <span
                style={{
                  fontSize: '1.25rem',
                  fontWeight: 700,
                  color: lowItems.length > 0 ? '#d97706' : 'var(--foreground)',
                }}
              >
                {lowItems.length}
              </span>
            </div>
          </div>

          {/* Operational Metadata */}
          <section className="rrm-sheet-section">
            <h3 className="rrm-sheet-section-title">Unit Operations &amp; Channels</h3>
            <div
              className="rrm-sheet-grid-2"
              style={{
                padding: '0.95rem 1rem',
                border: '1px solid var(--border)',
                backgroundColor: 'var(--muted)',
                fontSize: '0.78rem',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={14} style={{ color: 'var(--muted-foreground)', flexShrink: 0 }} />
                <span>
                  <strong>Hours:</strong> {location.operatingHours || 'Not set'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <User size={14} style={{ color: 'var(--muted-foreground)', flexShrink: 0 }} />
                <span>
                  <strong>Lead:</strong> {location.managerName || 'Unassigned'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Phone size={14} style={{ color: 'var(--muted-foreground)', flexShrink: 0 }} />
                <span>
                  <strong>Phone:</strong> {location.phone || 'Not configured'}
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <MapPin size={14} style={{ color: 'var(--muted-foreground)', flexShrink: 0 }} />
                <span>
                  <strong>Zone:</strong> {location.gpsZone || location.address}
                </span>
              </div>
            </div>

            {location.supportedChannels.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                {location.supportedChannels.map((ch) => (
                  <span
                    key={ch}
                    style={{
                      fontSize: '0.6875rem',
                      fontWeight: 600,
                      padding: '3px 9px',
                      backgroundColor: 'var(--muted)',
                      border: '1px solid var(--border)',
                    }}
                  >
                    {ch}
                  </span>
                ))}
              </div>
            )}
          </section>

          {/* Active Orders Queue Preview */}
          <section className="rrm-sheet-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 className="rrm-sheet-section-title">Live Open Orders ({activeUnitOrders.length})</h3>
              <button
                type="button"
                className="rrm-btn-outline"
                style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                onClick={() => {
                  onClose();
                  onSelectLocationOrders(location.id);
                }}
              >
                Open in Orders Queue
              </button>
            </div>

            {activeUnitOrders.length === 0 ? (
              <div style={{ padding: '0.9rem', border: '1px dashed var(--border)', fontSize: '0.78rem', color: 'var(--muted-foreground)' }}>
                No active orders currently queued at this unit.
              </div>
            ) : (
              <div className="rrm-table-wrapper">
                <table className="rrm-table">
                  <thead>
                    <tr>
                      <th>Order #</th>
                      <th>Customer</th>
                      <th>Channel</th>
                      <th>Stage</th>
                      <th style={{ textAlign: 'right' }}>Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {activeUnitOrders.slice(0, 5).map((ord) => (
                      <tr key={ord.id}>
                        <td style={{ fontWeight: 700 }}>{ord.orderNumber}</td>
                        <td>{ord.customerName}</td>
                        <td>{ord.channel}</td>
                        <td>
                          <span className="rrm-badge rrm-badge-warning">{ord.orderStatus}</span>
                        </td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>{money.format(ord.totalAmount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Unit Stock Preview */}
          <section className="rrm-sheet-section">
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <h3 className="rrm-sheet-section-title">Unit Stock &amp; Alert Breakdown ({unitStock.length} SKUs)</h3>
              <button
                type="button"
                className="rrm-btn-outline"
                style={{ padding: '4px 10px', fontSize: '0.72rem' }}
                onClick={() => {
                  onClose();
                  onSelectLocationStock(location.id);
                }}
              >
                Open Full Stock
              </button>
            </div>

            {unitStock.length === 0 ? (
              <div style={{ padding: '0.9rem', border: '1px dashed var(--border)', fontSize: '0.78rem', color: 'var(--muted-foreground)' }}>
                No SKUs assigned to this location yet. Add ingredients or transfer stock from Roastery HQ.
              </div>
            ) : (
              <div className="rrm-table-wrapper">
                <table className="rrm-table">
                  <thead>
                    <tr>
                      <th>Item</th>
                      <th>On-Hand</th>
                      <th>Status</th>
                      <th style={{ textAlign: 'right' }}>Quick Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unitStock.slice(0, 6).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>{item.name}</div>
                          <div style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)', fontFamily: 'monospace' }}>
                            {item.sku}
                          </div>
                        </td>
                        <td style={{ fontWeight: 600 }}>
                          {item.stock} {item.unit}
                          <span style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)', marginLeft: '6px' }}>
                            (min {item.minThreshold})
                          </span>
                        </td>
                        <td>
                          {item.status === 'In Stock' ? (
                            <span className="rrm-badge rrm-badge-valid">In Stock</span>
                          ) : item.status === 'Low Stock' ? (
                            <span className="rrm-badge rrm-badge-warning">
                              <AlertTriangle size={11} /> Low
                            </span>
                          ) : (
                            <span className="rrm-badge rrm-badge-expired">{item.status}</span>
                          )}
                        </td>
                        <td style={{ textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '4px' }}>
                            {onAdjustInventoryItem && (
                              <button
                                type="button"
                                className="rrm-btn-outline"
                                style={{ padding: '2px 7px', fontSize: '0.6875rem' }}
                                onClick={() => {
                                  onClose();
                                  onAdjustInventoryItem(item);
                                }}
                              >
                                Adjust
                              </button>
                            )}
                            {onTransferInventoryItem && (
                              <button
                                type="button"
                                className="rrm-btn-outline"
                                style={{ padding: '2px 7px', fontSize: '0.6875rem' }}
                                onClick={() => {
                                  onClose();
                                  onTransferInventoryItem(item);
                                }}
                              >
                                Transfer
                              </button>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        <footer className="rrm-sheet-footer" style={{ flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            {isAdmin && onUpdateStatus && (
              <button
                type="button"
                className="rrm-btn-outline"
                style={{ height: '38px', padding: '0 14px', fontSize: '0.76rem' }}
                onClick={() => onUpdateStatus(location, location.status === 'Active' ? 'Paused' : 'Active')}
              >
                {location.status === 'Active' ? 'Pause Orders' : 'Resume Orders'}
              </button>
            )}
            {isAdmin && onDeleteClick && (
              <button
                type="button"
                className="rrm-btn-outline"
                style={{
                  height: '38px',
                  padding: '0 12px',
                  fontSize: '0.76rem',
                  color: '#dc2626',
                  borderColor: '#fca5a5',
                }}
                onClick={() => {
                  onClose();
                  onDeleteClick(location);
                }}
              >
                <Trash2 size={14} /> Delete
              </button>
            )}
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem' }}>
            {isAdmin && (
              <button
                type="button"
                className="rrm-btn-outline"
                style={{ height: '38px', padding: '0 14px', fontSize: '0.76rem' }}
                onClick={() => {
                  onClose();
                  onEditClick(location);
                }}
              >
                Edit Location
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="rrm-btn-primary"
              style={{ height: '38px', padding: '0 18px', fontSize: '0.76rem' }}
            >
              Close
            </button>
          </div>
        </footer>
      </aside>
    </div>
  );
}

interface DeleteLocationConfirmModalProps {
  locations: LocationInfo[];
  ordersCount: number;
  inventoryCount: number;
  onClose: () => void;
  onConfirmDelete: (locationIds: LocationId[]) => void;
}

export function DeleteLocationConfirmModal({
  locations,
  ordersCount,
  inventoryCount,
  onClose,
  onConfirmDelete,
}: DeleteLocationConfirmModalProps) {
  useEffect(() => {
    if (locations.length === 0) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [locations.length, onClose]);

  if (locations.length === 0) return null;

  const isSingle = locations.length === 1;
  const singleLoc = locations[0];

  return (
    <div
      className="modal-backdrop"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        className="rrm-card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-location-title"
        style={{ width: '100%', maxWidth: '460px', backgroundColor: 'var(--card)' }}
      >
        <div className="rrm-card-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <AlertTriangle size={18} style={{ color: '#dc2626' }} />
            <h3 id="delete-location-title" className="rrm-card-title uppercase">
              {isSingle ? 'Delete Location Permanently' : `Delete ${locations.length} Locations`}
            </h3>
          </div>
          <button type="button" onClick={onClose} className="rrm-btn-outline" style={{ padding: '4px 8px' }}>
            <X size={15} />
          </button>
        </div>

        <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', fontSize: '0.82rem' }}>
          <p style={{ margin: 0, lineHeight: 1.5 }}>
            {isSingle ? (
              <>
                Are you sure you want to permanently delete <strong>{singleLoc.name}</strong>?
              </>
            ) : (
              <>
                Are you sure you want to permanently delete <strong>{locations.length} selected locations</strong>?
              </>
            )}
          </p>
          {!isSingle && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
              {locations.map((loc) => (
                <span
                  key={loc.id}
                  style={{
                    fontSize: '0.72rem',
                    fontWeight: 600,
                    padding: '2px 8px',
                    backgroundColor: 'var(--muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  {loc.name}
                </span>
              ))}
            </div>
          )}
          <div
            style={{
              padding: '10px 12px',
              backgroundColor: 'var(--muted)',
              border: '1px solid var(--border)',
              fontSize: '0.75rem',
              color: 'var(--muted-foreground)',
              lineHeight: 1.5,
            }}
          >
            This will remove {isSingle ? 'the location' : 'these locations'} from Supabase (<code>public.locations</code>). Linked records currently tracked:{' '}
            <strong style={{ color: 'var(--foreground)' }}>{ordersCount} orders</strong> and{' '}
            <strong style={{ color: 'var(--foreground)' }}>{inventoryCount} inventory SKUs</strong>.
          </div>
        </div>

        <div className="rrm-card-footer">
          <button type="button" onClick={onClose} className="rrm-btn-outline">
            Cancel
          </button>
          <button
            type="button"
            onClick={() => {
              onConfirmDelete(locations.map((l) => l.id));
              onClose();
            }}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              padding: '0.45rem 0.95rem',
              backgroundColor: '#dc2626',
              color: '#ffffff',
              border: '1px solid #dc2626',
              fontSize: '0.8125rem',
              fontWeight: 600,
              cursor: 'pointer',
            }}
          >
            <Trash2 size={14} /> {isSingle ? 'Delete Location' : `Delete ${locations.length} Locations`}
          </button>
        </div>
      </div>
    </div>
  );
}
