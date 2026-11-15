package com.arinno.deneb.attendance.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "attendance_days")
public class AttendanceDay {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "work_date", nullable = false)
    private LocalDate workDate;

    @Column(name = "clock_in_at", nullable = false, columnDefinition = "DATETIME(6)")
    private LocalDateTime clockInAtUtc;

    @Column(name = "clock_out_at", columnDefinition = "DATETIME(6)")
    private LocalDateTime clockOutAtUtc;

    protected AttendanceDay() {
    }

    private AttendanceDay(Long userId, LocalDate workDate, LocalDateTime clockInAtUtc) {
        this.userId = userId;
        this.workDate = workDate;
        this.clockInAtUtc = clockInAtUtc;
    }

    public static AttendanceDay start(Long userId, LocalDate workDate, LocalDateTime clockInAtUtc) {
        return new AttendanceDay(userId, workDate, clockInAtUtc);
    }

    public Long getId() {
        return id;
    }

    public Long getUserId() {
        return userId;
    }

    public LocalDate getWorkDate() {
        return workDate;
    }

    public LocalDateTime getClockInAtUtc() {
        return clockInAtUtc;
    }

    public LocalDateTime getClockOutAtUtc() {
        return clockOutAtUtc;
    }

    public boolean isClosed() {
        return clockOutAtUtc != null;
    }

    public void finish(LocalDateTime clockOutAtUtc) {
        if (isClosed()) {
            throw new IllegalStateException("Attendance day is already closed");
        }
        if (clockOutAtUtc.isBefore(clockInAtUtc)) {
            throw new IllegalArgumentException("Clock-out cannot precede clock-in");
        }
        this.clockOutAtUtc = clockOutAtUtc;
    }

    public void reopen() {
        if (!isClosed()) {
            throw new IllegalStateException("Attendance day is already open");
        }
        this.clockOutAtUtc = null;
    }
}
