const nodemailer = require('nodemailer');

// In-memory set to prevent sending duplicate alert emails repeatedly (reset every 24 hours)
const sentAlertsCache = new Map();

// Helper to configure transport
const getTransporter = () => {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!user || !pass) {
    return null; // SMTP not configured
  }

  return nodemailer.createTransport({
    host: host || 'smtp.gmail.com',
    port: parseInt(process.env.SMTP_PORT || '587', 10),
    secure: process.env.SMTP_SECURE === 'true',
    auth: {
      user,
      pass
    }
  });
};

/**
 * Send attendance shortage alert email to student
 */
const sendShortageEmail = async ({ studentEmail, studentName, subjectName, subjectCode, currentPct, minPct }) => {
  const cacheKey = `${studentEmail}_${subjectCode}_shortage`;
  const lastSent = sentAlertsCache.get(cacheKey);

  // If sent within last 24 hours, skip duplicate email
  if (lastSent && Date.now() - lastSent < 24 * 60 * 60 * 1000) {
    return { skipped: true, reason: 'Duplicate alert already sent in the last 24 hours' };
  }

  const transporter = getTransporter();

  const emailSubject = `⚠️ Attendance Shortage Warning: ${subjectName} (${subjectCode})`;
  const emailHtml = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
      <div style="text-align: center; margin-bottom: 20px;">
        <h2 style="color: #4f46e5; margin: 0;">SmartAttend</h2>
        <p style="color: #64748b; font-size: 14px;">Academic Attendance Warning Notice</p>
      </div>
      <p>Dear <strong>${studentName}</strong>,</p>
      <p>This is an automated notification regarding your attendance in <strong>${subjectName} (${subjectCode})</strong>.</p>
      
      <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 20px 0; border-radius: 4px;">
        <p style="margin: 0; color: #991b1b; font-size: 15px;">
          <strong>Current Attendance:</strong> <span style="font-size: 18px; font-weight: bold;">${currentPct}%</span><br/>
          <strong>Required Minimum:</strong> ${minPct}%<br/>
          <strong>Status:</strong> <span style="color: #dc2626; font-weight: bold;">Below Required Threshold</span>
        </p>
      </div>

      <p style="color: #334155; line-height: 1.5;">
        Your attendance is currently below the mandatory institutional requirement of ${minPct}%. Please ensure regular attendance in upcoming lectures to avoid debarment or academic consequences.
      </p>

      <p style="color: #334155;">
        You can log in to your <a href="${process.env.CLIENT_URL || 'http://localhost:5173'}" style="color: #4f46e5; text-decoration: underline;">SmartAttend Student Portal</a> to review your session-by-session records and calculate how many consecutive classes are needed to recover your percentage.
      </p>

      <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;" />
      <p style="font-size: 12px; color: #94a3b8; text-align: center;">
        SmartAttend System • Smart Attendance. Better Academic Management.
      </p>
    </div>
  `;

  if (!transporter) {
    console.log(`[EmailService - SMTP not configured] Simulated email to ${studentEmail} (${studentName}) for ${subjectCode}: Current ${currentPct}%, Required ${minPct}%`);
    sentAlertsCache.set(cacheKey, Date.now());
    return { success: true, simulated: true };
  }

  try {
    const info = await transporter.sendMail({
      from: process.env.EMAIL_FROM || '"SmartAttend Alerts" <alerts@smartattend.edu>',
      to: studentEmail,
      subject: emailSubject,
      html: emailHtml
    });

    sentAlertsCache.set(cacheKey, Date.now());
    return { success: true, messageId: info.messageId };
  } catch (error) {
    console.error('[EmailService Error] Failed to send email:', error.message);
    return { success: false, error: error.message };
  }
};

module.exports = {
  sendShortageEmail,
  sentAlertsCache
};
