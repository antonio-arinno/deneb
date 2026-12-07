package com.arinno.deneb.claims.persistence;

import com.arinno.deneb.claims.domain.ContractStatus;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ContractStatusRepository extends JpaRepository<ContractStatus, Long> {
    @EntityGraph(attributePaths = "option")
    List<ContractStatus> findAllByContractIdOrderBySortOrder(Long contractId);

    @EntityGraph(attributePaths = "option")
    List<ContractStatus> findAllByContractIdAndEnabledTrueOrderBySortOrder(Long contractId);

    @EntityGraph(attributePaths = "option")
    Optional<ContractStatus> findByIdAndContractId(Long id, Long contractId);

    @EntityGraph(attributePaths = "option")
    Optional<ContractStatus> findByIdAndContractIdAndEnabledTrue(Long id, Long contractId);

    @EntityGraph(attributePaths = "option")
    Optional<ContractStatus> findFirstByContractIdAndInitialStatusTrueAndEnabledTrue(Long contractId);

    boolean existsByContractId(Long contractId);

    boolean existsByContractIdAndOption_Id(Long contractId, Long statusOptionId);

    boolean existsByOption_Id(Long statusOptionId);
}
