package com.swiftdispatch.notification.service;

import java.time.LocalDateTime;
import java.util.List;
import java.util.stream.Collectors;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.swiftdispatch.notification.dto.CreateNotificationRequest;
import com.swiftdispatch.notification.dto.MarkReadResponse;
import com.swiftdispatch.notification.dto.NotificationResponse;
import com.swiftdispatch.notification.entity.Notification;
import com.swiftdispatch.notification.exception.AccessDeniedException;
import com.swiftdispatch.notification.exception.NotificationNotFoundException;
import com.swiftdispatch.notification.repository.NotificationRepository;
import com.swiftdispatch.notification.security.AuthenticatedUser;

@Service
public class NotificationService {

    private final NotificationRepository repository;

    public NotificationService(NotificationRepository repository) {
        this.repository = repository;
    }

    public NotificationResponse createNotification(CreateNotificationRequest request) {
        Notification notification = new Notification();
        notification.setUserId(request.getUserId());
        notification.setTitle(request.getTitle().trim());
        notification.setMessage(request.getMessage().trim());
        notification.setType(request.getType());
        notification.setTrackingNumber(request.getTrackingNumber());
        notification.setReadStatus(false);
        notification.setCreatedAt(LocalDateTime.now());

        Notification saved = repository.save(notification);
        return NotificationResponse.fromEntity(saved);
    }

    public Notification createNotification(Notification notification) {
        if (notification.getCreatedAt() == null) {
            notification.setCreatedAt(LocalDateTime.now());
        }
        notification.setReadStatus(false);
        return repository.save(notification);
    }

    public List<NotificationResponse> getUserNotifications(AuthenticatedUser user) {
        List<Notification> notifications = repository.findByUserIdOrderByCreatedAtDesc(user.getUserId());
        return notifications.stream()
                .map(NotificationResponse::fromEntity)
                .collect(Collectors.toList());
    }

    // Preserved for legacy compatibility if called with explicit userId
    public List<Notification> getUserNotifications(Long userId) {
        return repository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    @Transactional
    public MarkReadResponse markAsRead(Long id, AuthenticatedUser user) {
        Notification notification = repository.findById(id)
                .orElseThrow(() -> new NotificationNotFoundException("Notification not found with ID: " + id));

        if (!user.isAdmin() && !notification.getUserId().equals(user.getUserId())) {
            throw new AccessDeniedException("You do not have permission to modify this notification");
        }

        notification.setReadStatus(true);
        repository.save(notification);
        return new MarkReadResponse(id, true, "Notification marked as read");
    }

    @Transactional
    public MarkReadResponse markAllAsRead(AuthenticatedUser user) {
        List<Notification> unreadList = repository.findByUserIdAndReadStatusFalse(user.getUserId());
        for (Notification n : unreadList) {
            n.setReadStatus(true);
        }
        repository.saveAll(unreadList);
        return new MarkReadResponse(unreadList.size(), "All notifications marked as read");
    }
}
