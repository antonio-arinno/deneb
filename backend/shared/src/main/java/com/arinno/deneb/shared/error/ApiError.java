package com.arinno.deneb.shared.error;

import java.time.Instant;
import java.util.List;

public record ApiError(Instant timestamp, int status, String error, String message, List<FieldErrorDetail> fieldErrors) {
}
