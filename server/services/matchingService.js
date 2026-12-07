import {
  ACTIVE_DISCOVERABLE_STATUSES,
  VERIFICATION_STATUSES
} from '../constants/domain.js';

const EARTH_RADIUS_KM = 6371;

function toRad(deg) {
  return (deg * Math.PI) / 180;
}

export function haversineDistanceKm(coordsA, coordsB) {
  if (!Array.isArray(coordsA) || !Array.isArray(coordsB)) {
    return null;
  }
  const [lng1, lat1] = coordsA;
  const [lng2, lat2] = coordsB;
  if (
    !Number.isFinite(lng1) ||
    !Number.isFinite(lat1) ||
    !Number.isFinite(lng2) ||
    !Number.isFinite(lat2)
  ) {
    return null;
  }

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_KM * c * 100) / 100;
}

export function checkDonationSafetyEligibility(donation, referenceDate = new Date()) {
  const reasons = [];

  if (!donation) {
    return { eligible: false, reasons: ['Donation not found'] };
  }
  if (!ACTIVE_DISCOVERABLE_STATUSES.includes(donation.status)) {
    reasons.push(`Status "${donation.status}" is not open for matching`);
  }
  if ((donation.remainingQuantity || 0) <= 0) {
    reasons.push('No remaining quantity left');
  }
  if (!donation.consumeBefore || new Date(donation.consumeBefore) <= referenceDate) {
    reasons.push('Consume-before deadline has passed');
  }
  if (donation.isFlagged) {
    reasons.push('Listing is flagged for administrative safety review');
  }
  if (!donation.safetyDeclaration?.donorConfirmed) {
    reasons.push('Donor safety declaration missing');
  }
  if (
    donation.donor &&
    typeof donation.donor === 'object' &&
    donation.donor.verificationStatus &&
    donation.donor.verificationStatus !== VERIFICATION_STATUSES.VERIFIED
  ) {
    reasons.push('Donor organization is not yet verified');
  }

  return {
    eligible: reasons.length === 0,
    reasons
  };
}

export function computeMatchScore(donation, ngoUser, referenceDate = new Date()) {
  const safety = checkDonationSafetyEligibility(donation, referenceDate);
  if (!safety.eligible) {
    return {
      eligible: false,
      totalScore: 0,
      distanceScore: 0,
      quantityScore: 0,
      deadlineScore: 0,
      preferenceScore: 0,
      distanceKm: null,
      explanation: `Safety check failed: ${safety.reasons.join('; ')}.`
    };
  }

  const ngoCoords = ngoUser?.location?.coordinates;
  const donationCoords = donation?.location?.coordinates;
  const distanceKm = haversineDistanceKm(ngoCoords, donationCoords);
  const serviceRadiusKm = ngoUser?.ngoProfile?.serviceRadiusKm || 15;

  // 1. Normalized Distance Score (0 - 100)
  let distanceScore = 50;
  if (distanceKm !== null) {
    if (distanceKm <= 1) {
      distanceScore = 100;
    } else if (distanceKm <= serviceRadiusKm) {
      distanceScore = Math.round(100 - 40 * (distanceKm / serviceRadiusKm));
    } else if (distanceKm <= serviceRadiusKm * 2) {
      distanceScore = Math.round(
        60 * (1 - (distanceKm - serviceRadiusKm) / serviceRadiusKm)
      );
    } else {
      distanceScore = 0;
    }
  }

  // 2. Normalized Quantity Compatibility Score (0 - 100)
  const capacity = Math.max(1, ngoUser?.ngoProfile?.capacityMealsPerDay || 100);
  const ratio =
    donation.quantity > 0
      ? (donation.remainingQuantity / donation.quantity) * (donation.estimatedMeals || donation.remainingQuantity)
      : donation.estimatedMeals || 1;
  const availableMeals = Math.max(1, Math.round(ratio));
  const capacityRatio = availableMeals / capacity;

  let quantityScore;
  if (capacityRatio >= 0.2 && capacityRatio <= 0.85) {
    quantityScore = 100;
  } else if (capacityRatio > 0.85 && capacityRatio <= 1.15) {
    quantityScore = 88;
  } else if (capacityRatio < 0.2) {
    quantityScore = Math.max(45, Math.round(45 + (capacityRatio / 0.2) * 55));
  } else {
    quantityScore = Math.max(25, Math.round(100 / capacityRatio));
  }

  // 3. Normalized Deadline Suitability Score (0 - 100)
  const hoursRemaining = Math.max(
    0,
    (new Date(donation.consumeBefore).getTime() - referenceDate.getTime()) / 3600000
  );
  const estimatedTransitHours = Math.max(0.75, 0.5 + (distanceKm ?? 5) / 20);

  let deadlineScore;
  let deadlineLabel;
  if (hoursRemaining < estimatedTransitHours) {
    deadlineScore = Math.max(10, Math.round(35 * (hoursRemaining / estimatedTransitHours)));
    deadlineLabel = `tight window (${hoursRemaining.toFixed(1)}h left vs ~${estimatedTransitHours.toFixed(1)}h pickup buffer)`;
  } else if (hoursRemaining <= 4) {
    deadlineScore = 98;
    deadlineLabel = `urgent priority (${hoursRemaining.toFixed(1)}h remaining — rescue soon)`;
  } else if (hoursRemaining <= 12) {
    deadlineScore = 90;
    deadlineLabel = `comfortable window (${hoursRemaining.toFixed(1)}h remaining)`;
  } else {
    deadlineScore = 82;
    deadlineLabel = `ample shelf window (${hoursRemaining.toFixed(1)}h remaining)`;
  }

  // 4. Normalized Food Preference Score (0 - 100)
  const preferredTypes = ngoUser?.ngoProfile?.preferredFoodTypes || [];
  let preferenceScore;
  let preferenceLabel;
  if (preferredTypes.length === 0) {
    preferenceScore = 75;
    preferenceLabel = 'no dietary restriction set';
  } else if (preferredTypes.includes(donation.foodType)) {
    preferenceScore = 100;
    preferenceLabel = `matches preferred type (${donation.foodType})`;
  } else if (preferredTypes.includes('veg') && donation.foodType === 'vegan') {
    preferenceScore = 95;
    preferenceLabel = 'vegan listing compatible with vegetarian preference';
  } else {
    preferenceScore = 20;
    preferenceLabel = `outside preferred food types (${donation.foodType})`;
  }

  const totalScore = Math.round(
    0.35 * distanceScore +
      0.25 * quantityScore +
      0.25 * deadlineScore +
      0.15 * preferenceScore
  );

  const distText =
    distanceKm !== null
      ? `${distanceKm} km away (within ${serviceRadiusKm} km target radius)`
      : 'distance unavailable';

  const explanation = [
    `Safety checks passed (unexpired, verified donor, storage declared).`,
    `Distance: ${distText} [${distanceScore}/100].`,
    `Quantity: ~${availableMeals} meals vs ${capacity}/day capacity [${quantityScore}/100].`,
    `Deadline: ${deadlineLabel} [${deadlineScore}/100].`,
    `Preference: ${preferenceLabel} [${preferenceScore}/100].`
  ].join(' ');

  return {
    eligible: true,
    totalScore,
    distanceScore,
    quantityScore,
    deadlineScore,
    preferenceScore,
    distanceKm,
    availableMealsEstimate: availableMeals,
    explanation
  };
}
