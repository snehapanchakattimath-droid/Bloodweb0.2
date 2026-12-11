import { env } from '../config/env.js';
import { SmsLog } from '../models/SmsLog.js';

/**
 * Sends an SMS via Twilio REST API when credentials are configured,
 * otherwise logs a simulated queued SMS in MongoDB for auditability.
 */
export async function sendSms({
  to,
  body,
  recipientUserId = undefined,
  recipientRole = 'patient',
  relatedRequestId = undefined,
  sentByUserId = undefined,
}) {
  const cleanPhone = String(to || '').trim();
  const cleanBody = String(body || '').trim().slice(0, 500);
  if (!cleanPhone || !cleanBody) return null;

  const hasTwilio = Boolean(env.twilioAccountSid && env.twilioAuthToken && env.twilioFromNumber);

  if (!hasTwilio) {
    return SmsLog.create({
      recipientUserId,
      recipientRole,
      phoneNumber: cleanPhone,
      message: cleanBody,
      relatedRequestId,
      sentByUserId,
      provider: 'simulated',
      status: 'queued',
    });
  }

  try {
    const auth = Buffer.from(`${env.twilioAccountSid}:${env.twilioAuthToken}`).toString('base64');
    const params = new URLSearchParams({
      To: cleanPhone,
      From: env.twilioFromNumber,
      Body: cleanBody,
    });

    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${env.twilioAccountSid}/Messages.json`,
      {
        method: 'POST',
        headers: {
          Authorization: `Basic ${auth}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: params.toString(),
      }
    );

    const data = await response.json();
    if (!response.ok) {
      return SmsLog.create({
        recipientUserId,
        recipientRole,
        phoneNumber: cleanPhone,
        message: cleanBody,
        relatedRequestId,
        sentByUserId,
        provider: 'twilio',
        status: 'failed',
        errorMessage: data?.message || `Twilio HTTP ${response.status}`,
      });
    }

    return SmsLog.create({
      recipientUserId,
      recipientRole,
      phoneNumber: cleanPhone,
      message: cleanBody,
      relatedRequestId,
      sentByUserId,
      provider: 'twilio',
      status: 'sent',
      providerSid: data.sid,
    });
  } catch (err) {
    return SmsLog.create({
      recipientUserId,
      recipientRole,
      phoneNumber: cleanPhone,
      message: cleanBody,
      relatedRequestId,
      sentByUserId,
      provider: 'twilio',
      status: 'failed',
      errorMessage: err.message,
    });
  }
}
