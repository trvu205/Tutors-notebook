package com.example.tutormanagement.exception;

import lombok.Getter;

/** Vượt giới hạn tần suất (rate limit) -> HTTP 429 kèm header Retry-After. */
@Getter
public class TooManyRequestsException extends RuntimeException {

    private final long retryAfterSeconds;

    public TooManyRequestsException(String message, long retryAfterSeconds) {
        super(message);
        this.retryAfterSeconds = retryAfterSeconds;
    }
}
