import { Alert, Platform } from 'react-native';

/** Yes/no question before something is removed. */
export function confirmAction(o: { title: string; message: string; cancel: string; confirm: string; onConfirm: () => void }) {
  if (Platform.OS === 'web') {
    if (window.confirm(`${o.title}\n\n${o.message}`)) o.onConfirm();
    return;
  }
  Alert.alert(o.title, o.message, [
    { text: o.cancel, style: 'cancel' },
    { text: o.confirm, style: 'destructive', onPress: o.onConfirm },
  ]);
}
