/**
 * NACOSS FUOYE — New Year Designathon 2027
 * Submission Reminder Email Script (Run manually from Apps Script Editor)
 *
 * Reads the "Registrations" sheet and sends a reminder email to eligible
 * registrants letting them know that submissions are currently open and
 * reminding them of the closing date (December 27, 2026 at 11:59 PM).
 *
 * Key safeguards:
 *   1. Automatically skips anyone who has already submitted (checks the
 *      "Submissions" sheet by Registration ID or Email, when present).
 *   2. Only emails VALID registrants (skips INVALID_DEPARTMENT / NEEDS_CORRECTION).
 *   3. Tracks sent status in a dedicated "Reminder Status" column so nobody is
 *      emailed twice if you re-run the script.
 *   4. Uses unique function/constant names so it can live alongside
 *      `designathon-2027.gs` and `designathon-2027-broadcast.gs` in the same
 *      Apps Script project without name collisions.
 *
 * HOW TO USE (under nacossfuoye100@gmail.com):
 *   1. Open your Designathon Google Sheet -> Extensions -> Apps Script.
 *   2. Click "+" -> Script -> name it "Reminder" and paste this file (or create a
 *      standalone script and set `spreadsheetId` below).
 *   3. Run `previewSubmissionReminder()` first to inspect who will receive the email
 *      in Execution Log (dry run — sends nothing).
 *   4. (Optional) Run `sendTestReminder()` to preview the email in your own inbox.
 *   5. Run `sendSubmissionReminders()` to send the reminder emails.
 *
 * @format
 */

const REMINDER_CONFIG = {
	registrationsSheetName: "Registrations",
	submissionsSheetName: "Submissions",
	// Leave empty if this script is inside the Registrations Google Sheet.
	// If running as a standalone Apps Script, paste the Google Sheet ID here:
	spreadsheetId: "",
	replyTo: "nacossfuoye100@gmail.com",
	senderName: "NACOSS FUOYE Designathon",
	testRecipientEmail: "nacossfuoye100@gmail.com",
	submissionUrl: "https://nacossfuoye.vercel.app/events/designathon-2027#participate",
	competitionUrl: "https://nacossfuoye.vercel.app/events/designathon-2027",
	whatsappGroupUrl:
		"https://chat.whatsapp.com/EtfON4YWOiqIpyKpKy4bdt?s=sh&p=a&iam=2",
	closingDateLabel: "December 27, 2026 (11:59 PM)",
	votingDatesLabel: "December 28–30, 2026",
	// Set to false if you want to remind everyone regardless of submission status
	skipAlreadySubmitted: true,
	// Set to false if you want to skip department/name validation checks
	onlyValidRegistrants: true,
	// Optional: Verified list of already-submitted IDs & emails (e.g. exported from Supabase).
	// When non-empty, this takes priority over the "Submissions" Google Sheet tab
	// (useful if deleted/test entries are still sitting in the "Submissions" sheet).
	// Leave both arrays empty [] to fall back to reading the "Submissions" sheet.
	verifiedSubmittedIds: [
		"CSC/2026/01/0920", // NYD-06
		"CSC/2026/01/2918", // NYD-08
		"CSC/2024/1049", // NYD-05
		"CSC/2023/1222", // NYD-01
		"CSC/2026/01/0746", // NYD-07
		"202660261666CC", // NYD-03
		"202661862374AA", // NYD-04
	],
	verifiedSubmittedEmails: [
		"oladimejio7411@gmail.com",
		"olajesuodunayo@gmail.com",
		"jnrmollar123@gmail.com",
		"jamiutobi18@gmail.com",
		"wizzyj2007@gmail.com",
		"eghosajegede52@gmail.com",
		"alesinladuselim@gmail.com",
	],
};

const REMINDER_JAMB_REGEX = /^\d{8,12}[A-Z]{2}$/i;

function getReminderSpreadsheet_() {
	return REMINDER_CONFIG.spreadsheetId
		? SpreadsheetApp.openById(REMINDER_CONFIG.spreadsheetId)
		: SpreadsheetApp.getActiveSpreadsheet();
}

function getReminderRegistrationsSheet_() {
	const ss = getReminderSpreadsheet_();
	const sheet = ss.getSheetByName(REMINDER_CONFIG.registrationsSheetName);
	if (!sheet) {
		throw new Error(
			`Sheet "${REMINDER_CONFIG.registrationsSheetName}" not found.`,
		);
	}
	return sheet;
}

/**
 * Finds column indexes dynamically from row 1 headers so it works with both
 * the Apps Script Sheet headers and exported Supabase CSV headers.
 */
function getReminderColumnMap_(headers) {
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
		reminderStatus: find(["reminder status", "reminder_status"]),
	};
}

