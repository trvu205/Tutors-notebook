import axiosClient from "./axiosClient";

export const dashboardApi = {
  get: () => axiosClient.get("/dashboard"),

  // STUDENT tự xem thống kê của mình
  getForStudent: () => axiosClient.get("/student/dashboard"),
};