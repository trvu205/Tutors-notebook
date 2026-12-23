/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/service/StudentService.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Service xử lý toàn bộ logic nghiệp vụ (Business Logic) liên quan đến Học sinh:
 *      + Thêm / Sửa / Xóa học sinh, kiểm tra quyền sở hữu của Giáo viên (chống truy cập chéo dữ liệu).
 *      + Tự động tạo tài khoản đăng nhập cho học sinh:
 *        * Chuyển họ tên tiếng Việt có dấu thành username không dấu + 4 số ngẫu nhiên (VD: "Nguyễn Văn A" ➔ "nguyenvana1234").
 *        * Sinh mật khẩu ngẫu nhiên an toàn 8 ký tự (chữ hoa, chữ thường, chữ số).
 *        * Mã hóa mật khẩu bằng BCryptPasswordEncoder và lưu vào bảng `users`.
 *      + Gán và cập nhật danh sách môn học theo học.
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: StudentController.
 *    - Gọi các Repository: StudentRepository, TeacherRepository, UserRepository, SubjectRepository.
 *    - Luồng dữ liệu: Controller gọi Service ➔ Kiểm tra ràng buộc và quyền ➔ Thao tác CSDL trong Transaction ➔ Chuyển đổi Entity sang DTO trả về.
 * ============================================================
 */
package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.student.StudentAccountResponse;
import com.example.tutormanagement.dto.student.StudentRequest;
import com.example.tutormanagement.dto.student.StudentResponse;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Subject;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.entity.User;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ResourceNotFoundException;
import com.example.tutormanagement.repository.NotificationRepository;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.repository.SubmissionRepository;
import com.example.tutormanagement.repository.TeacherRepository;
import com.example.tutormanagement.repository.TuitionPaymentRepository;
import com.example.tutormanagement.repository.UserRepository;
import com.example.tutormanagement.security.TokenVersionService;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.text.Normalizer;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.regex.Pattern;
import java.util.stream.Collectors;

@Service
@RequiredArgsConstructor
@Transactional
public class StudentService {

    private static final String PASSWORD_CHARS = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKMNPQRSTUVWXYZ23456789";
    private static final SecureRandom RANDOM = new SecureRandom();

    private final StudentRepository studentRepository;
    private final TeacherRepository teacherRepository;
    private final UserRepository userRepository;
    private final TuitionPaymentRepository tuitionPaymentRepository;
    private final NotificationRepository notificationRepository;
    private final SubmissionRepository submissionRepository;
    private final FileStorageService fileStorageService;
    private final PasswordEncoder passwordEncoder;
    private final SubjectService subjectService;
    private final TokenVersionService tokenVersionService;

    public List<StudentResponse> getAllForTeacher(Long teacherId) {
        return studentRepository.findWithSubjectsByTeacherId(teacherId).stream()
                .map(StudentResponse::fromEntity)
                .toList();
    }

    public StudentResponse getByIdForTeacher(Long studentId, Long teacherId) {
        return StudentResponse.fromEntity(findOwnedOrThrow(studentId, teacherId));
    }

