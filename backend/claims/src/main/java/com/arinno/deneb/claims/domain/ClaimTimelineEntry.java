package com.arinno.deneb.claims.domain;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneOffset;

@Entity
@Table(name = "claim_timeline_entries")
public class ClaimTimelineEntry {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "case_id", nullable = false)
    private Long caseId;

    @Column(nullable = false, length = 20)
    private String kind;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String text;

    @Column(length = 40)
    private String code;

    @Column(name = "scheduled_date")
    private LocalDate scheduledDate;

    @Column(name = "previous_status_id")
    private Long previousStatusId;

    @Column(name = "new_status_id")
    private Long newStatusId;

    @Column(name = "actor_user_id", nullable = false)
    private Long actorUserId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt;

    protected ClaimTimelineEntry() {
    }

    private ClaimTimelineEntry(Long caseId, String kind, String text, String code, LocalDate scheduledDate,
                               Long previousStatusId, Long newStatusId, Long actorUserId) {
        this.caseId = caseId;
        this.kind = kind;
        this.text = text;
        this.code = code;
        this.scheduledDate = scheduledDate;
        this.previousStatusId = previousStatusId;
        this.newStatusId = newStatusId;
        this.actorUserId = actorUserId;
        this.createdAt = LocalDateTime.now(ZoneOffset.UTC);
    }

    public static ClaimTimelineEntry note(Long caseId, String text, Long actorUserId) {
        return new ClaimTimelineEntry(caseId, "NOTE", text, null, null, null, null, actorUserId);
    }

    public static ClaimTimelineEntry agenda(Long caseId, String code, String text,
                                            LocalDate scheduledDate, Long actorUserId) {
        return new ClaimTimelineEntry(caseId, "AGENDA", text, code, scheduledDate, null, null, actorUserId);
    }

    public static ClaimTimelineEntry statusChange(Long caseId, Long previousStatusId, Long newStatusId,
                                                  Long actorUserId) {
        return new ClaimTimelineEntry(caseId, "STATUS_CHANGE", "Estado actualizado", null,
                null, previousStatusId, newStatusId, actorUserId);
    }

    public Long getId() { return id; }
    public Long getCaseId() { return caseId; }
    public String getKind() { return kind; }
    public String getText() { return text; }
    public String getCode() { return code; }
    public LocalDate getScheduledDate() { return scheduledDate; }
    public Long getPreviousStatusId() { return previousStatusId; }
    public Long getNewStatusId() { return newStatusId; }
    public Long getActorUserId() { return actorUserId; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
