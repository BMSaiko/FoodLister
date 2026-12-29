import Link from 'next/link';
import EmptyState from '@/components/ui/EmptyState';

const linkClass =
  'inline-flex items-center justify-center gap-2 rounded-xl px-5 min-h-[44px] text-sm font-medium transition-colors';

export default function ProfileNotFound() {
  return (
    <EmptyState
      mascot="surpreendida"
      title="Não encontrámos este perfil"
      description="O perfil que procuras não existe ou é privado."
      action={
        <div className="flex flex-wrap items-center justify-center gap-3">
          <Link
            href="/restaurants"
            className={`${linkClass} bg-[var(--primary)] text-white hover:bg-[var(--primary-hover)]`}
          >
            Ver restaurantes
          </Link>
          <Link
            href="/"
            className={`${linkClass} border border-[var(--gray-200)] text-[var(--foreground)] hover:bg-[var(--background-secondary)]`}
          >
            Ir para o início
          </Link>
        </div>
      }
    />
  );
}