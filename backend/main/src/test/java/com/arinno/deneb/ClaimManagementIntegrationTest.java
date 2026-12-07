package com.arinno.deneb;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
class ClaimManagementIntegrationTest {
    private static final String TEST_JWT_SECRET = randomBase64();
    private static final String TEST_PASSWORD = "Claim-test-password-2026";

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private ObjectMapper objectMapper;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @DynamicPropertySource
    static void jwtSecret(DynamicPropertyRegistry properties) {
        properties.add("deneb.jwt.secret", () -> TEST_JWT_SECRET);
    }

    @Test
    void createsAndTracksCaseUsingItsTenantContractAndStatus() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String ownerToken = register("claims-owner-" + suffix, "claims-owner-" + suffix + "@example.test");

        MvcResult contractsResult = mockMvc.perform(get("/api/claims/contracts")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andReturn();
        JsonNode contracts = objectMapper.readTree(contractsResult.getResponse().getContentAsString());
        long murimarId = contractId(contracts, "MURIMAR");
        long occidentId = contractId(contracts, "OCCIDENT");
        mockMvc.perform(put("/api/contracts/" + murimarId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "MURIMAR", "name", "Murimar",
                                "policyBranches", List.of(), "incidentTypes", List.of("Daño eléctrico"),
                                "incidentCauses", List.of(), "guarantees", List.of()))))
                .andExpect(status().isOk());
        MvcResult dimensionsResult = mockMvc.perform(get("/api/claims/contracts/" + murimarId + "/dimensions")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.incidentTypes[0].label").value("Daño eléctrico"))
                .andReturn();
        long incidentTypeId = objectMapper.readTree(dimensionsResult.getResponse().getContentAsString())
                .get("incidentTypes").get(0).get("id").asLong();
        mockMvc.perform(put("/api/contracts/" + occidentId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "OCCIDENT", "name", "Occident",
                                "policyBranches", List.of(), "incidentTypes",
                                List.of("Daño eléctrico", "Inundaciones"),
                                "incidentCauses", List.of(), "guarantees", List.of()))))
                .andExpect(status().isOk());
        MvcResult occidentDimensions = mockMvc.perform(get("/api/claims/contracts/" + occidentId + "/dimensions")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode occidentTypes = objectMapper.readTree(occidentDimensions.getResponse().getContentAsString())
                .get("incidentTypes");
        org.junit.jupiter.api.Assertions.assertEquals(incidentTypeId, occidentTypes.get(0).get("id").asLong());
        long occidentOnlyTypeId = occidentTypes.get(1).get("id").asLong();
        MvcResult handlersResult = mockMvc.perform(get("/api/claims/handlers")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andReturn();
        long handlerUserId = objectMapper.readTree(handlersResult.getResponse().getContentAsString())
                .get(0).get("id").asLong();

        MvcResult statusesResult = mockMvc.perform(get("/api/claims/contracts/" + murimarId + "/statuses")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].initial").value(true))
                .andReturn();
        JsonNode statuses = objectMapper.readTree(statusesResult.getResponse().getContentAsString());
        long initialStatus = statuses.get(0).get("id").asLong();
        long nextStatus = statuses.get(1).get("id").asLong();
        MvcResult foreignStatusesResult = mockMvc.perform(get("/api/claims/contracts/" + occidentId + "/statuses")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andReturn();
        long foreignContractStatus = objectMapper.readTree(foreignStatusesResult.getResponse().getContentAsString())
                .get(0).get("id").asLong();

        MvcResult created = mockMvc.perform(post("/api/claims")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", murimarId, "statusId", initialStatus,
                                "handlerUserId", handlerUserId, "externalNumber", "  mq-2026-001 ",
                                "insuredName", "Asegurado de prueba",
                                "incidentTypeId", incidentTypeId))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.externalNumber").value("MQ-2026-001"))
                .andExpect(jsonPath("$.statusId").value(initialStatus))
                .andExpect(jsonPath("$.handlerUserId").value(handlerUserId))
                .andExpect(jsonPath("$.handlerName").value("Claims Admin"))
                .andExpect(jsonPath("$.contributors.length()").value(1))
                .andExpect(jsonPath("$.contributors[0].id").value(handlerUserId))
                .andExpect(jsonPath("$.incidentTypeId").value(incidentTypeId))
                .andExpect(jsonPath("$.incidentType").value("Daño eléctrico"))
                .andReturn();
        long caseId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();
        JsonNode contractStatuses = objectMapper.readTree(mockMvc.perform(get("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        JsonNode nextAssignment = null;
        for (JsonNode assignment : contractStatuses.get("assigned")) {
            if (assignment.get("id").asLong() == nextStatus) nextAssignment = assignment;
        }
        org.junit.jupiter.api.Assertions.assertNotNull(nextAssignment);
        Map<String, Object> replacementStatus = Map.of(
                "statusOptionId", nextAssignment.get("statusOptionId").asLong(),
                "label", nextAssignment.get("label").asText(),
                "category", nextAssignment.get("category").asText(),
                "sortOrder", 1,
                "initial", true,
                "renameShared", false);
        mockMvc.perform(put("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("statuses", List.of(replacementStatus)))))
                .andExpect(status().isConflict());
        mockMvc.perform(put("/api/contracts/" + murimarId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "MURIMAR", "name", "Murimar",
                                "policyBranches", List.of(), "incidentTypes",
                                List.of("Daño eléctrico", "Nueva clasificación"),
                                "incidentCauses", List.of(), "guarantees", List.of()))))
                .andExpect(status().isOk());
        MvcResult updatedDimensions = mockMvc.perform(get("/api/claims/contracts/" + murimarId + "/dimensions")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode updatedIncidentTypes = objectMapper.readTree(updatedDimensions.getResponse().getContentAsString())
                .get("incidentTypes");
        org.junit.jupiter.api.Assertions.assertEquals(incidentTypeId, updatedIncidentTypes.get(0).get("id").asLong());
        org.junit.jupiter.api.Assertions.assertEquals("Nueva clasificación",
                updatedIncidentTypes.get(1).get("label").asText());
        mockMvc.perform(put("/api/contracts/" + murimarId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "MURIMAR", "name", "Murimar",
                                "policyBranches", List.of(), "incidentTypes", List.of(),
                                "incidentCauses", List.of(), "guarantees", List.of()))))
                .andExpect(status().isConflict());
        mockMvc.perform(post("/api/claims")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", murimarId, "statusId", initialStatus,
                                "externalNumber", "FOREIGN-DIMENSION-" + suffix,
                                "incidentTypeId", occidentOnlyTypeId))))
                .andExpect(status().isBadRequest());

        MvcResult secondUserResult = mockMvc.perform(post("/api/users")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", "claims-user-" + suffix,
                                "email", "claims-user-" + suffix + "@example.test",
                                "password", TEST_PASSWORD, "firstName", "Claims", "lastName", "User"))))
                .andExpect(status().isCreated())
                .andReturn();
        long secondUserId = objectMapper.readTree(secondUserResult.getResponse().getContentAsString())
                .get("id").asLong();
        mockMvc.perform(put("/api/claims/" + caseId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("handlerUserId", handlerUserId,
                                "contributorUserIds", List.of(handlerUserId, secondUserId)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contributors.length()").value(2))
                .andExpect(jsonPath("$.contributors[1].id").value(secondUserId));
        mockMvc.perform(delete("/api/users/" + secondUserId).header("Authorization", bearer(ownerToken)))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/claims/" + caseId).header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contributors[1].active").value(false));
        mockMvc.perform(put("/api/claims/" + caseId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("handlerUserId", handlerUserId,
                                "contributorUserIds", List.of(handlerUserId, secondUserId)))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contributors.length()").value(2));
        mockMvc.perform(put("/api/claims/" + caseId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contributorUserIds", List.of()))))
                .andExpect(status().isBadRequest());

        mockMvc.perform(post("/api/claims/" + caseId + "/notes")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("text", "Se ha solicitado documentación."))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("NOTE"));

        mockMvc.perform(post("/api/claims/" + caseId + "/agenda")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("scheduledDate", "2026-12-10", "code", "LLAMAR",
                                "text", "Revisar respuesta"))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.kind").value("AGENDA"))
                .andExpect(jsonPath("$.scheduledDate").value("2026-12-10"));

        mockMvc.perform(put("/api/claims/" + caseId + "/status")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("statusId", nextStatus))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.statusId").value(nextStatus))
                .andExpect(jsonPath("$.timeline[0].kind").value("STATUS_CHANGE"))
                .andExpect(jsonPath("$.timeline[0].previousStatusId").value(initialStatus))
                .andExpect(jsonPath("$.timeline[0].newStatusId").value(nextStatus));

        JsonNode activeStatusConfig = objectMapper.readTree(mockMvc.perform(get("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        JsonNode retainedStatus = null;
        for (JsonNode assignment : activeStatusConfig.get("assigned")) {
            if (assignment.get("id").asLong() == nextStatus) retainedStatus = assignment;
        }
        org.junit.jupiter.api.Assertions.assertNotNull(retainedStatus);
        Map<String, Object> onlyRetainedStatus = Map.of(
                "statusOptionId", retainedStatus.get("statusOptionId").asLong(),
                "label", retainedStatus.get("label").asText(),
                "category", retainedStatus.get("category").asText(),
                "sortOrder", 1,
                "initial", true,
                "renameShared", false);
        mockMvc.perform(put("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("statuses", List.of(onlyRetainedStatus)))))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/claims/" + caseId).header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.timeline[0].previousStatusLabel").value("Localizando referencias"));
        org.junit.jupiter.api.Assertions.assertFalse(jdbcTemplate.queryForObject(
                "SELECT enabled FROM contract_statuses WHERE id = ?", Boolean.class, initialStatus));

        mockMvc.perform(get("/api/claims?number=001")
                        .header("Authorization", bearer(ownerToken)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.contractSummaries[0].totalCases").value(1))
                .andExpect(jsonPath("$.content[0].contractId").value(murimarId));

        mockMvc.perform(post("/api/claims")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", murimarId, "externalNumber", "mq-2026-001"))))
                .andExpect(status().isConflict());

        mockMvc.perform(post("/api/claims")
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", murimarId, "statusId", foreignContractStatus,
                                "externalNumber", "wrong-contract-status"))))
                .andExpect(status().isBadRequest());

        String anotherTenant = register("claims-other-" + suffix, "claims-other-" + suffix + "@example.test");
        MvcResult foreignHandlersResult = mockMvc.perform(get("/api/claims/handlers")
                        .header("Authorization", bearer(anotherTenant)))
                .andExpect(status().isOk())
                .andReturn();
        long foreignHandlerId = objectMapper.readTree(foreignHandlersResult.getResponse().getContentAsString())
                .get(0).get("id").asLong();
        mockMvc.perform(put("/api/claims/" + caseId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("handlerUserId", foreignHandlerId))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(put("/api/claims/" + caseId)
                        .header("Authorization", bearer(ownerToken))
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contributorUserIds", List.of(foreignHandlerId)))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/claims/" + caseId).header("Authorization", bearer(anotherTenant)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/claims/contracts/" + murimarId + "/statuses")
                        .header("Authorization", bearer(anotherTenant)))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/claims/contracts/" + occidentId + "/statuses")
                        .header("Authorization", bearer(anotherTenant)))
                .andExpect(status().isNotFound());
    }

    @Test
    void listsOnlyContributorCasesForUsersAndAllCompanyCasesForAdmins() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String adminToken = register("claim-scope-admin-" + suffix, "claim-scope-admin-" + suffix + "@example.test");
        String adminAuthorization = bearer(adminToken);
        JsonNode contracts = objectMapper.readTree(mockMvc.perform(get("/api/claims/contracts")
                        .header("Authorization", adminAuthorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long contractId = contractId(contracts, "MURIMAR");
        long otherContractId = contractId(contracts, "OCCIDENT");
        JsonNode statuses = objectMapper.readTree(mockMvc.perform(get("/api/claims/contracts/" + contractId + "/statuses")
                        .header("Authorization", adminAuthorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long statusId = statuses.get(0).get("id").asLong();
        JsonNode otherStatuses = objectMapper.readTree(mockMvc.perform(
                        get("/api/claims/contracts/" + otherContractId + "/statuses")
                                .header("Authorization", adminAuthorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long otherGestionesStatusId = statusIdForCategory(otherStatuses, "GESTION");
        long otherPendingStatusId = statusIdForCategory(otherStatuses, "PENDIENTE");

        String username = "claim-scope-user-" + suffix;
        MvcResult createdUser = mockMvc.perform(post("/api/users")
                        .header("Authorization", adminAuthorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "email", username + "@example.test",
                                "password", TEST_PASSWORD, "firstName", "Claim", "lastName", "User",
                                "accessLevel", "USER"))))
                .andExpect(status().isCreated())
                .andReturn();
        long userId = objectMapper.readTree(createdUser.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(post("/api/claims")
                        .header("Authorization", adminAuthorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", contractId, "statusId", statusId,
                                "externalNumber", "ADMIN-" + suffix))))
                .andExpect(status().isCreated());
        String userCaseNumber = ("USER-" + suffix).toUpperCase(java.util.Locale.ROOT);
        mockMvc.perform(post("/api/claims")
                        .header("Authorization", adminAuthorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", contractId, "statusId", statusId,
                                "externalNumber", userCaseNumber, "contributorUserIds", List.of(userId)))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/claims")
                        .header("Authorization", adminAuthorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", otherContractId, "statusId", otherGestionesStatusId,
                                "externalNumber", "OTHER-GESTION-" + suffix))))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/claims")
                        .header("Authorization", adminAuthorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", otherContractId, "statusId", otherPendingStatusId,
                                "externalNumber", "OTHER-PENDING-" + suffix))))
                .andExpect(status().isCreated());

        MvcResult login = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", username, "password", TEST_PASSWORD))))
                .andExpect(status().isOk())
                .andReturn();
        String userAuthorization = bearer(objectMapper.readTree(login.getResponse().getContentAsString())
                .get("accessToken").asText());
        mockMvc.perform(get("/api/claims").header("Authorization", userAuthorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.contractSummaries[0].totalCases").value(1))
                .andExpect(jsonPath("$.content[0].externalNumber").value(userCaseNumber));
        mockMvc.perform(get("/api/claims").header("Authorization", adminAuthorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.contractSummaries.length()").value(2));
        mockMvc.perform(get("/api/claims?categories=GESTION").header("Authorization", adminAuthorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(3))
                .andExpect(jsonPath("$.contractSummaries.length()").value(2));
        mockMvc.perform(get("/api/claims?categories=PENDIENTE").header("Authorization", adminAuthorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.contractSummaries[0].contractId").value(otherContractId));
        mockMvc.perform(get("/api/claims?categories=GESTION&categories=PENDIENTE")
                        .header("Authorization", adminAuthorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(4))
                .andExpect(jsonPath("$.contractSummaries.length()").value(2));
        mockMvc.perform(get("/api/claims?categories=GESTION").header("Authorization", userAuthorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(1))
                .andExpect(jsonPath("$.content[0].externalNumber").value(userCaseNumber));

        String anotherTenant = register("claim-scope-other-" + suffix,
                "claim-scope-other-" + suffix + "@example.test");
        mockMvc.perform(get("/api/claims").header("Authorization", bearer(anotherTenant)))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.totalElements").value(0))
                .andExpect(jsonPath("$.contractSummaries.length()").value(0));
    }

    @Test
    void managesContractsCopiesStatusesAndCascadesPhysicalDeletion() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String token = register("contract-owner-" + suffix, "contract-owner-" + suffix + "@example.test");
        String authorization = bearer(token);

        MvcResult listed = mockMvc.perform(get("/api/contracts").header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(3))
                .andReturn();
        JsonNode contracts = objectMapper.readTree(listed.getResponse().getContentAsString());
        long templateId = contractId(contracts, "MURIMAR");
        long helvetiaId = contractId(contracts, "HELVETIA");
        JsonNode responsibles = objectMapper.readTree(mockMvc.perform(get("/api/contracts/responsibles")
                        .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(1))
                .andReturn().getResponse().getContentAsString());
        long responsibleUserId = responsibles.get(0).get("id").asLong();

        MvcResult created = mockMvc.perform(post("/api/contracts")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "TEST-" + suffix, "name", "Contrato de prueba",
                                "templateContractId", templateId, "responsibleUserId", responsibleUserId))))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.active").value(true))
                .andExpect(jsonPath("$.responsibleUserId").value(responsibleUserId))
                .andExpect(jsonPath("$.responsibleUserName").value("Claims Admin"))
                .andReturn();
        long contractId = objectMapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();

        mockMvc.perform(get("/api/contracts/" + contractId).header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(("TEST-" + suffix).toUpperCase(java.util.Locale.ROOT)));
        mockMvc.perform(post("/api/contracts")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "TEST-" + suffix, "name", "Duplicado",
                                "templateContractId", templateId))))
                .andExpect(status().isConflict());
        mockMvc.perform(put("/api/contracts/" + helvetiaId)
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "HELVETIA-2", "name", "Helvetia"))))
                .andExpect(status().isBadRequest());

        MvcResult templateStatuses = mockMvc.perform(get("/api/claims/contracts/" + templateId + "/statuses")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn();
        int templateStatusCount = objectMapper.readTree(templateStatuses.getResponse().getContentAsString()).size();
        MvcResult copiedStatuses = mockMvc.perform(get("/api/claims/contracts/" + contractId + "/statuses")
                        .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].initial").value(true))
                .andReturn();
        org.junit.jupiter.api.Assertions.assertEquals(templateStatusCount,
                objectMapper.readTree(copiedStatuses.getResponse().getContentAsString()).size());
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject("""
                SELECT COUNT(DISTINCT option.id)
                FROM contract_statuses assignment
                JOIN claim_status_options option ON option.id = assignment.status_option_id
                WHERE assignment.contract_id IN (?, ?)
                  AND option.label = 'Pendiente respuesta causante'
                  AND option.common_category = 'PENDIENTE'
                """, Integer.class, templateId, contractId));
        long initialStatus = objectMapper.readTree(copiedStatuses.getResponse().getContentAsString())
                .get(0).get("id").asLong();
        JsonNode copiedStatus = objectMapper.readTree(mockMvc.perform(get("/api/contracts/" + contractId + "/statuses")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString())
                .get("assigned").get(0);
        Map<String, Object> keepInitialStatus = Map.of(
                "statusOptionId", copiedStatus.get("statusOptionId").asLong(),
                "label", copiedStatus.get("label").asText(),
                "category", copiedStatus.get("category").asText(),
                "sortOrder", 1,
                "initial", true,
                "renameShared", false);
        mockMvc.perform(put("/api/contracts/" + contractId + "/statuses")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("statuses", List.of(keepInitialStatus)))))
                .andExpect(status().isNoContent());
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM contract_statuses WHERE contract_id = ?", Integer.class, contractId));

        mockMvc.perform(put("/api/contracts/" + contractId)
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "EDIT-" + suffix, "name", "Contrato actualizado",
                                "responsibleUserId", responsibleUserId))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.code").value(("EDIT-" + suffix).toUpperCase(java.util.Locale.ROOT)))
                .andExpect(jsonPath("$.name").value("Contrato actualizado"))
                .andExpect(jsonPath("$.responsibleUserId").value(responsibleUserId));

        MvcResult createdCase = mockMvc.perform(post("/api/claims")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", contractId, "statusId", initialStatus,
                                "externalNumber", "CASCADE-" + suffix))))
                .andExpect(status().isCreated()).andReturn();
        long caseId = objectMapper.readTree(createdCase.getResponse().getContentAsString()).get("id").asLong();
        mockMvc.perform(post("/api/claims/" + caseId + "/notes")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("text", "Nota de prueba para cascada"))))
                .andExpect(status().isCreated());

        mockMvc.perform(patch("/api/contracts/" + contractId + "/active")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("active", false))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(false));
        mockMvc.perform(post("/api/claims")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("contractId", contractId, "statusId", initialStatus,
                                "externalNumber", "INACTIVE-" + suffix))))
                .andExpect(status().isNotFound());
        mockMvc.perform(get("/api/claims/" + caseId).header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.contractName").value("Contrato actualizado"));
        MvcResult inactiveContracts = mockMvc.perform(get("/api/contracts")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn();
        org.junit.jupiter.api.Assertions.assertFalse(contractActive(
                objectMapper.readTree(inactiveContracts.getResponse().getContentAsString()), contractId));
        mockMvc.perform(get("/api/claims/contracts").param("includeInactive", "true")
                        .header("Authorization", authorization))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(4));

        String otherTenantToken = register("contract-other-" + suffix,
                "contract-other-" + suffix + "@example.test");
        JsonNode otherTenantHandlers = objectMapper.readTree(mockMvc.perform(get("/api/contracts/responsibles")
                        .header("Authorization", bearer(otherTenantToken)))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long otherTenantUserId = otherTenantHandlers.get(0).get("id").asLong();
        mockMvc.perform(put("/api/contracts/" + contractId)
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("code", "EDIT-" + suffix, "name", "Contrato actualizado",
                                "responsibleUserId", otherTenantUserId))))
                .andExpect(status().isBadRequest());
        mockMvc.perform(get("/api/contracts/" + contractId)
                        .header("Authorization", bearer(otherTenantToken)))
                .andExpect(status().isNotFound());

        String regularUsername = "contract-user-" + suffix;
        mockMvc.perform(post("/api/users")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", regularUsername,
                                "email", regularUsername + "@example.test", "password", TEST_PASSWORD,
                                "firstName", "Contract", "lastName", "User", "accessLevel", "USER"))))
                .andExpect(status().isCreated());
        MvcResult regularLogin = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("username", regularUsername, "password", TEST_PASSWORD))))
                .andExpect(status().isOk()).andReturn();
        String regularToken = objectMapper.readTree(regularLogin.getResponse().getContentAsString())
                .get("accessToken").asText();
        mockMvc.perform(get("/api/contracts").header("Authorization", bearer(regularToken)))
                .andExpect(status().isForbidden());

        mockMvc.perform(patch("/api/contracts/" + contractId + "/active")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("active", true))))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.active").value(true));

        org.junit.jupiter.api.Assertions.assertTrue(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM claim_timeline_entries WHERE case_id = ?", Integer.class, caseId) > 0);
        jdbcTemplate.update("DELETE FROM insurance_contracts WHERE id = ?", contractId);
        org.junit.jupiter.api.Assertions.assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM contract_statuses WHERE contract_id = ?", Integer.class, contractId));
        org.junit.jupiter.api.Assertions.assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM claim_cases WHERE contract_id = ?", Integer.class, contractId));
        org.junit.jupiter.api.Assertions.assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM claim_timeline_entries WHERE case_id = ?", Integer.class, caseId));
    }

    @Test
    void managesSharedAndContractSpecificStatuses() throws Exception {
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 12);
        String token = register("status-owner-" + suffix, "status-owner-" + suffix + "@example.test");
        String authorization = bearer(token);

        JsonNode contracts = objectMapper.readTree(mockMvc.perform(get("/api/contracts")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        long murimarId = contractId(contracts, "MURIMAR");
        long occidentId = contractId(contracts, "OCCIDENT");

        JsonNode initial = objectMapper.readTree(mockMvc.perform(get("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        List<Map<String, Object>> assignments = new java.util.ArrayList<>();
        long sharedOptionId = -1;
        for (JsonNode status : initial.get("assigned")) {
            long optionId = status.get("statusOptionId").asLong();
            String label = status.get("label").asText();
            boolean localRename = label.equals("Localizando referencias");
            boolean sharedRename = label.equals("Pendiente respuesta causante");
            if (sharedRename) sharedOptionId = optionId;
            assignments.add(Map.of(
                    "statusOptionId", optionId,
                    "label", localRename ? "Buscando datos iniciales Murimar"
                            : sharedRename ? "Pendiente respuesta causante compartida" : label,
                    "category", status.get("category").asText(),
                    "sortOrder", status.get("sortOrder").asInt(),
                    "initial", status.get("initial").asBoolean(),
                    "renameShared", sharedRename));
        }
        assignments.add(Map.of("label", "Revisión específica",
                "category", "GESTION", "sortOrder", assignments.size() + 1,
                "initial", false, "renameShared", false));

        mockMvc.perform(put("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("statuses", assignments))))
                .andExpect(status().isNoContent());

        JsonNode murimarStatuses = objectMapper.readTree(mockMvc.perform(get("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        org.junit.jupiter.api.Assertions.assertTrue(containsStatus(murimarStatuses.get("assigned"),
                "Buscando datos iniciales Murimar"));
        org.junit.jupiter.api.Assertions.assertTrue(containsStatus(murimarStatuses.get("assigned"),
                "Revisión específica"));
        long unusedOptionId = statusOptionIdForLabel(murimarStatuses.get("assigned"), "Revisión específica");
        long renamedSharedOptionId = statusOptionIdForLabel(
                murimarStatuses.get("assigned"), "Pendiente respuesta causante compartida");

        List<Map<String, Object>> renamedAssignments = new java.util.ArrayList<>();
        for (JsonNode status : murimarStatuses.get("assigned")) {
            String label = status.get("label").asText();
            boolean renameLocally = label.equals("Pendiente respuesta causante compartida")
                    || label.equals("Revisión específica");
            renamedAssignments.add(Map.of(
                    "statusOptionId", status.get("statusOptionId").asLong(),
                    "label", label.equals("Pendiente respuesta causante compartida")
                            ? "Pendiente respuesta causante Murimar"
                            : label.equals("Revisión específica") ? "Revisión específica modificada" : label,
                    "category", status.get("category").asText(),
                    "sortOrder", status.get("sortOrder").asInt(),
                    "initial", status.get("initial").asBoolean(),
                    "renameShared", !renameLocally));
        }
        mockMvc.perform(put("/api/contracts/" + murimarId + "/statuses")
                        .header("Authorization", authorization)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("statuses", renamedAssignments))))
                .andExpect(status().isNoContent());

        org.junit.jupiter.api.Assertions.assertEquals(0, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM claim_status_options WHERE id = ?", Integer.class, unusedOptionId));
        org.junit.jupiter.api.Assertions.assertEquals(1, jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM claim_status_options WHERE id = ?", Integer.class, sharedOptionId));
        org.junit.jupiter.api.Assertions.assertTrue(jdbcTemplate.queryForObject(
                "SELECT COUNT(*) FROM contract_statuses WHERE status_option_id = ? AND contract_id <> ?",
                Integer.class, renamedSharedOptionId, murimarId) > 0);

        JsonNode occidentStatuses = objectMapper.readTree(mockMvc.perform(get("/api/contracts/" + occidentId + "/statuses")
                        .header("Authorization", authorization))
                .andExpect(status().isOk()).andReturn().getResponse().getContentAsString());
        org.junit.jupiter.api.Assertions.assertTrue(containsStatus(occidentStatuses.get("assigned"),
                "Pendiente respuesta causante compartida"));
        org.junit.jupiter.api.Assertions.assertFalse(containsStatus(occidentStatuses.get("assigned"),
                "Pendiente respuesta causante Murimar"));
    }

    private long statusOptionIdForLabel(JsonNode statuses, String label) {
        for (JsonNode status : statuses) {
            if (label.equals(status.get("label").asText())) return status.get("statusOptionId").asLong();
        }
        throw new AssertionError("Status option not found: " + label);
    }

    private boolean containsStatus(JsonNode statuses, String label) {
        for (JsonNode status : statuses) {
            if (label.equals(status.get("label").asText())) return true;
        }
        return false;
    }

    private long statusIdForCategory(JsonNode statuses, String category) {
        for (JsonNode status : statuses) {
            if (category.equals(status.get("category").asText())) return status.get("id").asLong();
        }
        throw new AssertionError("Status category not found: " + category);
    }

    private long contractId(JsonNode contracts, String code) {
        for (JsonNode contract : contracts) {
            if (code.equals(contract.get("code").asText())) return contract.get("id").asLong();
        }
        throw new AssertionError("Contract not found: " + code);
    }

    private boolean contractActive(JsonNode contracts, long id) {
        for (JsonNode contract : contracts) {
            if (id == contract.get("id").asLong()) return contract.get("active").asBoolean();
        }
        throw new AssertionError("Contract not found: " + id);
    }

    private String register(String username, String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/register")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(json(Map.of("companyName", "Claims " + username, "username", username,
                                "email", email, "password", TEST_PASSWORD,
                                "firstName", "Claims", "lastName", "Admin"))))
                .andExpect(status().isOk())
                .andReturn();
        return objectMapper.readTree(result.getResponse().getContentAsString()).get("accessToken").asText();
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
