package com.arinno.deneb.organization.persistence;

import com.arinno.deneb.organization.domain.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import java.util.Optional;

public interface CompanyRepository extends JpaRepository<Company, Long> {
    @Query(value = "SELECT id FROM companies WHERE id = :id FOR UPDATE", nativeQuery = true)
    Optional<Long> lockCompany(@Param("id") Long id);
}
