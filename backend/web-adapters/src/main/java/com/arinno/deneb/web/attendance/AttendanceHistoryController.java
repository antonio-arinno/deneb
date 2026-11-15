package com.arinno.deneb.web.attendance;

import com.arinno.deneb.attendance.application.AttendanceService;
import com.arinno.deneb.attendance.domain.AttendanceDay;
import com.arinno.deneb.organization.application.AccountService;
import com.arinno.deneb.security.identity.AccountPrincipal;
import com.arinno.deneb.web.contract.AttendanceHistoryResponse;
import com.arinno.deneb.web.contract.PageResponse;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import java.time.ZoneOffset;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@Validated
@RestController
@RequestMapping("/api")
public class AttendanceHistoryController {
    private static final Sort HISTORY_ORDER = Sort.by(
            Sort.Order.desc("workDate"), Sort.Order.desc("id"));

    private final AttendanceService attendance;
    private final AccountService accounts;

    public AttendanceHistoryController(AttendanceService attendance, AccountService accounts) {
        this.attendance = attendance;
        this.accounts = accounts;
    }

    @GetMapping("/attendance/history")
    public PageResponse<AttendanceHistoryResponse> ownHistory(
            @AuthenticationPrincipal AccountPrincipal principal,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        return history(principal.userId(), page, size);
    }

    @GetMapping("/users/{id}/attendance")
    @PreAuthorize("hasRole('ADMIN')")
    public PageResponse<AttendanceHistoryResponse> userHistory(
            @AuthenticationPrincipal AccountPrincipal principal,
            @PathVariable @Min(1) Long id,
            @RequestParam(defaultValue = "0") @Min(0) int page,
            @RequestParam(defaultValue = "20") @Min(1) @Max(100) int size) {
        accounts.getUser(principal.companyId(), id);
        return history(id, page, size);
    }

    private PageResponse<AttendanceHistoryResponse> history(Long userId, int page, int size) {
        Page<AttendanceDay> results = attendance.history(userId,
                PageRequest.of(page, size, HISTORY_ORDER));
        return PageResponse.from(results, AttendanceHistoryController::toResponse);
    }

    private static AttendanceHistoryResponse toResponse(AttendanceDay day) {
        return new AttendanceHistoryResponse(day.getWorkDate(),
                day.getClockInAtUtc().toInstant(ZoneOffset.UTC),
                day.getClockOutAtUtc() == null ? null : day.getClockOutAtUtc().toInstant(ZoneOffset.UTC));
    }
}
