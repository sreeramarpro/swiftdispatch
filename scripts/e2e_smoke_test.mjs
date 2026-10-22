import { Client } from '../frontend/node_modules/@stomp/stompjs/esm6/index.js';

const GATEWAY_BASE = 'http://localhost:8080/api';
const WS_URL = 'ws://localhost:8080/ws/tracking';

function uuid() {
    return Math.random().toString(36).substring(2, 10);
}

async function request(path, options = {}) {
    const url = path.startsWith('http') ? path : `${GATEWAY_BASE}${path}`;
    const headers = { 'Content-Type': 'application/json', ...options.headers };
    const res = await fetch(url, { ...options, headers });
    let data = null;
    const text = await res.text();
    try {
        data = JSON.parse(text);
    } catch {
        data = text;
    }
    return { status: res.status, ok: res.ok, data };
}

async function waitForEurekaReadiness(expectedServices = ['API-GATEWAY', 'AUTH-SERVICE', 'SHIPMENT-SERVICE', 'TRACKING-SERVICE', 'NOTIFICATION-SERVICE'], timeoutMs = 45000) {
    console.log('--- Step 0: Service Discovery Readiness Check ---');
    console.log(`Polling Eureka at http://localhost:8761/eureka/apps for: [${expectedServices.join(', ')}]`);
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
        try {
            const res = await fetch('http://localhost:8761/eureka/apps', {
                headers: { Accept: 'application/json' }
            });
            if (res.ok) {
                const data = await res.json();
                const appList = data?.applications?.application || [];
                const registeredNames = appList.map(a => (a.name || '').toUpperCase());
                const allUp = expectedServices.every(s => registeredNames.includes(s));
                if (allUp) {
                    // Confirm Gateway has refreshed its load balancer cache and route is reachable
                    try {
                        const gwPing = await fetch(`${GATEWAY_BASE}/auth/login`, {
                            method: 'POST',
                            headers: { 'Content-Type': 'application/json' },
                            body: JSON.stringify({ email: 'ping@test.com', password: 'ping' })
                        });
                        if (gwPing.status !== 503) {
                            console.log(`  [OK] All ${expectedServices.length} required services active and Gateway routes warmed up (${Date.now() - start}ms elapsed).\n`);
                            return;
                        }
                    } catch {
                        // Gateway route still warming up
                    }
                }
            }
        } catch {
            // Service discovery may still be initializing
        }
        await new Promise(r => setTimeout(r, 2000));
    }
    console.warn(`  [WARN] Eureka readiness check timed out after ${timeoutMs}ms. Proceeding...\n`);
}

