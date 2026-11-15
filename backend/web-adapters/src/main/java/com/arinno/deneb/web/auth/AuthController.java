package com.arinno.deneb.web.auth;

import com.arinno.deneb.organization.application.AccountService;
import com.arinno.deneb.organization.domain.UserAccount;
import com.arinno.deneb.security.identity.AccountPrincipal;
import com.arinno.deneb.security.jwt.JwtProperties;
import com.arinno.deneb.security.jwt.JwtService;
import com.arinno.deneb.web.contract.AuthContracts.LoginRequest;
import com.arinno.deneb.web.contract.AuthContracts.RegistrationRequest;
import com.arinno.deneb.web.contract.AuthResponse;
import com.arinno.deneb.web.contract.UserResponse;
import com.arinno.deneb.web.mapping.UserResponseMapper;
import jakarta.validation.Valid;
import org.springframework.security.authentication.AuthenticationManager;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
public class AuthController {
    private final AccountService accounts;
    private final AuthenticationManager authenticationManager;
    private final JwtService jwtService;
    private final JwtProperties jwtProperties;

    public AuthController(AccountService accounts, AuthenticationManager authenticationManager,
                          JwtService jwtService, JwtProperties jwtProperties) {
        this.accounts = accounts;
        this.authenticationManager = authenticationManager;
        this.jwtService = jwtService;
        this.jwtProperties = jwtProperties;
    }

    @PostMapping("/register")
    public AuthResponse register(@Valid @RequestBody RegistrationRequest request) {
        UserAccount account = accounts.registerCompany(request.companyName().trim(),
                request.username().trim().toLowerCase(), request.email().trim().toLowerCase(),
                request.password(), request.firstName().trim(), request.lastName().trim());
        AccountPrincipal principal = new AccountPrincipal(account.getId(), account.getCompany().getId(),
                account.getUsername(), account.getPasswordHash(), account.isEnabled(),
                java.util.List.of(new org.springframework.security.core.authority.SimpleGrantedAuthority("ROLE_ADMIN")));
        return response(principal, UserResponseMapper.toResponse(account));
    }

    @PostMapping("/login")
    public AuthResponse login(@Valid @RequestBody LoginRequest request) {
        Authentication authentication = authenticationManager.authenticate(
                UsernamePasswordAuthenticationToken.unauthenticated(
                        request.username().trim().toLowerCase(), request.password()));
        AccountPrincipal principal = (AccountPrincipal) authentication.getPrincipal();
        UserAccount account = accounts.authenticateByUsername(principal.username());
        return response(principal, UserResponseMapper.toResponse(account));
    }

    private AuthResponse response(AccountPrincipal principal, UserResponse user) {
        return new AuthResponse(jwtService.issue(principal), "Bearer",
                jwtProperties.getExpiration().toSeconds(), user,
                principal.authorities().stream().map(org.springframework.security.core.GrantedAuthority::getAuthority).toList());
    }
}
