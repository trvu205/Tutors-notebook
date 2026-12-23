package com.example.tutormanagement.controller;

import com.example.tutormanagement.dto.auth.LoginRequest;
import com.example.tutormanagement.dto.auth.LoginResponse;
import com.example.tutormanagement.dto.auth.RegisterRequest;
import com.example.tutormanagement.dto.auth.RegistrationVerification.GoogleRequest;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @PostMapping("/register")
    public ResponseEntity<LoginResponse> register(@Valid @RequestBody RegisterRequest request) {
        return ResponseEntity.status(HttpStatus.CREATED).body(authService.register(request));
    }

    @PostMapping(value = "/google", consumes = MediaType.APPLICATION_JSON_VALUE)
    public LoginResponse google(@Valid @RequestBody GoogleRequest request,
                                @RequestHeader(value = HttpHeaders.ORIGIN, required = false) String origin,
                                @RequestHeader(value = "X-Requested-With", required = false) String requestedWith) {
        // The configured CORS policy validates the origin before the code is exchanged.
        if (origin == null || origin.isBlank() || !"XMLHttpRequest".equals(requestedWith)) {
            throw new BadRequestException("Yêu cầu Google không hợp lệ.");
        }
        return authService.google(request.authorizationCode(), origin);
    }

    @PostMapping("/login")
    public ResponseEntity<LoginResponse> login(@Valid @RequestBody LoginRequest request) {
        return ResponseEntity.ok(authService.login(request));
    }
}
