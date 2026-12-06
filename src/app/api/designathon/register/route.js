import { NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { DESIGNATHON_CONFIG } from '@/data/designathon-2027';

const ALLOWED_LEVELS = new Set(['100 Level', '200 Level', '300 Level', '400 Level']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(request) {
   try {
      // Enforce registration deadline server-side (closes Dec 27, 2026 23:59:59 WAT)
      if (new Date() > new Date(DESIGNATHON_CONFIG.submissionCloseIso)) {
         return NextResponse.json(
            { status: 'closed', message: 'Registration closed on December 27, 2026.' },
            { status: 403 }
         );
      }

      const body = await request.json();

      const fullName = String(body?.fullName || '').trim();
      const matricNumber = String(body?.matricNumber || '').trim().toUpperCase();
      const level = String(body?.level || '').trim();
      const email = String(body?.email || '').trim().toLowerCase();
      const whatsapp = String(body?.whatsapp || '').trim();
      const rulesAgreed = Boolean(body?.rulesAgreed);

      if (!fullName || !matricNumber || !level || !email) {
         return NextResponse.json(
            { status: 'error', message: 'Please fill in all required fields.' },
            { status: 400 }
         );
      }

      if (!ALLOWED_LEVELS.has(level)) {
         return NextResponse.json(
            { status: 'error', message: 'Please select a valid level (100 Level – 400 Level).' },
            { status: 400 }
         );
      }

      if (!EMAIL_REGEX.test(email)) {
         return NextResponse.json(
            { status: 'error', message: 'Please enter a valid email address.' },
            { status: 400 }
         );
      }

      if (!rulesAgreed) {
         return NextResponse.json(
            { status: 'error', message: 'You must agree to the competition rules to register.' },
            { status: 400 }
         );
      }

      const scriptUrl =
         process.env.DESIGNATHON_APPS_SCRIPT_URL ||
         process.env.NEXT_PUBLIC_DESIGNATHON_APPS_SCRIPT_URL;
      if (!scriptUrl) {
         return NextResponse.json(
            { status: 'error', message: 'Designathon registration script URL is not configured yet.' },
            { status: 500 }
         );
      }

      const upstreamRes = await fetch(scriptUrl, {
         method: 'POST',
         redirect: 'follow',
         headers: { 'Content-Type': 'text/plain;charset=utf-8' },
         body: JSON.stringify({
            type: 'designathon_registration',
            fullName,
            matricNumber,
            level,
            email,
            whatsapp,
            rulesAgreed,
            timestamp: new Date().toISOString(),
         }),
      });

      const rawText = await upstreamRes.text();
      let result;
      try {
         result = JSON.parse(rawText);
      } catch {
         console.error('Unexpected Apps Script response:', rawText.slice(0, 300));
         return NextResponse.json(
            { status: 'error', message: 'Registration service returned an unexpected response. Please try again.' },
            { status: 502 }
         );
      }

      if (result.status === 'duplicate') {
         return NextResponse.json(
            {
               status: 'duplicate',
               registrationId: result.registrationId || null,
               message: result.message || 'This Matric / JAMB number or email is already registered.',
            },
            { status: 409 }
         );
      }

      if (result.status !== 'success') {
         return NextResponse.json(
            { status: 'error', message: result.message || 'Could not complete registration.' },
            { status: 500 }
         );
      }

      // Sync newly registered Matric/JAMB ID to Supabase so they can submit immediately
      const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
      const supabaseKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
      if (supabaseUrl && supabaseKey) {
         try {
            const supabase = createClient(supabaseUrl, supabaseKey);
            await supabase.from('designathon_registrations').insert([
               {
                  matric_number: matricNumber,
                  full_name: fullName,
                  email,
                  level,
                  whatsapp: whatsapp || null,
               },
            ]);
         } catch (syncErr) {
            console.warn('Could not sync registration to Supabase:', syncErr?.message);
         }
      }

      return NextResponse.json({
         status: 'success',
         registrationId: result.registrationId,
         studentEmailSent: Boolean(result.studentEmailSent),
      });
   } catch (err) {
      console.error('Designathon registration API error:', err);
      return NextResponse.json(
         { status: 'error', message: 'Unable to process registration right now. Please try again.' },
         { status: 500 }
      );
   }
}

