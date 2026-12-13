import * as notificationService from '../services/notification.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.listUserNotifications({
    userId: req.user._id,
    unreadOnly: req.query.unreadOnly,
    page: req.query.page,
    limit: req.query.limit,
  });
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const getUnreadCount = asyncHandler(async (req, res) => {
  const result = await notificationService.getUnreadCount({
    userId: req.user._id,
  });
  res.status(200).json({
    success: true,
    data: result,
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markNotificationAsRead({
    userId: req.user._id,
    notificationId: req.params.id,
  });
  res.status(200).json({
    success: true,
    message: 'Notification marked as read.',
    data: notification,
  });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllNotificationsAsRead({
    userId: req.user._id,
  });
  res.status(200).json({
    success: true,
    message: 'All notifications marked as read.',
    data: result,
  });
});
