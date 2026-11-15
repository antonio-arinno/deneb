package com.arinno.deneb.organization.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.Instant;

@Entity
@Table(name = "user_access_events")
public class UserAccessEvent {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    @Column(name = "company_id", nullable = false)
    private Long companyId;
    @Column(name = "actor_user_id", nullable = false)
    private Long actorUserId;
    @Column(name = "target_user_id", nullable = false)
    private Long targetUserId;
    @Column(name = "occurred_at", nullable = false)
    private Instant occurredAt;
    @Enumerated(EnumType.STRING)
    @Column(name = "previous_level", length = 5)
    private AccessLevel previousLevel;
    @Enumerated(EnumType.STRING)
    @Column(name = "new_level", nullable = false, length = 5)
    private AccessLevel newLevel;

    protected UserAccessEvent() {}

    public UserAccessEvent(Long companyId, Long actorUserId, Long targetUserId,
                           AccessLevel previousLevel, AccessLevel newLevel) {
        this.companyId = companyId;
        this.actorUserId = actorUserId;
        this.targetUserId = targetUserId;
        this.previousLevel = previousLevel;
        this.newLevel = newLevel;
        this.occurredAt = Instant.now();
    }
}
