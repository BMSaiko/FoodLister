import ToviLoader from "@/components/loading/ToviLoader";

export default function Loading() {
  return (
    <div className="flex items-center justify-center min-h-[60vh]" role="status" aria-live="polite">
      <ToviLoader size="md" text="A carregar..." />
    </div>
  );
}
