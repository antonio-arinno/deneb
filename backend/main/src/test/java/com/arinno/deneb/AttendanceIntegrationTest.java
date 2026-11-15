package com.arinno.deneb;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.SecureRandom;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;
import java.util.concurrent.TimeUnit;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class AttendanceIntegrationTest {
    private static final String TEST_JWT_SECRET = randomBase64();
    private static final String TEST_PASSWORD = "Attendance-test-password-2026";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @DynamicPropertySource
    static void jwtSecret(DynamicPropertyRegistry properties) {
        properties.add("deneb.jwt.secret", () -> TEST_JWT_SECRET);
    }

    @Test
    void dailyAttendanceIsIdempotentCanBeReopenedAndSurvivesAccountDeactivation() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        String adminToken = register("attendance-admin-" + suffix, "attendance-admin-" + suffix + "@example.test");

        mockMvc.perform(get("/api/attendance/today").header("Authorization", bearer(adminToken)))
                .andExpect(status().isNoContent());

        MvcResult firstAccess = mockMvc.perform(post("/api/attendance/today/access")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("OPEN"))
                .andExpect(jsonPath("$.clockOutAt").doesNotExist())
                .andReturn();
        JsonNode firstDay = objectMapper.readTree(firstAccess.getResponse().getContentAsString());
        String clockInAt = firstDay.get("clockInAt").asText();

        mockMvc.perform(get("/api/attendance/today").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("OPEN"))
                .andExpect(jsonPath("$.clockInAt").value(clockInAt));

        mockMvc.perform(post("/api/attendance/today/access")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("OPEN"))
                .andExpect(jsonPath("$.clockInAt").value(clockInAt));

        MvcResult clockOut = mockMvc.perform(post("/api/attendance/today/clock-out")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("RECORDED"))
                .andReturn();
        String clockOutAt = objectMapper.readTree(clockOut.getResponse().getContentAsString())
                .get("clockOutAt").asText();

        mockMvc.perform(get("/api/attendance/today").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("CLOSED"))
                .andExpect(jsonPath("$.clockOutAt").value(clockOutAt));
        mockMvc.perform(post("/api/attendance/today/clock-out")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("ALREADY_RECORDED"))
                .andExpect(jsonPath("$.clockOutAt").value(clockOutAt));

        mockMvc.perform(post("/api/attendance/today/access")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("CLOSED"))
                .andExpect(jsonPath("$.clockInAt").value(clockInAt));

        mockMvc.perform(post("/api/attendance/today/reopen")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("REOPENED"))
                .andExpect(jsonPath("$.clockOutAt").doesNotExist())
                .andExpect(jsonPath("$.clockInAt").value(clockInAt));

        MvcResult createdUser = mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "attendance-user-" + suffix,
                                "email", "attendance-user-" + suffix + "@example.test",
                                "password", TEST_PASSWORD, "firstName", "Attendance", "lastName", "User"))))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode user = objectMapper.readTree(createdUser.getResponse().getContentAsString());
        long userId = user.get("id").asLong();
        String username = user.get("username").asText();
        String memberToken = login(username);

        mockMvc.perform(post("/api/attendance/today/access")
                        .header("Authorization", bearer(memberToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.result").value("OPEN"));

        mockMvc.perform(delete("/api/users/" + userId).header("Authorization", bearer(adminToken)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/users").header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1));
        assertEquals(Boolean.FALSE, jdbc.queryForObject(
                "SELECT enabled FROM users WHERE id = ?", Boolean.class, userId));
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance_days WHERE user_id = ?", Integer.class, userId));

        mockMvc.perform(get("/api/profile").header("Authorization", bearer(memberToken)))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "password", TEST_PASSWORD))))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void attendanceHistoryIsPagedOrderedAndTenantScoped() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        String adminToken = register("history-admin-" + suffix, "history-admin-" + suffix + "@example.test");
        long adminId = jdbc.queryForObject("SELECT id FROM users WHERE username = ?",
                Long.class, "history-admin-" + suffix);
        String username = "history-user-" + suffix;
        MvcResult createdUser = mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(adminToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "email", username + "@example.test",
                                "password", TEST_PASSWORD, "firstName", "History", "lastName", "User"))))
                .andExpect(status().isCreated())
                .andReturn();
        long userId = objectMapper.readTree(createdUser.getResponse().getContentAsString()).get("id").asLong();
        String memberToken = login(username);

        insertAttendance(userId, LocalDate.of(2026, 3, 27),
                LocalDateTime.of(2026, 3, 27, 7, 0), LocalDateTime.of(2026, 3, 27, 15, 0));
        insertAttendance(userId, LocalDate.of(2026, 3, 28),
                LocalDateTime.of(2026, 3, 28, 7, 15), null);
        insertAttendance(userId, LocalDate.of(2026, 3, 29),
                LocalDateTime.of(2026, 3, 29, 6, 0), LocalDateTime.of(2026, 3, 29, 14, 30));

        mockMvc.perform(get("/api/attendance/history")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.content.length()").value(0));
        mockMvc.perform(get("/api/attendance/history?page=0&size=2")
                        .header("Authorization", bearer(memberToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.totalPages").value(2))
                .andExpect(jsonPath("$.content[0].localDate").value("2026-03-29"))
                .andExpect(jsonPath("$.content[1].localDate").value("2026-03-28"))
                .andExpect(jsonPath("$.content[1].clockOutAt").doesNotExist());
        mockMvc.perform(get("/api/attendance/history?page=1&size=2")
                        .header("Authorization", bearer(memberToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.content.length()").value(1))
                .andExpect(jsonPath("$.content[0].localDate").value("2026-03-27"));

        mockMvc.perform(get("/api/users/" + userId + "/attendance?page=0&size=1")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.content[0].localDate").value("2026-03-29"));
        mockMvc.perform(get("/api/users/" + userId + "/attendance")
                        .header("Authorization", bearer(memberToken)))
                .andExpect(status().isForbidden());

        String otherAdminToken = register("history-other-" + suffix, "history-other-" + suffix + "@example.test");
        mockMvc.perform(get("/api/users/" + userId + "/attendance")
                        .header("Authorization", bearer(otherAdminToken)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/users/999999/attendance")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/attendance/history"))
                .andExpect(status().isUnauthorized());

        mockMvc.perform(get("/api/users/" + adminId + "/attendance?size=101")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isBadRequest());
        mockMvc.perform(delete("/api/users/" + userId).header("Authorization", bearer(adminToken)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/users/" + userId + "/attendance")
                        .header("Authorization", bearer(adminToken)))
                .andExpect(status().isNotFound());
    }

    @Test
    void concurrentAccessAndClockOutCreateOnlyOneDailyRecordAndOneEffectiveExit() throws Exception {
        mockMvc.perform(post("/api/attendance/today/access")).andExpect(status().isUnauthorized());

        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 20);
        String username = "attendance-concurrent-" + suffix;
        String token = register(username, username + "@example.test");
        long userId = jdbc.queryForObject("SELECT id FROM users WHERE username = ?", Long.class, username);

        List<JsonNode> accessResults = concurrentPost("/api/attendance/today/access", token, 4);
        accessResults.forEach(result -> assertEquals("OPEN", result.get("result").asText()));
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance_days WHERE user_id = ?", Integer.class, userId));

        List<JsonNode> clockOutResults = concurrentPost("/api/attendance/today/clock-out", token, 4);
        assertEquals(1, clockOutResults.stream()
                .filter(result -> "RECORDED".equals(result.get("result").asText())).count());
        assertEquals(3, clockOutResults.stream()
                .filter(result -> "ALREADY_RECORDED".equals(result.get("result").asText())).count());
        assertEquals(1, jdbc.queryForObject(
                "SELECT COUNT(*) FROM attendance_days WHERE user_id = ? AND clock_out_at IS NOT NULL",
                Integer.class, userId));
    }

    private List<JsonNode> concurrentPost(String path, String token, int requestCount) throws Exception {
        ExecutorService executor = Executors.newFixedThreadPool(requestCount);
        CountDownLatch ready = new CountDownLatch(requestCount);
        CountDownLatch start = new CountDownLatch(1);
        List<Future<JsonNode>> futures = new ArrayList<>();
        try {
            for (int i = 0; i < requestCount; i++) {
                futures.add(executor.submit(() -> {
                    ready.countDown();
                    if (!start.await(5, TimeUnit.SECONDS)) {
                        throw new IllegalStateException("Concurrent test did not start");
                    }
                    MvcResult result = mockMvc.perform(post(path).header("Authorization", bearer(token)))
                            .andExpect(status().isOk())
                            .andReturn();
                    return objectMapper.readTree(result.getResponse().getContentAsString());
                }));
            }
            if (!ready.await(5, TimeUnit.SECONDS)) {
                throw new IllegalStateException("Concurrent requests did not become ready");
            }
            start.countDown();
            List<JsonNode> results = new ArrayList<>();
            for (Future<JsonNode> future : futures) {
                results.add(future.get(10, TimeUnit.SECONDS));
            }
            return results;
        } finally {
            executor.shutdownNow();
        }
    }

    private String register(String username, String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("companyName", "Attendance " + username, "username", username,
                                "email", email, "password", TEST_PASSWORD,
                                "firstName", "Attendance", "lastName", "Admin"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String login(String username) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "password", TEST_PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private void insertAttendance(Long userId, LocalDate workDate,
                                  LocalDateTime clockIn, LocalDateTime clockOut) {
        jdbc.update("INSERT INTO attendance_days (user_id, work_date, clock_in_at, clock_out_at) VALUES (?, ?, ?, ?)",
                userId, workDate, clockIn, clockOut);
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    private String bearer(String token) {
        return "Bearer " + token;
    }

    private static String randomBase64() {
        byte[] bytes = new byte[48];
        new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }
}
