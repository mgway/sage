import SharedRecipePage from './SharedRecipePage';
import {STATIC_ROUTE_ID} from '@/lib/appRoutes';

export function generateStaticParams() {
  return [{token: STATIC_ROUTE_ID}];
}

export default function Page() {
  return <SharedRecipePage />;
}
