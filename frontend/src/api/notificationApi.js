import axiosClient from "./axiosClient";

export const notificationApi = {
  getAll: () => axiosClient.get("/notifications"),
  getUnreadCount: () => axiosClient.get("/notifications/unread-count"),
  markAsRead: (id) => axiosClient.patch(`/notifications/${id}/read`),
  markAllAsRead: () => axiosClient.patch("/notifications/read-all"),
};
