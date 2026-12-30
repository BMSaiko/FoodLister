'use client';

import React from 'react';
import { toast } from 'react-toastify';
import Icon from '@/components/ui/icons/Icon';
import { useLanguage } from '@/contexts';

interface ProfileActionsProps {
  profile: {
    id: string;
    name: string;
    userIdCode?: string;
  };
  isOwnProfile: boolean;
  onEdit?: () => void;
  className?: string;
}

const ProfileActions: React.FC<ProfileActionsProps> = ({
  profile,
  isOwnProfile,
  onEdit,
  className = ''
}) => {
  const [copySuccess, setCopySuccess] = React.useState(false);
  const { t } = useLanguage();

  const handleCopyProfileLink = () => {
    const profileUrl = `${window.location.origin}/users/${profile.userIdCode || profile.id}`;
    navigator.clipboard.writeText(profileUrl).then(() => {
      setCopySuccess(true);
      toast.success(t('Link do perfil copiado!'));
      setTimeout(() => setCopySuccess(false), 2000);
    });
  };

  const handleShareProfile = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: t('{name} - Perfil FoodList', { name: profile.name }),
          text: t('Confira o perfil de {name} no FoodList!', { name: profile.name }),
          url: `${window.location.origin}/users/${profile.userIdCode || profile.id}`,
        });
      } catch {
      }
    } else {
      handleCopyProfileLink();
    }
  };

  return (
    <div className={`flex flex-wrap gap-3 ${className}`}>
      <button
        onClick={handleCopyProfileLink}
        className="flex items-center gap-2 px-4 py-2 bg-[var(--gray-100)] text-[var(--gray-700)] rounded-lg hover:bg-[var(--gray-200)] transition-colors min-h-[40px] min-w-[44px] sm:min-w-[140px]"
      >
        <Icon name="copiar" className="h-4 w-4" />
        <span className="hidden sm:inline">{copySuccess ? t('Copiado!') : t('Copiar Link')}</span>
      </button>
      
      <button
        onClick={handleShareProfile}
        className="flex items-center gap-2 px-4 py-2 bg-[var(--blue-100)] text-[var(--blue-700)] rounded-lg hover:bg-[var(--blue-200)] transition-colors min-h-[40px] min-w-[44px] sm:min-w-[140px]"
      >
        <Icon name="partilhar" className="h-4 w-4" />
        <span className="hidden sm:inline">{t('Compartilhar')}</span>
      </button>

      {isOwnProfile && onEdit && (
        <button
          onClick={onEdit}
          className="flex items-center gap-2 bg-[var(--primary)] text-[var(--primary-foreground)] px-4 py-2 rounded-lg hover:bg-[var(--primary-hover)] transition-colors min-h-[40px] min-w-[44px] sm:min-w-[140px]"
        >
          <Icon name="editar" className="h-4 w-4" />
          <span className="hidden sm:inline">{t('Editar Perfil')}</span>
        </button>
      )}
    </div>
  );
};

export default ProfileActions;