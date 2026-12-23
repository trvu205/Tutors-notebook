package com.example.tutormanagement.dto.auth;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public final class RegistrationVerification {
    private RegistrationVerification() {}

    /** Dùng để kiểm tra định dạng email Google trả về (GoogleIdentityService). */
    public record EmailRequest(@NotBlank @Email @Size(max = 254) String email) {}

    public record GoogleRequest(@NotBlank @Size(max = 2048) String authorizationCode) {}
}
