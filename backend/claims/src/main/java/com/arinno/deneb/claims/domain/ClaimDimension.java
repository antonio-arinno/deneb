package com.arinno.deneb.claims.domain;

public enum ClaimDimension {
    POLICY_BRANCH("policy_branches", "contract_policy_branches", "policy_branch_id", "Ramo de póliza"),
    INCIDENT_TYPE("incident_types", "contract_incident_types", "incident_type_id", "Tipo de siniestro"),
    INCIDENT_CAUSE("incident_causes", "contract_incident_causes", "incident_cause_id", "Causa del siniestro"),
    GUARANTEE("guarantees", "contract_guarantees", "guarantee_id", "Garantía");

    private final String table;
    private final String contractTable;
    private final String claimColumn;
    private final String label;

    ClaimDimension(String table, String contractTable, String claimColumn, String label) {
        this.table = table;
        this.contractTable = contractTable;
        this.claimColumn = claimColumn;
        this.label = label;
    }

    public String table() { return table; }
    public String contractTable() { return contractTable; }
    public String claimColumn() { return claimColumn; }
    public String label() { return label; }
}
