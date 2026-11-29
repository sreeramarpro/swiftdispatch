package com.swiftdispatch.pod.controller;

import java.util.List;
import java.util.Map;

import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import com.swiftdispatch.pod.entity.Pod;
import com.swiftdispatch.pod.service.PodService;

@RestController
@RequestMapping("/pod")
@CrossOrigin
public class PodController {

    private final PodService service;

    public PodController(PodService service) {
        this.service = service;
    }

    @PostMapping
    public ResponseEntity<Pod> createPod(@RequestBody Pod pod) {
        return ResponseEntity.ok(service.createPod(pod));
    }

    @PostMapping("/otp/send")
    public ResponseEntity<Map<String, Object>> sendOtp(@RequestBody Map<String, String> request) {
        String trackingNumber = request.get("trackingNumber");
        String phone = request.get("phone");
        String receiverName = request.get("receiverName");
        return ResponseEntity.ok(service.sendOtp(trackingNumber, phone, receiverName));
    }

    @PostMapping("/otp/verify")
    public ResponseEntity<Map<String, Object>> verifyOtp(@RequestBody Map<String, String> request) {
        String trackingNumber = request.get("trackingNumber");
        String otpCode = request.get("otpCode");
        return ResponseEntity.ok(service.verifyOtp(trackingNumber, otpCode));
    }

    @GetMapping("/otp/{trackingNumber}")
    public ResponseEntity<Map<String, Object>> getOtp(@PathVariable String trackingNumber) {
        return ResponseEntity.ok(service.getOtp(trackingNumber));
    }

    @GetMapping
    public ResponseEntity<List<Pod>> getAllPods() {
        return ResponseEntity.ok(service.getAllPods());
    }

    @GetMapping("/{trackingNumber}")
    public ResponseEntity<Pod> getByTrackingNumber(@PathVariable String trackingNumber) {
        return ResponseEntity.ok(service.getByTrackingNumber(trackingNumber));
    }

    @GetMapping("/id/{id}")
    public ResponseEntity<Pod> getById(@PathVariable Long id) {
        return ResponseEntity.ok(service.getById(id));
    }
}
