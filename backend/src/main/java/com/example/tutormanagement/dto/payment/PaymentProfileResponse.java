package com.example.tutormanagement.dto.payment;

import com.example.tutormanagement.entity.Teacher;
import lombok.Builder;
import lombok.Getter;

@Getter
@Builder
public class PaymentProfileResponse {
    private String displayName;
    private String phone;
    private String bankName;
    private String bankAccountNo;
    private String bankAccountName;
    private String closingNote;
    private boolean hasQr; // ảnh QR tải riêng qua GET /api/teacher/payment-profile/qr

    public static PaymentProfileResponse fromEntity(Teacher t) {
        return PaymentProfileResponse.builder()
                .displayName(t.getSlipDisplayName() != null ? t.getSlipDisplayName() : t.getName())
                .phone(t.getSlipPhone() != null ? t.getSlipPhone() : t.getPhone())
                .bankName(t.getBankName())
                .bankAccountNo(t.getBankAccountNo())
                .bankAccountName(t.getBankAccountName())
                .closingNote(t.getSlipClosingNote())
                .hasQr(t.getPaymentQrFile() != null)
                .build();
    }
}
