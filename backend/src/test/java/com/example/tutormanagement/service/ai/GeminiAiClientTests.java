package com.example.tutormanagement.service.ai;

import com.example.tutormanagement.exception.ExternalServiceException;
import com.sun.net.httpserver.HttpServer;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.ObjectMapper;

import java.io.IOException;
import java.io.OutputStream;
import java.net.InetSocketAddress;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CopyOnWriteArrayList;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Gemini giả bằng HTTP server cục bộ: kiểm tra thử lại khi quá tải (503) và chuyển sang model dự phòng. */
class GeminiAiClientTests {

    private static final String OK = "{\"candidates\":[{\"finishReason\":\"STOP\",\"content\":{\"parts\":[{\"text\":\"Xin chào\"}]}}]}";

    private HttpServer server;
    private final List<String> calls = new CopyOnWriteArrayList<>();

    /** statusByModel: danh sách mã trả về lần lượt cho từng model; hết danh sách thì trả 200. */
    private GeminiAiClient client(Map<String, List<Integer>> statusByModel, String fallback) throws IOException {
        Map<String, Integer> counters = new ConcurrentHashMap<>();
        server = HttpServer.create(new InetSocketAddress("127.0.0.1", 0), 0);
        server.createContext("/v1beta/models/", exchange -> {
            String path = exchange.getRequestURI().getPath();
            String model = path.substring(path.lastIndexOf('/') + 1, path.indexOf(':'));
            calls.add(model);
            int n = counters.merge(model, 1, Integer::sum) - 1;
            List<Integer> plan = statusByModel.getOrDefault(model, List.of());
            int status = n < plan.size() ? plan.get(n) : 200;
            byte[] body = (status == 200 ? OK : "{}").getBytes(StandardCharsets.UTF_8);
            exchange.sendResponseHeaders(status, body.length);
            try (OutputStream out = exchange.getResponseBody()) { out.write(body); }
        });
        server.start();
        GeminiAiClient c = new GeminiAiClient(new ObjectMapper(), "test-key", "main-model", fallback,
                "http://127.0.0.1:" + server.getAddress().getPort() + "/v1beta", 10);
        c.retryDelaysMs = new long[]{1, 1};
        return c;
    }

    @AfterEach void stop() {
        if (server != null) server.stop(0);
    }

    @Test void retriesTemporaryOverloadOnSameModel() throws Exception {
        var ai = client(Map.of("main-model", List.of(503, 500)), "backup-model");
        assertThat(ai.generateText("sys", List.of(AiTurn.user("Chào")))).isEqualTo("Xin chào");
        assertThat(calls).containsExactly("main-model", "main-model", "main-model");
    }

    @Test void switchesToFallbackWhenMainModelStaysOverloadedOrRateLimited() throws Exception {
        var ai = client(Map.of("main-model", List.of(503, 503, 503)), "backup-model");
        assertThat(ai.generateText("sys", List.of(AiTurn.user("Chào")))).isEqualTo("Xin chào");
        assertThat(calls).containsExactly("main-model", "main-model", "main-model", "backup-model");

        calls.clear();
        stop();
        var limited = client(Map.of("main-model", List.of(429)), "backup-model");
        assertThat(limited.generateJson("sys", List.of(AiPart.text("x")))).isEqualTo("Xin chào");
        assertThat(calls).containsExactly("main-model", "backup-model");
    }

    @Test void clientErrorsAreNotRetriedAndOverloadMessageIsFriendly() throws Exception {
        var ai = client(Map.of("main-model", List.of(400)), "backup-model");
        assertThatThrownBy(() -> ai.generateText("sys", List.of(AiTurn.user("Chào")))).isInstanceOf(ExternalServiceException.class)
                .hasMessageContaining("HTTP 400");
        assertThat(calls).containsExactly("main-model");

        calls.clear();
        stop();
        var noFallback = client(Map.of("main-model", List.of(503, 503, 503)), "");
        assertThatThrownBy(() -> noFallback.generateText("sys", List.of(AiTurn.user("Chào"))))
                .hasMessageContaining("quá tải").hasMessageContaining("503");
        assertThat(calls).hasSize(3);
    }
}
