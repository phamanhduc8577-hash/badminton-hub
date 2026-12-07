package com.smashflow.service;

import com.smashflow.dto.HostOverrideRequest;
import com.smashflow.dto.ParticipantResponse;
import com.smashflow.dto.SettlePaymentRequest;
import com.smashflow.model.*;
import com.smashflow.repository.SessionParticipantRepository;
import com.smashflow.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Nested;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.mockito.junit.jupiter.MockitoSettings;
import org.mockito.quality.Strictness;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
@MockitoSettings(strictness = Strictness.LENIENT)
class PaymentAndCheckinTest {

    @Mock private SessionParticipantRepository participantRepository;
    @Mock private UserRepository userRepository;
    @Mock private LoyaltyRewardService loyaltyRewardService;
    @Mock private TelegramNotificationService telegramNotificationService;
    @InjectMocks private CheckinAndPricingService service;

    private User host;
    private User member;
    private Session session;
    private SessionParticipant participant;

    @BeforeEach
    void setUp() {
        host = User.builder().id(1L).fullName("Host").phone("0325000001").role(Role.HOST).build();
        member = User.builder().id(7L).fullName("Thành Viên").phone("0900000007").role(Role.MEMBER)
                .gender(Gender.MALE).sessionsAttended(3).build();
        Venue venue = Venue.builder().id(1L).name("Sân A").build();
        LocalDateTime now = LocalDateTime.now();
        session = Session.builder().id(5L).title("Ca <tối>").venue(venue).host(host)
                .startTime(now.minusMinutes(10)).endTime(now.plusHours(2))
                .checkinToken("ABCD1234")
                .memberMalePrice(new BigDecimal("50000")).memberFemalePrice(new BigDecimal("40000"))
                .guestMalePrice(new BigDecimal("60000")).guestFemalePrice(new BigDecimal("50000"))
                .build();
        participant = SessionParticipant.builder().id(101L).session(session).user(member).isGuest(true)
                .gender(Gender.MALE)
                .depositStatus(DepositStatus.PENDING).depositAmount(new BigDecimal("20000"))
                .baseFee(new BigDecimal("60000")).finalFee(new BigDecimal("60000")).build();

        when(participantRepository.findById(101L)).thenReturn(Optional.of(participant));
        when(participantRepository.findByIdForUpdate(101L)).thenReturn(Optional.of(participant));
    }

    private SettlePaymentRequest settle(PaymentMethod m) {
        SettlePaymentRequest r = new SettlePaymentRequest();
        r.setParticipantId(101L);
        r.setPaymentMethod(m);
        return r;
    }

    // ---------- 2.2 / 2.3 Thu tiền ----------

    @Nested
    class Settle {
        @Test
        @DisplayName("Cọc chưa nhận (PENDING): thu đủ 60k, không tự đánh dấu cọc PAID; lưu paidAt/paidBy")
        void settleDoesNotFlipDeposit() {
            service.settlePayment(settle(PaymentMethod.CASH), host);
            assertEquals(PaymentStatus.PAID, participant.getPaymentStatus());
            assertEquals(DepositStatus.PENDING, participant.getDepositStatus());
            assertNotNull(participant.getPaidAt());
            assertEquals(1L, participant.getPaidBy());
            verify(telegramNotificationService).notifyPaymentSettled(any(), any(), any(), eq("60000"), any());
        }

        @Test
        @DisplayName("Cọc đã nhận (PAID): số tiền thu = 40k")
        void settleWithPaidDepositCollectsRemaining() {
            participant.setDepositStatus(DepositStatus.PAID);
            service.settlePayment(settle(PaymentMethod.VIETQR), host);
            verify(telegramNotificationService).notifyPaymentSettled(any(), any(), any(), eq("40000"), any());
        }

        @Test
        @DisplayName("Thu lần 2 bị chặn, không gửi Telegram lần 2")
        void settleTwiceBlocked() {
            service.settlePayment(settle(PaymentMethod.CASH), host);
            RuntimeException ex = assertThrows(RuntimeException.class, () -> service.settlePayment(settle(PaymentMethod.CASH), host));
            assertEquals("Lượt này đã thanh toán rồi!", ex.getMessage());
            verify(telegramNotificationService, times(1)).notifyPaymentSettled(any(), any(), any(), any(), any());
        }

        @Test
        @DisplayName("Response có paidAt + canUndoPayment=true sau khi thu")
        void responseHasUndoFlag() {
            ParticipantResponse res = service.settlePayment(settle(PaymentMethod.CASH), host);
            assertNotNull(res.getPaidAt());
            assertTrue(res.getCanUndoPayment());
            assertEquals(0, BigDecimal.ZERO.compareTo(res.getRemainingAmount()));
        }
    }

    // ---------- 2.3 Hoàn tác thu tiền ----------

    @Nested
    class Undo {
        @BeforeEach
        void paid() {
            participant.setPaymentStatus(PaymentStatus.PAID);
            participant.setPaymentMethod(PaymentMethod.CASH);
            participant.setPaidAt(LocalDateTime.now());
            participant.setPaidBy(1L);
        }

