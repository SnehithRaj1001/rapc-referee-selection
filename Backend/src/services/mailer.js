const nodemailer = require('nodemailer');
const crypto = require('crypto');
const bcrypt = require('bcrypt');
const pool = require('../db/pool');

// Create reusable transporter object using SMTP or test account
function getTransporter() {
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = parseInt(process.env.SMTP_PORT || '587', 10);
  const user = process.env.EMAIL_USER || process.env.SENDER_EMAIL || '';
  const pass = process.env.EMAIL_PASS || process.env.SMTP_PASS || '';

  if (!user) {
    console.warn('[Mailer] EMAIL_USER / SENDER_EMAIL is not configured in .env. Emails will not be sent.');
    return null;
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: {
      user,
      pass,
    },
  });
}

/**
 * Send an appointment notification email to an individual referee.
 */
async function sendRefereeNotification({ refereeName, refereeEmail, scholarName, guideName, subjectName }) {
  if (!refereeEmail || !refereeEmail.trim()) {
    console.warn('[Mailer] No recipient email provided. Skipping.');
    return { success: false, reason: 'No recipient email' };
  }

  const transporter = getTransporter();
  const senderEmail = process.env.SENDER_EMAIL || process.env.EMAIL_USER || 'no-reply@university.edu';

  // Fetch or provision referee portal credentials
  let portalUsername = refereeEmail.trim().split('@')[0].toLowerCase();
  let tempPassword = null;
  try {
    const { rows } = await pool.query(
      'SELECT username, must_change_password FROM referees WHERE email = $1',
      [refereeEmail.trim()]
    );
    if (rows[0]) {
      portalUsername = rows[0].username || portalUsername;
      if (rows[0].must_change_password) {
        tempPassword = crypto.randomBytes(6).toString('base64url');
        const hash = await bcrypt.hash(tempPassword, 10);
        await pool.query(
          'UPDATE referees SET password_hash = $1, updated_at = NOW() WHERE email = $2',
          [hash, refereeEmail.trim()]
        );
      }
    }
  } catch (credErr) {
    console.error('[Mailer] Error preparing referee credentials:', credErr.message || credErr);
  }

  const portalUrl = process.env.FRONTEND_URL || 'http://localhost:5173/login';

  if (!transporter) {
    console.warn(`[Mailer Simulated] To: ${refereeEmail} | Subject: Invitation as Referee for Ph.D. Evaluation (${scholarName || 'Scholar'})`);
    return { success: true, simulated: true };
  }

  const subject = `Invitation as Referee for Evaluation of Ph.D. Thesis - ${scholarName || ''}`;
  const textBody = `Respected Prof. / Dr. ${refereeName || 'Sir/Madam'},

You have been nominated and selected by the Vice Chancellor as a referee to evaluate the Ph.D. thesis of the following research scholar:

• Research Scholar: ${scholarName || 'N/A'}
• Guide Name: ${guideName || 'N/A'}
• Subject: ${subjectName || 'N/A'}

Referee Portal Login Details:
• Portal URL: ${portalUrl}
• Username: ${portalUsername}
• Password: ${tempPassword ? `${tempPassword} (Temporary — you will be required to change it on first login)` : 'Use your existing password'}

We kindly request you to communicate your consent and further instructions will follow.

With warm regards,
Research Administration & Promotion Cell (RAPC)
Office of the Vice Chancellor
`;

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; line-height: 1.6; color: #10233f; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 8px; padding: 24px;">
      <h2 style="color: #123a73; margin-top: 0; border-bottom: 2px solid #123a73; padding-bottom: 8px;">Ph.D. Thesis Evaluation - Appointment of Referee</h2>
      <p>Respected <strong>Prof. / Dr. ${refereeName || 'Sir/Madam'}</strong>,</p>
      <p>We have the honor to inform you that you have been nominated and selected by the Vice Chancellor as an expert referee to evaluate the Ph.D. thesis of the candidate details given below:</p>
      
      <table style="width: 100%; border-collapse: collapse; margin: 16px 0; background: #f8fafc; border-radius: 6px; overflow: hidden;">
        <tbody>
          <tr>
            <td style="padding: 10px 14px; border: 1px solid #e2e8f0; font-weight: bold; width: 35%;">Research Scholar</td>
            <td style="padding: 10px 14px; border: 1px solid #e2e8f0;">${scholarName || '-'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; border: 1px solid #e2e8f0; font-weight: bold;">Research Guide</td>
            <td style="padding: 10px 14px; border: 1px solid #e2e8f0;">${guideName || '-'}</td>
          </tr>
          <tr>
            <td style="padding: 10px 14px; border: 1px solid #e2e8f0; font-weight: bold;">Subject</td>
            <td style="padding: 10px 14px; border: 1px solid #e2e8f0;">${subjectName || '-'}</td>
          </tr>
        </tbody>
      </table>

      <div style="margin: 16px 0; padding: 14px; background: #eff6ff; border: 1px solid #bfdbfe; border-radius: 6px;">
        <p style="margin: 0 0 8px; font-weight: bold; color: #1e3a8a;">Referee Portal Access</p>
        <p style="margin: 4px 0;"><strong>Login URL:</strong> <a href="${portalUrl}" style="color: #1d4ed8;">${portalUrl}</a></p>
        <p style="margin: 4px 0;"><strong>Username:</strong> <code>${portalUsername}</code></p>
        <p style="margin: 4px 0;"><strong>Password:</strong> ${tempPassword ? `<code>${tempPassword}</code> <em>(Temporary — you will be required to change it upon login)</em>` : '<em>Use your existing password</em>'}</p>
      </div>

      <p>Kindly communicate your acceptance and consent. Further documents and thesis materials will be shared upon your confirmation.</p>

      <p style="margin-top: 24px;">
        With warm regards,<br/>
        <strong>Research Administration & Promotion Cell (RAPC)</strong><br/>
        Office of the Vice Chancellor
      </p>
    </div>
  `;

  try {
    const info = await transporter.sendMail({
      from: `"RAPC University" <${senderEmail}>`,
      to: refereeEmail.trim(),
      subject,
      text: textBody,
      html: htmlBody,
    });
    console.log(`[Mailer] Email successfully sent to ${refereeEmail}: ${info.messageId}`);
    return { success: true, messageId: info.messageId };
  } catch (err) {
    console.error(`[Mailer] Error sending email to ${refereeEmail}:`, err.message || err);
    return { success: false, error: err.message };
  }
}

/**
 * Send notification to all selected referees of a record.
 * @param {Object} record - The full record object from database
 */
async function notifySelectedReferees(record) {
  const selectedNums = record.selected_referees || [];
  if (!Array.isArray(selectedNums) || selectedNums.length === 0) {
    return [];
  }

  const results = [];
  for (const num of selectedNums) {
    const refereeName = record[`ref${num}_name`];
    const refereeEmail = record[`ref${num}_email`];

    if (refereeEmail) {
      const res = await sendRefereeNotification({
        refereeName,
        refereeEmail,
        scholarName: record.phd_scholar_name,
        guideName: record.phd_guide_name,
        subjectName: record.subject_name,
      });
      results.push({ refNumber: num, email: refereeEmail, ...res });
    }
  }

  return results;
}

module.exports = {
  sendRefereeNotification,
  notifySelectedReferees,
};
