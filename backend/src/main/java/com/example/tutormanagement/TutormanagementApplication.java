/**
 * ============================================================
 * FILE: backend/src/main/java/com/example/tutormanagement/TutormanagementApplication.java
 * ============================================================
 * 🎯 CHỨC NĂNG:
 *    - Điểm khởi chạy chính (Main Entrypoint) của ứng dụng Backend Spring Boot.
 *    - Kích hoạt Spring Boot Auto-Configuration, Component Scanning (@SpringBootApplication)
 *      quét toàn bộ package com.example.tutormanagement (Controllers, Services, Repositories, Configs).
 *
 * 🔗 MỐI QUAN HỆ & LUỒNG DỮ LIỆU:
 *    - Nhận vào từ: application.properties (cấu hình port 8080, MySQL connection, JWT secret, múi giờ APP_TIMEZONE).
 *    - Khởi tạo: Tomcat Embedded Web Server, Spring Security Filter Chain, Hibernate/JPA Entity Manager.
 *    - Luồng hoạt động: Chạy hàm main() ➔ Nạp cấu hình & kết nối MySQL ➔ Mở cổng HTTP 8080 đón nhận request từ Frontend.
 * ============================================================
 */
package com.example.tutormanagement;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

import java.time.ZoneId;
import java.util.TimeZone;

@SpringBootApplication
public class TutormanagementApplication {

	/** Múi giờ nghiệp vụ mặc định — người dùng ở Việt Nam. Đổi bằng biến môi trường APP_TIMEZONE. */
	static final String DEFAULT_TIMEZONE = "Asia/Ho_Chi_Minh";

	// Chạy khi class được nạp (cả lúc chạy main() lẫn lúc @SpringBootTest), TRƯỚC khi Spring/Hibernate khởi động.
	// Mọi LocalDateTime.now()/LocalDate.now()/YearMonth.now()/@CreationTimestamp đều theo múi giờ JVM;
	// server deploy (Render, Docker...) mặc định UTC nên deadline, tháng học phí, giờ nộp bài bị lệch 7 tiếng.
	static {
		String zone = System.getenv("APP_TIMEZONE");
		TimeZone.setDefault(TimeZone.getTimeZone(ZoneId.of(zone == null || zone.isBlank() ? DEFAULT_TIMEZONE : zone.trim())));
	}

	public static void main(String[] args) {
		SpringApplication.run(TutormanagementApplication.class, args);
	}

}
