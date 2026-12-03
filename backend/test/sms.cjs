const test = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');

// Test TemplateService plain text personalization and SMS segment calculations
const { TemplateService } = require('../dist/emails/utils/template.service.js');

test('SMS: Template personalization and segment calculation', () => {
  const templates = new TemplateService();

  // Test personalization
  const sampleContact = {
    firstName: 'Juan',
    lastName: 'Dela Cruz',
    company: 'Apex Tech',
    position: 'Director',
    phone: '+639171234567',
  };

  const rawMessage = 'Hello {{firstName}} from {{company}}! Your contact is {{phone}}.';
  const personalized = templates.personalizePlainText(rawMessage, sampleContact);

  assert.equal(personalized, 'Hello Juan from Apex Tech! Your contact is +639171234567.');

  // Test GSM-7 segment calculation
  const standardText = 'Short message under 160 characters.';
  const standardSegs = templates.calculateSmsSegments(standardText);
  assert.equal(standardSegs.isUnicode, false);
  assert.equal(standardSegs.segments, 1);
  assert.equal(standardSegs.maxCharsPerSegment, 160);

  // Test GSM-7 multi-segment
  const longText = 'A'.repeat(161);
  const longSegs = templates.calculateSmsSegments(longText);
  assert.equal(longSegs.isUnicode, false);
  assert.equal(longSegs.segments, 2);
  assert.equal(longSegs.maxCharsPerSegment, 153);

  // Test Unicode detection (e.g. Emoji or special characters)
  const unicodeText = 'Hello Juan! 😊 Special promo today.';
  const unicodeSegs = templates.calculateSmsSegments(unicodeText);
  assert.equal(unicodeSegs.isUnicode, true);
  assert.equal(unicodeSegs.maxCharsPerSegment, 70);
});
