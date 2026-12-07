import User from '../models/User.js';
import { ROLES } from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';

function applyProfileFields(user, body) {
  if (body.name !== undefined) user.name = body.name.trim();
  if (body.phone !== undefined) user.phone = body.phone.trim();
  if (body.avatarUrl !== undefined) user.avatarUrl = body.avatarUrl.trim();

  if (body.address && typeof body.address === 'object') {
    const allowedAddressKeys = ['street', 'city', 'state', 'postalCode', 'country'];
    for (const key of allowedAddressKeys) {
      if (body.address[key] !== undefined) {
        user.address[key] = String(body.address[key]).trim();
      }
    }
  }

  if (body.location && Array.isArray(body.location.coordinates)) {
    user.location = {
      type: 'Point',
      coordinates: body.location.coordinates.map(Number)
    };
  }

  if (user.role === ROLES.DONOR && body.donorProfile) {
    const keys = ['organizationName', 'donorType', 'fssaiOrLicenseNumber', 'operatingHours'];
    for (const key of keys) {
      if (body.donorProfile[key] !== undefined) {
        user.donorProfile[key] = body.donorProfile[key];
      }
    }
  }

  if (user.role === ROLES.NGO && body.ngoProfile) {
    const keys = [
      'organizationName',
      'registrationNumber',
      'ngoType',
      'capacityMealsPerDay',
      'preferredFoodTypes',
      'serviceRadiusKm',
      'contactPerson'
    ];
    for (const key of keys) {
      if (body.ngoProfile[key] !== undefined) {
        user.ngoProfile[key] = body.ngoProfile[key];
      }
    }
  }

  if (user.role === ROLES.VOLUNTEER && body.volunteerProfile) {
    const keys = ['vehicleType', 'vehicleNumber', 'availabilityStatus', 'serviceRadiusKm'];
    for (const key of keys) {
      if (body.volunteerProfile[key] !== undefined) {
        user.volunteerProfile[key] = body.volunteerProfile[key];
      }
    }
  }
}

export const getProfile = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toJSON()
  });
});

export const updateProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  applyProfileFields(user, req.body);
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Profile updated successfully.',
    user: user.toJSON()
  });
});

export const updateOrganizationDetails = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id);
  if (!user) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  const updateBody = {
    address: req.body.address,
    location: req.body.location
  };

  if (user.role === ROLES.DONOR) {
    updateBody.donorProfile = req.body.donorProfile || req.body;
  } else if (user.role === ROLES.NGO) {
    updateBody.ngoProfile = req.body.ngoProfile || req.body;
  } else {
    throw new AppError(
      403,
      'Only donors and NGOs can submit organization details.',
      'FORBIDDEN'
    );
  }

  applyProfileFields(user, updateBody);
  await user.save();

  res.status(200).json({
    success: true,
    message: 'Organization details updated successfully.',
    user: user.toJSON()
  });
});

export const getPublicUserProfile = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id).select(
    'name role verificationStatus address.city donorProfile.organizationName donorProfile.donorType ngoProfile.organizationName ngoProfile.ngoType ngoProfile.preferredFoodTypes volunteerProfile.vehicleType averageRating totalRatings createdAt'
  );

  if (!user) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  res.status(200).json({
    success: true,
    user
  });
});
