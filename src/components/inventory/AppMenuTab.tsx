import React, { useMemo, useState, useEffect, useRef } from 'react';
import type { AppMenuItem, LocationId, LocationInfo, MenuCategory, MenuCustomization, MenuMode } from '../../types';
import { supabase } from '../../lib/supabase';
import { getLocationName, resolveLocationId } from '../../lib/locationUtils';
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
  Eye,
  ChevronLeft,
  ChevronRight,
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
  assignedLocation?: string;
  locations?: LocationInfo[];
  selectedLocation?: LocationId | 'all';
  onLocationChange?: (loc: LocationId | 'all') => void;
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
  onCreateMenuItem,
  onUpdateMenuItem,
  onDeleteMenuItem,
  onSeedDefaultMenu,
  onRefreshMenu,
  menuCategories = [],
  categoriesTableReady = true,
  isAdmin = true,
  assignedLocation,
  locations = [],
  selectedLocation = 'all',
  onLocationChange,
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
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  // Add / Edit Drawer State
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<AppMenuItem | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isUploadingImage, setIsUploadingImage] = useState(false);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [pendingImagePreview, setPendingImagePreview] = useState<string>('');
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);
  const [formErrors, setFormErrors] = useState<{
    name?: string;
    mode?: string;
    category?: string;
    location?: string;
    price?: string;
    description?: string;
    image?: string;
  }>({});
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // View Details Modal State
  const [viewingItem, setViewingItem] = useState<AppMenuItem | null>(null);

  // Delete Confirmation Modal State
  const [itemToDelete, setItemToDelete] = useState<AppMenuItem | null>(null);
  const [isDeletingItem, setIsDeletingItem] = useState(false);
  const [catToDelete, setCatToDelete] = useState<MenuCategory | null>(null);

  // Manage Categories Modal State
  const [isCatModalOpen, setIsCatModalOpen] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatMode, setNewCatMode] = useState<MenuMode>('pickup');
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState('');
  const [editingCatMode, setEditingCatMode] = useState<MenuMode>('pickup');
  const [catSearch, setCatSearch] = useState('');
  const [newCatError, setNewCatError] = useState<string | null>(null);
  const [editCatError, setEditCatError] = useState<string | null>(null);
  const [isSavingCat, setIsSavingCat] = useState(false);

  // Form fields
  const [formName, setFormName] = useState('');
  const [formDescription, setFormDescription] = useState('');
  const [formPrice, setFormPrice] = useState('5.00');
  const [formImage, setFormImage] = useState('');
  const [formMode, setFormMode] = useState<'' | MenuMode>('');
  const [formCategory, setFormCategory] = useState<string>('');
  const [formLocationId, setFormLocationId] = useState<string>('');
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

  const resolvedStaffLoc = useMemo(
    () => resolveLocationId(assignedLocation, locations),
    [assignedLocation, locations]
  );

  const effectiveLocation = !isAdmin && resolvedStaffLoc !== 'all' ? resolvedStaffLoc : selectedLocation;

  const locationScopedItems = useMemo(() => {
    if (effectiveLocation === 'all') return menuItems;
    return menuItems.filter((item) => (item.locationId || 'loc-main') === effectiveLocation);
  }, [menuItems, effectiveLocation]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return locationScopedItems.filter((item) => {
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
  }, [locationScopedItems, modeFilter, categoryFilter, availabilityFilter, searchQuery, categoryLabelMap]);

  const totalPages = Math.max(1, Math.ceil(filteredItems.length / itemsPerPage));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedItems = useMemo(() => {
    const start = (safePage - 1) * itemsPerPage;
    return filteredItems.slice(start, start + itemsPerPage);
  }, [filteredItems, safePage]);

  const openAddDrawer = () => {
    setEditingItem(null);
    setFormName('');
    setFormDescription('');
    setFormPrice('');
    setFormImage('');
    setFormMode('');
    setFormCategory('');
    setFormLocationId(
      !isAdmin && resolvedStaffLoc !== 'all'
        ? resolvedStaffLoc
        : effectiveLocation !== 'all'
          ? effectiveLocation
          : ''
    );
    setFormPopular(false);
    setFormAvailable(true);
    setFormModifiers({ size: false, milk: false, grind: false, amount: false });
    setPendingImageFile(null);
    setPendingImagePreview('');
    setFormErrors({});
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
    setFormLocationId(item.locationId || 'loc-main');
    setFormPopular(item.popular);
    setFormAvailable(item.isAvailable);
    const modIds = new Set((item.customizations || []).map((c) => c.id));
    setFormModifiers({
      size: modIds.has('size'),
      milk: modIds.has('milk'),
      grind: modIds.has('grind'),
      amount: modIds.has('amount'),
    });
    setPendingImageFile(null);
    setPendingImagePreview('');
    setFormErrors({});
    setIsDrawerOpen(true);
  };

  const handleModeChangeInForm = (nextMode: '' | MenuMode) => {
    setFormMode(nextMode);
    if (formErrors.mode) setFormErrors((p) => ({ ...p, mode: undefined }));
    if (nextMode === 'pickup') {
      if (!pickupCategories.some((c) => c.id === formCategory)) {
        setFormCategory('');
      }
      setFormModifiers((prev) => ({ ...prev, grind: false, amount: false }));
    } else if (nextMode === 'shop') {
      if (!shopCategories.some((c) => c.id === formCategory)) {
        setFormCategory('');
      }
      setFormModifiers((prev) => ({ ...prev, size: false, milk: false }));
    } else {
      setFormCategory('');
    }
  };

  const validateCategoryName = (rawName: string, mode: MenuMode, excludeId?: string): string | null => {
    const clean = rawName.trim();
    if (!clean) return 'Category name is required.';
    if (clean.length < 2) return 'Category name must be at least 2 characters.';
    if (clean.length > 40) return 'Category name must be 40 characters or less.';
    if (/[0-9]/.test(clean)) return 'Category name cannot contain numbers.';
    if (!/^[A-Za-z\s'&-]+$/.test(clean) || !/[A-Za-z]/.test(clean)) {
      return "Only letters, spaces, (&, ', -) are allowed in category name.";
    }
    const isDuplicate = effectiveCategories.some(
      (c) =>
        c.id !== excludeId &&
        c.menuMode === mode &&
        c.name.trim().toLowerCase() === clean.toLowerCase()
    );
    if (isDuplicate) {
      return `A "${mode}" category named "${clean}" already exists.`;
    }
    return null;
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const validationError = validateCategoryName(newCatName, newCatMode);
    if (validationError) {
      setNewCatError(validationError);
      return;
    }
    setNewCatError(null);
    const clean = newCatName.trim();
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

  const closeCategoryModal = () => {
    setIsCatModalOpen(false);
    setEditingCatId(null);
    setEditingCatName('');
    setNewCatName('');
    setNewCatError(null);
    setEditCatError(null);
    setCatSearch('');
  };

  const handleSaveCategoryRename = async (cat: MenuCategory) => {
    const validationError = validateCategoryName(editingCatName, editingCatMode, cat.id);
    if (validationError) {
      setEditCatError(validationError);
      return;
    }
    setEditCatError(null);
    const clean = editingCatName.trim();
    setIsSavingCat(true);
    try {
      await onUpdateCategory({ ...cat, name: clean, menuMode: editingCatMode });
      setEditingCatId(null);
      setEditingCatName('');
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleRequestRemoveCategory = (cat: MenuCategory) => {
    const assignedCount = menuItems.filter((m) => m.category === cat.id).length;
    if (assignedCount > 0) {
      triggerToast(`Cannot delete "${cat.name}" — ${assignedCount} item(s) still use it`);
      return;
    }
    setCatToDelete(cat);
  };

  const handleConfirmRemoveCategory = async () => {
    if (!catToDelete) return;
    setIsSavingCat(true);
    try {
      await onDeleteCategory(catToDelete.id);
      if (categoryFilter === catToDelete.id) setCategoryFilter('all');
      setCatToDelete(null);
    } finally {
      setIsSavingCat(false);
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const allowedTypes = ['image/png', 'image/jpeg', 'image/webp'];
    if (!allowedTypes.includes(file.type)) {
      setFormErrors((prev) => ({ ...prev, image: 'Only PNG, JPG, or WEBP images are allowed.' }));
      return;
    }
    if (file.size > 2 * 1024 * 1024) {
      setFormErrors((prev) => ({ ...prev, image: 'Image size must be 2MB or less.' }));
      return;
    }

    if (pendingImagePreview) {
      URL.revokeObjectURL(pendingImagePreview);
    }
    const localPreview = URL.createObjectURL(file);
    setPendingImageFile(file);
    setPendingImagePreview(localPreview);
    setFormImage(file.name);
    setFormErrors((prev) => ({ ...prev, image: undefined }));
  };

  const handleSaveForm = async (e: React.FormEvent) => {
    e.preventDefault();
    const nextErrors: {
      name?: string;
      mode?: string;
      category?: string;
      location?: string;
      price?: string;
      description?: string;
      image?: string;
    } = {};
    const cleanName = formName.trim();
    const targetLocationId = !isAdmin && resolvedStaffLoc !== 'all' ? resolvedStaffLoc : formLocationId;

    if (!cleanName) {
      nextErrors.name = 'Item name is required.';
    } else if (cleanName.length < 2) {
      nextErrors.name = 'Item name must be at least 2 characters.';
    } else if (cleanName.length > 60) {
      nextErrors.name = 'Item name must be 60 characters or less.';
    } else if (!/[A-Za-z]/.test(cleanName) || !/^[A-Za-z0-9\s'&().,-]+$/.test(cleanName)) {
      nextErrors.name = 'Use valid letters/numbers without special symbols.';
    } else if (formMode && formCategory && targetLocationId) {
      const isDuplicate = menuItems.some(
        (m) =>
          m.id !== editingItem?.id &&
          (m.locationId || 'loc-main') === targetLocationId &&
          m.menuMode === formMode &&
          m.category === formCategory &&
          m.name.trim().toLowerCase() === cleanName.toLowerCase()
      );
      if (isDuplicate) {
        nextErrors.name = `An item named "${cleanName}" already exists in this category for this location.`;
      }
    }

    if (!formMode) {
      nextErrors.mode = 'Please select an app section.';
    }
    if (!formCategory) {
      nextErrors.category = 'Please select a category.';
    }
    if (!targetLocationId) {
      nextErrors.location = 'Please select a location.';
    }

    const parsedPrice = Number.parseFloat(formPrice);
    if (Number.isNaN(parsedPrice) || parsedPrice <= 0) {
      nextErrors.price = 'Price must be greater than $0.00.';
    } else if (parsedPrice > 9999) {
      nextErrors.price = 'Price cannot exceed $9,999.00.';
    }

    if (formDescription.trim().length > 150) {
      nextErrors.description = 'Description must be 150 characters or less.';
    }

    const cleanImage = formImage.trim();
    if (!pendingImageFile && cleanImage && !/^https?:\/\/.+/i.test(cleanImage)) {
      nextErrors.image = 'Enter a valid http(s) image URL or upload an image.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setFormErrors(nextErrors);
      return;
    }
    setFormErrors({});

    const customizations: MenuCustomization[] = [];
    if (formModifiers.size) customizations.push(SIZE_MODIFIER);
    if (formModifiers.milk) customizations.push(MILK_MODIFIER);
    if (formModifiers.grind) customizations.push(GRIND_MODIFIER);
    if (formModifiers.amount) customizations.push(GIFT_AMOUNT_MODIFIER);

    setIsSaving(true);
    try {
      let finalImageUrl = cleanImage;

      if (pendingImageFile) {
        setIsUploadingImage(true);
        try {
          const ext = pendingImageFile.name.split('.').pop()?.toLowerCase() || 'jpg';
          const filePath = `${slugifyId(cleanName)}-${Date.now()}.${ext}`;
          const { error: uploadError } = await supabase.storage
            .from('menu-images')
            .upload(filePath, pendingImageFile, { upsert: true, contentType: pendingImageFile.type });

          if (uploadError) {
            setFormErrors((prev) => ({ ...prev, image: `Upload failed: ${uploadError.message}` }));
            return;
          }

          const { data } = supabase.storage.from('menu-images').getPublicUrl(filePath);
          finalImageUrl = data?.publicUrl || '';
        } finally {
          setIsUploadingImage(false);
        }
      }

      const resolvedImage =
        finalImageUrl ||
        'https://images.unsplash.com/photo-1514432324607-a09d9b4aefdd?w=600&auto=format&fit=crop&q=80';

      const resolvedMode: MenuMode = formMode === 'shop' ? 'shop' : 'pickup';

      if (editingItem) {
        await onUpdateMenuItem({
          ...editingItem,
          name: cleanName,
          description: formDescription.trim(),
          price: Number(parsedPrice.toFixed(2)),
          image: resolvedImage,
          menuMode: resolvedMode,
          category: formCategory,
          locationId: targetLocationId,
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
          image: resolvedImage,
          menuMode: resolvedMode,
          category: formCategory,
          locationId: targetLocationId,
          popular: formPopular,
          isAvailable: formAvailable,
          customizations,
          sortOrder: menuItems.length + 1,
        });
      }
      if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
      setPendingImageFile(null);
      setPendingImagePreview('');
      setIsDrawerOpen(false);
    } finally {
      setIsSaving(false);
    }
  };

  const renderItemActions = (item: AppMenuItem) => (
    <div style={{ display: 'inline-block', position: 'relative' }} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setOpenDropdownId(openDropdownId === item.id ? null : item.id);
        }}
        style={{
          background: 'none',
          border: 'none',
          padding: '4px 6px',
          cursor: 'pointer',
          color: 'var(--muted-foreground)',
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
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
              setViewingItem(item);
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
            <Eye size={13} style={{ color: '#0F766E' }} />
            <span>View Details</span>
          </button>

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
  );

  const pickupCount = locationScopedItems.filter((i) => i.menuMode === 'pickup').length;
  const shopCount = locationScopedItems.filter((i) => i.menuMode === 'shop').length;
  const availableCount = locationScopedItems.filter((i) => i.isAvailable).length;
  const bestSellerCount = locationScopedItems.filter((i) => i.popular).length;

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
              <span style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1 }}>{locationScopedItems.length}</span>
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
              <span style={{ fontSize: '1.5rem', fontWeight: 700, lineHeight: 1 }}>{locationScopedItems.length - availableCount}</span>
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
              onChange={(e) => {
                setSearchQuery(e.target.value);
                setCurrentPage(1);
              }}
              className="rrm-input"
              style={{
                width: '100%',
                paddingLeft: '32px',
                paddingRight: searchQuery ? '28px' : '10px',
                height: '34px',
                fontSize: '0.78rem',
                backgroundColor: 'var(--card)',
              }}
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setCurrentPage(1);
                }}
                aria-label="Clear item search"
                style={{
                  position: 'absolute',
                  right: '7px',
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  padding: '2px',
                  cursor: 'pointer',
                  color: 'var(--muted-foreground)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}
              >
                <X size={14} />
              </button>
            )}
          </div>

          {/* Location Filter (Admin) or Assigned Location Badge (Staff) */}
          {isAdmin && onLocationChange ? (
            <select
              value={effectiveLocation}
              onChange={(e) => {
                onLocationChange(e.target.value as LocationId | 'all');
                setCurrentPage(1);
              }}
              className="rrm-input"
              style={{ height: '34px', fontSize: '0.78rem', fontWeight: 600, backgroundColor: 'var(--card)', minWidth: '165px' }}
            >
              <option value="all">All Locations</option>
              {locations.map((loc) => (
                <option key={loc.id} value={loc.id}>
                  {loc.name}
                </option>
              ))}
            </select>
          ) : (
            <span
              style={{
                height: '34px',
                padding: '0 10px',
                fontSize: '0.76rem',
                fontWeight: 600,
                border: '1px solid var(--border)',
                backgroundColor: 'var(--muted)',
                color: 'var(--foreground)',
                display: 'inline-flex',
                alignItems: 'center',
              }}
            >
              {getLocationName(effectiveLocation, locations)}
            </span>
          )}

          {/* Mode Filter */}
          <select
            value={modeFilter}
            onChange={(e) => {
              setModeFilter(e.target.value as 'all' | MenuMode);
              setCategoryFilter('all');
              setCurrentPage(1);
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
            onChange={(e) => {
              setCategoryFilter(e.target.value);
              setCurrentPage(1);
            }}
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
            onChange={(e) => {
              setAvailabilityFilter(e.target.value as 'all' | 'available' | 'hidden');
              setCurrentPage(1);
            }}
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
        {viewMode === 'table' ? (
          <div className="rrm-table-wrapper" style={{ border: 'none' }}>
            <table className="rrm-table">
              <thead>
                <tr>
                  <th style={{ minWidth: '240px' }}>Item</th>
                  <th style={{ width: '115px' }}>Section</th>
                  <th style={{ width: '165px' }}>Category</th>
                  <th style={{ width: '165px' }}>Location</th>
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
                    <td colSpan={9} style={{ textAlign: 'center', padding: '2.5rem 1rem', color: 'var(--muted-foreground)' }}>
                      No menu items match your current filters.
                    </td>
                  </tr>
                ) : (
                  paginatedItems.map((item) => (
                    <tr
                      key={item.id}
                      onClick={() => setViewingItem(item)}
                      style={{ cursor: 'pointer' }}
                    >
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

                      <td style={{ whiteSpace: 'nowrap', fontSize: '0.74rem', color: 'var(--muted-foreground)' }}>
                        {getLocationName(item.locationId || 'loc-main', locations)}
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateMenuItem({ ...item, popular: !item.popular });
                          }}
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
                          onClick={(e) => {
                            e.stopPropagation();
                            onUpdateMenuItem({ ...item, isAvailable: !item.isAvailable });
                          }}
                          className={item.isAvailable ? 'rrm-badge rrm-badge-valid' : 'rrm-badge rrm-badge-expired'}
                          style={{ cursor: 'pointer', border: 'none' }}
                          title="Click to toggle visibility in Customer App"
                        >
                          {item.isAvailable ? '● Available' : '○ Hidden'}
                        </button>
                      </td>

                      <td
                        style={{ textAlign: 'center', position: 'relative' }}
                        onClick={(e) => e.stopPropagation()}
                      >
                        {renderItemActions(item)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="cards-three-grid" style={{ padding: '1rem' }}>
            {paginatedItems.map((item) => (
              <div
                key={item.id}
                onClick={() => setViewingItem(item)}
                className="rrm-card"
                style={{ border: '1px solid var(--border)', borderRadius: '0px', cursor: 'pointer' }}
              >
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
                      {categoryLabelMap[item.category] || item.category} &bull; {getLocationName(item.locationId || 'loc-main', locations)}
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
                  {renderItemActions(item)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Global Pagination Footer (20 lines per page matching Orders & Users modules) */}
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
              {filteredItems.length === 0 ? 0 : (safePage - 1) * itemsPerPage + 1}
            </span>{' '}
            to{' '}
            <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
              {Math.min(safePage * itemsPerPage, filteredItems.length)}
            </span>{' '}
            of{' '}
            <span style={{ fontWeight: 600, color: 'var(--foreground)' }}>
              {filteredItems.length}
            </span>{' '}
            items
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: '1px solid var(--border)',
                backgroundColor: '#FFFFFF',
                color: safePage <= 1 ? 'var(--muted-foreground)' : '#1C2C60',
                cursor: safePage <= 1 ? 'not-allowed' : 'pointer',
                borderRadius: '0px',
                opacity: safePage <= 1 ? 0.45 : 1,
              }}
            >
              <ChevronLeft size={14} />
              <span>Prev</span>
            </button>

            <span style={{ padding: '0 10px', fontWeight: 700, color: '#1C2C60' }}>
              Page {safePage} of {totalPages}
            </span>

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((prev) => Math.min(prev + 1, totalPages))}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                fontSize: '0.75rem',
                fontWeight: 600,
                border: '1px solid var(--border)',
                backgroundColor: '#FFFFFF',
                color: safePage >= totalPages ? 'var(--muted-foreground)' : '#1C2C60',
                cursor: safePage >= totalPages ? 'not-allowed' : 'pointer',
                borderRadius: '0px',
                opacity: safePage >= totalPages ? 0.45 : 1,
              }}
            >
              <span>Next</span>
              <ChevronRight size={14} />
            </button>
          </div>
        </div>
      </div>

      {/* Add / Edit Menu Item Sliding Drawer */}
      {isDrawerOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 1300,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={() => setIsDrawerOpen(false)}
        >
          <form
            onSubmit={handleSaveForm}
            noValidate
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
                  value={formName}
                  maxLength={65}
                  onChange={(e) => {
                    setFormName(e.target.value);
                    if (formErrors.name) setFormErrors((p) => ({ ...p, name: undefined }));
                  }}
                  placeholder="e.g. Paramaribo Spice Latte"
                  className="rrm-input"
                  style={{ width: '100%', borderColor: formErrors.name ? '#DC2626' : undefined }}
                />
                {formErrors.name && (
                  <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                    {formErrors.name}
                  </span>
                )}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.75rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                    App Section *
                  </label>
                  <select
                    value={formMode}
                    onChange={(e) => handleModeChangeInForm(e.target.value as '' | MenuMode)}
                    className="rrm-input"
                    style={{ width: '100%', borderColor: formErrors.mode ? '#DC2626' : undefined }}
                  >
                    <option value="">Select section...</option>
                    <option value="pickup">Order Pickup</option>
                    <option value="shop">Shop Coffee Beans</option>
                  </select>
                  {formErrors.mode && (
                    <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                      {formErrors.mode}
                    </span>
                  )}
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                    Price (USD) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    placeholder="e.g. 6.00"
                    value={formPrice}
                    onChange={(e) => {
                      setFormPrice(e.target.value);
                      if (formErrors.price) setFormErrors((p) => ({ ...p, price: undefined }));
                    }}
                    className="rrm-input"
                    style={{ width: '100%', borderColor: formErrors.price ? '#DC2626' : undefined }}
                  />
                  {formErrors.price && (
                    <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                      {formErrors.price}
                    </span>
                  )}
                </div>
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                  Category *
                </label>
                <select
                  value={formCategory}
                  disabled={!formMode}
                  onChange={(e) => {
                    setFormCategory(e.target.value);
                    if (formErrors.category) setFormErrors((p) => ({ ...p, category: undefined }));
                  }}
                  className="rrm-input"
                  style={{
                    width: '100%',
                    borderColor: formErrors.category ? '#DC2626' : undefined,
                    opacity: !formMode ? 0.65 : 1,
                    cursor: !formMode ? 'not-allowed' : 'pointer',
                  }}
                >
                  <option value="">{formMode ? 'Select category...' : 'Select app section first...'}</option>
                  {(formMode === 'pickup' ? pickupCategories : formMode === 'shop' ? shopCategories : []).map((cat) => (
                    <option key={cat.id} value={cat.id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                {formErrors.category && (
                  <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                    {formErrors.category}
                  </span>
                )}
              </div>

              <div>
                <label style={{ display: 'block', fontSize: '0.75rem', fontWeight: 600, marginBottom: '4px' }}>
                  Location *
                </label>
                {isAdmin ? (
                  <>
                    <select
                      value={formLocationId}
                      onChange={(e) => {
                        setFormLocationId(e.target.value);
                        if (formErrors.location) setFormErrors((p) => ({ ...p, location: undefined }));
                      }}
                      className="rrm-input"
                      style={{ width: '100%', borderColor: formErrors.location ? '#DC2626' : undefined }}
                    >
                      <option value="">Select location...</option>
                      {locations.map((loc) => (
                        <option key={loc.id} value={loc.id}>
                          {loc.name}
                        </option>
                      ))}
                    </select>
                    {formErrors.location && (
                      <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                        {formErrors.location}
                      </span>
                    )}
                  </>
                ) : (
                  <input
                    type="text"
                    readOnly
                    value={getLocationName(resolvedStaffLoc, locations)}
                    className="rrm-input"
                    style={{ width: '100%', backgroundColor: 'var(--muted)', color: 'var(--muted-foreground)', cursor: 'not-allowed' }}
                  />
                )}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    Description
                  </label>
                  <span style={{ fontSize: '0.7rem', color: formDescription.trim().length > 150 ? '#DC2626' : 'var(--muted-foreground)' }}>
                    {formDescription.trim().length}/150
                  </span>
                </div>
                <textarea
                  rows={3}
                  maxLength={160}
                  value={formDescription}
                  onChange={(e) => {
                    setFormDescription(e.target.value);
                    if (formErrors.description) setFormErrors((p) => ({ ...p, description: undefined }));
                  }}
                  placeholder="Short description shown on the app menu..."
                  className="rrm-input"
                  style={{
                    width: '100%',
                    padding: '8px',
                    resize: 'vertical',
                    borderColor: formErrors.description ? '#DC2626' : undefined,
                  }}
                />
                {formErrors.description && (
                  <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                    {formErrors.description}
                  </span>
                )}
              </div>

              <div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
                  <label style={{ fontSize: '0.75rem', fontWeight: 600 }}>
                    Item Image (Upload or URL)
                  </label>
                  <button
                    type="button"
                    disabled={isUploadingImage}
                    onClick={() => fileInputRef.current?.click()}
                    className="rrm-btn-outline"
                    style={{ height: '26px', padding: '0 10px', fontSize: '0.72rem', fontWeight: 600 }}
                  >
                    {isUploadingImage ? 'Uploading...' : 'Upload Image'}
                  </button>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={handleImageUpload}
                    style={{ display: 'none' }}
                  />
                </div>
                <input
                  type="text"
                  value={formImage}
                  onChange={(e) => {
                    setFormImage(e.target.value);
                    if (pendingImageFile) {
                      if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
                      setPendingImageFile(null);
                      setPendingImagePreview('');
                    }
                    if (formErrors.image) setFormErrors((p) => ({ ...p, image: undefined }));
                  }}
                  placeholder="https://... or upload from device"
                  className="rrm-input"
                  style={{ width: '100%', borderColor: formErrors.image ? '#DC2626' : undefined }}
                />
                {(pendingImagePreview || formImage) && (
                  <div
                    style={{
                      position: 'relative',
                      marginTop: '8px',
                      border: '1px solid var(--border)',
                      backgroundColor: 'var(--muted)',
                      width: '100%',
                      height: '140px',
                      overflow: 'hidden',
                    }}
                  >
                    <img
                      src={pendingImagePreview || formImage}
                      alt="Preview"
                      onClick={() => setLightboxImage(pendingImagePreview || formImage)}
                      title="Click to view full image"
                      onError={(e) => {
                        if (e.currentTarget.src !== FALLBACK_MENU_IMG) {
                          e.currentTarget.src = FALLBACK_MENU_IMG;
                        }
                      }}
                      style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block', cursor: 'zoom-in' }}
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingImagePreview) URL.revokeObjectURL(pendingImagePreview);
                        setPendingImageFile(null);
                        setPendingImagePreview('');
                        setFormImage('');
                        setFormErrors((p) => ({ ...p, image: undefined }));
                      }}
                      aria-label="Remove image"
                      title="Remove image"
                      style={{
                        position: 'absolute',
                        top: '6px',
                        right: '6px',
                        width: '24px',
                        height: '24px',
                        backgroundColor: 'rgba(15, 23, 42, 0.75)',
                        color: '#ffffff',
                        border: 'none',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={14} />
                    </button>
                  </div>
                )}
                {formErrors.image && (
                  <span style={{ display: 'block', fontSize: '0.72rem', color: '#DC2626', fontWeight: 600, marginTop: '4px' }}>
                    {formErrors.image}
                  </span>
                )}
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
      {/* View Menu Item Details Sliding Drawer */}
      {viewingItem && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.45)',
            zIndex: 1300,
            display: 'flex',
            justifyContent: 'flex-end',
          }}
          onClick={() => setViewingItem(null)}
        >
          <div
            style={{
              width: 'min(100vw, 480px)',
              height: '100vh',
              backgroundColor: 'var(--card)',
              borderLeft: '1px solid var(--border)',
              display: 'flex',
              flexDirection: 'column',
              boxShadow: '-10px 0 30px rgba(0,0,0,0.2)',
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ padding: '1rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <span style={{ fontSize: '0.6875rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.05em', color: 'var(--muted-foreground)' }}>
                  APP MENU CATALOG
                </span>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, margin: '2px 0 0 0', display: 'flex', alignItems: 'center', gap: '7px' }}>
                  <Eye size={16} style={{ color: '#0F766E' }} />
                  Menu Item Details
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}
              >
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '1.25rem', overflowY: 'auto', flex: 1, display: 'flex', flexDirection: 'column', gap: '1.15rem' }}>
              <div style={{ display: 'flex', gap: '14px', alignItems: 'flex-start' }}>
                <img
                  src={viewingItem.image || FALLBACK_MENU_IMG}
                  alt={viewingItem.name}
                  onError={(e) => {
                    if (e.currentTarget.src !== FALLBACK_MENU_IMG) {
                      e.currentTarget.src = FALLBACK_MENU_IMG;
                    }
                  }}
                  style={{ width: '88px', height: '88px', objectFit: 'cover', border: '1px solid var(--border)', flexShrink: 0 }}
                />
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: '8px' }}>
                    <h4 style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>{viewingItem.name}</h4>
                    <span style={{ fontSize: '1rem', fontWeight: 800, color: '#1C2C60', whiteSpace: 'nowrap' }}>
                      {money.format(viewingItem.price)}
                    </span>
                  </div>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        backgroundColor: viewingItem.menuMode === 'pickup' ? 'rgba(28, 44, 96, 0.08)' : 'rgba(198, 138, 76, 0.14)',
                        color: viewingItem.menuMode === 'pickup' ? '#1C2C60' : '#92400E',
                      }}
                    >
                      {viewingItem.menuMode === 'pickup' ? 'Order Pickup' : 'Shop Beans'}
                    </span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '2px 8px', border: '1px solid var(--border)', backgroundColor: 'var(--background)' }}>
                      {categoryLabelMap[viewingItem.category] || viewingItem.category}
                    </span>
                    <span style={{ fontSize: '0.7rem', fontWeight: 600, padding: '2px 8px', border: '1px solid var(--border)', backgroundColor: 'var(--muted)', color: 'var(--foreground)' }}>
                      {getLocationName(viewingItem.locationId || 'loc-main', locations)}
                    </span>
                    <span className={viewingItem.isAvailable ? 'rrm-badge rrm-badge-valid' : 'rrm-badge rrm-badge-expired'}>
                      {viewingItem.isAvailable ? 'Available' : 'Hidden'}
                    </span>
                    {viewingItem.popular && (
                      <span style={{ fontSize: '0.7rem', fontWeight: 700, padding: '2px 8px', backgroundColor: '#FEF3C7', color: '#92400E' }}>
                        Best Seller
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: '4px' }}>
                  Description
                </div>
                <p style={{ margin: 0, fontSize: '0.82rem', color: 'var(--foreground)', lineHeight: 1.5 }}>
                  {viewingItem.description || 'No description provided.'}
                </p>
              </div>

              <div>
                <div style={{ fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', color: 'var(--muted-foreground)', marginBottom: '6px' }}>
                  Customizations ({viewingItem.customizations?.length || 0})
                </div>
                {viewingItem.customizations && viewingItem.customizations.length > 0 ? (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    {viewingItem.customizations.map((cust) => (
                      <div key={cust.id} style={{ padding: '8px 10px', border: '1px solid var(--border)', backgroundColor: 'var(--background)' }}>
                        <div style={{ fontSize: '0.76rem', fontWeight: 700, marginBottom: '4px' }}>
                          {cust.label} {cust.required ? '(Required)' : '(Optional)'}
                        </div>
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px' }}>
                          {cust.options.map((opt) => (
                            <span
                              key={opt.id}
                              style={{ fontSize: '0.72rem', padding: '2px 7px', border: '1px solid var(--border)', backgroundColor: 'var(--card)' }}
                            >
                              {opt.name} {opt.price > 0 ? `(+${money.format(opt.price)})` : ''}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <div style={{ fontSize: '0.78rem', color: 'var(--muted-foreground)' }}>
                    Standard item (no customizations).
                  </div>
                )}
              </div>
            </div>

            <div style={{ padding: '0.75rem 1.25rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', backgroundColor: 'var(--muted)' }}>
              <button
                type="button"
                onClick={() => setViewingItem(null)}
                className="rrm-btn-outline"
                style={{ height: '32px', padding: '0 14px', fontSize: '0.76rem', fontWeight: 600 }}
              >
                Close
              </button>
            </div>
          </div>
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
          onClick={closeCategoryModal}
        >
          <div
            style={{
              width: '780px',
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
            <div style={{ padding: '0.85rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <div>
                <h3 style={{ fontSize: '0.95rem', fontWeight: 700, margin: 0 }}>
                  Manage Menu Categories ({effectiveCategories.length})
                </h3>
                <p style={{ fontSize: '0.73rem', color: 'var(--muted-foreground)', margin: '2px 0 0 0' }}>
                  Global categories shared across all locations
                </p>
              </div>
              <button type="button" onClick={closeCategoryModal} style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}>
                <X size={18} />
              </button>
            </div>

            {!categoriesTableReady && (
              <div style={{ padding: '0.6rem 1.25rem', backgroundColor: '#FEF3C7', color: '#92400E', fontSize: '0.75rem', borderBottom: '1px solid #FDE68A' }}>
                Note: Run the <code>menu_categories</code> SQL migration in Supabase to persist category changes.
              </div>
            )}

            <div style={{ padding: '0.75rem 1.25rem', borderBottom: '1px solid var(--border)', display: 'flex', flexDirection: 'column', gap: '6px', backgroundColor: 'var(--muted)' }}>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
                <form onSubmit={handleAddCategory} style={{ display: 'flex', gap: '6px', alignItems: 'center', flex: '1 1 360px' }}>
                  <input
                    type="text"
                    value={newCatName}
                    onChange={(e) => {
                      setNewCatName(e.target.value);
                      if (newCatError) setNewCatError(null);
                    }}
                    placeholder="New category name (e.g. Seasonal Drinks)"
                    maxLength={45}
                    className="rrm-input"
                    style={{
                      flex: 1,
                      height: '32px',
                      fontSize: '0.78rem',
                      borderColor: newCatError ? '#DC2626' : undefined,
                    }}
                  />
                  <select
                    value={newCatMode}
                    onChange={(e) => {
                      setNewCatMode(e.target.value as MenuMode);
                      if (newCatError) setNewCatError(null);
                    }}
                    className="rrm-input"
                    style={{ height: '32px', fontSize: '0.76rem', fontWeight: 600 }}
                  >
                    <option value="pickup">Pickup</option>
                    <option value="shop">Shop</option>
                  </select>
                  <button type="submit" disabled={isSavingCat} className="rrm-btn-primary" style={{ height: '32px', padding: '0 14px', fontSize: '0.76rem' }}>
                    + Add
                  </button>
                </form>

                <div style={{ position: 'relative', flex: '0 1 210px', minWidth: '170px' }}>
                  <Search size={13} style={{ position: 'absolute', left: '9px', top: '50%', transform: 'translateY(-50%)', color: 'var(--muted-foreground)' }} />
                  <input
                    type="text"
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="Search categories..."
                    className="rrm-input"
                    style={{ width: '100%', height: '32px', paddingLeft: '28px', paddingRight: catSearch ? '26px' : '8px', fontSize: '0.76rem' }}
                  />
                  {catSearch && (
                    <button
                      type="button"
                      onClick={() => setCatSearch('')}
                      aria-label="Clear category search"
                      style={{
                        position: 'absolute',
                        right: '6px',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        padding: '2px',
                        cursor: 'pointer',
                        color: 'var(--muted-foreground)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <X size={13} />
                    </button>
                  )}
                </div>
              </div>
              {newCatError && (
                <span style={{ fontSize: '0.73rem', color: '#DC2626', fontWeight: 600 }}>
                  {newCatError}
                </span>
              )}
            </div>

            <div
              style={{
                padding: '0.85rem 1.25rem',
                overflowY: 'auto',
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(320px, 1fr))',
                gap: '1rem',
                alignItems: 'start',
              }}
            >
              {(['pickup', 'shop'] as const).map((modeKey) => {
                const q = catSearch.trim().toLowerCase();
                const list = effectiveCategories.filter(
                  (c) => c.menuMode === modeKey && (!q || c.name.toLowerCase().includes(q))
                );
                return (
                  <div key={modeKey} style={{ border: '1px solid var(--border)', backgroundColor: 'var(--background)' }}>
                    <div
                      style={{
                        padding: '0.5rem 0.75rem',
                        borderBottom: '1px solid var(--border)',
                        backgroundColor: 'var(--muted)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                      }}
                    >
                      <span style={{ fontSize: '0.74rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.04em', color: modeKey === 'pickup' ? '#1D4ED8' : '#7E22CE' }}>
                        {modeKey === 'pickup' ? 'Pickup Categories' : 'Shop Categories'}
                      </span>
                      <span style={{ fontSize: '0.7rem', fontWeight: 600, color: 'var(--muted-foreground)' }}>
                        {list.length}
                      </span>
                    </div>

                    <div style={{ padding: '0.5rem', display: 'flex', flexDirection: 'column', gap: '6px', maxHeight: '46vh', overflowY: 'auto' }}>
                      {list.length === 0 ? (
                        <div style={{ padding: '1rem', textAlign: 'center', fontSize: '0.75rem', color: 'var(--muted-foreground)' }}>
                          No {modeKey} categories match.
                        </div>
                      ) : (
                        list.map((cat) => {
                          const count = menuItems.filter((m) => m.category === cat.id).length;
                          const isEditingThis = editingCatId === cat.id;
                          return (
                            <div
                              key={cat.id}
                              style={{
                                display: 'flex',
                                flexDirection: isEditingThis ? 'column' : 'row',
                                alignItems: isEditingThis ? 'stretch' : 'center',
                                justifyContent: 'space-between',
                                gap: isEditingThis ? '6px' : '6px',
                                padding: isEditingThis ? '8px' : '6px 8px',
                                border: '1px solid var(--border)',
                                backgroundColor: 'var(--card)',
                              }}
                            >
                              {isEditingThis ? (
                                <>
                                  <input
                                    type="text"
                                    value={editingCatName}
                                    onChange={(e) => {
                                      setEditingCatName(e.target.value);
                                      if (editCatError) setEditCatError(null);
                                    }}
                                    maxLength={45}
                                    className="rrm-input"
                                    style={{
                                      width: '100%',
                                      height: '30px',
                                      fontSize: '0.78rem',
                                      borderColor: editCatError ? '#DC2626' : undefined,
                                    }}
                                    autoFocus
                                  />
                                  {editCatError && (
                                    <span style={{ fontSize: '0.71rem', color: '#DC2626', fontWeight: 600 }}>
                                      {editCatError}
                                    </span>
                                  )}
                                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '6px' }}>
                                    <select
                                      value={editingCatMode}
                                      onChange={(e) => {
                                        setEditingCatMode(e.target.value as MenuMode);
                                        if (editCatError) setEditCatError(null);
                                      }}
                                      className="rrm-input"
                                      style={{ height: '28px', padding: '0 8px', fontSize: '0.74rem', fontWeight: 600 }}
                                    >
                                      <option value="pickup">Pickup</option>
                                      <option value="shop">Shop</option>
                                    </select>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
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
                                          setEditCatError(null);
                                        }}
                                        className="rrm-btn-outline"
                                        style={{ height: '28px', padding: '0 8px', fontSize: '0.72rem' }}
                                      >
                                        Cancel
                                      </button>
                                    </div>
                                  </div>
                                </>
                              ) : (
                                <>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                                    <span style={{ fontSize: '0.79rem', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                      {cat.name}
                                    </span>
                                    <span
                                      style={{
                                        fontSize: '0.67rem',
                                        fontWeight: 600,
                                        color: 'var(--muted-foreground)',
                                        backgroundColor: 'var(--muted)',
                                        border: '1px solid var(--border)',
                                        padding: '1px 6px',
                                        flexShrink: 0,
                                      }}
                                    >
                                      {count} {count === 1 ? 'item' : 'items'}
                                    </span>
                                  </div>
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingCatId(cat.id);
                                        setEditingCatName(cat.name);
                                        setEditingCatMode(cat.menuMode);
                                        setEditCatError(null);
                                      }}
                                      className="rrm-btn-outline"
                                      style={{ height: '26px', padding: '0 7px', display: 'inline-flex', alignItems: 'center', gap: '3px', fontSize: '0.7rem' }}
                                      title="Edit Category"
                                    >
                                      <Edit3 size={11} /> Edit
                                    </button>
                                    <button
                                      type="button"
                                      disabled={isSavingCat}
                                      onClick={() => handleRequestRemoveCategory(cat)}
                                      className="rrm-btn-outline"
                                      style={{
                                        height: '26px',
                                        padding: '0 6px',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        color: '#DC2626',
                                        borderColor: count > 0 ? 'var(--border)' : '#FECACA',
                                        opacity: count > 0 ? 0.4 : 1,
                                        cursor: count > 0 ? 'not-allowed' : 'pointer',
                                        fontSize: '0.7rem',
                                      }}
                                      title={count > 0 ? 'Remove items from this category first' : 'Delete Category'}
                                    >
                                      <Trash2 size={11} />
                                    </button>
                                  </div>
                                </>
                              )}
                            </div>
                          );
                        })
                      )}
                    </div>
                  </div>
                );
              })}
            </div>

            <div style={{ padding: '0.65rem 1.25rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', backgroundColor: 'var(--muted)' }}>
              <button
                type="button"
                onClick={closeCategoryModal}
                className="rrm-btn-outline"
                style={{ height: '30px', padding: '0 14px', fontSize: '0.76rem', fontWeight: 600 }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Delete Category Confirmation Modal */}
      {catToDelete && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.55)',
            zIndex: 1200,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1rem',
          }}
          onClick={() => !isSavingCat && setCatToDelete(null)}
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
                  Delete Category
                </h3>
              </div>
              <button
                type="button"
                disabled={isSavingCat}
                onClick={() => setCatToDelete(null)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--muted-foreground)' }}
              >
                <X size={16} />
              </button>
            </div>

            <div style={{ padding: '0.85rem 1rem', fontSize: '0.8rem', color: 'var(--foreground)', lineHeight: 1.45 }}>
              Delete <strong>&ldquo;{catToDelete.name}&rdquo;</strong> category? This cannot be undone.
            </div>

            <div style={{ padding: '0.65rem 1rem', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'flex-end', gap: '8px', backgroundColor: 'var(--muted)' }}>
              <button
                type="button"
                disabled={isSavingCat}
                onClick={() => setCatToDelete(null)}
                className="rrm-btn-outline"
                style={{ height: '30px', padding: '0 12px', fontSize: '0.75rem', fontWeight: 600 }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={isSavingCat}
                onClick={handleConfirmRemoveCategory}
                style={{
                  height: '30px',
                  padding: '0 14px',
                  fontSize: '0.75rem',
                  fontWeight: 700,
                  backgroundColor: '#DC2626',
                  color: '#ffffff',
                  border: 'none',
                  cursor: isSavingCat ? 'not-allowed' : 'pointer',
                  opacity: isSavingCat ? 0.7 : 1,
                }}
              >
                {isSavingCat ? 'Deleting...' : 'Delete'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Full-Size Image Lightbox Preview */}
      {lightboxImage && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.94)',
            zIndex: 1450,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
          }}
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label="Close image preview"
            style={{
              position: 'fixed',
              top: '16px',
              right: '16px',
              width: '34px',
              height: '34px',
              backgroundColor: 'rgba(255, 255, 255, 0.15)',
              color: '#ffffff',
              border: '1px solid rgba(255, 255, 255, 0.3)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            <X size={18} />
          </button>
          <img
            src={lightboxImage}
            alt="Full Preview"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '90vw',
              maxHeight: '85vh',
              objectFit: 'contain',
              border: '1px solid rgba(255, 255, 255, 0.2)',
              boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.5)',
            }}
          />
        </div>
      )}
    </div>
  );
};
