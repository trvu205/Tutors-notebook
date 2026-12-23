package com.example.tutormanagement.security;

import com.example.tutormanagement.entity.Role;
import com.example.tutormanagement.exception.ForbiddenException;
import com.example.tutormanagement.exception.UnauthorizedException;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

@Component
public class JwtCurrentUserProvider implements CurrentUserProvider {

    @Override
    public Role getCurrentRole() {
        return currentPrincipal().role();
    }

    @Override
    public Long getCurrentTeacherId() {
        AppUserPrincipal principal = currentPrincipal();
        if (principal.role() != Role.TEACHER) {
            throw new ForbiddenException("Chức năng này chỉ dành cho giáo viên");
        }
        return principal.teacherId();
    }

    @Override
    public Long getCurrentStudentId() {
        AppUserPrincipal principal = currentPrincipal();
        if (principal.role() != Role.STUDENT) {
            throw new ForbiddenException("Chức năng này chỉ dành cho học sinh");
        }
        return principal.studentId();
    }

    @Override
    public Long getCurrentUserId() {
        return currentPrincipal().userId();
    }

    private AppUserPrincipal currentPrincipal() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication == null || !(authentication.getPrincipal() instanceof AppUserPrincipal principal)) {
            throw new UnauthorizedException("Chưa đăng nhập");
        }
        return principal;
    }
}