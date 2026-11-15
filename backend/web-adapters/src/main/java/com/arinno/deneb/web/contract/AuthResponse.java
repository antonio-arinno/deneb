package com.arinno.deneb.web.contract;

import java.util.List;

public record AuthResponse(String accessToken, String tokenType, long expiresInSeconds,
                           UserResponse user, List<String> roles) {
}