       public StudentResponse create(StudentRequest req, Long teacherId) {
        Teacher teacher = teacherRepository.findById(teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy giáo viên"));

        Student student = Student.builder()
                .name(req.getName())
                .dateOfBirth(req.getDateOfBirth())
                .phone(req.getPhone())
                .address(req.getAddress())
                .pricePerSession(req.getPricePerSession())
                .teacher(teacher)
                .build();

        if (req.getSubjectIds() != null) {
            student.setSubjects(req.getSubjectIds().stream()
                    .map(id -> subjectService.findOwnedOrThrow(id, teacherId))
                    .collect(Collectors.toSet()));
        }

        return StudentResponse.fromEntity(studentRepository.save(student));
    }

    public StudentResponse update(Long studentId, StudentRequest req, Long teacherId) {
        Student student = findOwnedOrThrow(studentId, teacherId);
        student.setName(req.getName());
        student.setDateOfBirth(req.getDateOfBirth());
        student.setPhone(req.getPhone());
        student.setAddress(req.getAddress());
        student.setPricePerSession(req.getPricePerSession());
        return StudentResponse.fromEntity(studentRepository.save(student));
    }

    public void delete(Long studentId, Long teacherId) {
        Student student = findOwnedOrThrow(studentId, teacherId);
        User account = student.getUser();
        // Lấy danh sách file bài nộp TRƯỚC khi cascade xóa Submission khỏi DB
        List<String> submissionFiles = submissionRepository.findFileUrlsByStudentId(student.getId());

        // TuitionPayment không nằm trong cascade của Student -> xóa trước để tránh lỗi khóa ngoại
        tuitionPaymentRepository.deleteAllByStudentId(student.getId());
        studentRepository.delete(student); // cascade: sessions, assignments (+ submissions), comments

        // Xóa luôn tài khoản đăng nhập của học sinh (nếu có), không để lại User "mồ côi"
        // vẫn đăng nhập được nhưng không gắn với học sinh nào.
        if (account != null) {
            studentRepository.flush(); // students.user_id phải được xóa trước khi xóa users
            notificationRepository.deleteAllByRecipientId(account.getId());
            userRepository.delete(account);
            tokenVersionService.evictAfterCommit(account.getId()); // token của học sinh đã xóa bị từ chối ngay
        }

        fileStorageService.deleteAfterCommit(submissionFiles);
    }

    // Set lại toàn bộ danh sách môn học của 1 học sinh. Mỗi subjectId phải thuộc về
    // chính teacher đang đăng nhập — tránh 1 giáo viên gán nhầm/cố ý môn của giáo viên khác.
    public StudentResponse updateSubjects(Long studentId, List<Long> subjectIds, Long teacherId) {
        return updateSubjects(studentId, subjectIds, null, teacherId);
    }

    public StudentResponse updateSubjects(Long studentId, List<Long> subjectIds, Map<Long, String> colors, Long teacherId) {
        Student student = findOwnedOrThrow(studentId, teacherId);

        Set<Subject> subjects = subjectIds.stream()
                .map(subjectId -> subjectService.findOwnedOrThrow(subjectId, teacherId))
                .collect(Collectors.toSet());

        if (colors != null && !subjectIds.containsAll(colors.keySet())) {
            throw new BadRequestException("Chỉ chọn màu cho môn đã gán cho học sinh");
        }
        student.setSubjects(subjects);
        student.getSubjectColors().keySet().retainAll(subjectIds);
        if (colors != null) student.getSubjectColors().putAll(colors);
        return StudentResponse.fromEntity(studentRepository.save(student));
    }

    public StudentResponse getProfileForCurrentStudent(Long studentId) {
        return studentRepository.findById(studentId)
                .map(StudentResponse::fromEntity)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học sinh"));
    }

    public Student findOwnedOrThrow(Long studentId, Long teacherId) {
        return studentRepository.findByIdAndTeacherId(studentId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học sinh"));
    }

    public StudentAccountResponse createAccount(Long studentId, Long teacherId) {
        Student student = studentRepository.findOwnedForAccountCreation(studentId, teacherId)
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy học sinh"));

        if (student.getUser() != null) {
            throw new BadRequestException("Học sinh này đã có tài khoản đăng nhập");
        }

        String username = generateUniqueUsername(student.getName());
        String rawPassword = generateRandomPassword();

        User user = User.builder()
                .email(username)
                .password(passwordEncoder.encode(rawPassword))
                .role(Role.STUDENT)
                .build();
        user = userRepository.save(user);

        student.setUser(user);
        studentRepository.save(student);

        return StudentAccountResponse.builder()
                .studentId(student.getId())
                .username(username)
                .password(rawPassword)
                .build();
    }


    /**
     * Học sinh quên mật khẩu: giáo viên cấp mật khẩu ngẫu nhiên mới (giữ nguyên tên đăng nhập).
     * Mật khẩu thô chỉ trả về 1 lần như lúc tạo tài khoản.
     */
    public StudentAccountResponse resetAccountPassword(Long studentId, Long teacherId) {
        Student student = findOwnedOrThrow(studentId, teacherId);
        if (student.getUser() == null) {
            throw new BadRequestException("Học sinh này chưa có tài khoản đăng nhập");
        }
        User user = userRepository.findForPasswordChange(student.getUser().getId())
                .orElseThrow(() -> new ResourceNotFoundException("Không tìm thấy tài khoản"));
        String rawPassword = generateRandomPassword();
        user.setPassword(passwordEncoder.encode(rawPassword));
        tokenVersionService.revokeAll(user); // reset mật khẩu (VD tài khoản bị lộ) -> đăng xuất mọi thiết bị của học sinh
        userRepository.save(user);
        return StudentAccountResponse.builder()
                .studentId(student.getId())
                .username(user.getEmail())
                .password(rawPassword)
                .build();
    }

    private String generateUniqueUsername(String studentName) {
        String base = stripDiacritics(studentName);
        String candidate;
        do {
            String suffix = String.valueOf(1000 + RANDOM.nextInt(9000));
            candidate = base + suffix;
        } while (userRepository.existsByEmail(candidate) || userRepository.existsByUsernameIgnoreCase(candidate));
        return candidate;
    }

    private String stripDiacritics(String input) {
        String normalized = Normalizer.normalize(input, Normalizer.Form.NFD);
        String noDiacritics = Pattern.compile("\\p{InCombiningDiacriticalMarks}+").matcher(normalized).replaceAll("");
        String lower = noDiacritics.toLowerCase().replace('đ', 'd');
        return Pattern.compile("[^a-z0-9]").matcher(lower).replaceAll("");
    }

    private String generateRandomPassword() {
        StringBuilder sb = new StringBuilder(8);
        for (int i = 0; i < 8; i++) {
            sb.append(PASSWORD_CHARS.charAt(RANDOM.nextInt(PASSWORD_CHARS.length())));
        }
        return sb.toString();
    }




}
