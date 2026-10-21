package com.swiftdispatch.notification.controller;

import java.util.List;

import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.notification.dto.CreateNotificationRequest;
import com.swiftdispatch.notification.dto.MarkReadResponse;
import com.swiftdispatch.notification.dto.NotificationResponse;
import com.swiftdispatch.notification.entity.Notification;
import com.swiftdispatch.notification.security.AuthenticatedUser;
import com.swiftdispatch.notification.security.UserContext;
import com.swiftdispatch.notification.service.NotificationService;

import jakarta.validation.Valid;

@RestController
@RequestMapping("/notifications")
public class NotificationController {

    private final NotificationService service;

    public NotificationController(NotificationService service) {
        this.service = service;
    }

    @GetMapping
    public ResponseEntity<List<NotificationResponse>> getNotifications() {
        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.getUserNotifications(user));
    }

    @PatchMapping("/{id}/read")
    public ResponseEntity<MarkReadResponse> markAsRead(
            @PathVariable Long id) {

        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.markAsRead(id, user));
    }

    @PatchMapping("/read-all")
    public ResponseEntity<MarkReadResponse> markAllAsRead() {
        AuthenticatedUser user = UserContext.requireCurrentUser();
        return ResponseEntity.ok(service.markAllAsRead(user));
    }

    @PostMapping
    public ResponseEntity<NotificationResponse> createNotification(
            @Valid @RequestBody CreateNotificationRequest request) {

        NotificationResponse response = service.createNotification(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    // Preserved for backward compatibility
    @GetMapping("/user/{userId}")
    public ResponseEntity<List<Notification>> getUserNotificationsLegacy(
            @PathVariable Long userId) {

        return ResponseEntity.ok(service.getUserNotifications(userId));
    }
}