/**
 * Builds Sets of already-submitted Registration IDs and Emails so we don't nag
 * students who already submitted. Uses REMINDER_CONFIG.verifiedSubmittedIds /
 * verifiedSubmittedEmails when provided; otherwise reads the "Submissions" sheet.
 */
function getSubmittedLookup_() {
	const ids = new Set();
	const emails = new Set();

	if (!REMINDER_CONFIG.skipAlreadySubmitted) {
		return { ids, emails, source: "disabled" };
	}

	const hasVerifiedList =
		(REMINDER_CONFIG.verifiedSubmittedIds &&
			REMINDER_CONFIG.verifiedSubmittedIds.length > 0) ||
		(REMINDER_CONFIG.verifiedSubmittedEmails &&
			REMINDER_CONFIG.verifiedSubmittedEmails.length > 0);

	if (hasVerifiedList) {
		for (const rawId of REMINDER_CONFIG.verifiedSubmittedIds || []) {
			const id = String(rawId || "").trim().toUpperCase();
			if (id) ids.add(id);
		}
		for (const rawEmail of REMINDER_CONFIG.verifiedSubmittedEmails || []) {
			const mail = String(rawEmail || "").trim().toLowerCase();
			if (mail) emails.add(mail);
		}
		return { ids, emails, source: "verifiedSubmittedIds/Emails override" };
	}

	const ss = getReminderSpreadsheet_();
	const subSheet = ss.getSheetByName(REMINDER_CONFIG.submissionsSheetName);
	if (!subSheet) {
		return { ids, emails, source: "no Submissions sheet" };
	}

	const values = subSheet.getDataRange().getValues();
	if (values.length <= 1) {
		return { ids, emails, source: "empty Submissions sheet" };
	}

	const cols = getReminderColumnMap_(values[0]);
	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		if (cols.matric >= 0) {
			const id = String(row[cols.matric] || "").trim().toUpperCase();
			if (id) ids.add(id);
		}
		if (cols.email >= 0) {
			const mail = String(row[cols.email] || "").trim().toLowerCase();
			if (mail) emails.add(mail);
		}
	}

	return { ids, emails, source: `"${REMINDER_CONFIG.submissionsSheetName}" sheet` };
}

/**
 * Matches the eligibility check from designathon-2027-broadcast.gs.
 */
function isValidReminderRegistrant_({ matricNumber, fullName, level }) {
	const matric = String(matricNumber || "").trim().toUpperCase();
	const name = String(fullName || "").trim();
	const lvl = String(level || "").trim();
	const is100Level = lvl.startsWith("100");
	const isJambReg = REMINDER_JAMB_REGEX.test(matric);
	const isCscMatric = matric.startsWith("CSC");

	if (!isJambReg && !isCscMatric) {
		return { valid: false, reason: "INVALID_DEPARTMENT" };
	}

	const nameParts = name.split(/\s+/).filter(Boolean);
	if (nameParts.length < 2) {
		return { valid: false, reason: "NEEDS_CORRECTION (single name)" };
	}

	if (isJambReg && !is100Level) {
		return { valid: false, reason: "NEEDS_CORRECTION (JAMB on non-100L)" };
	}

	return { valid: true, reason: "" };
}

/**
 * STEP 1 (DRY RUN): Preview who will receive the reminder email without sending anything.
 */
