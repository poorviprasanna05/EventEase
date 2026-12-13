import { Notification } from '../models/Notification.js';
import { ApiError } from '../utils/ApiError.js';
import { formatCollegeDateTime } from '../utils/timezone.js';

export async function listUserNotifications({ userId, unreadOnly = false, page = 1, limit = 20 }) {
  const filter = { userId };
  if (unreadOnly) {
    filter.isRead = false;
  }

  const skip = (page - 1) * limit;

  const [notifications, total, unreadCount] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
    Notification.countDocuments({ userId, isRead: false }),
  ]);

  const formatted = notifications.map((doc) => {
    const obj = doc.toObject();
    return {
      ...obj,
      createdAtIST: formatCollegeDateTime(obj.createdAt)?.display,
    };
  });

  return {
    notifications: formatted,
    unreadCount,
    pagination: {
      page,
      limit,
      total,
      totalPages: Math.ceil(total / limit) || 1,
    },
  };
}

export async function getUnreadCount({ userId }) {
  const unreadCount = await Notification.countDocuments({ userId, isRead: false });
  return { unreadCount };
}

export async function markNotificationAsRead({ userId, notificationId }) {
  const notification = await Notification.findOne({ _id: notificationId, userId });
  if (!notification) {
    throw new ApiError(404, 'Notification not found.', {
      code: 'NOTIFICATION_NOT_FOUND',
    });
  }

  if (!notification.isRead) {
    notification.isRead = true;
    notification.readAt = new Date();
    await notification.save();
  }

  return notification;
}

export async function markAllNotificationsAsRead({ userId }) {
  const result = await Notification.updateMany(
    { userId, isRead: false },
    { $set: { isRead: true, readAt: new Date() } }
  );

  return {
    updatedCount: result.modifiedCount ?? 0,
  };
}
