package com.arinno.deneb.claims.persistence;

import com.arinno.deneb.claims.domain.ClaimDimension;
import com.arinno.deneb.shared.error.ApiException;
import java.sql.Statement;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.support.GeneratedKeyHolder;
import org.springframework.jdbc.support.KeyHolder;
import org.springframework.stereotype.Repository;

@Repository
public class ContractDimensionCatalog {
    private static final int BAD_REQUEST = 400;
    private static final int CONFLICT = 409;
    private static final int MAX_OPTIONS = 100;
    private static final int MAX_LABEL_LENGTH = 120;
    private final JdbcTemplate jdbc;

    public ContractDimensionCatalog(JdbcTemplate jdbc) {
        this.jdbc = jdbc;
    }

    public List<DimensionOption> options(Long companyId, Long contractId, ClaimDimension dimension) {
        return jdbc.query("""
                SELECT dim_option.id, dim_option.label
                FROM %s association
                JOIN %s dim_option ON dim_option.id = association.option_id
                WHERE association.company_id = ? AND association.contract_id = ?
                ORDER BY lower(dim_option.label), dim_option.id
                """.formatted(dimension.contractTable(), dimension.table()),
                (result, row) -> new DimensionOption(result.getLong("id"), result.getString("label")),
                companyId, contractId);
    }

    public void replace(Long companyId, Long contractId, ClaimDimension dimension, List<String> requestedLabels) {
        List<String> labels = normalizeLabels(dimension, requestedLabels);
        ensureNoClaimUsesRemovedOption(companyId, contractId, dimension, labels);
        Set<String> requested = labels.stream()
                .map(label -> label.toLowerCase(Locale.ROOT))
                .collect(java.util.stream.Collectors.toSet());
        List<DimensionOption> current = options(companyId, contractId, dimension);
        for (DimensionOption option : current) {
            if (!requested.contains(option.label().toLowerCase(Locale.ROOT))) {
                jdbc.update("DELETE FROM " + dimension.contractTable()
                                + " WHERE company_id = ? AND contract_id = ? AND option_id = ?",
                        companyId, contractId, option.id());
            }
        }
        Set<String> existing = current.stream()
                .map(option -> option.label().toLowerCase(Locale.ROOT))
                .filter(requested::contains)
                .collect(java.util.stream.Collectors.toSet());
        for (String label : labels) {
            if (existing.contains(label.toLowerCase(Locale.ROOT))) continue;
            long optionId = findOrCreateOption(companyId, dimension, label);
            jdbc.update("INSERT INTO " + dimension.contractTable()
                            + " (contract_id, option_id, company_id) VALUES (?, ?, ?)",
                    contractId, optionId, companyId);
        }
    }

    public void validateOption(Long companyId, Long contractId, ClaimDimension dimension, Long optionId) {
        if (optionId == null) return;
        Integer matches = jdbc.queryForObject("""
                SELECT COUNT(*)
                FROM %s association
                JOIN %s dim_option ON dim_option.id = association.option_id
                WHERE association.company_id = ? AND association.contract_id = ? AND dim_option.id = ?
                """.formatted(dimension.contractTable(), dimension.table()),
                Integer.class, companyId, contractId, optionId);
        if (matches == null || matches != 1) {
            throw new ApiException(BAD_REQUEST,
                    dimension.label() + " debe estar asociado al contrato del expediente");
        }
    }

    private List<String> normalizeLabels(ClaimDimension dimension, List<String> requestedLabels) {
        if (requestedLabels == null) return List.of();
        if (requestedLabels.size() > MAX_OPTIONS) {
            throw new ApiException(BAD_REQUEST, "No se pueden asociar más de 100 opciones de " + dimension.label());
        }
        Set<String> normalized = new HashSet<>();
        List<String> labels = new ArrayList<>();
        for (String requested : requestedLabels) {
            if (requested == null || requested.isBlank()) continue;
            String label = requested.trim();
            if (label.length() > MAX_LABEL_LENGTH) {
                throw new ApiException(BAD_REQUEST, dimension.label() + " no puede superar 120 caracteres");
            }
            if (normalized.add(label.toLowerCase(Locale.ROOT))) labels.add(label);
        }
        return labels;
    }

    private void ensureNoClaimUsesRemovedOption(Long companyId, Long contractId,
                                                ClaimDimension dimension, List<String> labels) {
        String sql = """
                SELECT COUNT(*)
                FROM claim_cases claim
                JOIN %s association
                  ON association.contract_id = claim.contract_id
                 AND association.option_id = claim.%s
                 AND association.company_id = claim.company_id
                JOIN %s dim_option ON dim_option.id = association.option_id
                WHERE claim.company_id = ? AND claim.contract_id = ?
                  AND claim.%s IS NOT NULL
                """.formatted(dimension.contractTable(), dimension.claimColumn(),
                dimension.table(), dimension.claimColumn());
        List<Object> parameters = new ArrayList<>(List.of(companyId, contractId));
        if (!labels.isEmpty()) {
            sql += " AND lower(dim_option.label) NOT IN (" + String.join(",", java.util.Collections.nCopies(labels.size(), "?")) + ")";
            labels.forEach(label -> parameters.add(label.toLowerCase(Locale.ROOT)));
        }
        Integer inUse = jdbc.queryForObject(sql, Integer.class, parameters.toArray());
        if (inUse != null && inUse > 0) {
            throw new ApiException(CONFLICT,
                    "No se pueden quitar opciones de " + dimension.label() + " utilizadas por expedientes");
        }
    }

    private long findOrCreateOption(Long companyId, ClaimDimension dimension, String label) {
        List<Long> existing = jdbc.query("SELECT id FROM " + dimension.table()
                        + " WHERE company_id = ? AND lower(label) = ?",
                (result, row) -> result.getLong(1), companyId, label.toLowerCase(Locale.ROOT));
        if (!existing.isEmpty()) return existing.get(0);

        KeyHolder key = new GeneratedKeyHolder();
        jdbc.update(connection -> {
            var statement = connection.prepareStatement(
                    "INSERT INTO " + dimension.table() + " (company_id, label) VALUES (?, ?)",
                    Statement.RETURN_GENERATED_KEYS);
            statement.setLong(1, companyId);
            statement.setString(2, label);
            return statement;
        }, key);
        Number generatedId = key.getKey();
        if (generatedId == null) throw new IllegalStateException("Database did not return a dimension ID");
        return generatedId.longValue();
    }

    public record DimensionOption(Long id, String label) {
    }
}
