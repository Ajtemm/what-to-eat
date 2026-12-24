import { DishesView } from '@/components/dishes-view';
import { FridgeView } from '@/components/fridge-view';
import { useHome } from '@/store/home';
import { usePantry } from '@/store/pantry';

/** Home: an empty fridge asks what you have; otherwise it goes straight to the dishes. */
export default function HomeScreen() {
  const empty = usePantry((s) => s.ids.length === 0);
  const picking = useHome((s) => s.picking);
  return empty || picking ? <FridgeView /> : <DishesView />;
}
