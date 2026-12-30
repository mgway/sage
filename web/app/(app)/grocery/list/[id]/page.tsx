import GroceryListPage from './GroceryListPage';
import {STATIC_ROUTE_ID} from '@/lib/appRoutes';

export function generateStaticParams() {
  return [{id: STATIC_ROUTE_ID}];
}

export default function Page() {
  return <GroceryListPage />;
}
