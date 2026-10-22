// scripts/test_readiness.mjs
// Test suite for Service Discovery, Instance Status, and Route Readiness Probes
import assert from 'assert';
import { getServiceStatusMap, waitForEurekaReadiness } from './e2e_smoke_test.mjs';

async function runReadinessTests() {
    console.log('===========================================================');
    console.log('   SwiftDispatch — Service Readiness Unit & Failure Tests  ');
    console.log('===========================================================\n');

    let passed = 0;
    let failed = 0;

    function test(name, fn) {
        try {
            fn();
            console.log(`  [PASS] ${name}`);
            passed++;
        } catch (err) {
            console.error(`  [FAIL] ${name}:`, err.message);
            failed++;
        }
    }

    async function asyncTest(name, fn) {
        try {
            await fn();
            console.log(`  [PASS] ${name}`);
            passed++;
        } catch (err) {
            console.error(`  [FAIL] ${name}:`, err.message);
            failed++;
        }
    }

    // 1. Status Map Parsing Tests
    test('getServiceStatusMap correctly parses empty or missing data', () => {
        const map1 = getServiceStatusMap(null);
        assert.strictEqual(map1.size, 0);

        const map2 = getServiceStatusMap({});
        assert.strictEqual(map2.size, 0);

        const map3 = getServiceStatusMap({ applications: {} });
        assert.strictEqual(map3.size, 0);
    });

    test('getServiceStatusMap counts UP vs non-UP instances for single and array instances', () => {
        const mockEureka = {
            applications: {
                application: [
                    {
                        name: 'AUTH-SERVICE',
                        instance: [
                            { instanceId: 'auth-1', status: 'UP' },
                            { instanceId: 'auth-2', status: 'DOWN' }
                        ]
                    },
                    {
                        name: 'SHIPMENT-SERVICE',
                        instance: { instanceId: 'ship-1', status: 'UP' } // Single object, not array
                    },
                    {
                        name: 'TRACKING-SERVICE',
                        instance: { instanceId: 'track-1', status: 'STARTING' } // Not UP
                    }
                ]
            }
        };

        const map = getServiceStatusMap(mockEureka);
        assert.strictEqual(map.get('AUTH-SERVICE').total, 2);
        assert.strictEqual(map.get('AUTH-SERVICE').up, 1);

        assert.strictEqual(map.get('SHIPMENT-SERVICE').total, 1);
        assert.strictEqual(map.get('SHIPMENT-SERVICE').up, 1);

        assert.strictEqual(map.get('TRACKING-SERVICE').total, 1);
        assert.strictEqual(map.get('TRACKING-SERVICE').up, 0);

        assert.strictEqual(map.get('NON-EXISTENT'), undefined);
    });

    // 2. Failure Handling Tests for waitForEurekaReadiness
    await asyncTest('waitForEurekaReadiness rejects with actionable error when expected service is missing', async () => {
        const startTime = Date.now();
        let errorCaught = null;
        try {
            // Point to a non-existent port with small 500ms timeout
            await waitForEurekaReadiness(
                ['MISSING-CORE-SERVICE'],
                600,
                'http://127.0.0.1:59999/eureka/apps'
            );
        } catch (err) {
            errorCaught = err;
        }

        assert(errorCaught !== null, 'Expected waitForEurekaReadiness to reject');
        assert(
            errorCaught.message.includes('Readiness check timed out'),
            `Unexpected error message: ${errorCaught.message}`
        );
        assert(
            errorCaught.message.includes('MISSING-CORE-SERVICE'),
            `Expected missing service name in error message: ${errorCaught.message}`
        );
        assert(Date.now() - startTime >= 500, 'Expected bounded wait duration');
    });

    console.log(`\nReadiness test results: ${passed} passed, ${failed} failed.`);
    if (failed > 0) {
        process.exit(1);
    }
}

runReadinessTests().catch(err => {
    console.error('Test harness error:', err);
    process.exit(1);
});
