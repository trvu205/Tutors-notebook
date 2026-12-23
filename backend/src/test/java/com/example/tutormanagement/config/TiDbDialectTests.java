package com.example.tutormanagement.config;

import com.example.tutormanagement.entity.Student;
import com.example.tutormanagement.entity.Teacher;
import com.example.tutormanagement.repository.StudentRepository;
import com.example.tutormanagement.repository.TeacherRepository;
import com.example.tutormanagement.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import org.hibernate.engine.jdbc.dialect.spi.DialectResolutionInfo;
import org.hibernate.resource.jdbc.spi.StatementInspector;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

/** Mọi chỗ khóa dòng phải sinh "for update" không kèm bí danh, nếu không TiDB báo bảng không tồn tại. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:tidb-dialect-test;MODE=MySQL;DB_CLOSE_DELAY=-1;NON_KEYWORDS=YEAR,MONTH",
        "spring.jpa.properties.hibernate.dialect=com.example.tutormanagement.config.TiDbDialect",
        "spring.jpa.properties.hibernate.session_factory.statement_inspector="
                + "com.example.tutormanagement.config.TiDbDialectTests$SqlRecorder"
})
@ActiveProfiles("test")
class TiDbDialectTests {

    public static class SqlRecorder implements StatementInspector {
        static final List<String> LOCKS = new CopyOnWriteArrayList<>();

        @Override
        public String inspect(String sql) {
            if (sql.contains("for update")) LOCKS.add(sql);
            return sql;
        }
    }

    @Autowired EntityManager entityManager;
    @Autowired TeacherRepository teachers;
    @Autowired StudentRepository students;
    @Autowired UserRepository users;

    @Test
    @Transactional
    void locksRowsWithoutTableAlias() {
        SqlRecorder.LOCKS.clear();
        entityManager.find(Teacher.class, 1L, LockModeType.PESSIMISTIC_WRITE);
        entityManager.find(Student.class, 1L, LockModeType.PESSIMISTIC_WRITE);
        teachers.findLockedById(1L);
        students.findOwnedForAccountCreation(1L, 1L);
        users.findForPasswordChange(1L);

        assertThat(SqlRecorder.LOCKS).hasSize(5)
                .allSatisfy(sql -> assertThat(sql.stripTrailing()).endsWith("for update"));
    }

    @Test
    void resolverOnlyClaimsTiDb() {
        var resolver = new TiDbDialectResolver();
        assertThat(resolver.resolveDialect(server("8.0.11-TiDB-v8.5.3-serverless"))).isInstanceOf(TiDbDialect.class);
        assertThat(resolver.resolveDialect(server("8.0.36"))).isNull();
    }

    private static DialectResolutionInfo server(String version) {
        DialectResolutionInfo info = mock(DialectResolutionInfo.class);
        when(info.getDatabaseName()).thenReturn("MySQL");
        when(info.getDatabaseVersion()).thenReturn(version);
        when(info.getDatabaseMajorVersion()).thenReturn(8);
        when(info.getDatabaseMinorVersion()).thenReturn(0);
        when(info.getDatabaseMicroVersion()).thenReturn(11);
        return info;
    }
}
