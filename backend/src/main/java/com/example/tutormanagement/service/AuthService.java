package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.auth.LoginRequest;
import com.example.tutormanagement.dto.auth.LoginResponse;
import com.example.tutormanagement.dto.auth.RegisterRequest;
import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.entity.User;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.DuplicateResourceException;
import com.example.tutormanagement.exception.TooManyRequestsException;
import com.example.tutormanagement.exception.UnauthorizedException;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.repository.TeacherRepository;
import com.example.tutormanagement.repository.UserRepository;
import com.example.tutormanagement.security.AuthRateLimiter;
import com.example.tutormanagement.security.JwtService;
import com.example.tutormanagement.service.GoogleIdentityService.Identity;
import lombok.RequiredArgsConstructor;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.nio.charset.StandardCharsets;
import java.util.Locale;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final TeacherRepository teacherRepository;
    private final StudentRepository studentRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;
    private final GoogleIdentityService googleIdentity;
    private final AuthRateLimiter rateLimiter;

    // Hash giả của một chuỗi ngẫu nhiên: không mật khẩu nào khớp, chỉ dùng để cân bằng thời gian xử lý
    private volatile String dummyHash;

    private String dummyHash() {
        String hash = dummyHash;
        if (hash == null) {
            hash = passwordEncoder.encode(UUID.randomUUID().toString());
            dummyHash = hash;
        }
        return hash;
    }

    @Transactional
    public LoginResponse register(RegisterRequest req) {
        if (req.getPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadRequestException("Mật khẩu vượt quá độ dài cho phép.");
        }
        String username = normalize(req.getUsername());
        // Tên đăng nhập của học sinh được lưu ở cột email, nên phải kiểm tra trùng ở cả hai cột.
        if (userRepository.existsByUsernameIgnoreCase(username) || userRepository.existsByEmailIgnoreCase(username)) {
            throw new DuplicateResourceException("Tài khoản đăng nhập đã được sử dụng. Hãy chọn tên khác.");
        }
        return createTeacher(req.getEmail(), username, req.getName(), req.getPhone(), req.getPassword(), null);
    }

    /** Google đã xác minh email: tài khoản cũ đăng nhập luôn, tài khoản mới được tạo ngay. */
    @Transactional
    public LoginResponse google(String code, String origin) {
        Identity identity = googleIdentity.verify(code, origin);
        return userRepository.findByGoogleSubject(identity.subject())
                .filter(user -> identity.subject().equals(user.getGoogleSubject()) && user.getRole() == Role.TEACHER)
                .map(this::buildLoginResponseForTeacher)
                .orElseGet(() -> createTeacher(identity.email(), null, identity.name(), null,
                        UUID.randomUUID().toString(), identity.subject()));
    }

    private LoginResponse createTeacher(String address, String username, String name, String phone,
                                        String password, String googleSubject) {
        String email = normalize(address);
        if (userRepository.existsByEmailIgnoreCase(email)) {
            throw new DuplicateResourceException("Email đã có tài khoản. Hãy đăng nhập bằng phương thức đã dùng trước đây.");
        }
        User user = User.builder()
                .email(email)
                .username(username)
                .password(passwordEncoder.encode(password))
                .role(Role.TEACHER)
                .googleSubject(googleSubject)
                .build();
        try {
            user = userRepository.saveAndFlush(user);
        } catch (DataIntegrityViolationException ex) {
            throw new DuplicateResourceException("Tài khoản đã tồn tại. Vui lòng đăng nhập.");
        }

        Teacher teacher = Teacher.builder()
                .name(name)
                .phone(phone)
                .user(user)
                .build();
        teacher = teacherRepository.save(teacher);

        return buildTeacherSession(user, teacher);
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest req) {
        if (req.getPassword().getBytes(StandardCharsets.UTF_8).length > 72) {
            throw new BadRequestException("Mật khẩu vượt quá độ dài cho phép.");
        }
        String identifier = normalize(req.getEmail());
        var byEmail = userRepository.findByEmail(req.getEmail());
        if (byEmail.isEmpty() && !identifier.equals(req.getEmail())) {
            byEmail = userRepository.findByEmail(identifier);
        }
        User user = byEmail.or(() -> userRepository.findByUsername(identifier)).orElse(null);
        String accountKey = user == null ? identifier : user.getEmail();
        // Chống dò mật khẩu theo tài khoản (bổ sung cho giới hạn theo IP ở AuthRateLimitFilter)
        long lockedSeconds = rateLimiter.accountLockedSeconds(accountKey);
        if (lockedSeconds > 0) {
            throw new TooManyRequestsException("Tài khoản tạm khóa do đăng nhập sai nhiều lần. Vui lòng thử lại sau "
                    + lockedSeconds + " giây.", lockedSeconds);
        }

        // Luôn chạy BCrypt (kể cả khi không có tài khoản) để thời gian phản hồi không lộ tài khoản nào tồn tại
        boolean passwordOk = passwordEncoder.matches(req.getPassword(), user != null ? user.getPassword() : dummyHash());
        if (user == null || !passwordOk) {
            rateLimiter.recordFailedLogin(accountKey);
            throw new UnauthorizedException("Sai tài khoản hoặc mật khẩu");
        }
        rateLimiter.resetFailedLogins(accountKey);

        return switch (user.getRole()) {
            case TEACHER -> buildLoginResponseForTeacher(user);
            case STUDENT -> buildLoginResponseForStudent(user);
        };
    }

    private LoginResponse buildLoginResponseForTeacher(User user) {
        Teacher teacher = teacherRepository.findByUserId(user.getId())
                .orElseThrow(() -> new UnauthorizedException("Tài khoản chưa được gắn với giáo viên nào"));

        return buildTeacherSession(user, teacher);
    }

    private LoginResponse buildTeacherSession(User user, Teacher teacher) {
        String token = jwtService.generateToken(user.getId(), Role.TEACHER, teacher.getId(), null, user.getTokenVersion());

        return LoginResponse.builder()
                .accessToken(token)
                .userId(user.getId())
                .role(Role.TEACHER)
                .name(teacher.getName())
                .teacherId(teacher.getId())
                .build();
    }

    private static String normalize(String value) {
        return value.strip().toLowerCase(Locale.ROOT);
    }

    private LoginResponse buildLoginResponseForStudent(User user) {
        Student student = studentRepository.findByUserId(user.getId())
                .orElseThrow(() -> new UnauthorizedException("Tài khoản chưa được gắn với học sinh nào"));

        String token = jwtService.generateToken(user.getId(), Role.STUDENT, null, student.getId(), user.getTokenVersion());

        return LoginResponse.builder()
                .accessToken(token)
                .userId(user.getId())
                .role(Role.STUDENT)
                .name(student.getName())
                .studentId(student.getId())
                .build();
    }
}
