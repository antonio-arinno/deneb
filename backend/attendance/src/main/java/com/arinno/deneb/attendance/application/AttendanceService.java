package com.arinno.deneb.attendance.application;

import com.arinno.deneb.attendance.domain.AttendanceDay;
import com.arinno.deneb.attendance.persistence.AttendanceDayRepository;
import com.arinno.deneb.shared.error.ApiException;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.time.temporal.ChronoUnit;
import java.util.Optional;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AttendanceService {
    private static final int NOT_FOUND = 404;

    private final AttendanceDayRepository attendanceDays;
    private final Clock clock;
    private final ZoneId zoneId;

    public AttendanceService(AttendanceDayRepository attendanceDays, Clock clock, ZoneId zoneId) {
        this.attendanceDays = attendanceDays;
        this.clock = clock;
        this.zoneId = zoneId;
    }

    @Transactional
    public AttendanceResult accessToday(Long userId) {
        Instant now = clock.instant();
        LocalDate workDate = now.atZone(zoneId).toLocalDate();
        lockUser(userId);
        AttendanceDay day = attendanceDays.findByUserIdAndWorkDate(userId, workDate)
                .orElseGet(() -> attendanceDays.save(AttendanceDay.start(userId, workDate, utcDateTime(now))));
        return new AttendanceResult(day, day.isClosed() ? AttendanceAction.CLOSED : AttendanceAction.OPEN);
    }

    @Transactional(readOnly = true)
    public Optional<AttendanceResult> currentDay(Long userId) {
        return attendanceDays.findByUserIdAndWorkDate(userId, today())
                .map(day -> new AttendanceResult(day, day.isClosed() ? AttendanceAction.CLOSED : AttendanceAction.OPEN));
    }

    @Transactional(readOnly = true)
    public Page<AttendanceDay> history(Long userId, Pageable pageable) {
        return attendanceDays.findAllByUserId(userId, pageable);
    }

    @Transactional
    public AttendanceResult reopenToday(Long userId) {
        LocalDate workDate = today();
        lockUser(userId);
        AttendanceDay day = findToday(userId, workDate);
        if (!day.isClosed()) {
            return new AttendanceResult(day, AttendanceAction.OPEN);
        }
        day.reopen();
        return new AttendanceResult(day, AttendanceAction.REOPENED);
    }

    @Transactional
    public AttendanceResult finishToday(Long userId) {
        Instant now = clock.instant();
        LocalDate workDate = now.atZone(zoneId).toLocalDate();
        lockUser(userId);
        AttendanceDay day = findToday(userId, workDate);
        if (day.isClosed()) {
            return new AttendanceResult(day, AttendanceAction.ALREADY_RECORDED);
        }
        day.finish(utcDateTime(now));
        return new AttendanceResult(day, AttendanceAction.RECORDED);
    }

    private LocalDate today() {
        return clock.instant().atZone(zoneId).toLocalDate();
    }

    private void lockUser(Long userId) {
        if (attendanceDays.lockUserRow(userId) == null) {
            throw new ApiException(NOT_FOUND, "User not found");
        }
    }

    private AttendanceDay findToday(Long userId, LocalDate workDate) {
        return attendanceDays.findByUserIdAndWorkDate(userId, workDate)
                .orElseThrow(() -> new ApiException(NOT_FOUND, "Attendance day not found"));
    }

    private LocalDateTime utcDateTime(Instant instant) {
        return LocalDateTime.ofInstant(instant.truncatedTo(ChronoUnit.MICROS), ZoneOffset.UTC);
    }
}
