package com.example.tutormanagement.dto.comment;

import com.example.tutormanagement.entity.Comment;
import com.example.tutormanagement.entity.CommentVisibility;
import lombok.Builder;
import lombok.Getter;

import java.time.LocalDateTime;

@Getter
@Builder
public class CommentResponse {
    private Long id;
    private String content;
    private String teacherName;
    private CommentVisibility visibility;
    private LocalDateTime createdAt;

    public static CommentResponse fromEntity(Comment c) {
        return CommentResponse.builder()
                .id(c.getId())
                .content(c.getContent())
                .teacherName(c.getTeacher().getName())
                .visibility(c.getVisibility())
                .createdAt(c.getCreatedAt())
                .build();
    }
}
