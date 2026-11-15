package com.arinno.deneb.web.contract;

import java.time.Instant;
import java.time.LocalDate;

public record AttendanceHistoryResponse(LocalDate localDate, Instant clockInAt, Instant clockOutAt) {
}
