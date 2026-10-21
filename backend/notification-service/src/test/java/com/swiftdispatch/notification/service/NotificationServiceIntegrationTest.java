package com.swiftdispatch.notification.service;

import java.util.List;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

import com.swiftdispatch.notification.dto.CreateNotificationRequest;
import com.swiftdispatch.notification.dto.MarkReadResponse;
import com.swiftdispatch.notification.dto.NotificationResponse;
import com.swiftdispatch.notification.entity.Notification;
import com.swiftdispatch.notification.exception.AccessDeniedException;
import com.swiftdispatch.notification.repository.NotificationRepository;
import com.swiftdispatch.notification.security.AuthenticatedUser;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

@SpringBootTest
@ActiveProfiles("test")
@Transactional
class NotificationServiceIntegrationTest {

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private NotificationRepository notificationRepository;

    private AuthenticatedUser user1;
    private AuthenticatedUser user2;

    @BeforeEach
    void setUp() {
        notificationRepository.deleteAll();
        user1 = new AuthenticatedUser(501L, "user1@example.com", "CUSTOMER");
        user2 = new AuthenticatedUser(502L, "user2@example.com", "CUSTOMER");
    }

    @Test
    @DisplayName("Scenario 10: Notification creation, user isolation, and single mark-as-read persistence")
    void shouldCreateRetrieveAndMarkAsRead() {
        CreateNotificationRequest req = new CreateNotificationRequest(
                501L,
                "Shipment Dispatched",
                "Your package SD-12345 is on the way.",
                "tracking",
                "SD-12345"
        );
        NotificationResponse created = notificationService.createNotification(req);

        assertThat(created.getId()).isNotNull();
        assertThat(created.isRead()).isFalse();

        // Verify database persistence
        Notification persisted = notificationRepository.findById(created.getId()).orElse(null);
        assertThat(persisted).isNotNull();
        assertThat(persisted.isReadStatus()).isFalse();

        // User 1 retrieves notifications
        List<NotificationResponse> user1Notifs = notificationService.getUserNotifications(user1);
        assertThat(user1Notifs).hasSize(1);
        assertThat(user1Notifs.get(0).getTitle()).isEqualTo("Shipment Dispatched");

        // User 2 retrieves notifications -> empty list (isolation)
        List<NotificationResponse> user2Notifs = notificationService.getUserNotifications(user2);
        assertThat(user2Notifs).isEmpty();

        // User 2 attempting to mark User 1's notification as read is rejected
        assertThatThrownBy(() -> notificationService.markAsRead(created.getId(), user2))
                .isInstanceOf(AccessDeniedException.class);

        // User 1 marks as read
        MarkReadResponse markRes = notificationService.markAsRead(created.getId(), user1);
        assertThat(markRes.isRead()).isTrue();

        // Verify updated database state
        Notification updatedPersisted = notificationRepository.findById(created.getId()).orElseThrow();
        assertThat(updatedPersisted.isReadStatus()).isTrue();
    }

    @Test
    @DisplayName("Scenario 10 (Bulk): Mark all notifications as read updates database unread count")
    void shouldMarkAllNotificationsAsReadForUser() {
        CreateNotificationRequest req1 = new CreateNotificationRequest(501L, "Alert 1", "Message 1", "info", null);
        CreateNotificationRequest req2 = new CreateNotificationRequest(501L, "Alert 2", "Message 2", "info", null);
        CreateNotificationRequest req3 = new CreateNotificationRequest(502L, "Alert 3", "Other user msg", "info", null);

        notificationService.createNotification(req1);
        notificationService.createNotification(req2);
        notificationService.createNotification(req3);

        List<Notification> unreadBefore = notificationRepository.findByUserIdAndReadStatusFalse(501L);
        assertThat(unreadBefore).hasSize(2);

        // Mark all read for User 1
        MarkReadResponse bulkRes = notificationService.markAllAsRead(user1);
        assertThat(bulkRes.getUpdatedCount()).isEqualTo(2);

        // Verify User 1 now has 0 unread
        List<Notification> unreadAfter = notificationRepository.findByUserIdAndReadStatusFalse(501L);
        assertThat(unreadAfter).isEmpty();

        // Verify User 2's unread notification was untouched
        List<Notification> user2Unread = notificationRepository.findByUserIdAndReadStatusFalse(502L);
        assertThat(user2Unread).hasSize(1);
    }
}
