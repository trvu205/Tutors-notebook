import axiosClient from "./axiosClient";

export const commentApi = {
  getAllForStudent: (studentId) => axiosClient.get(`/students/${studentId}/comments`),
  create: (studentId, data) => axiosClient.post(`/students/${studentId}/comments`, data),

  // STUDENT tự xem nhận xét của mình
  getAllForCurrentStudent: () => axiosClient.get("/student/comments"),
};