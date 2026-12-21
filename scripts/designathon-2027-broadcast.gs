/**
 * NACOSS FUOYE — New Year Designathon 2027
 * Separate Broadcast & Verification Email Script (Run manually from Apps Script Editor)
 *
 * Reads the "Registrations" sheet and automatically classifies each registrant:
 *   1. VALID              -> Receives "Submissions Are Now Open!" email.
 *   2. NEEDS_CORRECTION   -> Single-word name OR used JAMB Reg Number for 200L–400L.
 *   3. INVALID_DEPARTMENT -> Matric number does not start with "CSC" (e.g. CYB, SEN).
 *
 * Tracks sent status in a "Broadcast Status" column so nobody is emailed twice.
 *
 * HOW TO USE (under nacossfuoye100@gmail.com):
 *   1. Open your Designathon Google Sheet -> Extensions -> Apps Script.
 *   2. Click "+" -> Script -> name it "Broadcast" and paste this file (or create a
 *      standalone script and set SPREADSHEET_ID below).
 *   3. Run `previewBroadcast()` first to inspect the exact classification in Execution Log.
 *   4. Run `sendIssueEmails()` and `sendSubmissionOpenToValid()` (or `sendAllBroadcastEmails()`).
 *
 * @format
 */

const BROADCAST_CONFIG = {
	sheetName: "Registrations",
	// Leave empty if this script is inside the Registrations Google Sheet.
	// If running as a standalone Apps Script, paste the Google Sheet ID here:
	spreadsheetId: "",
	replyTo: "nacossfuoye100@gmail.com",
	senderName: "NACOSS FUOYE Designathon",
	submissionUrl: "https://nacossfuoye.vercel.app/events/designathon-2027#participate",
	competitionUrl: "https://nacossfuoye.vercel.app/events/designathon-2027",
	whatsappGroupUrl:
		"https://chat.whatsapp.com/EtfON4YWOiqIpyKpKy4bdt?s=sh&p=a&iam=2",
	softwareDirectorWhatsapp: "2348114855342",
};

const JAMB_REGEX = /^\d{8,12}[A-Z]{2}$/i;

function getRegistrationsSheet() {
	const ss = BROADCAST_CONFIG.spreadsheetId
		? SpreadsheetApp.openById(BROADCAST_CONFIG.spreadsheetId)
		: SpreadsheetApp.getActiveSpreadsheet();
	const sheet = ss.getSheetByName(BROADCAST_CONFIG.sheetName);
	if (!sheet) {
		throw new Error(`Sheet "${BROADCAST_CONFIG.sheetName}" not found.`);
	}
	return sheet;
}

/**
 * Finds column indexes dynamically from row 1 headers so it works with both
 * the Apps Script Sheet headers and the exported Supabase CSV headers.
 */
function getColumnMap(headers) {
	const find = (names) =>
		headers.findIndex((h) =>
			names.includes(String(h || "").trim().toLowerCase()),
		);

	return {
		matric: find([
			"registration id (matric / jamb)",
			"matric_number",
			"matric number",
			"registration id",
		]),
		fullName: find(["full name", "full_name", "name"]),
		level: find(["level", "academic level"]),
		email: find(["email", "email address", "student email"]),
		broadcastStatus: find(["broadcast status", "notified"]),
	};
}

/**
 * Classifies a single registrant row.
 * Returns { category: 'VALID' | 'NEEDS_CORRECTION' | 'INVALID_DEPARTMENT', issues: string[] }
 */
function classifyRegistrant({ matricNumber, fullName, level }) {
	const matric = String(matricNumber || "").trim().toUpperCase();
	const name = String(fullName || "").trim();
	const lvl = String(level || "").trim();
	const is100Level = lvl.startsWith("100");
	const isJambReg = JAMB_REGEX.test(matric);
	const isCscMatric = matric.startsWith("CSC");

	// 1. Non-CSC Department check (has a departmental matric number, not starting with CSC)
	if (!isJambReg && !isCscMatric) {
		return {
			category: "INVALID_DEPARTMENT",
			issues: [
				`Matric number "${matric}" does not belong to the Department of Computer Science (CSC).`,
			],
		};
	}

	// 2. Profile / Level issues (single name OR JAMB reg used for non-100L)
	const issues = [];
	const nameParts = name.split(/\s+/).filter(Boolean);
	if (nameParts.length < 2) {
		issues.push(
			`Only one name ("${name}") was provided — please provide your full name (Surname & First Name) for official records and certificates.`,
		);
	}

	if (isJambReg && !is100Level) {
		issues.push(
			`You used a JAMB Registration Number ("${matric}") while selecting "${lvl}". JAMB Registration Numbers are only for 100 Level students who have not yet been issued a matric number. Please confirm if you are in 100 Level, or provide your official CSC Matric Number if you are in ${lvl}.`,
		);
	}

	if (issues.length > 0) {
		return { category: "NEEDS_CORRECTION", issues };
	}

	return { category: "VALID", issues: [] };
}

