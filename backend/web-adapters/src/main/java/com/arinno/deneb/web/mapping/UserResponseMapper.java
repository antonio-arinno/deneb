package com.arinno.deneb.web.mapping;

import com.arinno.deneb.organization.domain.UserAccount;
import com.arinno.deneb.web.contract.UserResponse;

public final class UserResponseMapper {
    private UserResponseMapper() {
    }

    public static UserResponse toResponse(UserAccount user) {
        return new UserResponse(user.getId(), user.getUsername(), user.getEmail(),
                user.getFirstName(), user.getLastName(), user.getAccessLevel());
    }
}
