import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import serviceCheckout from '../netlify/functions/service-checkout.mjs';
import support from '../netlify/functions/support.mjs';

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');
const templates = JSON.parse(read('config/reset-communication-templates.json'));
const routing = JSON.parse(read('config/reset-smart-response.json'));
const payments = JSON.parse(read('config/reset-payment-buckets.json'));
const studio = read('site/studio-upgrade.js');
const discordCommands = read('rms-discord-bridge/src/commands.js');
const discordInteractions = read('rms-discord-bridge/api/interactions.js');
const discordEnvExample = read('rms-discord-bridge/.env.example');
const discordRegistration = read('rms-discord-bridge/src/register-commands.js');

const EXPECTED_PAYMENT_LINKS = {
  studio_services: 'https://book.stripe.com/8x23cw82kaoO6zufiJgrS01',
  event_services: 'https://book.stripe.com/4gM9AUgyQdB08HC3A1grS02'
};

test('RESET communication pack contains every governed lifecycle template', () => {
  const required = ['intro', 'welcome', 'purchase_confirmation', 'renewal_notice', 'failed_payment', 'inquiry_acknowledgment', 'support_acknowledgment', 'event_confirmation'];
  assert.deepEqual(Object.keys(templates.templates), required);
  assert.equal(templates.provider, 'Zoho');
  assert.equal(templates.status, 'prepared_not_activated');
  for (const template of Object.values(templates.templates)) {
    assert.ok(template.subject.length > 5);
    assert.ok(template.body.length > 40);
  }
});

test('RESET smart routing is fail-closed for sensitive and financial inquiries', () => {
  const byIntent = Object.fromEntries(routing.automation_rules.map((rule) => [rule.intent, rule]));
  assert.equal(byIntent.payment_support.auto_reply, 'acknowledgment_only');
  assert.equal(byIntent.rights_or_licensing.auto_reply, 'no_substantive_advice');
  assert.equal(byIntent.credential_or_card_data.auto_reply, 'redact_and_warn');
  assert.match(routing.provider_boundary, /Zoho/);
  assert.match(routing.provider_boundary, /CreatorHub/);
});

