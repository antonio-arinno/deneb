package com.arinno.deneb.web.contract;

import jakarta.validation.ConstraintValidator;
import jakarta.validation.ConstraintValidatorContext;
import java.nio.charset.StandardCharsets;

public class Utf8PasswordValidator implements ConstraintValidator<ValidPassword, String> {
    @Override
    public boolean isValid(String password, ConstraintValidatorContext context) {
        if (password == null) {
            return false;
        }
        int length = password.length();
        int byteLength = password.getBytes(StandardCharsets.UTF_8).length;
        return length >= 12 && length <= 72 && byteLength <= 72;
    }
}
