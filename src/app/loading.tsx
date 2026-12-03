import { Spinner } from '@/components/LoadingState';

/** Next.js App Router route-segment loading screen fallback. */
export default function Loading() {
  return (
    <div
      role="status"
      aria-live="polite"
      className="flex min-h-[55vh] flex-col items-center justify-center gap-3 text-center"
    >
      <Spinner size={34} />
      <p className="text-sm font-bold text-muted">Memuatkan...</p>
    </div>
  );
}
