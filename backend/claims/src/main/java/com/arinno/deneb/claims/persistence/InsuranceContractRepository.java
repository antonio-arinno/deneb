package com.arinno.deneb.claims.persistence;

import com.arinno.deneb.claims.domain.InsuranceContract;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface InsuranceContractRepository extends JpaRepository<InsuranceContract, Long> {
    @EntityGraph(attributePaths = "responsibleUser")
    List<InsuranceContract> findAllByCompanyIdOrderByName(Long companyId);

    @EntityGraph(attributePaths = "responsibleUser")
    List<InsuranceContract> findAllByCompanyIdAndActiveTrueOrderByName(Long companyId);

    @EntityGraph(attributePaths = "responsibleUser")
    Optional<InsuranceContract> findByIdAndCompanyIdAndActiveTrue(Long id, Long companyId);

    @EntityGraph(attributePaths = "responsibleUser")
    Optional<InsuranceContract> findByIdAndCompanyId(Long id, Long companyId);

    @EntityGraph(attributePaths = "responsibleUser")
    Optional<InsuranceContract> findByCompanyIdAndCode(Long companyId, String code);

    boolean existsByCompanyIdAndCodeAndIdNot(Long companyId, String code, Long id);
}
