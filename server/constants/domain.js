export const ROLES = Object.freeze({
  DONOR: 'donor',
  NGO: 'ngo',
  VOLUNTEER: 'volunteer',
  ADMIN: 'admin'
});

export const PUBLIC_REGISTER_ROLES = Object.freeze([
  ROLES.DONOR,
  ROLES.NGO,
  ROLES.VOLUNTEER
]);

export const VERIFICATION_STATUSES = Object.freeze({
  PENDING: 'pending',
  VERIFIED: 'verified',
  REJECTED: 'rejected'
});

export const DONATION_STATUSES = Object.freeze({
  AVAILABLE: 'available',
  REQUESTED: 'requested',
  RESERVED: 'reserved',
  ACCEPTED: 'accepted',
  ASSIGNED: 'assigned',
  PICKED_UP: 'picked_up',
  DELIVERED: 'delivered',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  EXPIRED: 'expired'
});

export const ACTIVE_DISCOVERABLE_STATUSES = Object.freeze([
  DONATION_STATUSES.AVAILABLE,
  DONATION_STATUSES.REQUESTED,
  DONATION_STATUSES.RESERVED
]);

export const DONATION_CATEGORIES = Object.freeze([
  'cooked_meals',
  'raw_ingredients',
  'packaged_food',
  'bakery_dairy',
  'fruits_vegetables',
  'beverages',
  'other'
]);

export const FOOD_TYPES = Object.freeze(['veg', 'non_veg', 'vegan']);

export const FOOD_UNITS = Object.freeze([
  'meals',
  'kg',
  'packets',
  'boxes',
  'liters',
  'trays'
]);

export const STORAGE_CONDITIONS = Object.freeze([
  'hot_above_60c',
  'refrigerated_below_5c',
  'frozen',
  'room_temperature_dry'
]);

export const COMMON_ALLERGENS = Object.freeze([
  'dairy',
  'nuts',
  'peanuts',
  'gluten',
  'soy',
  'eggs',
  'shellfish',
  'sesame',
  'none'
]);

export const DONOR_TYPES = Object.freeze([
  'restaurant',
  'hotel',
  'college_canteen',
  'hostel',
  'event_organizer',
  'bakery',
  'catering',
  'other'
]);

export const NGO_TYPES = Object.freeze([
  'ngo',
  'shelter',
  'orphanage',
  'old_age_home',
  'community_kitchen',
  'food_bank',
  'other'
]);

export const VEHICLE_TYPES = Object.freeze([
  'bicycle',
  'two_wheeler',
  'car',
  'van',
  'on_foot'
]);

export const VOLUNTEER_AVAILABILITY = Object.freeze([
  'available',
  'busy',
  'offline'
]);

export const REQUEST_STATUSES = Object.freeze({
  PENDING: 'pending',
  APPROVED: 'approved',
  REJECTED: 'rejected',
  CANCELLED: 'cancelled',
  FULFILLED: 'fulfilled'
});

export const DELIVERY_STATUSES = Object.freeze({
  OPEN: 'open',
  ASSIGNED: 'assigned',
  PICKED_UP: 'picked_up',
  IN_TRANSIT: 'in_transit',
  DELIVERED: 'delivered',
  CANCELLED: 'cancelled'
});

export const NOTIFICATION_TYPES = Object.freeze([
  'donation_created',
  'request_received',
  'request_approved',
  'request_rejected',
  'delivery_available',
  'delivery_assigned',
  'delivery_picked_up',
  'delivery_delivered',
  'account_verified',
  'account_rejected',
  'report_update',
  'system'
]);

export const REPORT_TARGET_TYPES = Object.freeze(['donation', 'user', 'delivery']);

export const REPORT_REASONS = Object.freeze([
  'food_safety_concern',
  'expired_food',
  'misleading_quantity',
  'no_show',
  'unprofessional_behavior',
  'fake_listing',
  'other'
]);

export const REPORT_STATUSES = Object.freeze([
  'open',
  'under_review',
  'resolved',
  'dismissed'
]);

export const FOOD_SAFETY_DISCLAIMER =
  'FoodLoop provides coordination metadata only and cannot test, verify, or certify food safety. Donors declare accurate preparation and storage details, and receiving organizations must inspect food condition prior to distribution.';
