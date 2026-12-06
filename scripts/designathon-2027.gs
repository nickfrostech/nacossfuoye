/**
 * NACOSS FUOYE — New Year Designathon 2027
 * Dedicated Google Apps Script for Participant Registration & Email Confirmation.
 *
 * Registration ID = Student's Matric Number or JAMB Reg Number (uppercase).
 *
 * Setup (under nacossfuoye100@gmail.com):
 * 1. Create a new Google Sheet (e.g. "Designathon 2027 Registrations").
 * 2. Open Extensions -> Apps Script, paste this file, and Save.
 * 3. Deploy -> New deployment -> Web app:
 *      - Execute as: Me (nacossfuoye100@gmail.com)
 *      - Who has access: Anyone
 * 4. Copy the /exec Web App URL into DESIGNATHON_APPS_SCRIPT_URL in .env and Vercel.
 *
 * @format
 */

const SHEET_NAME = "Registrations";
const SUBMISSIONS_SHEET_NAME = "Submissions";
const REPLY_TO_EMAIL = "nacossfuoye100@gmail.com";
const COMPETITION_URL = "https://nacossfuoye.vercel.app/events/designathon-2027";
const SUBMISSION_URL = "https://nacossfuoye.vercel.app/events/designathon-2027#participate";
const WHATSAPP_GROUP_URL =
	"https://chat.whatsapp.com/EtfON4YWOiqIpyKpKy4bdt?s=sh&p=a&iam=2";

function getOrCreateSheet() {
	const ss = SpreadsheetApp.getActiveSpreadsheet();
	let sheet = ss.getSheetByName(SHEET_NAME);
	if (!sheet) {
		sheet = ss.insertSheet(SHEET_NAME);
		sheet.appendRow([
			"Timestamp",
			"Registration ID (Matric / JAMB)",
			"Full Name",
			"Level",
			"Email",
			"WhatsApp",
			"Agreed to Rules",
			"Status",
		]);
	}
	return sheet;
}

function doPost(e) {
	try {
		const raw = e && e.postData && e.postData.contents ? e.postData.contents : "";
		if (!raw) {
			return jsonResponse({ status: "error", message: "No request body received." });
		}

		const data = JSON.parse(raw);

		// Handle Design Submission Confirmation Email + Sheet Log
		if (data.type === "submission_confirmation") {
			const subName = String(data.fullName || "").trim();
			const subMatric = String(data.matricNumber || "").trim().toUpperCase();
			const subLevel = String(data.level || "").trim();
			const subEmail = String(data.email || "").trim().toLowerCase();
			const subFileName = String(data.fileName || "").trim();
			const subTools = String(data.toolsUsed || "").trim();

			if (!subName || !subMatric || !subEmail) {
				return jsonResponse({
					status: "error",
					message: "Missing submission confirmation fields.",
				});
			}

			const ss = SpreadsheetApp.getActiveSpreadsheet();
			let subSheet = ss.getSheetByName(SUBMISSIONS_SHEET_NAME);
			if (!subSheet) {
				subSheet = ss.insertSheet(SUBMISSIONS_SHEET_NAME);
				subSheet.appendRow([
					"Timestamp",
					"Registration ID (Matric / JAMB)",
					"Full Name",
					"Level",
					"Email",
					"File Name",
					"Tools Used",
					"Status",
				]);
			}

			subSheet.appendRow([
				data.timestamp || new Date().toISOString(),
				subMatric,
				subName,
				subLevel,
				subEmail,
				subFileName,
				subTools,
				"Submitted",
			]);

			let studentEmailSent = false;
			try {
				sendSubmissionConfirmationEmail({
					registrationId: subMatric,
					fullName: subName,
					level: subLevel,
					email: subEmail,
					fileName: subFileName,
				});
				studentEmailSent = true;
			} catch (mailErr) {
				console.error("Failed to send submission confirmation email:", mailErr);
			}

			return jsonResponse({ status: "success", studentEmailSent });
		}

		const fullName = String(data.fullName || "").trim();
		const registrationId = String(data.matricNumber || data.registrationId || "")
			.trim()
			.toUpperCase();
		const level = String(data.level || "").trim();
		const email = String(data.email || "").trim().toLowerCase();
		const whatsapp = String(data.whatsapp || "").trim();
		const rulesAgreed = Boolean(data.rulesAgreed);

		if (!fullName || !registrationId || !level || !email) {
			return jsonResponse({
				status: "error",
				message: "Missing required registration fields.",
			});
		}

		const sheet = getOrCreateSheet();
		const rows = sheet.getDataRange().getValues();

		// Prevent duplicate registration by Matric/JAMB Reg Number or Email
		for (let i = 1; i < rows.length; i++) {
			const existingRegId = String(rows[i][1] || "").trim().toUpperCase();
			const existingEmail = String(rows[i][4] || "").trim().toLowerCase();

			if (existingRegId === registrationId || existingEmail === email) {
				return jsonResponse({
					status: "duplicate",
					registrationId: existingRegId,
					message: `This Matric/JAMB number or email is already registered for Designathon 2027 (ID: ${existingRegId}).`,
				});
			}
		}

		sheet.appendRow([
			data.timestamp || new Date().toISOString(),
			registrationId,
			fullName,
			level,
			email,
			whatsapp,
			rulesAgreed ? "Yes" : "No",
			"Registered",
		]);

		let studentEmailSent = false;
		let studentEmailError = null;
		try {
			sendRegistrationConfirmationEmail({
				registrationId,
				fullName,
				level,
				email,
			});
			studentEmailSent = true;
		} catch (mailErr) {
			studentEmailError = mailErr.toString();
			console.error("Failed to send confirmation email:", mailErr);
		}

		return jsonResponse({
			status: "success",
			registrationId,
			studentEmailSent,
			studentEmailError,
		});
	} catch (err) {
		console.error("Designathon doPost error:", err);
		return jsonResponse({ status: "error", message: err.toString() });
	}
}

