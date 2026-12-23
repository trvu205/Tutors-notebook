package com.example.tutormanagement.repository;

import com.example.tutormanagement.entity.StoredFile;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;

public interface StoredFileRepository extends JpaRepository<StoredFile, String> {

    // Tổng dung lượng 1 tài khoản đã tải lên kể từ mốc thời gian (hạn mức upload mỗi ngày)
    @Query("SELECT COALESCE(SUM(f.size), 0) FROM StoredFile f WHERE f.ownerUserId = :userId AND f.createdAt >= :since")
    long sumSizeByOwnerSince(@Param("userId") Long userId, @Param("since") LocalDateTime since);
}
