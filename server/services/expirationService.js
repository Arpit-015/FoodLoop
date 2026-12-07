import Donation from '../models/Donation.js';
import { ACTIVE_DISCOVERABLE_STATUSES, DONATION_STATUSES } from '../constants/domain.js';

export async function expireOverdueDonations(extraFilter = {}) {
  const now = new Date();
  const filter = {
    ...extraFilter,
    status: { $in: ACTIVE_DISCOVERABLE_STATUSES },
    consumeBefore: { $lte: now }
  };

  const result = await Donation.updateMany(filter, {
    $set: { status: DONATION_STATUSES.EXPIRED },
    $push: {
      statusHistory: {
        status: DONATION_STATUSES.EXPIRED,
        changedBy: null,
        changedAt: now,
        note: 'Automatically marked expired after consume-before deadline passed.'
      }
    }
  });

  return result.modifiedCount || 0;
}
