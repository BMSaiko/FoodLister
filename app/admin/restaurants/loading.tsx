import { AdminCardsSkeleton } from "@/components/skeletons/AdminListSkeleton";

export default function Loading() {
  return (
    <AdminCardsSkeleton
      title="Restaurantes"
      searchPlaceholder="Pesquisar restaurantes..."
    />
  );
}