/**
 * STEP 1 (DRY RUN): Preview who gets which email without sending anything.
 */
function previewBroadcast() {
	const sheet = getRegistrationsSheet();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) {
		Logger.log("No registrations found.");
		return;
	}

	const cols = getColumnMap(values[0]);
	const counts = { VALID: 0, NEEDS_CORRECTION: 0, INVALID_DEPARTMENT: 0 };

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const prevStatus =
			cols.broadcastStatus >= 0 ? String(row[cols.broadcastStatus] || "").trim() : "";

		if (!email || !email.includes("@")) continue;

		const { category, issues } = classifyRegistrant({ matricNumber, fullName, level });
		counts[category]++;
		Logger.log(
			`Row ${i + 1} | [${category}] | ${matricNumber} | ${fullName} | ${level} | ${email}` +
				(prevStatus ? ` | Already: ${prevStatus}` : "") +
				(issues.length ? ` | Issues: ${issues.join(" ; ")}` : ""),
		);
	}

	Logger.log(
		`SUMMARY -> VALID: ${counts.VALID}, NEEDS_CORRECTION: ${counts.NEEDS_CORRECTION}, INVALID_DEPARTMENT: ${counts.INVALID_DEPARTMENT}`,
	);
}

/**
 * STEP 2A: Send "Submissions Open" email ONLY to VALID registrants.
 */
function sendSubmissionOpenToValid() {
	runBroadcast(["VALID"]);
}

/**
 * STEP 2B: Send correction / eligibility emails ONLY to NEEDS_CORRECTION & INVALID_DEPARTMENT.
 */
function sendIssueEmails() {
	runBroadcast(["NEEDS_CORRECTION", "INVALID_DEPARTMENT"]);
}

/**
 * STEP 2C: Send all emails (VALID + NEEDS_CORRECTION + INVALID_DEPARTMENT) in one run.
 */
function sendAllBroadcastEmails() {
	runBroadcast(["VALID", "NEEDS_CORRECTION", "INVALID_DEPARTMENT"]);
}

function runBroadcast(targetCategories) {
	const sheet = getRegistrationsSheet();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) return;

	const cols = getColumnMap(values[0]);
	let statusColIndex = cols.broadcastStatus;

	// Create "Broadcast Status" column automatically if missing
	if (statusColIndex === -1) {
		statusColIndex = values[0].length;
		sheet.getRange(1, statusColIndex + 1).setValue("Broadcast Status");
	}

	let sentCount = 0;

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const alreadySent = String(row[statusColIndex] || "").trim();

		if (!email || !email.includes("@")) continue;
		if (alreadySent.startsWith("SENT:")) continue; // Skip already emailed rows

		const { category, issues } = classifyRegistrant({ matricNumber, fullName, level });
		if (!targetCategories.includes(category)) continue;

		try {
			if (category === "VALID") {
				sendSubmissionsOpenEmail({ email, fullName, matricNumber, level });
			} else if (category === "NEEDS_CORRECTION") {
				sendCorrectionNeededEmail({ email, fullName, matricNumber, level, issues });
			} else if (category === "INVALID_DEPARTMENT") {
				sendOtherDepartmentEmail({ email, fullName, matricNumber, level });
			}

			sheet
				.getRange(i + 1, statusColIndex + 1)
				.setValue(`SENT:${category} (${new Date().toISOString().slice(0, 10)})`);
			sentCount++;
			Utilities.sleep(400); // Gentle pacing to avoid Gmail rate limits
		} catch (err) {
			Logger.log(`FAILED Row ${i + 1} (${email}): ${err}`);
			sheet.getRange(i + 1, statusColIndex + 1).setValue(`ERROR: ${err.message}`);
		}
	}

	Logger.log(`Broadcast complete. Emails sent: ${sentCount}`);
}

// =============================================================================
// EMAIL TEMPLATES
// =============================================================================

