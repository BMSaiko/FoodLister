'use client';

import { useState } from 'react';
import { useAdminUsers } from '@/hooks/admin/useAdminUsers';
import UsersTable from '@/components/admin/UsersTable';
import { usePageTitle } from "@/hooks/usePageTitle";
import { AdminTableSkeleton } from '@/components/skeletons/AdminListSkeleton';

export default function AdminUsersPage() {
  usePageTitle("Admin · Utilizadores - FoodLister");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const { users, total, loading, error, refresh } = useAdminUsers(page, 20, search);
  const totalPages = Math.ceil(total / 20);

  if (loading) {
    return (
      <AdminTableSkeleton
        title="Utilizadores"
        searchPlaceholder="Pesquisar..."
        searchValue={search}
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

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold" style={{ color: 'var(--foreground)' }}>Utilizadores</h1>
        <div className="flex items-center gap-3">
          <input type="text" placeholder="Pesquisar..." value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="px-3 py-2 rounded-lg border text-sm" style={{ borderColor: 'var(--card-border)', backgroundColor: 'var(--card-bg)', color: 'var(--foreground)' }} />
        </div>
      </div>
      {error && <p className="text-red-500 text-sm">Erro: {error}</p>}
      <div className="rounded-xl border" style={{ backgroundColor: 'var(--card-bg)', borderColor: 'var(--card-border)' }}>
        <UsersTable users={users} onRefresh={refresh} />
      </div>
      {totalPages > 1 && (
        <div className="flex justify-center gap-2">
          <button disabled={page <= 1} onClick={() => setPage(p => p - 1)} className="px-3 py-1 rounded border text-sm disabled:opacity-50" style={{ borderColor: 'var(--card-border)' }}>Anterior</button>
          <span className="px-3 py-1 text-sm" style={{ color: 'var(--foreground-muted)' }}>{page} / {totalPages}</span>
          <button disabled={page >= totalPages} onClick={() => setPage(p => p + 1)} className="px-3 py-1 rounded border text-sm disabled:opacity-50" style={{ borderColor: 'var(--card-border)' }}>Próximo</button>
        </div>
      )}
    </div>
  );
}

