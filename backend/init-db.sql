-- SwiftDispatch Microservices PostgreSQL Initialization Script
-- If running in Railway Query Editor, pgAdmin, or DBeaver, run each statement separately:

-- 1. Auth Service Database
CREATE DATABASE swift_auth;

-- 2. Shipment Service Database
CREATE DATABASE swift_shipment;

-- 3. Tracking Service Database
CREATE DATABASE swift_tracking;

-- 4. Notification Service Database
CREATE DATABASE swift_notification;

-- 5. Proof of Delivery (POD) Service Database
CREATE DATABASE swift_pod;
