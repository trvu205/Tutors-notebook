package com.example.tutormanagement.service;

import com.example.tutormanagement.dto.auth.RegistrationVerification.EmailRequest;
import com.example.tutormanagement.exception.BadRequestException;
import com.example.tutormanagement.exception.ExternalServiceException;
import jakarta.validation.Validator;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.web.client.RestClient;
import org.springframework.web.client.RestClientException;
import org.springframework.web.client.RestClientResponseException;
import tools.jackson.databind.JsonNode;

@Component
public class GoogleIdentityService {
    private final RestClient client;
    private final String clientId;
    private final String clientSecret;
    private final Validator validator;

    public GoogleIdentityService(@Value("${app.registration.google-client-id:}") String clientId,
                                 @Value("${app.registration.google-client-secret:}") String clientSecret,
                                 Validator validator) {
        this.clientId = clientId;
        this.clientSecret = clientSecret;
        this.validator = validator;
        var factory = new SimpleClientHttpRequestFactory();
        factory.setConnectTimeout(4000);
        factory.setReadTimeout(6000);
        this.client = RestClient.builder().requestFactory(factory).build();
    }

    public Identity verify(String authorizationCode, String origin) {
        if (clientId.isBlank() || clientSecret.isBlank()) {
            throw new ExternalServiceException("Đăng nhập Google chưa được cấu hình.");
        }

        var form = new LinkedMultiValueMap<String, String>();
        form.add("code", authorizationCode);
        form.add("client_id", clientId);
        form.add("client_secret", clientSecret);
        form.add("redirect_uri", origin);
        form.add("grant_type", "authorization_code");

        try {
            // The one-time code is redeemed server-to-server for this OAuth client.
            JsonNode tokens = client.post().uri("https://oauth2.googleapis.com/token")
                    .contentType(MediaType.APPLICATION_FORM_URLENCODED)
                    .body(form).retrieve().body(JsonNode.class);
            String accessToken = tokens == null ? "" : tokens.path("access_token").asText("");
            if (accessToken.isBlank()) throw unavailable();

            JsonNode profile = client.get().uri("https://openidconnect.googleapis.com/v1/userinfo")
                    .headers(headers -> headers.setBearerAuth(accessToken))
                    .retrieve().body(JsonNode.class);
            if (profile == null) throw unavailable();

            String subject = profile.path("sub").asText("");
            String email = profile.path("email").asText("");
            if (subject.isBlank() || subject.length() > 255 || !profile.path("email_verified").asBoolean(false)
                    || !validator.validate(new EmailRequest(email)).isEmpty()) {
                throw new BadRequestException("Hãy sử dụng tài khoản Google có email đã được xác minh.");
            }

            String name = profile.path("name").asText("").strip();
            if (name.isBlank() || name.length() > 100) name = email.split("@", 2)[0];
            return new Identity(subject, email, name);
        } catch (RestClientResponseException ex) {
            if (ex.getStatusCode().value() == 400 || ex.getStatusCode().value() == 401) {
                throw new BadRequestException("Phiên xác thực Google không hợp lệ. Vui lòng thử lại.");
            }
            throw unavailable();
        } catch (RestClientException ex) {
            throw unavailable();
        }
    }

    private static ExternalServiceException unavailable() {
        return new ExternalServiceException("Chưa kết nối được với Google. Vui lòng thử lại sau.");
    }

    public record Identity(String subject, String email, String name) {}
}
