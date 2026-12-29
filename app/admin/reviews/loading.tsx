import { AdminRowsSkeleton } from "@/components/skeletons/AdminListSkeleton";

export default function Loading() {
  return (
    <AdminRowsSkeleton
      title="Moderação de Reviews"
      searchPlaceholder="Pesquisar reviews..."
      statusText="A carregar reviews..."
      withImage
    />
  );
}