function doGet() {
	return jsonResponse({
		status: "active",
		service: "NACOSS FUOYE Designathon 2027 Registration API",
	});
}

function sendRegistrationConfirmationEmail({
	registrationId,
	fullName,
	level,
	email,
}) {
	const subject = `Registration Confirmed (${registrationId}) — NACOSS FUOYE Designathon 2027`;

	const plainBody =
		`Hello ${fullName},\n\n` +
		`You are officially registered for the NACOSS FUOYE New Year Designathon 2027!\n\n` +
		`YOUR REGISTRATION DETAILS:\n` +
		`• Registration ID (Matric / JAMB No): ${registrationId}\n` +
		`• Full Name: ${fullName}\n` +
		`• Level: ${level}\n\n` +
		`EVENT SUMMARY:\n` +
		`• Theme: Design the New Year. Inspire the Department.\n` +
		`• Challenge: Create an original New Year 2027 celebration graphic for NACOSS FUOYE.\n` +
		`• Prizes: ₦10,000 Cash Prize + Certificate of Excellence (1st), Certificates of Excellence (2nd & 3rd), and Certificate of Participation for all valid participants.\n` +
		`• Format: PNG, JPEG, or JPG (any clear size, max 20 MB).\n` +
		`• Judging: 80% Judges' Assessment + 20% Public Voting.\n\n` +
		`KEY DATES:\n` +
		`• Submission Closes: December 27, 2026\n` +
		`• Evaluation & Public Voting: December 28–30, 2026\n` +
		`• Winner Announcement: December 31, 2026\n` +
		`• Official Publication: January 1, 2027\n\n` +
		`SUBMIT YOUR DESIGN:\n` +
		`${SUBMISSION_URL}\n\n` +
		`JOIN THE WHATSAPP GROUP FOR UPDATES:\n` +
		`${WHATSAPP_GROUP_URL}\n\n` +
		`Best of luck,\n` +
		`NACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Registration Confirmed!</h1>
         </div>

         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
            <p>You are officially registered for the <strong>NACOSS FUOYE New Year Designathon 2027</strong>. Keep your Registration ID below — you will use it when submitting your design.</p>

            <!-- Registration ID Highlight -->
            <div style="background-color: #f0fdf4; border-left: 3px solid #039133; padding: 16px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #15803d;">
                  Your Registration ID (Matric / JAMB No)
               </p>
               <p style="margin: 0; font-size: 20px; font-weight: 700; font-family: monospace; color: #052e16; letter-spacing: 0.5px;">
                  ${escapeHtml(registrationId)}
               </p>
               <p style="margin: 6px 0 0 0; font-size: 12px; color: #166534;">
                  Level: <strong>${escapeHtml(level)}</strong>
               </p>
            </div>

            <!-- Event Summary -->
            <h3 style="margin: 22px 0 10px 0; font-size: 14px; font-weight: 700; color: #0f172a; text-transform: uppercase; letter-spacing: 0.4px;">
               Event Summary &amp; Key Dates
            </h3>
            <table style="width: 100%; border-collapse: collapse; font-size: 13px; margin-bottom: 22px;">
               <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 0; color: #64748b; width: 38%; vertical-align: top;">Challenge</td>
                  <td style="padding: 8px 0; color: #0f172a;">Original New Year 2027 celebration graphic for NACOSS FUOYE</td>
               </tr>
               <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 0; color: #64748b; vertical-align: top;">Prizes</td>
                  <td style="padding: 8px 0; color: #0f172a;"><strong>₦10,000</strong> (1st Place) + Certificates of Excellence (Top 3) + Certificate of Participation (All valid entries)</td>
               </tr>
               <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 0; color: #64748b; vertical-align: top;">File Specs</td>
                  <td style="padding: 8px 0; color: #0f172a;">PNG, JPEG, or JPG &bull; Any clear size &bull; Max 20 MB</td>
               </tr>
               <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 0; color: #64748b; vertical-align: top;">Judging</td>
                  <td style="padding: 8px 0; color: #0f172a;">80% Judges&apos; Assessment + 20% Public Voting</td>
               </tr>
               <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 0; color: #64748b; vertical-align: top;">Submission Closes</td>
                  <td style="padding: 8px 0; font-weight: 600; color: #0f172a;">December 27, 2026</td>
               </tr>
               <tr style="border-bottom: 1px solid #f1f5f9;">
                  <td style="padding: 8px 0; color: #64748b; vertical-align: top;">Evaluation &amp; Voting</td>
                  <td style="padding: 8px 0; color: #0f172a;">December 28–30, 2026</td>
               </tr>
               <tr>
                  <td style="padding: 8px 0; color: #64748b; vertical-align: top;">Winners Announced</td>
                  <td style="padding: 8px 0; color: #0f172a;">December 31, 2026</td>
               </tr>
            </table>

            <!-- Action Buttons: Submission Page & WhatsApp Group -->
            <div style="text-align: center; margin: 24px 0;">
               <a href="${SUBMISSION_URL}" target="_blank" style="display: inline-block; background-color: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Go to Submission Page &rarr;
               </a>
               <a href="${WHATSAPP_GROUP_URL}" target="_blank" style="display: inline-block; background-color: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Join WhatsApp Group for Updates
               </a>
            </div>

            <p style="font-size: 12px; color: #64748b; text-align: center; margin: 12px 0 0 0;">
               Join the official Designathon WhatsApp group so you don&apos;t miss deadlines, shortlisting, or voting announcements.
            </p>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Best of luck,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, Federal University Oye-Ekiti<br/>
               <a href="${COMPETITION_URL}" style="color: #039133; text-decoration: none;">${COMPETITION_URL}</a>
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: "NACOSS FUOYE Designathon",
		replyTo: REPLY_TO_EMAIL,
	});
}

function jsonResponse(payload) {
	return ContentService.createTextOutput(JSON.stringify(payload)).setMimeType(
		ContentService.MimeType.JSON,
	);
}

function sendSubmissionConfirmationEmail({
	registrationId,
	fullName,
	level,
	email,
	fileName,
}) {
	const subject = `Design Received (${registrationId}) — NACOSS FUOYE Designathon 2027`;

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Your design entry for the NACOSS FUOYE New Year Designathon 2027 has been received!\n\n` +
		`SUBMISSION DETAILS:\n` +
		`• Reference ID (Matric / JAMB No): ${registrationId}\n` +
		`• Full Name: ${fullName}\n` +
		`• Level: ${level}\n` +
		`• Uploaded File: ${fileName || "Design file"}\n\n` +
		`WHAT HAPPENS NEXT:\n` +
		`• Submissions close on December 27, 2026.\n` +
		`• Shortlisted entries move to Evaluation & Public Voting (December 28–30, 2026).\n` +
		`• Winners will be announced on December 31, 2026.\n\n` +
		`Join the official WhatsApp group for updates:\n${WHATSAPP_GROUP_URL}\n\n` +
		`Best of luck,\n` +
		`NACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background-color: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Design Received!</h1>
         </div>

         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
            <p>We have received your entry for the <strong>NACOSS FUOYE New Year Designathon 2027</strong>. Thank you for participating!</p>

            <div style="background-color: #f0fdf4; border-left: 3px solid #039133; padding: 16px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.5px; color: #15803d;">
                  Submission Reference (Matric / JAMB No)
               </p>
               <p style="margin: 0; font-size: 20px; font-weight: 700; font-family: monospace; color: #052e16;">
                  ${escapeHtml(registrationId)}
               </p>
               <p style="margin: 6px 0 0 0; font-size: 12px; color: #166534;">
                  File: <strong>${escapeHtml(fileName || "Uploaded Design")}</strong>
               </p>
            </div>

            <p style="font-size: 13px; color: #475569;">
               Submissions close on <strong>December 27, 2026</strong>. Evaluation &amp; public voting run from <strong>December 28–30</strong>, and winners will be announced on <strong>December 31, 2026</strong>.
            </p>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${WHATSAPP_GROUP_URL}" target="_blank" style="display: inline-block; background-color: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none;">
                  Join WhatsApp Group for Updates
               </a>
            </div>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Best of luck,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, Federal University Oye-Ekiti
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: "NACOSS FUOYE Designathon",
		replyTo: REPLY_TO_EMAIL,
	});
}

function escapeHtml(text) {
	if (text === null || text === undefined) return "";
	return String(text)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}
