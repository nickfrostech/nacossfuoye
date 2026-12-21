'use client';

import { useState, useEffect, useMemo, useCallback } from 'react';
import Link from 'next/link';
import PageHeader from '@/components/PageHeader';
import { createClient } from '@/utils/supabase/client';
import {
   Check,
   ChevronLeft,
   ChevronRight,
   Download,
   ExternalLink,
   Loader2,
   Mail,
   Maximize2,
   MessageCircle,
   RefreshCw,
   Search,
   Star,
   Users,
   Image as ImageIcon,
   X,
} from 'lucide-react';

const STATUS_OPTIONS = ['pending', 'approved', 'rejected'];

function formatBytes(bytes) {
   if (!bytes) return '';
   const mb = bytes / (1024 * 1024);
   if (mb >= 1) return `${mb.toFixed(2)} MB`;
   return `${Math.round(bytes / 1024)} KB`;
}

function formatWhatsappHref(raw) {
   const digits = String(raw || '').replace(/\D/g, '');
   if (!digits) return null;
   if (digits.startsWith('234')) return `https://wa.me/${digits}`;
   if (digits.startsWith('0')) return `https://wa.me/234${digits.slice(1)}`;
   if (digits.length === 10) return `https://wa.me/234${digits}`;
   return `https://wa.me/${digits}`;
}

function getStatusBadgeClass(status) {
   switch (status) {
      case 'approved':
         return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'rejected':
         return 'bg-rose-50 text-rose-700 border-rose-200';
      default:
         return 'bg-amber-50 text-amber-700 border-amber-200';
   }
}

