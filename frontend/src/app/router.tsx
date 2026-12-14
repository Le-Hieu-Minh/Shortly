import { createBrowserRouter } from 'react-router';
import { HomePage } from '../features/home/pages/HomePage';
import { NotFoundPage } from './NotFoundPage';

// Route của các feature (auth, links, analytics…) được thêm ở Phase 8.
export const router = createBrowserRouter([
  { path: '/', element: <HomePage /> },
  { path: '*', element: <NotFoundPage /> },
]);