function sendSubmissionsOpenEmail({ email, fullName, matricNumber }) {
	const subject = "Submissions Are Now Open — NACOSS FUOYE Designathon 2027";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Design submissions for the NACOSS FUOYE New Year Designathon 2027 are now OPEN!\n\n` +
		`Your Registered ID (use this exact ID when submitting): ${matricNumber}\n\n` +
		`QUICK REMINDERS BEFORE YOU UPLOAD:\n` +
		`• Include all 3 official logos (NACOSS FUOYE, FUOYE, and The Binaries).\n` +
		`• Format: PNG, JPEG, or JPG (any clear size, max 20 MB).\n` +
		`• Strictly 1 submission per registered participant.\n` +
		`• Submission closes: December 27, 2026 (11:59 PM).\n\n` +
		`Submit your design here (select "2. Submit Design"):\n${BROADCAST_CONFIG.submissionUrl}\n\n` +
		`Join the official WhatsApp group for updates:\n${BROADCAST_CONFIG.whatsappGroupUrl}\n\n` +
		`Best of luck,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Submissions Are Now Open!</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
            <p>The submission portal for the <strong>NACOSS FUOYE New Year Designathon 2027</strong> is now live! You can upload your final design anytime before <strong>December 27, 2026</strong>.</p>

            <div style="background: #f0fdf4; border-left: 3px solid #039133; padding: 14px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #15803d;">
                  Your Registration ID (Use this to submit)
               </p>
               <p style="margin: 0; font-size: 19px; font-weight: 700; font-family: monospace; color: #052e16;">
                  ${escapeHtml(matricNumber)}
               </p>
            </div>

            <ul style="padding-left: 18px; margin: 16px 0; color: #475569;">
               <li>Include <strong>all 3 official logos</strong> (NACOSS FUOYE, FUOYE, and The Binaries) — downloadable from the competition page.</li>
               <li>Accepted formats: <strong>PNG, JPEG, or JPG</strong> (max <strong>20 MB</strong>).</li>
               <li>Strictly <strong>1 entry</strong> per registered student.</li>
               <li>Deadline: <strong>December 27, 2026 (11:59 PM)</strong>.</li>
            </ul>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${BROADCAST_CONFIG.submissionUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Submit Your Design &rarr;
               </a>
               <a href="${BROADCAST_CONFIG.whatsappGroupUrl}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Join WhatsApp Group
               </a>
            </div>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Best of luck,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, FUOYE
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: BROADCAST_CONFIG.senderName,
		replyTo: BROADCAST_CONFIG.replyTo,
	});
}

function sendCorrectionNeededEmail({ email, fullName, matricNumber, level, issues }) {
	const subject = "Action Required: Re-register With Proper Details — Designathon 2027";
	const waText = encodeURIComponent(
		`Hello Software Director, I received an email regarding my Designathon 2027 registration (${matricNumber}) and believe my details are correct.`,
	);
	const waLink = `https://wa.me/${BROADCAST_CONFIG.softwareDirectorWhatsapp}?text=${waText}`;

	const issuesBulletsPlain = issues.map((item) => `• ${item}`).join("\n");
	const issuesBulletsHtml = issues
		.map((item) => `<li style="margin-bottom: 6px;">${escapeHtml(item)}</li>`)
		.join("");

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Thank you for registering for the NACOSS FUOYE New Year Designathon 2027! Submissions are now open, however your registration has been removed due to the following issue(s):\n\n` +
		`${issuesBulletsPlain}\n\n` +
		`Current details that were removed:\n` +
		`• Name: ${fullName}\n` +
		`• ID: ${matricNumber}\n` +
		`• Level: ${level}\n\n` +
		`WHAT TO DO NEXT:\n` +
		`1. Please register again with your proper details (your Full Name, correct Level, and official CSC Matric Number — or 100 Level if using a JAMB Reg Number):\n` +
		`${BROADCAST_CONFIG.submissionUrl}\n\n` +
		`2. If you believe the details you entered were actually right, please reply directly to this email or message the Software Director on WhatsApp:\n` +
		`${waLink}\n\n` +
		`Best regards,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: #b45309; padding: 26px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #fef3c7;">
               NACOSS FUOYE &bull; Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 21px; font-weight: 700;">Please Re-register With Proper Details</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
            <p>Submissions for the <strong>NACOSS FUOYE New Year Designathon 2027</strong> are now open! However, your previous registration has been <strong>deleted</strong> because of the following issue(s):</p>

            <div style="background: #fffbeb; border-left: 3px solid #d97706; padding: 14px 18px; border-radius: 6px; margin: 18px 0;">
               <ul style="margin: 0; padding-left: 18px; color: #78350f; font-size: 13px;">
                  ${issuesBulletsHtml}
               </ul>
            </div>

            <p>Please <strong>register again with your proper details</strong> (Full Name, correct Level, and official CSC Matric Number — or 100 Level if using a JAMB Reg Number). If you believe those details were actually right, please reply to this email or message the Software Director on WhatsApp.</p>

            <div style="text-align: center; margin: 22px 0;">
               <a href="${BROADCAST_CONFIG.submissionUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Register Again &rarr;
               </a>
               <a href="${waLink}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Message Software Director
               </a>
            </div>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Best regards,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, FUOYE
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: BROADCAST_CONFIG.senderName,
		replyTo: BROADCAST_CONFIG.replyTo,
	});
}

