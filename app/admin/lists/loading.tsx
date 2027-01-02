import { AdminTableSkeleton } from "@/components/skeletons/AdminListSkeleton";

export default function Loading() {
  return (
    <AdminTableSkeleton
      title="Listas"
      searchPlaceholder="Pesquisar listas..."
      columns={["Nome", "Criador", "Visibilidade", "Data", "Ações"]}
    />
  );
}
