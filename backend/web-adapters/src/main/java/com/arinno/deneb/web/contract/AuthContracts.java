package com.arinno.deneb.web.contract;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import jakarta.validation.constraints.NotNull;
import com.arinno.deneb.organization.domain.AccessLevel;

public final class AuthContracts {
    private AuthContracts() {
    }

    public record RegistrationRequest(
            @NotBlank @Size(max = 120) String companyName,
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}") String username,
            @NotBlank @Email @Size(max = 254) String email,
            @ValidPassword String password,
            @NotBlank @Size(max = 80) String firstName,
            @NotBlank @Size(max = 80) String lastName) {
    }

    public record LoginRequest(@NotBlank @Size(max = 50) String username, @NotBlank String password) {
    }

    public record CreateUserRequest(
            @NotBlank @Pattern(regexp = "[A-Za-z0-9._-]{3,50}") String username,
            @NotBlank @Email @Size(max = 254) String email,
            @ValidPassword String password,
            @NotBlank @Size(max = 80) String firstName,
            @NotBlank @Size(max = 80) String lastName,
            AccessLevel accessLevel) {
        public CreateUserRequest {
            if (accessLevel == null) accessLevel = AccessLevel.USER;
        }
    }

    public record AccessLevelRequest(@NotNull AccessLevel accessLevel,
                                     @NotNull AccessLevel expectedAccessLevel) {
    }

    public record ProfileRequest(
            @NotBlank @Email @Size(max = 254) String email,
            @NotBlank @Size(max = 80) String firstName,
            @NotBlank @Size(max = 80) String lastName) {
    }

    public record ChangePasswordRequest(@NotBlank String currentPassword,
                                        @ValidPassword String newPassword) {
    }
}
