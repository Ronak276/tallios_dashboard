import React, { useMemo, useState, useEffect } from 'react';
import type { AppMenuItem, MenuCustomization, MenuMode } from '../../types';
import {
  ALL_MENU_CATEGORY_LABELS,
  GIFT_AMOUNT_MODIFIER,
  GRIND_MODIFIER,
  MILK_MODIFIER,
  PICKUP_CATEGORIES,
  SHOP_CATEGORIES,
  SIZE_MODIFIER,
} from '../../data/defaultAppMenu';
import {
  Search,
  Plus,
  List,
  Grid,
  MoreVertical,
  RefreshCw,
  Star,
  X,
  Edit3,
  Trash2,
} from '../icons/Icons';

interface AppMenuTabProps {
  menuItems: AppMenuItem[];
  menuTableReady: boolean;
  isLoadingMenu: boolean;
  onCreateMenuItem: (item: AppMenuItem) => Promise<void>;
  onUpdateMenuItem: (item: AppMenuItem) => Promise<void>;
  onDeleteMenuItem: (id: string) => Promise<void>;
  onSeedDefaultMenu: () => Promise<void>;
  onRefreshMenu: () => Promise<void>;
  triggerToast: (msg: string) => void;
}

const money = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

const FALLBACK_MENU_IMG = 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=300&auto=format&fit=crop&q=80';

