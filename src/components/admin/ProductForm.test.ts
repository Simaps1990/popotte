import { describe, it, expect } from 'vitest';
import { buildInitialFormData } from './ProductForm';

describe('buildInitialFormData', () => {
  it('conserve la configuration de stock du produit édité', () => {
    const form = buildInitialFormData({
      id: 'p1',
      name: 'Coca',
      price: 1.5,
      stock_enabled: true,
      stock_quantity: 12,
      stock_variants: [{ id: 'v1', name: '33cl', quantity: 12, price_adjustment: 0 }],
    } as any);

    expect(form.stock_enabled).toBe(true);
    expect(form.stock_quantity).toBe(12);
    expect(form.stock_variants).toHaveLength(1);
  });

  it('utilise des valeurs neutres pour un nouveau produit', () => {
    const form = buildInitialFormData(undefined);

    expect(form.name).toBe('');
    expect(form.stock_enabled).toBe(false);
    expect(form.stock_quantity).toBe(0);
    expect(form.stock_variants).toEqual([]);
  });

  // Régression : le <select> catégorie n'ayant pas d'option vide, un état à ''
  // affichait la 1re catégorie tout en enregistrant category_id = null en base.
  it('pré-sélectionne la première catégorie pour un nouveau produit', () => {
    const categories = [
      { id: 'cat-boissons', name: 'Boissons' },
      { id: 'cat-goodies', name: 'Goodies' },
    ];

    const form = buildInitialFormData(undefined, categories);

    expect(form.category_id).toBe('cat-boissons');
  });

  it('conserve la catégorie du produit édité et ignore la première catégorie', () => {
    const categories = [
      { id: 'cat-boissons', name: 'Boissons' },
      { id: 'cat-goodies', name: 'Goodies' },
    ];

    const form = buildInitialFormData({ id: 'p1', category_id: 'cat-goodies' } as any, categories);

    expect(form.category_id).toBe('cat-goodies');
  });
});
