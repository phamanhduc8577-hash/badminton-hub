package com.smashflow.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Map;

@Service
@Slf4j
public class TelegramNotificationService {

    @Value("${telegram.bot-token:}")
    private String botToken;

    @Value("${telegram.chat-id:}")
    private String chatId;

    @Value("${telegram.enabled:true}")
    private boolean enabled;

    private final HttpClient httpClient;
    private final ObjectMapper objectMapper;

    public TelegramNotificationService() {
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        this.objectMapper = new ObjectMapper();
    }

    /**
     * Send notification to Host's Telegram via direct UTF-8 java.net.http.HttpClient.
     */
    public void sendNotification(String message) {
        if (!enabled || botToken == null || botToken.isBlank() || chatId == null || chatId.isBlank()) {
            log.warn("Telegram notification skipped: disabled or TELEGRAM_BOT_TOKEN / TELEGRAM_CHAT_ID not configured");
            return;
        }
        String token = botToken.trim();
        String cid = chatId.trim();

        // Run in detached daemon thread to prevent any API latency
        new Thread(() -> {
            try {
                String url = "https://api.telegram.org/bot" + token + "/sendMessage";

                Map<String, Object> body = Map.of(
                        "chat_id", cid,
                        "text", message,
                        "parse_mode", "HTML"
                );

                String jsonBody = objectMapper.writeValueAsString(body);

                HttpRequest request = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(10))
                        .header("Content-Type", "application/json; charset=utf-8")
                        .POST(HttpRequest.BodyPublishers.ofString(jsonBody, StandardCharsets.UTF_8))
                        .build();

                HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString(StandardCharsets.UTF_8));

                if (response.statusCode() >= 200 && response.statusCode() < 300) {
                    log.info("Telegram notification sent successfully to chat_id={}", cid);
                } else {
                    log.warn("Telegram notification failed with status: {}, body: {}", response.statusCode(), response.body());
                }
            } catch (Exception e) {
                log.error("Error sending Telegram notification: {}", e.getMessage(), e);
            }
        }).start();
    }

    /**
     * Template: New slot registration notice
     */
    public void notifyNewBooking(String sessionTitle, String timeRange, String playerName, String phone, String gender, String memberType, String feeNote) {
        String msg = String.format(
                "🏸 <b>[SmashFlow] CÓ KHÁCH MỚI ĐĂNG KÝ!</b>\n\n" +
                "👤 <b>Tay vợt:</b> %s (%s - %s)\n" +
                "🏷️ <b>Hạng:</b> %s\n" +
                "🏆 <b>Ca đánh:</b> %s\n" +
                "⏰ <b>Thời gian:</b> %s\n" +
                "💰 <b>Trạng thái:</b> %s\n\n" +
                "<i>📱 Vui lòng kiểm tra trên Host Dashboard khi cần chốt danh sách!</i>",
                escapeHtml(playerName),
                escapeHtml(phone),
                gender.equalsIgnoreCase("FEMALE") ? "Nữ" : "Nam",
                escapeHtml(memberType),
                escapeHtml(sessionTitle),
                escapeHtml(timeRange),
                escapeHtml(feeNote)
        );
        sendNotification(msg);
    }

    /**
     * Template: Auto or Manual Deposit Confirmation
     */
    public void notifyDepositReceived(String sessionTitle, String playerName, String phone, String amount) {
        String msg = String.format(
                "⚡ <b>[SmashFlow] ĐÃ NHẬN TIỀN CỌC!</b>\n\n" +
                "👤 <b>Khách hàng:</b> %s (%s)\n" +
                "💵 <b>Số tiền cọc:</b> %s VNĐ\n" +
                "🏸 <b>Ca đánh:</b> %s\n" +
                "✅ <b>Trạng thái:</b> Đã xác nhận cọc - Mở khóa Điểm danh GPS cho khách!",
                escapeHtml(playerName),
                escapeHtml(phone),
                escapeHtml(amount),
                escapeHtml(sessionTitle)
        );
        sendNotification(msg);
    }

    /**
     * Template: Full Payment Settled
     */
    public void notifyPaymentSettled(String sessionTitle, String playerName, String phone, String amount, String method) {
        String msg = String.format(
                "💰 <b>[SmashFlow] THANH TOÁN TIỀN SÂN THÀNH CÔNG!</b>\n\n" +
                "👤 <b>Người thanh toán:</b> %s (%s)\n" +
                "💵 <b>Số tiền thu:</b> %s VNĐ\n" +
                "💳 <b>Phương thức:</b> %s\n" +
                "🏸 <b>Ca đánh:</b> %s",
                escapeHtml(playerName),
                escapeHtml(phone),
                escapeHtml(amount),
                escapeHtml(method),
                escapeHtml(sessionTitle)
        );
        sendNotification(msg);
    }

    /**
     * Template: Host hoàn tác thu tiền (bấm nhầm "Đã thu")
     */
    public void notifyPaymentUndone(String sessionTitle, String playerName, String phone, String amount, String reason, String hostName) {
        String msg = String.format(
                "↩️ <b>[SmashFlow] HOÀN TÁC THU TIỀN!</b>\n\n" +
                "👤 <b>Người chơi:</b> %s (%s)\n" +
                "💵 <b>Số tiền hoàn tác:</b> %s VNĐ\n" +
                "🏸 <b>Ca đánh:</b> %s\n" +
                "📝 <b>Lý do:</b> %s\n" +
                "🛡️ <b>Thực hiện bởi:</b> %s\n" +
                "<i>Lượt này đã trở về trạng thái Chưa thanh toán.</i>",
                escapeHtml(playerName),
                escapeHtml(phone),
                escapeHtml(amount),
                escapeHtml(sessionTitle),
                escapeHtml(reason),
                escapeHtml(hostName)
        );
        sendNotification(msg);
    }

    /**
     * Template: Slot cancellation / no-show notice
     */
    public void notifySlotCancelled(String sessionTitle, String playerName, String phone, boolean forfeitDeposit) {
        String msg = String.format(
                "⚠️ <b>[SmashFlow] HỦY ĐĂNG KÝ SLOT!</b>\n\n" +
                "👤 <b>Thành viên:</b> %s (%s)\n" +
                "🏸 <b>Ca đánh:</b> %s\n" +
                "📌 <b>Xử lý cọc:</b> %s\n" +
                "🔄 <i>Slot đã được giải phóng để người khác đăng ký.</i>",
                escapeHtml(playerName),
                escapeHtml(phone),
                escapeHtml(sessionTitle),
                forfeitDeposit ? "Giữ cọc vào doanh thu quỹ ca đánh (Bùng kèo)" : "Hoàn trả slot không thu cọc"
        );
        sendNotification(msg);
    }

    /**
     * Template: Host hủy cả ca đánh
     */
    public void notifySessionCancelled(String sessionTitle, String timeRange, String reason,
                                       int participantCount, java.util.List<String> depositRefundNames) {
        StringBuilder refunds = new StringBuilder();
        if (depositRefundNames == null || depositRefundNames.isEmpty()) {
            refunds.append("Không có ai cần hoàn cọc.");
        } else {
            for (String name : depositRefundNames) {
                refunds.append("\n• ").append(escapeHtml(name));
            }
        }
        String msg = String.format(
                "🚫 <b>[SmashFlow] ĐÃ HỦY CA ĐÁNH!</b>\n\n" +
                "🏸 <b>Ca đánh:</b> %s\n" +
                "⏰ <b>Thời gian:</b> %s\n" +
                "📝 <b>Lý do:</b> %s\n" +
                "👥 <b>Số người đã đăng ký:</b> %d\n" +
                "💸 <b>Cần hoàn cọc (chuyển khoản tay):</b> %s",
                escapeHtml(sessionTitle),
                escapeHtml(timeRange),
                escapeHtml(reason != null && !reason.isBlank() ? reason.trim() : "Không ghi lý do"),
                participantCount,
                refunds
        );
        sendNotification(msg);
    }

    /**
     * Template: New User Registration & Pending Approval Notice
     */
    public void notifyNewUserRegistered(String fullName, String phone, String gender, String membershipType) {
        String typeLabel = "PENDING_FIXED".equalsIgnoreCase(membershipType)
                ? "⏳ Đăng ký Thành viên Cố định (Đang chờ Host duyệt)"
                : "🟡 Thành viên / Khách Vãng lai";

        String msg = String.format(
                "🎉 <b>[SmashFlow] CÓ THÀNH VIÊN MỚI TẠO TÀI KHOẢN!</b>\n\n" +
                "👤 <b>Họ tên:</b> %s\n" +
                "📞 <b>Số điện thoại:</b> <code>%s</code>\n" +
                "⚧ <b>Giới tính:</b> %s\n" +
                "🏷️ <b>Phân loại:</b> %s\n\n" +
                "%s",
                escapeHtml(fullName),
                escapeHtml(phone),
                gender != null && gender.equalsIgnoreCase("FEMALE") ? "Nữ (Trợ giá)" : "Nam",
                typeLabel,
                "PENDING_FIXED".equalsIgnoreCase(membershipType)
                        ? "👉 <i>Vui lòng vào mục Thành viên trên Web để phê duyệt cho thành viên này!</i>"
                        : "✅ <i>Tài khoản đã kích hoạt sẵn sàng tham gia ca đánh.</i>"
        );
        sendNotification(msg);
    }

    /**
     * Template: Password Reset OTP Request Notice
     */
    public void notifyForgotPasswordRequest(String playerName, String phone, String otpCode, int countToday, int maxPerDay) {
        String msg = String.format(
                "🔐 <b>[SmashFlow] YÊU CẦU ĐẶT LẠI MẬT KHẨU!</b>\n\n" +
                "👤 <b>Thành viên:</b> %s\n" +
                "📞 <b>Số điện thoại:</b> <code>%s</code>\n" +
                "🔢 <b>Mã xác thực OTP (15 phút):</b> <code>%s</code>\n" +
                "📊 <b>Hạn mức trong ngày:</b> Lần %d/%d hôm nay\n\n" +
                "<i>💡 Host vui lòng thông báo mã OTP 6 số này cho thành viên để nhập trên Web và đặt mật khẩu mới (Mã có hiệu lực trong 15 phút, nhập sai quá 5 lần sẽ bị hủy). Mật khẩu hiện tại của thành viên KHÔNG bị thay đổi cho đến khi nhập đúng OTP!</i>",
                escapeHtml(playerName),
                escapeHtml(phone),
                escapeHtml(otpCode),
                countToday,
                maxPerDay
        );
        sendNotification(msg);
    }

    private String escapeHtml(String text) {
        if (text == null) return "";
        return text.replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;");
    }
}
