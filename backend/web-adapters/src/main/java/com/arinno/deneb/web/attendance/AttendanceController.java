package com.arinno.deneb.web.attendance;

import com.arinno.deneb.attendance.application.AttendanceResult;
import com.arinno.deneb.attendance.application.AttendanceService;
import com.arinno.deneb.attendance.domain.AttendanceDay;
import com.arinno.deneb.security.identity.AccountPrincipal;
import com.arinno.deneb.web.contract.AttendanceResponse;
import java.time.ZoneOffset;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/attendance/today")
public class AttendanceController {
    private final AttendanceService attendance;

    public AttendanceController(AttendanceService attendance) {
        this.attendance = attendance;
    }

    @GetMapping
    public ResponseEntity<AttendanceResponse> currentDay(@AuthenticationPrincipal AccountPrincipal principal) {
        return attendance.currentDay(principal.userId())
                .map(result -> ResponseEntity.ok(toResponse(result)))
                .orElseGet(() -> ResponseEntity.noContent().build());
    }

    @PostMapping("/access")
    public AttendanceResponse accessToday(@AuthenticationPrincipal AccountPrincipal principal) {
        return toResponse(attendance.accessToday(principal.userId()));
    }

    @PostMapping("/reopen")
    public AttendanceResponse reopenToday(@AuthenticationPrincipal AccountPrincipal principal) {
        return toResponse(attendance.reopenToday(principal.userId()));
    }

    @PostMapping("/clock-out")
    public AttendanceResponse finishToday(@AuthenticationPrincipal AccountPrincipal principal) {
        return toResponse(attendance.finishToday(principal.userId()));
    }

    private AttendanceResponse toResponse(AttendanceResult result) {
        AttendanceDay day = result.day();
        return new AttendanceResponse(result.action().name(), day.getWorkDate(),
                day.getClockInAtUtc().toInstant(ZoneOffset.UTC),
                day.getClockOutAtUtc() == null ? null : day.getClockOutAtUtc().toInstant(ZoneOffset.UTC));
    }
}
