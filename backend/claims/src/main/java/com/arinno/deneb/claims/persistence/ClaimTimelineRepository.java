package com.arinno.deneb.claims.persistence;

import com.arinno.deneb.claims.domain.ClaimTimelineEntry;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ClaimTimelineRepository extends JpaRepository<ClaimTimelineEntry, Long> {
    List<ClaimTimelineEntry> findAllByCaseIdOrderByCreatedAtDescIdDesc(Long caseId);

    boolean existsByPreviousStatusIdOrNewStatusId(Long previousStatusId, Long newStatusId);
}
