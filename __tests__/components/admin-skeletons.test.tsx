import React from 'react';
import { render, screen } from '@testing-library/react';
import AdminDashboardSkeleton from '@/components/skeletons/AdminDashboardSkeleton';
import AdminMarketingSkeleton, {
  AdminCampaignsSkeleton,
  AdminPostsSkeleton,
} from '@/components/skeletons/AdminMarketingSkeleton';
import AdminStatisticsSkeleton from '@/components/skeletons/AdminStatisticsSkeleton';
import AdminUserDetailSkeleton from '@/components/skeletons/AdminUserDetailSkeleton';
import {
  AdminTableSkeleton,
  AdminCardsSkeleton,
  AdminRowsSkeleton,
} from '@/components/skeletons/AdminListSkeleton';

const CASES = [
  {
    name: 'dashboard',
    status: 'A carregar dashboard...',
    element: <AdminDashboardSkeleton />,
  },
  {
    name: 'marketing',
    status: 'A carregar marketing...',
    element: <AdminMarketingSkeleton />,
  },
  {
    name: 'campaigns',
    status: 'A carregar campanhas...',
    element: <AdminCampaignsSkeleton />,
  },
  {
    name: 'posts',
    status: 'A carregar posts...',
    element: <AdminPostsSkeleton />,
  },
  {
    name: 'statistics',
    status: 'A carregar estatísticas...',
    element: <AdminStatisticsSkeleton />,
  },
  {
    name: 'user detail',
    status: 'A carregar utilizador...',
    element: <AdminUserDetailSkeleton />,
  },
  {
    name: 'table',
    status: 'A carregar listas...',
    element: (
      <AdminTableSkeleton
        title="Listas"
        searchPlaceholder="Pesquisar listas..."
        columns={['Nome', 'Criador', 'Visibilidade', 'Data', 'Ações']}
      />
    ),
  },
  {
    name: 'cards',
    status: 'A carregar restaurantes...',
    element: (
      <AdminCardsSkeleton title="Restaurantes" searchPlaceholder="Pesquisar restaurantes..." />
    ),
  },
  {
    name: 'rows',
    status: 'A carregar reports...',
    element: <AdminRowsSkeleton title="Reports" divided />,
  },
];

describe('admin skeletons', () => {
  it.each(CASES)('$name anuncia o carregamento uma só vez', ({ element, status }) => {
    render(element);
    const statuses = screen.getAllByRole('status');
    expect(statuses).toHaveLength(1);
    expect(statuses[0].textContent).toContain(status);
  });
});