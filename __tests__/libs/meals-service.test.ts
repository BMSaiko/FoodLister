import { getUserMeals } from '@/libs/meals/service';

function makeClient(opts: {
  participantIds: string[];
  organizedIds: string[];
  meals: Array<Record<string, unknown>>;
}) {
  const captured: { inIds: string[] | null } = { inIds: null };
  const query = {
    select: () => query,
    eq: () => Promise.resolve({ data: opts.organizedIds.map((id) => ({ id })) }),
    in: (_col: string, ids: string[]) => {
      captured.inIds = ids;
      return query;
    },
    order: () => query,
    range: () => Promise.resolve({ data: opts.meals, count: opts.meals.length }),
  };
  const client = {
    from: jest.fn((table: string) => {
      if (table === 'meal_participants') {
        return {
          select: () => ({
            eq: () =>
              Promise.resolve({ data: opts.participantIds.map((id) => ({ scheduled_meal_id: id })) }),
          }),
        };
      }
      return query;
    }),
  };
  return { client, captured };
}

describe('getUserMeals — achado 13 (mesma refeição duas vezes)', () => {
  it('pede cada refeição uma só vez quando o user organiza e participa na mesma', async () => {
    const { client, captured } = makeClient({
      participantIds: ['meal-X'],
      organizedIds: ['meal-X'],
      meals: [{ id: 'meal-X' }],
    });
    await getUserMeals(client, 'user-1', 'all');
    expect(captured.inIds).toEqual(['meal-X']);
  });

  it('duas marcações com ids distintos são duas linhas, não duplicação', async () => {
    const { client } = makeClient({
      participantIds: [],
      organizedIds: ['meal-1', 'meal-2'],
      meals: [{ id: 'meal-1' }, { id: 'meal-2' }],
    });
    const { data } = await getUserMeals(client, 'user-1', 'all');
    expect(data).toHaveLength(2);
  });
});