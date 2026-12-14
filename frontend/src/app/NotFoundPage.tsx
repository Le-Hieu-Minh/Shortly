import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="text-2xl font-semibold text-slate-900">Không tìm thấy trang</h1>
      <Link to="/" className="text-blue-600 underline focus-visible:outline-2">
        Về trang chủ
      </Link>
    </main>
  );
}