function sendOtherDepartmentEmail({ email, fullName, matricNumber, level }) {
	const subject = "Eligibility Notice — NACOSS FUOYE New Year Designathon 2027";
	const is100Level = String(level || "").trim().startsWith("100");
	const waText = encodeURIComponent(
		`Hello Software Director, I received an eligibility notice for Designathon 2027 regarding my matric number (${matricNumber}). I believe this may be a mistake / departmental transfer.`,
	);
	const waLink = `https://wa.me/${BROADCAST_CONFIG.softwareDirectorWhatsapp}?text=${waText}`;

	const actionNotePlain = is100Level
		? "If you are a Computer Science student and entered the wrong ID by mistake, please register again with your proper details (your CSC Matric Number or 100 Level JAMB Reg Number). If you think this is an issue, please reply to this email or message the Software Director."
		: "If you are a Computer Science student and entered the wrong matric number by mistake, please register again with your proper CSC details. If you transferred into Computer Science while keeping your previous matric number, or think this is an issue, please reply to this email or message the Software Director so we can restore your registration.";

	const actionNoteHtml = is100Level
		? "If you are a Computer Science student and entered the wrong ID by mistake, please <strong>register again with your proper details</strong> (your CSC Matric Number or 100L JAMB Reg Number). If you think this is an issue, reply to this email or message the Software Director."
		: "If you are a Computer Science student and entered the wrong matric number by mistake, please <strong>register again with your proper CSC details</strong>. If you <strong>transferred into Computer Science</strong> while keeping your previous matric number, or think this is an issue, reply to this email or message the Software Director so we can restore your registration.";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Thank you for your interest in the NACOSS FUOYE New Year Designathon 2027.\n\n` +
		`This competition is strictly open to students of the Department of Computer Science (CSC), FUOYE. Because the matric number on your registration (${matricNumber}) does not start with "CSC", your registration has been removed from the eligible list.\n\n` +
		`${actionNotePlain}\n\n` +
		`Register Again: ${BROADCAST_CONFIG.submissionUrl}\n` +
		`Message Software Director: ${waLink}\n\n` +
		`Warm regards,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: #0f172a; padding: 26px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #cbd5e1;">
               NACOSS FUOYE &bull; Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 21px; font-weight: 700;">Registration Eligibility Notice</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
            <p>Thank you for your interest in the <strong>NACOSS FUOYE New Year Designathon 2027</strong>.</p>
            <p>This competition is strictly open to students of the <strong>Department of Computer Science (CSC), FUOYE</strong>. Because the matric number provided (<strong>${escapeHtml(matricNumber)}</strong>) does not begin with <code>CSC</code>, your registration has been <strong>removed from the eligible list</strong>.</p>

            <div style="background: #f8fafc; border-left: 3px solid #039133; padding: 14px 18px; border-radius: 6px; margin: 18px 0; font-size: 13px; color: #334155;">
               ${actionNoteHtml}
            </div>

            <div style="text-align: center; margin: 22px 0;">
               <a href="${BROADCAST_CONFIG.submissionUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Register With Proper Details &rarr;
               </a>
               <a href="${waLink}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Message Software Director
               </a>
            </div>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Warm regards,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, FUOYE
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: BROADCAST_CONFIG.senderName,
		replyTo: BROADCAST_CONFIG.replyTo,
	});
}

/**
 * RECOVERY: Sends a correction & apology email ONLY to 100L JAMB registrants
 * (and re-sends the proper correction email to non-100L JAMB registrants like Samuel)
 * who were mistakenly emailed as INVALID_DEPARTMENT due to the earlier regex bug.
 */
