package com.smashflow.service;

import com.smashflow.dto.AuthResponse;
import com.smashflow.dto.LoginRequest;
import com.smashflow.dto.RegisterRequest;
import com.smashflow.model.Role;
import com.smashflow.model.User;
import com.smashflow.repository.UserRepository;
import com.smashflow.security.JwtProvider;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
@RequiredArgsConstructor
public class AuthService {

    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtProvider jwtProvider;
    private final TelegramNotificationService telegramNotificationService;
    private final GenderChangeService genderChangeService;
    private final com.smashflow.security.LoginAttemptService loginAttemptService;

    public static final String LOGIN_LOCKED_MESSAGE = "Đăng nhập sai quá nhiều lần. Vui lòng thử lại sau 15 phút!";
    static final String FORGOT_PASSWORD_GENERIC_MESSAGE =
            "Nếu số điện thoại đã đăng ký, mã OTP sẽ được gửi đến Host qua Telegram. Vui lòng liên hệ Host để nhận mã.";

    @Transactional
    public com.smashflow.dto.ForgotPasswordResponse requestForgotPassword(String rawPhone) {
        String cleanPhone = rawPhone != null ? rawPhone.trim() : "";
        User user = userRepository.findByPhone(cleanPhone).orElse(null);
        if (user == null) {
            return com.smashflow.dto.ForgotPasswordResponse.builder()
                    .message(FORGOT_PASSWORD_GENERIC_MESSAGE)
                    .build();
        }

        java.time.LocalDate today = java.time.LocalDate.now();
        int currentDailyCount = 0;
        if (user.getLastPasswordResetDate() != null && user.getLastPasswordResetDate().equals(today)) {
            currentDailyCount = user.getDailyPasswordResetCount() != null ? user.getDailyPasswordResetCount() : 0;
        }

        int maxResetLimit = 5;
        if (currentDailyCount >= maxResetLimit) {
            throw new RuntimeException("Số điện thoại này đã yêu cầu cấp lại mật khẩu quá 5 lần hôm nay. Để bảo vệ tài khoản khỏi bị spam, vui lòng thử lại vào ngày mai hoặc liên hệ trực tiếp Host!");
        }

        // Increment count and update reset date
        int newDailyCount = currentDailyCount + 1;
        user.setDailyPasswordResetCount(newDailyCount);
        user.setLastPasswordResetDate(today);

        // Generate 6-digit secure OTP without invalidating user's current password
        java.security.SecureRandom secureRandom = new java.security.SecureRandom();
        String otp = String.format("%06d", secureRandom.nextInt(1_000_000));
        user.setPasswordResetOtp(passwordEncoder.encode(otp));
        user.setPasswordResetOtpExpiry(java.time.LocalDateTime.now().plusMinutes(15));
        user.setFailedPasswordResetOtpAttempts(0);
        userRepository.save(user);

        // Notify Host via Telegram with the OTP
        try {
            telegramNotificationService.notifyForgotPasswordRequest(user.getFullName(), user.getPhone(), otp, newDailyCount, maxResetLimit);
        } catch (Exception ignored) {}

        return com.smashflow.dto.ForgotPasswordResponse.builder()
                .message(FORGOT_PASSWORD_GENERIC_MESSAGE)
                .build();
    }

