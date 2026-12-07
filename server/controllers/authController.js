import User from '../models/User.js';
import { PUBLIC_REGISTER_ROLES, ROLES } from '../constants/domain.js';
import { AppError, asyncHandler } from '../middleware/errorHandler.js';
import { signAuthToken } from '../utils/jwt.js';

function sanitizeRoleProfileOnRegister(role, body) {
  const payload = {};

  if (role === ROLES.DONOR && body.donorProfile) {
    payload.donorProfile = {
      organizationName: body.donorProfile.organizationName || body.organizationName || body.name,
      donorType: body.donorProfile.donorType || 'restaurant',
      fssaiOrLicenseNumber: body.donorProfile.fssaiOrLicenseNumber || '',
      operatingHours: body.donorProfile.operatingHours || ''
    };
  } else if (role === ROLES.DONOR) {
    payload.donorProfile = {
      organizationName: body.organizationName || body.name,
      donorType: 'restaurant'
    };
  }

  if (role === ROLES.NGO && body.ngoProfile) {
    payload.ngoProfile = {
      organizationName: body.ngoProfile.organizationName || body.organizationName || body.name,
      registrationNumber: body.ngoProfile.registrationNumber || '',
      ngoType: body.ngoProfile.ngoType || 'ngo',
      capacityMealsPerDay: body.ngoProfile.capacityMealsPerDay || 100,
      preferredFoodTypes: body.ngoProfile.preferredFoodTypes || ['veg', 'vegan'],
      serviceRadiusKm: body.ngoProfile.serviceRadiusKm || 15,
      contactPerson: body.ngoProfile.contactPerson || body.name
    };
  } else if (role === ROLES.NGO) {
    payload.ngoProfile = {
      organizationName: body.organizationName || body.name,
      ngoType: 'ngo',
      contactPerson: body.name
    };
  }

  if (role === ROLES.VOLUNTEER && body.volunteerProfile) {
    payload.volunteerProfile = {
      vehicleType: body.volunteerProfile.vehicleType || 'two_wheeler',
      vehicleNumber: body.volunteerProfile.vehicleNumber || '',
      availabilityStatus: body.volunteerProfile.availabilityStatus || 'available',
      serviceRadiusKm: body.volunteerProfile.serviceRadiusKm || 15
    };
  }

  return payload;
}

export const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, phone, address, location } = req.body;

  if (!PUBLIC_REGISTER_ROLES.includes(role)) {
    throw new AppError(
      403,
      'Public registration is only permitted for donor, ngo, or volunteer roles.',
      'ROLE_NOT_ALLOWED'
    );
  }

  const normalizedEmail = email.toLowerCase().trim();
  const existingUser = await User.findOne({ email: normalizedEmail });
  if (existingUser) {
    throw new AppError(409, 'An account with this email already exists.', 'EMAIL_EXISTS');
  }

  const passwordHash = await User.hashPassword(password);
  const roleProfiles = sanitizeRoleProfileOnRegister(role, req.body);

  const userDoc = await User.create({
    name: name.trim(),
    email: normalizedEmail,
    passwordHash,
    role,
    phone: phone.trim(),
    address: address || {},
    ...(location ? { location } : {}),
    ...roleProfiles,
    lastLoginAt: new Date()
  });

  const token = signAuthToken(userDoc);
  const user = userDoc.toJSON();

  res.status(201).json({
    success: true,
    message: 'Registration successful.',
    token,
    user
  });
});

export const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const normalizedEmail = email.toLowerCase().trim();

  const userDoc = await User.findOne({ email: normalizedEmail }).select('+passwordHash');
  if (!userDoc) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  if (!userDoc.isActive) {
    throw new AppError(
      403,
      'Your account has been suspended by an administrator.',
      'ACCOUNT_SUSPENDED'
    );
  }

  const isPasswordValid = await userDoc.comparePassword(password);
  if (!isPasswordValid) {
    throw new AppError(401, 'Invalid email or password.', 'INVALID_CREDENTIALS');
  }

  userDoc.lastLoginAt = new Date();
  await userDoc.save();

  const token = signAuthToken(userDoc);
  const user = userDoc.toJSON();

  res.status(200).json({
    success: true,
    message: 'Login successful.',
    token,
    user
  });
});

export const getMe = asyncHandler(async (req, res) => {
  res.status(200).json({
    success: true,
    user: req.user.toJSON()
  });
});

export const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;

  const userDoc = await User.findById(req.user._id).select('+passwordHash');
  if (!userDoc) {
    throw new AppError(404, 'User not found.', 'NOT_FOUND');
  }

  const isCurrentValid = await userDoc.comparePassword(currentPassword);
  if (!isCurrentValid) {
    throw new AppError(401, 'Current password is incorrect.', 'INVALID_CREDENTIALS');
  }

  userDoc.passwordHash = await User.hashPassword(newPassword);
  await userDoc.save();

  res.status(200).json({
    success: true,
    message: 'Password updated successfully.'
  });
});
