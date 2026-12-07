package com.arinno.deneb.organization.application;

import com.arinno.deneb.organization.domain.Company;
import com.arinno.deneb.organization.domain.Role;
import com.arinno.deneb.organization.domain.UserAccount;
import com.arinno.deneb.organization.domain.AccessLevel;
import com.arinno.deneb.organization.domain.UserAccessEvent;
import com.arinno.deneb.organization.persistence.UserAccessEventRepository;
import com.arinno.deneb.organization.persistence.CompanyRepository;
import com.arinno.deneb.organization.persistence.RoleRepository;
import com.arinno.deneb.organization.persistence.UserAccountRepository;
import com.arinno.deneb.shared.error.ApiException;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import java.util.List;

@Service
public class AccountService {
    private static final int NOT_FOUND = 404;
    private static final int CONFLICT = 409;
    private static final int UNAUTHORIZED = 401;
    private final CompanyRepository companies;
    private final UserAccountRepository users;
    private final RoleRepository roles;
    private final PasswordEncoder passwordEncoder;
    private final UserAccessEventRepository accessEvents;
    private final ApplicationEventPublisher events;

    public AccountService(CompanyRepository companies, UserAccountRepository users, RoleRepository roles,
                          PasswordEncoder passwordEncoder, UserAccessEventRepository accessEvents,
                          ApplicationEventPublisher events) {
        this.companies = companies;
        this.users = users;
        this.roles = roles;
        this.passwordEncoder = passwordEncoder;
        this.accessEvents = accessEvents;
        this.events = events;
    }

    @Transactional
    public UserAccount registerCompany(String companyName, String username, String email, String password,
                                       String firstName, String lastName) {
        ensureIdentityAvailable(username, email);
        Company company = companies.save(new Company(companyName));
        events.publishEvent(new CompanyRegisteredEvent(company.getId()));
        return users.save(new UserAccount(company, username, email, passwordEncoder.encode(password),
                firstName, lastName, role("ROLE_ADMIN")));
    }

    @Transactional
    public UserAccount createUser(Long companyId, Long actorId, String username, String email, String password,
                                  String firstName, String lastName, AccessLevel accessLevel) {
        lockAdministration(companyId, actorId);
        ensureIdentityAvailable(username, email);
        Company company = companies.findById(companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Company not found"));
        UserAccount user = users.save(new UserAccount(company, username, email, passwordEncoder.encode(password),
                firstName, lastName, role(accessLevel.roleName())));
        accessEvents.save(new UserAccessEvent(companyId, actorId, user.getId(), null, accessLevel));
        return user;
    }

    @Transactional(readOnly = true)
    public Page<UserAccount> listUsers(Long companyId, Pageable pageable) {
        Page<UserAccount> page = users.findAllByCompanyIdAndEnabledTrue(companyId, pageable);
        page.forEach(UserAccount::getAccessLevel);
        return page;
    }

    @Transactional(readOnly = true)
    public UserAccount getUser(Long companyId, Long userId) {
        return users.findByIdAndCompanyIdAndEnabledTrue(userId, companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "User not found"));
    }

    @Transactional
    public UserAccount updateProfile(Long companyId, Long userId, String firstName, String lastName, String email) {
        UserAccount user = getUser(companyId, userId);
        if (users.existsByEmailAndIdNot(email, userId)) {
            throw new ApiException(CONFLICT, "Email is already in use");
        }
        user.updateProfile(firstName, lastName, email);
        return user;
    }

    @Transactional
    public void changePassword(Long companyId, Long userId, String encodedPassword) {
        getUser(companyId, userId).changePassword(encodedPassword);
    }

    @Transactional
    public void deactivateUser(Long companyId, Long userId, Long currentUserId) {
        List<Long> administrators = lockAdministration(companyId, currentUserId);
        if (userId.equals(currentUserId)) {
            throw new ApiException(CONFLICT, "You cannot deactivate your own account");
        }
        UserAccount user = getUser(companyId, userId);
        ensureAdministratorRemains(user, administrators);
        user.deactivate();
    }

    @Transactional
    public UserAccount changeAccessLevel(Long companyId, Long userId, Long actorId,
                                        AccessLevel accessLevel, AccessLevel expectedAccessLevel) {
        List<Long> administrators = lockAdministration(companyId, actorId);
        if (userId.equals(actorId)) {
            throw new ApiException(CONFLICT, "No puedes cambiar tu propio nivel de acceso.");
        }
        UserAccount user = getUser(companyId, userId);
        AccessLevel previous = user.getAccessLevel();
        if (previous == accessLevel) return user;
        if (previous != expectedAccessLevel) {
            throw new ApiException(CONFLICT, "El nivel de acceso ha cambiado. Recarga la cuenta antes de continuar.");
        }
        if (accessLevel == AccessLevel.USER) ensureAdministratorRemains(user, administrators);
        user.changeAccessLevel(role(accessLevel.roleName()));
        accessEvents.save(new UserAccessEvent(companyId, actorId, userId, previous, accessLevel));
        return user;
    }

    private List<Long> lockAdministration(Long companyId, Long actorId) {
        companies.lockCompany(companyId)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Company not found"));
        List<Long> administrators = users.lockActiveAdministrators(companyId);
        if (!administrators.contains(actorId)) {
            throw new ApiException(403, "No tienes permisos para administrar usuarios de esta empresa.");
        }
        return administrators;
    }

    private void ensureAdministratorRemains(UserAccount user, List<Long> administrators) {
        if (user.getAccessLevel() == AccessLevel.ADMIN && administrators.size() <= 1) {
            throw new ApiException(CONFLICT, "La empresa debe conservar al menos un administrador activo.");
        }
    }

    @Transactional(readOnly = true)
    public UserAccount authenticateByUsername(String username) {
        return users.findByUsernameIgnoreCase(username)
                .orElseThrow(() -> new ApiException(UNAUTHORIZED, "Invalid username or password"));
    }

    private void ensureIdentityAvailable(String username, String email) {
        if (users.existsByUsernameOrEmail(username, email)) {
            throw new ApiException(CONFLICT, "Username or email is already in use");
        }
    }

    private Role role(String name) {
        return roles.findByName(name)
                .orElseThrow(() -> new IllegalStateException("Required role is missing: " + name));
    }
}
