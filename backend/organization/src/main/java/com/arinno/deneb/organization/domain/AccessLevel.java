package com.arinno.deneb.organization.domain;

public enum AccessLevel {
    USER, ADMIN;

    public String roleName() {
        return "ROLE_" + name();
    }
}
