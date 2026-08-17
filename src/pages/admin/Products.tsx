import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { Plus, ChevronUp, ChevronDown, PenSquare, Trash2, Eye, EyeOff, ArrowLeft, FolderPlus } from 'lucide-react';
import * as productService from '../../services/productService';
import * as categoryService from '../../services/categoryService';
import { Product, Category } from '../../services/types';
import { toast } from 'react-hot-toast';
import { ProductForm, describeError } from '../../components/admin/ProductForm';
import { ConfirmSheet } from '../../components/ui/ConfirmSheet';
import { supabase } from '../../lib/supabaseClient';
import { broadcastProductChange, broadcastCategoryChange } from '../../services/syncService';
import type { SupabaseEventPayload } from '../../services/syncTypes';
import { useProductSubscription } from '../../hooks/useProductSubscription';

type ProductsByCategory = (Category & { products: Product[] })[];

const Products = () => {
  const navigate = useNavigate();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isCreatingProduct, setIsCreatingProduct] = useState<boolean>(false);
  const [isCreatingCategory, setIsCreatingCategory] = useState<boolean>(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [editingCategoryName, setEditingCategoryName] = useState<string>('');
  const [newCategoryName, setNewCategoryName] = useState('');
  const [productToDelete, setProductToDelete] = useState<Product | null>(null);

  const productsByCategory: ProductsByCategory = categories
    .filter(category => category.is_active !== false)
    .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
    .map(category => ({
      ...category,
      products: products.filter(p => p.category_id === category.id)
        // N'affiche côté admin que les produits (disponibles ou non)
    }));

  // Fonction pour charger les données
  const fetchData = async () => {
    try {
      setLoading(true);
      const [productsData, categoriesData] = await Promise.all([
        productService.getProducts(),
        categoryService.getCategories()
      ]);
      setProducts(productsData);
      setCategories(categoriesData);

    } catch (error) {
      console.error('❌ [Products] Erreur lors du chargement des données:', error);
      toast.error('Erreur lors du chargement des données');
    } finally {
      setLoading(false);
    }
  };

  // Utiliser le hook centralisé pour les abonnements aux produits et catégories
  useProductSubscription(
    () => {
      console.log('🔄 [Products] Mise à jour des produits via hook centralisé');
      fetchData();
    },
    () => {
      console.log('🔄 [Products] Mise à jour des catégories via hook centralisé');
      fetchData();
    }
  );

  // Chargement initial
  useEffect(() => {
    console.log('🔄 [Products] Chargement initial des données');
    fetchData();
  }, []);

  // Composant séparé pour les boutons d'action
  const ProductActionButtons = ({ product, index, productsInCategory }: { product: Product; index: number; productsInCategory: Product[] }) => {
    return (
      <div className="flex items-center space-x-1">
        <button
          onClick={() => toggleProductAvailability(product)}
          className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          title={product.is_available ? "Rendre indisponible" : "Rendre disponible"}
        >
          {product.is_available ? <Eye size={18} /> : <EyeOff size={18} />}
        </button>
        <button
          onClick={() => handleMoveProduct(product.id, 'up')}
          disabled={index === 0}
          className={`p-2 rounded-lg transition-colors ${index === 0 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'}`}
          title="Monter le produit"
        >
          <ChevronUp size={18} />
        </button>
        <button
          onClick={() => handleMoveProduct(product.id, 'down')}
          disabled={index === productsInCategory.length - 1}
          className={`p-2 rounded-lg transition-colors ${index === productsInCategory.length - 1 ? 'text-gray-300 cursor-not-allowed' : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'}`}
          title="Descendre le produit"
        >
          <ChevronDown size={18} />
        </button>
        <button
          onClick={() => handleEditProduct(product)}
          className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          title="Modifier le produit"
        >
          <PenSquare size={18} />
        </button>
        <button
          onClick={() => setProductToDelete(product)}
          className="p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          title="Supprimer le produit"
        >
          <Trash2 size={18} />
        </button>
      </div>
    );
  };

  // Fonction de rendu des cartes produit avec gestion spéciale pour les produits indisponibles
  const renderProductCard = (product: Product, index: number, productsInCategory: Product[]) => (
    <div
      key={product.id}
      className={`flex items-center justify-between p-3 rounded-lg shadow-sm border border-gray-200`}
      style={{ backgroundColor: 'white' }}
    >
      <div className="flex-1">
        <div className="flex items-center space-x-2">
          <h3 className={`font-medium ${product.is_available ? 'text-[#10182a]' : 'text-gray-500'}`}>
            {product.name}
          </h3>
        </div>
        <p className="text-sm text-gray-500">
          {product.price ? `${product.price.toFixed(2)} €` : 'Prix non défini'}
        </p>
      </div>
      <ProductActionButtons product={product} index={index} productsInCategory={productsInCategory} />
    </div>
  );

  // Fonction pour éditer un produit - réécrite pour éviter les problèmes avec les produits indisponibles
  const handleEditProduct = (product: Product) => {
    console.log('Début de l\'opération d\'edition du produit:', product.name, 'disponible:', product.is_available);
    // Forcer la mise à jour des états dans le bon ordre
    setEditingProduct(null); // D'abord réinitialiser
    setTimeout(() => {
      setEditingProduct(product); // Ensuite définir le produit en édition
      setTimeout(() => {
        console.log('Activation du mode création/édition pour le produit:', product.name);
        setIsCreatingProduct(true); // Enfin activer le mode création/édition
      }, 50);
    }, 50);
  };
  
  // Fonction pour modifier la disponibilité d'un produit
  const toggleProductAvailability = async (product: Product) => {
    // Récupérer le produit le plus à jour directement depuis l'état
    const currentProduct = products.find(p => p.id === product.id) || product;
    const newAvailability = !currentProduct.is_available;
    
    // Créer une copie du produit avec la nouvelle visibilité
    const optimisticProduct = { ...currentProduct, is_available: newAvailability };
    
    // Appliquer la mise à jour optimiste immédiatement
    setProducts(prevProducts => {
      return prevProducts.map(p => p.id === currentProduct.id ? optimisticProduct : p);
    });
    
    try {
      // Appel API pour mettre à jour le backend
      await productService.updateProduct(currentProduct.id, {
        is_available: newAvailability
      });
      
      // Notification de succès discrète
      toast.success(
        `Produit ${currentProduct.name} ${newAvailability ? 'visible' : 'masqué'}`,
        { duration: 2000 }
      );
      
      // Ne pas recharger les données pour éviter que l'UI ne revienne à l'état précédent
      // L'optimistic update est suffisant et les changements seront synchronisés 
      // lors du prochain chargement de la page
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la visibilité:', error);
      
      // Rollback de l'optimistic update en cas d'erreur
      setProducts(prevProducts => {
        return prevProducts.map(p => p.id === currentProduct.id ? currentProduct : p);
      });
      
      toast.error('Une erreur est survenue lors de la mise à jour de la visibilité');
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    try {
      await productService.deleteProduct(productId);
      setProducts(products.filter(p => p.id !== productId));
      toast.success('Produit supprimé avec succès');
    } catch (error) {
      console.error('Erreur lors de la suppression du produit:', error);
      toast.error('Une erreur est survenue lors de la suppression du produit');
    }
  };

  const confirmDeleteProduct = () => {
    if (!productToDelete) return;
    handleDeleteProduct(productToDelete.id);
    setProductToDelete(null);
  };

  const handleMoveProduct = async (productId: string, direction: 'up' | 'down') => {
    try {
      console.log('handleMoveProduct appelé avec:', { productId, direction });
      
      // 1. Créer une copie profonde des produits actuels
      const updatedProducts = JSON.parse(JSON.stringify(products));
      
      // 2. Trouver le produit à déplacer
      const productIndex = updatedProducts.findIndex((p: Product) => p.id === productId);
      if (productIndex === -1) {
        console.error('Produit non trouvé:', productId);
        return;
      }
      
      const product = { ...updatedProducts[productIndex] };
      if (!product.category_id) {
        console.error('Le produit n\'a pas de catégorie:', product);
        return;
      }
      
      // 3. Filtrer les produits de la même catégorie et les trier par display_order
      const categoryProducts = updatedProducts
        .filter((p: Product) => p.category_id === product.category_id)
        .sort((a: Product, b: Product) => (a.display_order || 0) - (b.display_order || 0));
      
      console.log('Produits de la catégorie avant modification:', 
        categoryProducts.map((p: Product) => ({
          id: p.id,
          name: p.name,
          display_order: p.display_order
        }))
      );
      
      // 4. Trouver l'index du produit dans la liste triée
      const currentIndex = categoryProducts.findIndex((p: Product) => p.id === productId);
      if (currentIndex === -1) {
        console.error('Produit non trouvé dans la liste triée:', productId);
        return;
      }
      
      // 5. Calculer le nouvel index en fonction de la direction
      const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      
      // 6. Vérifier si le déplacement est possible
      if (newIndex < 0 || newIndex >= categoryProducts.length) {
        console.log('Déplacement impossible: hors limites');
        toast('Impossible de déplacer le produit plus loin dans cette direction');
        return;
      }
      
      // 7. Créer une nouvelle liste des produits de la catégorie avec les nouveaux ordres
      const updatedCategoryProducts = [...categoryProducts];
      
      // 8. Échanger les positions dans le tableau
      [updatedCategoryProducts[currentIndex], updatedCategoryProducts[newIndex]] = 
        [updatedCategoryProducts[newIndex], { ...updatedCategoryProducts[currentIndex] }];
      
      // 9. Mettre à jour les display_order de manière séquentielle
      updatedCategoryProducts.forEach((p: Product, index: number) => {
        p.display_order = index + 1; // Commence à 1 pour plus de lisibilité
      });
      
      console.log('Produits de la catégorie après modification:', 
        updatedCategoryProducts.map((p: Product) => ({
          id: p.id,
          name: p.name,
          display_order: p.display_order
        }))
      );
      
      // 10. Mettre à jour les produits dans le tableau principal
      const updatedProductsMap = new Map(updatedProducts.map((p: Product) => [p.id, p]));
      updatedCategoryProducts.forEach((updatedProduct: Product) => {
        updatedProductsMap.set(updatedProduct.id, { ...updatedProduct });
      });
      
      const finalProducts = Array.from(updatedProductsMap.values()) as Product[];
      
      // 11. Mettre à jour d'abord la base de données
      try {
        console.log('Mise à jour en base de données...');
        
        // Préparer les mises à jour pour tous les produits modifiés
        const updates = updatedCategoryProducts.map(p => ({
          id: p.id,
          updates: {
            display_order: p.display_order
          }
        }));
        
        console.log(`Mise à jour groupée de ${updates.length} produits...`);
        
        // Mettre à jour tous les produits en une seule requête
        await productService.updateMultipleProducts(updates);
        
        console.log('Mise à jour en base de données réussie');
        
        // Mettre à jour l'état local avec les produits mis à jour
        setProducts(finalProducts);
        
        // Afficher le message de succès
        toast.success(`Produit déplacé vers le ${direction === 'up' ? 'haut' : 'bas'}`);
        
      } catch (error) {
        console.error('Erreur dans handleMoveProduct:', error);
        toast.error('Une erreur est survenue lors du déplacement du produit');
        
        // Recharger les produits depuis la base pour revenir à un état cohérent
        const refreshedProducts = await productService.getProducts();
        if (refreshedProducts) {
          setProducts(refreshedProducts);
        }
      }
    } catch (error) {
      console.error('Erreur lors du déplacement du produit:', error);
      toast.error('Une erreur est survenue lors du déplacement du produit');
      
      // En cas d'erreur, recharger les produits pour revenir à un état cohérent
      const refreshedProducts = await productService.getProducts();
      if (refreshedProducts) {
        setProducts(refreshedProducts);
      }
    }
  };

  const handleEditCategory = (category: Category) => {
    setEditingCategory(category);
    setEditingCategoryName(category.name);
  };

  const handleCreateCategory = async (e?: React.FormEvent) => {
    e?.preventDefault();
    
    if (!newCategoryName.trim()) {
      toast.error('Veuillez entrer un nom de catégorie');
      return;
    }
    
    try {
      const newCategory = await categoryService.createCategory({
        name: newCategoryName.trim(),
        slug: newCategoryName.trim().toLowerCase().replace(/\s+/g, '-'),
        is_active: true,
        display_order: categories.length
      });
      
      setCategories([...categories, newCategory]);
      setNewCategoryName('');
      setIsCreatingCategory(false);
      toast.success('Catégorie créée avec succès');
    } catch (error) {
      console.error('Erreur lors de la création de la catégorie:', error);
      toast.error('Une erreur est survenue lors de la création de la catégorie');
    }
  };

  const handleCreateProduct = async (productData: Omit<Product, 'id' | 'created_at' | 'updated_at'>) => {
    try {
      const newProduct = await productService.createProduct(productData);
      setProducts([...products, newProduct]);
      setEditingProduct(null);
      setIsCreatingProduct(false);
      toast.success('Produit créé avec succès');
      return newProduct;
    } catch (error) {
      console.error('Erreur lors de la création du produit:', error, 'payload envoyé:', productData);
      toast.error(describeError(error), { duration: 8000 });
      throw error;
    }
  };

  const handleUpdateProduct = async (id: string, updates: Partial<Product>) => {
    try {
      // Inclure is_available dans les mises à jour
      const updatedProduct = await productService.updateProduct(id, updates);
      setProducts(products.map(p => p.id === id ? updatedProduct : p));
      setEditingProduct(null);
      toast.success('Produit mis à jour avec succès');
      return updatedProduct;
    } catch (error) {
      console.error('Erreur lors de la mise à jour du produit:', error);
      toast.error('Une erreur est survenue lors de la mise à jour du produit');
      throw error;
    }
  };

  const handleSaveCategory = async () => {
    if (!editingCategory || !editingCategoryName.trim()) return;
    
    try {
      await categoryService.updateCategory(editingCategory.id, { 
        name: editingCategoryName.trim() 
      });
      
      setCategories(categories.map(cat => 
        cat.id === editingCategory.id 
          ? { ...cat, name: editingCategoryName.trim() } 
          : cat
      ));
      
      setEditingCategory(null);
      setEditingCategoryName('');
      toast.success('Catégorie mise à jour avec succès');
    } catch (error) {
      console.error('Erreur lors de la mise à jour de la catégorie:', error);
      toast.error('Une erreur est survenue lors de la mise à jour de la catégorie');
    }
  };

  const handleCancelCategory = () => {
    setEditingCategory(null);
    setEditingCategoryName('');
  };

  const handleMoveCategory = async (categoryId: string, direction: 'up' | 'down') => {
    try {
      const currentIndex = categories.findIndex(c => c.id === categoryId);
      if (currentIndex === -1) return;
      
      const newIndex = direction === 'up' ? currentIndex - 1 : currentIndex + 1;
      if (newIndex < 0 || newIndex >= categories.length) return;
      
      const newCategories = [...categories];
      const [movedCategory] = newCategories.splice(currentIndex, 1);
      newCategories.splice(newIndex, 0, movedCategory);
      
      // Mettre à jour l'ordre d'affichage
      const updatedCategories = newCategories.map((cat, index) => ({
        ...cat,
        display_order: index
      }));
      
      // Mettre à jour les catégories en base de données
      await Promise.all(
        updatedCategories.map(cat => 
          categoryService.updateCategory(cat.id, { display_order: cat.display_order })
        )
      );
      
      setCategories(updatedCategories);
      toast.success(`Catégorie déplacée vers le ${direction === 'up' ? 'haut' : 'bas'}`);
    } catch (error) {
      console.error('Erreur lors du déplacement de la catégorie:', error);
      toast.error('Une erreur est survenue lors du déplacement de la catégorie');
    }
  };

  const handleDeleteCategory = async (categoryId: string) => {
    console.log('handleDeleteCategory appelé avec categoryId:', categoryId);
    
    // Trouver la catégorie dans la liste des catégories
    const category = categories.find(cat => cat.id === categoryId);
    
    if (!category) {
      console.error('Catégorie non trouvée:', categoryId);
      toast.error('Catégorie introuvable');
      return;
    }
    
    // Vérifier directement dans l'état des produits
    const productsInCategory = products.filter(p => p.category_id === categoryId);
    console.log('Produits dans la catégorie:', productsInCategory);
    
    if (productsInCategory.length > 0) {
      const errorMessage = `Impossible de supprimer la catégorie "${category.name}" car elle contient ${productsInCategory.length} produit(s). Veuillez d'abord supprimer ou déplacer ces produits.`;
      console.log('Affichage du message d\'erreur:', errorMessage);
      toast.error(errorMessage);
      return;
    }
    
    // Si la catégorie est vide, demander confirmation
    if (window.confirm(`Êtes-vous sûr de vouloir supprimer la catégorie "${category.name}" ?`)) {
      try {
        const { error } = await categoryService.deleteCategory(categoryId);
        
        if (!error) {
          // Mettre à jour la liste des catégories
          setCategories(categories.filter(cat => cat.id !== categoryId));
          toast.success('Catégorie supprimée avec succès');
        } else {
          throw error;
        }
      } catch (error) {
        console.error('Erreur lors de la suppression de la catégorie:', error);
        toast.error('Une erreur est survenue lors de la suppression de la catégorie');
      }
    }
  };

  return (
    <div className="min-h-screen bg-white pb-16">
      <div className="container mx-auto px-4 py-6 max-w-2xl">
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <h1 className="text-2xl font-bold text-[#10182a]">Gestion des produits</h1>
            <button 
              onClick={() => navigate(-1)}
              className="flex items-center space-x-2 px-4 py-2 rounded-md bg-gradient-to-r from-[#10182a] to-[#2a4365] text-white hover:opacity-90 transition-opacity"
            >
              <span>Retour</span>
              <ArrowLeft className="h-5 w-5 ml-1" />
            </button>
          </div>
          
          <div className="space-y-6">
            
            <div className="flex items-center justify-between">
              <div className="flex space-x-2">
                <button 
                  onClick={() => {
                    setIsCreatingProduct(true);
                    setIsCreatingCategory(false);
                  }}
                  className="flex items-center space-x-2 px-4 py-2 rounded-md bg-gradient-to-r from-[#10182a] to-[#2a4365] text-white hover:opacity-90 transition-opacity"
                  disabled={isCreatingCategory || isCreatingProduct}
                >
                  <Plus size={20} />
                  <span>Nouveau produit</span>
                </button>
                <button 
                  onClick={() => {
                    setIsCreatingCategory(true);
                    setIsCreatingProduct(false);
                  }}
                  className="flex items-center space-x-2 px-4 py-2 rounded-md bg-gradient-to-r from-[#10182a] to-[#2a4365] text-white hover:opacity-90 transition-opacity"
                  disabled={isCreatingCategory || isCreatingProduct}
                >
                  <FolderPlus size={20} />
                  <span>Nouvelle catégorie</span>
                </button>
              </div>
            </div>
            
            <div className="space-y-6">
              {/* Formulaire de création de catégorie */}
              {isCreatingCategory && (
                <div className="card mb-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="text-lg font-semibold">Nouvelle catégorie</h3>
                    <button 
                      onClick={() => setIsCreatingCategory(false)}
                      className="text-gray-500 hover:text-gray-700"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-x">
                        <path d="M18 6 6 18"></path>
                        <path d="m6 6 12 12"></path>
                      </svg>
                    </button>
                  </div>
                  <form onSubmit={(e) => {
                    e.preventDefault();
                    handleCreateCategory();
                  }} className="space-y-4">
                    <div>
                      <label htmlFor="categoryName" className="block text-sm font-medium text-gray-700">
                        Nom de la catégorie
                      </label>
                      <input 
                        id="categoryName" 
                        type="text" 
                        className="input mt-1 w-full" 
                        required 
                        value={newCategoryName}
                        onChange={(e) => setNewCategoryName(e.target.value)}
                        autoFocus
                      />
                    </div>
                    <div className="flex space-x-2">
                      <button type="submit" className="flex items-center space-x-2 px-4 py-2 rounded-md bg-gradient-to-r from-[#10182a] to-[#2a4365] text-white hover:opacity-90 transition-opacity">
                        <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-save">
                          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                          <polyline points="17 21 17 13 7 13 7 21"></polyline>
                          <polyline points="7 3 7 8 15 8"></polyline>
                        </svg>
                        <span>Créer</span>
                      </button>
                      <button 
                        type="button" 
                        className="flex items-center px-4 py-2 rounded-md bg-gradient-to-r from-gray-300 to-gray-200 text-gray-700 hover:opacity-90 transition-opacity"
                        onClick={() => {
                          setIsCreatingCategory(false);
                          setNewCategoryName('');
                        }}
                      >
                        Annuler
                      </button>
                    </div>
                  </form>
                </div>
              )}

              {/* Formulaire de création ou modification de produit */}
              {isCreatingProduct && (
                <div className="mb-6">
                  <ProductForm
                    // Force le remontage du formulaire quand on passe d'un produit à un autre
                    key={editingProduct?.id ?? 'new'}
                    categories={categories}
                    onCancel={() => {
                      setIsCreatingProduct(false);
                      setEditingProduct(null);
                    }}
                    onSubmit={async (data) => {
                      if (editingProduct) {
                        await handleUpdateProduct(editingProduct.id, data);
                      } else {
                        await handleCreateProduct(data);
                      }
                      setIsCreatingProduct(false);
                    }}
                    initialData={editingProduct || undefined}
                  />
                </div>
              )}
            
            {loading ? (
              <div className="space-y-3 mt-4">
                {[1, 2, 3].map(i => (
                  <div key={i} className={`anim-fadeInUp delay-${i} rounded-xl border border-gray-100 p-4`} style={{boxShadow: '0 1px 4px rgba(0,0,0,0.06)'}}>
                    <div className="flex items-center space-x-3">
                      <div className="skeleton h-14 w-14 rounded-lg flex-shrink-0" />
                      <div className="flex-1 space-y-2">
                        <div className="skeleton h-4 w-2/3" />
                        <div className="skeleton h-3.5 w-1/3" />
                      </div>
                      <div className="skeleton h-8 w-8 rounded-full" />
                    </div>
                  </div>
                ))}
              </div>
            ) : (
                productsByCategory.map((category) => (
                  <div key={category.id} className="space-y-4">
                    <div className="flex items-center space-x-2 group bg-white p-3 rounded-lg">
                      {editingCategory?.id === category.id ? (
                        <div className="flex items-center space-x-2 flex-1">
                          <input
                            type="text"
                            value={editingCategoryName}
                            onChange={(e) => setEditingCategoryName(e.target.value)}
                            className="input text-lg font-semibold flex-1"
                            autoFocus
                          />
                          <button 
                            onClick={handleSaveCategory}
                            className="p-2 text-green-600 hover:bg-green-50 rounded-lg transition-colors"
                            title="Enregistrer les modifications"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-check">
                              <polyline points="20 6 9 17 4 12"></polyline>
                            </svg>
                          </button>
                          <button 
                            onClick={() => setEditingCategory(null)}
                            className="p-2 text-gray-600 hover:bg-white rounded-lg transition-colors"
                            title="Annuler"
                          >
                            <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="lucide lucide-x">
                              <path d="M18 6 6 18"></path>
                              <path d="m6 6 12 12"></path>
                            </svg>
                          </button>
                        </div>
                      ) : (
                        <>
                          <h2 
                            className="text-lg font-semibold text-gray-800 flex-1 cursor-pointer hover:text-blue-600 transition-colors"
                            onClick={() => {
                              setEditingCategory(category);
                              setEditingCategoryName(category.name);
                            }}
                          >
                            {category.name}
                          </h2>
                          <div className="flex items-center space-x-1">
                            <button
                              onClick={() => handleMoveCategory(category.id, 'up')}
                              className="p-2 text-gray-600 hover:text-blue-600 hover:bg-white rounded-lg transition-colors"
                              title="Monter la catégorie"
                            >
                              <ChevronUp size={18} />
                            </button>
                            <button
                              onClick={() => handleMoveCategory(category.id, 'down')}
                              className="p-2 text-gray-600 hover:text-blue-600 hover:bg-white rounded-lg transition-colors"
                              title="Descendre la catégorie"
                            >
                              <ChevronDown size={18} />
                            </button>
                            <button
                              onClick={() => handleEditCategory(category)}
                              className="p-2 text-gray-600 hover:text-blue-600 hover:bg-white rounded-lg transition-colors"
                              title="Modifier la catégorie"
                            >
                              <PenSquare size={18} />
                            </button>
                            <button
                              onClick={() => handleDeleteCategory(category.id)}
                              className="p-2 text-gray-600 hover:text-red-600 hover:bg-red-50 rounded-lg transition-colors"
                              title="Supprimer la catégorie"
                            >
                              <Trash2 size={18} />
                            </button>
                          </div>

                        </>
                      )}
                    </div>
                    <div className="space-y-3">
                      {category.products
                        .sort((a, b) => (a.display_order || 0) - (b.display_order || 0))
                        .map((product, index, productsArray) => 
                          renderProductCard(product, index, productsArray)
                        )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      <ConfirmSheet
        open={productToDelete !== null}
        title={`Supprimer "${productToDelete?.name ?? ''}" ?`}
        description='Il apparaîtra comme "Produit inconnu" dans les commandes et dettes passées qui le contiennent. Pour le retirer sans perdre cet historique, préférez le masquer (icône œil).'
        confirmLabel="Supprimer"
        danger
        onConfirm={confirmDeleteProduct}
        onCancel={() => setProductToDelete(null)}
      />
    </div>
  );
};

export default Products;