        @Test
        @DisplayName("Trong 7 ngày: về UNPAID, xóa method/paidAt/paidBy, báo Telegram kèm lý do")
        void undoWithinWindow() {
            session.setEndTime(LocalDateTime.now().minusDays(6));
            ParticipantResponse res = service.undoPayment(101L, "Bấm nhầm", host);
            assertEquals(PaymentStatus.UNPAID, participant.getPaymentStatus());
            assertNull(participant.getPaymentMethod());
            assertNull(participant.getPaidAt());
            assertNull(participant.getPaidBy());
            assertFalse(res.getCanUndoPayment());
            assertEquals(0, new BigDecimal("60000").compareTo(res.getRemainingAmount()));
            verify(telegramNotificationService).notifyPaymentUndone(eq("Ca <tối>"), eq("Thành Viên"), any(), eq("60000"), eq("Bấm nhầm"), eq("Host"));
        }

        @Test
        @DisplayName("Quá 7 ngày sau khi ca kết thúc: bị chặn")
        void undoAfterWindowBlocked() {
            session.setEndTime(LocalDateTime.now().minusDays(7).minusMinutes(1));
            RuntimeException ex = assertThrows(RuntimeException.class, () -> service.undoPayment(101L, "Bấm nhầm", host));
            assertEquals("Chỉ hoàn tác được trong 7 ngày sau khi ca kết thúc!", ex.getMessage());
            assertEquals(PaymentStatus.PAID, participant.getPaymentStatus());
        }

        @Test
        @DisplayName("Lý do trống bị chặn")
        void blankReason() {
            assertEquals("Vui lòng nhập lý do hoàn tác!",
                    assertThrows(RuntimeException.class, () -> service.undoPayment(101L, "   ", host)).getMessage());
            assertEquals("Vui lòng nhập lý do hoàn tác!",
                    assertThrows(RuntimeException.class, () -> service.undoPayment(101L, null, host)).getMessage());
            assertEquals(PaymentStatus.PAID, participant.getPaymentStatus());
        }

        @Test
        @DisplayName("Lượt chưa thanh toán: bị chặn")
        void notPaid() {
            participant.setPaymentStatus(PaymentStatus.UNPAID);
            assertEquals("Lượt này chưa thanh toán!",
                    assertThrows(RuntimeException.class, () -> service.undoPayment(101L, "x", host)).getMessage());
            verify(telegramNotificationService, never()).notifyPaymentUndone(any(), any(), any(), any(), any(), any());
        }

        @Test
        @DisplayName("Hoàn tác xong thì thu lại được")
        void settleAgainAfterUndo() {
            service.undoPayment(101L, "Bấm nhầm", host);
            assertDoesNotThrow(() -> service.settlePayment(settle(PaymentMethod.VIETQR), host));
            assertEquals(PaymentMethod.VIETQR, participant.getPaymentMethod());
        }
    }

    // ---------- 2.11 Sửa hóa đơn ----------

    @Test
    @DisplayName("Sửa hóa đơn lượt đã thanh toán bị chặn")
    void overridePaidBlocked() {
        participant.setPaymentStatus(PaymentStatus.PAID);
        HostOverrideRequest r = new HostOverrideRequest();
        r.setParticipantId(101L);
        r.setOverrideFinalFee(new BigDecimal("10000"));
        assertEquals("Lượt đã thanh toán, vui lòng hoàn tác thu tiền trước khi sửa!",
                assertThrows(RuntimeException.class, () -> service.hostOverrideBill(r)).getMessage());
        assertEquals(0, new BigDecimal("60000").compareTo(participant.getFinalFee()));
    }

    @Test
    @DisplayName("Sửa hóa đơn ra số âm bị chặn (số tuyệt đối hoặc điều chỉnh)")
    void overrideNegativeBlocked() {
        HostOverrideRequest abs = new HostOverrideRequest();
        abs.setParticipantId(101L);
        abs.setOverrideFinalFee(new BigDecimal("-1"));
        assertThrows(RuntimeException.class, () -> service.hostOverrideBill(abs));

        HostOverrideRequest adj = new HostOverrideRequest();
        adj.setParticipantId(101L);
        adj.setAdjustmentAmount(new BigDecimal("-70000"));
        assertThrows(RuntimeException.class, () -> service.hostOverrideBill(adj));
        assertEquals(0, new BigDecimal("60000").compareTo(participant.getFinalFee()));
        verify(participantRepository, never()).save(any());
    }

    @Test
    @DisplayName("Sửa hóa đơn hợp lệ: điều chỉnh +20k")
    void overrideValid() {
        HostOverrideRequest adj = new HostOverrideRequest();
        adj.setParticipantId(101L);
        adj.setAdjustmentAmount(new BigDecimal("20000"));
        adj.setAdjustmentReason("Nước");
        ParticipantResponse res = service.hostOverrideBill(adj);
        assertEquals(0, new BigDecimal("80000").compareTo(res.getFinalFee()));
    }
}
