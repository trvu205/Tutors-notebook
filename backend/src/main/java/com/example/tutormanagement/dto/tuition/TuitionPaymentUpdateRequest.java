package com.example.tutormanagement.dto.tuition;

import jakarta.validation.constraints.NotNull;
import lombok.Getter;
import lombok.Setter;

@Getter
@Setter
public class TuitionPaymentUpdateRequest {
    @NotNull(message = "Trạng thái thanh toán không được để trống")
    private Boolean paid;
}