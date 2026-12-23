package com.example.tutormanagement.dto.ai;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

/** Yêu cầu tạo bản nháp bài tập bằng AI cho 1 học sinh (form "Tạo bằng AI" trong AssignmentForm). */
@Getter
@Setter
public class AiAssignmentDraftRequest {

    // Không bắt buộc; nếu có phải là môn của giáo viên đang đăng nhập
    private Long subjectId;

    @NotBlank(message = "Hãy nhập chủ đề bài tập")
    @Size(max = 300, message = "Chủ đề tối đa 300 ký tự")
    private String topic;

    @Size(max = 100, message = "Trình độ/lớp tối đa 100 ký tự")
    private String level;

    @Pattern(regexp = "EASY|MEDIUM|HARD|MIXED", message = "Độ khó không hợp lệ")
    private String difficulty = "MEDIUM";

    @NotNull(message = "Hãy chọn số câu")
    @Min(value = 1, message = "Tối thiểu 1 câu")
    @Max(value = 20, message = "Tối đa 20 câu mỗi lần tạo")
    private Integer questionCount;

    @Size(max = 200, message = "Dạng câu hỏi tối đa 200 ký tự")
    private String questionTypes;

    @Size(max = 2000, message = "Yêu cầu bổ sung tối đa 2000 ký tự")
    private String requirements;

    // Dùng điểm và nhận xét đã chấm gần đây của học sinh để cá nhân hóa
    private boolean useHistory;

    // Kỹ năng cần luyện (thường được điền sẵn từ báo cáo tiến bộ)
    @Size(max = 1000, message = "Kỹ năng cần luyện tối đa 1000 ký tự")
    private String focusSkills;
}
