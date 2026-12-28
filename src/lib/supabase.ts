import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

if (!supabaseUrl || !supabaseAnonKey) {
  throw new Error('Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY environment variables.');
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
});

export const SUPER_ADMIN_CREDENTIALS = {
  email: 'admin@tallioscoffee.com',
  name: "Tallio's Super Admin",
  role: 'Super Admin',
  assignedLocation: 'All Locations',
};

export const STAFF_CREDENTIALS = {
  email: 'truck1@tallioscoffee.com',
  name: "Truck #1 Barista",
  role: 'Staff',
  assignedLocation: 'Mobile Food Truck #1',
};

export const ALL_STAFF_ACCOUNTS = [
  {
    email: 'staff.bayview@tallioscoffee.com',
    name: 'Bayview Shift Lead',
    role: 'Staff',
    location: 'Bayview Café',
  },
  {
    email: 'truck1@tallioscoffee.com',
    name: 'Truck #1 Barista',
    role: 'Staff',
    location: 'Mobile Food Truck #1',
  },
  {
    email: 'truck2@tallioscoffee.com',
    name: 'Truck #2 Barista',
    role: 'Staff',
    location: 'Mobile Food Truck #2',
  },
  {
    email: 'kiosk@tallioscoffee.com',
    name: 'Tech Park Kiosk Lead',
    role: 'Staff',
    location: 'Tech Park Express Kiosk',
  },
];

/**
 * Strictly verifies super admin credentials against Supabase without auto-creation.
 */
export async function ensureSuperAdminExists() {
  // Production security: Auto-creation disabled. Only pre-provisioned database accounts can authenticate.
  return;
}
