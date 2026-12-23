package com.example.tutormanagement.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "teachers")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class Teacher {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String name;

    private String phone;

    // ---- Thông tin in trên phiếu học phí (Cài đặt > Phiếu học phí) ----
    // Tên/SĐT để trống thì phiếu dùng name/phone ở trên
    @Column(length = 100)
    private String slipDisplayName;

    @Column(length = 20)
    private String slipPhone;

    @Column(length = 100)
    private String bankName;

    @Column(length = 30)
    private String bankAccountNo;

    @Column(length = 100)
    private String bankAccountName;

    @Column(length = 500)
    private String slipClosingNote;

    // Ảnh QR chuyển khoản do giáo viên tự tải lên (QR tĩnh, không gắn số tiền — phụ huynh tự nhập)
    private String paymentQrFile;

    @OneToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "user_id", nullable = false, unique = true)
    private User user;
}