function previewSubmissionReminder() {
	const sheet = getReminderRegistrationsSheet_();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) {
		Logger.log("No registrations found.");
		return;
	}

	const cols = getReminderColumnMap_(values[0]);
	const submitted = getSubmittedLookup_();
	const seenEmails = new Set();
	const counts = {
		WILL_SEND: 0,
		ALREADY_SUBMITTED: 0,
		ALREADY_REMINDED: 0,
		DUPLICATE_EMAIL: 0,
		SKIPPED_INVALID: 0,
	};

	Logger.log(`Submitted lookup source: ${submitted.source} (${submitted.ids.size} IDs, ${submitted.emails.size} emails)`);

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const prevStatus =
			cols.reminderStatus >= 0
				? String(row[cols.reminderStatus] || "").trim()
				: "";

		if (!email || !email.includes("@")) continue;

		if (prevStatus.startsWith("SENT:")) {
			counts.ALREADY_REMINDED++;
			Logger.log(`Row ${i + 1} | [SKIP: ALREADY_REMINDED] | ${matricNumber} | ${fullName} | ${email}`);
			continue;
		}

		const matchedById = submitted.ids.has(matricNumber);
		const matchedByEmail = submitted.emails.has(email);
		if (matchedById || matchedByEmail) {
			counts.ALREADY_SUBMITTED++;
			const matchType =
				matchedById && matchedByEmail
					? "ID+Email"
					: matchedById
						? "ID"
						: "Email";
			Logger.log(
				`Row ${i + 1} | [SKIP: ALREADY_SUBMITTED (${matchType})] | ${matricNumber} | ${fullName} | ${email}`,
			);
			continue;
		}

		if (seenEmails.has(email)) {
			counts.DUPLICATE_EMAIL++;
			Logger.log(`Row ${i + 1} | [SKIP: DUPLICATE_EMAIL] | ${matricNumber} | ${fullName} | ${email}`);
			continue;
		}

		if (REMINDER_CONFIG.onlyValidRegistrants) {
			const check = isValidReminderRegistrant_({ matricNumber, fullName, level });
			if (!check.valid) {
				counts.SKIPPED_INVALID++;
				Logger.log(
					`Row ${i + 1} | [SKIP: ${check.reason}] | ${matricNumber} | ${fullName} | ${level} | ${email}`,
				);
				continue;
			}
		}

		seenEmails.add(email);
		counts.WILL_SEND++;
		Logger.log(`Row ${i + 1} | [WILL_SEND] | ${matricNumber} | ${fullName} | ${level} | ${email}`);
	}

	Logger.log(
		`SUMMARY -> WILL_SEND: ${counts.WILL_SEND}, ALREADY_SUBMITTED: ${counts.ALREADY_SUBMITTED}, ALREADY_REMINDED: ${counts.ALREADY_REMINDED}, DUPLICATE_EMAIL: ${counts.DUPLICATE_EMAIL}, SKIPPED_INVALID: ${counts.SKIPPED_INVALID}`,
	);
}

/**
 * OPTIONAL: Send a single test reminder email to `REMINDER_CONFIG.testRecipientEmail`
 * so you can verify the layout and links before emailing participants.
 */
function sendTestReminder() {
	sendSubmissionReminderEmail_({
		email: REMINDER_CONFIG.testRecipientEmail,
		fullName: "Test Participant",
		matricNumber: "CSC/2023/0001",
	});
	Logger.log(`Test reminder sent to ${REMINDER_CONFIG.testRecipientEmail}`);
}

/**
 * STEP 2: Send the submission reminder email to all eligible registrants
 * who have not yet submitted and have not yet been reminded.
 */
function sendSubmissionReminders() {
	const sheet = getReminderRegistrationsSheet_();
	const values = sheet.getDataRange().getValues();
	if (values.length <= 1) return;

	const cols = getReminderColumnMap_(values[0]);
	const submitted = getSubmittedLookup_();
	let statusColIndex = cols.reminderStatus;

	// Create "Reminder Status" column automatically if missing
	if (statusColIndex === -1) {
		statusColIndex = values[0].length;
		sheet.getRange(1, statusColIndex + 1).setValue("Reminder Status");
	}

	let sentCount = 0;
	const emailedThisRun = new Set();

	for (let i = 1; i < values.length; i++) {
		const row = values[i];
		const matricNumber = String(row[cols.matric] || "").trim().toUpperCase();
		const fullName = String(row[cols.fullName] || "").trim();
		const level = String(row[cols.level] || "").trim();
		const email = String(row[cols.email] || "").trim().toLowerCase();
		const alreadyReminded = String(row[statusColIndex] || "").trim();

		if (!email || !email.includes("@")) continue;
		if (alreadyReminded.startsWith("SENT:")) continue;
		if (submitted.ids.has(matricNumber) || submitted.emails.has(email)) continue;
		if (emailedThisRun.has(email)) continue;

		if (REMINDER_CONFIG.onlyValidRegistrants) {
			const check = isValidReminderRegistrant_({ matricNumber, fullName, level });
			if (!check.valid) continue;
		}

		try {
			sendSubmissionReminderEmail_({ email, fullName, matricNumber });

			emailedThisRun.add(email);
			sheet
				.getRange(i + 1, statusColIndex + 1)
				.setValue(`SENT:REMINDER (${new Date().toISOString().slice(0, 10)})`);
			sentCount++;
			Utilities.sleep(400); // Gentle pacing to avoid Gmail rate limits
		} catch (err) {
			Logger.log(`FAILED Row ${i + 1} (${email}): ${err}`);
			sheet.getRange(i + 1, statusColIndex + 1).setValue(`ERROR: ${err.message}`);
		}
	}

	Logger.log(`Reminder broadcast complete. Emails sent: ${sentCount}`);
}

// =============================================================================
// EMAIL TEMPLATE
// =============================================================================

