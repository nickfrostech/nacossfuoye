'use client';

import { useState, useEffect, useRef, useMemo } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
   ArrowRight,
   Check,
   CheckCircle2,
   ChevronDown,
   Copy,
   Download,
   Loader2,
   Upload,
   X,
   AlertCircle,
} from 'lucide-react';
import { GroupBrainstorming } from '@esvigy/react';
import { createClient } from '@/utils/supabase/client';
import {
   DESIGNATHON_CONFIG,
   PRIZES,
   TIMELINE_STAGES,
   CHALLENGE_POINTS,
   BRAND_LOGOS,
   OFFICIAL_NAMES,
   BRAND_SWATCHES,
   TECHNICAL_SPECS,
   RULE_SECTIONS,
   JUDGING_CRITERIA,
   VOTING_PROCESS_STEPS,
   FAQ_ITEMS,
   getStageStatus,
} from '@/data/designathon-2027';

const LEVELS = ['100 Level', '200 Level', '300 Level', '400 Level'];
const MAX_CONCEPT_CHARS = 500;

function AccordionPanel({ isOpen, children }) {
   const innerRef = useRef(null);
   const [height, setHeight] = useState(0);

   useEffect(() => {
      if (!innerRef.current) return;
      if (isOpen) {
         setHeight(innerRef.current.scrollHeight);
      } else {
         setHeight(0);
      }
   }, [isOpen, children]);

   return (
      <div
         style={{
            height: `${height}px`,
            opacity: isOpen ? 1 : 0,
            overflow: 'hidden',
            transition: 'height 300ms cubic-bezier(0.22, 1, 0.36, 1), opacity 240ms ease',
         }}
      >
         <div ref={innerRef}>{children}</div>
      </div>
   );
}

function formatBytes(bytes) {
   if (!bytes) return '0 B';
   const mb = bytes / (1024 * 1024);
   if (mb >= 1) return `${mb.toFixed(2)} MB`;
   return `${Math.round(bytes / 1024)} KB`;
}

function getStatusTextClass(status) {
   switch (status) {
      case 'Open':
         return 'text-emerald-700';
      case 'In progress':
         return 'text-amber-700';
      case 'Closed':
         return 'text-rose-600';
      case 'Completed':
         return 'text-slate-500';
      default:
         return 'text-slate-400';
   }
}

