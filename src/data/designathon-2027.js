/**
 * Centralized configuration and static content for the
 * NACOSS FUOYE New Year Designathon 2027 competition.
 */

export const DESIGNATHON_CONFIG = {
   title: 'NACOSS FUOYE New Year Designathon 2027',
   shortTitle: 'New Year Designathon 2027',
   tagline: 'Design the New Year. Inspire the Department.',
   prizeAmount: '₦10,000',
   submissionOpenIso: '2026-12-06T00:00:00+01:00',
   submissionCloseIso: '2026-12-27T23:59:59+01:00',
   votingOpenIso: '2026-12-28T00:00:00+01:00',
   votingCloseIso: '2026-12-30T23:59:59+01:00',
   winnerAnnouncementIso: '2026-12-31T12:00:00+01:00',
   publicationIso: '2027-01-01T00:00:00+01:00',
   softwareDirectorWhatsapp: '2348114855342',
   whatsappGroupUrl: 'https://chat.whatsapp.com/EtfON4YWOiqIpyKpKy4bdt?s=sh&p=a&iam=2',
   whatsappChannelUrl: 'https://whatsapp.com/channel/0029VaikWEcGOj9fZKC4sK2N',
   contactEmail: 'nacossfuoye100@gmail.com',
   maxFileSizeBytes: 20 * 1024 * 1024, // 20 MB
   acceptedMimeTypes: ['image/png', 'image/jpeg'],
};

export const PRIZES = [
   {
      rank: '1st',
      title: 'First Place',
      reward: '₦10,000 Cash Prize + Certificate of Excellence',
      detail: 'Adopted as the department’s official New Year 2027 greeting with full designer credit.',
      highlight: true,
   },
   {
      rank: '2nd',
      title: 'Second Place',
      reward: 'Certificate of Excellence',
      detail: 'Official NACOSS FUOYE Second Place recognition and departmental feature.',
   },
   {
      rank: '3rd',
      title: 'Third Place',
      reward: 'Certificate of Excellence',
      detail: 'Official NACOSS FUOYE Third Place recognition and departmental feature.',
   },
   {
      rank: 'All',
      title: 'All Valid Participants',
      reward: 'Certificate of Participation',
      detail: 'Every student who submits a valid, original entry receives an official NACOSS FUOYE certificate.',
   },
];

export const TIMELINE_STAGES = [
   {
      id: 'announcement',
      activity: 'Competition Announcement',
      dateLabel: 'December 2, 2026',
      description: 'Official launch of the Designathon brief, rules, and brand resource pack.',
      startIso: '2026-12-02T00:00:00+01:00',
      endIso: '2026-12-02T23:59:59+01:00',
      activeLabel: 'Open',
   },
   {
      id: 'submission-opens',
      activity: 'Submission Opens',
      dateLabel: 'December 6, 2026',
      description: 'Eligible FUOYE Computer Science students can submit their original designs.',
      startIso: '2026-12-06T00:00:00+01:00',
      endIso: '2026-12-27T23:59:59+01:00',
      activeLabel: 'Open',
   },
   {
      id: 'submission-closes',
      activity: 'Submission Closes',
      dateLabel: 'December 27, 2026',
      description: 'Final deadline for uploading entries and design concept descriptions.',
      startIso: '2026-12-27T00:00:00+01:00',
      endIso: '2026-12-27T23:59:59+01:00',
      activeLabel: 'In progress',
      pastLabel: 'Closed',
   },
   {
      id: 'evaluation-voting',
      activity: 'Evaluation & Public Voting',
      dateLabel: 'December 28–30, 2026',
      description: 'Shortlisted entries are evaluated by judges (80%) and opened for public voting (20%).',
      startIso: '2026-12-28T00:00:00+01:00',
      endIso: '2026-12-30T23:59:59+01:00',
      activeLabel: 'In progress',
   },
   {
      id: 'winner-announcement',
      activity: 'Winner Announcement',
      dateLabel: 'December 31, 2026',
      description: 'Official announcement of the top three winners and certificate issuance.',
      startIso: '2026-12-31T00:00:00+01:00',
      endIso: '2026-12-31T23:59:59+01:00',
      activeLabel: 'In progress',
   },
   {
      id: 'official-publication',
      activity: 'Official New Year Publication',
      dateLabel: 'January 1, 2027',
      description: 'The winning design is published across official NACOSS FUOYE New Year channels.',
      startIso: '2027-01-01T00:00:00+01:00',
      endIso: '2027-01-01T23:59:59+01:00',
      activeLabel: 'In progress',
   },
];

export const CHALLENGE_POINTS = [
   'Celebrate the arrival of 2027.',
   'Represent the Computer Science Department, FUOYE.',
   'Communicate innovation, growth, excellence, and new beginnings.',
   'Include all three official logos (NACOSS FUOYE, FUOYE, and The Binaries).',
   'Be suitable for official departmental social media publication.',
];

export const BRAND_LOGOS = [
   {
      name: 'NACOSS FUOYE Logo',
      subtitle: 'Official Association PNG',
      src: '/nacossfuoye_logo.png',
      downloadName: 'NACOSS-FUOYE-Logo.png',
   },
   {
      name: 'FUOYE Logo',
      subtitle: 'Official University PNG',
      src: '/fuoye_logo.png',
      downloadName: 'FUOYE-Logo.png',
   },
   {
      name: 'The Binaries Logo',
      subtitle: '2026/2027 Administration PNG',
      src: '/the_binaries_logo.png',
      downloadName: 'The-Binaries-Logo.png',
   },
];

