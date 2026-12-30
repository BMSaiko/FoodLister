import { renderHook as render, waitFor, act } from '@testing-library/react';
import { useRestaurantForm } from '@/hooks/forms/useRestaurantForm';
import { toast } from 'react-toastify';

jest.mock('@/contexts/LanguageContext', () => {
  const t = (key: string, params?: Record<string, string | number>) =>
    params ? key.replace(/\{(\w+)\}/g, (_match: string, k: string) => String(params[k])) : key;
  return { useLanguage: () => ({ t, lang: 'pt', setLang: jest.fn() }) };
});

const chains:Array<{ table: string; log: Array<[string, any[]]> }> = [];

const restaurantRow = {
  id: 'r1', name: 'Tasca', description: 'd', images: [], display_image_index: -1,
  location: 'Lisboa', source_url: '', menu_links: [], menu_images: [], phone_numbers: [],
  creator: 'Bruno', latitude: null, longitude: null,
};

let restaurantsInsert: { data?: any; error?: any };
let existingRestaurantCreator: string | null | undefined;

function resultFor(table: string, log: Array<[string, any[]]>) {
  const methods = log.map(([method]) => method);
  if (table === 'restaurants') {
    if (methods.includes('insert')) return restaurantsInsert;
    if (methods.includes('single')) {
      if (existingRestaurantCreator !== undefined) {
        const eqArgs = log.find(([method]) => method === 'eq')![1];
        return { data: { id: eqArgs[1], creator_id: existingRestaurantCreator }, error: null };
      }
      return { data: restaurantRow, error: null };
    }
    return { data: null, error: null };
  }
  if (table === 'cuisine_types') return { data: [{ id: 'c1', name: 'Portuguesa' }, { id: 'c2', name: 'Italiana' }], error: null };
  if (table === 'restaurant_dietary_options') return { data: [{ id: 'd1', name: 'Vegetariana' }], error: null };
  if (table === 'restaurant_features') return { data: [{ id: 'f1', name: 'Wifi' }], error: null };
  if (table === 'restaurant_cuisine_types') return methods.includes('select') ? { data: [{ cuisine_type_id: 'c1' }], error: null } : { data: null, error: null };
  if (table === 'restaurant_dietary_options_junction') return methods.includes('select') ? { data: [{ dietary_option_id: 'd1' }], error: null } : { data: null, error: null };
  if (table === 'restaurant_restaurant_features') return methods.includes('select') ? { data: [{ feature_id: 'f1' }], error: null } : { data: null, error: null };
  return { data: null, error: null };
}

const mockFrom = jest.fn((table: string) => {
  const entry = { table, log: [] as Array<[string, any[]]> };
  chains.push(entry);
  const chain: any = {};
  for (const method of ['select', 'order', 'eq', 'in', 'update', 'delete', 'insert', 'upsert', 'maybeSingle', 'single']) {
    chain[method] = (...args: any[]) => {
      entry.log.push([method, args]);
      return chain;
    };
  }
  chain.then = (resolve: any, reject: any) => Promise.resolve(resultFor(table, entry.log)).then(resolve, reject);
  return chain;
});

jest.mock('@/libs/supabase/client', () => ({ createClient: () => ({ from: mockFrom }) }));
jest.mock('@/hooks/data/useAfterWrite', () => ({ useAfterWrite: () => jest.fn() }));
jest.mock('react-toastify', () => ({
  toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), isActive: jest.fn(() => false), update: jest.fn(), dismiss: jest.fn() }),
}));

let uuid = 0;