export default function Designathon2027Page() {
   const [now, setNow] = useState(null);
   const [copiedHex, setCopiedHex] = useState(null);
   const [openRuleId, setOpenRuleId] = useState('eligibility');
   const [openFaqIdx, setOpenFaqIdx] = useState(0);

   // Active form tab: 'register' | 'submit'
   const [activeTab, setActiveTab] = useState('register');

   // --- TAB 1: Registration state ---
   const [regData, setRegData] = useState({
      fullName: '',
      matricNumber: '',
      level: '',
      email: '',
      whatsapp: '',
      rulesAgreed: false,
   });
   const [regError, setRegError] = useState('');
   const [isRegistering, setIsRegistering] = useState(false);
   const [regResult, setRegResult] = useState(null);
   const [copiedRegId, setCopiedRegId] = useState(false);

   // --- TAB 2: Submission state ---
   const fileInputRef = useRef(null);
   const [isDragging, setIsDragging] = useState(false);
   const [subData, setSubData] = useState({
      fullName: '',
      matricNumber: '',
      level: '',
      email: '',
      whatsapp: '',
      toolsUsed: '',
      concept: '',
      originalityConfirmed: false,
      rulesAgreed: false,
   });
   const [designFile, setDesignFile] = useState(null);
   const [previewUrl, setPreviewUrl] = useState(null);
   const [fileError, setFileError] = useState('');
   const [subError, setSubError] = useState('');
   const [isSubmitting, setIsSubmitting] = useState(false);
   const [uploadStatus, setUploadStatus] = useState('');
   const [submittedResult, setSubmittedResult] = useState(null);
   const [copiedSubRef, setCopiedSubRef] = useState(false);

   useEffect(() => {
      setNow(new Date());
      const interval = setInterval(() => setNow(new Date()), 1000);
      return () => clearInterval(interval);
   }, []);

   useEffect(() => {
      return () => {
         if (previewUrl) URL.revokeObjectURL(previewUrl);
      };
   }, [previewUrl]);

   const countdown = useMemo(() => {
      if (!now) return null;
      const openDate = new Date(DESIGNATHON_CONFIG.submissionOpenIso);
      const closeDate = new Date(DESIGNATHON_CONFIG.submissionCloseIso);

      let label = 'Submission closes in';
      let target = closeDate;

      if (now < openDate) {
         label = 'Submission opens in';
         target = openDate;
      } else if (now > closeDate) {
         return { label: 'Submission closed', expired: true, days: 0, hours: 0, minutes: 0, seconds: 0 };
      }

      const diffMs = Math.max(0, target.getTime() - now.getTime());
      return {
         label,
         expired: false,
         days: Math.floor(diffMs / (1000 * 60 * 60 * 24)),
         hours: Math.floor((diffMs / (1000 * 60 * 60)) % 24),
         minutes: Math.floor((diffMs / (1000 * 60)) % 60),
         seconds: Math.floor((diffMs / 1000) % 60),
      };
   }, [now]);

   const isSubmissionClosed = useMemo(() => {
      if (!now) return false;
      return now > new Date(DESIGNATHON_CONFIG.submissionCloseIso);
   }, [now]);

   const isSubmissionOpen = useMemo(() => {
      if (!now) return false;
      const openDate = new Date(DESIGNATHON_CONFIG.submissionOpenIso);
      const closeDate = new Date(DESIGNATHON_CONFIG.submissionCloseIso);
      return now >= openDate && now <= closeDate;
   }, [now]);

   const scrollToSection = (id, tab) => {
      if (tab) setActiveTab(tab);
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
   };

   const handleCopyHex = async (hex) => {
      try {
         await navigator.clipboard.writeText(hex);
         setCopiedHex(hex);
         setTimeout(() => setCopiedHex(null), 1600);
      } catch {
         // Clipboard unavailable
      }
   };

   const handleCopyValue = async (val, setter) => {
      if (!val) return;
      try {
         await navigator.clipboard.writeText(val);
         setter(true);
         setTimeout(() => setter(false), 2000);
      } catch {
         // Clipboard unavailable
      }
   };

   // --- Registration handlers ---
   const handleRegChange = (e) => {
      const { name, value, type, checked } = e.target;
      setRegData((prev) => ({
         ...prev,
         [name]: type === 'checkbox' ? checked : value,
      }));
      if (regError) setRegError('');
   };

   const handleRegister = async (e) => {
      e.preventDefault();
      setRegError('');

      if (!regData.fullName.trim() || !regData.matricNumber.trim() || !regData.level || !regData.email.trim()) {
         setRegError('Please fill in all required fields.');
         return;
      }

      if (!regData.rulesAgreed) {
         setRegError('Please agree to the competition rules before registering.');
         return;
      }

      setIsRegistering(true);

      try {
         const res = await fetch('/api/designathon/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
               fullName: regData.fullName.trim(),
               matricNumber: regData.matricNumber.trim().toUpperCase(),
               level: regData.level,
               email: regData.email.trim().toLowerCase(),
               whatsapp: regData.whatsapp.trim(),
               rulesAgreed: regData.rulesAgreed,
            }),
         });

         const data = await res.json();

         if (!res.ok) {
            setRegError(data.message || 'Unable to complete registration. Please try again.');
            return;
         }

         const confirmed = {
            registrationId: data.registrationId,
            fullName: regData.fullName.trim(),
            matricNumber: regData.matricNumber.trim().toUpperCase(),
            level: regData.level,
            email: regData.email.trim().toLowerCase(),
            whatsapp: regData.whatsapp.trim(),
            studentEmailSent: Boolean(data.studentEmailSent),
         };

         setRegResult(confirmed);

         // Pre-fill submission tab so they can submit seamlessly right after
         setSubData((prev) => ({
            ...prev,
            fullName: confirmed.fullName,
            matricNumber: confirmed.matricNumber,
            level: confirmed.level,
            email: confirmed.email,
            whatsapp: confirmed.whatsapp,
         }));
      } catch (err) {
         console.error('Registration error:', err);
         setRegError('Network error. Please check your internet connection and try again.');
      } finally {
         setIsRegistering(false);
      }
   };

   const handleResetReg = () => {
      setRegResult(null);
      setRegError('');
      setRegData({
         fullName: '',
         matricNumber: '',
         level: '',
         email: '',
         whatsapp: '',
         rulesAgreed: false,
      });
   };

   // --- Submission handlers ---
   const validateAndSetFile = (file) => {
      setFileError('');
      if (!file) return;

      if (!DESIGNATHON_CONFIG.acceptedMimeTypes.includes(file.type)) {
         setFileError('Please upload a PNG, JPEG, or JPG image.');
         return;
      }

      if (file.size > DESIGNATHON_CONFIG.maxFileSizeBytes) {
         setFileError(`File is too large (${formatBytes(file.size)}). Maximum size is 20 MB.`);
         return;
      }

      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setDesignFile(file);
      setPreviewUrl(URL.createObjectURL(file));
   };

   const handleRemoveFile = () => {
      if (previewUrl) URL.revokeObjectURL(previewUrl);
      setDesignFile(null);
      setPreviewUrl(null);
      setFileError('');
      if (fileInputRef.current) fileInputRef.current.value = '';
   };

   const handleSubChange = (e) => {
      const { name, value, type, checked } = e.target;
      setSubData((prev) => ({
         ...prev,
         [name]: type === 'checkbox' ? checked : value,
      }));
      if (subError) setSubError('');
   };

   const handleSubmitDesign = async (e) => {
      e.preventDefault();
      setSubError('');

      if (!subData.fullName.trim() || !subData.matricNumber.trim() || !subData.level || !subData.email.trim()) {
         setSubError('Please fill in all required participant fields.');
         return;
      }

      if (!designFile) {
         setSubError('Please upload your final design (PNG, JPEG, or JPG, max 20 MB).');
         return;
      }

      if (!subData.concept.trim() || subData.concept.trim().length < 15) {
         setSubError('Please briefly explain your design concept (at least 15 characters).');
         return;
      }

      if (subData.concept.trim().length > MAX_CONCEPT_CHARS) {
         setSubError(`Design concept must be ${MAX_CONCEPT_CHARS} characters or fewer.`);
         return;
      }

      if (!subData.originalityConfirmed || !subData.rulesAgreed) {
         setSubError('Please confirm originality and agree to the competition rules.');
         return;
      }

      setIsSubmitting(true);
      setUploadStatus('Verifying registration...');
      const referenceCode = subData.matricNumber.trim().toUpperCase();
      const normalizedEmail = subData.email.trim().toLowerCase();

      try {
         const supabase = createClient();

         // 1. Verify student is registered and hasn't already submitted (before uploading 20 MB file)
         const { data: eligibility, error: eligError } = await supabase.rpc(
            'check_designathon_eligibility',
            { p_matric: referenceCode }
         );

         if (eligError) {
            throw new Error('Could not verify your registration right now. Please try again.');
         }

         if (!eligibility?.registered) {
            setSubError(
               'This Matric / JAMB number is not registered yet. Please register on the "1. Register" tab first.'
            );
            return;
         }

         if (eligibility?.already_submitted) {
            setSubError(
               'A design has already been submitted for this Matric / JAMB number. Only 1 entry is permitted per participant.'
            );
            return;
         }

         // 2. Direct binary upload to Supabase Storage (handles up to 20 MB cleanly)
         setUploadStatus('Uploading your design...');
         const fileExt = designFile.name.split('.').pop()?.toLowerCase() || 'png';
         const safeMatric = referenceCode.replace(/[^a-zA-Z0-9_-]/g, '_');
         const storagePath = `designathon-2027/${safeMatric}_${Date.now()}.${fileExt}`;

         const { data: uploadData, error: uploadError } = await supabase.storage
            .from('designathon-submissions')
            .upload(storagePath, designFile, {
               upsert: false,
               contentType: designFile.type,
            });

         if (uploadError || !uploadData?.path) {
            throw new Error(uploadError?.message || 'Failed to upload design image. Please check your connection and try again.');
         }

         // 3. Save submission record to Supabase Postgres (enforces 1 entry per matric & email)
         setUploadStatus('Saving your entry...');
         const parsedTools = subData.toolsUsed
            .split(',')
            .map((t) => t.trim())
            .filter(Boolean);

         const { error: insertError } = await supabase.from('designathon_submissions').insert([
            {
               reference_code: referenceCode,
               matric_number: referenceCode,
               full_name: subData.fullName.trim(),
               level: subData.level,
               email: normalizedEmail,
               whatsapp: subData.whatsapp.trim() || null,
               tools_used: parsedTools,
               concept: subData.concept.trim(),
               file_path: uploadData.path,
               file_name: designFile.name,
               file_size: designFile.size,
               originality_confirmed: subData.originalityConfirmed,
               rules_agreed: subData.rulesAgreed,
            },
         ]);

         if (insertError) {
            if (insertError.code === '23505') {
               setSubError(
                  'An entry with this Matric / JAMB number or email has already been submitted.'
               );
               return;
            }
            if (insertError.code === '23503') {
               setSubError(
                  'This Matric / JAMB number is not registered yet. Please register on the "1. Register" tab first.'
               );
               return;
            }
            throw new Error(insertError.message || 'Could not save your submission. Please try again.');
         }

         // 4. Send confirmation email (best-effort)
         let emailSent = false;
         try {
            const notifyRes = await fetch('/api/designathon/notify-submission', {
               method: 'POST',
               headers: { 'Content-Type': 'application/json' },
               body: JSON.stringify({
                  fullName: subData.fullName.trim(),
                  matricNumber: referenceCode,
                  level: subData.level,
                  email: normalizedEmail,
                  fileName: designFile.name,
                  toolsUsed: parsedTools,
               }),
            });
            if (notifyRes.ok) {
               const notifyJson = await notifyRes.json();
               emailSent = Boolean(notifyJson.studentEmailSent);
            }
         } catch {
            // Non-blocking: submission is already safely saved in Supabase
         }

         setSubmittedResult({
            referenceCode,
            email: normalizedEmail,
            fileName: designFile.name,
            emailSent,
         });
      } catch (err) {
         console.error('Designathon submission error:', err);
         setSubError(err?.message || 'Unable to submit your design right now. Please try again.');
      } finally {
         setIsSubmitting(false);
         setUploadStatus('');
      }
   };

   const handleResetSub = () => {
      setSubmittedResult(null);
      setSubError('');
      setSubData({
         fullName: '',
         matricNumber: '',
         level: '',
         email: '',
         whatsapp: '',
         toolsUsed: '',
         concept: '',
         originalityConfirmed: false,
         rulesAgreed: false,
      });
      handleRemoveFile();
   };

   const whatsappHelpMsg = encodeURIComponent(
      `Hello Software Director, I am reaching out regarding sponsorship or enquiries for the NACOSS FUOYE New Year Designathon 2027.\n\n• Name / Organisation: \n• Purpose (Sponsorship / Enquiry): \n• Message: `
   );
   const whatsappHelpUrl = `https://wa.me/${DESIGNATHON_CONFIG.softwareDirectorWhatsapp}?text=${whatsappHelpMsg}`;

   return (
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-4 sm:pt-6 md:pt-8 pb-20">
         {/* 1. HERO */}
         <section className="relative overflow-hidden rounded-3xl md:rounded-[2.5rem] bg-emerald-800 p-7 sm:p-11 md:p-14 mb-16 text-white">
            <div className="absolute -right-8 -bottom-12 sm:-right-12 sm:-bottom-16 w-72 h-72 sm:w-96 sm:h-96 md:w-120 md:h-120 opacity-15 pointer-events-none select-none">
               <GroupBrainstorming
                  animated={true}
                  color="#ffffff"
                  secondaryColor="rgba(255,255,255,0.2)"
                  className="w-full h-full"
               />
            </div>

            <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-center">
               {/* Hero Copy */}
               <div className="lg:col-span-7 space-y-5">
                  <p className="text-xs sm:text-sm font-semibold tracking-widest uppercase text-emerald-200 font-nasalization">
                     NACOSS FUOYE &bull; New Year Designathon 2027
                  </p>

                  <h1 className="text-3xl sm:text-4xl md:text-5xl font-bold text-white tracking-tight leading-[1.12]">
                     Design the New Year. <br />
                     <span className="text-amber-300">Inspire the Department.</span>
                  </h1>

                  <p className="text-emerald-50/90 text-base sm:text-lg leading-relaxed max-w-2xl font-normal">
                     Create an original New Year 2027 celebration design representing the Computer Science Department. First prize wins <span className="font-semibold text-white">{DESIGNATHON_CONFIG.prizeAmount}</span>, and every valid participant receives a certificate of participation.
                  </p>

                  <div className="pt-1 flex flex-wrap items-center gap-3.5">
                     <button
                        type="button"
                        onClick={() => scrollToSection('participate', 'register')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white hover:bg-slate-100 text-emerald-900 font-semibold text-sm transition-all active:scale-95 cursor-pointer"
                     >
                        <span>Register Now</span>
                        <ArrowRight size={17} />
                     </button>

                     <button
                        type="button"
                        onClick={() => scrollToSection('participate', 'submit')}
                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-white/15 hover:bg-white/25 text-white font-semibold text-sm transition-all active:scale-95 cursor-pointer"
                     >
                        <span>Submit Design</span>
                     </button>

                     <Link
                        href="/events/designathon-2027/gallery"
                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl border border-white/25 hover:bg-white/10 text-white font-semibold text-sm transition-all active:scale-95"
                     >
                        <span>Entries Gallery</span>
                     </Link>
                  </div>
               </div>

               {/* Hero Countdown & Prize Summary */}
               <div className="lg:col-span-5">
                  <div className="rounded-3xl bg-white/10 backdrop-blur-md border border-white/15 p-5 sm:p-6 space-y-5">
                     <div className="flex items-baseline justify-between gap-4 pb-4 border-b border-white/15">
                        <div>
                           <p className="text-xs font-medium uppercase tracking-wider text-amber-300">
                              First Prize
                           </p>
                           <p className="text-3xl sm:text-4xl font-bold text-white tracking-tight mt-0.5">
                              {DESIGNATHON_CONFIG.prizeAmount}
                           </p>
                        </div>
                        <div className="text-right">
                           <p className="text-xs font-medium uppercase tracking-wider text-emerald-200">
                              Deadline
                           </p>
                           <p className="text-sm font-semibold text-white mt-0.5">
                              Dec 27, 2026
                           </p>
                        </div>
                     </div>

                     <div className="space-y-3">
                        <div className="flex items-center justify-between text-xs font-medium uppercase tracking-wider text-emerald-200">
                           <span>{countdown ? countdown.label : 'Competition Countdown'}</span>
                           <span className="text-amber-300">Free Entry</span>
                        </div>

                        {countdown && !countdown.expired ? (
                           <div className="grid grid-cols-4 gap-2 text-center">
                              {[
                                 { label: 'Days', value: countdown.days },
                                 { label: 'Hours', value: countdown.hours },
                                 { label: 'Mins', value: countdown.minutes },
                                 { label: 'Secs', value: countdown.seconds },
                              ].map((unit) => (
                                 <div key={unit.label} className="rounded-xl bg-slate-950/30 py-2.5 px-1 border border-white/10">
                                    <span className="block text-xl sm:text-2xl font-semibold text-white tabular-nums">
                                       {String(unit.value).padStart(2, '0')}
                                    </span>
                                    <span className="block text-[10px] font-medium uppercase tracking-wider text-emerald-200/85 mt-0.5">
                                       {unit.label}
                                    </span>
                                 </div>
                              ))}
                           </div>
                        ) : (
                           <p className="text-xs text-emerald-100 font-medium text-center py-2">
                              {countdown?.expired
                                 ? 'The submission window has closed.'
                                 : 'December 6 – December 27, 2026'}
                           </p>
                        )}
                     </div>
                  </div>
               </div>
            </div>
         </section>

         {/* EDITORIAL CONTENT CONTAINER */}
         <div className="max-w-4xl mx-auto space-y-20">
            {/* 2. ABOUT THE DESIGNATHON */}
            <section id="about" className="scroll-mt-24 space-y-8">
               <article className="space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Overview
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     About the Designathon
                  </h2>
                  <div className="space-y-4 text-slate-600 text-base leading-relaxed font-normal">
                     <p>
                        The NACOSS FUOYE New Year Designathon 2027 is a departmental creative competition organised to recognise and celebrate the creative talents of Computer Science students.
                     </p>
                     <p>
                        Participants are challenged to create an original New Year 2027 celebration design representing the identity, aspirations, and spirit of the Computer Science Department. The competition provides an opportunity for students to showcase their creativity, gain recognition, and contribute to the department&apos;s official New Year communication.
                     </p>
                     <p className="text-slate-800 font-medium">
                        Whether you are an experienced graphic designer or someone passionate about visual creativity, this is your opportunity to make an impact.
                     </p>
                  </div>
               </article>

               {/* Color-filled highlight cards side-by-side */}
               <div className="grid grid-cols-2 md:grid-cols-4 gap-3.5 sm:gap-4">
                  {[
                     {
                        label: 'Eligibility',
                        value: 'All FUOYE CS',
                        sub: '100L – 400L students',
                        bg: 'bg-emerald-50 text-emerald-950',
                        labelColor: 'text-emerald-700',
                     },
                     {
                        label: 'Entry Fee',
                        value: 'Free',
                        sub: 'Individual entries only',
                        bg: 'bg-amber-50 text-amber-950',
                        labelColor: 'text-amber-700',
                     },
                     {
                        label: 'Recognition',
                        value: 'Certificates',
                        sub: 'All valid participants',
                        bg: 'bg-sky-50 text-sky-950',
                        labelColor: 'text-sky-700',
                     },
                     {
                        label: 'Judging',
                        value: '80% / 20%',
                        sub: 'Judges & public vote',
                        bg: 'bg-violet-50 text-violet-950',
                        labelColor: 'text-violet-700',
                     },
                  ].map((item) => (
                     <div key={item.label} className={`p-5 rounded-2xl ${item.bg} space-y-1.5`}>
                        <p className={`text-[11px] font-semibold uppercase tracking-wider ${item.labelColor}`}>
                           {item.label}
                        </p>
                        <p className="text-lg sm:text-xl font-bold tracking-tight">
                           {item.value}
                        </p>
                        <p className="text-xs opacity-75 font-normal">
                           {item.sub}
                        </p>
                     </div>
                  ))}
               </div>
            </section>

            {/* 3. THE DESIGN CHALLENGE & RESOURCE PACK */}
            <section id="challenge" className="scroll-mt-24 space-y-8">
               <div className="space-y-4">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Brief
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     The Design Challenge
                  </h2>
                  <p className="text-slate-600 text-base leading-relaxed font-normal">
                     Create an official New Year 2027 celebration graphic for NACOSS FUOYE. Your design should:
                  </p>

                  <ul className="space-y-2.5 pl-5 list-disc text-slate-700 text-base font-normal marker:text-primary">
                     {CHALLENGE_POINTS.map((point) => (
                        <li key={point}>{point}</li>
                     ))}
                  </ul>
               </div>

               {/* Creative Freedom Note */}
               <blockquote className="border-l-2 border-primary pl-5 py-1 text-sm sm:text-base text-slate-600 font-normal leading-relaxed">
                  <span className="font-semibold text-slate-900">Creative freedom:</span> You are not limited to any single template. Explore any visual direction, composition, typography, or colour palette that best expresses 2027.
               </blockquote>

               {/* Resource Pack */}
               <div className="space-y-5 pt-2">
                  <h3 className="text-lg font-semibold text-slate-900">
                     Resource Pack &amp; Guidelines
                  </h3>

                  {/* Logo Downloads */}
                  <div className="space-y-3">
                     <p className="text-sm text-slate-600 font-normal">
                        <span className="font-semibold text-slate-900">Logos (Required):</span> All three official logos below must be included in your design.
                     </p>
                     <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
                        {BRAND_LOGOS.map((logo) => (
                           <div
                              key={logo.src}
                              className="p-4 rounded-2xl bg-slate-100/80 flex items-center justify-between gap-3"
                           >
                              <div className="flex items-center gap-3 min-w-0">
                                 <div className="w-11 h-11 rounded-xl bg-white p-1.5 flex items-center justify-center shrink-0">
                                    <Image
                                       src={logo.src}
                                       alt={logo.name}
                                       width={36}
                                       height={36}
                                       className="object-contain w-full h-full"
                                    />
                                 </div>
                                 <div className="min-w-0">
                                    <p className="text-sm font-semibold text-slate-900 truncate">
                                       {logo.name}
                                    </p>
                                    <p className="text-xs text-slate-500 font-normal truncate">
                                       {logo.subtitle}
                                    </p>
                                 </div>
                              </div>
                              <a
                                 href={logo.src}
                                 download={logo.downloadName}
                                 title={`Download ${logo.name}`}
                                 aria-label={`Download ${logo.name}`}
                                 className="inline-flex items-center justify-center p-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white transition-all active:scale-95 shrink-0"
                              >
                                 <Download size={15} />
                              </a>
                           </div>
                        ))}
                     </div>
                  </div>

                  {/* Inline Resource Guidelines */}
                  <dl className="divide-y divide-slate-200/80 text-sm sm:text-base">
                     <div className="py-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
                        <dt className="sm:w-28 shrink-0 font-semibold text-slate-900">
                           Names
                           <span className="block text-[11px] font-normal text-slate-400">Optional</span>
                        </dt>
                        <dd className="space-y-2.5 text-slate-600 font-normal flex-1">
                           <p>
                              Text names are optional. You may use creative variations (e.g. <span className="font-mono text-xs text-slate-800">THE_BINARIES</span>, hashtags, or <span className="font-mono text-xs text-slate-800">26/27</span>) as long as the identity stays accurate (click to copy):
                           </p>
                           <ul className="space-y-2">
                              {OFFICIAL_NAMES.map((item) => (
                                 <li key={item.value} className="flex flex-wrap items-center gap-x-2 gap-y-1">
                                    <button
                                       type="button"
                                       onClick={() => handleCopyHex(item.value)}
                                       className="inline-flex items-center gap-2 text-left text-sm font-medium text-slate-800 hover:text-primary transition-colors cursor-pointer"
                                    >
                                       <span>{item.value}</span>
                                       <span className="text-xs text-slate-400">
                                          {copiedHex === item.value ? (
                                             <span className="text-emerald-600 font-semibold">Copied</span>
                                          ) : (
                                             <Copy size={12} />
                                          )}
                                       </span>
                                    </button>
                                    {item.note && (
                                       <span className="text-xs text-slate-500">({item.note})</span>
                                    )}
                                 </li>
                              ))}
                           </ul>
                        </dd>
                     </div>
                     <div className="py-4 flex flex-col sm:flex-row sm:items-start gap-2 sm:gap-6">
                        <dt className="sm:w-28 shrink-0 font-semibold text-slate-900">Colour</dt>
                        <dd className="space-y-3 text-slate-600 font-normal flex-1">
                           <p>Any colour palette is welcome, or you can use our official colours (click to copy):</p>
                           <div className="flex flex-wrap items-center gap-2.5">
                              {BRAND_SWATCHES.map((swatch) => (
                                 <button
                                    key={swatch.hex}
                                    type="button"
                                    onClick={() => handleCopyHex(swatch.hex)}
                                    className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-white border border-slate-200 hover:border-primary/50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                                 >
                                    <span
                                       className="w-4 h-4 rounded-md border border-black/10 shrink-0"
                                       style={{ backgroundColor: swatch.hex }}
                                    />
                                    <span>{swatch.name}</span>
                                    <span className="font-mono text-slate-400">
                                       {copiedHex === swatch.hex ? (
                                          <span className="text-emerald-600 font-semibold">Copied</span>
                                       ) : (
                                          swatch.hex
                                       )}
                                    </span>
                                 </button>
                              ))}
                           </div>
                        </dd>
                     </div>

                     <div className="py-4 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
                        <dt className="sm:w-28 shrink-0 font-semibold text-slate-900">Size</dt>
                        <dd className="text-slate-600 font-normal">
                           Any dimensions, as long as your design is clear and well-sized.
                        </dd>
                     </div>

                     <div className="py-4 flex flex-col sm:flex-row sm:items-baseline gap-1 sm:gap-6">
                        <dt className="sm:w-28 shrink-0 font-semibold text-slate-900">Format</dt>
                        <dd className="text-slate-600 font-normal">
                           PNG, JPEG, JPG (maximum upload size: 20 MB).
                        </dd>
                     </div>
                  </dl>
               </div>
            </section>

            {/* 4. PRIZES & RECOGNITION (Linked List) */}
            <section id="awards" className="scroll-mt-24 space-y-8">
               <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Awards
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     Prizes &amp; Recognition
                  </h2>
               </div>

               <ol className="relative border-l-2 border-slate-200 ml-4 space-y-8">
                  {PRIZES.map((prize) => (
                     <li key={prize.rank} className="pl-8 relative">
                        <span
                           className={`absolute -left-[17px] top-0.5 w-8 h-8 rounded-full flex items-center justify-center text-[11px] font-semibold ${
                              prize.highlight
                                 ? 'bg-primary text-white ring-4 ring-emerald-50'
                                 : 'bg-slate-200 text-slate-700 ring-4 ring-slate-50'
                           }`}
                        >
                           {prize.rank}
                        </span>
                        <div className="space-y-1">
                           <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                              {prize.title} &mdash;{' '}
                              <span className={prize.highlight ? 'text-primary' : 'text-slate-700'}>
                                 {prize.reward}
                              </span>
                           </h3>
                           <p className="text-sm text-slate-600 font-normal leading-relaxed">
                              {prize.detail}
                           </p>
                        </div>
                     </li>
                  ))}
               </ol>
            </section>

            {/* 5. COMPETITION TIMELINE (Linked List) */}
            <section id="timeline" className="scroll-mt-24 space-y-8">
               <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Schedule
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     Competition Timeline
                  </h2>
               </div>

               <ol className="relative border-l-2 border-slate-200 ml-3 space-y-7">
                  {TIMELINE_STAGES.map((stage) => {
                     const status = now ? getStageStatus(stage, now) : 'Upcoming';
                     const isActive = status === 'Open' || status === 'In progress';

                     return (
                        <li key={stage.id} className="pl-7 relative">
                           <span
                              className={`absolute -left-[9px] top-1.5 w-4 h-4 rounded-full ring-4 ring-slate-50 ${
                                 isActive ? 'bg-primary' : 'bg-slate-300'
                              }`}
                           />
                           <div className="space-y-1">
                              <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                                 <span className="text-xs font-medium text-slate-500">
                                    {stage.dateLabel}
                                 </span>
                                 <span className={`text-xs font-semibold ${getStatusTextClass(status)}`}>
                                    &bull; {status}
                                 </span>
                              </div>
                              <h3 className="text-base sm:text-lg font-semibold text-slate-900">
                                 {stage.activity}
                              </h3>
                              <p className="text-sm text-slate-600 font-normal leading-relaxed">
                                 {stage.description}
                              </p>
                           </div>
                        </li>
                     );
                  })}
               </ol>
            </section>

            {/* 6. RULES & GUIDELINES (Animated Accordion) */}
            <section id="rules" className="scroll-mt-24 space-y-6">
               <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Guidelines
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     Rules &amp; Requirements
                  </h2>
               </div>

               <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  {RULE_SECTIONS.map((section) => {
                     const isOpen = openRuleId === section.id;
                     return (
                        <div key={section.id}>
                           <button
                              type="button"
                              onClick={() => setOpenRuleId(isOpen ? null : section.id)}
                              aria-expanded={isOpen}
                              className="w-full py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                           >
                              <span className="text-base sm:text-lg font-semibold text-slate-900 group-hover:text-primary transition-colors">
                                 {section.title}
                              </span>
                              <ChevronDown
                                 size={18}
                                 className={`shrink-0 ${isOpen ? 'text-primary' : 'text-slate-400'}`}
                                 style={{
                                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease',
                                 }}
                              />
                           </button>

                           <AccordionPanel isOpen={isOpen}>
                              <div className="pb-6">
                                 {section.isTable ? (
                                    <table className="w-full text-left border-collapse text-sm">
                                       <tbody className="divide-y divide-slate-100">
                                          {TECHNICAL_SPECS.map((row) => (
                                             <tr key={row.requirement}>
                                                <td className="py-2.5 pr-4 font-medium text-slate-500 w-44">
                                                   {row.requirement}
                                                </td>
                                                <td className="py-2.5 font-semibold text-slate-900">
                                                   {row.recommendation}
                                                </td>
                                             </tr>
                                          ))}
                                       </tbody>
                                    </table>
                                 ) : (
                                    <ul className="space-y-2 pl-5 list-disc text-sm sm:text-base text-slate-600 font-normal marker:text-primary">
                                       {section.items.map((item) => (
                                          <li key={item}>{item}</li>
                                       ))}
                                    </ul>
                                 )}
                              </div>
                           </AccordionPanel>
                        </div>
                     );
                  })}
               </div>
            </section>

            {/* 7. JUDGING & SCORING */}
            <section id="judging" className="scroll-mt-24 space-y-10">
               <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Evaluation
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     Judging &amp; Scoring
                  </h2>
                  <p className="text-slate-600 text-base font-normal">
                     Final scores combine <span className="font-semibold text-slate-800">80% Judges&apos; Assessment</span> and <span className="font-semibold text-slate-800">20% Public Voting</span>.
                  </p>
               </div>

               {/* Simple 80/20 Bar */}
               <div className="space-y-2.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm font-semibold">
                     <span className="text-emerald-800">Judges&apos; Assessment — 80%</span>
                     <span className="text-amber-700">Public Voting — 20%</span>
                  </div>
                  <div className="w-full h-3 rounded-full overflow-hidden flex bg-slate-200">
                     <div className="w-[80%] bg-primary h-full" />
                     <div className="w-[20%] bg-amber-500 h-full" />
                  </div>
               </div>

               {/* Criteria Table */}
               <div className="space-y-3">
                  <h3 className="text-lg font-semibold text-slate-900">
                     Judges&apos; Criteria (100 Points)
                  </h3>
                  <div className="divide-y divide-slate-200 border-t border-b border-slate-200 text-sm sm:text-base">
                     {JUDGING_CRITERIA.map((row) => (
                        <div key={row.criterion} className="py-3 flex items-center justify-between gap-4">
                           <span className="text-slate-700 font-normal">{row.criterion}</span>
                           <span className="font-semibold text-slate-900 tabular-nums">{row.score}</span>
                        </div>
                     ))}
                     <div className="py-3 flex items-center justify-between gap-4 font-semibold text-slate-900">
                        <span>Total</span>
                        <span className="text-primary tabular-nums">100</span>
                     </div>
                  </div>
               </div>

               {/* Evaluation Steps as Linked List */}
               <div className="space-y-4">
                  <h3 className="text-lg font-semibold text-slate-900">
                     How Shortlisting &amp; Scoring Works
                  </h3>
                  <ol className="relative border-l-2 border-slate-200 ml-3 space-y-5">
                     {VOTING_PROCESS_STEPS.map((step, i) => (
                        <li key={step} className="pl-7 relative text-sm sm:text-base text-slate-600 font-normal leading-relaxed">
                           <span className="absolute -left-[11px] top-0.5 w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 text-[11px] font-semibold flex items-center justify-center ring-4 ring-slate-50">
                              {i + 1}
                           </span>
                           {step}
                        </li>
                     ))}
                  </ol>
               </div>

               {/* Formula & Fair-play Left-Border Note */}
               <blockquote className="border-l-2 border-primary pl-5 py-1 space-y-1.5 text-sm text-slate-600 font-normal leading-relaxed">
                  <p className="text-slate-900 font-semibold">
                     Formula: Final = (Judges &times; 0.8) + (Public &times; 0.2)
                  </p>
                  <p>
                     Example: A Judges&apos; score of <span className="font-semibold text-slate-800">85</span> and a Public score of <span className="font-semibold text-slate-800">90</span> yields a final score of <span className="font-semibold text-slate-800">86</span>.
                  </p>
                  <p>
                     One vote per verified person. No paid votes or vote buying. Individual judges&apos; scores are not exposed before the competition ends.{' '}
                     <Link href="/events/designathon-2027/gallery" className="text-primary font-semibold hover:underline">
                        View Entries Gallery &rarr;
                     </Link>
                  </p>
               </blockquote>
            </section>

            {/* 8. COMBINED REGISTER & SUBMIT SECTION (TABBED) */}
            <section id="participate" className="scroll-mt-24 space-y-8">
               <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     Participate
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     {activeTab === 'register' ? 'Register for Designathon 2027' : 'Submit Your Design'}
                  </h2>
                  <p className="text-slate-600 text-base font-normal">
                     {activeTab === 'register'
                        ? 'Register first to get your official Registration ID and email confirmation.'
                        : 'Already registered? Upload your final New Year 2027 design below.'}
                  </p>
               </div>

               <div className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 border border-slate-200/80 space-y-8">
                  {/* Tab Switcher */}
                  <div className="p-1.5 rounded-2xl bg-slate-100 grid grid-cols-2 gap-1.5">
                     <button
                        type="button"
                        onClick={() => setActiveTab('register')}
                        className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                           activeTab === 'register'
                              ? 'bg-primary text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                        }`}
                     >
                        1. Register
                     </button>
                     <button
                        type="button"
                        onClick={() => setActiveTab('submit')}
                        className={`py-2.5 px-4 rounded-xl text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
                           activeTab === 'submit'
                              ? 'bg-primary text-white shadow-2xs'
                              : 'text-slate-600 hover:text-slate-900'
                        }`}
                     >
                        2. Submit Design
                     </button>
                  </div>

                  {/* TAB 1: REGISTRATION FORM */}
                  {activeTab === 'register' && (
                     isSubmissionClosed ? (
                        <div className="text-center py-10 space-y-4">
                           <h3 className="text-xl font-bold text-slate-900">
                              Registration Closed
                           </h3>
                           <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto font-normal leading-relaxed">
                              Registration and submissions for the NACOSS FUOYE New Year Designathon 2027 closed on <span className="font-semibold text-slate-900">December 27, 2026</span>. Stay tuned for evaluation, voting, and winner announcements!
                           </p>
                           <div className="pt-2">
                              <a
                                 href={DESIGNATHON_CONFIG.whatsappGroupUrl}
                                 target="_blank"
                                 rel="noopener noreferrer"
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-all"
                              >
                                 <span>Join WhatsApp Group for Updates</span>
                              </a>
                           </div>
                        </div>
                     ) : regResult ? (
                        <div className="text-center py-6 space-y-6">
                           <CheckCircle2 className="w-12 h-12 text-primary mx-auto" />
                           <div className="space-y-2">
                              <h3 className="text-2xl font-bold text-slate-900">
                                 You&apos;re Registered!
                              </h3>
                              <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto font-normal">
                                 Welcome, <span className="font-semibold text-slate-900">{regResult.fullName}</span>. Your spot in the NACOSS FUOYE New Year Designathon 2027 is confirmed.
                              </p>
                           </div>

                           <div className="max-w-sm mx-auto p-5 rounded-2xl bg-emerald-50 space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                                 Your Registration ID (Matric / JAMB No)
                              </p>
                              <div className="flex items-center justify-center gap-2">
                                 <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-900 tracking-wider">
                                    {regResult.registrationId}
                                 </span>
                                 <button
                                    type="button"
                                    onClick={() => handleCopyValue(regResult.registrationId, setCopiedRegId)}
                                    title="Copy Registration ID"
                                    className="p-2 rounded-xl bg-white text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                                 >
                                    {copiedRegId ? <Check size={16} /> : <Copy size={16} />}
                                 </button>
                              </div>
                              <p className="text-xs text-emerald-800 font-normal">
                                 {regResult.studentEmailSent
                                    ? `Confirmation email with event details & group link sent to ${regResult.email}.`
                                    : 'Save this ID for your design submission and certificate.'}
                              </p>
                           </div>

                           <div className="flex flex-wrap items-center justify-center gap-3">
                              <a
                                 href={DESIGNATHON_CONFIG.whatsappGroupUrl}
                                 target="_blank"
                                 rel="noopener noreferrer"
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-all"
                              >
                                 <span>Join WhatsApp Group</span>
                              </a>
                              <button
                                 type="button"
                                 onClick={() => setActiveTab('submit')}
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-all cursor-pointer"
                              >
                                 <span>Proceed to Submit Design</span>
                                 <ArrowRight size={15} />
                              </button>
                           </div>

                           <button
                              type="button"
                              onClick={handleResetReg}
                              className="text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900 underline cursor-pointer"
                           >
                              Register another participant
                           </button>
                        </div>
                     ) : (
                        <form onSubmit={handleRegister} className="space-y-6" noValidate>
                           <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                              <div className="sm:col-span-2">
                                 <label htmlFor="reg-fullName" className="block text-xs font-medium text-slate-700 mb-1.5">
                                    Full Name <span className="text-rose-500">*</span>
                                 </label>
                                 <input
                                    id="reg-fullName"
                                    name="fullName"
                                    type="text"
                                    required
                                    value={regData.fullName}
                                    onChange={handleRegChange}
                                    placeholder="Enter your full name"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                 />
                              </div>

                              <div>
                                 <label htmlFor="reg-matricNumber" className="block text-xs font-medium text-slate-700 mb-1.5">
                                    Matric / JAMB Reg Number <span className="text-rose-500">*</span>
                                 </label>
                                 <input
                                    id="reg-matricNumber"
                                    name="matricNumber"
                                    type="text"
                                    required
                                    value={regData.matricNumber}
                                    onChange={handleRegChange}
                                    placeholder="e.g. CSC/2023/001 or 202512345678AB"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white uppercase"
                                 />
                              </div>

                              <div>
                                 <label htmlFor="reg-level" className="block text-xs font-medium text-slate-700 mb-1.5">
                                    Level <span className="text-rose-500">*</span>
                                 </label>
                                 <select
                                    id="reg-level"
                                    name="level"
                                    required
                                    value={regData.level}
                                    onChange={handleRegChange}
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                 >
                                    <option value="">Select level</option>
                                    {LEVELS.map((lvl) => (
                                       <option key={lvl} value={lvl}>
                                          {lvl}
                                       </option>
                                    ))}
                                 </select>
                              </div>

                              <div>
                                 <label htmlFor="reg-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                                    Email Address <span className="text-rose-500">*</span>
                                 </label>
                                 <input
                                    id="reg-email"
                                    name="email"
                                    type="email"
                                    required
                                    value={regData.email}
                                    onChange={handleRegChange}
                                    placeholder="you@example.com"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                 />
                              </div>

                              <div>
                                 <label htmlFor="reg-whatsapp" className="block text-xs font-medium text-slate-700 mb-1.5">
                                    WhatsApp Number <span className="text-slate-400 font-normal">(Recommended)</span>
                                 </label>
                                 <input
                                    id="reg-whatsapp"
                                    name="whatsapp"
                                    type="tel"
                                    value={regData.whatsapp}
                                    onChange={handleRegChange}
                                    placeholder="e.g. 08012345678"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                 />
                              </div>
                           </div>

                           <label className="flex items-start gap-3 pt-2 cursor-pointer">
                              <input
                                 type="checkbox"
                                 name="rulesAgreed"
                                 checked={regData.rulesAgreed}
                                 onChange={handleRegChange}
                                 className="mt-1 w-4 h-4 rounded accent-primary shrink-0 cursor-pointer"
                              />
                              <span className="text-xs sm:text-sm text-slate-700 font-normal leading-relaxed">
                                 I confirm I am a Computer Science student at FUOYE and agree to the competition rules and guidelines. <span className="text-rose-500">*</span>
                              </span>
                           </label>

                           {regError && (
                              <p className="text-xs sm:text-sm font-medium text-rose-600 flex items-center gap-2">
                                 <AlertCircle size={16} className="shrink-0" />
                                 <span>{regError}</span>
                              </p>
                           )}

                           <button
                              type="submit"
                              disabled={isRegistering}
                              className="w-full py-3.5 px-6 rounded-2xl bg-primary hover:bg-primary-hover disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
                           >
                              {isRegistering ? (
                                 <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span>Registering...</span>
                                 </>
                              ) : (
                                 <>
                                    <span>Complete Registration</span>
                                    <ArrowRight size={17} />
                                 </>
                              )}
                           </button>
                        </form>
                     )
                  )}

                  {/* TAB 2: DESIGN SUBMISSION FORM */}
                  {activeTab === 'submit' && (
                     isSubmissionClosed ? (
                        <div className="text-center py-10 space-y-4">
                           <h3 className="text-xl font-bold text-slate-900">
                              Submissions Closed
                           </h3>
                           <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto font-normal leading-relaxed">
                              The submission window closed on <span className="font-semibold text-slate-900">December 27, 2026</span>. Entries are now moving to evaluation &amp; public voting (December 28–30, 2026).
                           </p>
                           <div className="pt-2">
                              <a
                                 href={DESIGNATHON_CONFIG.whatsappGroupUrl}
                                 target="_blank"
                                 rel="noopener noreferrer"
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-all"
                              >
                                 <span>Join WhatsApp Group for Updates</span>
                              </a>
                           </div>
                        </div>
                     ) : !isSubmissionOpen ? (
                        <div className="text-center py-10 space-y-4">
                           <h3 className="text-xl font-bold text-slate-900">
                              Design Submission Opens December 6, 2026
                           </h3>
                           <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto font-normal leading-relaxed">
                              Registration is open now. Register first to get your confirmation email and WhatsApp group link, then return here from <span className="font-semibold text-slate-900">December 6 – December 27, 2026</span> to upload your design.
                           </p>
                           <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                              <button
                                 type="button"
                                 onClick={() => setActiveTab('register')}
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-sm font-semibold transition-all cursor-pointer"
                              >
                                 <span>Go to Registration</span>
                                 <ArrowRight size={15} />
                              </button>
                              <a
                                 href={DESIGNATHON_CONFIG.whatsappGroupUrl}
                                 target="_blank"
                                 rel="noopener noreferrer"
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold transition-all"
                              >
                                 <span>Join WhatsApp Group</span>
                              </a>
                           </div>
                        </div>
                     ) : submittedResult ? (
                        <div className="text-center py-6 space-y-6">
                           <CheckCircle2 className="w-12 h-12 text-primary mx-auto" />
                           <div className="space-y-2">
                              <h3 className="text-2xl font-bold text-slate-900">
                                 Submission Successful
                              </h3>
                              <p className="text-sm sm:text-base text-slate-600 max-w-md mx-auto font-normal">
                                 Your design (<span className="font-medium text-slate-800">{submittedResult.fileName}</span>) has been received for the NACOSS FUOYE New Year Designathon 2027.
                              </p>
                           </div>

                           <div className="max-w-sm mx-auto p-5 rounded-2xl bg-emerald-50 space-y-2">
                              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                                 Submission Reference (Matric / JAMB No)
                              </p>
                              <div className="flex items-center justify-center gap-2">
                                 <span className="text-xl sm:text-2xl font-bold font-mono text-emerald-900 tracking-wider">
                                    {submittedResult.referenceCode}
                                 </span>
                                 <button
                                    type="button"
                                    onClick={() => handleCopyValue(submittedResult.referenceCode, setCopiedSubRef)}
                                    title="Copy Reference ID"
                                    className="p-2 rounded-xl bg-white text-emerald-700 hover:bg-emerald-100 transition-colors cursor-pointer"
                                 >
                                    {copiedSubRef ? <Check size={16} /> : <Copy size={16} />}
                                 </button>
                              </div>
                              <p className="text-xs text-emerald-800 font-normal">
                                 {submittedResult.emailSent
                                    ? `Confirmation email sent to ${submittedResult.email}.`
                                    : 'Keep this reference for future communication and certificate verification.'}
                              </p>
                           </div>

                           <div className="flex flex-wrap items-center justify-center gap-3">
                              <a
                                 href={DESIGNATHON_CONFIG.whatsappGroupUrl}
                                 target="_blank"
                                 rel="noopener noreferrer"
                                 className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-semibold transition-all"
                              >
                                 <span>Join WhatsApp Group</span>
                              </a>
                           </div>

                           <button
                              type="button"
                              onClick={handleResetSub}
                              className="text-xs sm:text-sm font-semibold text-slate-500 hover:text-slate-900 underline cursor-pointer"
                           >
                              Submit another response
                           </button>
                        </div>
                     ) : (
                        <form onSubmit={handleSubmitDesign} className="space-y-8" noValidate>
                           {/* Participant Information */}
                           <div className="space-y-4">
                              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-900">
                                 Participant Information
                              </h3>

                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                 <div className="sm:col-span-2">
                                    <label htmlFor="sub-fullName" className="block text-xs font-medium text-slate-700 mb-1.5">
                                       Full Name <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                       id="sub-fullName"
                                       name="fullName"
                                       type="text"
                                       required
                                       value={subData.fullName}
                                       onChange={handleSubChange}
                                       placeholder="Enter your full name"
                                       className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                    />
                                 </div>

                                 <div>
                                    <label htmlFor="sub-matricNumber" className="block text-xs font-medium text-slate-700 mb-1.5">
                                       Matric / JAMB Reg Number <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                       id="sub-matricNumber"
                                       name="matricNumber"
                                       type="text"
                                       required
                                       value={subData.matricNumber}
                                       onChange={handleSubChange}
                                       placeholder="e.g. CSC/2023/001 or 202512345678AB"
                                       className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white uppercase"
                                    />
                                 </div>

                                 <div>
                                    <label htmlFor="sub-level" className="block text-xs font-medium text-slate-700 mb-1.5">
                                       Level <span className="text-rose-500">*</span>
                                    </label>
                                    <select
                                       id="sub-level"
                                       name="level"
                                       required
                                       value={subData.level}
                                       onChange={handleSubChange}
                                       className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                    >
                                       <option value="">Select level</option>
                                       {LEVELS.map((lvl) => (
                                          <option key={lvl} value={lvl}>
                                             {lvl}
                                          </option>
                                       ))}
                                    </select>
                                 </div>

                                 <div>
                                    <label htmlFor="sub-email" className="block text-xs font-medium text-slate-700 mb-1.5">
                                       Email Address <span className="text-rose-500">*</span>
                                    </label>
                                    <input
                                       id="sub-email"
                                       name="email"
                                       type="email"
                                       required
                                       value={subData.email}
                                       onChange={handleSubChange}
                                       placeholder="you@example.com"
                                       className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                    />
                                 </div>

                                 <div>
                                    <label htmlFor="sub-whatsapp" className="block text-xs font-medium text-slate-700 mb-1.5">
                                       WhatsApp Number <span className="text-slate-400 font-normal">(Recommended)</span>
                                    </label>
                                    <input
                                       id="sub-whatsapp"
                                       name="whatsapp"
                                       type="tel"
                                       value={subData.whatsapp}
                                       onChange={handleSubChange}
                                       placeholder="e.g. 08012345678"
                                       className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                    />
                                 </div>
                              </div>
                           </div>

                           {/* Design Upload & Concept */}
                           <div className="space-y-4 pt-6 border-t border-slate-100">
                              <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-900">
                                 Your Design
                              </h3>

                              <div>
                                 <label className="block text-xs font-medium text-slate-700 mb-1.5">
                                    Upload Design <span className="text-rose-500">*</span>
                                 </label>

                                 {!designFile ? (
                                    <div
                                       onDragOver={(e) => {
                                          e.preventDefault();
                                          setIsDragging(true);
                                       }}
                                       onDragLeave={() => setIsDragging(false)}
                                       onDrop={(e) => {
                                          e.preventDefault();
                                          setIsDragging(false);
                                          validateAndSetFile(e.dataTransfer.files?.[0]);
                                       }}
                                       onClick={() => fileInputRef.current?.click()}
                                       className={`rounded-2xl border-2 border-dashed p-7 text-center transition-colors cursor-pointer ${
                                          isDragging
                                             ? 'border-primary bg-emerald-50/70'
                                             : 'border-slate-300 hover:border-primary bg-slate-50/60'
                                       }`}
                                    >
                                       <Upload size={22} className="mx-auto mb-2.5 text-primary" />
                                       <p className="text-sm font-semibold text-slate-800">
                                          Drag and drop or <span className="text-primary underline">browse files</span>
                                       </p>
                                       <p className="text-xs text-slate-500 font-normal mt-1">
                                          PNG, JPEG, JPG &bull; Max 20 MB
                                       </p>
                                       <input
                                          ref={fileInputRef}
                                          type="file"
                                          accept="image/png,image/jpeg"
                                          onChange={(e) => validateAndSetFile(e.target.files?.[0])}
                                          className="hidden"
                                       />
                                    </div>
                                 ) : (
                                    <div className="rounded-2xl bg-slate-50 p-4 flex items-center gap-4">
                                       {previewUrl && (
                                          <div className="w-20 h-24 rounded-xl overflow-hidden bg-white border border-slate-200 shrink-0">
                                             <img
                                                src={previewUrl}
                                                alt="Uploaded design preview"
                                                className="w-full h-full object-cover"
                                             />
                                          </div>
                                       )}
                                       <div className="flex-1 min-w-0">
                                          <p className="text-sm font-semibold text-slate-900 truncate">
                                             {designFile.name}
                                          </p>
                                          <p className="text-xs text-slate-500 font-normal">
                                             {formatBytes(designFile.size)}
                                          </p>
                                       </div>
                                       <button
                                          type="button"
                                          onClick={handleRemoveFile}
                                          className="p-2 rounded-xl text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                                          aria-label="Remove file"
                                       >
                                          <X size={16} />
                                       </button>
                                    </div>
                                 )}

                                 {fileError && (
                                    <p className="mt-2 text-xs font-medium text-rose-600 flex items-center gap-1.5">
                                       <AlertCircle size={14} />
                                       <span>{fileError}</span>
                                    </p>
                                 )}
                              </div>

                              <div>
                                 <label htmlFor="sub-toolsUsed" className="block text-xs font-medium text-slate-700 mb-1.5">
                                    Tools Used <span className="text-slate-400 font-normal">(Comma-separated)</span>
                                 </label>
                                 <input
                                    id="sub-toolsUsed"
                                    name="toolsUsed"
                                    type="text"
                                    value={subData.toolsUsed}
                                    onChange={handleSubChange}
                                    placeholder="e.g. Figma, Photoshop, Canva, Illustrator"
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white"
                                 />
                              </div>

                              <div>
                                 <div className="flex items-center justify-between mb-1.5">
                                    <label htmlFor="sub-concept" className="block text-xs font-medium text-slate-700">
                                       Design Concept <span className="text-rose-500">*</span>
                                    </label>
                                    <span
                                       className={`text-[11px] tabular-nums ${
                                          subData.concept.length >= MAX_CONCEPT_CHARS
                                             ? 'text-rose-600 font-semibold'
                                             : 'text-slate-400'
                                       }`}
                                    >
                                       {subData.concept.length} / {MAX_CONCEPT_CHARS}
                                    </span>
                                 </div>
                                 <textarea
                                    id="sub-concept"
                                    name="concept"
                                    rows={4}
                                    required
                                    maxLength={MAX_CONCEPT_CHARS}
                                    value={subData.concept}
                                    onChange={handleSubChange}
                                    placeholder="Briefly explain the idea behind your design (max 500 characters)..."
                                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:border-primary focus:ring-2 focus:ring-primary/15 outline-none text-sm text-slate-900 bg-white resize-y"
                                 />
                              </div>
                           </div>

                           {/* Declarations */}
                           <div className="space-y-3 pt-4 border-t border-slate-100">
                              <label className="flex items-start gap-3 cursor-pointer">
                                 <input
                                    type="checkbox"
                                    name="originalityConfirmed"
                                    checked={subData.originalityConfirmed}
                                    onChange={handleSubChange}
                                    className="mt-1 w-4 h-4 rounded accent-primary shrink-0 cursor-pointer"
                                 />
                                 <span className="text-xs sm:text-sm text-slate-700 font-normal leading-relaxed">
                                    I confirm that this is my original work and I have permission to use all included assets. <span className="text-rose-500">*</span>
                                 </span>
                              </label>

                              <label className="flex items-start gap-3 cursor-pointer">
                                 <input
                                    type="checkbox"
                                    name="rulesAgreed"
                                    checked={subData.rulesAgreed}
                                    onChange={handleSubChange}
                                    className="mt-1 w-4 h-4 rounded accent-primary shrink-0 cursor-pointer"
                                 />
                                 <span className="text-xs sm:text-sm text-slate-700 font-normal leading-relaxed">
                                    I agree to the competition rules and submission guidelines. <span className="text-rose-500">*</span>
                                 </span>
                              </label>
                           </div>

                           {subError && (
                              <p className="text-xs sm:text-sm font-medium text-rose-600 flex items-center gap-2">
                                 <AlertCircle size={16} className="shrink-0" />
                                 <span>{subError}</span>
                              </p>
                           )}

                           <button
                              type="submit"
                              disabled={isSubmitting}
                              className="w-full py-3.5 px-6 rounded-2xl bg-primary hover:bg-primary-hover disabled:opacity-60 text-white font-semibold text-sm sm:text-base transition-all active:scale-[0.99] flex items-center justify-center gap-2 cursor-pointer"
                           >
                              {isSubmitting ? (
                                 <>
                                    <Loader2 size={18} className="animate-spin" />
                                    <span>{uploadStatus || 'Submitting...'}</span>
                                 </>
                              ) : (
                                 <>
                                    <span>Submit Entry</span>
                                    <ArrowRight size={17} />
                                 </>
                              )}
                           </button>
                        </form>
                     )
                  )}
               </div>
            </section>

            {/* 9. FAQ (Animated Accordion) */}
            <section id="faq" className="scroll-mt-24 space-y-6">
               <div className="space-y-2">
                  <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                     FAQ
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-bold text-slate-900 tracking-tight">
                     Frequently Asked Questions
                  </h2>
               </div>

               <div className="divide-y divide-slate-200 border-t border-b border-slate-200">
                  {FAQ_ITEMS.map((item, idx) => {
                     const isOpen = openFaqIdx === idx;
                     return (
                        <div key={item.q}>
                           <button
                              type="button"
                              onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                              aria-expanded={isOpen}
                              className="w-full py-4 sm:py-5 flex items-center justify-between gap-4 text-left cursor-pointer group"
                           >
                              <span className="text-sm sm:text-base font-semibold text-slate-900 group-hover:text-primary transition-colors">
                                 {item.q}
                              </span>
                              <ChevronDown
                                 size={18}
                                 className={`shrink-0 ${isOpen ? 'text-primary' : 'text-slate-400'}`}
                                 style={{
                                    transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 300ms cubic-bezier(0.22, 1, 0.36, 1), color 200ms ease',
                                 }}
                              />
                           </button>
                           <AccordionPanel isOpen={isOpen}>
                              <p className="pb-5 text-sm sm:text-base text-slate-600 font-normal leading-relaxed">
                                 {item.a}
                              </p>
                           </AccordionPanel>
                        </div>
                     );
                  })}
               </div>
            </section>

            {/* 10. SPONSORSHIP & ENQUIRIES */}
            <section className="border-l-2 border-primary pl-5 py-1 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
               <div>
                  <h3 className="text-base font-semibold text-slate-900">
                     Sponsorship &amp; Enquiries
                  </h3>
                  <p className="text-sm text-slate-600 font-normal">
                     Interested in sponsoring the Designathon or have enquiries? Reach out to the Software Director or send us an email.
                  </p>
               </div>
               <div className="flex flex-wrap items-center gap-4 text-sm font-semibold shrink-0">
                  <a
                     href={whatsappHelpUrl}
                     target="_blank"
                     rel="noopener noreferrer"
                     className="text-primary hover:underline"
                  >
                     Message Software Director &rarr;
                  </a>
                  <a
                     href={`mailto:${DESIGNATHON_CONFIG.contactEmail}`}
                     className="text-slate-700 hover:text-primary hover:underline"
                  >
                     {DESIGNATHON_CONFIG.contactEmail}
                  </a>
               </div>
            </section>
         </div>
      </main>
   );
}
