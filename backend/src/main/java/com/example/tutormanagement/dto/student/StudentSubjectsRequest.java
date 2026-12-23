package com.example.tutormanagement.dto.student;

import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.Positive;
import lombok.Getter;
import lombok.Setter;

import java.util.List;
import java.util.Map;

@Getter
@Setter
public class StudentSubjectsRequest {

    @NotNull(message = "Danh sách môn học không được để trống (có thể là mảng rỗng)")
    @Size(max = 100)
    private List<@NotNull @Positive Long> subjectIds;

    // Bỏ qua trường này ở client cũ sẽ giữ nguyên màu hiện tại.
    @Size(max = 100)
    private Map<@NotNull @Positive Long, @NotNull @Pattern(regexp = "^#[0-9a-fA-F]{6}$",
            message = "Màu môn học phải có dạng #RRGGBB") String> subjectColors;
}