async function run() {
    console.log('===========================================================');
    console.log('   SwiftDispatch — Phase 6D Full-Stack End-to-End Test     ');
    console.log('===========================================================');
    console.log(`Gateway Base URL: ${GATEWAY_BASE}`);
    console.log(`WebSocket URL:    ${WS_URL}\n`);

    await waitForEurekaReadiness();

    const runId = uuid();

    // 1. Authenticate users
    console.log('--- Step 1: User Registration, Role Security & Authentication ---');

    // Negative security check: Unauthenticated registration attempting ADMIN or COURIER must be rejected (403 Forbidden)
    console.log('  [Security Audit] Verifying unauthenticated role escalation is blocked...');
    const maliciousReg = await request('/auth/register', {
        method: 'POST',
        body: JSON.stringify({
            name: 'Attacker User',
            email: `attacker_${runId}@swiftdispatch.test`,
            password: 'Password123!',
            role: 'ADMIN'
        })
    });
    if (maliciousReg.status === 403) {
        console.log('  [PASS] Unauthenticated ADMIN registration correctly rejected with 403 Forbidden.');
    } else {
        throw new Error(`Security breach: Unauthenticated ADMIN registration returned status ${maliciousReg.status} (expected 403 Forbidden)!`);
    }

    // Authenticate using seeded bootstrap admin
    console.log('  [Auth] Authenticating as bootstrap administrator...');
    const bootstrapLogin = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
            email: 'admin@swiftdispatch.com',
            password: 'AdminPassword123!'
        })
    });
    if (!bootstrapLogin.ok) {
        throw new Error(`Bootstrap admin login failed: ${bootstrapLogin.status} ${JSON.stringify(bootstrapLogin.data)}`);
    }
    const bootstrapAdminToken = bootstrapLogin.data.token;
    console.log('  [OK] Bootstrap administrator authenticated successfully.');

    const users = {
        admin: { name: 'Admin Dispatcher', email: `admin_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'ADMIN' },
        customer: { name: 'Alice Customer', email: `alice_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'CUSTOMER' },
        courierA: { name: 'Courier Alpha', email: `courierA_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'COURIER' },
        courierB: { name: 'Courier Beta', email: `courierB_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'COURIER' },
        customer2: { name: 'Bob Intruder', email: `bob_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'CUSTOMER' }
    };

    const tokens = {};
    const profiles = {};

    for (const [key, user] of Object.entries(users)) {
        // Customer can register publicly; privileged roles (ADMIN, COURIER) require admin authorization
        const regHeaders = user.role !== 'CUSTOMER' ? { Authorization: `Bearer ${bootstrapAdminToken}` } : {};
        const regRes = await request('/auth/register', {
            method: 'POST',
            headers: regHeaders,
            body: JSON.stringify(user)
        });
        if (regRes.status !== 201 && regRes.status !== 200) {
            throw new Error(`Registration failed for ${key} (${user.email}): ${regRes.status} ${JSON.stringify(regRes.data)}`);
        }

        const loginRes = await request('/auth/login', {
            method: 'POST',
            body: JSON.stringify({ email: user.email, password: user.password })
        });
        if (!loginRes.ok) {
            throw new Error(`Login failed for ${key}: ${loginRes.status} ${JSON.stringify(loginRes.data)}`);
        }

        tokens[key] = loginRes.data.token;
        profiles[key] = loginRes.data.user || loginRes.data;
        console.log(`  [OK] ${key.toUpperCase().padEnd(10)}: ID=${profiles[key].id}, Name="${profiles[key].name}", Role="${profiles[key].role}"`);
    }

    // 2. Customer creates a shipment
    console.log('\n--- Step 2: Customer Creates Shipment ---');
    const createRes = await request('/shipments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.customer}` },
        body: JSON.stringify({
            senderName: 'Alice Customer',
            pickupAddress: '100 Innovation Way, Bengaluru',
            receiverName: 'David Recipient',
            deliveryAddress: '500 Marine Drive, Mumbai',
            weight: 3.5,
            packageDescription: 'Critical Electronic Components'
        })
    });

    if (createRes.status !== 201 && createRes.status !== 200) {
        throw new Error(`Shipment creation failed: ${createRes.status} ${JSON.stringify(createRes.data)}`);
    }

    const shipment = createRes.data;
    const trackingNumber = shipment.trackingNumber;
    console.log(`  [OK] Shipment created: ID=${shipment.id}, TrackingNumber=${trackingNumber}`);
    console.log(`  [OK] Initial Status: "${shipment.status}", AssignedCourierId: ${shipment.assignedCourierId}`);

    if (shipment.assignedCourierId !== null && shipment.assignedCourierId !== undefined) {
        throw new Error(`Expected new shipment to be unassigned, but got: ${shipment.assignedCourierId}`);
    }

    // 3. Verify assignment RBAC: Customer and Courier cannot assign
    console.log('\n--- Step 3: Assignment Authorization RBAC Checks ---');
    const custAssignRes = await request(`/shipments/${shipment.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.customer}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    console.log(`  Customer assign attempt: HTTP ${custAssignRes.status} (Expected 403)`);
    if (custAssignRes.status !== 403) {
        throw new Error(`Expected 403 for Customer assignment attempt, got ${custAssignRes.status}`);
    }

    const courierAssignRes = await request(`/shipments/${shipment.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierB}` },
        body: JSON.stringify({ courierId: profiles.courierB.id, courierName: profiles.courierB.name })
    });
    console.log(`  Courier assign attempt:  HTTP ${courierAssignRes.status} (Expected 403)`);
    if (courierAssignRes.status !== 403) {
        throw new Error(`Expected 403 for Courier assignment attempt, got ${courierAssignRes.status}`);
    }

    // 4. Admin assigns shipment to Courier A
    console.log('\n--- Step 4: Admin Assigns Shipment to Courier A ---');
    const adminAssignRes = await request(`/shipments/by-tracking/${trackingNumber}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    if (!adminAssignRes.ok) {
        throw new Error(`Admin assignment failed: ${adminAssignRes.status} ${JSON.stringify(adminAssignRes.data)}`);
    }
    console.log(`  [OK] Assigned successfully: CourierId=${adminAssignRes.data.assignedCourierId}, CourierName="${adminAssignRes.data.assignedCourierName}"`);
    if (adminAssignRes.data.assignedCourierId !== profiles.courierA.id) {
        throw new Error(`Assignment mismatch: expected ${profiles.courierA.id}, got ${adminAssignRes.data.assignedCourierId}`);
    }

    // 5. Courier B attempts update (must be rejected)
    console.log('\n--- Step 5: Unassigned Courier B Update Attempt (Should Fail) ---');
    const courierBUpdateRes = await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierB}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            latitude: 12.9716,
            longitude: 77.5946,
            location: 'Unauthorized Checkpoint by Courier B',
            status: 'In Transit'
        })
    });
    console.log(`  Courier B update status: HTTP ${courierBUpdateRes.status} (Expected 403)`);
    if (courierBUpdateRes.status !== 403) {
        throw new Error(`Expected 403 for Courier B update, got ${courierBUpdateRes.status}`);
    }

    // 6. Connect real STOMP client through Gateway
    console.log('\n--- Step 6: Connect Real STOMP Client via Gateway ---');
    const receivedStompMessages = [];

    const stompClient = new Client({
        brokerURL: WS_URL,
        reconnectDelay: 0,
        debug: (str) => {
            // Uncomment for verbose STOMP frame debugging:
            // console.log('[STOMP DEBUG]', str);
        }
    });

    const stompConnectedPromise = new Promise((resolve, reject) => {
        stompClient.onConnect = (frame) => {
            console.log('  [OK] STOMP Client connected to Gateway WebSocket successfully!');
            // Subscribe to tracking topic
            stompClient.subscribe(`/topic/tracking/${trackingNumber}`, (message) => {
                const parsed = JSON.parse(message.body);
                console.log(`  [STOMP BROADCAST RECEIVED] Status="${parsed.status}", Location="${parsed.location || parsed.locationName}", Coords=(${parsed.latitude}, ${parsed.longitude})`);
                receivedStompMessages.push(parsed);
            });
            resolve();
        };
        stompClient.onStompError = (frame) => {
            console.error('  [STOMP ERROR]', frame.headers['message']);
            reject(new Error(frame.headers['message']));
        };
        stompClient.onWebSocketError = (event) => {
            console.error('  [WS ERROR]', event);
            reject(new Error('WebSocket connection error'));
        };
    });

    stompClient.activate();
    await stompConnectedPromise;
    // Allow subscription to register
    await new Promise(r => setTimeout(r, 500));

    // 7. Assigned Courier A submits authorized telemetry update
    console.log('\n--- Step 7: Authorized Courier A Submits Location Update ---');
    const courierAUpdateRes = await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            latitude: 12.9716,
            longitude: 77.5946,
            location: 'Bengaluru Logistics Sorting Facility',
            status: 'In Transit'
        })
    });
    if (courierAUpdateRes.status !== 201) {
        throw new Error(`Courier A update failed: ${courierAUpdateRes.status} ${JSON.stringify(courierAUpdateRes.data)}`);
    }
    console.log(`  [OK] Courier A update accepted: HTTP 201 Created`);

    // Wait for STOMP broadcast
    console.log('  Waiting for STOMP broadcast on /topic/tracking/' + trackingNumber + '...');
    const startTime = Date.now();
    while (receivedStompMessages.length === 0 && Date.now() - startTime < 5000) {
        await new Promise(r => setTimeout(r, 100));
    }

    if (receivedStompMessages.length === 0) {
        throw new Error('STOMP client did not receive broadcast within 5 seconds!');
    }
    const broadcast = receivedStompMessages[0];
    console.log('  [OK] STOMP broadcast verified:');
    console.log(`       Tracking Number: ${broadcast.trackingNumber}`);
    console.log(`       Status:          ${broadcast.status}`);
    console.log(`       Location:        ${broadcast.location || broadcast.locationName}`);
    console.log(`       Coordinates:     ${broadcast.latitude}, ${broadcast.longitude}`);

    // 8. Privacy Audit: Verify zero customer PII in broadcast
    console.log('\n--- Step 8: Privacy Audit on STOMP Broadcast ---');
    const piiFields = ['senderName', 'receiverName', 'senderPhone', 'receiverPhone', 'pickupAddress', 'deliveryAddress', 'email'];
    for (const field of piiFields) {
        if (broadcast[field] !== undefined) {
            throw new Error(`PRIVACY VIOLATION: Broadcast contains PII field "${field}": ${broadcast[field]}`);
        }
    }
    console.log('  [OK] Zero customer PII found in STOMP broadcast payload.');

    // 9. Verify rejected updates emit zero broadcasts
    console.log('\n--- Step 9: Verify Rejected Updates Produce Zero Broadcasts ---');
    const preCount = receivedStompMessages.length;
    await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierB}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            latitude: 12.9999,
            longitude: 77.9999,
            location: 'Illegal Injection by Courier B',
            status: 'Out for Delivery'
        })
    });
    // Wait 2 seconds to confirm no message arrives
    await new Promise(r => setTimeout(r, 2000));
    if (receivedStompMessages.length > preCount) {
        throw new Error(`INTEGRITY VIOLATION: Rejected update emitted a WebSocket broadcast!`);
    }
    console.log('  [OK] Invariant verified: 0 messages broadcasted for rejected update.');

    // 10. Public tracking query
    console.log('\n--- Step 10: Public Tracking Endpoint (Unauthenticated) ---');
    const publicRes = await request(`/tracking/${trackingNumber}`);
    if (!publicRes.ok) {
        throw new Error(`Public tracking request failed: ${publicRes.status} ${JSON.stringify(publicRes.data)}`);
    }
    console.log(`  [OK] Public tracking status: HTTP ${publicRes.status}`);
    console.log(`       Current Status:   ${publicRes.data.status}`);
    console.log(`       Current Location: ${publicRes.data.location}`);
    console.log(`       History Count:    ${publicRes.data.history ? publicRes.data.history.length : 0}`);

    for (const field of piiFields) {
        if (publicRes.data[field] !== undefined) {
            throw new Error(`PRIVACY VIOLATION: Public tracking contains PII field "${field}": ${publicRes.data[field]}`);
        }
    }
    console.log('  [OK] Zero customer PII in public tracking response.');

    // 11. Ownership restriction: Customer 2 cannot access Customer 1's shipment
    console.log('\n--- Step 11: Customer Ownership Restrictions ---');
    const cust2AccessRes = await request(`/shipments/${shipment.id}`, {
        headers: { Authorization: `Bearer ${tokens.customer2}` }
    });
    console.log(`  Customer 2 access to Customer 1 shipment: HTTP ${cust2AccessRes.status} (Expected 403)`);
    if (cust2AccessRes.status !== 403) {
        throw new Error(`Expected 403 for Customer 2 accessing Customer 1 shipment, got ${cust2AccessRes.status}`);
    }

    // 12. Courier A advances shipment lifecycle to Delivered through valid transitions
    console.log('\n--- Step 12: Courier A Advances Shipment Lifecycle to Delivered ---');
    // Transition 1: Processing -> In Transit
    const inTransitRes = await request(`/shipments/${shipment.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'In Transit' })
    });
    if (!inTransitRes.ok) {
        throw new Error(`Failed to update to In Transit: ${inTransitRes.status} ${JSON.stringify(inTransitRes.data)}`);
    }
    console.log(`  [OK] Status updated to In Transit: "${inTransitRes.data.status}"`);

    // Transition 2: In Transit -> Out for Delivery
    const outForDeliveryRes = await request(`/shipments/${shipment.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'Out for Delivery' })
    });
    if (!outForDeliveryRes.ok) {
        throw new Error(`Failed to update to Out for Delivery: ${outForDeliveryRes.status} ${JSON.stringify(outForDeliveryRes.data)}`);
    }
    console.log(`  [OK] Status updated to Out for Delivery: "${outForDeliveryRes.data.status}"`);

    // Transition 3: Out for Delivery -> Delivered
    const deliveredRes = await request(`/shipments/${shipment.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'Delivered' })
    });
    if (!deliveredRes.ok) {
        throw new Error(`Failed to update to Delivered: ${deliveredRes.status} ${JSON.stringify(deliveredRes.data)}`);
    }
    console.log(`  [OK] Status updated to Delivered (Terminal State): "${deliveredRes.data.status}"`);

    // 13. Terminal State Protection in tracking-service
    console.log('\n--- Step 13: Terminal State Protection in tracking-service ---');
    const postDeliveredUpdate = await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            latitude: 18.9220,
            longitude: 72.8347,
            location: 'Post Delivery Ghost Update',
            status: 'In Transit'
        })
    });
    console.log(`  Update on Delivered shipment: HTTP ${postDeliveredUpdate.status} (Expected 400)`);
    if (postDeliveredUpdate.status !== 400) {
        throw new Error(`Expected 400 for update on terminal Delivered shipment, got ${postDeliveredUpdate.status}`);
    }
    console.log('  [OK] Terminal state protection verified: HTTP 400 Bad Request');

    stompClient.deactivate();

    console.log('\n===========================================================');
    console.log('   ALL END-TO-END SMOKE TEST SCENARIOS PASSED (100%)       ');
    console.log('===========================================================');
    return {
        trackingNumber,
        shipmentId: shipment.id,
        courierAId: profiles.courierA.id,
        eventsCount: 2
    };
}

run()
    .then((res) => {
        console.log('\nSmoke test summary data:', JSON.stringify(res));
        process.exit(0);
    })
    .catch((err) => {
        console.error('\nSMOKE TEST FAILED:', err);
        process.exit(1);
    });
