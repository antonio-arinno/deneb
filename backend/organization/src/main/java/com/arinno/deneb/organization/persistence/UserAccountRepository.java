package com.arinno.deneb.organization.persistence;

import com.arinno.deneb.organization.domain.UserAccount;
import java.util.Optional;
import java.util.List;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.List;

public interface UserAccountRepository extends JpaRepository<UserAccount, Long> {
    boolean existsByUsernameOrEmail(String username, String email);

    boolean existsByEmailAndIdNot(String email, Long id);

    @EntityGraph(attributePaths = "roles")
    Optional<UserAccount> findByUsername(String username);

    @EntityGraph(attributePaths = "roles")
    Optional<UserAccount> findByUsernameIgnoreCase(String username);

    @EntityGraph(attributePaths = "roles")
    Optional<UserAccount> findByIdAndCompanyIdAndEnabledTrue(Long id, Long companyId);

    Optional<UserAccount> findByIdAndCompanyId(Long id, Long companyId);

    List<UserAccount> findAllByCompanyIdAndEnabledTrueOrderByFirstNameAscLastNameAscIdAsc(Long companyId);

    Page<UserAccount> findAllByCompanyIdAndEnabledTrue(Long companyId, Pageable pageable);

    @Query(value = """
            SELECT u.id FROM users u
            WHERE u.company_id = :companyId AND u.enabled = TRUE
              AND EXISTS (SELECT 1 FROM users_roles ur JOIN roles r ON r.id = ur.role_id
                          WHERE ur.user_id = u.id AND r.name = 'ROLE_ADMIN')
            ORDER BY u.id FOR UPDATE
            """, nativeQuery = true)
    List<Long> lockActiveAdministrators(@Param("companyId") Long companyId);
}
