package com.arinno.deneb;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertThrows;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.arinno.deneb.organization.application.AccountService;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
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
class DenebSecurityIntegrationTest {
    private static final String TEST_JWT_SECRET = randomBase64();
    private static final String TEST_PASSWORD = randomBase64();
    private static final String NEXT_TEST_PASSWORD = randomBase64();
    private static final String WRONG_TEST_PASSWORD = randomBase64();

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbc;

    @Autowired
    private AccountService accounts;

    @DynamicPropertySource
    static void jwtSecret(DynamicPropertyRegistry properties) {
        properties.add("deneb.jwt.secret", () -> TEST_JWT_SECRET);
    }

    @Test
    void registrationLoginTenantAuthorizationPasswordAndPagination() throws Exception {
        mockMvc.perform(get("/actuator/health"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("UP"));
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON).content("{}"))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors").isArray());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("companyName", "Long Unicode password", "username", "unicode-admin",
                                "email", "unicode@example.test", "password", "🙂".repeat(20),
                                "firstName", "Test", "lastName", "Unicode"))))
                .andExpect(status().isBadRequest())
                .andExpect(jsonPath("$.fieldErrors[0].field").value("password"));
        mockMvc.perform(get("/api/profile")).andExpect(status().isUnauthorized());
        mockMvc.perform(get("/api/profile").header("Authorization", "Bearer invalid.token.value"))
                .andExpect(status().isUnauthorized());

        String adminOne = register("North Company", "admin-one", "admin.one@example.test");
        String adminTwo = register("South Company", "admin-two", "admin.two@example.test");
        MvcResult createdResult = mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(adminOne))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "member-one", "email", "member.one@example.test",
                                "password", TEST_PASSWORD, "firstName", "Member", "lastName", "One"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.username").value("member-one"))
                .andReturn();
        long memberId = objectMapper.readTree(createdResult.getResponse().getContentAsString()).get("id").asLong();
        String memberToken = login("member-one", TEST_PASSWORD);

        mockMvc.perform(get("/api/users").header("Authorization", bearer(memberToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/actuator/metrics").header("Authorization", bearer(memberToken)))
                .andExpect(status().isForbidden());
        mockMvc.perform(get("/actuator/metrics").header("Authorization", bearer(adminOne)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.names").isArray());
        mockMvc.perform(get("/api/users?page=0&size=101").header("Authorization", bearer(adminOne)))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/users").header("Authorization", bearer(adminOne)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(2))
                .andExpect(jsonPath("$.content[0].username").value("admin-one"));
        mockMvc.perform(get("/api/users").header("Authorization", bearer(adminTwo)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].username").value("admin-two"));
        mockMvc.perform(get("/api/users/" + memberId).header("Authorization", bearer(adminTwo)))
                .andExpect(status().isNotFound());

        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "admin-one", "password", WRONG_TEST_PASSWORD))))
                .andExpect(status().isUnauthorized());
        mockMvc.perform(post("/api/profile/password").header("Authorization", bearer(adminOne))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("currentPassword", WRONG_TEST_PASSWORD,
                                "newPassword", NEXT_TEST_PASSWORD))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(post("/api/profile/password").header("Authorization", bearer(adminOne))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("currentPassword", TEST_PASSWORD,
                                "newPassword", NEXT_TEST_PASSWORD))))
                .andExpect(status().isNoContent());
        mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "admin-one", "password", TEST_PASSWORD))))
                .andExpect(status().isUnauthorized());
        login("admin-one", NEXT_TEST_PASSWORD);

        int companiesBeforeDuplicate = countCompanies();
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("companyName", "Duplicate identity", "username", "admin-one",
                                "email", "another@example.test", "password", TEST_PASSWORD,
                                "firstName", "Test", "lastName", "Duplicate"))))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("companyName", "Duplicate email", "username", "another-admin",
                                "email", "admin.one@example.test", "password", TEST_PASSWORD,
                                "firstName", "Test", "lastName", "Duplicate"))))
                .andExpect(status().isConflict());
        assertEquals(companiesBeforeDuplicate, countCompanies());

        int companiesBeforeRollback = countCompanies();
        assertThrows(DataIntegrityViolationException.class, () ->
                accounts.registerCompany("Rollback company", "rollback-user",
                        "a".repeat(251) + "@example.test", TEST_PASSWORD, "Test", "Rollback"));
        assertEquals(companiesBeforeRollback, countCompanies());
    }

    private String register(String company, String username, String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("companyName", company, "username", username,
                                "email", email, "password", TEST_PASSWORD,
                                "firstName", "Admin", "lastName", "Owner"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
    }

    private String login(String username, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "password", password))))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode body = objectMapper.readTree(result.getResponse().getContentAsString());
        return body.get("accessToken").asText();
    }

    private String json(Object body) throws Exception {
        return objectMapper.writeValueAsString(body);
    }

    private int countCompanies() {
        return jdbc.queryForObject("SELECT COUNT(*) FROM companies", Integer.class);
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
