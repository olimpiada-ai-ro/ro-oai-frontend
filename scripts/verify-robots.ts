/**
 * Robots.txt Verification Script
 *
 * Verifies that the robots.txt configuration is working correctly
 */

import {
    generateRobotsConfig,
    isPathDisallowed,
    getRobotsMetaTag,
    formatRobotsTxt,
    validateRobotsConfig,
} from '../lib/seo/robots';

console.debug('🤖 Robots.txt Configuration Verification\n');
console.debug('='.repeat(60));

// ============================================================================
// Test 1: Generate Configuration
// ============================================================================

console.log('\n📋 Test 1: Generate Robots Configuration');
console.log('-'.repeat(60));

try {
    const config = generateRobotsConfig();
    console.log('✅ Configuration generated successfully');
    console.log(`   - Rules: ${config.rules.length}`);
    console.log(`   - Sitemaps: ${config.sitemap.length}`);
    console.log(`   - Host: ${config.host || 'Not set'}`);
} catch (error) {
    console.error('❌ Failed to generate configuration:', error);
    process.exit(1);
}

// ============================================================================
// Test 2: Validate Configuration
// ============================================================================

console.log('\n✅ Test 2: Validate Configuration');
console.log('-'.repeat(60));

try {
    const config = generateRobotsConfig();
    validateRobotsConfig(config);
    console.log('✅ Configuration is valid');
} catch (error) {
    console.error('❌ Configuration validation failed:', error);
    process.exit(1);
}

// ============================================================================
// Test 3: Check Path Disallow Rules
// ============================================================================

console.log('\n🚫 Test 3: Path Disallow Rules');
console.log('-'.repeat(60));

// Public sign-in and settings pages must be crawlable to expose their noindex.
const testPaths = [
    { path: '/', blocked: false },
    { path: '/problems', blocked: false },
    { path: '/api/auth/signin', blocked: true },
    { path: '/ro/settings', blocked: false },
    { path: '/ro/profile/confirm', blocked: false },
    { path: '/problems?page=2', blocked: true },
    { path: '/ro/login?callbackUrl=/ro/competitions/12', blocked: false },
    { path: '/en/login?callbackUrl=%2Fen%2Fsettings', blocked: true },
    { path: '/pl/institutions?countryCode=RO&countyId=15', blocked: false },
    { path: '/ro/problems?page=1&size=20&tag=metric-f1', blocked: false },
    { path: '/ro/problems?search=python', blocked: true },
];

let pathTestsPassed = 0;
for (const test of testPaths) {
    const isDisallowed = isPathDisallowed(test.path);
    const expectedDisallowed = test.blocked;
    const passed = isDisallowed === expectedDisallowed;

    if (passed) {
        console.log(`✅ ${test.path}: ${isDisallowed ? 'Disallowed' : 'Allowed'} (as expected)`);
        pathTestsPassed++;
    } else {
        console.log(
            `❌ ${test.path}: ${isDisallowed ? 'Disallowed' : 'Allowed'} (expected ${expectedDisallowed ? 'Disallowed' : 'Allowed'})`,
        );
    }
}

console.log(`\n   Passed: ${pathTestsPassed}/${testPaths.length}`);

// ============================================================================
// Test 4: Robots Meta Tags
// ============================================================================

console.log('\n🏷️  Test 4: Robots Meta Tags');
console.log('-'.repeat(60));

const metaTagTests = [
    { path: '/', description: 'Homepage' },
    { path: '/problems', description: 'Problems page' },
    { path: '/api/auth/signin', description: 'API route' },
    { path: '/settings', description: 'Settings page' },
];

for (const test of metaTagTests) {
    const metaTag = getRobotsMetaTag(test.path);
    console.log(
        `   ${test.description} (${test.path}): ${metaTag || 'Check page metadata for indexing policy'}`,
    );
}

// ============================================================================
// Test 5: Format Robots.txt
// ============================================================================

console.log('\n📄 Test 5: Format Robots.txt Content');
console.log('-'.repeat(60));

try {
    const config = generateRobotsConfig();
    const formatted = formatRobotsTxt(config);

    console.log('✅ Robots.txt formatted successfully');
    console.log(`Generated ${Buffer.byteLength(formatted)} bytes`);
} catch (error) {
    console.error('❌ Failed to format robots.txt:', error);
    process.exit(1);
}

// ============================================================================
// Test 6: User Agent Rules
// ============================================================================

console.log('\n🕷️  Test 6: User Agent Rules');
console.log('-'.repeat(60));

const config = generateRobotsConfig();
for (const rule of config.rules) {
    console.log(`\n   User-agent: ${[rule.userAgent].flat().join(', ')}`);
    if (rule.allow) {
        console.log(`   - Allow rules: ${rule.allow.length}`);
    }
    if (rule.disallow) {
        console.log(`   - Disallow rules: ${rule.disallow.length}`);
    }
    if (rule.crawlDelay) {
        console.log(`   - Crawl-delay: ${rule.crawlDelay}`);
    }
}

// ============================================================================
// Summary
// ============================================================================

console.log('\n' + '='.repeat(60));
if (pathTestsPassed !== testPaths.length) process.exit(1);
console.log('✅ All robots.txt verification tests completed successfully!');
console.log('='.repeat(60));
