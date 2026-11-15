package com.arinno.deneb.web.user;

import com.arinno.deneb.organization.application.AccountService;
import com.arinno.deneb.organization.domain.UserAccount;
import com.arinno.deneb.security.identity.AccountPrincipal;
import com.arinno.deneb.shared.error.ApiException;
import com.arinno.deneb.web.contract.AuthContracts.ChangePasswordRequest;
import com.arinno.deneb.web.contract.AuthContracts.CreateUserRequest;
import com.arinno.deneb.web.contract.AuthContracts.ProfileRequest;
import com.arinno.deneb.web.contract.AuthContracts.AccessLevelRequest;
import com.arinno.deneb.web.contract.PageResponse;
import com.arinno.deneb.web.contract.UserResponse;
import com.arinno.deneb.web.mapping.UserResponseMapper;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api")
public class UserController {
    private final AccountService accounts;
    private final PasswordEncoder passwordEncoder;

    public UserController(AccountService accounts, PasswordEncoder passwordEncoder) {
        this.accounts = accounts;
        this.passwordEncoder = passwordEncoder;
    }

    @GetMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<UserResponse> listUsers(@AuthenticationPrincipal AccountPrincipal principal,
                                                @RequestParam(defaultValue = "0") @Min(0) int page,
                                                @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return PageResponse.from(accounts.listUsers(principal.companyId(),
                PageRequest.of(page, size, Sort.by(Sort.Direction.ASC, "username"))),
                UserResponseMapper::toResponse);
    }

    @PostMapping("/users")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.CREATED)
    public UserResponse createUser(@AuthenticationPrincipal AccountPrincipal principal,
                                  @Valid @RequestBody CreateUserRequest request) {
        UserAccount user = accounts.createUser(principal.companyId(), principal.userId(), request.username().trim().toLowerCase(),
                request.email().trim().toLowerCase(), request.password(),
                request.firstName().trim(), request.lastName().trim(), request.accessLevel());
        return UserResponseMapper.toResponse(user);
    }

    @GetMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse getUser(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable Long id) {
        return UserResponseMapper.toResponse(accounts.getUser(principal.companyId(), id));
    }

    @DeleteMapping("/users/{id}")
    @PreAuthorize("hasRole('ADMIN')")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deactivateUser(@AuthenticationPrincipal AccountPrincipal principal, @PathVariable Long id) {
        accounts.deactivateUser(principal.companyId(), id, principal.userId());
    }

    @PutMapping("/users/{id}/access-level")
    @PreAuthorize("hasRole('ADMIN')")
    public UserResponse changeAccessLevel(@AuthenticationPrincipal AccountPrincipal principal,
                                         @PathVariable Long id, @Valid @RequestBody AccessLevelRequest request) {
        return UserResponseMapper.toResponse(accounts.changeAccessLevel(principal.companyId(), id,
                principal.userId(), request.accessLevel(), request.expectedAccessLevel()));
    }

    @GetMapping("/profile")
    public UserResponse profile(@AuthenticationPrincipal AccountPrincipal principal) {
        return UserResponseMapper.toResponse(accounts.getUser(principal.companyId(), principal.userId()));
    }

    @PutMapping("/profile")
    public UserResponse updateProfile(@AuthenticationPrincipal AccountPrincipal principal,
                                      @Valid @RequestBody ProfileRequest request) {
        UserAccount user = accounts.updateProfile(principal.companyId(), principal.userId(),
                request.firstName().trim(), request.lastName().trim(), request.email().trim().toLowerCase());
        return UserResponseMapper.toResponse(user);
    }

    @PostMapping("/profile/password")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void changePassword(@AuthenticationPrincipal AccountPrincipal principal,
                               @Valid @RequestBody ChangePasswordRequest request) {
        UserAccount user = accounts.getUser(principal.companyId(), principal.userId());
        if (!passwordEncoder.matches(request.currentPassword(), user.getPasswordHash())) {
            throw new ApiException(HttpStatus.BAD_REQUEST.value(), "Current password is incorrect");
        }
        accounts.changePassword(principal.companyId(), principal.userId(),
                passwordEncoder.encode(request.newPassword()));
    }
}
