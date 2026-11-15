package com.arinno.deneb.security.jwt;

import com.arinno.deneb.security.identity.AccountPrincipal;
import io.jsonwebtoken.Claims;
import io.jsonwebtoken.Jwts;
import io.jsonwebtoken.io.Decoders;
import io.jsonwebtoken.security.Keys;
import java.time.Instant;
import java.util.Date;
import javax.crypto.SecretKey;
import org.springframework.stereotype.Service;

@Service
public class JwtService {
    private final SecretKey signingKey;
    private final JwtProperties properties;

    public JwtService(JwtProperties properties) {
        this.properties = properties;
        try {
            byte[] keyBytes = Decoders.BASE64.decode(properties.getSecret());
            if (keyBytes.length < 32) {
                throw new IllegalArgumentException("JWT_SECRET_BASE64 must decode to at least 32 bytes");
            }
            this.signingKey = Keys.hmacShaKeyFor(keyBytes);
        } catch (RuntimeException exception) {
            throw new IllegalStateException(
                    "JWT_SECRET_BASE64 must be valid Base64 containing at least 32 random bytes", exception);
        }
        if (properties.getExpiration().isNegative() || properties.getExpiration().isZero()) {
            throw new IllegalStateException("JWT expiration must be positive");
        }
    }

    public String issue(AccountPrincipal principal) {
        Instant now = Instant.now();
        return Jwts.builder()
                .subject(principal.username())
                .issuedAt(Date.from(now))
                .expiration(Date.from(now.plus(properties.getExpiration())))
                .signWith(signingKey)
                .compact();
    }

    public String username(String token) {
        Claims claims = Jwts.parser().verifyWith(signingKey).build()
                .parseSignedClaims(token).getPayload();
        return claims.getSubject();
    }
}