function slugifyId(name: string): string {
  const base = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${base || 'menu-item'}-${Date.now().toString(36).slice(-4)}`;
}

export const AppMenuTab: React.FC<AppMenuTabProps> = ({
  menuItems,
  menuTableReady,
  isLoadingMenu,
  onCreateMenuItem,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onSeedDefaultMenu,
  onRefreshMenu,
  triggerToast,
}) => {
  const [modeFilter, setModeFilter] = useState<'all' | MenuMode>('all');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [availabilityFilter, setAvailabilityFilter] = useState<'all' | 'available' | 'hidden'>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'table' | 'card'>('table');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Add / Edit Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AppMenuItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('5.00');
  const [formImage, setFormImage] = useState('');
  const [formMode, setFormMode] = useState<MenuMode>('pickup');
  const [formCategory, setFormCategory] = useState<string>('coffee-espresso');
  const [formPopular, setFormPopular] = useState(false);
  const [formAvailable, setFormAvailable] = useState(true);
  const [formModifiers, setFormModifiers] = useState<Record<string, boolean>>({
    size: false,
    milk: false,
    grind: false,
    amount: false,
  });

  useEffect(() => {
    const close = () => setOpenDropdownId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, []);

  const availableCategoriesForFilter = useMemo(() => {
    if (modeFilter === 'pickup') return [...PICKUP_CATEGORIES];
    if (modeFilter === 'shop') return [...SHOP_CATEGORIES];
    return [...PICKUP_CATEGORIES, ...SHOP_CATEGORIES];
  }, [modeFilter]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      const matchMode = modeFilter === 'all' || item.menuMode === modeFilter;
      const matchCat = categoryFilter === 'all' || item.category === categoryFilter;
      const matchAvail =
        availabilityFilter === 'all' ||
        (availabilityFilter === 'available' ? item.isAvailable : !item.isAvailable);
      const matchSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        (ALL_MENU_CATEGORY_LABELS[item.category] || item.category).toLowerCase().includes(q);
      return matchMode && matchCat && matchAvail && matchSearch;
    });
  }, [menuItems, modeFilter, categoryFilter, availabilityFilter, searchQuery]);

  const openAddDrawer = () => {
    setEditingItem(null);
    setFormName('');
    setFormDescription('');
    setFormPrice('6.00');
    setFormImage('https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80');
    setFormMode('pickup');
    setFormCategory('coffee-espresso');
    setFormPopular(false);
    setFormAvailable(true);
    setFormModifiers({ size: true, milk: false, grind: false, amount: false });
    setIsDrawerOpen(true);
  };

  const openEditDrawer = (item: AppMenuItem) => {
    setEditingItem(item);
    setFormName(item.name);
    setFormDescription(item.description || '');
    setFormPrice(item.price.toFixed(2));
    setFormImage(item.image || '');
    setFormMode(item.menuMode);
    setFormCategory(item.category);
    setFormPopular(item.popular);
    setFormAvailable(item.isAvailable);
    const modIds = new Set((item.customizations || []).map((c) => c.id));
    setFormModifiers({
      size: modIds.has('size'),
      milk: modIds.has('milk'),
      grind: modIds.has('grind'),
      amount: modIds.has('amount'),
    });
    setIsDrawerOpen(true);
  };

  const handleModeChangeInForm = (nextMode: MenuMode) => {
    setFormMode(nextMode);
    if (nextMode === 'pickup') {
      if (!PICKUP_CATEGORIES.some((c) => c.id === formCategory)) {
        setFormCategory('coffee-espresso');
      }
      setFormModifiers((prev) => ({ ...prev, grind: false, amount: false }));
    } else {
      if (!SHOP_CATEGORIES.some((c) => c.id === formCategory)) {
        setFormCategory('all-roasts');
      }
      setFormModifiers((prev) => ({ ...prev, size: false, milk: false }));
    }
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = formName.trim();
    if (!cleanName) {
      triggerToast('Item name is required');
      return;
    }
    const parsedPrice = Number.parseFloat(formPrice);
    if (Number.isNaN(parsedPrice) || parsedPrice < 0) {
      triggerToast('Enter a valid price');
      return;
    }

    const customizations: MenuCustomization[] = [];
    if (formModifiers.size) customizations.push(SIZE_MODIFIER);
    if (formModifiers.milk) customizations.push(MILK_MODIFIER);
    if (formModifiers.grind) customizations.push(GRIND_MODIFIER);
    if (formModifiers.amount) customizations.push(GIFT_AMOUNT_MODIFIER);

    setIsSaving(true);
    try {
      if (editingItem) {
        await onUpdateMenuItem({
          ...editingItem,
          name: cleanName,
          description: formDescription.trim(),
          price: Number(parsedPrice.toFixed(2)),
          image: formImage.trim() || 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80',
          menuMode: formMode,
          category: formCategory,
          popular: formPopular,
          isAvailable: formAvailable,
          customizations,
        });
      } else {
        await onCreateMenuItem({
          id: slugifyId(cleanName),
          name: cleanName,
          description: formDescription.trim(),
          price: Number(parsedPrice.toFixed(2)),
          image: formImage.trim() || 'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80',
          menuMode: formMode,
          category: formCategory,
          popular: formPopular,
          isAvailable: formAvailable,
          customizations,
          sortOrder: menuItems.length + 1,
        });
      }
      setIsDrawerOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const pickupCount = menuItems.filter((i) => i.menuMode === 'pickup').length;
  const shopCount = menuItems.filter((i) => i.menuMode === 'shop').length;
  const availableCount = menuItems.filter((i) => i.isAvailable).length;
  const bestSellerCount = menuItems.filter((i) => i.popular).length;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '0.875rem', width: '100%' }}>
      {/* Notice if Supabase menu_items table is not created yet */}
      {!menuTableReady && (
        <div
          style={{
            padding: '0.75rem 1rem',
            backgroundColor: '#FFFBEB',
            border: '1px solid #FDE68A',
            color: '#92400E',
            fontSize: '0.8125rem',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '1rem',
            flexWrap: 'wrap',
          }}
        >
          <span>
            <strong>Database Setup Needed:</strong> Run <code>supabase_menu_items.sql</code> in your Supabase SQL Editor to enable live saving &amp; app sync. Showing your 36 default app menu items safely in the meantime.
          </span>
          <button
            type="button"
            onClick={onRefreshMenu}
            className="rrm-btn-outline"
            style={{ padding: '4px 10px', fontSize: '0.75rem', backgroundColor: '#FFFFFF' }}
          >
            <RefreshCw size={12} /> Recheck DB
          </button>
        </div>
      )}

      {/* Compact KPI Row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
          gap: '0.75rem',
        }}
      >
        <div className="rrm-card kpi-card-hover kpi-card-blue" style={{ borderRadius: '0px' }}>
          <div className="rrm-card-body" style={{ padding: '0.65rem 0.85rem', minHeight: '68px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Total Menu Items
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1 }}>{menuItems.length}</span>
              <span style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>{pickupCount} pickup · {shopCount} shop</span>
            </div>
          </div>
        </div>

        <div className="rrm-card kpi-card-hover kpi-card-green" style={{ borderRadius: '0px' }}>
          <div className="rrm-card-body" style={{ padding: '0.65rem 0.85rem', minHeight: '68px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Live on App
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1, color: '#10b981' }}>{availableCount}</span>
              <span style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>Available to order</span>
            </div>
          </div>
        </div>

        <div className="rrm-card kpi-card-hover kpi-card-amber" style={{ borderRadius: '0px' }}>
          <div className="rrm-card-body" style={{ padding: '0.65rem 0.85rem', minHeight: '68px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Best Sellers
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1, color: '#D97706' }}>{bestSellerCount}</span>
              <span style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>Recommended carousel</span>
            </div>
          </div>
        </div>

        <div className="rrm-card kpi-card-hover kpi-card-purple" style={{ borderRadius: '0px' }}>
          <div className="rrm-card-body" style={{ padding: '0.65rem 0.85rem', minHeight: '68px', display: 'flex', flexDirection: 'column', justifyContent: 'space-between' }}>
            <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted-foreground)', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
              Hidden / Sold Out
            </span>
            <div style={{ display: 'flex', alignItems: 'baseline', gap: '8px' }}>
              <span style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1 }}>{menuItems.length - availableCount}</span>
              <span style={{ fontSize: '0.6875rem', color: 'var(--muted-foreground)' }}>Paused from app</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Action Toolbar */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.5rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
          {/* Search */}
          <div style={{ position: 'relative', width: '250px' }}>
            <Search size={14} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)' }} />
            <input
              type="text"
              placeholder="Search item name, description..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="rrm-input"
              style={{ width: '100%', paddingLeft: '32px', height: '34px', fontSize: '0.78rem', backgroundColor: 'var(--card)' }}
            />
          </div>

          {/* Mode Filter */}
          <select
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value as 'all' | MenuMode);
              setCategoryFilter('all');
            }}
            className="rrm-input"
            style={{ height: '34px', fontSize: '0.78rem', fontWeight: 600, backgroundColor: 'var(--card)', cursor: 'pointer' }}
          >
            <option value="all">All Sections</option>
            <option value="pickup">Order Pickup</option>
            <option value="shop">Shop Coffee Beans</option>
          </select>

          {/* Category Filter */}
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rrm-input"
            style={{ height: '34px', fontSize: '0.78rem', fontWeight: 600, backgroundColor: 'var(--card)', cursor: 'pointer', minWidth: '170px' }}
          >
            <option value="all">All Categories</option>
            {availableCategoriesForFilter.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          {/* Availability Filter */}
          <select
            value={availabilityFilter}
            onChange={(e) => setAvailabilityFilter(e.target.value as 'all' | 'available' | 'hidden')}
            className="rrm-input"
            style={{ height: '34px', fontSize: '0.78rem', fontWeight: 600, backgroundColor: 'var(--card)', cursor: 'pointer' }}
          >
            <option value="all">All Status</option>
            <option value="available">Available</option>
            <option value="hidden">Hidden / Sold Out</option>
          </select>
        </div>

        {/* Right Controls */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
          {menuTableReady && menuItems.length === 0 && (
            <button
              type="button"
              onClick={onSeedDefaultMenu}
              className="rrm-btn-outline"
              style={{ height: '34px', padding: '0 12px', fontSize: '0.78rem', fontWeight: 600 }}
            >
              Import Default App Menu (36)
            </button>
          )}

          <div style={{ display: 'inline-flex', border: '1px solid var(--border)', backgroundColor: 'var(--card)', height: '34px' }}>
            <button
              type="button"
              onClick={() => setViewMode('table')}
              style={{
                width: '32px',
                border: 'none',
                background: viewMode === 'table' ? 'var(--primary)' : 'transparent',
                color: viewMode === 'table' ? '#ffffff' : 'var(--muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Table View"
            >
              <List size={14} />
            </button>
            <button
              type="button"
              onClick={() => setViewMode('card')}
              style={{
                width: '32px',
                border: 'none',
                borderLeft: '1px solid var(--border)',
                background: viewMode === 'card' ? 'var(--primary)' : 'transparent',
                color: viewMode === 'card' ? '#ffffff' : 'var(--muted-foreground)',
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
              title="Card View"
            >
              <Grid size={14} />
            </button>
          </div>

          <button
            type="button"
            onClick={openAddDrawer}
            className="rrm-btn-primary"
            style={{ height: '34px', padding: '0 12px', fontSize: '0.78rem', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
          >
            <Plus size={14} /> Add Menu Item
          </button>
        </div>
      </div>

      {/* Table / Card Container */}
      <div className="rrm-card" style={{ borderRadius: '0px' }}>
        <div className="rrm-card-header" style={{ padding: '0.75rem 1rem' }}>
          <div>
            <h3 className="rrm-card-title" style={{ fontSize: '0.875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.03em' }}>
              Customer App Menu Catalog
            </h3>
            <p className="rrm-card-description" style={{ fontSize: '0.75rem' }}>
              Live menu items displayed in the Tallio&apos;s customer app (changes sync in real time)
            </p>
          </div>
          <span style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', fontWeight: 600 }}>
            {isLoadingMenu ? 'Syncing...' : `Showing ${filteredItems.length} of ${menuItems.length} items`}
          </span>
        </div>

        {viewMode === 'table' ? (
          <div className="rrm-table-wrapper" style={{ border: 'none' }}>
            <table className="rrm-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '240px' }}>Item</th>
                  <th style={{ width: '115px' }}>Section</th>
                  <th style={{ width: '175px' }}>Category</th>
                  <th style={{ width: '85px', textAlign: 'right' }}>Price</th>
                  <th style={{ width: '140px' }}>Customizations</th>
                  <th style={{ width: '115px', textAlign: 'center' }}>Featured</th>
                  <th style={{ width: '110px', textAlign: 'center' }}>Status</th>
                  <th style={{ width: '56px', textAlign: 'center' }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {filteredItems.length === 0 ? (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--muted-foreground)' }}>
                      No menu items match your current filters.
                    </td>
                  </tr>
                ) : (
                  filteredItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <img
                            src={item.image || FALLBACK_MENU_IMG}
                            alt={item.name}
                            onError={(e) => {
                              if (e.currentTarget.src !== FALLBACK_MENU_IMG) {
                                e.currentTarget.src = FALLBACK_MENU_IMG;
                              }
                            }}
                            style={{
                              width: '34px',
                              height: '34px',
                              objectFit: 'cover',
                              border: '1px solid var(--border)',
                              flexShrink: 0,
                              backgroundColor: 'var(--muted)',
                            }}
                          />
                          <div style={{ minWidth: 0 }}>
                            <div style={{ fontWeight: 600, fontSize: '0.8125rem', color: 'var(--foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '250px' }}>
                              {item.name}
                            </div>
                            <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '260px' }} title={item.description}>
                              {item.description || 'No description'}
                            </div>
                          </div>
                        </div>
                      </td>

                      <td style={{ whiteSpace: 'nowrap' }}>
                        <span
                          style={{
                            fontSize: '0.6875rem',
                            fontWeight: 600,
                            padding: '2px 7px',
                            border: '1px solid var(--border)',
                            backgroundColor: item.menuMode === 'pickup' ? 'rgba(28, 44, 96, 0.06)' : 'rgba(198, 138, 76, 0.12)',
                            color: item.menuMode === 'pickup' ? '#1C2C60' : '#92400E',
                          }}
                        >
                          {item.menuMode === 'pickup' ? 'Order Pickup' : 'Shop Beans'}
                        </span>
                      </td>

                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.75rem', color: 'var(--foreground)' }}>
                        {ALL_MENU_CATEGORY_LABELS[item.category] || item.category}
                      </td>

                      <td style={{ textAlign: 'right', fontWeight: 700, fontSize: '0.8125rem', whiteSpace: 'nowrap' }}>
                        {money.format(item.price)}
                      </td>

                      <td style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)', whiteSpace: 'nowrap' }}>
                        {item.customizations && item.customizations.length > 0
                          ? item.customizations.map((c) => c.label.replace('Choice of ', '')).join(', ')
                          : 'Standard'}
                      </td>

                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => onUpdateMenuItem({ ...item, popular: !item.popular })}
                          style={{
                            padding: '2px 8px',
                            fontSize: '0.6875rem',
                            fontWeight: 600,
                            border: item.popular ? '1px solid #FDE68A' : '1px solid var(--border)',
                            backgroundColor: item.popular ? '#FEF3C7' : 'transparent',
                            color: item.popular ? '#92400E' : 'var(--muted-foreground)',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                          }}
                          title="Toggle Best Seller"
                        >
                          <Star size={11} />
                          {item.popular ? 'Best Seller' : 'Regular'}
                        </button>
                      </td>

                      <td style={{ textAlign: 'center', whiteSpace: 'nowrap' }}>
                        <button
                          type="button"
                          onClick={() => onUpdateMenuItem({ ...item, isAvailable: !item.isAvailable })}
                          className={item.isAvailable ? 'rrm-badge rrm-badge-valid' : 'rrm-badge rrm-badge-expired'}
                          style={{ cursor: 'pointer', border: 'none' }}
                          title="Click to toggle visibility in Customer App"
                        >
                          {item.isAvailable ? '● Available' : '○ Hidden'}
                        </button>
                      </td>

                      <td style={{ textAlign: 'center', position: 'relative' }}>
                        <div style={{ display: 'inline-block', position: 'relative' }}>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setOpenDropdownId(openDropdownId === item.id ? null : item.id);
                            }}
                            className="rrm-btn-outline"
                            style={{ padding: '4px 6px' }}
                            title="Actions"
                          >
                            <MoreVertical size={14} />
                          </button>

                          {openDropdownId === item.id && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              style={{
                                position: 'absolute',
                                right: 0,
                                top: '100%',
                                zIndex: 50,
                                backgroundColor: 'var(--card)',
                                border: '1px solid var(--border)',
                                minWidth: '160px',
                                boxShadow: '0 6px 18px rgba(0,0,0,0.1)',
                                padding: '4px 0',
                                display: 'flex',
                                flexDirection: 'column',
                                textAlign: 'left',
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  openEditDrawer(item);
                                }}
                                style={{
                                  padding: '7px 12px',
                                  fontSize: '0.75rem',
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: 'var(--foreground)',
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  textAlign: 'left',
                                }}
                              >
                                <Edit3 size={13} style={{ color: '#2563EB' }} />
                                <span>Edit Item</span>
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  onUpdateMenuItem({ ...item, isAvailable: !item.isAvailable });
                                }}
                                style={{
                                  padding: '7px 12px',
                                  fontSize: '0.75rem',
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: 'var(--foreground)',
                                  textAlign: 'left',
                                }}
                              >
                                {item.isAvailable ? 'Mark Sold Out / Hide' : 'Mark Available'}
                              </button>

                              <div style={{ height: '1px', backgroundColor: 'var(--border)', margin: '3px 0' }} />

                              <button
                                type="button"
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  if (confirm(`Delete "${item.name}" from the app menu?`)) {
                                    onDeleteMenuItem(item.id);
                                  }
                                }}
                                style={{
                                  padding: '7px 12px',
                                  fontSize: '0.75rem',
                                  background: 'none',
                                  border: 'none',
                                  cursor: 'pointer',
                                  color: '#ef4444',
                                  fontWeight: 600,
                                  display: 'flex',
                                  alignItems: 'center',
                                  gap: '8px',
                                  textAlign: 'left',
                                }}
                              >
                                <Trash2 size={13} />
                                <span>Delete Item</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cards-three-grid" style={{ padding: '1rem' }}>
            {filteredItems.map((item) => (
              <div key={item.id} className="rrm-card" style={{ border: '1px solid var(--border)', borderRadius: '0px' }}>
                <div style={{ display: 'flex', gap: '10px', padding: '0.75rem', borderBottom: '1px solid var(--border)' }}>
                  <img
                    src={item.image || FALLBACK_MENU_IMG}
                    alt={item.name}
                    onError={(e) => {
                      if (e.currentTarget.src !== FALLBACK_MENU_IMG) {
                        e.currentTarget.src = FALLBACK_MENU_IMG;
                      }
                    }}
                    style={{ width: '52px', height: '52px', objectFit: 'cover', border: '1px solid var(--border)', flexShrink: 0 }}
                  />
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '6px' }}>
                      <h4 style={{ fontSize: '0.85rem', fontWeight: 700, margin: 0 }}>{item.name}</h4>
                      <span style={{ fontWeight: 700, fontSize: '0.85rem', color: '#1C2C60' }}>{money.format(item.price)}</span>
                    </div>
                    <div style={{ fontSize: '0.7rem', color: 'var(--muted-foreground)', marginTop: '2px' }}>
                      {ALL_MENU_CATEGORY_LABELS[item.category] || item.category}
                    </div>
                  </div>
                </div>
                <div style={{ padding: '0.65rem 0.75rem', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                  {item.description || 'No description'}
                </div>
                <div style={{ padding: '0.5rem 0.75rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '6px' }}>
                  <span className={item.isAvailable ? 'rrm-badge rrm-badge-valid' : 'rrm-badge rrm-badge-expired'}>
                    {item.isAvailable ? 'Available' : 'Hidden'}
                  </span>
                  <div style={{ display: 'flex', gap: '6px' }}>
                    <button type="button" onClick={() => openEditDrawer(item)} className="rrm-btn-outline" style={{ padding: '3px 8px', fontSize: '0.7rem' }}>
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (confirm(`Delete "${item.name}"?`)) onDeleteMenuItem(item.id);
                      }}
                      className="rrm-btn-outline"
                      style={{ padding: '3px 8px', fontSize: '0.7rem', color: '#ef4444', borderColor: '#ef4444' }}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add / Edit Menu Item Sliding Drawer */}
      {isDrawerOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(2px)',
            zIndex: 1300,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={() => setIsDrawerOpen(false)}
        >
          <form
            onSubmit={handleSaveForm}
            onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(100vw, 480px)',
              height: '100vh',
              backgroundColor: 'var(--card)',
              borderLeft: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '-10px 0 30px rgba(0,0,0,0.2)',
            }}
          >
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                  APP MENU CATALOG
                </span>
                <h3 style={{ fontSize: '1.1rem', fontWeight: 700, margin: '2px 0 0 0' }}>
                  {editingItem ? `Edit: ${editingItem.name}` : 'Add New Menu Item'}
                </h3>
              </div>
              <button type="button" onClick={() => setIsDrawerOpen(false)} className="rrm-btn-outline" style={{ padding: '6px' }}>
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '0.9rem' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                  Item Name *
                </label>
                <input
                  type="text"
                  required
                  value={formName}
                  onChange={(e) => setFormName(e.target.value)}
                  placeholder="e.g. Paramaribo Spice Latte"
                  className="rrm-input"
                  style={{ width: '100%' }}
                />
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                    App Section *
                  </label>
                  <select
                    value={formMode}
                    onChange={(e) => handleModeChangeInForm(e.target.value as MenuMode)}
                    className="rrm-input"
                    style={{ width: '100%' }}
                  >
                    <option value="pickup">Order Pickup</option>
                    <option value="shop">Shop Coffee Beans</option>
                  </select>
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                    Price (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    required
                    value={formPrice}
                    onChange={(e) => setFormPrice(e.target.value)}
                    className="rrm-input"
                    style={{ width: '100%' }}
                  />
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                  Category *
                </label>
                <select
                  value={formCategory}
                  onChange={(e) => setFormCategory(e.target.value)}
                  className="rrm-input"
                  style={{ width: '100%' }}
                >
                  {(formMode === 'pickup' ? PICKUP_CATEGORIES : SHOP_CATEGORIES).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                  Description
                </label>
                <textarea
                  rows={3}
                  value={formDescription}
                  onChange={(e) => setFormDescription(e.target.value)}
                  placeholder="Short description shown on the app menu..."
                  className="rrm-input"
                  style={{ width: '100%', padding: '8px', resize: 'vertical' }}
                />
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                  Image URL
                </label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={formImage}
                    onChange={(e) => setFormImage(e.target.value)}
                    placeholder="https://..."
                    className="rrm-input"
                    style={{ flex: 1 }}
                  />
                  {formImage && (
                    <img
                      src={formImage}
                      alt="Preview"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_MENU_IMG) {
                          e.currentTarget.src = FALLBACK_MENU_IMG;
                        }
                      }}
                      style={{ width: '36px', height: '36px', objectFit: 'cover', border: '1px solid var(--border)' }}
                    />
                  )}
                </div>
              </div>

              <div style={{ padding: '0.75rem', border: '1px solid var(--border)', backgroundColor: 'var(--muted)' }}>
                <span style={{ display: 'block', fontSize: '0.72rem', fontWeight: 700, textTransform: 'uppercase', marginBottom: '8px' }}>
                  Customization Options
                </span>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', fontSize: '0.78rem' }}>
                  {formMode === 'pickup' ? (
                    <>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formModifiers.size}
                          onChange={(e) => setFormModifiers((p) => ({ ...p, size: e.target.checked }))}
                        />
                        Cup Size (12oz / 16oz)
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formModifiers.milk}
                          onChange={(e) => setFormModifiers((p) => ({ ...p, milk: e.target.checked }))}
                        />
                        Choice of Milk
                      </label>
                    </>
                  ) : (
                    <>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formModifiers.grind}
                          onChange={(e) => setFormModifiers((p) => ({ ...p, grind: e.target.checked }))}
                        />
                        Grind Type
                      </label>
                      <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer' }}>
                        <input
                          type="checkbox"
                          checked={formModifiers.amount}
                          onChange={(e) => setFormModifiers((p) => ({ ...p, amount: e.target.checked }))}
                        />
                        Gift Card Value
                      </label>
                    </>
                  )}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '1.25rem', fontSize: '0.8125rem' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 500 }}>
                  <input type="checkbox" checked={formPopular} onChange={(e) => setFormPopular(e.target.checked)} />
                  Best Seller (Recommended)
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: '6px', cursor: 'pointer', fontWeight: 500 }}>
                  <input type="checkbox" checked={formAvailable} onChange={(e) => setFormAvailable(e.target.checked)} />
                  Available in App
                </label>
              </div>
            </div>

            <div style={{ padding: '0.85rem 1.25rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '8px' }}>
              <button type="button" onClick={() => setIsDrawerOpen(false)} className="rrm-btn-outline" style={{ padding: '7px 14px' }}>
                Cancel
              </button>
              <button type="submit" disabled={isSaving} className="rrm-btn-primary" style={{ padding: '7px 18px' }}>
                {isSaving ? 'Saving...' : editingItem ? 'Save Changes' : 'Add to App Menu'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
