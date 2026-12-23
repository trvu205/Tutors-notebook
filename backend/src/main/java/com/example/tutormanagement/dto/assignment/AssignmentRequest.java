package com.example.tutormanagement.dto.assignment;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.List;

@Getter
@Setter
public class AssignmentRequest {

    @NotBlank(message = "Tiêu đề bài tập không được để trống")
    @Size(max = 255, message = "Tiêu đề tối đa 255 ký tự")
    private String title;

    @Size(max = 2000, message = "Mô tả tối đa 2000 ký tự")
    private String description;

    // Không dùng @Future ở đây: DTO này dùng chung cho cả tạo mới lẫn sửa, mà khi sửa 1 bài đã
    // quá hạn (VD chỉ sửa lỗi chính tả tiêu đề) thì deadline cũ đương nhiên nằm trong quá khứ.
    // Quy tắc "deadline phải ở tương lai" được kiểm tra ở AssignmentService.create/update.
    @NotNull(message = "Deadline không được để trống")
    private LocalDateTime deadline;

    // Không bắt buộc — môn phải thuộc giáo viên đang đăng nhập (kiểm tra ở AssignmentService)
    private Long subjectId;

    // Đề có cấu trúc. null = giữ nguyên câu hỏi hiện có (client cũ / form sửa nhanh không gửi field này);
    // [] = xóa hết câu hỏi. Có câu hỏi thì tổng điểm phải đúng 10 (kiểm tra ở AssignmentService).
    @Valid
    @Size(max = 30, message = "Tối đa 30 câu hỏi")
    private List<QuestionRequest> questions;
}