    @Transactional
    public AuthResponse resetPassword(com.smashflow.dto.ResetPasswordRequest request) {
        String phone = request.getPhone() != null ? request.getPhone().trim() : "";
        User user = userRepository.findByPhone(phone)
                .orElseThrow(() -> new RuntimeException("Số điện thoại không tồn tại trong hệ thống!"));

        if (Boolean.TRUE.equals(user.getDeleted())) {
            throw new RuntimeException("Tài khoản này đã bị khóa hoặc xóa!");
        }

        if (user.getPasswordResetOtp() == null || user.getPasswordResetOtpExpiry() == null) {
            throw new RuntimeException("Bạn chưa yêu cầu mã OTP hoặc mã OTP đã được sử dụng. Vui lòng bấm Quên mật khẩu để lấy mã mới!");
        }

        if (java.time.LocalDateTime.now().isAfter(user.getPasswordResetOtpExpiry())) {
            user.setPasswordResetOtp(null);
            user.setPasswordResetOtpExpiry(null);
            user.setFailedPasswordResetOtpAttempts(0);
            userRepository.save(user);
            throw new RuntimeException("Mã OTP đã hết hạn (chỉ có hiệu lực trong 15 phút)! Vui lòng yêu cầu mã mới.");
        }

        int failedAttempts = user.getFailedPasswordResetOtpAttempts() != null ? user.getFailedPasswordResetOtpAttempts() : 0;
        if (failedAttempts >= 5) {
            user.setPasswordResetOtp(null);
            user.setPasswordResetOtpExpiry(null);
            user.setFailedPasswordResetOtpAttempts(0);
            userRepository.save(user);
            throw new RuntimeException("Mã OTP đã bị hủy do nhập sai quá 5 lần! Vui lòng bấm Quên mật khẩu để lấy mã mới.");
        }

        String inputOtp = request.getOtp() != null ? request.getOtp().trim() : "";
        if (!passwordEncoder.matches(inputOtp, user.getPasswordResetOtp())) {
            int nextFailedAttempts = failedAttempts + 1;
            user.setFailedPasswordResetOtpAttempts(nextFailedAttempts);
            if (nextFailedAttempts >= 5) {
                user.setPasswordResetOtp(null);
                user.setPasswordResetOtpExpiry(null);
                user.setFailedPasswordResetOtpAttempts(0);
                userRepository.save(user);
                throw new RuntimeException("Mã OTP đã bị hủy do nhập sai quá 5 lần! Vui lòng bấm Quên mật khẩu để lấy mã mới.");
            }
            userRepository.save(user);
            int remaining = 5 - nextFailedAttempts;
            throw new RuntimeException("Mã OTP không chính xác! Bạn còn " + remaining + " lần thử.");
        }

        // Valid OTP -> Set new password
        String newPass = request.getNewPassword() != null ? request.getNewPassword().trim() : "";
        if (newPass.length() < 6) {
            throw new RuntimeException("Mật khẩu mới phải có ít nhất 6 ký tự!");
        }

        user.setPassword(passwordEncoder.encode(newPass));
        user.setPasswordResetOtp(null);
        user.setPasswordResetOtpExpiry(null);
        user.setFailedPasswordResetOtpAttempts(0);
        user.bumpTokenVersion();
        userRepository.save(user);

        String token = jwtProvider.generateToken(user);
        return toAuthResponse(user, token);
    }

    @Transactional
    public AuthResponse register(RegisterRequest request) {
        if (userRepository.existsByPhone(request.getPhone())) {
            throw new RuntimeException("Số điện thoại này đã được đăng ký!");
        }

        com.smashflow.model.MembershipType mType = request.getRequestedMembershipType() == com.smashflow.model.MembershipType.FIXED
                ? com.smashflow.model.MembershipType.PENDING_FIXED
                : com.smashflow.model.MembershipType.CASUAL;

        User user = User.builder()
                .phone(request.getPhone())
                .fullName(request.getFullName())
                .password(passwordEncoder.encode(request.getPassword()))
                .gender(request.getGender())
                .role(Role.MEMBER)
                .membershipType(mType)
                .avatarUrl(request.getAvatarUrl() != null && !request.getAvatarUrl().isBlank() ? request.getAvatarUrl() : "/duck-mascot.png")
                .winCount(0)
                .lossCount(0)
                .sessionsAttended(0)
                .build();

        userRepository.save(user);

        // Notify Host on Telegram whenever a new user registers or requests FIXED membership
        try {
            telegramNotificationService.notifyNewUserRegistered(
                    user.getFullName(),
                    user.getPhone(),
                    user.getGender() != null ? user.getGender().name() : "MALE",
                    mType != null ? mType.name() : "CASUAL"
            );
        } catch (Exception ignored) {}

        String token = jwtProvider.generateToken(user);

        return toAuthResponse(user, token);
    }

