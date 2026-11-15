package com.arinno.deneb.web.contract;

import java.time.Instant;
import java.time.LocalDate;

public record AttendanceResponse(String result, LocalDate workDate, Instant clockInAt, Instant clockOutAt) {
}
