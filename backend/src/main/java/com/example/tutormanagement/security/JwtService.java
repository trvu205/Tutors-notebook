package com.example.tutormanagement.security;

import com.example.tutormanagement.entity.Role;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.JwtException;
import io.jsonwebtoken.JwtParser;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.security.Keys;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

import javax.crypto.SecretKey;
import java.util.Date;

@Component
public class JwtService {

    private static final String VERSION_CLAIM = "ver";

    private final SecretKey signingKey;
    private final JwtParser parser;
    private final long expirationMs;

    public JwtService(
            @Value("${app.jwt.secret}") String secret,
            @Value("${app.jwt.expiration-ms}") long expirationMs
    ) {
        if (secret == null || secret.isBlank() || secret.startsWith("CHANGE_THIS")
                || secret.getBytes(java.nio.charset.StandardCharsets.UTF_8).length < 32) {
            throw new IllegalArgumentException("JWT_SECRET phải là khóa ngẫu nhiên riêng, ít nhất 32 byte; không dùng khóa mẫu");
        }
        if (expirationMs <= 0) throw new IllegalArgumentException("JWT expiration must be positive");
        this.signingKey = Keys.hmacShaKeyFor(secret.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        this.parser = Jwts.parser().verifyWith(signingKey).build();
        this.expirationMs = expirationMs;
    }

    /** Token với phiên bản 0 (tài khoản chưa từng thu hồi token). */
    public String generateToken(Long userId, Role role, Long teacherId, Long studentId) {
        return generateToken(userId, role, teacherId, studentId, 0);
    }

    /** tokenVersion = User.tokenVersion lúc phát hành; JwtAuthenticationFilter từ chối token có version cũ. */
    public String generateToken(Long userId, Role role, Long teacherId, Long studentId, int tokenVersion) {
        Date now = new Date();
        Date expiry = new Date(now.getTime() + expirationMs);

        var builder = Jwts.builder()
                .subject(String.valueOf(userId))
                .claim("role", role.name())
                .claim(VERSION_CLAIM, tokenVersion)
                .issuedAt(now)
                .expiration(expiry);

        if (teacherId != null) builder.claim("teacherId", teacherId);
        if (studentId != null) builder.claim("studentId", studentId);

        return builder.signWith(signingKey).compact();
    }

    public Claims parseClaims(String token) throws JwtException {
        return parser.parseSignedClaims(token).getPayload();
    }

    /** Token phát hành trước khi có cơ chế thu hồi không mang "ver" -> coi là phiên bản 0. */
    public int tokenVersion(Claims claims) {
        Integer version = claims.get(VERSION_CLAIM, Integer.class);
        return version == null ? 0 : version;
    }

    public AppUserPrincipal toPrincipal(Claims claims) {
        Long userId = Long.valueOf(claims.getSubject());
        Role role = Role.valueOf(claims.get("role", String.class));
        Long teacherId = claims.get("teacherId", Long.class);
        Long studentId = claims.get("studentId", Long.class);
        return new AppUserPrincipal(userId, role, teacherId, studentId);
    }
}
