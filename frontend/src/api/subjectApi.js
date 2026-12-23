import axiosClient from "./axiosClient.js";

export function notifySubjectChange() {
  if (typeof window !== "undefined") window.dispatchEvent(new Event("tutor:subjects-changed"));
}

export const subjectApi = {
  getAll: () => axiosClient.get("/subjects"),
  create: (data) => axiosClient.post("/subjects", data),
  update: (id, data) => axiosClient.put(`/subjects/${id}`, data),
  delete: (id) => axiosClient.delete(`/subjects/${id}`),
  // Tái dùng môn trùng tên để thao tác thử lại không tạo thêm bản sao.
  findOrCreate: async (name) => {
    const normalized = name.trim();
    const { data } = await subjectApi.getAll();
    const existing = data.find((subject) => subject.name.trim().toLocaleLowerCase("vi") === normalized.toLocaleLowerCase("vi"));
    return existing || (await subjectApi.create({ name: normalized })).data;
  },
  // Đọc danh sách hiện tại trước khi thêm, tránh ghi đè các môn khác của học sinh.
  addToStudent: async (studentId, subjectId) => {
    const { data } = await axiosClient.get(`/students/${studentId}`);
    const ids = data.subjects.map((subject) => subject.id);
    if (!ids.includes(subjectId)) {
      await axiosClient.put(`/students/${studentId}/subjects`, { subjectIds: [...ids, subjectId] });
    }
  },
};
