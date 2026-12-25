import { useLang } from '@/i18n';
import { useCatalog } from '@/store/catalog';
import { useShopping } from '@/store/shopping';
import { useSnackbar } from '@/store/snackbar';

/** Puts missing ingredients on the shopping list and says so, with a way back. */
export function useAddToList() {
  const { t, loc } = useLang();
  const { ingredientById } = useCatalog();
  return (ids: string[], recipeId: string) => {
    const undo = useShopping.getState().addIngredients(ids, recipeId);
    const names = ids.map((id) => loc(ingredientById.get(id)?.name) || id).join(', ');
    useSnackbar.getState().show(t('missing.added', { names }), undo);
  };
}
