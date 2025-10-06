// src/ui/makeStyles.ts
import { StyleSheet } from 'react-native';
import { useTheme } from '@/src/context/ThemeContext';

// Usage: const styles = useStyles((c)=>({...}))
export function useStyles<T extends Record<string, any>>(factory: (colors: any)=>T) {
  const { colors } = useTheme();
  return StyleSheet.create(factory(colors));
}