test('RESET preserves both deposit objects, holds event checkout, and retires voluntary support', () => {
  assert.equal(payments.status, 'active_verified');
  const buckets = payments.buckets;
  assert.equal(buckets.community_support.status, 'retired');
  assert.equal(buckets.community_support.checkout_url, null);
  assert.equal(buckets.community_support.discord_access_entitlement, false);
  assert.equal(buckets.community_support.tax_deductible_claim, false);
  for (const [key, url] of Object.entries(EXPECTED_PAYMENT_LINKS)) {
    assert.equal(buckets[key].status, key === 'event_services' ? 'held_inquiry_only' : 'active_verified');
    assert.equal(buckets[key].discord_access_entitlement, false);
    assert.equal(buckets[key].checkout_url, url);
    assert.match(url, /^https:\/\/book\.stripe\.com\//);
  }
  assert.match(studio, /href="\/booking\.html#studio"/);
  assert.doesNotMatch(read('site/index.html'), /href="(?:#support|\/support)"|support_checkout_started/);
  assert.doesNotMatch(read('site/bridge.js'), /href="\/#support"/);
});

test('RESET routes Studio only; event hold denies redirects; rejects POST and returns 410 for old support', async () => {
  for (const method of ['GET', 'HEAD']) {
    const retired = await support(new Request('https://resetinnercircle.com/support', { method }));
    assert.equal(retired.status, 410);
    assert.equal(retired.headers.get('location'), null);
    assert.equal(retired.headers.get('cache-control'), 'no-store');
  }
  for (const [bucket, expected] of [['studio', EXPECTED_PAYMENT_LINKS.studio_services], ['events', EXPECTED_PAYMENT_LINKS.event_services]]) {
    for (const method of ['GET','HEAD']) {
      for (const query of ['', '?bucket=studio', '?bucket=events']) {
        const response = await serviceCheckout(new Request(`https://resetinnercircle.com/checkout/${bucket}${query}`, {method}));
        assert.equal(response.status, bucket === 'events' ? 503 : 302);
        assert.equal(response.headers.get('location'), bucket === 'events' ? null : expected);
        if (bucket === 'events' && method === 'GET') assert.match(await response.text(), /Online event deposits are currently paused/);
        assert.equal(response.headers.get('cache-control'), 'no-store');
      }
    }
  }
  for (const handler of [serviceCheckout, support]) {
    const response = await handler(new Request('https://resetinnercircle.com/checkout/studio', {method:'POST'}));
    assert.equal(response.status, 405);
  }
  const unknown = await serviceCheckout(new Request('https://resetinnercircle.com/checkout/unknown?bucket=__proto__'));
  assert.equal(unknown.status, 503);
});

test('RMS Discord bridge is guild-bound and routes customers through canonical domains', () => {
  assert.match(discordInteractions, /interaction\.guild_id !== guildId/);
  assert.match(discordInteractions, /DISCORD_GUILD_ID is not configured/);
  assert.ok(discordInteractions.indexOf('verifyKey') < discordInteractions.indexOf('interaction.guild_id !== guildId'));
  assert.match(discordCommands, /https:\/\/creators\.rmsglobalpublishing\.com\//);
  assert.match(discordCommands, /randomUUID\(\)/);
  assert.doesNotMatch(discordEnvExample, /rms-creator-portal\.vercel\.app/);
  assert.ok(discordRegistration.indexOf('rest.get(route)') < discordRegistration.indexOf('rest.put('));
  assert.match(discordRegistration, /already current; no Discord write needed/);
});

// Preserve the evidence/authority boundary discovered during community alignment.
test('community bots remain capabilities beneath whole-ecosystem authority', () => {
  const carl = JSON.parse(read('config/carl-premium-automation.json'));
  const discord = JSON.parse(read('config/rms-discord-integration.json'));
  for (const config of [carl, discord]) {
    assert.equal(config.ecosystem_alignment.company_control_plane, 'RMS Command Core v3.1');
    assert.equal(config.ecosystem_alignment.provider_authority, 'CAPABILITY_ONLY');
    assert.equal(config.ecosystem_alignment.new_paid_dependency, false);
    assert.equal(config.ecosystem_alignment.new_scheduler, false);
    assert.equal(config.ecosystem_alignment.recognition_is_entitlement, false);
    assert.equal(config.ecosystem_alignment.recognition_is_mastery, false);
  }
  assert.equal(carl.tatsu_control.native_bot_control_verified, false);
  assert.equal(discord.discord.tatsu_integration.native_bot_control_verified, false);
  assert.equal(carl.standard_features_to_harden.greetings.live_state.creatorhub, 'https://creators.rmsglobalpublishing.com/start');
  assert.equal(carl.tatsu_control.live_state.automatic_role_mapping_count, 0);
  assert.equal(carl.tatsu_control.live_state.self_role_mapping_count, 0);
  if (carl.tatsu_control.live_state.recognition_runtime_certified) {
    assert.ok(carl.tatsu_control.recognition_evidence?.source);
    assert.ok(carl.tatsu_control.recognition_evidence?.verified_at);
  } else {
    assert.match(carl.tatsu_control.status, /NOT_CERTIFIED/);
  }
  assert.equal(carl.tatsu_control.live_state.historical_balances_preserved, true);
  assert.equal(carl.tatsu_control.live_state.historical_voucher_records_preserved, true);
  const counts = ['points_blocked_text_channels', 'score_blocked_text_channels', 'global_xp_credits_blocked_text_channels'].map(key => carl.tatsu_control.live_state[key]);
  assert.ok(counts.every(n => Number.isInteger(n) && n > 0));
  assert.ok(counts.every(n => n === counts[0]));
  assert.equal(carl.tatsu_control.live_state.new_channel_coverage_requires_recheck, true);
  const loggingConfig = carl.standard_features_to_harden.logging;
  assert.equal(loggingConfig.privacy_policy, 'REQUIRE_PRIVATE_STAFF_DESTINATIONS');
  const logging = loggingConfig.live_state;
  if (loggingConfig.private_only === true) {
    assert.equal(logging.privacy_verification, 'VERIFIED_DISCORD_PERMISSIONS');
    assert.ok(logging.privacy_evidence?.source);
    assert.ok(logging.privacy_evidence?.verified_at);
  } else {
    assert.equal(loggingConfig.private_only, null);
  }
  if (logging.privacy_gap === false) {
    assert.equal(logging.privacy_verification, 'VERIFIED_DISCORD_PERMISSIONS');
    assert.ok(logging.privacy_evidence?.source);
    assert.ok(logging.privacy_evidence?.verified_at);
  } else {
    assert.equal(logging.privacy_gap, null);
    assert.ok(carl.live_audit.standard_gap.length > 0);
  }
});
