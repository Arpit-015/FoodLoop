import mongoose from 'mongoose';
import {
  DONATION_CATEGORIES,
  DONATION_STATUSES,
  FOOD_SAFETY_DISCLAIMER,
  FOOD_TYPES,
  FOOD_UNITS,
  STORAGE_CONDITIONS,
  COMMON_ALLERGENS
} from '../constants/domain.js';
import { geoPointSchema } from './sharedSchemas.js';

const imageSchema = new mongoose.Schema(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true, default: '' },
    storageType: {
      type: String,
      enum: ['cloudinary', 'local'],
      default: 'local'
    }
  },
  { _id: false }
);

const statusHistorySchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(DONATION_STATUSES),
      required: true
    },
    changedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    changedAt: {
      type: Date,
      default: Date.now
    },
    note: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: false }
);

const donationSchema = new mongoose.Schema(
  {
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    foodName: {
      type: String,
      required: [true, 'Food name is required'],
      trim: true,
      minlength: [2, 'Food name must be at least 2 characters'],
      maxlength: [150, 'Food name cannot exceed 150 characters']
    },
    description: {
      type: String,
      trim: true,
      maxlength: [1000, 'Description cannot exceed 1000 characters'],
      default: ''
    },
    category: {
      type: String,
      enum: DONATION_CATEGORIES,
      required: [true, 'Food category is required']
    },
    foodType: {
      type: String,
      enum: FOOD_TYPES,
      required: [true, 'Food type (veg/non_veg/vegan) is required']
    },
    quantity: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1']
    },
    remainingQuantity: {
      type: Number,
      required: true,
      min: [0, 'Remaining quantity cannot be negative']
    },
    unit: {
      type: String,
      enum: FOOD_UNITS,
      required: [true, 'Unit is required']
    },
    estimatedMeals: {
      type: Number,
      required: [true, 'Estimated meals count is required'],
      min: [1, 'Estimated meals must be at least 1']
    },
    preparationTime: {
      type: Date,
      required: [true, 'Preparation time is required']
    },
    consumeBefore: {
      type: Date,
      required: [true, 'Consume-before deadline is required'],
      validate: {
        validator: function validateDeadline(value) {
          if (!this.preparationTime || !value) return true;
          return new Date(value).getTime() > new Date(this.preparationTime).getTime();
        },
        message: 'Consume-before time must be after preparation time.'
      }
    },
    allergens: {
      type: [{ type: String, enum: COMMON_ALLERGENS }],
      default: ['none']
    },
    storageCondition: {
      type: String,
      enum: STORAGE_CONDITIONS,
      required: [true, 'Storage condition is required']
    },
    packagingType: {
      type: String,
      trim: true,
      default: 'Food-grade sealed containers'
    },
    safetyDeclaration: {
      donorConfirmed: {
        type: Boolean,
        required: [true, 'Donor safety declaration confirmation is required'],
        validate: {
          validator: (v) => v === true,
          message: 'Donor must confirm accurate preparation and storage details.'
        }
      },
      confirmedAt: {
        type: Date,
        default: Date.now
      },
      disclaimerText: {
        type: String,
        default: FOOD_SAFETY_DISCLAIMER
      }
    },
    images: {
      type: [imageSchema],
      default: []
    },
    pickupAddress: {
      street: { type: String, required: [true, 'Pickup street address is required'], trim: true },
      city: { type: String, required: [true, 'Pickup city is required'], trim: true },
      state: { type: String, trim: true, default: '' },
      postalCode: { type: String, trim: true, default: '' },
      instructions: { type: String, trim: true, default: '' }
    },
    location: {
      type: geoPointSchema,
      required: [true, 'Pickup coordinates are required']
    },
    status: {
      type: String,
      enum: Object.values(DONATION_STATUSES),
      default: DONATION_STATUSES.AVAILABLE,
      index: true
    },
    statusHistory: {
      type: [statusHistorySchema],
      default: []
    },
    cancellationReason: {
      type: String,
      trim: true,
      default: ''
    },
    isFlagged: {
      type: Boolean,
      default: false
    }
  },
  {
    timestamps: true
  }
);

donationSchema.index({ location: '2dsphere' });
donationSchema.index({ status: 1, consumeBefore: 1 });
donationSchema.index({ donor: 1, createdAt: -1 });
donationSchema.index({ category: 1, foodType: 1, status: 1 });

donationSchema.pre('validate', function syncRemainingQuantity(next) {
  if (this.isNew && (this.remainingQuantity === undefined || this.remainingQuantity === null)) {
    this.remainingQuantity = this.quantity;
  }
  next();
});

const Donation = mongoose.model('Donation', donationSchema);
export default Donation;
