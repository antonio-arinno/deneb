package com.arinno.deneb;

import java.time.Clock;
import java.time.ZoneId;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

@Configuration
public class AttendanceConfiguration {
    @Bean
    Clock attendanceClock() {
        return Clock.systemUTC();
    }

    @Bean
    ZoneId attendanceZone(@Value("${deneb.attendance.zone:Europe/Madrid}") String zone) {
        return ZoneId.of(zone);
    }
}
