import type { EmailTemplate } from './types'

export const PREDEFINED_EMAIL_VARIABLES = [
  { key: 'name', label: 'Recipient Name' },
  { key: 'email', label: 'Recipient Email' },
  { key: 'event_name', label: 'Event Name' },
  { key: 'certificate_id', label: 'Certificate ID' },
  { key: 'organization_name', label: 'Organization Name' },
  { key: 'sender_name', label: 'Sender Name' },
  { key: 'department', label: 'Department' },
  { key: 'date', label: 'Date' }
] as const

export const CERTIFLOW_BRANDING_TEXT =
  'Certificate generated and delivered using CertiFlow.'

export function createDefaultEmailTemplate(now = new Date().toISOString()): EmailTemplate {
  return {
    id: `email-tpl-${Date.now()}`,
    name: 'Standard Certificate Delivery',
    subject: 'Certificate of Participation — {{event_name}}',
    bodyHtml: `<p>Dear {{name}},</p>
<p>Congratulations!</p>
<p>Thank you for participating in <strong>{{event_name}}</strong>. We are delighted to share your personalized certificate with you.</p>
<p>Please find your certificate attached to this email.</p>`,
    organizationName: 'Your Organization',
    senderName: 'Event Coordinator',
    signatureHtml: `<p>Best regards,<br/><strong>{{sender_name}}</strong><br/>{{organization_name}}</p>`,
    contactInfo: '',
    footerText: '',
    replyTo: '',
    cc: '',
    bcc: '',
    includeCertiFlowBranding: true,
    createdAt: now,
    updatedAt: now
  }
}

export function escapeHtml(input: string): string {
  return input
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

export function resolveVariables(
  templateStr: string,
  variables: Record<string, string>,
  escapeValues = true
): string {
  return templateStr.replace(/\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g, (_match, rawKey: string) => {
    const val = variables[rawKey] ?? variables[rawKey.toLowerCase()] ?? ''
    return escapeValues ? escapeHtml(val) : val
  })
}

export function extractTemplateVariables(templateStr: string): string[] {
  const found = new Set<string>()
  const regex = /\{\{\s*([a-zA-Z0-9_.-]+)\s*\}\}/g
  let match: RegExpExecArray | null
  while ((match = regex.exec(templateStr)) !== null) {
    found.add(match[1])
  }
  return Array.from(found)
}

export function buildFullEmailHtml(
  template: EmailTemplate,
  variables: Record<string, string>
): string {
  const mergedVars: Record<string, string> = {
    organization_name: template.organizationName || '',
    sender_name: template.senderName || '',
    date: new Date().toLocaleDateString(),
    ...variables
  }

  const resolvedBody = resolveVariables(template.bodyHtml || '', mergedVars, true)
  const resolvedSignature = resolveVariables(template.signatureHtml || '', mergedVars, true)
  const resolvedContact = template.contactInfo
    ? resolveVariables(template.contactInfo, mergedVars, true)
    : ''
  const resolvedFooter = template.footerText
    ? resolveVariables(template.footerText, mergedVars, true)
    : ''

  const logoBlock = template.organizationLogoDataUrl
    ? `<div style="margin-bottom:20px;"><img src="${template.organizationLogoDataUrl}" alt="${escapeHtml(template.organizationName || 'Logo')}" style="max-height:56px;max-width:220px;object-fit:contain;" /></div>`
    : ''

  const contactBlock = resolvedContact
    ? `<div style="margin-top:12px;font-size:12px;color:#64748b;">${resolvedContact}</div>`
    : ''

  const footerBlock = resolvedFooter
    ? `<div style="margin-top:16px;padding-top:12px;border-top:1px solid #e2e8f0;font-size:12px;color:#64748b;">${resolvedFooter}</div>`
    : ''

  const brandingBlock = template.includeCertiFlowBranding
    ? `<div style="margin-top:20px;padding-top:10px;border-top:1px solid #f1f5f9;font-size:11px;color:#94a3b8;font-style:italic;">${CERTIFLOW_BRANDING_TEXT}</div>`
    : ''

  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:24px;background-color:#f8fafc;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#1e293b;line-height:1.6;">
  <div style="max-width:620px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:10px;padding:32px;">
    ${logoBlock}
    <div style="font-size:15px;color:#1e293b;">
      ${resolvedBody}
    </div>
    ${resolvedSignature ? `<div style="margin-top:24px;font-size:14px;color:#334155;">${resolvedSignature}</div>` : ''}
    ${contactBlock}
    ${footerBlock}
    ${brandingBlock}
  </div>
</body>
</html>`
}

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/

export function validateEmailSyntax(email: string): boolean {
  return EMAIL_REGEX.test(email.trim())
}

export function detectEmailAndNameColumns(columns: string[]): {
  nameColumn?: string
  emailColumn?: string
} {
  const lowerMap = columns.map((c) => ({ raw: c, lower: c.trim().toLowerCase() }))
  const emailCol =
    lowerMap.find((c) => c.lower === 'email' || c.lower === 'email address' || c.lower === 'e-mail')
      ?.raw ||
    lowerMap.find((c) => c.lower.includes('email') || c.lower.includes('mail'))?.raw

  const nameCol =
    lowerMap.find(
      (c) =>
        c.lower === 'name' ||
        c.lower === 'full name' ||
        c.lower === 'student name' ||
        c.lower === 'participant name'
    )?.raw || lowerMap.find((c) => c.lower.includes('name'))?.raw

  return { nameColumn: nameCol, emailColumn: emailCol }
}