    public AuthResponse login(LoginRequest request) {
        String phone = request.getPhone() != null ? request.getPhone().trim() : "";

        // Khóa tạm theo SĐT sau quá nhiều lần sai (kể cả khi lần này nhập đúng mật khẩu)
        if (loginAttemptService.isLocked(phone)) {
            throw new RuntimeException(LOGIN_LOCKED_MESSAGE);
        }

        User user = userRepository.findByPhone(phone).orElse(null);
        if (user == null) {
            loginAttemptService.recordFailure(phone);
            throw new RuntimeException("Số điện thoại hoặc mật khẩu không chính xác!");
        }

        if (Boolean.TRUE.equals(user.getDeleted())) {
            throw new RuntimeException("Tài khoản này đã bị xóa hoặc tạm khóa. Vui lòng liên hệ Host để được khôi phục!");
        }

        if (user.getPassword() == null || !passwordEncoder.matches(request.getPassword(), user.getPassword())) {
            loginAttemptService.recordFailure(phone);
            throw new RuntimeException("Số điện thoại hoặc mật khẩu không chính xác!");
        }

        loginAttemptService.recordSuccess(phone);
        String token = jwtProvider.generateToken(user);

        return toAuthResponse(user, token);
    }

    public AuthResponse getCurrentUser(User user) {
        return toAuthResponse(user, null);
    }

    @Transactional
    public AuthResponse updateProfile(User user, com.smashflow.dto.UpdateProfileRequest request) {
        // Đổi giới tính: kiểm tra trước để nếu bị khóa thì không lưu dở các thay đổi khác
        if (request.getGender() != null && request.getGender() != user.getGender()) {
            genderChangeService.changeBySelf(user, request.getGender());
        }

        if (request.getFullName() != null && !request.getFullName().isBlank()) {
            user.setFullName(request.getFullName().trim());
        }
        if (request.getAvatarUrl() != null && !request.getAvatarUrl().isBlank()) {
            user.setAvatarUrl(request.getAvatarUrl());
        }

        // Logic đổi mật khẩu nếu user nhập mật khẩu mới
        boolean passwordChanged = false;
        if (request.getNewPassword() != null && !request.getNewPassword().isBlank()) {
            if (request.getNewPassword().trim().length() < 6) {
                throw new RuntimeException("Mật khẩu mới phải có ít nhất 6 ký tự!");
            }
            if (request.getOldPassword() == null || request.getOldPassword().isBlank()) {
                throw new RuntimeException("Vui lòng nhập mật khẩu hiện tại để xác nhận đổi mật khẩu!");
            }
            if (!passwordEncoder.matches(request.getOldPassword(), user.getPassword())) {
                throw new RuntimeException("Mật khẩu hiện tại không chính xác!");
            }
            if (passwordEncoder.matches(request.getNewPassword().trim(), user.getPassword())) {
                throw new RuntimeException("Mật khẩu mới không được trùng với mật khẩu hiện tại!");
            }
            user.setPassword(passwordEncoder.encode(request.getNewPassword().trim()));
            // Đổi mật khẩu → mọi token cũ (máy khác) hết hiệu lực
            user.bumpTokenVersion();
            passwordChanged = true;
        }

        userRepository.save(user);
        // Cấp token mới cho phiên hiện tại để người đang đổi mật khẩu không bị đăng xuất
        String newToken = passwordChanged ? jwtProvider.generateToken(user) : null;
        return toAuthResponse(user, newToken);
    }

    private AuthResponse toAuthResponse(User user, String token) {
        int attended = user.getSessionsAttended() != null ? user.getSessionsAttended() : 0;
        if (attended == 0 && ((user.getWinCount() != null && user.getWinCount() > 0) || (user.getLossCount() != null && user.getLossCount() > 0))) {
            attended = 1;
        }
        return AuthResponse.builder()
                .token(token)
                .id(user.getId())
                .phone(user.getPhone())
                .fullName(user.getFullName())
                .gender(user.getGender())
                .role(user.getRole())
                .membershipType(user.getMembershipType())
                .avatarUrl(user.getAvatarUrl() != null ? user.getAvatarUrl() : (user.getRole() == Role.HOST ? "/duck-host-sassy.png" : "/duck-mascot.png"))
                .sessionsAttended(attended)
                .winCount(user.getWinCount())
                .lossCount(user.getLossCount())
                .winRate(user.getWinRate())
                .eloScore(user.getEloScore())
                .placementMatches(user.getPlacementMatches() != null ? user.getPlacementMatches() : 0)
                .currentStreak(user.getCurrentStreak() != null ? user.getCurrentStreak() : 0)
                .shieldMatches(user.getShieldMatches() != null ? user.getShieldMatches() : 0)
                .genderLocked(genderChangeService.isSelfEditLocked(user))
                .build();
    }
}