function sendJambCorrectionEmails() {
	const sheet = getRegistrationsSheet();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) return;

	const cols = getColumnMap(values[0]);
	const statusColIndex = cols.broadcastStatus;
	if (statusColIndex === -1) {
		Logger.log("Broadcast Status column not found.");
		return;
	}

	let sentCount = 0;

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const prevStatus = String(row[statusColIndex] || "").trim();

		if (!email || !email.includes("@")) continue;
		// Only target JAMB registrants who were previously sent INVALID_DEPARTMENT
		if (!JAMB_REGEX.test(matricNumber)) continue;
		if (!prevStatus.startsWith("SENT:INVALID_DEPARTMENT")) continue;

		const { category, issues } = classifyRegistrant({ matricNumber, fullName, level });

		try {
			if (category === "VALID") {
				sendJambValidApologyEmail({ email, fullName, matricNumber });
				sheet
					.getRange(i + 1, statusColIndex + 1)
					.setValue(`SENT:VALID_CORRECTED (${new Date().toISOString().slice(0, 10)})`);
				sentCount++;
			} else if (category === "NEEDS_CORRECTION") {
				sendCorrectionNeededEmail({ email, fullName, matricNumber, level, issues });
				sheet
					.getRange(i + 1, statusColIndex + 1)
					.setValue(`SENT:NEEDS_CORRECTION (${new Date().toISOString().slice(0, 10)})`);
				sentCount++;
			}
			Utilities.sleep(400);
		} catch (err) {
			Logger.log(`FAILED recovery Row ${i + 1} (${email}): ${err}`);
		}
	}

	Logger.log(`Recovery complete. Correction emails sent: ${sentCount}`);
}

function sendJambValidApologyEmail({ email, fullName, matricNumber }) {
	const subject = "Correction: Your Designathon 2027 Registration Is Valid — Submissions Are Open!";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`Please disregard our previous eligibility notice email — it was sent in error due to an automated filter issue with 100 Level JAMB Registration Numbers.\n\n` +
		`Your registration for the NACOSS FUOYE New Year Designathon 2027 IS VALID and active! You do NOT need to re-register.\n\n` +
		`Your Registration ID (use this exact ID when submitting): ${matricNumber}\n\n` +
		`Design submissions are now OPEN until December 27, 2026 (11:59 PM):\n` +
		`• Include all 3 official logos (NACOSS FUOYE, FUOYE, and The Binaries).\n` +
		`• Format: PNG, JPEG, or JPG (max 20 MB).\n` +
		`• Strictly 1 entry per participant.\n\n` +
		`Submit your design here:\n${BROADCAST_CONFIG.submissionUrl}\n\n` +
		`Join the official WhatsApp group:\n${BROADCAST_CONFIG.whatsappGroupUrl}\n\n` +
		`We sincerely apologise for the confusion, and we look forward to seeing your design!\n\n` +
		`Best of luck,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 21px; font-weight: 700;">Correction: Your Registration Is Valid!</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeHtml(fullName)}</strong>,</p>
            <p>Please <strong>disregard our previous eligibility notice email</strong> — it was sent in error due to an automated check that mistakenly flagged 100 Level JAMB Registration Numbers.</p>
            <p>Your registration for the <strong>NACOSS FUOYE New Year Designathon 2027</strong> is <strong>100% valid and active</strong>. You do <strong>not</strong> need to re-register, and submissions are now open!</p>

            <div style="background: #f0fdf4; border-left: 3px solid #039133; padding: 14px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #15803d;">
                  Your Active Registration ID (Use this to submit)
               </p>
               <p style="margin: 0; font-size: 19px; font-weight: 700; font-family: monospace; color: #052e16;">
                  ${escapeHtml(matricNumber)}
               </p>
            </div>

            <ul style="padding-left: 18px; margin: 16px 0; color: #475569;">
               <li>Include <strong>all 3 official logos</strong> (NACOSS FUOYE, FUOYE, and The Binaries).</li>
               <li>Accepted formats: <strong>PNG, JPEG, or JPG</strong> (max <strong>20 MB</strong>).</li>
               <li>Submission closes: <strong>December 27, 2026 (11:59 PM)</strong>.</li>
            </ul>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${BROADCAST_CONFIG.submissionUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Submit Your Design &rarr;
               </a>
               <a href="${BROADCAST_CONFIG.whatsappGroupUrl}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Join WhatsApp Group
               </a>
            </div>

            <p style="font-size: 13px; color: #475569;">We sincerely apologise for the mix-up and look forward to receiving your entry!</p>

            <p style="margin-top: 24px; border-top: 1px solid #f1f5f9; padding-top: 16px; font-size: 12px; color: #94a3b8;">
               Best of luck,<br/>
               <strong>NACOSS FUOYE</strong> &bull; Department of Computer Science, FUOYE
            </p>
         </div>
      </div>
   `;

	MailApp.sendEmail({
		to: email,
		subject,
		body: plainBody,
		htmlBody,
		name: BROADCAST_CONFIG.senderName,
		replyTo: BROADCAST_CONFIG.replyTo,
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

