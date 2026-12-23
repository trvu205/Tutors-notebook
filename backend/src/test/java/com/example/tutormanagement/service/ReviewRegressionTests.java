package com.example.tutormanagement.service;

import com.example.tutormanagement.entity.*;
import com.example.tutormanagement.exception.*;
import com.example.tutormanagement.repository.StoredFileRepository;
import com.example.tutormanagement.repository.SubmissionRepository;
import com.example.tutormanagement.dto.submission.GradeRequest;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;
import org.springframework.mock.web.MockMultipartFile;
import java.nio.file.*;
import java.io.*;
import java.util.*;
import java.util.concurrent.atomic.AtomicBoolean;
import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

class ReviewRegressionTests {
    @Test void rejectsSampleOrWeakJwtSecrets() {
        for (String secret : new String[]{"", "short", "CHANGE_THIS_TO_A_LONG_RANDOM_SECRET_BEFORE_PRODUCTION"}) {
            assertThatThrownBy(() -> new com.example.tutormanagement.security.JwtService(secret, 1000))
                    .isInstanceOf(IllegalArgumentException.class);
        }
        assertThatThrownBy(() -> new com.example.tutormanagement.security.JwtService("test-key-".repeat(8), 0))
                .isInstanceOf(IllegalArgumentException.class);
    }
    @Test void signsAndValidatesJwtWithUtf8Secret() {
        var jwt = new com.example.tutormanagement.security.JwtService("khóa-kiểm-thử-".repeat(5), 60_000);
        var token = jwt.generateToken(2L, Role.TEACHER, 3L, null);
        assertThat(jwt.parseClaims(token).getSubject()).isEqualTo("2");
        var other = new com.example.tutormanagement.security.JwtService("another-test-key-".repeat(5), 60_000);
        assertThatThrownBy(() -> other.parseClaims(token)).isInstanceOf(io.jsonwebtoken.JwtException.class);
    }
    @TempDir Path directory;
    @Test void teacherMaterialCannotBeGraded() {
        var repository = mock(SubmissionRepository.class);
        var item = Submission.builder().submittedByRole(Role.TEACHER).build();
        when(repository.findByIdAndAssignmentStudentTeacherId(1L,2L)).thenReturn(Optional.of(item));
        var notifications = mock(NotificationService.class);
        var service = new SubmissionService(repository,mock(AssignmentService.class),mock(FileStorageService.class),notifications);
        assertThatThrownBy(() -> service.grade(1L,new GradeRequest(),2L)).isInstanceOf(BadRequestException.class);
        verify(repository,never()).save(any()); verifyNoInteractions(notifications);
    }
    @Test void overlongSubmissionNoteIsRejectedBeforeWritingFile() {
        var assignments = mock(AssignmentService.class); var storage = mock(FileStorageService.class);
        when(assignments.findOwnedByTeacherOrThrow(1L,2L)).thenReturn(new Assignment());
        var service = new SubmissionService(mock(SubmissionRepository.class),assignments,storage,mock(NotificationService.class));
        assertThatThrownBy(() -> service.submitAsTeacher(1L,"x".repeat(2001),null,2L)).isInstanceOf(BadRequestException.class);
        verifyNoInteractions(storage);
    }
    @Test void rejectsDisguisedFilesAndLongNamesWithoutOrphans() throws Exception {
        var files = mock(StoredFileRepository.class); var storage = new FileStorageService(files, directory.toString());
        assertThatThrownBy(() -> storage.store(new MockMultipartFile("file","fake.pdf","application/pdf","not a PDF".getBytes()))).isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> storage.store(new MockMultipartFile("file","x".repeat(256)+".pdf","application/pdf","%PDF-1.7".getBytes()))).isInstanceOf(BadRequestException.class);
        verifyNoInteractions(files);
    }
    @Test void validFileStreamIsClosedAndPathTraversalRejected() throws Exception {
        var files = mock(StoredFileRepository.class); var storage = new FileStorageService(files, directory.toString()); var closed = new AtomicBoolean();
        var file = new MockMultipartFile("file","valid.pdf","application/pdf","%PDF-1.7\nfixture".getBytes()) {
            @Override public InputStream getInputStream() throws IOException {
                return new ByteArrayInputStream(getBytes()) { @Override public void close() { closed.set(true); } };
            }
        };
        String stored = storage.store(file);
        assertThat(closed).isTrue(); assertThat(stored).endsWith(".pdf");
        verify(files).save(argThat(f -> f.getName().equals(stored) && new String(f.getData()).equals("%PDF-1.7\nfixture")));
        assertThatThrownBy(() -> storage.load("../outside.pdf")).isInstanceOf(BadRequestException.class);
    }
    @Test void relativeUploadDirIsAnchoredToBackendFromProjectRoot() throws Exception {
        Path root = Files.createDirectories(directory.resolve("project"));
        Files.createDirectories(root.resolve("backend"));
        Files.writeString(root.resolve("backend/pom.xml"), "<project/>");
        // Chạy từ gốc dự án -> vẫn dùng backend/uploads
        assertThat(FileStorageService.resolveUploadDir("./uploads", root)).isEqualTo(root.resolve("backend/uploads").toAbsolutePath().normalize());
        // Chạy trong backend/ -> backend/uploads (cùng 1 thư mục)
        assertThat(FileStorageService.resolveUploadDir("./uploads", root.resolve("backend"))).isEqualTo(root.resolve("backend/uploads").toAbsolutePath().normalize());
        // Đường dẫn tuyệt đối giữ nguyên
        Path absolute = directory.resolve("abs").toAbsolutePath();
        assertThat(FileStorageService.resolveUploadDir(absolute.toString(), root)).isEqualTo(absolute.normalize());
    }
}
