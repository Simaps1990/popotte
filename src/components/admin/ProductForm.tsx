import { useEffect, useState } from 'react';
import { X, Save } from 'lucide-react';
import { Product } from '../../services/types';

interface ProductFormProps {
  initialData?: Partial<Product>;
  categories: Array<{ id: string; name: string }>;
  onCancel: () => void;
  onSubmit: (data: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => Promise<void>;
}

/**
 * Rend lisible à l'écran la cause réelle d'un échec d'enregistrement.
 * Une erreur Supabase/PostgREST est un objet { message, code, details, hint } :
 * l'afficher en clair évite un message générique qui masque le vrai problème.
 */
export const describeError = (error: unknown): string => {
  if (!error) return 'Erreur inconnue lors de l\'enregistrement du produit.';

  const err = error as { message?: string; code?: string; details?: string; hint?: string };
  const parts: string[] = [];

  if (err.message) parts.push(err.message);
  else if (typeof error === 'string') parts.push(error);
  else parts.push(JSON.stringify(error));

  if (err.details) parts.push(`Détail : ${err.details}`);
  if (err.hint) parts.push(`Piste : ${err.hint}`);
  if (err.code) parts.push(`Code : ${err.code}`);

  return parts.join(' — ');
};

export const buildInitialFormData = (
  initialData?: Partial<Product>,
  categories?: Array<{ id: string; name: string }>
): Omit<Product, 'id' | 'created_at' | 'updated_at'> => ({
  name: initialData?.name || '',
  description: initialData?.description || '',
  price: initialData?.price || 0,
  // Le <select> catégorie n'a pas d'option vide : si l'état vaut '', aucune option
  // ne correspond, le navigateur sélectionne visuellement la 1re option (spec HTML
  // "selectedness setting algorithm") alors que l'état React reste ''. onChange ne
  // se déclenche jamais et le produit est enregistré avec category_id = null sans
  // la moindre erreur. On initialise donc l'état sur la 1re catégorie réellement
  // affichée pour que "ce qui est vu" == "ce qui est enregistré".
  category_id: initialData?.category_id || categories?.[0]?.id || '',
  is_available: initialData?.is_available ?? true,
  // La config de stock doit refléter le produit édité, sinon la sauvegarde l'efface
  stock_enabled: initialData?.stock_enabled ?? false,
  stock_quantity: initialData?.stock_quantity ?? 0,
  stock_variants: initialData?.stock_variants ?? [],
  image_url: initialData?.image_url || '',
  display_order: initialData?.display_order || 0,
});

export const ProductForm = ({ initialData, categories, onCancel, onSubmit }: ProductFormProps) => {
  const [formData, setFormData] = useState<Omit<Product, 'id' | 'created_at' | 'updated_at'>>(
    () => buildInitialFormData(initialData, categories)
  );
  const [formError, setFormError] = useState<string | null>(null);
  // Fonctionnalité d'upload d'image supprimée comme demandé

  // Les catégories sont chargées de façon asynchrone : si elles arrivent après le
  // premier rendu, l'état doit se recaler sur la catégorie effectivement affichée.
  useEffect(() => {
    if (!formData.category_id && categories.length > 0) {
      setFormData(prev => ({ ...prev, category_id: categories[0].id }));
    }
  }, [categories, formData.category_id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Garde-fou : ne jamais enregistrer un produit sans catégorie (il deviendrait
    // invisible dans le site et dans l'admin, sans aucun message d'erreur).
    if (!formData.category_id) {
      setFormError(
        categories.length === 0
          ? 'Aucune catégorie disponible : créez d\'abord une catégorie.'
          : 'Veuillez sélectionner une catégorie.'
      );
      return;
    }
    setFormError(null);
    try {
      // Convertir le prix en nombre avant la soumission
      const submissionData = {
        ...formData,
        price: typeof formData.price === 'string' ? parseFloat(formData.price) : formData.price
      };
      await onSubmit(submissionData);
    } catch (error) {
      console.error('Error submitting product:', error);
      setFormError(describeError(error));
    }
  };

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    const { name, value, type } = e.target as HTMLInputElement;
    
    setFormData(prev => ({
      ...prev,
      [name]: type === 'number' && name === 'price' ? value : 
              type === 'number' && name !== 'price' ? parseFloat(value) :
              type === 'checkbox' ? (e.target as HTMLInputElement).checked :
              value
    }));
  };

  return (
    <div className="card">
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-semibold">
          {initialData?.id ? 'Modifier le produit' : 'Nouveau produit'}
        </h3>
        <button 
          onClick={onCancel}
          className="text-gray-500 hover:text-gray-700"
          type="button"
        >
          <X size={20} />
        </button>
      </div>
      
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-gray-700">
            Nom du produit
          </label>
          <input
            id="name"
            name="name"
            type="text"
            className="input mt-1 w-full"
            required
            value={formData.name}
            onChange={handleChange}
          />
        </div>

        <div>
          <label htmlFor="description" className="block text-sm font-medium text-gray-700">
            Description (optionnel)
          </label>
          <textarea
            id="description"
            name="description"
            className="input mt-1 w-full h-20 resize-none"
            value={formData.description}
            onChange={handleChange}
          />
        </div>

        <div>
          <label htmlFor="price" className="block text-sm font-medium text-gray-700">
            Prix (€)
          </label>
          <input
            id="price"
            name="price"
            type="number"
            step="0.01"
            min="0"
            className="input mt-1 w-full"
            required
            value={formData.price}
            onChange={handleChange}
          />
        </div>

        <div>
          <label htmlFor="category_id" className="block text-sm font-medium text-gray-700">
            Catégorie
          </label>
          <select
            id="category_id"
            name="category_id"
            required
            className="input mt-1 w-full"
            value={formData.category_id || ''}
            onChange={handleChange}
          >
            {/* Pas d'option "Aucune catégorie" : un produit sans catégorie devient invisible
                dans le site et l'admin (jointure INNER sur categories, voir docs/DATABASE.md).
                L'état est initialisé sur categories[0] (voir buildInitialFormData) afin que la
                valeur affichée par défaut soit bien celle qui sera enregistrée. */}
            {categories.length === 0 && (
              <option value="">Aucune catégorie disponible</option>
            )}
            {categories.map(category => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </select>
        </div>

        {/* Section d'upload d'image supprimée comme demandé */}

        <div className="flex items-center">
          <input
            id="is_available"
            name="is_available"
            type="checkbox"
            className="h-4 w-4 text-primary-600 focus:ring-primary-500 border-gray-300 rounded"
            checked={formData.is_available}
            onChange={handleChange}
          />
          <label htmlFor="is_available" className="ml-2 block text-sm text-gray-900">
            Produit disponible
          </label>
        </div>

        {/* Section de gestion de stock temporairement retirée */}

        {formError && (
          <p role="alert" className="text-sm text-red-600 bg-red-50 border border-red-200 rounded-md px-3 py-2">
            {formError}
          </p>
        )}

        <div className="flex space-x-2 pt-4">
          <button
            type="submit"
            className="flex items-center space-x-2 px-4 py-2 rounded-md bg-gradient-to-r from-[#10182a] to-[#2a4365] text-white hover:opacity-90 transition-opacity"
          >
            <Save size={20} />
            <span>{initialData?.id ? 'Mettre à jour' : 'Créer'}</span>
          </button>
          <button
            type="button"
            onClick={onCancel}
            className="flex items-center px-4 py-2 rounded-md bg-gradient-to-r from-gray-300 to-gray-200 text-gray-700 hover:opacity-90 transition-opacity"
          >
            Annuler
          </button>
        </div>
      </form>
    </div>
  );
};

export default ProductForm;
