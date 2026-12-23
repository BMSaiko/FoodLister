"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthUser } from 'hooks/auth/useAuthUser';
import { useListForm } from "hooks/forms/useListForm";
import ListForm from "components/lists/ListForm";
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { toast } from "react-toastify";
import ToviLoader from "@/components/loading/ToviLoader";

export default function CreateList() {
  const router = useRouter();
  const { navigate } = useAppNavigation();
  const { user, loading: authLoading } = useAuthUser();

  const {
    formData,
    selectedRestaurants,
    loading,
    saving,
    error,
    setFormData,
    addRestaurant,
    removeRestaurant,
    saveList,
    getAvailableRestaurants
  } = useListForm({
    onSuccess: (listId) => navigate(`/lists/${listId}`, { replace: true })
  });

  useEffect(() => {
    if (!authLoading && !user) {
      toast.error("Precisa de estar autenticado para criar listas.", {
        position: "top-center",
        autoClose: 3000,
        theme: "dark"
      });
      router.push("/auth/signin");
    }
  }, [user, authLoading, router]);

  const handleSubmit = async () => {
    if (!user) {
      toast.error("Precisa de estar autenticado para criar uma lista.", {
        position: "top-center",
        autoClose: 4000,
        theme: "dark"
      });
      router.push("/auth/signin");
      return;
    }
    const displayName = user?.email || user?.email || "Utilizador";
    await saveList(user.id, displayName, false);
  };

  if (loading) {
    return (
      <div className="min-h-page bg-[var(--background)] flex items-center justify-center">
        <ToviLoader size="sm" />
      </div>
    );
  }

  return (
    <>
      <ListForm
        mode="create"
        formData={formData}
        selectedRestaurants={selectedRestaurants}
        loading={loading}
        saving={saving}
        error={error}
        backLink="/lists"
        backText="Voltar para Listas"
        onFormChange={(data) => setFormData(prev => ({ ...prev, ...data }))}
        onSubmit={handleSubmit}
        onAddRestaurant={addRestaurant}
        onRemoveRestaurant={removeRestaurant}
        availableRestaurants={getAvailableRestaurants("")}
      />
    </>
  );
}
