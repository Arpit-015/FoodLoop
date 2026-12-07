export const CATEGORY_LABELS = {
  cooked_meals: 'Cooked Meals',
  raw_ingredients: 'Raw Ingredients',
  packaged_food: 'Packaged Food',
  bakery_dairy: 'Bakery & Dairy',
  fruits_vegetables: 'Fruits & Vegetables',
  beverages: 'Beverages',
  other: 'Other'
};

export const FOOD_TYPE_LABELS = {
  veg: 'Vegetarian',
  non_veg: 'Non-Vegetarian',
  vegan: 'Vegan'
};

export const STORAGE_CONDITION_LABELS = {
  hot_above_60c: 'Hot (> 60°C)',
  refrigerated_below_5c: 'Refrigerated (< 5°C)',
  frozen: 'Frozen',
  room_temperature_dry: 'Room Temperature (Dry)'
};

export const DONOR_TYPE_LABELS = {
  restaurant: 'Restaurant',
  hotel: 'Hotel',
  college_canteen: 'College Canteen',
  hostel: 'Hostel Mess',
  event_organizer: 'Event Organizer',
  bakery: 'Bakery',
  catering: 'Catering',
  other: 'Other'
};

export const NGO_TYPE_LABELS = {
  ngo: 'NGO',
  shelter: 'Night Shelter',
  orphanage: 'Orphanage',
  old_age_home: 'Old Age Home',
  community_kitchen: 'Community Kitchen',
  food_bank: 'Food Bank',
  other: 'Other'
};

export const VEHICLE_TYPE_LABELS = {
  bicycle: 'Bicycle',
  two_wheeler: 'Two-Wheeler',
  car: 'Car',
  van: 'Van',
  on_foot: 'On Foot'
};

export const STATUS_BADGE_STYLES = {
  available: 'bg-forest-100 text-forest-800 border-forest-200',
  requested: 'bg-amber-50 text-amber-800 border-amber-200',
  reserved: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  accepted: 'bg-teal-50 text-teal-800 border-teal-200',
  assigned: 'bg-sky-50 text-sky-800 border-sky-200',
  picked_up: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  in_transit: 'bg-indigo-50 text-indigo-800 border-indigo-200',
  delivered: 'bg-forest-700 text-white border-forest-800',
  fulfilled: 'bg-forest-700 text-white border-forest-800',
  approved: 'bg-forest-100 text-forest-800 border-forest-200',
  pending: 'bg-amber-50 text-amber-800 border-amber-200',
  verified: 'bg-forest-100 text-forest-800 border-forest-200',
  rejected: 'bg-rose-50 text-rose-800 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
  expired: 'bg-rose-100 text-rose-800 border-rose-200',
  open: 'bg-emerald-50 text-emerald-800 border-emerald-200'
};

export const BENGALURU_PRESETS = [
  { label: 'MG Road', lat: 12.9756, lng: 77.6066 },
  { label: 'Indiranagar', lat: 12.9784, lng: 77.6408 },
  { label: 'Koramangala', lat: 12.9352, lng: 77.6245 },
  { label: 'Jayanagar', lat: 12.929, lng: 77.585 },
  { label: 'Malleshwaram', lat: 13.0031, lng: 77.5713 }
];

export const LOCAL_DEMO_ACCOUNTS = [
  {
    role: 'Donor (Verified)',
    email: 'donor@foodloop.local',
    password: 'Donor@123',
    org: 'Spice Garden Restaurant'
  },
  {
    role: 'NGO (Verified)',
    email: 'ngo@foodloop.local',
    password: 'Ngo@123',
    org: 'Hope Meals Foundation'
  },
  {
    role: 'Volunteer',
    email: 'volunteer@foodloop.local',
    password: 'Volunteer@123',
    org: 'Arjun Kumar'
  },
  {
    role: 'Admin',
    email: 'admin@foodloop.local',
    password: 'Admin@123',
    org: 'FoodLoop Admin'
  }
];

export const FOOD_SAFETY_NOTICE =
  'FoodLoop coordinates surplus food recovery and displays donor-declared timestamps, allergens, and storage conditions. Software cannot inspect, test, or certify food safety — both donor and receiving organization must verify food quality and temperature at handoff.';

export function formatDeadlineCountdown(dateStr) {
  if (!dateStr) return 'N/A';
  const diffMs = new Date(dateStr).getTime() - Date.now();
  if (diffMs <= 0) return 'Expired';
  const totalMins = Math.floor(diffMs / 60000);
  const hours = Math.floor(totalMins / 60);
  const mins = totalMins % 60;
  if (hours >= 24) {
    const days = Math.floor(hours / 24);
    return `${days}d ${hours % 24}h left`;
  }
  if (hours > 0) return `${hours}h ${mins}m left`;
  return `${mins}m left`;
}

export function formatDateTime(dateStr) {
  if (!dateStr) return '—';
  return new Date(dateStr).toLocaleString(undefined, {
    dateStyle: 'medium',
    timeStyle: 'short'
  });
}
