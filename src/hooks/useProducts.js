import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useToast } from '../components/ui/Toast';
import { localProducts } from '../lib/localDb';
import { mergeProduct } from '../utils/products';
import { addProduct, deleteProducts, fetchProducts, importProducts, updateProduct } from '../services/apiProducts';
import { useAuth } from './useAuth';
import { useSubscription } from './useSubscription';

const KEY = ['products'];
const byCode = (code) => (p) => p.code && p.code.toLowerCase() === code.toLowerCase();

/** The product library: the person's own products and the company's. */
export function useProducts() {
  const { user } = useAuth();
  const { isGuestAccount } = useSubscription();
  return useQuery({
    queryKey: [...KEY, isGuestAccount ? 'guest' : user?.id],
    queryFn: async () => (isGuestAccount ? localProducts.list() : fetchProducts()),
    enabled: isGuestAccount || Boolean(user?.id),
    staleTime: 10 * 60 * 1000,
  });
}

function useProductChange(mutationFn, done) {
  const client = useQueryClient();
  const toast = useToast();
  return useMutation({
    mutationFn,
    onSuccess: async (result, input) => {
      await client.invalidateQueries({ queryKey: KEY });
      const message = done(result, input);
      if (message) toast.success(message);
    },
    onError: (error) => toast.error(error.message),
  });
}

/** Adds a product, or changes it when it has an id. Resolves to the saved product. */
export function useSaveProduct() {
  const { isGuestAccount } = useSubscription();
  return useProductChange(async ({ id, ...product }) => {
    if (!isGuestAccount) return id ? updateProduct(id, product) : addProduct(product);
    if (product.code && localProducts.list().some((p) => p.id !== id && byCode(product.code)(p))) throw new Error('มีสินค้ารหัสนี้ในคลังแล้ว');
    return id ? localProducts.update(id, product) : localProducts.add({ source: 'own', ...product });
  }, (_, { id }) => (id ? 'แก้สินค้าแล้ว' : 'เพิ่มเข้าคลังแล้ว'));
}

export function useDeleteProducts() {
  const { isGuestAccount } = useSubscription();
  return useProductChange(async (ids) => (isGuestAccount ? localProducts.purge(ids) : deleteProducts(ids)), (_, ids) => `ลบ ${ids.length} รายการแล้ว`);
}

/** Resolves to the products that could not be saved. */
export function useImportProducts() {
  const { isGuestAccount } = useSubscription();
  return useProductChange(async ({ products, ...options }) => {
    if (!isGuestAccount) return importProducts(products, options);
    products.forEach((product) => {
      const same = product.code && localProducts.list().find(byCode(product.code));
      if (same) localProducts.update(same.id, mergeProduct(same, product));
      else localProducts.add({ source: 'own', ...product });
    });
    return [];
  }, (failed, { products }) => (failed.length < products.length ? `นำเข้า ${products.length - failed.length} รายการแล้ว` : ''));
}
