package com.arinno.deneb;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import java.util.UUID;
import java.util.List;
import java.util.concurrent.*;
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
class UserAccessIntegrationTest {
    private static final String PASSWORD = "Access-test-password-2026";
    private static final String SECRET = secret();
    @Autowired private MockMvc mvc;
    @Autowired private ObjectMapper mapper;
    @Autowired private JdbcTemplate jdbc;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) {
        registry.add("deneb.jwt.secret", () -> SECRET);
    }

    @Test
    void createsBothLevelsAndChangesPermissionsForPreviouslyIssuedTokensWithAtomicHistory() throws Exception {
        JsonNode admin = register();
        String token = admin.get("accessToken").asText();
        JsonNode user = create(token, null);
        assertEquals("USER", user.get("accessLevel").asText());
        JsonNode secondAdmin = create(token, "ADMIN");
        assertEquals("ADMIN", secondAdmin.get("accessLevel").asText());
        String userToken = login(user.get("username").asText());
        long id = user.get("id").asLong();
        change(userToken, id, "ADMIN", "USER").andExpect(status().isForbidden());
        change(token, id, "ADMIN", "USER").andExpect(status().isOk())
                .andExpect(jsonPath("$.accessLevel").value("ADMIN"));
        mvc.perform(get("/api/users").header("Authorization", bearer(userToken))).andExpect(status().isOk());
        change(token, id, "USER", "ADMIN").andExpect(status().isOk());
        mvc.perform(get("/api/users").header("Authorization", bearer(userToken))).andExpect(status().isForbidden());
        mvc.perform(get("/api/profile").header("Authorization", bearer(userToken)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.accessLevel").value("USER"));
        mvc.perform(post("/api/attendance/today/access").header("Authorization", bearer(userToken)))
                .andExpect(status().isOk());
        change(token, id, "USER", "ADMIN").andExpect(status().isOk());
        assertEquals(3, countEvents(id));
        assertEquals(List.of("ADMIN", "USER"), jdbc.queryForList(
                "SELECT new_level FROM user_access_events WHERE target_user_id=? AND previous_level IS NOT NULL ORDER BY id",
                String.class, id));
        assertEquals(admin.get("user").get("id").asLong(), jdbc.queryForObject(
                "SELECT actor_user_id FROM user_access_events WHERE target_user_id=? ORDER BY id LIMIT 1",
                Long.class, id));
        mvc.perform(delete("/api/users/" + id).header("Authorization", bearer(token)))
                .andExpect(status().isNoContent());
        assertEquals(3, countEvents(id));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM attendance_days WHERE user_id=?", Integer.class, id));
        assertEquals(1, jdbc.queryForObject("SELECT COUNT(*) FROM users_roles WHERE user_id=?", Integer.class, id));
    }

    @Test
    void rejectsSelfChangesForeignTenantsMalformedLevelsAndStaleChangesWithoutAuditWrites() throws Exception {
        JsonNode admin = register();
        String token = admin.get("accessToken").asText();
        long adminId = admin.get("user").get("id").asLong();
        change(token, adminId, "USER", "ADMIN").andExpect(status().isConflict());
        mvc.perform(delete("/api/users/" + adminId).header("Authorization", bearer(token)))
                .andExpect(status().isConflict());
        JsonNode target = create(token, null);
        long id = target.get("id").asLong();
        change(token, id, "ADMIN", "ADMIN").andExpect(status().isConflict());
        String foreign = register().get("accessToken").asText();
        change(foreign, id, "ADMIN", "USER").andExpect(status().isNotFound());
        change(token, id, "SUPERADMIN", "USER").andExpect(status().isBadRequest());
        mvc.perform(put("/api/users/" + id + "/access-level").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content("{}")).andExpect(status().isBadRequest());
        mvc.perform(put("/api/users/" + id + "/access-level")
                .contentType(MediaType.APPLICATION_JSON).content("{\"accessLevel\":\"ADMIN\",\"expectedAccessLevel\":\"USER\"}"))
                .andExpect(status().isUnauthorized());
        assertEquals(1, countEvents(id));
        mvc.perform(delete("/api/users/" + id).header("Authorization", bearer(token))).andExpect(status().isNoContent());
        change(token, id, "ADMIN", "USER").andExpect(status().isNotFound());
    }

    @Test
    void simultaneousCrossDemotionAndDeactivationKeepAnActiveAdministrator() throws Exception {
        for (boolean deactivate : new boolean[] { false, true }) {
            JsonNode first = register();
            String firstToken = first.get("accessToken").asText();
            long firstId = first.get("user").get("id").asLong();
            JsonNode second = create(firstToken, "ADMIN");
            long secondId = second.get("id").asLong();
            String secondToken = login(second.get("username").asText());
            long companyId = jdbc.queryForObject("SELECT company_id FROM users WHERE id=?", Long.class, firstId);
            CountDownLatch ready = new CountDownLatch(2);
            CountDownLatch go = new CountDownLatch(1);
            ExecutorService executor = Executors.newFixedThreadPool(2);
            try {
                Future<Integer> a = executor.submit(() -> concurrentMutation(firstToken, secondId, deactivate, ready, go));
                Future<Integer> b = executor.submit(() -> concurrentMutation(secondToken, firstId, false, ready, go));
                assertTrue(ready.await(10, TimeUnit.SECONDS));
                go.countDown();
                List<Integer> statuses = List.of(a.get(20, TimeUnit.SECONDS), b.get(20, TimeUnit.SECONDS));
                assertEquals(1, statuses.stream().filter(status -> status == 200 || status == 204).count());
                assertTrue(statuses.stream().anyMatch(status -> status == 401 || status == 403 || status == 409));
                assertEquals(1, jdbc.queryForObject("""
                        SELECT COUNT(*) FROM users u WHERE u.company_id=? AND u.enabled=TRUE
                        AND EXISTS (SELECT 1 FROM users_roles ur JOIN roles r ON r.id=ur.role_id
                                    WHERE ur.user_id=u.id AND r.name='ROLE_ADMIN')
                        """, Integer.class, companyId));
            } finally {
                executor.shutdownNow();
            }
        }
    }

    @Test
    void failedAuditInsertRollsBackTheAccessChange() throws Exception {
        JsonNode admin = register();
        String token = admin.get("accessToken").asText();
        long actorId = admin.get("user").get("id").asLong();
        JsonNode target = create(token, null);
        long targetId = target.get("id").asLong();
        var transaction = new org.springframework.transaction.support.TransactionTemplate(
                transactionManager);
        assertThrows(org.springframework.dao.DataIntegrityViolationException.class, () ->
                transaction.executeWithoutResult(status -> {
                    accounts.changeAccessLevel(jdbc.queryForObject("SELECT company_id FROM users WHERE id=?", Long.class, actorId),
                            targetId, actorId, com.arinno.deneb.organization.domain.AccessLevel.ADMIN,
                            com.arinno.deneb.organization.domain.AccessLevel.USER);
                    jdbc.update("INSERT INTO user_access_events (company_id,actor_user_id,target_user_id,occurred_at,new_level) VALUES (?,?,?,?,?)",
                            -1L, actorId, targetId, java.sql.Timestamp.from(java.time.Instant.now()), "ADMIN");
                }));
        mvc.perform(get("/api/users/" + targetId).header("Authorization", bearer(token)))
                .andExpect(status().isOk()).andExpect(jsonPath("$.accessLevel").value("USER"));
        assertEquals(1, countEvents(targetId));
    }

    @Autowired private org.springframework.transaction.PlatformTransactionManager transactionManager;
    @Autowired private com.arinno.deneb.organization.application.AccountService accounts;

    private int concurrentMutation(String token, long id, boolean deactivate, CountDownLatch ready,
                                   CountDownLatch go) throws Exception {
        ready.countDown();
        if (!go.await(10, TimeUnit.SECONDS)) throw new IllegalStateException("Concurrent test start timed out");
        return deactivate
                ? mvc.perform(delete("/api/users/" + id).header("Authorization", bearer(token)))
                    .andReturn().getResponse().getStatus()
                : change(token, id, "USER", "ADMIN").andReturn().getResponse().getStatus();
    }

    private org.springframework.test.web.servlet.ResultActions change(String token, long id,
                                                                       String level, String expected) throws Exception {
        return mvc.perform(put("/api/users/" + id + "/access-level").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of("accessLevel", level, "expectedAccessLevel", expected))));
    }

    private JsonNode register() throws Exception {
        String username = "roles-" + UUID.randomUUID().toString().substring(0, 20);
        return body(mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of("companyName", username, "username", username,
                        "email", username + "@example.test", "password", PASSWORD, "firstName", "Access", "lastName", "Admin"))))
                .andExpect(status().isOk()).andReturn());
    }

    private JsonNode create(String token, String level) throws Exception {
        String username = "member-" + UUID.randomUUID().toString().substring(0, 20);
        var request = new java.util.HashMap<String, Object>(Map.of("username", username, "email", username + "@example.test",
                "password", PASSWORD, "firstName", "Access", "lastName", "Member"));
        if (level != null) request.put("accessLevel", level);
        return body(mvc.perform(post("/api/users").header("Authorization", bearer(token))
                .contentType(MediaType.APPLICATION_JSON).content(mapper.writeValueAsString(request)))
                .andExpect(status().isCreated()).andReturn());
    }

    private String login(String username) throws Exception {
        return body(mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                .content(mapper.writeValueAsString(Map.of("username", username, "password", PASSWORD))))
                .andExpect(status().isOk()).andReturn()).get("accessToken").asText();
    }

    private int countEvents(long id) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM user_access_events WHERE target_user_id=?", Integer.class, id);
    }

    private JsonNode body(MvcResult result) throws Exception {
        return mapper.readTree(result.getResponse().getContentAsString());
    }

    private static String bearer(String token) { return "Bearer " + token; }
    private static String secret() {
        byte[] bytes = new byte[48];
        new SecureRandom().nextBytes(bytes);
        return Base64.getEncoder().encodeToString(bytes);
    }
}
