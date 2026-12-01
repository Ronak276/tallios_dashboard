import React, { useMemo } from 'react';
import { 
  ClipboardList, CheckCircle, AlertTriangle, Wallet, 
  ArrowRight, MapPin, Coffee, TrendingUp, CreditCard
} from '../components/icons/Icons';
import type { LocationId, LocationInfo, KioskOrder, InventoryItem } from '../types';
import { getLocationName, resolveLocationId } from '../lib/locationUtils';

interface OverviewPageProps {
  orders?: KioskOrder[];
  inventory?: InventoryItem[];
  locations?: LocationInfo[];
  onNavigateToOrders?: () => void;
  onNavigateToInventory?: () => void;
  onNewOrder?: () => void;
  selectedLocation: LocationId | 'all';
  onLocationChange: (loc: LocationId | 'all') => void;
  onStatusChange?: (order: KioskOrder, status: KioskOrder['orderStatus']) => void;
  userRole?: string;
  userLocation?: string;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const OverviewPage: React.FC<OverviewPageProps> = ({
  orders = [],
  inventory = [],
  locations = [],
  onNavigateToOrders,
  onNavigateToInventory,
  selectedLocation,
  onLocationChange,
  onStatusChange,
  userRole = 'Super Admin',
  userLocation,
}) => {
  const isStaff = userRole === 'Staff';

  // Resolved Location ID for Staff
  const resolvedStaffLocId = resolveLocationId(userLocation, locations);
  const activeLocId = isStaff
    ? (resolvedStaffLocId === 'all' ? 'loc-main' : resolvedStaffLocId)
    : selectedLocation;

  // Active Location Name display
  const activeLocationDisplayName = isStaff
    ? (userLocation || 'Bayview Café').split('(')[0].trim()
    : (selectedLocation === 'all' ? 'All Locations' : getLocationName(selectedLocation, locations));

  // Scoped Data by Location (100% Live DB Sync)
  const scopedOrders = isStaff
    ? orders.filter(o => o.locationId === activeLocId)
    : (selectedLocation === 'all' ? orders : orders.filter(o => o.locationId === selectedLocation));

  const scopedInventory = isStaff
    ? inventory.filter(i => i.locationId === activeLocId)
    : (selectedLocation === 'all' ? inventory : inventory.filter(i => i.locationId === selectedLocation));

  // Low Stock Items derived directly from real live inventory
  const lowStockAlerts = scopedInventory.filter(
    item => item.status === 'Low Stock' || item.status === 'Critical' || item.stock <= item.minThreshold
  );

  const openOrdersCount = scopedOrders.filter(o => o.orderStatus !== 'Completed' && o.orderStatus !== 'Cancelled').length;
  const readyForPickupCount = scopedOrders.filter(o => o.orderStatus === 'Ready for Pickup').length;
  const lowStockCount = lowStockAlerts.length;
  const completedSalesTotal = scopedOrders
    .filter(o => o.orderStatus === 'Completed' && o.stripeStatus === 'Paid')
    .reduce((sum, o) => sum + o.totalAmount, 0);

  // Live Channel Breakdown
  const channelBreakdown = useMemo(() => {
    const counts = new Map<string, { count: number; revenue: number }>();
    for (const order of scopedOrders) {
      const prev = counts.get(order.channel) ?? { count: 0, revenue: 0 };
      counts.set(order.channel, {
        count: prev.count + 1,
        revenue: prev.revenue + (order.stripeStatus === 'Paid' && order.orderStatus !== 'Cancelled' ? order.totalAmount : 0),
      });
    }
    const total = scopedOrders.length || 1;
    return Array.from(counts.entries())
      .map(([name, data]) => ({
        name,
        count: data.count,
        revenue: data.revenue,
        pct: Math.round((data.count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [scopedOrders]);

  // Live Payment Method Mix
  const paymentMix = useMemo(() => {
    const counts = new Map<string, { count: number; revenue: number }>();
    for (const order of scopedOrders) {
      const method = order.paymentMethod || 'Card';
      const prev = counts.get(method) ?? { count: 0, revenue: 0 };
      counts.set(method, {
        count: prev.count + 1,
        revenue: prev.revenue + (order.stripeStatus === 'Paid' && order.orderStatus !== 'Cancelled' ? order.totalAmount : 0),
      });
    }
    return Array.from(counts.entries())
      .map(([method, data]) => ({ method, ...data }))
      .sort((a, b) => b.count - a.count);
  }, [scopedOrders]);

  // Live Top Selling Items
  const topSellingItems = useMemo(() => {
    const itemMap = new Map<string, { name: string; quantity: number; revenue: number }>();
    for (const order of scopedOrders) {
      if (order.orderStatus === 'Cancelled') continue;
      for (const item of order.items) {
        const key = item.name.trim();
        const prev = itemMap.get(key) ?? { name: key, quantity: 0, revenue: 0 };
        itemMap.set(key, {
          name: key,
          quantity: prev.quantity + item.quantity,
          revenue: prev.revenue + item.quantity * item.price,
        });
      }
    }
    return Array.from(itemMap.values())
      .sort((a, b) => b.quantity - a.quantity || b.revenue - a.revenue)
      .slice(0, 5);
  }, [scopedOrders]);

  const handleNextStatus = (order: KioskOrder) => {
    if (!onStatusChange) return;
    if (order.orderStatus === 'Incoming') onStatusChange(order, 'Brewing / Prep');
    else if (order.orderStatus === 'Brewing / Prep') onStatusChange(order, 'Ready for Pickup');
    else if (order.orderStatus === 'Ready for Pickup') onStatusChange(order, 'Completed');
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '1.25rem', width: '100%', maxWidth: '100%' }}>
      
      {/* Top Header row (Operations overview + Location selector + New order button aligned in one single row) */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', marginTop: '-0.25rem' }}>
        <div>
          <h1 style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--foreground)', letterSpacing: '-0.025em', margin: 0, lineHeight: 1.15 }}>
            Operations overview
          </h1>
          <p style={{ margin: '3px 0 0', fontSize: '0.8125rem', color: 'var(--muted-foreground)', fontWeight: 500 }}>
            {activeLocationDisplayName}
          </p>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
          {/* Location Indicator: Staff gets locked direct location badge; Super Admin gets dropdown */}
          {isStaff ? (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.4rem',
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: '0px',
              padding: '4px 8px',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: 'var(--foreground)'
            }}>
              <MapPin size={13} style={{ color: '#10b981' }} />
              <span>{userLocation || 'Bayview Café'}</span>
            </div>
          ) : (
            <div style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.35rem',
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              borderRadius: '0px',
              padding: '4px 8px',
              fontSize: '0.75rem',
              fontWeight: 600,
              color: 'var(--foreground)'
            }}>
              <MapPin size={13} style={{ color: '#2888E6', flexShrink: 0 }} />
              <select
                value={selectedLocation}
                onChange={(e) => onLocationChange(e.target.value as any)}
                style={{
                  border: 'none',
                  outline: 'none',
                  background: 'transparent',
                  fontWeight: 600,
                  color: 'var(--foreground)',
                  fontSize: '0.75rem',
                  cursor: 'pointer',
                  paddingRight: '2px'
                }}
              >
                <option value="all">All Locations</option>
                {locations.map(loc => (
                  <option key={loc.id} value={loc.id}>{loc.name}</option>
                ))}
              </select>
            </div>
          )}
        </div>
      </div>

      {/* Hero Banner: "A smooth shift starts here." (Theme styled, sharp 0px radius) */}
      <div
        style={{
          position: 'relative',
          borderRadius: '0px',
          border: '1px solid var(--border)',
          overflow: 'hidden',
          minHeight: '150px',
          display: 'flex',
          alignItems: 'center',
          padding: '1.75rem 2rem',
          color: '#ffffff',
          backgroundImage: `
            linear-gradient(90deg, #101c38 0%, #1C2C60 55%, rgba(28, 44, 96, 0.85) 75%, rgba(28, 44, 96, 0.45) 100%),
            url('/banner_plant_bg.jpg')
          `,
          backgroundSize: 'cover',
          backgroundPosition: 'center right',
          backgroundColor: '#1C2C60'
        }}
      >
        <div style={{ maxWidth: '600px', zIndex: 1, display: 'flex', flexDirection: 'column', gap: '0.5rem' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.75rem', fontWeight: 600, color: '#C68A4C', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            <Coffee size={15} />
            <span>{activeLocationDisplayName}</span>
          </div>

          <h2 style={{ fontSize: '1.75rem', fontWeight: 700, margin: 0, letterSpacing: '-0.02em', color: '#ffffff', lineHeight: 1.15 }}>
            A smooth shift starts here.
          </h2>

          <p style={{ margin: 0, fontSize: '0.875rem', color: 'rgba(255, 255, 255, 0.85)', fontWeight: 400 }}>
            See what's waiting, what's ready, and what needs restocking.
          </p>

          <div style={{ marginTop: '0.5rem' }}>
            <button
              onClick={onNavigateToOrders}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                backgroundColor: '#ffffff',
                color: '#1C2C60',
                border: '1px solid #ffffff',
                borderRadius: '0px',
                padding: '8px 16px',
                fontSize: '0.8125rem',
                fontWeight: 600,
                cursor: 'pointer'
              }}
            >
              <span>View order queue</span>
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* 4 Metric Cards (Theme rrm-card style: 0px border-radius, crisp borders) */}
      <div className="stats-grid">
        {/* Metric 1: Open orders */}
        <div className="rrm-card kpi-card-hover kpi-card-primary" style={{ borderRadius: '0px', minHeight: '120px' }}>
          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Open orders</span>
              <div className="kpi-icon-box" style={{
                width: '32px',
                height: '32px',
                borderRadius: '0px',
                backgroundColor: 'rgba(28, 44, 96, 0.08)',
                color: '#1C2C60',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <ClipboardList size={16} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1 }}>
                {openOrdersCount}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '6px' }}>
                1 new in queue
              </div>
            </div>
          </div>
        </div>

        {/* Metric 2: Ready for pickup */}
        <div className="rrm-card kpi-card-hover kpi-card-emerald" style={{ borderRadius: '0px', minHeight: '120px' }}>
          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Ready for pickup</span>
              <div className="kpi-icon-box" style={{
                width: '32px',
                height: '32px',
                borderRadius: '0px',
                backgroundColor: 'rgba(16, 185, 129, 0.1)',
                color: '#10b981',
                border: '1px solid rgba(16, 185, 129, 0.25)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <CheckCircle size={16} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1 }}>
                {readyForPickupCount}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '6px' }}>
                Awaiting handoff
              </div>
            </div>
          </div>
        </div>

        {/* Metric 3: Low stock */}
        <div className="rrm-card kpi-card-hover kpi-card-gold" style={{ borderRadius: '0px', minHeight: '120px' }}>
          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Low stock</span>
              <div className="kpi-icon-box" style={{
                width: '32px',
                height: '32px',
                borderRadius: '0px',
                backgroundColor: 'rgba(198, 138, 76, 0.15)',
                color: '#C68A4C',
                border: '1px solid rgba(198, 138, 76, 0.3)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <AlertTriangle size={16} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: '1.875rem', fontWeight: 700, color: '#C68A4C', lineHeight: 1 }}>
                {lowStockCount}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '6px' }}>
                Items to restock
              </div>
            </div>
          </div>
        </div>

        {/* Metric 4: Completed sales */}
        <div className="rrm-card kpi-card-hover kpi-card-purple" style={{ borderRadius: '0px', minHeight: '120px' }}>
          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', padding: '1.15rem' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.5rem' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 600, textTransform: 'uppercase', letterSpacing: '0.04em' }}>Completed sales</span>
              <div className="kpi-icon-box" style={{
                width: '32px',
                height: '32px',
                borderRadius: '0px',
                backgroundColor: 'rgba(28, 44, 96, 0.08)',
                color: '#1C2C60',
                border: '1px solid var(--border)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}>
                <Wallet size={16} />
              </div>
            </div>
            <div>
              <div style={{ fontSize: '1.875rem', fontWeight: 700, color: 'var(--foreground)', lineHeight: 1 }}>
                ${completedSalesTotal.toFixed(2)}
              </div>
              <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '6px' }}>
                Completed orders
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Section 2: Order Channels & Payment Mix + Top Selling Items */}
      <div className="two-col-grid">
        {/* Channel & Payment Breakdown */}
        <div className="rrm-card">
          <div className="rrm-card-header" style={{ padding: '1rem 1.25rem' }}>
            <div>
              <h3 className="rrm-card-title uppercase" style={{ fontSize: '0.875rem' }}>Order Channels &amp; Payment Mix</h3>
              <p className="rrm-card-description">Live breakdown across {scopedOrders.length} orders at {activeLocationDisplayName}</p>
            </div>
            <CreditCard size={16} style={{ color: 'var(--muted-foreground)' }} />
          </div>

          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '1.1rem', padding: '1.25rem' }}>
            {channelBreakdown.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', fontSize: '0.8125rem', color: 'var(--muted-foreground)' }}>
                No channel activity recorded yet.
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
                {channelBreakdown.map((ch) => (
                  <div key={ch.name} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem' }}>
                      <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>{ch.name}</span>
                      <span style={{ color: 'var(--muted-foreground)', fontWeight: 600 }}>
                        {ch.count} orders ({ch.pct}%) · <strong style={{ color: 'var(--foreground)' }}>{money.format(ch.revenue)}</strong>
                      </span>
                    </div>
                    <div style={{ height: '6px', backgroundColor: 'var(--muted)', overflow: 'hidden' }}>
                      <div style={{ width: `${ch.pct}%`, height: '100%', backgroundColor: 'var(--primary)' }} />
                    </div>
                  </div>
                ))}
              </div>
            )}

            {paymentMix.length > 0 && (
              <div style={{ borderTop: '1px solid var(--border)', paddingTop: '0.9rem' }}>
                <div style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: '0.6rem' }}>
                  Payment Methods
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem' }}>
                  {paymentMix.map((pm) => (
                    <div
                      key={pm.method}
                      style={{
                        padding: '6px 10px',
                        backgroundColor: 'var(--muted)',
                        border: '1px solid var(--border)',
                        fontSize: '0.75rem',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '8px',
                      }}
                    >
                      <span style={{ fontWeight: 700, color: 'var(--foreground)' }}>{pm.method}</span>
                      <span style={{ color: 'var(--muted-foreground)' }}>{pm.count}</span>
                      <span style={{ fontWeight: 600, color: '#10b981' }}>{money.format(pm.revenue)}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Top Selling Items */}
        <div className="rrm-card">
          <div className="rrm-card-header" style={{ padding: '1rem 1.25rem' }}>
            <div>
              <h3 className="rrm-card-title uppercase" style={{ fontSize: '0.875rem' }}>Top Selling Items</h3>
              <p className="rrm-card-description">Highest demand drinks &amp; bakery items</p>
            </div>
            <TrendingUp size={16} style={{ color: '#10b981' }} />
          </div>

          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.65rem', padding: '1.25rem' }}>
            {topSellingItems.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', fontSize: '0.8125rem', color: 'var(--muted-foreground)' }}>
                No item sales recorded yet.
              </div>
            ) : (
              topSellingItems.map((item, idx) => (
                <div
                  key={item.name}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: '10px',
                    padding: '9px 12px',
                    backgroundColor: 'var(--muted)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 }}>
                    <span
                      style={{
                        width: '24px',
                        height: '24px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        backgroundColor: idx === 0 ? 'var(--primary)' : 'var(--card)',
                        color: idx === 0 ? '#ffffff' : 'var(--foreground)',
                        border: '1px solid var(--border)',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        flexShrink: 0,
                      }}
                    >
                      #{idx + 1}
                    </span>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {item.name}
                      </div>
                      <div style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>
                        {item.quantity} {item.quantity === 1 ? 'unit' : 'units'} sold
                      </div>
                    </div>
                  </div>
                  <strong style={{ fontSize: '0.84rem', color: 'var(--foreground)', whiteSpace: 'nowrap' }}>
                    {money.format(item.revenue)}
                  </strong>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Bottom 2 Columns: Recent Orders Table (left) & Stock Alerts (right) */}
      <div style={{
        display: 'grid',
        gridTemplateColumns: 'minmax(0, 1fr) 340px',
        gap: '1.25rem',
        alignItems: 'start'
      }}>
        {/* Left Column: Recent Orders Card with Table Listing (Theme Styled, 0px border-radius) */}
        <div className="rrm-card" style={{ borderRadius: '0px' }}>
          <div className="rrm-card-header" style={{ padding: '1rem 1.25rem' }}>
            <div>
              <h3 className="rrm-card-title uppercase" style={{ fontSize: '0.875rem' }}>Recent orders</h3>
              <p className="rrm-card-description">Latest orders at {activeLocationDisplayName}</p>
            </div>
            <button
              onClick={onNavigateToOrders}
              className="rrm-btn-outline"
              style={{
                fontSize: '0.75rem',
                padding: '4px 10px',
                borderRadius: '0px'
              }}
            >
              <span>All orders</span>
              <ArrowRight size={13} />
            </button>
          </div>

          {/* Table Listing */}
          <div className="rrm-table-wrapper" style={{ border: 'none', borderRadius: '0px' }}>
            <table className="rrm-table">
              <thead>
                <tr>
                  <th style={{ width: '80px' }}>Order</th>
                  <th>Customer & Item Details</th>
                  <th style={{ width: '120px' }}>Status</th>
                  <th style={{ width: '85px' }}>Total</th>
                  <th style={{ width: '110px', textAlign: 'right' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {scopedOrders.length === 0 ? (
                  <tr>
                    <td colSpan={5} style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--muted-foreground)' }}>
                      No active orders found at {activeLocationDisplayName}.
                    </td>
                  </tr>
                ) : (
                  scopedOrders.slice(0, 5).map((order) => {
                    let badgeClass = 'rrm-badge';
                    let displayStatus = 'Incoming';
                    let nextActionLabel = 'Start';
                    
                    if (order.orderStatus === 'Incoming') {
                      badgeClass = 'rrm-badge rrm-badge-coffee';
                      displayStatus = 'New';
                      nextActionLabel = 'Start';
                    } else if (order.orderStatus === 'Brewing / Prep') {
                      badgeClass = 'rrm-badge rrm-badge-warning';
                      displayStatus = 'Preparing';
                      nextActionLabel = 'Mark ready';
                    } else if (order.orderStatus === 'Ready for Pickup') {
                      badgeClass = 'rrm-badge rrm-badge-valid';
                      displayStatus = 'Ready';
                      nextActionLabel = 'Complete';
                    } else if (order.orderStatus === 'Completed') {
                      badgeClass = 'rrm-badge';
                      displayStatus = 'Completed';
                    } else if (order.orderStatus === 'Cancelled') {
                      badgeClass = 'rrm-badge';
                      displayStatus = 'Cancelled';
                    }

                    const itemsText = order.items.map(i => `${i.quantity} × ${i.name}`).join(' · ');

                    return (
                      <tr key={order.id}>
                        {/* Order Column */}
                        <td>
                          <div style={{ fontWeight: 700, color: '#38bdf8', fontSize: '0.8125rem' }}>{order.orderNumber}</div>
                          <div style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)', marginTop: '2px' }}>
                            {new Date(order.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                          </div>
                        </td>

                        {/* Customer Column */}
                        <td style={{ maxWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 }}>
                            <div style={{
                              width: '30px',
                              height: '30px',
                              borderRadius: '0px',
                              backgroundColor: 'rgba(28, 44, 96, 0.08)',
                              color: '#1C2C60',
                              border: '1px solid var(--border)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              flexShrink: 0,
                              fontWeight: 700,
                              fontSize: '0.75rem'
                            }}>
                              <Coffee size={14} />
                            </div>
                            <div style={{ minWidth: 0, flex: 1 }}>
                              <div style={{ fontWeight: 600, color: 'var(--foreground)', fontSize: '0.8125rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {order.customerName}
                              </div>
                              <div style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)', marginTop: '1px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                                {order.channel} · {itemsText}
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Status Column */}
                        <td>
                          <span className={badgeClass} style={{ borderRadius: '0px' }}>
                            ● {displayStatus}
                          </span>
                        </td>

                        {/* Total Column */}
                        <td style={{ fontWeight: 700, color: 'var(--foreground)' }}>
                          ${order.totalAmount.toFixed(2)}
                        </td>

                        {/* Action Column */}
                        <td style={{ textAlign: 'right' }}>
                          {order.orderStatus !== 'Completed' && order.orderStatus !== 'Cancelled' ? (
                            <button
                              onClick={() => handleNextStatus(order)}
                              className={order.orderStatus === 'Brewing / Prep' ? 'rrm-btn-primary' : 'rrm-btn-outline'}
                              style={{ padding: '4px 12px', fontSize: '0.75rem', borderRadius: '0px' }}
                            >
                              {nextActionLabel}
                            </button>
                          ) : (
                            <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>Done</span>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right Column: Stock Alerts Card (Theme Styled, 0px border-radius) */}
        <div className="rrm-card" style={{ borderRadius: '0px' }}>
          <div className="rrm-card-header" style={{ padding: '1rem 1.25rem' }}>
            <div>
              <h3 className="rrm-card-title uppercase" style={{ fontSize: '0.875rem' }}>Stock alerts</h3>
              <p className="rrm-card-description">Items at or below their threshold</p>
            </div>
            <div style={{
              width: '28px',
              height: '28px',
              borderRadius: '0px',
              backgroundColor: 'rgba(198, 138, 76, 0.15)',
              color: '#C68A4C',
              border: '1px solid rgba(198, 138, 76, 0.3)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0
            }}>
              <AlertTriangle size={15} />
            </div>
          </div>

          <div className="rrm-card-body" style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', padding: '1.25rem' }}>
            {lowStockAlerts.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '1.5rem', color: '#10b981', fontSize: '0.8125rem', fontWeight: 600 }}>
                ✓ All items healthy &amp; well stocked
              </div>
            ) : (
              lowStockAlerts.slice(0, 4).map((item) => (
                <div
                  key={item.id}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 12px',
                    backgroundColor: 'var(--muted)',
                    borderRadius: '0px',
                    border: '1px solid var(--border)'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <div style={{
                      width: '26px',
                      height: '26px',
                      borderRadius: '0px',
                      backgroundColor: 'rgba(198, 138, 76, 0.2)',
                      color: '#C68A4C',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <AlertTriangle size={14} />
                    </div>
                    <div>
                      <div style={{ fontSize: '0.8125rem', fontWeight: 700, color: 'var(--foreground)' }}>{item.name}</div>
                      <div style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>{item.category}</div>
                    </div>
                  </div>

                  <div className="rrm-badge rrm-badge-warning" style={{ borderRadius: '0px' }}>
                    {item.stock} {item.unit}
                  </div>
                </div>
              ))
            )}

            {/* View inventory button */}
            <div style={{ marginTop: '0.75rem' }}>
              <button
                onClick={onNavigateToInventory}
                className="rrm-btn-outline"
                style={{
                  width: '100%',
                  justifyContent: 'center',
                  padding: '8px 14px',
                  fontSize: '0.78rem',
                  borderRadius: '0px'
                }}
              >
                <span>View inventory</span>
                <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      </div>

    </div>
  );
};