export const OFFICIAL_NAMES = [
   {
      label: 'Association',
      value: 'Nigeria Association of Computer Science Students (NACOSS)',
   },
   {
      label: 'University',
      value: 'Federal University Oye-Ekiti (FUOYE)',
   },
   {
      label: 'Administration',
      value: 'The Binaries 2026/2027',
      note: 'Can be shortened to The Binaries 26/27',
   },
];

export const BRAND_SWATCHES = [
   { name: 'Primary Green', hex: '#039133' },
   { name: 'Deep Green', hex: '#027A2B' },
   { name: 'Forest Night', hex: '#0E2A1A' },
   { name: 'Neon Mint', hex: '#00FF6D' },
   { name: 'Soft Mint', hex: '#CAFFCD' },
   { name: 'Slate Dark', hex: '#0F172A' },
   { name: 'Light Surface', hex: '#F8FAFC' },
];

export const TECHNICAL_SPECS = [
   { requirement: 'Accepted format', recommendation: 'PNG, JPEG, JPG' },
   { requirement: 'Dimensions / Size', recommendation: 'Any, as long as it is clear and well-sized' },
   { requirement: 'Colour', recommendation: 'Any (official brand colours optional)' },
   { requirement: 'Maximum upload size', recommendation: '20 MB' },
   { requirement: 'Entries per person', recommendation: '1 entry' },
   { requirement: 'Source file', recommendation: 'Only when requested' },
];

export const RULE_SECTIONS = [
   {
      id: 'eligibility',
      title: 'Eligibility',
      items: [
         'Open to all Computer Science students at the Federal University Oye-Ekiti (FUOYE).',
         'Participation is completely free.',
         'Individual entries only.',
         'One (1) submission per participant.',
      ],
   },
   {
      id: 'design-requirements',
      title: 'Design Requirements',
      items: [
         'The final design must be original.',
         'Any legitimate creative software or tool is permitted.',
         'AI tools and AI-generated assets are permitted.',
         'Plagiarism and unauthorised use of other people’s work are prohibited.',
         'Submitted work must be relevant to the competition brief.',
      ],
   },
   {
      id: 'submission-requirements',
      title: 'Technical & Submission Requirements',
      isTable: true,
   },
   {
      id: 'ownership-publication',
      title: 'Ownership & Publication',
      items: [
         'Participants retain ownership of their original designs.',
         'By submitting, participants grant NACOSS FUOYE permission to display entries for the competition and publish the winning design for departmental communication with appropriate credit.',
         'Entries cannot be modified after the deadline without administrator approval.',
      ],
   },
];

export const JUDGING_CRITERIA = [
   { criterion: 'Creativity and originality', score: 25 },
   { criterion: 'Visual appeal and aesthetics', score: 20 },
   { criterion: 'Typography and composition', score: 15 },
   { criterion: 'Relevance to the theme', score: 15 },
   { criterion: 'Departmental identity', score: 15 },
   { criterion: 'Technical execution', score: 10 },
];

export const VOTING_PROCESS_STEPS = [
   'Organisers review all submissions for eligibility.',
   'Eligible designs are shortlisted.',
   'Shortlisted designs are published in the public gallery when voting opens.',
   'Verified visitors vote for their preferred design (one vote per verified person; no paid votes or vote buying).',
   'Public votes are converted to a score out of 100 and combined with judges’ scores using the 80/20 formula.',
];

export const FAQ_ITEMS = [
   {
      q: 'Who can participate?',
      a: 'All Computer Science students at the Federal University Oye-Ekiti (FUOYE).',
   },
   {
      q: 'Is participation free?',
      a: 'Yes. Participation is completely free.',
   },
   {
      q: 'Can I use AI tools?',
      a: 'Yes. Participants can use any legitimate creative tool, including AI tools. The final design is what will be evaluated.',
   },
   {
      q: 'Can I submit multiple designs?',
      a: 'No. Each participant is permitted to submit one entry.',
   },
   {
      q: 'What do I stand to gain?',
      a: 'Every valid participant receives a Certificate of Participation. The top three receive Certificates of Excellence, and the overall winner receives ₦10,000.',
   },
   {
      q: 'How will the winner be selected?',
      a: 'Final results are based on 80% judges’ assessment and 20% public voting. Individual judges’ scores remain private until the competition ends.',
   },
   {
      q: 'Will my design be published?',
      a: 'Shortlisted designs will be displayed in the competition gallery. The winning design may be adopted as the department’s official New Year greeting with credit.',
   },
   {
      q: 'When will the winners be announced?',
      a: 'December 31, 2026, subject to the final approved schedule.',
   },
];

/**
 * Computes stage status dynamically against the current timestamp.
 */
export function getStageStatus(stage, now = new Date()) {
   const start = new Date(stage.startIso);
   const end = new Date(stage.endIso);

   if (now < start) return 'Upcoming';
   if (now >= start && now <= end) return stage.activeLabel || 'In progress';
   return stage.pastLabel || 'Completed';
}
