import { NextResponse } from 'next/server';

export async function POST(request) {
   try {
      const body = await request.json();

      const fullName = String(body?.fullName || '').trim();
      const matricNumber = String(body?.matricNumber || '').trim().toUpperCase();
      const level = String(body?.level || '').trim();
      const email = String(body?.email || '').trim().toLowerCase();
      const fileName = String(body?.fileName || '').trim();
      const toolsUsed = Array.isArray(body?.toolsUsed) ? body.toolsUsed.join(', ') : String(body?.toolsUsed || '').trim();

      if (!fullName || !matricNumber || !email) {
         return NextResponse.json(
            { status: 'error', message: 'Missing notification fields.' },
            { status: 400 }
         );
      }

      const scriptUrl =
         process.env.DESIGNATHON_APPS_SCRIPT_URL ||
         process.env.NEXT_PUBLIC_DESIGNATHON_APPS_SCRIPT_URL;

      if (!scriptUrl) {
         return NextResponse.json({ status: 'skipped', studentEmailSent: false });
      }

      const upstreamRes = await fetch(scriptUrl, {
         method: 'POST',
         redirect: 'follow',
         headers: { 'Content-Type': 'text/plain;charset=utf-8' },
         body: JSON.stringify({
            type: 'submission_confirmation',
            fullName,
            matricNumber,
            level,
            email,
            fileName,
            toolsUsed,
            timestamp: new Date().toISOString(),
         }),
      });

      const rawText = await upstreamRes.text();
      try {
         const parsed = JSON.parse(rawText);
         return NextResponse.json({
            status: 'success',
            studentEmailSent: Boolean(parsed.studentEmailSent),
         });
      } catch {
         return NextResponse.json({ status: 'success', studentEmailSent: false });
      }
   } catch (err) {
      console.warn('Submission email notification error:', err);
      return NextResponse.json({ status: 'skipped', studentEmailSent: false });
   }
}

