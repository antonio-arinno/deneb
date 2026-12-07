package com.arinno.deneb.claims.persistence;

import com.arinno.deneb.claims.domain.ClaimCase;
import java.util.List;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface ClaimCaseRepository extends JpaRepository<ClaimCase, Long> {
    @Query("""
            select c from ClaimCase c
            where c.companyId = :companyId
              and (:includeAll = true or exists (
                  select contributor.id from ClaimCase contributorCase
                  join contributorCase.contributors contributor
                  where contributorCase.id = c.id and contributor.id = :contributorUserId
              ))
              and (:contractId is null or c.contractId = :contractId)
              and (:filterCategories = false or exists (
                  select s.id from ContractStatus s
                  where s.id = c.statusId and s.contractId = c.contractId
                    and s.companyId = :companyId and s.option.commonCategory in :categories
              ))
              and (:number is null or lower(c.externalNumber) like lower(concat('%', :number, '%')))
            """)
    Page<ClaimCase> search(@Param("companyId") Long companyId,
                           @Param("contributorUserId") Long contributorUserId,
                           @Param("includeAll") boolean includeAll,
                           @Param("contractId") Long contractId,
                           @Param("filterCategories") boolean filterCategories,
                           @Param("categories") List<String> categories,
                           @Param("number") String number,
                           Pageable pageable);

    @Query("""
            select c.contractId as contractId, count(c.id) as caseCount
            from ClaimCase c
            where c.companyId = :companyId
              and (:includeAll = true or exists (
                  select contributor.id from ClaimCase contributorCase
                  join contributorCase.contributors contributor
                  where contributorCase.id = c.id and contributor.id = :contributorUserId
              ))
              and (:contractId is null or c.contractId = :contractId)
              and (:filterCategories = false or exists (
                  select s.id from ContractStatus s
                  where s.id = c.statusId and s.contractId = c.contractId
                    and s.companyId = :companyId and s.option.commonCategory in :categories
              ))
              and (:number is null or lower(c.externalNumber) like lower(concat('%', :number, '%')))
            group by c.contractId
            """)
    List<ContractClaimCount> summarize(@Param("companyId") Long companyId,
                                       @Param("contributorUserId") Long contributorUserId,
                                       @Param("includeAll") boolean includeAll,
                                       @Param("contractId") Long contractId,
                                       @Param("filterCategories") boolean filterCategories,
                                       @Param("categories") List<String> categories,
                                       @Param("number") String number);

    Optional<ClaimCase> findByIdAndCompanyId(Long id, Long companyId);

    boolean existsByCompanyIdAndContractIdAndExternalNumber(Long companyId, Long contractId, String externalNumber);

    boolean existsByContractIdAndStatusId(Long contractId, Long statusId);

    interface ContractClaimCount {
        Long getContractId();
        Long getCaseCount();
    }
}
