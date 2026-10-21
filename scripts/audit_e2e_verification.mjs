import { Client } from '../frontend/node_modules/@stomp/stompjs/esm6/index.js';

const GATEWAY_BASE = 'http://localhost:8080/api';
const WS_URL = 'ws://localhost:8080/ws/tracking';

function uuid() {
    return Math.random().toString(36).substring(2, 10);
}

async function req(path, options = {}) {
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

async function audit() {
    console.log('======================================================================');
    console.log('   SwiftDispatch — Phase D Exhaustive End-to-End Functional Audit     ');
    console.log('======================================================================\n');

    const runId = uuid();
    const results = [];

    function record(name, passed, detail) {
        results.push({ name, passed, detail });
        console.log(`  [${passed ? 'PASS' : 'FAIL'}] ${name}${detail ? ` - ${detail}` : ''}`);
        if (!passed) {
            throw new Error(`Audit check failed: ${name} - ${detail}`);
        }
    }

    // -------------------------------------------------------------------------
    // 1. AUTHENTICATION & IDENTITY AUDIT
    // -------------------------------------------------------------------------
    console.log('--- 1. Authentication, Tokens & Identity ---');

    const testUsers = {
        admin: { name: 'Audit Admin', email: `admin_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'ADMIN' },
        customerA: { name: 'Customer Alice', email: `alice_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'CUSTOMER' },
        customerB: { name: 'Customer Bob', email: `bob_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'CUSTOMER' },
        courierA: { name: 'Courier Alpha', email: `courierA_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'COURIER' },
        courierB: { name: 'Courier Beta', email: `courierB_${runId}@swiftdispatch.test`, password: 'Password123!', role: 'COURIER' }
    };

    const tokens = {};
    const profiles = {};

    for (const [key, user] of Object.entries(testUsers)) {
        const reg = await req('/auth/register', { method: 'POST', body: JSON.stringify(user) });
        record(`Register ${key}`, reg.status === 201 || reg.status === 200, `Status ${reg.status}`);

        const login = await req('/auth/login', { method: 'POST', body: JSON.stringify({ email: user.email, password: user.password }) });
        record(`Login ${key}`, login.ok && !!login.data.token, `Token received, User ID ${login.data.user.id}`);
        tokens[key] = login.data.token;
        profiles[key] = login.data.user;
    }

    // Unauthenticated access
    const noAuth = await req('/shipments');
    record('Missing token rejected with 401', noAuth.status === 401, `Status ${noAuth.status}`);

    // Tampered token access
    const badAuth = await req('/shipments', { headers: { Authorization: 'Bearer thisIsATamperedTokenValue12345' } });
    record('Tampered token rejected with 401', badAuth.status === 401, `Status ${badAuth.status}`);

    // -------------------------------------------------------------------------
    // 2. SHIPMENT BOOKING, OWNERSHIP & CANCELLATION
    // -------------------------------------------------------------------------
    console.log('\n--- 2. Shipment Booking, Ownership Isolation & Cancellation ---');

    // Customer A books Shipment 1
    const create1 = await req('/shipments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.customerA}` },
        body: JSON.stringify({
            senderName: 'Customer Alice',
            pickupAddress: '100 Tech Park, Bengaluru',
            receiverName: 'Recipient Charlie',
            deliveryAddress: '200 Marine Lines, Mumbai',
            weight: 4.2,
            packageDescription: 'Precision Avionics Instrumentation'
        })
    });
    record('Customer A books Shipment 1', create1.status === 201 || create1.status === 200, `Tracking ${create1.data.trackingNumber}`);
    const ship1 = create1.data;

    // Customer A books Shipment 2 (for cancellation test)
    const create2 = await req('/shipments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.customerA}` },
        body: JSON.stringify({
            senderName: 'Customer Alice',
            pickupAddress: '100 Tech Park, Bengaluru',
            receiverName: 'Recipient Dave',
            deliveryAddress: '300 Brigade Rd, Bengaluru',
            weight: 1.0,
            packageDescription: 'Disposable Sample'
        })
    });
    record('Customer A books Shipment 2', create2.status === 201 || create2.status === 200, `Tracking ${create2.data.trackingNumber}`);
    const ship2 = create2.data;

    // Customer A list
    const listA = await req('/shipments', { headers: { Authorization: `Bearer ${tokens.customerA}` } });
    const hasShip1 = listA.data.some(s => s.id === ship1.id);
    record('Customer A lists own shipments', listA.ok && hasShip1, `Found ${listA.data.length} shipments`);

    // Customer B list
    const listB = await req('/shipments', { headers: { Authorization: `Bearer ${tokens.customerB}` } });
    const bHasShip1 = listB.data.some(s => s.id === ship1.id);
    record('Customer B cannot see Customer A shipments in list', listB.ok && !bHasShip1, `Count=${listB.data.length}`);

    // Customer B access Customer A shipment details
    const getAlien = await req(`/shipments/${ship1.id}`, { headers: { Authorization: `Bearer ${tokens.customerB}` } });
    record('Customer B cannot view Customer A shipment details (403)', getAlien.status === 403, `Status ${getAlien.status}`);

    // Customer A cancels Shipment 2 while in Processing
    const cancelShip2 = await req(`/shipments/${ship2.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.customerA}` },
        body: JSON.stringify({ status: 'Cancelled' })
    });
    record('Customer A cancels own shipment while Processing', cancelShip2.ok && cancelShip2.data.status === 'Cancelled', `Status ${cancelShip2.data.status}`);

    // Customer A cannot make operational transition (403)
    const custOpTrans = await req(`/shipments/${ship2.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.customerA}` },
        body: JSON.stringify({ status: 'In Transit' })
    });
    record('Customer attempting operational transition rejected with 403', custOpTrans.status === 403, `Status ${custOpTrans.status}`);

    // Courier A cannot re-transition Cancelled shipment (400)
    const courierTransCancel = await req(`/shipments/${ship2.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'In Transit' })
    });
    record('Courier transition on Cancelled shipment rejected with 400', courierTransCancel.status === 400, `Status ${courierTransCancel.status}`);

    // -------------------------------------------------------------------------
    // 3. COURIER ASSIGNMENT, REASSIGNMENT & UNASSIGNMENT (RBAC)
    // -------------------------------------------------------------------------
    console.log('\n--- 3. Courier Assignment, Reassignment & Unassignment ---');

    // Customer attempts assignment
    const custAssign = await req(`/shipments/${ship1.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.customerA}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    record('Customer assignment attempt rejected with 403', custAssign.status === 403, `Status ${custAssign.status}`);

    // Courier attempts assignment
    const courierAssign = await req(`/shipments/${ship1.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    record('Courier assignment attempt rejected with 403', courierAssign.status === 403, `Status ${courierAssign.status}`);

    // Admin assigns Shipment 1 to Courier A
    const assignA = await req(`/shipments/by-tracking/${ship1.trackingNumber}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    record('Admin assigns Shipment 1 to Courier A', assignA.ok && assignA.data.assignedCourierId === profiles.courierA.id, `Assigned ID ${assignA.data.assignedCourierId}`);

    // Courier A queries assigned shipments
    const courierAList = await req('/shipments', { headers: { Authorization: `Bearer ${tokens.courierA}` } });
    const cAHasShip1 = courierAList.data.some(s => s.id === ship1.id);
    record('Courier A sees assigned Shipment 1', courierAList.ok && cAHasShip1, `Assigned list count: ${courierAList.data.length}`);

    // Courier B queries assigned shipments (should not see Shipment 1)
    const courierBList = await req('/shipments', { headers: { Authorization: `Bearer ${tokens.courierB}` } });
    const cBHasShip1 = courierBList.data.some(s => s.id === ship1.id);
    record('Courier B does not see Shipment 1', courierBList.ok && !cBHasShip1, `Assigned list count: ${courierBList.data.length}`);

    // Admin reassigns Shipment 1 to Courier B
    const reassignB = await req(`/shipments/by-tracking/${ship1.trackingNumber}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierB.id, courierName: profiles.courierB.name })
    });
    record('Admin reassigns Shipment 1 to Courier B', reassignB.ok && reassignB.data.assignedCourierId === profiles.courierB.id, `New Assigned ID ${reassignB.data.assignedCourierId}`);

    // Admin reassigns Shipment 1 back to Courier A
    const reassignBack = await req(`/shipments/by-tracking/${ship1.trackingNumber}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    record('Admin reassigns Shipment 1 back to Courier A', reassignBack.ok && reassignBack.data.assignedCourierId === profiles.courierA.id, `Restored Assigned ID ${reassignBack.data.assignedCourierId}`);

    // Admin unassigns Shipment 1
    const unassign = await req(`/shipments/${ship1.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: null })
    });
    record('Admin unassigns courier from Shipment 1', unassign.ok && unassign.data.assignedCourierId === null, 'AssignedCourierId is now null');

    // Admin re-assigns Courier A for subsequent telemetry testing
    const reassignFinal = await req(`/shipments/${ship1.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierA.id, courierName: profiles.courierA.name })
    });
    record('Admin re-assigns Courier A for telemetry flow', reassignFinal.ok && reassignFinal.data.assignedCourierId === profiles.courierA.id, `Courier A ID ${profiles.courierA.id}`);

    // -------------------------------------------------------------------------
    // 4. TELEMETRY AUTHORIZATION, WEBSOCKET STOMP & PRIVACY
    // -------------------------------------------------------------------------
    console.log('\n--- 4. Telemetry Ingress, Real-Time STOMP & Privacy ---');

    // Unassigned Courier B tries to post tracking checkpoint
    const badTrackUpdate = await req('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierB}` },
        body: JSON.stringify({
            trackingNumber: ship1.trackingNumber,
            latitude: 12.9716,
            longitude: 77.5946,
            location: 'Unauthorized Courier B Ingress',
            status: 'In Transit'
        })
    });
    record('Unassigned Courier B tracking update rejected with 403', badTrackUpdate.status === 403, `Status ${badTrackUpdate.status}`);

    // Connect real STOMP client via Gateway
    const stompMessages = [];
    const stompClient = new Client({
        brokerURL: WS_URL,
        reconnectDelay: 0
    });

    const connectedPromise = new Promise((resolve, reject) => {
        stompClient.onConnect = () => {
            stompClient.subscribe(`/topic/tracking/${ship1.trackingNumber}`, (msg) => {
                const parsed = JSON.parse(msg.body);
                stompMessages.push(parsed);
            });
            resolve();
        };
        stompClient.onStompError = (f) => reject(new Error(f.headers['message']));
        stompClient.onWebSocketError = () => reject(new Error('WebSocket connection error'));
    });

    stompClient.activate();
    await connectedPromise;
    await new Promise(r => setTimeout(r, 400));
    record('STOMP client connected and subscribed via Gateway', true, `Topic /topic/tracking/${ship1.trackingNumber}`);

    // Authorized Courier A posts tracking update
    const goodTrackUpdate = await req('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({
            trackingNumber: ship1.trackingNumber,
            latitude: 12.9716,
            longitude: 77.5946,
            location: 'Bengaluru Sort Facility #1',
            status: 'In Transit'
        })
    });
    record('Authorized Courier A tracking update accepted (201)', goodTrackUpdate.status === 201, `Status ${goodTrackUpdate.status}`);

    // Wait for STOMP broadcast
    const startWait = Date.now();
    while (stompMessages.length === 0 && Date.now() - startWait < 5000) {
        await new Promise(r => setTimeout(r, 100));
    }
    record('STOMP subscriber receives live broadcast', stompMessages.length > 0, `Messages received: ${stompMessages.length}`);

    // Verify privacy (zero customer PII in broadcast)
    const piiKeys = ['senderName', 'receiverName', 'senderPhone', 'receiverPhone', 'pickupAddress', 'deliveryAddress', 'email'];
    const broadcastMsg = stompMessages[0] || {};
    let foundPii = false;
    for (const k of piiKeys) {
        if (broadcastMsg[k] !== undefined) foundPii = true;
    }
    record('Zero customer PII in STOMP broadcast', !foundPii, `Inspected keys: ${piiKeys.join(', ')}`);

    // Invariant: rejected update emits 0 broadcasts
    const countBefore = stompMessages.length;
    await req('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierB}` },
        body: JSON.stringify({
            trackingNumber: ship1.trackingNumber,
            latitude: 12.9999,
            longitude: 77.9999,
            location: 'Fake Ingress',
            status: 'Out for Delivery'
        })
    });
    await new Promise(r => setTimeout(r, 1500));
    record('Rejected update emits 0 WebSocket broadcasts', stompMessages.length === countBefore, `Broadcast count remained ${countBefore}`);

    // Public tracking query
    const publicQuery = await req(`/tracking/${ship1.trackingNumber}`);
    record('Public tracking endpoint returns HTTP 200 without auth', publicQuery.status === 200, `Status ${publicQuery.data.status}`);
    let publicFoundPii = false;
    for (const k of piiKeys) {
        if (publicQuery.data[k] !== undefined) publicFoundPii = true;
    }
    record('Zero customer PII in public tracking response', !publicFoundPii, `History items: ${publicQuery.data.history.length}`);

    // -------------------------------------------------------------------------
    // 5. SHIPMENT LIFECYCLE & TERMINAL STATE PROTECTION
    // -------------------------------------------------------------------------
    console.log('\n--- 5. Lifecycle State Transitions & Terminal Protection ---');

    // Courier A advances status through valid transitions
    // Processing -> In Transit
    const t1 = await req(`/shipments/${ship1.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'In Transit' })
    });
    record('Transition Processing -> In Transit', t1.ok && t1.data.status === 'In Transit', `Status ${t1.data.status}`);

    // In Transit -> Out for Delivery
    const t2 = await req(`/shipments/${ship1.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'Out for Delivery' })
    });
    record('Transition In Transit -> Out for Delivery', t2.ok && t2.data.status === 'Out for Delivery', `Status ${t2.data.status}`);

    // Out for Delivery -> Delivered
    const t3 = await req(`/shipments/${ship1.id}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({ status: 'Delivered' })
    });
    record('Transition Out for Delivery -> Delivered', t3.ok && t3.data.status === 'Delivered', `Status ${t3.data.status}`);

    // Post-delivery assignment rejected
    const postDelivAssign = await req(`/shipments/${ship1.id}/assign`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({ courierId: profiles.courierB.id, courierName: profiles.courierB.name })
    });
    record('Assignment on Delivered shipment rejected with 400', postDelivAssign.status === 400, `Status ${postDelivAssign.status}`);

    // Post-delivery tracking update rejected
    const postDelivTrack = await req('/tracking/update', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.courierA}` },
        body: JSON.stringify({
            trackingNumber: ship1.trackingNumber,
            latitude: 18.9220,
            longitude: 72.8347,
            location: 'After-Delivery Attempt',
            status: 'Delivered'
        })
    });
    record('Tracking update on Delivered shipment rejected with 400', postDelivTrack.status === 400, `Status ${postDelivTrack.status}`);

    // -------------------------------------------------------------------------
    // 6. NOTIFICATION SERVICE AUDIT
    // -------------------------------------------------------------------------
    console.log('\n--- 6. Notification Service Audit ---');

    // Create a notification for Customer A
    const createNotif = await req('/notifications', {
        method: 'POST',
        headers: { Authorization: `Bearer ${tokens.admin}` },
        body: JSON.stringify({
            userId: profiles.customerA.id,
            title: 'Shipment Dispatched',
            message: `Shipment ${ship1.trackingNumber} is on the way!`,
            type: 'tracking',
            trackingNumber: ship1.trackingNumber
        })
    });
    record('Create notification for Customer A (201)', createNotif.status === 201 || createNotif.status === 200, `Notification ID ${createNotif.data.id}`);
    const notifId = createNotif.data.id;

    // Query notifications for Customer A
    const notifs = await req('/notifications', { headers: { Authorization: `Bearer ${tokens.customerA}` } });
    const hasCreatedNotif = Array.isArray(notifs.data) && notifs.data.some(n => n.id === notifId);
    record('List notifications for Customer A', notifs.ok && hasCreatedNotif, `Found ${notifs.data.length} notifications`);

    // Mark single notification as read
    const markSingle = await req(`/notifications/${notifId}/read`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.customerA}` }
    });
    record('Mark single notification as read', markSingle.ok && markSingle.data.read === true, `Response: ${JSON.stringify(markSingle.data)}`);

    // Mark all as read
    const markAll = await req('/notifications/read-all', {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${tokens.customerA}` }
    });
    record('Mark all notifications as read', markAll.ok, `UpdatedCount=${markAll.data.updatedCount}`);

    stompClient.deactivate();

    console.log('\n======================================================================');
    console.log(`   ALL ${results.length} FUNCTIONAL AUDIT SCENARIOS PASSED (100%)       `);
    console.log('======================================================================\n');

    return {
        totalChecks: results.length,
        shipment1Tracking: ship1.trackingNumber,
        shipment1Id: ship1.id
    };
}

audit()
    .then((r) => {
        console.log('Audit Summary JSON:', JSON.stringify(r));
        process.exit(0);
    })
    .catch((err) => {
        console.error('\nAUDIT FAILED:', err);
        process.exit(1);
    });
