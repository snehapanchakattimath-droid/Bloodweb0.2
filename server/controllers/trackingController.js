import { asyncHandler } from '../utils/asyncHandler.js';
import {
  getTrackingSessionForUser,
  updateDonorLocation,
  updateSharingState,
  updateTrackingSessionStatus,
} from '../services/trackingService.js';

export const getTrackingSession = asyncHandler(async (req, res) => {
  const data = await getTrackingSessionForUser({
    id: req.params.id,
    user: req.user,
  });

  res.status(200).json({
    success: true,
    data,
  });
});

export const postTrackingLocation = asyncHandler(async (req, res) => {
  const data = await updateDonorLocation({
    id: req.params.id,
    user: req.user,
    lat: req.body.lat,
    lng: req.body.lng,
  });

  res.status(200).json({
    success: true,
    data,
  });
});

export const patchTrackingStatus = asyncHandler(async (req, res) => {
  const data = await updateTrackingSessionStatus({
    id: req.params.id,
    user: req.user,
    nextStatus: req.body.status,
  });

  res.status(200).json({
    success: true,
    message: `Tracking status updated to ${req.body.status}.`,
    data,
  });
});

export const patchTrackingSharing = asyncHandler(async (req, res) => {
  const data = await updateSharingState({
    id: req.params.id,
    user: req.user,
    sharing: req.body.sharing,
    permissionChoice: req.body.permissionChoice,
  });

  res.status(200).json({
    success: true,
    message: req.body.sharing ? 'Live location sharing started.' : 'Live location sharing stopped.',
    data,
  });
});
