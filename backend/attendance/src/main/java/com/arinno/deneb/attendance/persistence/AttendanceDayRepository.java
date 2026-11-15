package com.arinno.deneb.attendance.persistence;

import com.arinno.deneb.attendance.domain.AttendanceDay;
import java.time.LocalDate;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface AttendanceDayRepository extends JpaRepository<AttendanceDay, Long> {
    Optional<AttendanceDay> findByUserIdAndWorkDate(Long userId, LocalDate workDate);

    Page<AttendanceDay> findAllByUserId(Long userId, Pageable pageable);

    @Query(value = "SELECT id FROM users WHERE id = :userId FOR UPDATE", nativeQuery = true)
    Long lockUserRow(@Param("userId") Long userId);
}
