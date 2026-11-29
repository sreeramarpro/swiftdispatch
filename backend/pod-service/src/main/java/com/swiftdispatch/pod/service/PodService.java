package com.swiftdispatch.pod.service;

import java.security.SecureRandom;
import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.web.client.RestClient;

import com.swiftdispatch.pod.entity.Pod;
import com.swiftdispatch.pod.repository.PodRepository;

@Service
public class PodService {

    private static final Logger log = LoggerFactory.getLogger(PodService.class);

    private final PodRepository repository;
    private final RestClient restClient;
    private final SecureRandom secureRandom = new SecureRandom();

    public static class OtpRecord {
        private final String code;
        private final LocalDateTime expiresAt;
        private final String phone;
        private final String receiverName;

        public OtpRecord(String code, LocalDateTime expiresAt, String phone, String receiverName) {
            this.code = code;
            this.expiresAt = expiresAt;
            this.phone = phone;
            this.receiverName = receiverName;
        }

        public String getCode() { return code; }
        public LocalDateTime getExpiresAt() { return expiresAt; }
        public String getPhone() { return phone; }
        public String getReceiverName() { return receiverName; }
    }

    private final ConcurrentHashMap<String, OtpRecord> otpStore = new ConcurrentHashMap<>();

    @Value("${services.shipment.url:http://localhost:8082}")
    private String shipmentServiceUrl;

    @Value("${services.tracking.url:http://localhost:8083}")
    private String trackingServiceUrl;

    @Value("${services.notification.url:http://localhost:8084}")
    private String notificationServiceUrl;

    public PodService(PodRepository repository) {
        this.repository = repository;
        this.restClient = RestClient.create();
    }

    public Map<String, Object> sendOtp(String trackingNumber, String phone, String receiverName) {
        String cleanTn = trackingNumber != null ? trackingNumber.trim() : "";
        String code = String.format("%06d", secureRandom.nextInt(1_000_000));
        LocalDateTime expiresAt = LocalDateTime.now().plusMinutes(5);

        otpStore.put(cleanTn, new OtpRecord(code, expiresAt, phone, receiverName));
        log.info("Generated 6-digit OTP [{}] for tracking number {} (Phone: {})", code, cleanTn, phone);

        // Notify notification-service if running
        try {
            Map<String, Object> notif = new HashMap<>();
            notif.put("trackingNumber", cleanTn);
            notif.put("message", "SwiftDispatch delivery OTP for " + cleanTn + " is " + code + ". Valid for 5 minutes.");
            notif.put("type", "SMS");
            restClient.post()
                    .uri(notificationServiceUrl + "/notifications")
                    .body(notif)
                    .retrieve()
                    .toBodilessEntity();
            log.info("Dispatched OTP notification to notification-service for {}", cleanTn);
        } catch (Exception e) {
            log.warn("Could not dispatch OTP to notification-service: {}", e.getMessage());
        }

        Map<String, Object> result = new HashMap<>();
        result.put("success", true);
        result.put("trackingNumber", cleanTn);
        result.put("phone", phone);
        result.put("receiverName", receiverName);
        result.put("otpCode", code); // Provided so agent/demo can view and test in sandbox
        result.put("expiresInSeconds", 300);
        result.put("message", "OTP sent to " + (phone != null && !phone.isEmpty() ? phone : "receiver"));
        return result;
    }

    public Map<String, Object> getOtp(String trackingNumber) {
        String cleanTn = trackingNumber != null ? trackingNumber.trim() : "";
        Map<String, Object> result = new HashMap<>();
        OtpRecord record = otpStore.get(cleanTn);

        if (record == null) {
            result.put("active", false);
            result.put("trackingNumber", cleanTn);
            return result;
        }

        if (LocalDateTime.now().isAfter(record.getExpiresAt())) {
            otpStore.remove(cleanTn);
            result.put("active", false);
            result.put("trackingNumber", cleanTn);
            result.put("message", "OTP has expired.");
            return result;
        }

        long secondsRemaining = java.time.Duration.between(LocalDateTime.now(), record.getExpiresAt()).getSeconds();
        result.put("active", true);
        result.put("trackingNumber", cleanTn);
        result.put("otpCode", record.getCode());
        result.put("phone", record.getPhone());
        result.put("receiverName", record.getReceiverName());
        result.put("expiresInSeconds", Math.max(0, secondsRemaining));
        return result;
    }

    public Map<String, Object> verifyOtp(String trackingNumber, String otpCode) {
        String cleanTn = trackingNumber != null ? trackingNumber.trim() : "";
        String cleanCode = otpCode != null ? otpCode.trim() : "";

        Map<String, Object> result = new HashMap<>();
        OtpRecord record = otpStore.get(cleanTn);

        if (record == null) {
            result.put("verified", false);
            result.put("message", "No active OTP generated for " + cleanTn + ". Please generate an OTP first.");
            return result;
        }

        if (LocalDateTime.now().isAfter(record.getExpiresAt())) {
            otpStore.remove(cleanTn);
            result.put("verified", false);
            result.put("message", "OTP expired. Please request a new OTP.");
            return result;
        }

        if (!record.getCode().equals(cleanCode)) {
            result.put("verified", false);
            result.put("message", "Incorrect OTP code. Please check and try again.");
            return result;
        }

        // Successfully verified
        result.put("verified", true);
        result.put("trackingNumber", cleanTn);
        result.put("message", "OTP verified successfully!");
        return result;
    }

    public Pod createPod(Pod pod) {
        if (pod.getDeliveredAt() == null) {
            pod.setDeliveredAt(LocalDateTime.now());
        }
        if (pod.getOtpVerified() == null) {
            pod.setOtpVerified(false);
        }
        Pod saved = repository.save(pod);

        String tn = pod.getTrackingNumber();
        if (tn != null && !tn.trim().isEmpty()) {
            // Clean up verified OTP from store
            otpStore.remove(tn.trim());

            // 1. Notify shipment-service to update status to DELIVERED
            try {
                Map<String, Object> update = new HashMap<>();
                update.put("status", "DELIVERED");
                restClient.put()
                        .uri(shipmentServiceUrl + "/shipments/" + tn.trim())
                        .body(update)
                        .retrieve()
                        .toBodilessEntity();
                log.info("Updated shipment-service status to DELIVERED for {}", tn);
            } catch (Exception e) {
                log.warn("Could not notify shipment-service: {}", e.getMessage());
            }

            // 2. Post final milestone to tracking-service
            try {
                Map<String, Object> event = new HashMap<>();
                event.put("trackingNumber", tn.trim());
                event.put("status", "DELIVERED");
                event.put("location", "Delivered to " + (pod.getReceiverName() != null ? pod.getReceiverName() : "Receiver"));
                restClient.post()
                        .uri(trackingServiceUrl + "/tracking/update")
                        .body(event)
                        .retrieve()
                        .toBodilessEntity();
                log.info("Posted DELIVERED milestone to tracking-service for {}", tn);
            } catch (Exception e) {
                log.warn("Could not post tracking milestone: {}", e.getMessage());
            }
        }

        return saved;
    }

    public List<Pod> getAllPods() {
        return repository.findAll();
    }

    public Pod getByTrackingNumber(String trackingNumber) {
        return repository.findByTrackingNumber(trackingNumber)
                .orElseThrow(() -> new RuntimeException("Proof of delivery not found for tracking number: " + trackingNumber));
    }

    public Pod getById(Long id) {
        return repository.findById(id)
                .orElseThrow(() -> new RuntimeException("Proof of delivery not found with id: " + id));
    }
}
