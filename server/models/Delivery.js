import mongoose from 'mongoose';
import { DELIVERY_STATUSES } from '../constants/domain.js';
import { geoPointSchema } from './sharedSchemas.js';

const deliveryTimelineSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: Object.values(DELIVERY_STATUSES),
      required: true
    },
    timestamp: {
      type: Date,
      default: Date.now
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    },
    note: {
      type: String,
      trim: true,
      default: ''
    }
  },
  { _id: false }
);

const deliverySchema = new mongoose.Schema(
  {
    donation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Donation',
      required: true,
      index: true
    },
    request: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'DonationRequest',
      required: true,
      unique: true
    },
    donor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    ngo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },
    volunteer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
      index: true
    },
    status: {
      type: String,
      enum: Object.values(DELIVERY_STATUSES),
      default: DELIVERY_STATUSES.OPEN,
      index: true
    },
    pickupLocation: {
      type: geoPointSchema,
      required: true
    },
    dropoffLocation: {
      type: geoPointSchema,
      required: true
    },
    pickupAddressText: {
      type: String,
      trim: true,
      default: ''
    },
    dropoffAddressText: {
      type: String,
      trim: true,
      default: ''
    },
    estimatedDistanceKm: {
      type: Number,
      min: 0,
      default: 0
    },
    assignedAt: {
      type: Date,
      default: null
    },
    pickedUpAt: {
      type: Date,
      default: null
    },
    deliveredAt: {
      type: Date,
      default: null
    },
    donorPickupConfirmed: {
      type: Boolean,
      default: false
    },
    donorPickupConfirmedAt: {
      type: Date,
      default: null
    },
    ngoDeliveryConfirmed: {
      type: Boolean,
      default: false
    },
    ngoDeliveryConfirmedAt: {
      type: Date,
      default: null
    },
    proofOfDelivery: {
      url: { type: String, trim: true, default: '' },
      publicId: { type: String, trim: true, default: '' },
      storageType: { type: String, enum: ['cloudinary', 'local', ''], default: '' },
      uploadedAt: { type: Date, default: null }
    },
    volunteerNotes: {
      type: String,
      trim: true,
      maxlength: [500, 'Volunteer notes cannot exceed 500 characters'],
      default: ''
    },
    timeline: {
      type: [deliveryTimelineSchema],
      default: []
    }
  },
  {
    timestamps: true
  }
);

deliverySchema.index({ pickupLocation: '2dsphere' });
deliverySchema.index({ status: 1, createdAt: -1 });
deliverySchema.index({ volunteer: 1, status: 1 });

const Delivery = mongoose.model('Delivery', deliverySchema);
export default Delivery;
