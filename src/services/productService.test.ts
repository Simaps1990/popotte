import { describe, it, expect, vi, beforeEach } from 'vitest';

const { rpcMock, deleteEqMock, fromMock } = vi.hoisted(() => {
  const rpcMock = vi.fn(async () => {
    throw new Error('Could not find the function public.begin() in the schema cache');
  });
  const deleteEqMock = vi.fn(async () => ({ error: null }));
  const fromMock = vi.fn(() => ({
    delete: () => ({ eq: deleteEqMock }),
  }));
  return { rpcMock, deleteEqMock, fromMock };
});

vi.mock('../lib/supabase', () => ({
  supabase: {
    from: fromMock,
    rpc: rpcMock,
  },
}));

import { deleteProduct, updateProduct } from './productService';

describe('deleteProduct', () => {
  beforeEach(() => {
    rpcMock.mockClear();
    deleteEqMock.mockClear();
    fromMock.mockClear();
  });

  it('deletes the product without calling nonexistent begin/commit/rollback RPCs', async () => {
    await expect(deleteProduct('product-1')).resolves.toBeUndefined();

    expect(rpcMock).not.toHaveBeenCalled();
    expect(fromMock).toHaveBeenCalledWith('products');
    expect(deleteEqMock).toHaveBeenCalledWith('id', 'product-1');
  });
});

describe('updateProduct', () => {
  const currentProduct = {
    id: 'product-1',
    name: 'Coca',
    description: 'Une boisson',
    price: 1.5,
    category_id: 'category-abc',
    image_url: null,
    is_available: true,
    stock_enabled: false,
    stock_quantity: 0,
    display_order: 0,
  };

  it('sends category_id: null (not "") when the category is cleared', async () => {
    let capturedUpdateData: Record<string, any> | undefined;
    let storedProduct = currentProduct;

    const productsFrom = () => ({
      select: () => ({
        eq: () => ({
          single: async () => ({ data: storedProduct, error: null }),
        }),
      }),
      update: (data: Record<string, any>) => {
        capturedUpdateData = data;
        storedProduct = { ...storedProduct, ...data };
        return {
          eq: () => ({
            select: () => ({
              maybeSingle: async () => ({
                data: storedProduct,
                error: null,
              }),
            }),
          }),
        };
      },
    });

    (fromMock as any).mockImplementation((table: string) => {
      if (table === 'products') return productsFrom();
      throw new Error(`unexpected table ${table}`);
    });

    // ProductForm envoie category_id: '' quand "Aucune catégorie" est sélectionné
    await updateProduct('product-1', { category_id: '' as any });

    expect(capturedUpdateData).toBeDefined();
    expect(capturedUpdateData!.category_id).toBeNull();
  });
});
