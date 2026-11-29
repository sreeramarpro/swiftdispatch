package com.swiftdispatch.notification.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.swiftdispatch.notification.entity.Notification;

public interface NotificationRepository
        extends JpaRepository<Notification, Long> {

    List<Notification>
    findByUserIdOrderByCreatedAtDesc(
            Long userId
    );
}