package com.swiftdispatch.pod.repository;

import java.util.List;
import java.util.Optional;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import com.swiftdispatch.pod.entity.Pod;

@Repository
public interface PodRepository extends JpaRepository<Pod, Long> {

    Optional<Pod> findByTrackingNumber(String trackingNumber);

    List<Pod> findByReceiverPhone(String receiverPhone);
}