function sendSubmissionReminderEmail_({ email, fullName, matricNumber }) {
	const subject =
		"Reminder: Submissions Are Open (Closes Dec 27) — NACOSS FUOYE Designathon 2027";

	const plainBody =
		`Hello ${fullName},\n\n` +
		`This is a friendly reminder that design submissions for the NACOSS FUOYE New Year Designathon 2027 are currently OPEN, and the deadline is approaching!\n\n` +
		`CLOSING DATE: ${REMINDER_CONFIG.closingDateLabel}\n` +
		`(Evaluation & Public Voting follows on ${REMINDER_CONFIG.votingDatesLabel}.)\n\n` +
		`Your Registered ID (use this exact ID when submitting): ${matricNumber}\n\n` +
		`QUICK CHECKLIST BEFORE YOU UPLOAD:\n` +
		`• Include all 3 official logos (NACOSS FUOYE, FUOYE, and The Binaries) — downloadable from the competition page.\n` +
		`• Format: PNG, JPEG, or JPG (any clear size, max 20 MB).\n` +
		`• Strictly 1 entry per registered participant.\n` +
		`• Don't wait until the last minute — upload early to avoid any network issues.\n\n` +
		`Submit your design here (select "2. Submit Design"):\n${REMINDER_CONFIG.submissionUrl}\n\n` +
		`Join the official WhatsApp group for updates:\n${REMINDER_CONFIG.whatsappGroupUrl}\n\n` +
		`If you have already submitted your design, please disregard this reminder.\n\n` +
		`Best of luck,\nNACOSS FUOYE — Department of Computer Science`;

	const htmlBody = `
      <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: auto; background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
         <div style="background: linear-gradient(135deg, #039133 0%, #026624 100%); padding: 28px 24px; text-align: center; color: #ffffff;">
            <p style="margin: 0 0 6px 0; font-size: 11px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #dcfce7;">
               NACOSS FUOYE &bull; New Year Designathon 2027
            </p>
            <h1 style="margin: 0; font-size: 22px; font-weight: 700;">Submission Reminder: Closes Dec 27</h1>
         </div>
         <div style="padding: 28px 24px; color: #334155; line-height: 1.6; font-size: 14px;">
            <p style="margin-top: 0;">Hello <strong>${escapeReminderHtml_(fullName)}</strong>,</p>
            <p>This is a friendly reminder that the submission portal for the <strong>NACOSS FUOYE New Year Designathon 2027</strong> is <strong>currently open</strong>, and the closing date is fast approaching!</p>

            <div style="background: #fffbeb; border-left: 3px solid #d97706; padding: 14px 18px; border-radius: 6px; margin: 18px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #b45309;">
                  Submission Deadline
               </p>
               <p style="margin: 0; font-size: 17px; font-weight: 700; color: #78350f;">
                  ${escapeReminderHtml_(REMINDER_CONFIG.closingDateLabel)}
               </p>
               <p style="margin: 6px 0 0 0; font-size: 12px; color: #92400e;">
                  Evaluation &amp; Public Voting takes place ${escapeReminderHtml_(REMINDER_CONFIG.votingDatesLabel)}.
               </p>
            </div>

            <div style="background: #f0fdf4; border-left: 3px solid #039133; padding: 14px 18px; border-radius: 6px; margin: 20px 0;">
               <p style="margin: 0 0 4px 0; font-size: 11px; font-weight: 700; text-transform: uppercase; color: #15803d;">
                  Your Registration ID (Use this to submit)
               </p>
               <p style="margin: 0; font-size: 19px; font-weight: 700; font-family: monospace; color: #052e16;">
                  ${escapeReminderHtml_(matricNumber)}
               </p>
            </div>

            <ul style="padding-left: 18px; margin: 16px 0; color: #475569;">
               <li>Include <strong>all 3 official logos</strong> (NACOSS FUOYE, FUOYE, and The Binaries) — downloadable from the competition page.</li>
               <li>Accepted formats: <strong>PNG, JPEG, or JPG</strong> (max <strong>20 MB</strong>).</li>
               <li>Strictly <strong>1 entry</strong> per registered student.</li>
               <li>Upload early to avoid any last-minute network issues before the portal closes.</li>
            </ul>

            <div style="text-align: center; margin: 24px 0;">
               <a href="${REMINDER_CONFIG.submissionUrl}" target="_blank" style="display: inline-block; background: #039133; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Submit Your Design &rarr;
               </a>
               <a href="${REMINDER_CONFIG.whatsappGroupUrl}" target="_blank" style="display: inline-block; background: #0f172a; color: #ffffff; padding: 12px 22px; border-radius: 8px; font-weight: 600; text-decoration: none; margin: 4px;">
                  Join WhatsApp Group
               </a>
            </div>

            <p style="font-size: 12px; color: #64748b; margin-bottom: 0;">
               If you have already submitted your entry, please disregard this reminder.
            </p>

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
		name: REMINDER_CONFIG.senderName,
		replyTo: REMINDER_CONFIG.replyTo,
	});
}

function escapeReminderHtml_(text) {
	if (text === null || text === undefined) return "";
	return String(text)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#039;");
}
