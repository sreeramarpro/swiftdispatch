package com.swiftdispatch.auth.service;

import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import com.swiftdispatch.auth.exception.RateLimitExceededException;

@Service
public class RateLimiterService {

    private final Map<String, List<Instant>> requestBuckets = new ConcurrentHashMap<>();

    @Value("${app.rate-limit.max-requests:5}")
    private int maxRequests = 5;

    @Value("${app.rate-limit.ip-max-requests:30}")
    private int ipMaxRequests = 30;

    @Value("${app.rate-limit.window-seconds:900}") // 15 minutes
    private long windowSeconds = 900;

    @org.springframework.beans.factory.annotation.Autowired
    public RateLimiterService() {
    }

    public RateLimiterService(int maxRequests, long windowSeconds) {
        this.maxRequests = maxRequests;
        this.ipMaxRequests = maxRequests * 5;
        this.windowSeconds = windowSeconds;
    }

    public RateLimiterService(int maxRequests, int ipMaxRequests, long windowSeconds) {
        this.maxRequests = maxRequests;
        this.ipMaxRequests = ipMaxRequests;
        this.windowSeconds = windowSeconds;
    }

    public synchronized void checkRateLimit(String action, String key) {
        int limit = (action != null && action.contains("-ip")) ? ipMaxRequests : maxRequests;
        checkRateLimit(action, key, limit);
    }

    public synchronized void checkRateLimit(String action, String key, int limit) {
        if (key == null || key.isBlank()) return;

        String bucketKey = action + ":" + key.trim().toLowerCase();
        Instant now = Instant.now();
        Instant windowStart = now.minusSeconds(windowSeconds);

        List<Instant> timestamps = requestBuckets.computeIfAbsent(bucketKey, k -> new ArrayList<>());

        // Evict expired timestamps
        timestamps.removeIf(t -> t.isBefore(windowStart));

        if (timestamps.size() >= limit) {
            throw new RateLimitExceededException(
                    "Too many requests for this operation. Please wait a few minutes before trying again."
            );
        }

        timestamps.add(now);
    }

    public void reset() {
        requestBuckets.clear();
    }
}
