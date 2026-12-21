import { buildPageMetadata } from '@/lib/site-config';

export const metadata = buildPageMetadata({
   title: 'Designathon 2027 Entries Gallery',
   description:
      'Public blind showcase of NACOSS FUOYE New Year Designathon 2027 entries for judging and departmental WhatsApp channel voting.',
   pathname: '/events/designathon-2027/gallery',
});

export default function DesignathonGalleryLayout({ children }) {
   return children;
}

