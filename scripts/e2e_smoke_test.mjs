import { Client } from '../frontend/node_modules/@stomp/stompjs/esm6/index.js';
import { execFileSync } from 'child_process';

const GATEWAY_BASE = 'http://localhost:8080/api';
const WS_URL = 'ws://localhost:8080/ws/tracking';

function uuid() {
    return Math.random().toString(36).substring(2, 10);
}

function resolveAdminCredentials() {
    const email = process.env.BOOTSTRAP_ADMIN_EMAIL || process.env.ADMIN_EMAIL || 'admin@swiftdispatch.com';
    let password = process.env.BOOTSTRAP_ADMIN_PASSWORD || process.env.ADMIN_PASSWORD;
    if (!password) {
        try {
            password = execFileSync('powershell.exe', [
                '-NoProfile',
                '-Command',
                "[System.Environment]::GetEnvironmentVariable('BOOTSTRAP_ADMIN_PASSWORD', 'User')"
            ], { encoding: 'utf8' }).trim();
        } catch {}
    }
    return { email, password };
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

export function getServiceStatusMap(data) {
    const rawApps = data?.applications?.application;
    const appList = Array.isArray(rawApps) ? rawApps : (rawApps ? [rawApps] : []);
    const statusMap = new Map();

    for (const app of appList) {
        const name = (app?.name || '').toUpperCase();
        const rawInstances = app?.instance;
        const instances = Array.isArray(rawInstances) ? rawInstances : (rawInstances ? [rawInstances] : []);
        const upCount = instances.filter(i => (i?.status || '').toUpperCase() === 'UP').length;
        statusMap.set(name, { total: instances.length, up: upCount });
    }
    return statusMap;
}

export async function waitForEurekaReadiness(
    expectedServices = ['API-GATEWAY', 'AUTH-SERVICE', 'SHIPMENT-SERVICE', 'TRACKING-SERVICE', 'NOTIFICATION-SERVICE'],
    timeoutMs = 60000,
    eurekaUrl = 'http://localhost:8761/eureka/apps'
) {
    console.log('--- Step 0: Service Discovery & Route Readiness Check ---');
    console.log(`Polling Eureka at ${eurekaUrl} for: [${expectedServices.join(', ')}]`);
    const start = Date.now();
    let eurekaReady = false;
    let lastEurekaMissing = [...expectedServices];
    let lastRouteError = 'No routes probed yet';

    while (Date.now() - start < timeoutMs) {
        try {
            if (!eurekaReady) {
                const res = await fetch(eurekaUrl, {
                    headers: { Accept: 'application/json' }
                });
                if (res.ok) {
                    const data = await res.json();
                    const statusMap = getServiceStatusMap(data);

                    const notUp = [];
                    for (const s of expectedServices) {
                        const entry = statusMap.get(s.toUpperCase());
                        if (!entry || entry.up === 0) {
                            notUp.push(`${s} (UP: ${entry ? entry.up : 0})`);
                        }
                    }

                    if (notUp.length === 0) {
                        eurekaReady = true;
                        console.log(`  [OK] All ${expectedServices.length} required services have at least one instance with status 'UP'.`);
                    } else {
                        lastEurekaMissing = notUp;
                    }
                } else {
                    lastEurekaMissing = [`Eureka returned HTTP ${res.status}`];
                }
            }

            if (eurekaReady) {
                // Non-mutating readiness probe to auth-service via Gateway
                const authProbe = await request('/auth/login', {
                    method: 'POST',
                    body: JSON.stringify({ email: 'readiness-probe@swiftdispatch.internal', password: 'NonExistentProbePassword!' })
                });

                // Positive verification: auth-service returned its standard 401 Unauthorized ErrorResponse
                const isAuthReady = authProbe.status === 401 &&
                                    authProbe.data?.error === 'Unauthorized' &&
                                    authProbe.data?.message === 'Invalid email or password';

                if (!isAuthReady) {
                    lastRouteError = `auth-service probe returned status ${authProbe.status} (expected 401 Unauthorized with standard error payload)`;
                }

                // Non-mutating readiness probe to tracking-service via Gateway
                const trackingProbe = await request('/tracking/SD-READINESS-PROBE', { method: 'GET' });
                // tracking-service returns 200 OK with default summary { trackingNumber: 'SD-READINESS-PROBE', status: 'Processing' }
                const isTrackingReady = trackingProbe.status === 200 &&
                                        trackingProbe.data?.trackingNumber === 'SD-READINESS-PROBE' &&
                                        trackingProbe.data?.status === 'Processing';

                if (!isTrackingReady) {
                    lastRouteError = `tracking-service probe returned status ${trackingProbe.status} (expected 200 OK with default summary)`;
                }

                if (isAuthReady && isTrackingReady) {
                    console.log(`  [OK] Gateway routes verified functional (auth-service: 401, tracking-service: 200) after ${Date.now() - start}ms.\n`);
                    return;
                }
            }
        } catch (err) {
            lastRouteError = err?.message || String(err);
        }
        await new Promise(r => setTimeout(r, Math.min(2000, Math.max(100, timeoutMs - (Date.now() - start)))));
    }

    if (!eurekaReady) {
        throw new Error(`Readiness check timed out after ${timeoutMs}ms: The following Eureka services were missing or had no 'UP' instances: [${lastEurekaMissing.join(', ')}].`);
    } else {
        throw new Error(`Readiness check timed out after ${timeoutMs}ms: Gateway routes failed verification. Last route failure: ${lastRouteError}`);
    }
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

    // Authenticate using configured bootstrap admin credentials
    console.log('  [Auth] Authenticating as administrator...');
    const adminCreds = resolveAdminCredentials();
    if (!adminCreds.password) {
        throw new Error('BOOTSTRAP_ADMIN_PASSWORD environment variable is required to authenticate administrator for end-to-end tests.');
    }

    const bootstrapLogin = await request('/auth/login', {
        method: 'POST',
        body: JSON.stringify({
            email: adminCreds.email,
            password: adminCreds.password
        })
    });
    if (!bootstrapLogin.ok) {
        throw new Error(`Bootstrap admin login failed: ${bootstrapLogin.status} ${JSON.stringify(bootstrapLogin.data)}`);
    }
    const bootstrapAdminToken = bootstrapLogin.data.token;
    console.log(`  [OK] Administrator authenticated successfully (${adminCreds.email}).`);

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
        body: JSON.stringify({ courierId: profiles.courierA.id })
    });
    console.log(`  Customer assign attempt: HTTP ${custAssignRes.status} (Expected 403)`);
    if (custAssignRes.status !== 403) {
        throw new Error(`Expected 403 Forbidden for customer assignment attempt, got: ${custAssignRes.status}`);
    }

    const courierAssignRes = await request(`/shipments/${shipment.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ courierId: profiles.courierA.id })
    });
    console.log(`  Courier assign attempt:  HTTP ${courierAssignRes.status} (Expected 403)`);
    if (courierAssignRes.status !== 403) {
        throw new Error(`Expected 403 Forbidden for courier assignment attempt, got: ${courierAssignRes.status}`);
    }

    // 4. Admin assigns shipment to Courier A
    console.log('\n--- Step 4: Admin Assigns Shipment to Courier A ---');
    const adminAssignRes = await request(`/shipments/${shipment.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierA.id })
    });
    if (!adminAssignRes.ok) {
        throw new Error(`Admin assignment failed: ${adminAssignRes.status} ${JSON.stringify(adminAssignRes.data)}`);
    }
    console.log(`  [OK] Assigned successfully: CourierId=${adminAssignRes.data.assignedCourierId}, CourierName="${adminAssignRes.data.assignedCourierName}"`);
    if (adminAssignRes.data.assignedCourierId !== profiles.courierA.id) {
        throw new Error(`AssignedCourierId mismatch: expected ${profiles.courierA.id}, got ${adminAssignRes.data.assignedCourierId}`);
    }

    // 5. Courier B attempts to update Courier A's assigned shipment -> 403 Forbidden
    console.log('\n--- Step 5: Unassigned Courier B Update Attempt (Should Fail) ---');
    const courierBUpdateRes = await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierB}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            status: 'In Transit',
            location: 'Unauthorized Hub',
            latitude: 12.9716,
            longitude: 77.5946
        })
    });
    console.log(`  Courier B update status: HTTP ${courierBUpdateRes.status} (Expected 403)`);
    if (courierBUpdateRes.status !== 403) {
        throw new Error(`Security breach: Courier B updated shipment assigned to Courier A! Status: ${courierBUpdateRes.status}`);
    }

    // 6. Connect real STOMP client to verify WebSocket telemetry broadcast
    console.log('\n--- Step 6: Connect Real STOMP Client via Gateway ---');
    let receivedStompMessage = null;
    let stompError = null;

    const stompClient = new Client({
        brokerURL: WS_URL,
        reconnectDelay: 0,
        debug: (str) => {
            // console.log('[STOMP DEBUG]', str);
        }
    });

    const stompConnectedPromise = new Promise((resolve, reject) => {
        stompClient.onConnect = (frame) => {
            console.log('  [OK] STOMP Client connected to Gateway WebSocket successfully!');
            stompClient.subscribe(`/topic/tracking/${trackingNumber}`, (msg) => {
                try {
                    const parsed = JSON.parse(msg.body);
                    console.log(`  [STOMP BROADCAST RECEIVED] Status="${parsed.status}", Location="${parsed.location}", Coords=(${parsed.latitude}, ${parsed.longitude})`);
                    receivedStompMessage = parsed;
                } catch (e) {
                    stompError = e;
                }
            });
            resolve();
        };
        stompClient.onStompError = (frame) => {
            reject(new Error(`STOMP Error: ${frame.headers['message']} - ${frame.body}`));
        };
        stompClient.onWebSocketError = (err) => {
            reject(new Error(`WebSocket connection error: ${err.message || err}`));
        };
    });

    stompClient.activate();
    await stompConnectedPromise;
    await new Promise(r => setTimeout(r, 500));

    // 7. Authorized Courier A updates location -> HTTP 201 + STOMP broadcast
    console.log('\n--- Step 7: Authorized Courier A Submits Location Update ---');
    const courierAUpdateRes = await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            status: 'In Transit',
            location: 'Bengaluru Logistics Sorting Facility',
            latitude: 12.9716,
            longitude: 77.5946
        })
    });

    if (courierAUpdateRes.status !== 201) {
        throw new Error(`Courier A update failed: ${courierAUpdateRes.status} ${JSON.stringify(courierAUpdateRes.data)}`);
    }
    console.log(`  [OK] Courier A update accepted: HTTP 201 Created`);

    console.log(`  Waiting for STOMP broadcast on /topic/tracking/${trackingNumber}...`);
    const broadcastReceived = await new Promise((resolve) => {
        const timeout = setTimeout(() => resolve(false), 5000);
        const check = setInterval(() => {
            if (receivedStompMessage) {
                clearTimeout(timeout);
                clearInterval(check);
                resolve(true);
            }
        }, 100);
    });

    if (!broadcastReceived) {
        throw new Error('STOMP broadcast was NOT received within 5000ms timeout!');
    }

    console.log('  [OK] STOMP broadcast verified:');
    console.log(`       Tracking Number: ${receivedStompMessage.trackingNumber}`);
    console.log(`       Status:          ${receivedStompMessage.status}`);
    console.log(`       Location:        ${receivedStompMessage.location}`);
    console.log(`       Coordinates:     ${receivedStompMessage.latitude}, ${receivedStompMessage.longitude}`);

    // 8. Privacy Audit: Ensure zero customer PII in broadcast payload
    console.log('\n--- Step 8: Privacy Audit on STOMP Broadcast ---');
    const piiFields = ['senderName', 'receiverName', 'pickupAddress', 'deliveryAddress', 'customerEmail', 'phone'];
    const leakedPii = piiFields.filter(f => receivedStompMessage[f] !== undefined);
    if (leakedPii.length > 0) {
        throw new Error(`Privacy breach! STOMP payload contains customer PII: ${leakedPii.join(', ')}`);
    }
    console.log('  [OK] Zero customer PII found in STOMP broadcast payload.');

    // 9. Verify rejected updates produce zero broadcasts
    console.log('\n--- Step 9: Verify Rejected Updates Produce Zero Broadcasts ---');
    let spuriousMessage = null;
    receivedStompMessage = null; // reset

    await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierB}` }, // unauthorized courier
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            status: 'In Transit',
            location: 'Intruder Phantom Location',
            latitude: 1.0,
            longitude: 1.0
        })
    });

    await new Promise(r => setTimeout(r, 1000));
    if (receivedStompMessage !== null) {
        throw new Error(`Security breach: Rejected Courier B update resulted in STOMP broadcast!`);
    }
    console.log('  [OK] Invariant verified: 0 messages broadcasted for rejected update.');

    // 10. Check public tracking endpoint (unauthenticated)
    console.log('\n--- Step 10: Public Tracking Endpoint (Unauthenticated) ---');
    const publicTrackRes = await request(`/tracking/${trackingNumber}`);
    if (!publicTrackRes.ok) {
        throw new Error(`Public tracking endpoint failed: ${publicTrackRes.status}`);
    }
    console.log(`  [OK] Public tracking status: HTTP ${publicTrackRes.status}`);
    console.log(`       Current Status:   ${publicTrackRes.data.status}`);
    console.log(`       Current Location: ${publicTrackRes.data.currentLocation}`);
    console.log(`       History Count:    ${publicTrackRes.data.history?.length || 0}`);

    const leakedPublicPii = piiFields.filter(f => publicTrackRes.data[f] !== undefined);
    if (leakedPublicPii.length > 0) {
        throw new Error(`Privacy breach! Public tracking contains customer PII: ${leakedPublicPii.join(', ')}`);
    }
    console.log('  [OK] Zero customer PII in public tracking response.');

    // 11. Customer Ownership Restrictions
    console.log('\n--- Step 11: Customer Ownership Restrictions ---');
    const intruderAccess = await request(`/shipments/${shipment.id}`, {
        headers: { Authorization: `Bearer ${tokens.customer2}` }
    });
    console.log(`  Customer 2 access to Customer 1 shipment: HTTP ${intruderAccess.status} (Expected 403)`);
    if (intruderAccess.status !== 403) {
        throw new Error(`Ownership breach: Customer 2 accessed Customer 1 shipment! Status: ${intruderAccess.status}`);
    }

    // 12. Advance Shipment through Complete Lifecycle
    console.log('\n--- Step 12: Courier A Advances Shipment Lifecycle to Delivered ---');
    const statuses = ['In Transit', 'Out for Delivery', 'Delivered'];
    for (const st of statuses) {
        const updateRes = await request(`/shipments/${shipment.id}/status`, {
            method: 'PATCH',
            headers: { Authorization: `Bearer ${tokens.courierA}` },
            body: JSON.stringify({ status: st })
        });
        if (!updateRes.ok) {
            throw new Error(`Status transition to "${st}" failed: ${updateRes.status}`);
        }
        console.log(`  [OK] Status updated to ${st}: "${updateRes.data.status}"`);
    }

    // 13. Verify Delivered is a Terminal State in tracking-service
    console.log('\n--- Step 13: Terminal State Protection in tracking-service ---');
    const postDeliveryUpdate = await request('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({
            trackingNumber: trackingNumber,
            status: 'In Transit', // Attempting to revert terminal status
            location: 'Should be rejected',
            latitude: 12.9716,
            longitude: 77.5946
        })
    });
    console.log(`  Update on Delivered shipment: HTTP ${postDeliveryUpdate.status} (Expected 400)`);
    if (postDeliveryUpdate.status !== 400) {
        throw new Error(`Terminal state invariant violated: update on Delivered shipment accepted with HTTP ${postDeliveryUpdate.status}`);
    }
    console.log('  [OK] Terminal state protection verified: HTTP 400 Bad Request');

    stompClient.deactivate();

    console.log('\n===========================================================');
    console.log('   ALL END-TO-END SMOKE TEST SCENARIOS PASSED (100%)       ');
    console.log('===========================================================');
    console.log(`\nSmoke test summary data: ${JSON.stringify({
        trackingNumber: trackingNumber,
        shipmentId: shipment.id,
        courierAId: profiles.courierA.id,
        eventsCount: 2
    })}`);
}

export { run };

// If run directly from command line, execute run()
const isDirectExecution = process.argv[1] && (
    process.argv[1].endsWith('e2e_smoke_test.mjs') ||
    process.argv[1].endsWith('e2e_smoke_test')
);

if (isDirectExecution) {
    run().catch(err => {
        console.error('\nSMOKE TEST FAILED:', err);
        process.exit(1);
    });
}
