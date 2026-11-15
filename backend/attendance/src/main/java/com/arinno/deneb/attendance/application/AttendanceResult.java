package com.arinno.deneb.attendance.application;

import com.arinno.deneb.attendance.domain.AttendanceDay;

public record AttendanceResult(AttendanceDay day, AttendanceAction action) {
}
