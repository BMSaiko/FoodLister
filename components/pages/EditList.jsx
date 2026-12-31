"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuthUser } from 'hooks/auth/useAuthUser';
import { useListForm } from "hooks/forms/useListForm";
import ListForm from "components/lists/ListForm";
import useAppNavigation from '@/hooks/navigation/useAppNavigation';
import { toast } from "react-toastify";
import ToviLoader from "@/components/loading/ToviLoader";
import { useLanguage } from "@/contexts/LanguageContext";

export default function EditList({ listId }) {
  const router = useRouter();
  const { t } = useLanguage();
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
    listId,
    onSuccess: () => navigate(`/lists/${listId}`, { replace: true })
  });

  useEffect(() => {
    if (!authLoading && !user) {
      toast.error(t("Precisas de estar autenticado para editares listas."), {
        position: "top-center",
        autoClose: 3000,
        theme: "dark"
      });
      router.push("/auth/signin");
    }
  }, [user, authLoading, router, t]);

  const handleSubmit = async () => {
    if (!user) {
      toast.error(t("Precisas de estar autenticado para editares uma lista."), {
        position: "top-center",
        autoClose: 4000,
        theme: "dark"
      });
      router.push("/auth/signin");
      return;
    }
    const displayName = user?.email || user?.email || "Utilizador";
    await saveList(user.id, displayName, true);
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
        mode="edit"
        formData={formData}
        selectedRestaurants={selectedRestaurants}
        loading={loading}
        saving={saving}
        error={error}
        backLink={`/lists/${listId}`}
        backText="Voltar para Detalhes da Lista"
        onFormChange={(data) => setFormData(prev => ({ ...prev, ...data }))}
        onSubmit={handleSubmit}
        onAddRestaurant={addRestaurant}
        onRemoveRestaurant={removeRestaurant}
        availableRestaurants={getAvailableRestaurants("")}
      />
    </>
  );
}
