package com.arinno.deneb.security.identity;

import com.arinno.deneb.organization.domain.UserAccount;
import java.util.Collection;
import java.util.List;
import org.springframework.security.core.GrantedAuthority;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.userdetails.UserDetails;

public record AccountPrincipal(Long userId, Long companyId, String username, String password,
                               boolean enabled, List<GrantedAuthority> authorities) implements UserDetails {
    public static AccountPrincipal from(UserAccount user) {
        List<GrantedAuthority> authorities = user.getRoles().stream()
                .map(role -> new SimpleGrantedAuthority(role.getName()))
                .map(GrantedAuthority.class::cast)
                .toList();
        return new AccountPrincipal(user.getId(), user.getCompany().getId(), user.getUsername(),
                user.getPasswordHash(), user.isEnabled(), authorities);
    }

    @Override
    public Collection<? extends GrantedAuthority> getAuthorities() {
        return authorities;
    }

    @Override
    public String getPassword() {
        return password;
    }

    @Override
    public String getUsername() {
        return username;
    }

    @Override
    public boolean isEnabled() {
        return enabled;
    }
}
