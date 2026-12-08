import test from 'node:test'
import assert from 'node:assert/strict'
import {
  CERTIFLOW_BRANDING_TEXT,
  buildFullEmailHtml,
  createDefaultEmailTemplate,
  detectEmailAndNameColumns,
  resolveVariables,
  validateEmailSyntax
} from '../src/shared/emailUtils'

test('detectEmailAndNameColumns auto-detects common column names', () => {
  const res = detectEmailAndNameColumns(['Timestamp', 'Participant Name', 'Email Address', 'College'])
  assert.equal(res.nameColumn, 'Participant Name')
  assert.equal(res.emailColumn, 'Email Address')
})

test('validateEmailSyntax validates emails accurately', () => {
  assert.equal(validateEmailSyntax('rahul@example.com'), true)
  assert.equal(validateEmailSyntax('invalid-email'), false)
  assert.equal(validateEmailSyntax('missing@domain'), false)
})

test('resolveVariables escapes HTML when requested', () => {
  const out = resolveVariables('Hello {{name}}', { name: '<script>alert(1)</script>' }, true)
  assert.equal(out, 'Hello &lt;script&gt;alert(1)&lt;/script&gt;')
})

test('buildFullEmailHtml includes CertiFlow branding once when enabled and omits when disabled', () => {
  const tpl = createDefaultEmailTemplate()
  const htmlWith = buildFullEmailHtml(tpl, { name: 'Priya', event_name: 'Tech Fest' })
  assert.ok(htmlWith.includes('Priya'))
  assert.ok(htmlWith.includes('Tech Fest'))
  assert.equal(htmlWith.split(CERTIFLOW_BRANDING_TEXT).length - 1, 1)

  const htmlWithout = buildFullEmailHtml({ ...tpl, includeCertiFlowBranding: false }, { name: 'Priya' })
  assert.equal(htmlWithout.includes(CERTIFLOW_BRANDING_TEXT), false)
})
