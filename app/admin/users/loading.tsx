import { AdminTableSkeleton } from "@/components/skeletons/AdminListSkeleton";

export default function Loading() {
  return (
    <AdminTableSkeleton
      title="Utilizadores"
      searchPlaceholder="Pesquisar..."
      columns={["Utilizador", "Reviews", "Listas", "Status", "Admin", "Criado", "Ações"]}
      headerInline
      titleClassName="text-2xl font-bold text-foreground"
      inputClassName="px-3 py-2 rounded-lg border text-sm bg-[var(--card-bg)] border-[var(--card-border)] text-[var(--foreground)]"
      cardClassName="rounded-xl border bg-[var(--card-bg)] border-[var(--card-border)]"
      thClassName="text-left p-4 text-xs font-medium uppercase tracking-[0.15em] text-white/30"
      trClassName="border-b border-white/5"
      tdClassName="p-4"
    />
  );
}