describe('useRestaurantForm', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    chains.length = 0;
    restaurantsInsert = { data: restaurantRow, error: null };
    existingRestaurantCreator = undefined;
    uuid = 0;
    Object.defineProperty(global.crypto, 'randomUUID', {
      value: jest.fn(() => `uuid-${++uuid}`),
      configurable: true,
      writable: true,
    });
  });

  async function renderEdit() {
    const { result } = render(() => useRestaurantForm({ restaurantId: 'r1' }));
    await waitFor(() => expect(result.current.loading).toBe(false));
    return result;
  }

  async function renderCreate() {
    const { result } = render(() => useRestaurantForm({}));
    await waitFor(() => expect(result.current.loadingOptions).toBe(false));
    return result;
  }

  const writesOf = (table: string) =>
    chains.filter(entry => entry.table === table && entry.log.some(([method]) => method === 'delete' || method === 'insert'));

  it('editar sem mudar relações não apaga nem insere nada', async () => {
    const result = await renderEdit();
    expect(result.current.formData.selectedCuisineTypes).toEqual(['c1']);
    expect(result.current.formData.selectedDietaryOptions).toEqual(['d1']);
    expect(result.current.formData.selectedFeatures).toEqual(['f1']);

    await act(async () => { await result.current.saveRestaurant(true); });

    expect(writesOf('restaurant_cuisine_types')).toEqual([]);
    expect(writesOf('restaurant_dietary_options_junction')).toEqual([]);
    expect(writesOf('restaurant_restaurant_features')).toEqual([]);
    expect(chains.some(entry => entry.table === 'restaurants' && entry.log.some(([method]) => method === 'update'))).toBe(true);
  });

  it('apaga só o que saiu e insere só o que entrou', async () => {
    const result = await renderEdit();
    act(() => {
      result.current.toggleCuisineType('c1');
      result.current.toggleCuisineType('c2');
    });

    await act(async () => { await result.current.saveRestaurant(true); });

    const deletes = chains.filter(entry => entry.table === 'restaurant_cuisine_types' && entry.log.some(([method]) => method === 'delete'));
    expect(deletes).toHaveLength(1);
    expect(deletes[0].log).toEqual([
      ['delete', []],
      ['eq', ['restaurant_id', 'r1']],
      ['in', ['cuisine_type_id', ['c1']]],
    ]);
    const inserts = chains.filter(entry => entry.table === 'restaurant_cuisine_types' && entry.log.some(([method]) => method === 'insert'));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].log[0]).toEqual(['insert', [[{ restaurant_id: 'r1', cuisine_type_id: 'c2' }]]]);
    expect(writesOf('restaurant_dietary_options_junction')).toEqual([]);
    expect(writesOf('restaurant_restaurant_features')).toEqual([]);
  });

  it('depois do save com sucesso, relações inalteradas não voltam a ser escritas', async () => {
    const result = await renderEdit();
    act(() => { result.current.toggleDietaryOption('d2'); });
    await act(async () => { await result.current.saveRestaurant(true); });
    const inserts = chains.filter(entry => entry.table === 'restaurant_dietary_options_junction' && entry.log.some(([method]) => method === 'insert'));
    expect(inserts).toHaveLength(1);
    expect(inserts[0].log[0]).toEqual(['insert', [[{ restaurant_id: 'r1', dietary_option_id: 'd2' }]]]);

    chains.length = 0;
    await act(async () => { await result.current.saveRestaurant(true); });
    expect(writesOf('restaurant_dietary_options_junction')).toEqual([]);
    expect(writesOf('restaurant_cuisine_types')).toEqual([]);
    expect(writesOf('restaurant_restaurant_features')).toEqual([]);
  });

  const restaurantInsertPayloads = () =>
    chains
      .filter(entry => entry.table === 'restaurants' && entry.log.some(([method]) => method === 'insert'))
      .map(entry => entry.log.find(([method]) => method === 'insert')![1][0]);

  it('criar envia id do cliente e creator_id no insert', async () => {
    const result = await renderCreate();
    act(() => {
      result.current.setFieldValue('name', 'Tasca');
      result.current.setFieldValue('location', 'Lisboa');
    });
    await act(async () => { await result.current.saveRestaurant(false, 'u1'); });

    const payloads = restaurantInsertPayloads();
    expect(payloads).toHaveLength(1);
    expect(payloads[0].id).toBe('uuid-1');
    expect(payloads[0].creator_id).toBe('u1');
  });

  it('criar repetido devolve o restaurante existente sem repetir relações', async () => {
    restaurantsInsert = { error: { code: '23505', message: 'duplicate key value' } };
    existingRestaurantCreator = 'u1';

    const result = await renderCreate();
    act(() => {
      result.current.setFieldValue('name', 'Tasca');
      result.current.setFieldValue('location', 'Lisboa');
      result.current.toggleDietaryOption('d1');
    });

    let saved: any;
    await act(async () => { saved = await result.current.saveRestaurant(false, 'u1'); });

    expect(saved.id).toBe('uuid-1');
    expect(toast.success).toHaveBeenCalled();
    const dietaryInserts = chains.filter(
      entry => entry.table === 'restaurant_dietary_options_junction' && entry.log.some(([method]) => method === 'insert')
    );
    expect(dietaryInserts).toHaveLength(0);
  });

  it('criar falha quando o id pertence a outro criador', async () => {
    restaurantsInsert = { error: { code: '23505', message: 'duplicate key value' } };
    existingRestaurantCreator = 'u2';

    const result = await renderCreate();
    act(() => {
      result.current.setFieldValue('name', 'Tasca');
      result.current.setFieldValue('location', 'Lisboa');
    });

    let saved: any = 'not-null';
    await act(async () => { saved = await result.current.saveRestaurant(false, 'u1'); });

    expect(saved).toBeNull();
    expect(toast.error).toHaveBeenCalled();
  });

  it('criar sem localização é recusado com mensagem', async () => {
    const result = await renderCreate();
    act(() => { result.current.setFieldValue('name', 'Tasca'); });

    let saved: any = 'not-null';
    await act(async () => { saved = await result.current.saveRestaurant(false, 'u1'); });

    expect(saved).toBeNull();
    expect(toast.error).toHaveBeenCalledWith(
      'Por favor, preencha a localização do restaurante.',
      expect.anything()
    );
    expect(restaurantInsertPayloads()).toHaveLength(0);
  });

  it('criar com localização só de espaços é recusado', async () => {
    const result = await renderCreate();
    act(() => {
      result.current.setFieldValue('name', 'Tasca');
      result.current.setFieldValue('location', '   ');
    });

    let saved: any = 'not-null';
    await act(async () => { saved = await result.current.saveRestaurant(false, 'u1'); });

    expect(saved).toBeNull();
    expect(restaurantInsertPayloads()).toHaveLength(0);
  });

  it('criar reutiliza o id depois de uma falha com o mesmo conteúdo', async () => {
    restaurantsInsert = { error: { message: 'down' } };

    const result = await renderCreate();
    act(() => {
      result.current.setFieldValue('name', 'Tasca');
      result.current.setFieldValue('location', 'Lisboa');
    });
    await act(async () => { await result.current.saveRestaurant(false, 'u1'); });
    await act(async () => { await result.current.saveRestaurant(false, 'u1'); });

    const payloads = restaurantInsertPayloads();
    expect(payloads).toHaveLength(2);
    expect(payloads[0].id).toBe('uuid-1');
    expect(payloads[1].id).toBe('uuid-1');
  });
});