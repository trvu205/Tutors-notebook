FROM eclipse-temurin:17-jdk-jammy AS build

WORKDIR /build
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
# Keep the wrapper executable through sh even with Windows line endings.
RUN sed -i 's/\r$//' mvnw
COPY src/ src/
RUN sh ./mvnw -B -DskipTests package

FROM eclipse-temurin:17-jre-jammy AS runtime

WORKDIR /app
RUN groupadd --gid 10001 tutor \
    && useradd --uid 10001 --gid tutor --no-create-home tutor \
    && mkdir -p /app/uploads \
    && chown tutor:tutor /app/uploads

COPY --from=build /build/target/tutor-management-backend-0.0.1-SNAPSHOT.jar /app/app.jar

# Render routes requests to this port; reserve memory for JVM native overhead.
# APP_TIMEZONE: múi giờ nghiệp vụ (deadline, tháng học phí, giờ nộp bài) — container mặc định UTC.
ENV SERVER_PORT=10000 \
    FILE_UPLOAD_DIR=/app/uploads \
    APP_TIMEZONE=Asia/Ho_Chi_Minh \
    TZ=Asia/Ho_Chi_Minh \
    JAVA_TOOL_OPTIONS="-XX:MaxRAMPercentage=60.0 -Duser.timezone=Asia/Ho_Chi_Minh"

# File upload mới lưu trong MySQL (bảng stored_files); /app/uploads chỉ còn để đọc file cũ nếu có.
VOLUME ["/app/uploads"]

USER tutor
EXPOSE 10000
ENTRYPOINT ["java", "-jar", "/app/app.jar"]
