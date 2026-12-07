import { pathToFileURL } from 'url';
import mongoose from 'mongoose';
import '../config/env.js';
import { connectDB, disconnectDB } from '../config/db.js';
import User from '../models/User.js';
import Donation from '../models/Donation.js';
import DonationRequest from '../models/DonationRequest.js';
import Delivery from '../models/Delivery.js';
import Notification from '../models/Notification.js';
import Review from '../models/Review.js';
import Report from '../models/Report.js';
import {
  DELIVERY_STATUSES,
  DONATION_STATUSES,
  FOOD_SAFETY_DISCLAIMER,
  REQUEST_STATUSES,
  ROLES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';

function hoursFromNow(hours) {
  return new Date(Date.now() + hours * 3600 * 1000);
}

function hoursAgo(hours) {
  return new Date(Date.now() - hours * 3600 * 1000);
}

export async function seedDatabase({ clearExisting = true } = {}) {
  if (clearExisting) {
    await Promise.all([
      Report.deleteMany({}),
      Review.deleteMany({}),
      Notification.deleteMany({}),
      Delivery.deleteMany({}),
      DonationRequest.deleteMany({}),
      Donation.deleteMany({}),
      User.deleteMany({})
    ]);
  }

  const [adminHash, donorHash, ngoHash, volunteerHash] = await Promise.all([
    User.hashPassword('Admin@123'),
    User.hashPassword('Donor@123'),
    User.hashPassword('Ngo@123'),
    User.hashPassword('Volunteer@123')
  ]);

  const now = new Date();

  const users = await User.insertMany([
    {
      name: 'FoodLoop Admin',
      email: 'admin@foodloop.local',
      passwordHash: adminHash,
      role: ROLES.ADMIN,
      phone: '+91-9800000001',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '100 Residency Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560025',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.6033, 12.9682] }
    },
    {
      name: 'Spice Garden Kitchen',
      email: 'donor@foodloop.local',
      passwordHash: donorHash,
      role: ROLES.DONOR,
      phone: '+91-9800000101',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '42 Church Street, MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.6066, 12.9756] },
      donorProfile: {
        organizationName: 'Spice Garden Restaurant',
        donorType: 'restaurant',
        fssaiOrLicenseNumber: 'FSSAI-BLR-11223344',
        operatingHours: '11:00 - 23:00'
      },
      averageRating: 4.8,
      totalRatings: 1
    },
    {
      name: 'RV Campus Mess Lead',
      email: 'canteen@foodloop.local',
      passwordHash: donorHash,
      role: ROLES.DONOR,
      phone: '+91-9800000102',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '18 100ft Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      donorProfile: {
        organizationName: 'Campus Central Canteen & Hostel',
        donorType: 'college_canteen',
        fssaiOrLicenseNumber: 'FSSAI-BLR-55667788',
        operatingHours: '07:30 - 21:30'
      }
    },
    {
      name: 'GreenLeaf Grand Banquet',
      email: 'hotel@foodloop.local',
      passwordHash: donorHash,
      role: ROLES.DONOR,
      phone: '+91-9800000103',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '88 80ft Road, Koramangala 4th Block',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560034',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      donorProfile: {
        organizationName: 'GreenLeaf Grand Hotel',
        donorType: 'hotel',
        fssaiOrLicenseNumber: 'FSSAI-BLR-99887766',
        operatingHours: '24 Hours'
      }
    },
    {
      name: 'Sunrise Artisan Bakery',
      email: 'pending.donor@foodloop.local',
      passwordHash: donorHash,
      role: ROLES.DONOR,
      phone: '+91-9800000104',
      verificationStatus: VERIFICATION_STATUSES.PENDING,
      address: {
        street: '12 4th Main, Jayanagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560011',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.5838, 12.9308] },
      donorProfile: {
        organizationName: 'Sunrise Artisan Bakery',
        donorType: 'bakery',
        fssaiOrLicenseNumber: 'FSSAI-BLR-44556677',
        operatingHours: '07:00 - 21:00'
      }
    },
    {
      name: 'Hope Meals Coordinator',
      email: 'ngo@foodloop.local',
      passwordHash: ngoHash,
      role: ROLES.NGO,
      phone: '+91-9800000201',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '25 Richmond Circle',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560027',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.599, 12.9665] },
      ngoProfile: {
        organizationName: 'Hope Meals Foundation',
        registrationNumber: 'NGO-KA-2021-889',
        ngoType: 'ngo',
        capacityMealsPerDay: 200,
        preferredFoodTypes: ['veg', 'vegan'],
        serviceRadiusKm: 15,
        contactPerson: 'Priya Sharma'
      }
    },
    {
      name: 'Asha Shelter Director',
      email: 'shelter@foodloop.local',
      passwordHash: ngoHash,
      role: ROLES.NGO,
      phone: '+91-9800000202',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '9 3rd Block, Jayanagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560011',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.585, 12.929] },
      ngoProfile: {
        organizationName: 'Asha Night Shelter',
        registrationNumber: 'NGO-KA-2019-412',
        ngoType: 'shelter',
        capacityMealsPerDay: 150,
        preferredFoodTypes: ['veg', 'non_veg', 'vegan'],
        serviceRadiusKm: 20,
        contactPerson: 'Rohan Verma'
      }
    },
    {
      name: 'CareHands Kitchen Lead',
      email: 'pending.ngo@foodloop.local',
      passwordHash: ngoHash,
      role: ROLES.NGO,
      phone: '+91-9800000203',
      verificationStatus: VERIFICATION_STATUSES.PENDING,
      address: {
        street: '55 Sampige Road, Malleshwaram',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560003',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.5713, 13.0031] },
      ngoProfile: {
        organizationName: 'CareHands Community Kitchen',
        registrationNumber: 'NGO-KA-2025-110',
        ngoType: 'community_kitchen',
        capacityMealsPerDay: 120,
        preferredFoodTypes: ['veg'],
        serviceRadiusKm: 12,
        contactPerson: 'Ananya Rao'
      }
    },
    {
      name: 'Arjun Kumar',
      email: 'volunteer@foodloop.local',
      passwordHash: volunteerHash,
      role: ROLES.VOLUNTEER,
      phone: '+91-9800000301',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '14 Ulsoor Lake Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560008',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.619, 12.9817] },
      volunteerProfile: {
        vehicleType: 'two_wheeler',
        vehicleNumber: 'KA-01-EF-2048',
        availabilityStatus: 'available',
        serviceRadiusKm: 18,
        completedDeliveriesCount: 1
      },
      averageRating: 5,
      totalRatings: 1
    },
    {
      name: 'Meera Nair',
      email: 'volunteer2@foodloop.local',
      passwordHash: volunteerHash,
      role: ROLES.VOLUNTEER,
      phone: '+91-9800000302',
      verificationStatus: VERIFICATION_STATUSES.VERIFIED,
      verifiedAt: now,
      address: {
        street: '72 Ejipura Main Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560047',
        country: 'India'
      },
      location: { type: 'Point', coordinates: [77.6305, 12.942] },
      volunteerProfile: {
        vehicleType: 'car',
        vehicleNumber: 'KA-03-MZ-9921',
        availabilityStatus: 'available',
        serviceRadiusKm: 25,
        completedDeliveriesCount: 0
      }
    }
  ]);

  const [
    admin,
    spiceDonor,
    canteenDonor,
    hotelDonor,
    _pendingDonor,
    hopeNgo,
    ashaNgo,
    _pendingNgo,
    arjunVol,
    _meeraVol
  ] = users;

  const donations = await Donation.insertMany([
    {
      donor: spiceDonor._id,
      foodName: 'Vegetable Pulao & Paneer Curry Trays',
      description:
        'Freshly prepared surplus lunch trays kept in insulated food-grade stainless steel containers.',
      category: 'cooked_meals',
      foodType: 'veg',
      quantity: 60,
      remainingQuantity: 60,
      unit: 'meals',
      estimatedMeals: 60,
      preparationTime: hoursAgo(1.5),
      consumeBefore: hoursFromNow(5),
      allergens: ['dairy'],
      storageCondition: 'hot_above_60c',
      packagingType: 'Insulated steel trays',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: now,
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/cooked-meals.svg', publicId: 'demo-cooked', storageType: 'local' }],
      pickupAddress: {
        street: '42 Church Street, MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        instructions: 'Call service gate manager on arrival.'
      },
      location: { type: 'Point', coordinates: [77.6066, 12.9756] },
      status: DONATION_STATUSES.AVAILABLE,
      statusHistory: [
        { status: DONATION_STATUSES.AVAILABLE, changedBy: spiceDonor._id, changedAt: now, note: 'Initial listing' }
      ]
    },
    {
      donor: canteenDonor._id,
      foodName: 'Hostel Dinner Dal Tadka & Steamed Rice',
      description: 'Nutritious vegan hostel kitchen surplus from evening batch.',
      category: 'cooked_meals',
      foodType: 'vegan',
      quantity: 80,
      remainingQuantity: 80,
      unit: 'meals',
      estimatedMeals: 80,
      preparationTime: hoursAgo(1),
      consumeBefore: hoursFromNow(3.5),
      allergens: ['none'],
      storageCondition: 'hot_above_60c',
      packagingType: 'Food-grade covered drums',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: now,
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/cooked-meals.svg', publicId: 'demo-cooked-2', storageType: 'local' }],
      pickupAddress: {
        street: '18 100ft Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        instructions: 'Pickup at Campus Kitchen Bay 2.'
      },
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      status: DONATION_STATUSES.AVAILABLE,
      statusHistory: [
        { status: DONATION_STATUSES.AVAILABLE, changedBy: canteenDonor._id, changedAt: now, note: 'Initial listing' }
      ]
    },
    {
      donor: hotelDonor._id,
      foodName: 'Banquet Assorted Multigrain Bread & Croissants',
      description: 'Unserved morning conference bakery surplus stored cleanly in sealed boxes.',
      category: 'bakery_dairy',
      foodType: 'veg',
      quantity: 40,
      remainingQuantity: 40,
      unit: 'boxes',
      estimatedMeals: 120,
      preparationTime: hoursAgo(3),
      consumeBefore: hoursFromNow(14),
      allergens: ['gluten', 'dairy'],
      storageCondition: 'room_temperature_dry',
      packagingType: 'Sealed bakery cartons',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: now,
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/bakery.svg', publicId: 'demo-bakery', storageType: 'local' }],
      pickupAddress: {
        street: '88 80ft Road, Koramangala 4th Block',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560034',
        instructions: 'Collect from Banquet Loading Dock.'
      },
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      status: DONATION_STATUSES.AVAILABLE,
      statusHistory: [
        { status: DONATION_STATUSES.AVAILABLE, changedBy: hotelDonor._id, changedAt: now, note: 'Initial listing' }
      ]
    },
    {
      donor: hotelDonor._id,
      foodName: 'Fresh Seasonal Fruits & Vegetable Crates',
      description: 'Surplus whole apples, bananas, carrots, and tomatoes stored chilled.',
      category: 'fruits_vegetables',
      foodType: 'vegan',
      quantity: 50,
      remainingQuantity: 50,
      unit: 'kg',
      estimatedMeals: 140,
      preparationTime: hoursAgo(4),
      consumeBefore: hoursFromNow(36),
      allergens: ['none'],
      storageCondition: 'refrigerated_below_5c',
      packagingType: 'Clean ventilated crates',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: now,
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/produce.svg', publicId: 'demo-produce', storageType: 'local' }],
      pickupAddress: {
        street: '88 80ft Road, Koramangala 4th Block',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560034',
        instructions: 'Cold storage room B.'
      },
      location: { type: 'Point', coordinates: [77.6245, 12.9352] },
      status: DONATION_STATUSES.REQUESTED,
      statusHistory: [
        { status: DONATION_STATUSES.AVAILABLE, changedBy: hotelDonor._id, changedAt: hoursAgo(2), note: 'Initial listing' },
        { status: DONATION_STATUSES.REQUESTED, changedBy: hopeNgo._id, changedAt: hoursAgo(0.5), note: 'Requested 25 kg by Hope Meals Foundation' }
      ]
    },
    {
      donor: spiceDonor._id,
      foodName: 'Chicken Biryani Corporate Event Packs',
      description: 'Individual sealed event meal boxes kept hot.',
      category: 'packaged_food',
      foodType: 'non_veg',
      quantity: 50,
      remainingQuantity: 25,
      unit: 'packets',
      estimatedMeals: 50,
      preparationTime: hoursAgo(1.5),
      consumeBefore: hoursFromNow(4),
      allergens: ['dairy', 'nuts'],
      storageCondition: 'hot_above_60c',
      packagingType: 'Individually sealed meal boxes',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: now,
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/packaged.svg', publicId: 'demo-packaged', storageType: 'local' }],
      pickupAddress: {
        street: '42 Church Street, MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        instructions: 'Ask for Chef Suresh.'
      },
      location: { type: 'Point', coordinates: [77.6066, 12.9756] },
      status: DONATION_STATUSES.RESERVED,
      statusHistory: [
        { status: DONATION_STATUSES.AVAILABLE, changedBy: spiceDonor._id, changedAt: hoursAgo(1), note: 'Listed' },
        { status: DONATION_STATUSES.RESERVED, changedBy: spiceDonor._id, changedAt: hoursAgo(0.3), note: 'Approved 25 packets for Asha Night Shelter; 25 remaining' }
      ]
    },
    {
      donor: spiceDonor._id,
      foodName: 'Chapati, Rajma & Salad Community Boxes',
      description: 'Completed redistribution sample from earlier this week.',
      category: 'cooked_meals',
      foodType: 'veg',
      quantity: 70,
      remainingQuantity: 0,
      unit: 'meals',
      estimatedMeals: 70,
      preparationTime: hoursAgo(50),
      consumeBefore: hoursAgo(44),
      allergens: ['gluten'],
      storageCondition: 'hot_above_60c',
      packagingType: 'Sealed meal trays',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: hoursAgo(50),
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/cooked-meals.svg', publicId: 'demo-delivered-1', storageType: 'local' }],
      pickupAddress: {
        street: '42 Church Street, MG Road',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560001',
        instructions: 'Main kitchen.'
      },
      location: { type: 'Point', coordinates: [77.6066, 12.9756] },
      status: DONATION_STATUSES.DELIVERED,
      createdAt: hoursAgo(50),
      updatedAt: hoursAgo(47)
    },
    {
      donor: canteenDonor._id,
      foodName: 'Campus Breakfast Idli Sambar Batches',
      description: 'Successfully delivered earlier to Hope Meals Foundation.',
      category: 'cooked_meals',
      foodType: 'vegan',
      quantity: 95,
      remainingQuantity: 0,
      unit: 'meals',
      estimatedMeals: 95,
      preparationTime: hoursAgo(28),
      consumeBefore: hoursAgo(22),
      allergens: ['none'],
      storageCondition: 'hot_above_60c',
      packagingType: 'Insulated vessels',
      safetyDeclaration: {
        donorConfirmed: true,
        confirmedAt: hoursAgo(28),
        disclaimerText: FOOD_SAFETY_DISCLAIMER
      },
      images: [{ url: '/assets/demo/cooked-meals.svg', publicId: 'demo-delivered-2', storageType: 'local' }],
      pickupAddress: {
        street: '18 100ft Road, Indiranagar',
        city: 'Bengaluru',
        state: 'Karnataka',
        postalCode: '560038',
        instructions: 'Bay 2.'
      },
      location: { type: 'Point', coordinates: [77.6408, 12.9784] },
      status: DONATION_STATUSES.DELIVERED,
      createdAt: hoursAgo(28),
      updatedAt: hoursAgo(25)
    }
  ]);

  const [_pulao, _dal, _bakery, produceDonation, biryaniDonation, deliveredDonation1, deliveredDonation2] =
    donations;

  const requests = await DonationRequest.insertMany([
    {
      donation: produceDonation._id,
      ngo: hopeNgo._id,
      donor: hotelDonor._id,
      requestedQuantity: 25,
      status: REQUEST_STATUSES.PENDING,
      purposeNote: 'Morning nutrition program for 70 children.',
      beneficiaryCount: 70,
      needsVolunteerDelivery: true,
      matchScoreSnapshot: {
        totalScore: 89,
        distanceScore: 88,
        quantityScore: 95,
        deadlineScore: 82,
        preferenceScore: 95,
        distanceKm: 4.44,
        explanation: 'High compatibility within service radius and vegan produce preference.'
      }
    },
    {
      donation: biryaniDonation._id,
      ngo: ashaNgo._id,
      donor: spiceDonor._id,
      requestedQuantity: 25,
      approvedQuantity: 25,
      status: REQUEST_STATUSES.APPROVED,
      purposeNote: 'Evening meal service for night shelter residents.',
      beneficiaryCount: 25,
      needsVolunteerDelivery: true,
      donorResponseNote: 'Packed and ready for volunteer pickup.',
      respondedAt: hoursAgo(0.3)
    },
    {
      donation: deliveredDonation1._id,
      ngo: hopeNgo._id,
      donor: spiceDonor._id,
      requestedQuantity: 70,
      approvedQuantity: 70,
      status: REQUEST_STATUSES.FULFILLED,
      purposeNote: 'Community dinner distribution.',
      beneficiaryCount: 70,
      needsVolunteerDelivery: true,
      respondedAt: hoursAgo(49),
      receiptConfirmedByNgo: true,
      receiptConfirmedAt: hoursAgo(47),
      receiptSafetyFeedback: 'Hot, sealed properly, and passed visual and temperature check.'
    },
    {
      donation: deliveredDonation2._id,
      ngo: hopeNgo._id,
      donor: canteenDonor._id,
      requestedQuantity: 95,
      approvedQuantity: 95,
      status: REQUEST_STATUSES.FULFILLED,
      purposeNote: 'Morning shelter breakfast.',
      beneficiaryCount: 95,
      needsVolunteerDelivery: false,
      respondedAt: hoursAgo(27),
      receiptConfirmedByNgo: true,
      receiptConfirmedAt: hoursAgo(25),
      receiptSafetyFeedback: 'Fresh and warm on pickup.'
    }
  ]);

  const [_pendingProduceReq, approvedBiryaniReq, fulfilledReq1] = requests;

  const deliveries = await Delivery.insertMany([
    {
      donation: biryaniDonation._id,
      request: approvedBiryaniReq._id,
      donor: spiceDonor._id,
      ngo: ashaNgo._id,
      volunteer: null,
      status: DELIVERY_STATUSES.OPEN,
      pickupLocation: biryaniDonation.location,
      dropoffLocation: ashaNgo.location,
      pickupAddressText: '42 Church Street, MG Road, Bengaluru',
      dropoffAddressText: '9 3rd Block, Jayanagar, Bengaluru',
      estimatedDistanceKm: 5.68,
      timeline: [
        {
          status: DELIVERY_STATUSES.OPEN,
          timestamp: hoursAgo(0.3),
          updatedBy: spiceDonor._id,
          note: 'Open for volunteer pickup.'
        }
      ]
    },
    {
      donation: deliveredDonation1._id,
      request: fulfilledReq1._id,
      donor: spiceDonor._id,
      ngo: hopeNgo._id,
      volunteer: arjunVol._id,
      status: DELIVERY_STATUSES.DELIVERED,
      pickupLocation: deliveredDonation1.location,
      dropoffLocation: hopeNgo.location,
      pickupAddressText: '42 Church Street, MG Road, Bengaluru',
      dropoffAddressText: '25 Richmond Circle, Bengaluru',
      estimatedDistanceKm: 1.31,
      assignedAt: hoursAgo(48.8),
      pickedUpAt: hoursAgo(48.2),
      deliveredAt: hoursAgo(47.2),
      donorPickupConfirmed: true,
      donorPickupConfirmedAt: hoursAgo(48.2),
      ngoDeliveryConfirmed: true,
      ngoDeliveryConfirmedAt: hoursAgo(47),
      volunteerNotes: 'Delivered cleanly on schedule.',
      timeline: [
        { status: DELIVERY_STATUSES.OPEN, timestamp: hoursAgo(49), updatedBy: spiceDonor._id, note: 'Created' },
        { status: DELIVERY_STATUSES.ASSIGNED, timestamp: hoursAgo(48.8), updatedBy: arjunVol._id, note: 'Accepted' },
        { status: DELIVERY_STATUSES.PICKED_UP, timestamp: hoursAgo(48.2), updatedBy: arjunVol._id, note: 'Picked up' },
        { status: DELIVERY_STATUSES.DELIVERED, timestamp: hoursAgo(47.2), updatedBy: arjunVol._id, note: 'Delivered' }
      ]
    }
  ]);

  const [openDelivery, completedDelivery] = deliveries;

  await Review.insertMany([
    {
      donation: deliveredDonation1._id,
      delivery: completedDelivery._id,
      request: fulfilledReq1._id,
      reviewer: hopeNgo._id,
      reviewee: spiceDonor._id,
      reviewerRole: ROLES.NGO,
      revieweeRole: ROLES.DONOR,
      rating: 5,
      foodQualityRating: 5,
      timelinessRating: 5,
      comment: 'Very clean packaging and clear labeling of allergens.'
    },
    {
      donation: deliveredDonation1._id,
      delivery: completedDelivery._id,
      request: fulfilledReq1._id,
      reviewer: hopeNgo._id,
      reviewee: arjunVol._id,
      reviewerRole: ROLES.NGO,
      revieweeRole: ROLES.VOLUNTEER,
      rating: 5,
      timelinessRating: 5,
      comment: 'Punctual pickup and careful handling during transit.'
    }
  ]);

  await Notification.insertMany([
    {
      recipient: hotelDonor._id,
      type: 'request_received',
      title: 'Pending claim request for Fresh Seasonal Fruits',
      message: 'Hope Meals Foundation requested 25 kg of Fresh Seasonal Fruits & Vegetable Crates.',
      relatedDonation: produceDonation._id
    },
    {
      recipient: arjunVol._id,
      type: 'delivery_available',
      title: 'Open delivery near MG Road',
      message: '25 packets of Chicken Biryani ready for delivery to Asha Night Shelter (5.7 km).',
      relatedDonation: biryaniDonation._id,
      relatedDelivery: openDelivery._id
    },
    {
      recipient: admin._id,
      type: 'system',
      title: '2 organizations awaiting verification',
      message: 'Sunrise Artisan Bakery and CareHands Community Kitchen requested account verification.',
      isRead: false
    }
  ]);

  await Report.insertMany([
    {
      reporter: ashaNgo._id,
      targetType: 'donation',
      targetDonation: produceDonation._id,
      reason: 'misleading_quantity',
      description: 'Sample administrative review ticket: please verify crate weight estimate before dispatch.',
      severity: 'low',
      status: 'open'
    }
  ]);

  // Force WiredTiger disk checkpoint so seeded data persists across abrupt Windows terminal closes
  await mongoose.connection.db
    .admin()
    .command({ fsync: 1 })
    .catch(() => {});

  return {
    usersCount: users.length,
    donationsCount: donations.length,
    requestsCount: requests.length,
    deliveriesCount: deliveries.length
  };
}

async function runCliSeed() {
  await connectDB();
  const summary = await seedDatabase({ clearExisting: true });
  console.log('[Seed] FoodLoop demo database seeded successfully:', summary);
  console.log('\n[Seed] Local-only Demo Credentials:');
  console.log('  Admin:     admin@foodloop.local     / Admin@123');
  console.log('  Donor:     donor@foodloop.local     / Donor@123  (verified)');
  console.log('  NGO:       ngo@foodloop.local       / Ngo@123    (verified)');
  console.log('  Volunteer: volunteer@foodloop.local / Volunteer@123 (verified)');
  console.log('  Pending Donor: pending.donor@foodloop.local / Donor@123');
  console.log('  Pending NGO:   pending.ngo@foodloop.local   / Ngo@123');
  await disconnectDB();
}

const isDirectExecution =
  process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;

if (isDirectExecution) {
  runCliSeed().catch((err) => {
    console.error('[Seed] Failed:', err);
    process.exit(1);
  });
}
