import ToviLoader from "@/components/loading/ToviLoader";

export default function UserLoadingPage() {
  return (
    <div className="min-h-page flex items-center justify-center bg-[var(--background)]" role="status" aria-live="polite">
      <ToviLoader size="md" text="A carregar perfil..." />
    </div>
  );
}
