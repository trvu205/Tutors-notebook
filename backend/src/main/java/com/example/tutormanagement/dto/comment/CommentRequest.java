package com.example.tutormanagement.dto.comment;

import com.example.tutormanagement.entity.CommentVisibility;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class CommentRequest {

    @NotBlank(message = "Nội dung nhận xét không được để trống")
    @Size(max = 2000, message = "Nội dung tối đa 2000 ký tự")
    private String content;

    // Không @NotNull — nếu client không gửi (VD code cũ), Service tự mặc định PUBLIC
    // để giữ hành vi tương thích ngược.
    private CommentVisibility visibility;
}
