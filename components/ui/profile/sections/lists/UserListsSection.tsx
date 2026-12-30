import React from 'react';
import { useProfilePages } from '@/hooks/users/useProfilePages';
import { useShare } from '@/hooks/utilities/useShare';
import { useLanguage } from '@/contexts/LanguageContext';
import { 
  ProfileCard, 
  ListIconBadge, 
  RestaurantCountBadge, 
  DateBadge,
  TouchButton,
  EmptyState 
} from '../shared';
import AppIcon from '@/components/ui/icons/Icon';
import useAppNavigation from '@/hooks/navigation/useAppNavigation';

interface UserListsSectionProps {
  userId: string;
  initialLists: Array<{
    id: string;
    name: string;
    description?: string;
    createdAt: string;
    restaurantCount: number;
    slug?: string | null;
  }>;
  initialTotal: number;
  isOwnProfile: boolean;
}

const UserListsSection: React.FC<UserListsSectionProps> = ({
  userId,
  initialLists,
  initialTotal,
  isOwnProfile
}) => {
  const { items: lists, total, hasMore, loadingMore: isLoadingMore, loadMore } = useProfilePages('lists', userId, initialLists, initialTotal);
  const { navigate } = useAppNavigation();
  const { share } = useShare();
  const { t } = useLanguage();

  const handleShareList = async (listId: string, listName: string, listDescription?: string) => {
    await share({
      title: listName,
      text: listDescription || t('Vê a lista "{name}" no FoodLister!', { name: listName }),
      url: `/lists/${listId}`,
    });
  };


  if (lists.length === 0) {
    return (
      <EmptyState
        icon={<AppIcon name="lista" className="h-8 w-8 text-[var(--gray-400)]" />}
        title={t("Nenhuma lista encontrada")}
        description={isOwnProfile
          ? t('Ainda não criaste nenhuma lista. Começa a organizar os teus restaurantes favoritos!')
          : t('Este utilizador ainda não criou nenhuma lista.')
        }
        action={isOwnProfile ? {
          label: t('Criar primeira lista'),
          onClick: () => navigate('/lists/create'),
          icon: <AppIcon name="lista" className="h-4 w-4" />
        } : undefined}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-6">
        {lists.map((list) => (
          <ProfileCard
            key={list.id}
            className="touch-space"
            href={`/lists/${list.slug || list.id}`}
            hoverEffect={true}
            
          >
            {/* List Header with Icon */}
            <div className="relative h-48 sm:h-56 lg:h-64 w-full rounded-t-xl overflow-hidden bg-gradient-to-br from-[var(--amber-50)] to-[var(--amber-100)]">
              <div className="w-full h-full flex items-center justify-center">
                <ListIconBadge count={list.restaurantCount} />
              </div>
            </div>

            {/* Content Area */}
            <div className="p-4 flex-grow">
              <div className="flex items-center gap-3 mb-3">
                <h3 className="text-lg font-bold text-[var(--gray-900)] group-hover:text-[var(--amber-600)] transition-colors">
                  {list.name}
                </h3>
              </div>
              
              {list.description && (
                <p className="text-[var(--gray-700)] text-sm line-clamp-3 mb-4">
                  {list.description}
                </p>
              )}
              
              <div className="flex flex-wrap gap-2 sm:gap-4 text-sm text-[var(--gray-600)]">
                <RestaurantCountBadge count={list.restaurantCount} />
                <DateBadge date={list.createdAt} prefix={t("Criada em")} />
              </div>

              {/* Footer */}
              <div className="flex flex-col sm:flex-row gap-3 sm:gap-0 items-start sm:items-center justify-between mt-4">
                <div className="flex items-center gap-2 text-sm text-[var(--gray-500)]">
                  <span>{t("Ver lista completa")}</span>
                  <AppIcon name="chevron-dir" className="h-4 w-4 text-[var(--gray-400)]" />
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      handleShareList(list.id, list.name, list.description);
                    }}
                    className="flex items-center gap-1 text-sm text-[var(--blue-500)] hover:text-[var(--blue-600)] hover:bg-[var(--blue-50)] px-3 py-1.5 rounded-lg transition-colors"
                    aria-label={t("Partilhar lista {name}", { name: list.name })}
                  >
                    <AppIcon name="partilhar" className="h-4 w-4" />
                    <span>{t("Partilhar")}</span>
                  </button>

                </div>
              </div>
            </div>
          </ProfileCard>
        ))}
      </div>

      {/* Load More Button */}
      {hasMore && (
        <div className="flex justify-center pt-6">
          <TouchButton
            onClick={loadMore}
            loading={isLoadingMore}
            variant="primary"
            size="md"
            disabled={isLoadingMore}
            icon={isLoadingMore ? undefined : <AppIcon name="lista" className="h-4 w-4" />}
            fullWidth={false}
          >
            {isLoadingMore ? t('A carregar...') : t('Carregar mais listas')}
          </TouchButton>
        </div>
      )}

      {/* Total Count */}
      {total > lists.length && (
        <div className="text-center text-[var(--gray-500)] text-sm ios-safe-padding-top">
          {t("{shown} de {total} listas", { shown: lists.length, total })}
        </div>
      )}
    </div>
  );
};

export default UserListsSection;
