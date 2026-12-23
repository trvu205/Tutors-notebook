package com.example.tutormanagement.config;

import org.hibernate.dialect.Dialect;
import org.hibernate.engine.jdbc.dialect.spi.DialectResolutionInfo;
import org.hibernate.engine.jdbc.dialect.spi.DialectResolver;

/**
 * Nhận ra TiDB qua chuỗi phiên bản (VD "8.0.11-TiDB-v8.5.3-serverless") để dùng {@link TiDbDialect}.
 * Trả null với CSDL khác (MySQL local, H2 khi test) để Hibernate tự chọn dialect như cũ.
 */
public class TiDbDialectResolver implements DialectResolver {

    @Override
    public Dialect resolveDialect(DialectResolutionInfo info) {
        String version = info.getDatabaseVersion();
        return version != null && version.contains("TiDB") ? new TiDbDialect(info) : null;
    }
}