export default function AdminDesignathonPage() {
   const [loading, setLoading] = useState(true);
   const [refreshing, setRefreshing] = useState(false);
   const [errorMsg, setErrorMsg] = useState('');
   const [submissions, setSubmissions] = useState([]);
   const [registrationCount, setRegistrationCount] = useState(null);

   const [searchQuery, setSearchQuery] = useState('');
   const [filterTab, setFilterTab] = useState('all'); // all | shortlisted | pending | approved | rejected
   const [updatingId, setUpdatingId] = useState(null);
   const [lightboxIndex, setLightboxIndex] = useState(null);

   const fetchSubmissions = useCallback(async (isRefresh = false) => {
      if (isRefresh) setRefreshing(true);
      else setLoading(true);
      setErrorMsg('');

      try {
         const supabase = createClient();

         const [{ data: rows, error: subError }, { count: regCount }] = await Promise.all([
            supabase
               .from('designathon_submissions')
               .select('*')
               .order('entry_code', { ascending: true })
               .order('created_at', { ascending: true }),
            supabase
               .from('designathon_registrations')
               .select('*', { count: 'exact', head: true }),
         ]);

         if (subError) throw subError;

         setRegistrationCount(typeof regCount === 'number' ? regCount : null);

         const list = Array.isArray(rows) ? rows : [];
         const paths = list.map((item) => item.file_path).filter(Boolean);

         const signedUrlMap = new Map();
         if (paths.length > 0) {
            const { data: signedList, error: signError } = await supabase.storage
               .from('designathon-submissions')
               .createSignedUrls(paths, 3600);

            if (!signError && Array.isArray(signedList)) {
               signedList.forEach((entry, idx) => {
                  const key = entry.path || paths[idx];
                  if (key && entry.signedUrl) {
                     signedUrlMap.set(key, entry.signedUrl);
                  }
               });
            }
         }

         const hydrated = list.map((item, idx) => ({
            ...item,
            entryCode: item.entry_code || `NYD-${String(idx + 1).padStart(2, '0')}`,
            toolsList: Array.isArray(item.tools_used) ? item.tools_used : [],
            imageUrl: signedUrlMap.get(item.file_path) || null,
         }));

         setSubmissions(hydrated);
      } catch (err) {
         console.error('Failed to load designathon submissions:', err);
         setErrorMsg(err?.message || 'Unable to load submissions right now.');
      } finally {
         setLoading(false);
         setRefreshing(false);
      }
   }, []);

   useEffect(() => {
      fetchSubmissions(false);
   }, [fetchSubmissions]);

   const filteredSubmissions = useMemo(() => {
      const q = searchQuery.trim().toLowerCase();
      return submissions.filter((item) => {
         if (filterTab === 'shortlisted' && !item.is_shortlisted) return false;
         if (
            ['pending', 'approved', 'rejected'].includes(filterTab) &&
            (item.status || 'pending') !== filterTab
         ) {
            return false;
         }

         if (!q) return true;
         return (
            item.entryCode.toLowerCase().includes(q) ||
            String(item.full_name || '').toLowerCase().includes(q) ||
            String(item.matric_number || '').toLowerCase().includes(q) ||
            String(item.email || '').toLowerCase().includes(q) ||
            String(item.level || '').toLowerCase().includes(q) ||
            String(item.concept || '').toLowerCase().includes(q) ||
            item.toolsList.some((t) => String(t).toLowerCase().includes(q))
         );
      });
   }, [submissions, searchQuery, filterTab]);

   // Keyboard navigation inside lightbox
   useEffect(() => {
      if (lightboxIndex === null) return;
      const onKeyDown = (e) => {
         if (e.key === 'Escape') {
            setLightboxIndex(null);
         } else if (e.key === 'ArrowRight') {
            setLightboxIndex((prev) =>
               prev === null ? null : (prev + 1) % filteredSubmissions.length
            );
         } else if (e.key === 'ArrowLeft') {
            setLightboxIndex((prev) =>
               prev === null
                  ? null
                  : (prev - 1 + filteredSubmissions.length) % filteredSubmissions.length
            );
         }
      };
      document.addEventListener('keydown', onKeyDown);
      document.body.style.overflow = 'hidden';
      return () => {
         document.removeEventListener('keydown', onKeyDown);
         document.body.style.overflow = '';
      };
   }, [lightboxIndex, filteredSubmissions.length]);

   async function toggleShortlist(item) {
      setUpdatingId(item.id);
      try {
         const nextVal = !item.is_shortlisted;
         const supabase = createClient();
         const { error } = await supabase
            .from('designathon_submissions')
            .update({ is_shortlisted: nextVal })
            .eq('id', item.id);
         if (error) throw error;

         setSubmissions((prev) =>
            prev.map((row) =>
               row.id === item.id ? { ...row, is_shortlisted: nextVal } : row
            )
         );
      } catch (err) {
         console.error('Shortlist update failed:', err);
         setErrorMsg(err?.message || 'Failed to update shortlist status.');
      } finally {
         setUpdatingId(null);
      }
   }

   async function updateStatus(item, nextStatus) {
      setUpdatingId(item.id);
      try {
         const supabase = createClient();
         const { error } = await supabase
            .from('designathon_submissions')
            .update({ status: nextStatus })
            .eq('id', item.id);
         if (error) throw error;

         setSubmissions((prev) =>
            prev.map((row) =>
               row.id === item.id ? { ...row, status: nextStatus } : row
            )
         );
      } catch (err) {
         console.error('Status update failed:', err);
         setErrorMsg(err?.message || 'Failed to update status.');
      } finally {
         setUpdatingId(null);
      }
   }

   const counts = useMemo(() => {
      let shortlisted = 0;
      let approved = 0;
      let pending = 0;
      let rejected = 0;
      for (const s of submissions) {
         if (s.is_shortlisted) shortlisted++;
         const st = s.status || 'pending';
         if (st === 'approved') approved++;
         else if (st === 'rejected') rejected++;
         else pending++;
      }
      return { total: submissions.length, shortlisted, approved, pending, rejected };
   }, [submissions]);

   const activeLightboxItem =
      lightboxIndex !== null ? filteredSubmissions[lightboxIndex] : null;

   return (
      <div className="animate-in fade-in duration-500">
         <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <PageHeader
               title="Designathon 2027 Submissions"
               subtitle="Review uploaded designs, inspect designer details, and manage shortlisting."
            />
            <div className="flex flex-wrap items-center gap-2">
               <button
                  type="button"
                  onClick={() => fetchSubmissions(true)}
                  disabled={refreshing}
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-60"
               >
                  <RefreshCw size={15} className={refreshing ? 'animate-spin' : ''} />
                  Refresh
               </button>
               <Link
                  href="/events/designathon-2027/gallery"
                  target="_blank"
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 transition-colors"
               >
                  Public Gallery
                  <ExternalLink size={14} />
               </Link>
            </div>
         </div>

         {/* Stats Row */}
         <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-6">
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
               <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <ImageIcon size={14} className="text-emerald-600" />
                  Submitted
               </div>
               <p className="mt-2 text-2xl font-bold text-slate-900">{counts.total}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
               <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Users size={14} className="text-slate-500" />
                  Registered
               </div>
               <p className="mt-2 text-2xl font-bold text-slate-900">
                  {registrationCount ?? '—'}
               </p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
               <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Star size={14} className="text-amber-500" />
                  Shortlisted
               </div>
               <p className="mt-2 text-2xl font-bold text-slate-900">{counts.shortlisted}</p>
            </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4">
               <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
                  <Check size={14} className="text-emerald-600" />
                  Approved / Pending
               </div>
               <p className="mt-2 text-2xl font-bold text-slate-900">
                  {counts.approved}{' '}
                  <span className="text-sm font-medium text-slate-400">
                     / {counts.pending}
                  </span>
               </p>
            </div>
         </div>

         {/* Filters & Search */}
         <div className="mt-6 flex flex-col md:flex-row gap-3 md:items-center md:justify-between">
            <div className="flex flex-wrap gap-1.5">
               {[
                  { id: 'all', label: `All (${counts.total})` },
                  { id: 'shortlisted', label: `Shortlisted (${counts.shortlisted})` },
                  { id: 'pending', label: `Pending (${counts.pending})` },
                  { id: 'approved', label: `Approved (${counts.approved})` },
                  { id: 'rejected', label: `Rejected (${counts.rejected})` },
               ].map((tab) => (
                  <button
                     key={tab.id}
                     type="button"
                     onClick={() => setFilterTab(tab.id)}
                     className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        filterTab === tab.id
                           ? 'bg-slate-900 text-white'
                           : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                     }`}
                  >
                     {tab.label}
                  </button>
               ))}
            </div>

            <div className="relative w-full md:w-72">
               <Search
                  size={15}
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
               />
               <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search NYD code, name, matric..."
                  className="w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3.5 py-2 text-sm text-slate-800 placeholder:text-slate-400 focus:border-emerald-600 focus:outline-none"
               />
            </div>
         </div>

         {errorMsg && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
               {errorMsg}
            </div>
         )}

         {/* Grid */}
         {loading ? (
            <div className="flex flex-col items-center justify-center py-24 text-slate-500">
               <Loader2 size={28} className="animate-spin text-emerald-600 mb-3" />
               <p className="text-sm font-medium">Loading submitted designs...</p>
            </div>
         ) : filteredSubmissions.length === 0 ? (
            <div className="mt-8 rounded-2xl border border-dashed border-slate-300 bg-slate-50 p-12 text-center">
               <p className="text-sm font-medium text-slate-600">
                  No submissions match the current filter.
               </p>
            </div>
         ) : (
            <div className="mt-6 grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
               {filteredSubmissions.map((item, idx) => {
                  const waHref = formatWhatsappHref(item.whatsapp);
                  const isBusy = updatingId === item.id;

                  return (
                     <article
                        key={item.id}
                        className="flex flex-col rounded-2xl border border-slate-200 bg-white overflow-hidden shadow-xs"
                     >
                        {/* Artwork Preview */}
                        <div className="relative aspect-4/3 bg-slate-100 overflow-hidden group">
                           {item.imageUrl ? (
                              <>
                                 <img
                                    src={item.imageUrl}
                                    alt={`${item.entryCode} by ${item.full_name}`}
                                    className="w-full h-full object-contain bg-slate-950/95 cursor-zoom-in transition-transform duration-300 group-hover:scale-[1.02]"
                                    onClick={() => setLightboxIndex(idx)}
                                 />
                                 <button
                                    type="button"
                                    onClick={() => setLightboxIndex(idx)}
                                    className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg bg-slate-900/80 px-2.5 py-1.5 text-xs font-medium text-white backdrop-blur-xs hover:bg-slate-900"
                                 >
                                    <Maximize2 size={13} />
                                    Inspect
                                 </button>
                              </>
                           ) : (
                              <div className="flex h-full items-center justify-center text-xs text-slate-400">
                                 Image unavailable
                              </div>
                           )}

                           {/* Top badges */}
                           <div className="absolute top-3 left-3 flex items-center gap-1.5">
                              <span className="rounded-lg bg-slate-900/85 px-2.5 py-1 text-xs font-bold font-mono text-white backdrop-blur-xs">
                                 {item.entryCode}
                              </span>
                              <span
                                 className={`rounded-lg border px-2 py-0.5 text-[11px] font-semibold capitalize ${getStatusBadgeClass(
                                    item.status || 'pending'
                                 )}`}
                              >
                                 {item.status || 'pending'}
                              </span>
                           </div>

                           <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => toggleShortlist(item)}
                              title={
                                 item.is_shortlisted
                                    ? 'Remove from shortlist'
                                    : 'Add to shortlist'
                              }
                              className={`absolute top-3 right-3 rounded-lg p-1.5 backdrop-blur-xs transition-colors ${
                                 item.is_shortlisted
                                    ? 'bg-amber-400 text-slate-950'
                                    : 'bg-slate-900/70 text-white hover:bg-slate-900'
                              }`}
                           >
                              <Star
                                 size={15}
                                 fill={item.is_shortlisted ? 'currentColor' : 'none'}
                              />
                           </button>
                        </div>

                        {/* Metadata */}
                        <div className="flex flex-1 flex-col p-4">
                           <div className="flex items-start justify-between gap-2">
                              <div>
                                 <h3 className="text-base font-bold text-slate-900 leading-snug">
                                    {item.full_name}
                                 </h3>
                                 <p className="text-xs font-mono text-slate-500 mt-0.5">
                                    {item.matric_number} &bull; {item.level}
                                 </p>
                              </div>
                              {item.file_size ? (
                                 <span className="text-[11px] text-slate-400 shrink-0">
                                    {formatBytes(item.file_size)}
                                 </span>
                              ) : null}
                           </div>

                           <p className="mt-3 text-xs text-slate-600 leading-relaxed line-clamp-4">
                              {item.concept}
                           </p>

                           {item.toolsList.length > 0 && (
                              <div className="mt-3 flex flex-wrap gap-1.5">
                                 {item.toolsList.map((tool, tIdx) => (
                                    <span
                                       key={`${item.id}-tool-${tIdx}`}
                                       className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600"
                                    >
                                       {tool}
                                    </span>
                                 ))}
                              </div>
                           )}

                           {/* Contact + Actions */}
                           <div className="mt-auto pt-4 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                 <a
                                    href={`mailto:${item.email}`}
                                    title={item.email}
                                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                 >
                                    <Mail size={12} />
                                    Email
                                 </a>
                                 {waHref && (
                                    <a
                                       href={waHref}
                                       target="_blank"
                                       rel="noopener noreferrer"
                                       className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-emerald-700 hover:bg-emerald-50"
                                    >
                                       <MessageCircle size={12} />
                                       WhatsApp
                                    </a>
                                 )}
                                 {item.imageUrl && (
                                    <a
                                       href={item.imageUrl}
                                       download={item.file_name || `${item.entryCode}.png`}
                                       target="_blank"
                                       rel="noopener noreferrer"
                                       className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-50"
                                       title="Open original file"
                                    >
                                       <Download size={12} />
                                    </a>
                                 )}
                              </div>

                              <select
                                 value={item.status || 'pending'}
                                 disabled={isBusy}
                                 onChange={(e) => updateStatus(item, e.target.value)}
                                 aria-label={`Status for ${item.entryCode}`}
                                 className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700 focus:border-emerald-600 focus:outline-none disabled:opacity-50"
                              >
                                 {STATUS_OPTIONS.map((opt) => (
                                    <option key={opt} value={opt}>
                                       {opt.charAt(0).toUpperCase() + opt.slice(1)}
                                    </option>
                                 ))}
                              </select>
                           </div>
                        </div>
                     </article>
                  );
               })}
            </div>
         )}

         {/* Full-screen Lightbox */}
         {activeLightboxItem && (
            <div
               className="fixed inset-0 z-50 bg-slate-950/92 backdrop-blur-xs flex flex-col"
               onClick={() => setLightboxIndex(null)}
            >
               <div
                  className="flex items-center justify-between px-5 py-3 border-b border-white/10 text-white"
                  onClick={(e) => e.stopPropagation()}
               >
                  <div className="flex items-center gap-3 min-w-0">
                     <span className="rounded-md bg-emerald-600 px-2.5 py-1 text-xs font-bold font-mono">
                        {activeLightboxItem.entryCode}
                     </span>
                     <div className="truncate">
                        <p className="text-sm font-semibold truncate">
                           {activeLightboxItem.full_name}
                        </p>
                        <p className="text-xs text-slate-400 font-mono truncate">
                           {activeLightboxItem.matric_number} &bull; {activeLightboxItem.level}
                        </p>
                     </div>
                  </div>
                  <div className="flex items-center gap-2">
                     {activeLightboxItem.imageUrl && (
                        <a
                           href={activeLightboxItem.imageUrl}
                           target="_blank"
                           rel="noopener noreferrer"
                           className="inline-flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-1.5 text-xs font-medium text-white hover:bg-white/20"
                        >
                           <Download size={14} />
                           Open Full Size
                        </a>
                     )}
                     <button
                        type="button"
                        onClick={() => setLightboxIndex(null)}
                        className="rounded-lg bg-white/10 p-1.5 text-white hover:bg-white/20"
                        aria-label="Close lightbox"
                     >
                        <X size={18} />
                     </button>
                  </div>
               </div>

               <div
                  className="relative flex-1 flex items-center justify-center p-4 sm:p-8 overflow-hidden"
                  onClick={(e) => e.stopPropagation()}
               >
                  {filteredSubmissions.length > 1 && (
                     <button
                        type="button"
                        onClick={() =>
                           setLightboxIndex(
                              (lightboxIndex - 1 + filteredSubmissions.length) %
                                 filteredSubmissions.length
                           )
                        }
                        className="absolute left-4 z-10 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
                        aria-label="Previous submission"
                     >
                        <ChevronLeft size={22} />
                     </button>
                  )}

                  {activeLightboxItem.imageUrl && (
                     <img
                        src={activeLightboxItem.imageUrl}
                        alt={activeLightboxItem.entryCode}
                        className="max-h-full max-w-full object-contain rounded-lg shadow-2xl"
                     />
                  )}

                  {filteredSubmissions.length > 1 && (
                     <button
                        type="button"
                        onClick={() =>
                           setLightboxIndex((lightboxIndex + 1) % filteredSubmissions.length)
                        }
                        className="absolute right-4 z-10 rounded-full bg-white/10 p-2.5 text-white hover:bg-white/20"
                        aria-label="Next submission"
                     >
                        <ChevronRight size={22} />
                     </button>
                  )}
               </div>

               <div
                  className="px-6 py-4 border-t border-white/10 bg-slate-950/90 text-slate-300 text-xs max-h-36 overflow-y-auto"
                  onClick={(e) => e.stopPropagation()}
               >
                  <p className="max-w-4xl mx-auto leading-relaxed">
                     <strong className="text-white">Concept:</strong>{' '}
                     {activeLightboxItem.concept}
                  </p>
               </div>
            </div>
         )}
      </div>
   );
}
