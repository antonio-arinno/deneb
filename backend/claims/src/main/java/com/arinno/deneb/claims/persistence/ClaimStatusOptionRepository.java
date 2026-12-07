package com.arinno.deneb.claims.persistence;

import com.arinno.deneb.claims.domain.ClaimStatusOption;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClaimStatusOptionRepository extends JpaRepository<ClaimStatusOption, Long> {
    Optional<ClaimStatusOption> findFirstByCompanyIdAndLabelIgnoreCaseAndCommonCategoryOrderByIdAsc(
            Long companyId, String label, String commonCategory);

    Optional<ClaimStatusOption> findByIdAndCompanyId(Long id, Long companyId);

    java.util.List<ClaimStatusOption> findAllByCompanyIdOrderByLabelAscIdAsc(Long companyId);
}
