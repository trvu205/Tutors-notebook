package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.exception.ExternalServiceException;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.net.http.HttpTimeoutException;
import java.time.Duration;
import java.util.ArrayList;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Gọi Google Gemini (REST generateContent): generateJson ép trả JSON thuần (responseMimeType=application/json),
 * generateText trả chữ thường cho hội thoại nhiều lượt (khung chat trợ lý).
 * - API key chỉ nằm ở backend (biến môi trường GEMINI_API_KEY), gửi qua header x-goog-api-key — không đưa vào URL/log.
 * - Có timeout kết nối và timeout chờ phản hồi để request không treo vô hạn.
 * - Không giữ transaction DB: các service gọi lớp này NGOÀI transaction.
 */
@Slf4j
@Component
public class GeminiAiClient implements AiClient {

    private final ObjectMapper objectMapper;
    private final String apiKey;
    private final String model;
    private final String fallbackModel;
    private final String baseUrl;
    private final Duration timeout;
    private final HttpClient httpClient;

    public GeminiAiClient(
            ObjectMapper objectMapper,
            @Value("${app.ai.gemini.api-key:}") String apiKey,
            @Value("${app.ai.gemini.model:gemini-3.6-flash}") String model,
            @Value("${app.ai.gemini.fallback-model:}") String fallbackModel,
            @Value("${app.ai.gemini.base-url:https://generativelanguage.googleapis.com/v1beta}") String baseUrl,
            @Value("${app.ai.timeout-seconds:90}") long timeoutSeconds) {
        this.objectMapper = objectMapper;
        this.apiKey = apiKey == null ? "" : apiKey.trim();
        this.model = model;
        this.fallbackModel = fallbackModel == null || fallbackModel.isBlank() || fallbackModel.trim().equals(model)
                ? null : fallbackModel.trim();
        this.baseUrl = baseUrl.replaceAll("/+$", "");
        this.timeout = Duration.ofSeconds(timeoutSeconds);
        this.httpClient = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(10)).build();
    }

    @Override
    public boolean isConfigured() {
        return !apiKey.isEmpty();
    }

    @Override
    public String modelName() {
        return model;
    }

    @Override
    public String generateJson(String systemInstruction, List<AiPart> parts) {
        List<Map<String, Object>> jsonParts = new ArrayList<>();
        for (AiPart part : parts) {
            if (part.isFile()) {
                jsonParts.add(Map.of("inlineData", Map.of(
                        "mimeType", part.mimeType(),
                        "data", Base64.getEncoder().encodeToString(part.data()))));
            } else {
                jsonParts.add(Map.of("text", part.text()));
            }
        }
        return send(buildBody(systemInstruction, List.of(Map.of("role", "user", "parts", jsonParts)),
                Map.of("responseMimeType", "application/json", "temperature", 0.3)));
    }

    @Override
    public String generateText(String systemInstruction, List<AiTurn> turns) {
        List<Map<String, Object>> contents = new ArrayList<>();
        for (AiTurn turn : turns) {
            contents.add(Map.of("role", "model".equals(turn.role()) ? "model" : "user",
                    "parts", List.of(Map.of("text", turn.text()))));
        }
        return send(buildBody(systemInstruction, contents, Map.of("temperature", 0.4)));
    }

    /** Chờ trước mỗi lần thử lại khi Gemini lỗi tạm thời (500/502/503/504, mất kết nối). Test có thể rút ngắn. */
    long[] retryDelaysMs = {1_000, 2_500};

    /**
     * Gửi request, tự thử lại khi Gemini quá tải/lỗi tạm thời; model chính vẫn lỗi (hoặc hết hạn mức 429)
     * thì chuyển sang model dự phòng (GEMINI_FALLBACK_MODEL). Timeout thì KHÔNG thử lại để không vượt
     * thời gian chờ của trình duyệt. Lỗi do yêu cầu sai (400/401/403/404) báo ngay.
     */
    private String send(Map<String, Object> requestBody) {
        if (!isConfigured()) {
            throw new ExternalServiceException("Chưa cấu hình GEMINI_API_KEY ở backend nên chưa dùng được tính năng AI.");
        }
        String body = objectMapper.writeValueAsString(requestBody);
        List<String> models = fallbackModel == null ? List.of(model) : List.of(model, fallbackModel);
        ExternalServiceException lastError = null;
        for (String currentModel : models) {
            for (int attempt = 0; attempt <= retryDelaysMs.length; attempt++) {
                if (attempt > 0) pause(retryDelaysMs[attempt - 1]);
                HttpResponse<String> response;
                try {
                    response = post(currentModel, body);
                } catch (IOException e) {
                    log.warn("Gemini request failed ({}): {}", currentModel, e.getClass().getSimpleName());
                    lastError = new ExternalServiceException("Không kết nối được tới dịch vụ AI. Vui lòng thử lại sau.");
                    continue;
                }
                int status = response.statusCode();
                if (status / 100 == 2) {
                    return extractText(response.body());
                }
                lastError = errorFor(status);
                if (status == 429) {
                    log.warn("Gemini rate limited ({}), trying fallback model if any", currentModel);
                    break; // thử lại ngay cùng model vô ích -> sang model dự phòng
                }
                if (!isTransient(status)) {
                    log.warn("Gemini rejected request ({}): HTTP {}", currentModel, status);
                    throw lastError;
                }
                log.warn("Gemini temporary error ({}): HTTP {} (attempt {})", currentModel, status, attempt + 1);
            }
        }
        throw lastError;
    }

    private HttpResponse<String> post(String modelName, String body) throws IOException {
        HttpRequest request = HttpRequest.newBuilder(URI.create(baseUrl + "/models/" + modelName + ":generateContent"))
                .timeout(timeout)
                .header("Content-Type", "application/json")
                .header("x-goog-api-key", apiKey)
                .POST(HttpRequest.BodyPublishers.ofString(body))
                .build();
        try {
            return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (HttpTimeoutException e) {
            throw new ExternalServiceException("AI phản hồi quá lâu (quá " + timeout.toSeconds() + " giây). Vui lòng thử lại.");
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ExternalServiceException("Yêu cầu AI bị hủy.");
        }
    }

    private static boolean isTransient(int status) {
        return status == 500 || status == 502 || status == 503 || status == 504;
    }

    private static ExternalServiceException errorFor(int status) {
        if (status == 429) {
            return new ExternalServiceException("Dịch vụ AI đang hết hạn mức. Vui lòng thử lại sau ít phút.");
        }
        if (status == 503 || status == 502 || status == 504) {
            return new ExternalServiceException("Máy chủ AI của Google đang quá tải (HTTP " + status + "). Vui lòng thử lại sau ít phút.");
        }
        if (status == 400 || status == 401 || status == 403 || status == 404) {
            return new ExternalServiceException("Dịch vụ AI từ chối yêu cầu (HTTP " + status + "). Kiểm tra GEMINI_API_KEY/GEMINI_MODEL hoặc dung lượng file.");
        }
        return new ExternalServiceException("Dịch vụ AI gặp lỗi (HTTP " + status + "). Vui lòng thử lại sau.");
    }

    private static void pause(long millis) {
        try {
            Thread.sleep(millis);
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
            throw new ExternalServiceException("Yêu cầu AI bị hủy.");
        }
    }

    private Map<String, Object> buildBody(String systemInstruction, List<Map<String, Object>> contents,
                                          Map<String, Object> generationConfig) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("systemInstruction", Map.of("parts", List.of(Map.of("text", systemInstruction))));
        body.put("contents", contents);
        body.put("generationConfig", generationConfig);
        return body;
    }

    private String extractText(String responseBody) {
        JsonNode root;
        try {
            root = objectMapper.readTree(responseBody);
        } catch (RuntimeException e) {
            throw new ExternalServiceException("Dịch vụ AI trả phản hồi không đọc được. Vui lòng thử lại.");
        }
        JsonNode blockReason = root.path("promptFeedback").path("blockReason");
        if (!blockReason.isMissingNode() && !blockReason.isNull()) {
            throw new ExternalServiceException("AI từ chối xử lý nội dung này (" + blockReason.asString() + ").");
        }
        JsonNode candidate = root.path("candidates").path(0);
        String finishReason = candidate.path("finishReason").asString("");
        StringBuilder text = new StringBuilder();
        for (JsonNode part : candidate.path("content").path("parts")) {
            if (part.path("thought").asBoolean(false)) continue; // bỏ phần "suy nghĩ" nội bộ nếu model trả về
            text.append(part.path("text").asString(""));
        }
        if (text.isEmpty()) {
            throw new ExternalServiceException("AI không trả về nội dung" + (finishReason.isEmpty() ? "" : " (" + finishReason + ")") + ". Vui lòng thử lại.");
        }
        if ("MAX_TOKENS".equals(finishReason)) {
            throw new ExternalServiceException("Kết quả AI quá dài nên bị cắt. Hãy giảm số câu hoặc độ dài yêu cầu rồi thử lại.");
        }
        return text.toString();
    }
}
