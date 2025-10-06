// app/(protected)/(tabs)/index.tsx
// import React, { useCallback, useEffect, useState } from 'react';
// import { View, Text, Pressable } from 'react-native';
// import { doc, getDoc } from 'firebase/firestore';
// import { useRouter } from 'expo-router';

// import { useAuth } from '@/src/context/AuthContext';
// import { useT } from '@/src/context/I18nContext';
// import { useTheme } from '@/src/context/ThemeContext';
// import { db } from '@/src/firebase/config';
// import type { Player } from '@/src/types';
// import Screen from '@/src/components/Screen';
// import HomeEventList from '@/src/components/HomeEventList';

// export default function ProtectedHome() {
//   const { user, signOutApp } = useAuth();
//   const t = useT();
//   const router = useRouter();
//   const { colors } = useTheme();
//   const [player, setPlayer] = useState<Player | null>(null);
//   const [refreshing, setRefreshing] = useState(false);

//   const loadPlayer = useCallback(async () => {
//     if (!user) return;
//     try {
//       const ref = doc(db, 'players', user.uid);
//       const snap = await getDoc(ref);
//       setPlayer(snap.exists() ? (snap.data() as Player) : null);
//     } catch (err) {
//       console.error('Error fetching player profile:', err);
//     }
//   }, [user]);

//   useEffect(() => {
//     loadPlayer();
//   }, [loadPlayer]);

//   const name = player?.name || user?.email || '';

//   return (
//     <Screen noScroll padded={false}>
//       <HomeEventList
//         refreshing={refreshing}
//         onRefreshed={() => setRefreshing(false)}
//         // ✅ Pass preferred clubs (Record<location, string[]>)
//         preferredClubs={player?.preferredClubs ?? null}
//         ListHeaderComponent={
//           <View style={{ marginBottom: 8 }}>
//             <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 12 }}>
//               {!!name ? t('welcomeName', { name }) : t('welcome')}
//             </Text>
//             <Text style={{ fontSize: 20, fontWeight: '700', textAlign: 'center', color: colors.text, marginVertical: 8 }}>
//               {t('upcomingEvents')}
//             </Text>
//           </View>
//         }
//         ListFooterComponent={
//           <View style={{ marginTop: 24, alignItems: 'center' }}>
//             <Pressable onPress={signOutApp} style={{ paddingVertical: 10, paddingHorizontal: 16 }}>
//               <Text style={{ color: '#e53935', fontWeight: '700' }}>{t('logout')}</Text>
//             </Pressable>
//           </View>
//         }
//       />
//     </Screen>
//   );
// }

// app/(protected)/(tabs)/index.tsx
import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import { doc, onSnapshot } from 'firebase/firestore';
import { useRouter } from 'expo-router';

import { useAuth } from '@/src/context/AuthContext';
import { useT } from '@/src/context/I18nContext';
import { useTheme } from '@/src/context/ThemeContext';
import { db } from '@/src/firebase/config';
import type { Player } from '@/src/types';
import Screen from '@/src/components/Screen';
import HomeEventList from '@/src/components/HomeEventList';

export default function ProtectedHome() {
  const { user, signOutApp } = useAuth();
  const t = useT();
  const router = useRouter();
  const { colors } = useTheme();

  const [player, setPlayer] = useState<Player | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  // 🔴 Real-time subscription to the player doc
  useEffect(() => {
    if (!user) {
      setPlayer(null);
      return;
    }
    const ref = doc(db, 'players', user.uid);
    const unsub = onSnapshot(
      ref,
      (snap) => setPlayer(snap.exists() ? (snap.data() as Player) : null),
      (err) => console.error('onSnapshot player error:', err)
    );
    return () => unsub();
  }, [user]);

  const name = player?.name || user?.email || '';

  return (
    <Screen noScroll padded={false}>
      <HomeEventList
        refreshing={refreshing}
        onRefreshed={() => setRefreshing(false)}
        // ✅ Pass preferred clubs (Record<location, string[]>)
        preferredClubs={player?.preferredClubs ?? null}
        ListHeaderComponent={
          <View style={{ marginBottom: 8 }}>
            <Text style={{ fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 12 }}>
              {!!name ? t('welcomeName', { name }) : t('welcome')}
            </Text>
            <Text style={{ fontSize: 20, fontWeight: '700', textAlign: 'center', color: colors.text, marginVertical: 8 }}>
              {t('upcomingEvents')}
            </Text>
          </View>
        }
        ListFooterComponent={
          <View style={{ marginTop: 24, alignItems: 'center' }}>
            <Pressable onPress={signOutApp} style={{ paddingVertical: 10, paddingHorizontal: 16 }}>
              <Text style={{ color: '#e53935', fontWeight: '700' }}>{t('logout')}</Text>
            </Pressable>
          </View>
        }
      />
    </Screen>
  );
}
