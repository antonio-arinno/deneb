package com.arinno.deneb.attendance.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.arinno.deneb.attendance.domain.AttendanceDay;
import com.arinno.deneb.attendance.persistence.AttendanceDayRepository;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZoneOffset;
import java.util.Optional;
import org.junit.jupiter.api.Test;

class AttendanceServiceTest {
    private final AttendanceDayRepository attendanceDays = mock(AttendanceDayRepository.class);

    @Test
    void workDateUsesMadridZoneRatherThanUtcDate() {
        AttendanceService service = serviceAt("2026-11-06T23:30:00Z");
        when(attendanceDays.lockUserRow(41L)).thenReturn(41L);
        when(attendanceDays.findByUserIdAndWorkDate(41L, LocalDate.of(2026, 11, 7)))
                .thenReturn(Optional.empty());
        when(attendanceDays.save(any(AttendanceDay.class))).thenAnswer(invocation -> invocation.getArgument(0));

        AttendanceResult result = service.accessToday(41L);

        assertEquals(LocalDate.of(2026, 11, 7), result.day().getWorkDate());
        assertEquals(AttendanceAction.OPEN, result.action());
        assertEquals("2026-11-06T23:30", result.day().getClockInAtUtc().toString());
    }

    @Test
    void workDateAccountsForMadridDaylightSavingTime() {
        AttendanceService service = serviceAt("2026-03-29T22:30:00Z");
        when(attendanceDays.lockUserRow(41L)).thenReturn(41L);
        when(attendanceDays.findByUserIdAndWorkDate(41L, LocalDate.of(2026, 3, 30)))
                .thenReturn(Optional.empty());
        when(attendanceDays.save(any(AttendanceDay.class))).thenAnswer(invocation -> invocation.getArgument(0));

        AttendanceResult result = service.accessToday(41L);

        assertEquals(LocalDate.of(2026, 3, 30), result.day().getWorkDate());
        verify(attendanceDays).findByUserIdAndWorkDate(41L, LocalDate.of(2026, 3, 30));
    }

    private AttendanceService serviceAt(String instant) {
        Clock clock = Clock.fixed(Instant.parse(instant), ZoneOffset.UTC);
        return new AttendanceService(attendanceDays, clock, ZoneId.of("Europe/Madrid"));
    }
}
