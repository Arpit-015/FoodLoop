import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';
import {
  ROLES,
  VERIFICATION_STATUSES,
  DONOR_TYPES,
  NGO_TYPES,
  FOOD_TYPES,
  VEHICLE_TYPES,
  VOLUNTEER_AVAILABILITY
} from '../constants/domain.js';
import { geoPointSchema, addressSchema } from './sharedSchemas.js';

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      minlength: [2, 'Name must be at least 2 characters'],
      maxlength: [100, 'Name cannot exceed 100 characters']
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please provide a valid email address']
    },
    passwordHash: {
      type: String,
      required: [true, 'Password is required'],
      select: false
    },
    role: {
      type: String,
      enum: Object.values(ROLES),
      required: [true, 'User role is required']
    },
    phone: {
      type: String,
      required: [true, 'Phone number is required'],
      trim: true,
      minlength: [7, 'Phone number is too short'],
      maxlength: [20, 'Phone number is too long']
    },
    avatarUrl: {
      type: String,
      trim: true,
      default: ''
    },
    verificationStatus: {
      type: String,
      enum: Object.values(VERIFICATION_STATUSES),
      default: function defaultVerification() {
        return this.role === ROLES.ADMIN || this.role === ROLES.VOLUNTEER
          ? VERIFICATION_STATUSES.VERIFIED
          : VERIFICATION_STATUSES.PENDING;
      }
    },
    verificationNotes: {
      type: String,
      trim: true,
      default: ''
    },
    verifiedAt: {
      type: Date,
      default: null
    },
    verifiedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    isActive: {
      type: Boolean,
      default: true
    },
    address: {
      type: addressSchema,
      default: () => ({})
    },
    location: {
      type: geoPointSchema,
      default: () => ({ type: 'Point', coordinates: [77.5946, 12.9716] })
    },
    donorProfile: {
      organizationName: { type: String, trim: true, default: '' },
      donorType: { type: String, enum: DONOR_TYPES, default: 'restaurant' },
      fssaiOrLicenseNumber: { type: String, trim: true, default: '' },
      operatingHours: { type: String, trim: true, default: '' }
    },
    ngoProfile: {
      organizationName: { type: String, trim: true, default: '' },
      registrationNumber: { type: String, trim: true, default: '' },
      ngoType: { type: String, enum: NGO_TYPES, default: 'ngo' },
      capacityMealsPerDay: { type: Number, min: 1, default: 100 },
      preferredFoodTypes: {
        type: [{ type: String, enum: FOOD_TYPES }],
        default: ['veg', 'vegan']
      },
      serviceRadiusKm: { type: Number, min: 1, max: 200, default: 15 },
      contactPerson: { type: String, trim: true, default: '' }
    },
    volunteerProfile: {
      vehicleType: { type: String, enum: VEHICLE_TYPES, default: 'two_wheeler' },
      vehicleNumber: { type: String, trim: true, default: '' },
      availabilityStatus: {
        type: String,
        enum: VOLUNTEER_AVAILABILITY,
        default: 'available'
      },
      serviceRadiusKm: { type: Number, min: 1, max: 200, default: 15 },
      completedDeliveriesCount: { type: Number, min: 0, default: 0 }
    },
    averageRating: {
      type: Number,
      min: 0,
      max: 5,
      default: 0
    },
    totalRatings: {
      type: Number,
      min: 0,
      default: 0
    },
    lastLoginAt: {
      type: Date,
      default: null
    }
  },
  {
    timestamps: true,
    toJSON: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      }
    },
    toObject: {
      transform(_doc, ret) {
        delete ret.passwordHash;
        delete ret.__v;
        return ret;
      }
    }
  }
);

userSchema.index({ location: '2dsphere' });
userSchema.index({ role: 1, verificationStatus: 1, isActive: 1 });

userSchema.methods.comparePassword = async function comparePassword(candidatePassword) {
  if (!this.passwordHash) {
    return false;
  }
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

userSchema.statics.hashPassword = async function hashPassword(plainPassword) {
  const salt = await bcrypt.genSalt(12);
  return bcrypt.hash(plainPassword, salt);
};

const User = mongoose.model('User', userSchema);
export default User;
