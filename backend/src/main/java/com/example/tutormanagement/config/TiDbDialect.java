package com.example.tutormanagement.config;

import org.hibernate.dialect.MySQLDialect;
import org.hibernate.dialect.RowLockStrategy;
import org.hibernate.engine.jdbc.dialect.spi.DialectResolutionInfo;

/**
 * TiDB tương thích MySQL nhưng không nhận bí danh bảng trong "for update of t1_0"
 * (báo "Table 't1_0' doesn't exist"), nên khóa dòng bằng "for update" không kèm bí danh.
 */
public class TiDbDialect extends MySQLDialect {

    public TiDbDialect() {
        super();
    }

    public TiDbDialect(DialectResolutionInfo info) {
        super(info);
    }

    @Override
    public RowLockStrategy getWriteRowLockStrategy() {
        return RowLockStrategy.NONE;
    }

    @Override
    public RowLockStrategy getReadRowLockStrategy() {
        return RowLockStrategy.NONE;
    }

    @Override
    protected boolean supportsAliasLocks() {
        return false;
    }
}
