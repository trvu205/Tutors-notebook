package com.example.tutormanagement.dto.notification;

import lombok.Builder;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
@Builder
public class UnreadCountResponse {
    private long count;

}
