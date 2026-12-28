import React, { useMemo, useState, useEffect } from 'react';
import type { AppMenuItem, MenuCategory, MenuCustomization, MenuMode } from '../../types';
import {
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
  menuCategories?: MenuCategory[];
  categoriesTableReady?: boolean;
  isAdmin?: boolean;
  onCreateCategory?: (cat: MenuCategory) => Promise<void>;
  onUpdateCategory?: (cat: MenuCategory) => Promise<void>;
  onDeleteCategory?: (id: string) => Promise<void>;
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
  menuCategories = [],
  categoriesTableReady = true,
  isAdmin = true,
  onCreateCategory = async () => {},
  onUpdateCategory = async () => {},
  onDeleteCategory = async () => {},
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

  // Delete Confirmation Modal State
  const [itemToDelete, setItemToDelete] = useState<AppMenuItem | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);

  // Manage Categories Modal State
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatMode, setNewCatMode] = useState<MenuMode>('pickup');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatMode, setEditingCatMode] = useState<MenuMode>('pickup');
  const [isSavingCat, setIsSavingCat] = useState(false);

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

  const effectiveCategories = useMemo<MenuCategory[]>(() => {
    if (menuCategories.length > 0) return menuCategories;
    return [
      ...PICKUP_CATEGORIES.map((c, idx) => ({ id: c.id, name: c.name, menuMode: 'pickup' as const, sortOrder: idx + 1 })),
      ...SHOP_CATEGORIES.map((c, idx) => ({ id: c.id, name: c.name, menuMode: 'shop' as const, sortOrder: PICKUP_CATEGORIES.length + idx + 1 })),
    ];
  }, [menuCategories]);

  const pickupCategories = useMemo(
    () => effectiveCategories.filter((c) => c.menuMode === 'pickup'),
    [effectiveCategories]
  );

  const shopCategories = useMemo(
    () => effectiveCategories.filter((c) => c.menuMode === 'shop'),
    [effectiveCategories]
  );

  const categoryLabelMap = useMemo(() => {
    const map: Record<string, string> = {};
    for (const c of effectiveCategories) {
      map[c.id] = c.name;
    }
    return map;
  }, [effectiveCategories]);

  const availableCategoriesForFilter = useMemo(() => {
    if (modeFilter === 'pickup') return pickupCategories;
    if (modeFilter === 'shop') return shopCategories;
    return effectiveCategories;
  }, [modeFilter, pickupCategories, shopCategories, effectiveCategories]);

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
        (categoryLabelMap[item.category] || item.category).toLowerCase().includes(q);
      return matchMode && matchCat && matchAvail && matchSearch;
    });
  }, [menuItems, modeFilter, categoryFilter, availabilityFilter, searchQuery, categoryLabelMap]);

  const openAddDrawer = () => {
    setEditingItem(null);
    setFormName('');
    setFormDescription('');
    setFormPrice('6.00');
    setFormImage('https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80');
    setFormMode('pickup');
    setFormCategory(pickupCategories[0]?.id || 'coffee-espresso');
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
      if (!pickupCategories.some((c) => c.id === formCategory)) {
        setFormCategory(pickupCategories[0]?.id || 'coffee-espresso');
      }
      setFormModifiers((prev) => ({ ...prev, grind: false, amount: false }));
    } else {
      if (!shopCategories.some((c) => c.id === formCategory)) {
        setFormCategory(shopCategories[0]?.id || 'all-roasts');
      }
      setFormModifiers((prev) => ({ ...prev, size: false, milk: false }));
    }
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newCatName.trim();
    if (!clean) {
      triggerToast('Category name is required');
      return;
    }
    const baseId = clean
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'category';
    const id = effectiveCategories.some((c) => c.id === baseId)
      ? `${baseId}-${Date.now().toString(36).slice(-4)}`
      : baseId;
    setIsSavingCat(true);
    try {
      await onCreateCategory({
        id,
        name: clean,
        menuMode: newCatMode,
        sortOrder: effectiveCategories.length + 1,
      });
      setNewCatName('');
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleSaveCategoryRename = async (cat: MenuCategory) => {
    const clean = editingCatName.trim();
    if (!clean) {
      triggerToast('Category name cannot be empty');
      return;
    }
    setIsSavingCat(true);
    try {
      await onUpdateCategory({ ...cat, name: clean, menuMode: editingCatMode });
      setEditingCatId(null);
      setEditingCatName('');
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleRemoveCategory = async (cat: MenuCategory) => {
    const assignedCount = menuItems.filter((m) => m.category === cat.id).length;
    if (assignedCount > 0) {
      triggerToast(`Cannot delete "${cat.name}" — ${assignedCount} item(s) still use it`);
      return;
    }
    setIsSavingCat(true);
    try {
      await onDeleteCategory(cat.id);
      if (categoryFilter === cat.id) setCategoryFilter('all');
    } finally {
      setIsSavingCat(false);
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

          {isAdmin && (
            <button
              type="button"
              onClick={() => setIsCatModalOpen(true)}
              className="rrm-btn-outline"
              style={{ height: '34px', padding: '0 12px', fontSize: '0.78rem', fontWeight: 600 }}
            >
              Manage Categories
            </button>
          )}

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
                        {categoryLabelMap[item.category] || item.category}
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
                                  setItemToDelete(item);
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
                      {categoryLabelMap[item.category] || item.category}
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
                        setItemToDelete(item);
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
                  {(formMode === 'pickup' ? pickupCategories : shopCategories).map((cat) => (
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
      {/* Delete Item Confirmation Modal */}
      {itemToDelete && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            zIndex: 1150,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => !isDeletingItem && setItemToDelete(null)}
        >
          <div
            style={{
              width: '350px',
              maxWidth: '100%',
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              boxShadow: '0 16px 24px -6px rgba(0, 0, 0, 0.2)',
              display: 'flex',
              flexDirection: 'column',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '0.75rem 1rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '7px', color: '#DC2626' }}>
                <Trash2 size={15} />
                <h3 style={{ fontSize: '0.875rem', fontWeight: 700, margin: 0, color: 'var(--foreground)' }}>
                  Delete Menu Item
                </h3>
              </div>
              <button
                type="button"
                disabled={isDeletingItem}
                onClick={() => setItemToDelete(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '0.85rem 1rem', fontSize: '0.8rem', color: 'var(--foreground)', lineHeight: 1.45 }}>
              Delete <strong>&ldquo;{itemToDelete.name}&rdquo;</strong> from the app menu? This cannot be undone.
            </div>

            <div style={{ padding: '0.65rem 1rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '8px', backgroundColor: 'var(--muted)' }}>
              <button
                type="button"
                disabled={isDeletingItem}
                onClick={() => setItemToDelete(null)}
                className="rrm-btn-outline"
                style={{ height: '30px', padding: '0 12px', fontSize: '0.75rem', fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isDeletingItem}
                onClick={async () => {
                  setIsDeletingItem(true);
                  try {
                    await onDeleteMenuItem(itemToDelete.id);
                    setItemToDelete(null);
                  } finally {
                    setIsDeletingItem(false);
                  }
                }}
                style={{
                  height: '30px',
                  padding: '0 14px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  backgroundColor: '#DC2626',
                  color: '#ffffff',
                  border: 'none',
                  cursor: isDeletingItem ? 'not-allowed' : 'pointer',
                  opacity: isDeletingItem ? 0.7 : 1,
                }}
              >
                {isDeletingItem ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manage Categories Modal */}
      {isCatModalOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.5)',
            zIndex: 1100,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => setIsCatModalOpen(false)}
        >
          <div
            style={{
              width: '560px',
              maxWidth: '100%',
              maxHeight: '85vh',
              backgroundColor: 'var(--card)',
              border: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0 }}>Manage Menu Categories</h3>
                <p style={{ fontSize: '0.75rem', color: 'var(--muted-foreground)', margin: '2px 0 0 0' }}>
                  Global categories shared across all locations
                </p>
              </div>
              <button type="button" onClick={() => setIsCatModalOpen(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                <X size={18} />
              </button>
            </div>

            {!categoriesTableReady && (
              <div style={{ padding: '0.65rem 1.25rem', backgroundColor: '#FEF3C7', color: '#92400E', fontSize: '0.75rem', borderBottom: '1px solid #FDE68A' }}>
                Note: Run the <code>menu_categories</code> SQL migration in Supabase to persist category changes.
              </div>
            )}

            <form onSubmit={handleAddCategory} style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', gap: '8px', alignItems: 'center' }}>
              <input
                type="text"
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                placeholder="New category name (e.g. Seasonal Drinks)"
                className="rrm-input"
                style={{ flex: 1, height: '34px' }}
              />
              <select
                value={newCatMode}
                onChange={(e) => setNewCatMode(e.target.value as MenuMode)}
                className="rrm-input"
                style={{ height: '34px', fontSize: '0.78rem', fontWeight: 600 }}
              >
                <option value="pickup">Pickup</option>
                <option value="shop">Shop</option>
              </select>
              <button type="submit" disabled={isSavingCat} className="rrm-btn-primary" style={{ height: '34px', padding: '0 14px', fontSize: '0.78rem' }}>
                Add
              </button>
            </form>

            <div style={{ padding: '0.75rem 1.25rem', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '6px' }}>
              {effectiveCategories.map((cat) => {
                const count = menuItems.filter((m) => m.category === cat.id).length;
                const isEditingThis = editingCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '8px',
                      padding: '8px 10px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--background)',
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0 }}>
                      {isEditingThis ? (
                        <>
                          <input
                            type="text"
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="rrm-input"
                            style={{ flex: 1, height: '30px', fontSize: '0.8rem' }}
                            autoFocus
                          />
                          <select
                            value={editingCatMode}
                            onChange={(e) => setEditingCatMode(e.target.value as MenuMode)}
                            className="rrm-input"
                            style={{ height: '30px', fontSize: '0.75rem', fontWeight: 600 }}
                          >
                            <option value="pickup">Pickup</option>
                            <option value="shop">Shop</option>
                          </select>
                        </>
                      ) : (
                        <>
                          <span style={{ fontSize: '0.82rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                            {cat.name}
                          </span>
                          <span
                            style={{
                              fontSize: '0.68rem',
                              fontWeight: 700,
                              textTransform: 'uppercase',
                              padding: '2px 6px',
                              backgroundColor: cat.menuMode === 'pickup' ? '#EFF6FF' : '#F3E8FF',
                              color: cat.menuMode === 'pickup' ? '#1D4ED8' : '#7E22CE',
                            }}
                          >
                            {cat.menuMode}
                          </span>
                          <span style={{ fontSize: '0.72rem', color: 'var(--muted-foreground)' }}>
                            ({count} items)
                          </span>
                        </>
                      )}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                      {isEditingThis ? (
                        <>
                          <button
                            type="button"
                            disabled={isSavingCat}
                            onClick={() => handleSaveCategoryRename(cat)}
                            className="rrm-btn-primary"
                            style={{ height: '28px', padding: '0 10px', fontSize: '0.72rem' }}
                          >
                            Save
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(null);
                              setEditingCatName('');
                            }}
                            className="rrm-btn-outline"
                            style={{ height: '28px', padding: '0 8px', fontSize: '0.72rem' }}
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                              setEditingCatMode(cat.menuMode);
                            }}
                            className="rrm-btn-outline"
                            style={{ height: '28px', padding: '0 8px', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.72rem' }}
                            title="Rename Category"
                          >
                            <Edit3 size={12} /> Edit
                          </button>
                          <button
                            type="button"
                            disabled={isSavingCat}
                            onClick={() => handleRemoveCategory(cat)}
                            className="rrm-btn-outline"
                            style={{ height: '28px', padding: '0 8px', display: 'inline-flex', alignItems: 'center', color: '#DC2626', borderColor: '#FECACA', fontSize: '0.72rem' }}
                            title={count > 0 ? 'Remove items from this category first' : 'Delete Category'}
                          >
                            <Trash2 size={12} />
                          </button>
                        </>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
