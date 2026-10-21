package com.swiftdispatch.tracking.repository;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;

import com.swiftdispatch.tracking.entity.TrackingEvent;

public interface TrackingRepository
        extends JpaRepository<TrackingEvent, Long> {

    List<TrackingEvent> findByTrackingNumberOrderByTimestampDesc(String trackingNumber);

    List<TrackingEvent> findByTrackingNumberOrderByTimestampDescIdDesc(String trackingNumber);
}
