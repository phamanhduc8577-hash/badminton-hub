package com.smashflow.model;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "users")
@Getter
@Setter
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(unique = true, nullable = false, length = 20)
    private String phone;

    @Column(nullable = false, length = 100)
    private String fullName;

    private String password;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    @Builder.Default
    private Gender gender = Gender.MALE;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private Role role = Role.MEMBER;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    @Builder.Default
    private MembershipType membershipType = MembershipType.CASUAL;

    @Column(columnDefinition = "TEXT")
    private String avatarUrl;

    @Builder.Default
    private Integer winCount = 0;

    @Builder.Default
    private Integer lossCount = 0;

    @Builder.Default
    private Integer eloScore = 0;

    @Builder.Default
    private Integer placementMatches = 0; // 0..5 placement matches

    @Builder.Default
    private Integer currentStreak = 0; // >0 win streak, <0 loss streak

    @Builder.Default
    private Integer shieldMatches = 0; // Demotion shield protection matches remaining

    @Builder.Default
    private Integer sessionsAttended = 0;

    @Builder.Default
    private Boolean deleted = false;

    /** Đã xóa vĩnh viễn (ẩn danh hóa) — không thể khôi phục, ẩn khỏi mọi danh sách. */
    @Builder.Default
    private Boolean purged = false;

    @Builder.Default
    private Integer dailyPasswordResetCount = 0;

    private java.time.LocalDate lastPasswordResetDate;

    @Column(name = "password_reset_otp")
    private String passwordResetOtp;

    @Column(name = "password_reset_otp_expiry")
    private LocalDateTime passwordResetOtpExpiry;

    @Column(name = "failed_password_reset_otp_attempts")
    @Builder.Default
    private Integer failedPasswordResetOtpAttempts = 0;

    /** Tăng mỗi khi đổi mật khẩu / bị xóa / Host reset mật khẩu → mọi JWT cũ (claim "tv") hết hiệu lực. */
    @Column(name = "token_version")
    @Builder.Default
    private Integer tokenVersion = 0;

    @Column(nullable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    @Builder.Default
    private LocalDateTime updatedAt = LocalDateTime.now();

    public double getWinRate() {
        int total = winCount + lossCount;
        if (total == 0) return 0.0;
        return Math.round(((double) winCount / total) * 100.0 * 10.0) / 10.0;
    }

    public int getEloScore() {
        return eloScore != null ? Math.max(0, eloScore) : 0;
    }

    /** Phiên bản token hiện tại (null với dữ liệu cũ được coi là 0). */
    public int currentTokenVersion() {
        return tokenVersion != null ? tokenVersion : 0;
    }

    /** Vô hiệu hóa toàn bộ token đã cấp trước đó. */
    public void bumpTokenVersion() {
        this.tokenVersion = currentTokenVersion() + 1;
    }
}
