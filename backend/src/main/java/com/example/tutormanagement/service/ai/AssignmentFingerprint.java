package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.entity.Assignment;
import com.example.tutormanagement.entity.AssignmentQuestion;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;

/**
 * Dấu vân tay của đề bài + đáp án/thang điểm. Lưu kèm bản nháp chấm AI; khi giáo viên sửa đề/đáp án sau đó,
 * dấu vân tay đổi -> FE cảnh báo "bản nháp được chấm theo phiên bản đề cũ".
 */
public final class AssignmentFingerprint {

    private AssignmentFingerprint() {}

    public static String of(Assignment a) {
        StringBuilder source = new StringBuilder()
                .append(a.getTitle()).append('\u0000')
                .append(a.getDescription() == null ? "" : a.getDescription()).append('\u0000');
        for (AssignmentQuestion q : a.getQuestions()) {
            source.append(q.getContent()).append('\u0001')
                    .append(q.getPoints() == null ? "" : q.getPoints().stripTrailingZeros().toPlainString()).append('\u0001')
                    .append(q.getAnswer() == null ? "" : q.getAnswer()).append('\u0001')
                    .append(q.getExplanation() == null ? "" : q.getExplanation()).append('\u0000');
        }
        try {
            byte[] hash = MessageDigest.getInstance("SHA-256").digest(source.toString().getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(hash);
        } catch (NoSuchAlgorithmException e) {
            throw new IllegalStateException(e);
        }
    }
}
