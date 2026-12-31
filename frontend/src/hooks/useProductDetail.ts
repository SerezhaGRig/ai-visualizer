import { useState, useEffect } from 'react';
import type { Product } from '../types';
import { api } from '../apiClient';

export function useProductDetail(id: string | undefined) {
  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadProduct() {
      setLoading(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });

      if (!id) {
        setLoading(false);
        return;
      }

      try {
        const [prod, related] = await Promise.all([
          api.getProductById(id),
          api.getRelatedProducts(id, 3),
        ]);

        setProduct(prod);
        setRelatedProducts(related);
      } catch (error) {
        console.error("Failed to load product details", error);
      } finally {
        setLoading(false);
      }
    }
    loadProduct();
  }, [id]);

  return { product, relatedProducts, loading };
}
