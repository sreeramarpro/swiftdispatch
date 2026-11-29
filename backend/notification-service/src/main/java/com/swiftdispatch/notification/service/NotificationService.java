package com.swiftdispatch.notification.service;

import java.time.LocalDateTime;
import java.util.List;

import org.springframework.stereotype.Service;

import com.swiftdispatch.notification.entity.Notification;
import com.swiftdispatch.notification.repository.NotificationRepository;

@Service
public class NotificationService {

    private final NotificationRepository repository;

    public NotificationService(
            NotificationRepository repository) {

        this.repository = repository;
    }

    public Notification createNotification(
            Notification notification) {

        notification.setCreatedAt(
                LocalDateTime.now()
        );

        notification.setReadStatus(false);

        return repository.save(notification);
    }

    public List<Notification> getUserNotifications(
            Long userId) {

        return repository
                .findByUserIdOrderByCreatedAtDesc(
                        userId
                );
    }
}