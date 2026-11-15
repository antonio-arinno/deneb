package com.arinno.deneb.web.contract;

import com.arinno.deneb.organization.domain.AccessLevel;

public record UserResponse(Long id, String username, String email, String firstName, String lastName,
                           AccessLevel accessLevel) {
}
