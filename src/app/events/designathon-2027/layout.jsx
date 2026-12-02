import { buildPageMetadata } from '@/lib/site-config';

export const metadata = buildPageMetadata({
   title: 'NACOSS FUOYE New Year Designathon 2027',
   description:
      'Design the New Year. Inspire the Department. Official information, rules, judging criteria, timeline, and design submission portal for the NACOSS FUOYE New Year Designathon 2027.',
   pathname: '/events/designathon-2027',
});

export default function Designathon2027Layout({ children }) {
   return children;
}

