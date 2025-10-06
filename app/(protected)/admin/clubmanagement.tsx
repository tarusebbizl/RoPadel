// expo/RoPadel/app/(protected)/admin/clubmanagement.tsx

import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList } from 'react-native';
import { useRouter } from 'expo-router';
import { useTheme } from '@/src/context/ThemeContext';
import { useT } from '@/src/context/I18nContext';
import { db } from '@/src/firebase/config';
import { collection, getDocs, query, orderBy } from 'firebase/firestore';
import type { Club } from '@/src/types/club';
import { Ionicons } from '@expo/vector-icons';
import Screen from '@/src/components/Screen';

export default function ClubManagementScreen() {
  const { colors, isDark } = useTheme();
  const t = useT();
  const router = useRouter();
  
  const [clubs, setClubs] = useState<Club[]>([]);

  const loadClubs = useCallback(async () => {
    try {
      const q = query(collection(db, 'clubs'), orderBy('name'));
      const snapshot = await getDocs(q);
      const clubsData = snapshot.docs.map(doc => ({
        id: doc.id,
        ...doc.data()
      } as Club));
      setClubs(clubsData);
    } catch (error: any) {
      console.error('Error loading clubs:', error);
    }
  }, []);

  const ListHeaderComponent = useCallback(() => (
    <View style={{ 
      flexDirection: 'row', 
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 16
    }}>
      <Text style={{ 
        fontSize: 24, 
        fontWeight: 'bold', 
        color: colors.text 
      }}>
        {t('clubs') ?? 'Clubs'}
      </Text>
      
      <Pressable
        onPress={() => router.push('/(protected)/admin/new-club')}
        style={({ pressed }) => ({
          backgroundColor: colors.primary,
          padding: 12,
          borderRadius: 999,
          opacity: pressed ? 0.8 : 1,
        })}
      >
        <Ionicons name="add-outline" size={24} color="#fff" />
      </Pressable>
    </View>
  ), [colors.primary, colors.text, router, t]);

  const renderItem = useCallback(({ item: club }: { item: Club }) => (
    <Pressable
      onPress={() => router.push(`/(protected)/admin/club/${club.id}`)}
      style={({ pressed }) => ({
        padding: 16,
        backgroundColor: pressed 
          ? isDark ? colors.surface : '#F3F4F6'
          : colors.surface,
        borderRadius: 12,
        borderWidth: 1,
        borderColor: colors.border,
        marginBottom: 12,
      })}
    >
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ 
            fontSize: 18, 
            fontWeight: '600', 
            color: colors.text,
            marginBottom: 4
          }}>
            {club.name}
          </Text>
          <Text style={{ color: colors.textSecondary ?? colors.text }}>
            {club.location}
          </Text>
        </View>

        <View style={{ 
          backgroundColor: club.isActive 
            ? isDark ? '#22C55E20' : '#22C55E15'
            : isDark ? '#EF444420' : '#EF444415',
          paddingHorizontal: 8,
          paddingVertical: 4,
          borderRadius: 999,
          minWidth: 80,
          alignItems: 'center'
        }}>
          <Text style={{ 
            color: club.isActive ? '#22C55E' : '#EF4444',
            fontWeight: '600'
          }}>
            {club.isActive ? t('active') ?? 'Active' : t('inactive') ?? 'Inactive'}
          </Text>
        </View>
      </View>

      {club.calendarSettings?.enabled && (
        <View style={{ 
          flexDirection: 'row', 
          alignItems: 'center',
          marginTop: 8 
        }}>
          <Ionicons 
            name="calendar-outline" 
            size={16} 
            color={colors.textSecondary ?? colors.text} 
          />
          <Text style={{ 
            color: colors.textSecondary ?? colors.text,
            marginLeft: 4,
            fontSize: 13
          }}>
            Calendar Enabled
          </Text>
        </View>
      )}
    </Pressable>
  ), [colors, isDark, router, t]);

  return (
    <Screen noScroll>
      <FlatList
        data={clubs}
        renderItem={renderItem}
        keyExtractor={item => item.id}
        ListHeaderComponent={ListHeaderComponent}
        contentContainerStyle={{ 
          padding: 16,
          flexGrow: 1
        }}
        onRefresh={loadClubs}
        refreshing={false}
        ListEmptyComponent={
          <View style={{ 
            flex: 1, 
            alignItems: 'center',
            justifyContent: 'center',
            marginTop: 32
          }}>
            <Text style={{ 
              color: colors.textSecondary ?? colors.text,
              marginBottom: 8 
            }}>
              {t('noClubs') ?? 'No clubs yet'}
            </Text>
            <Text style={{ 
              color: colors.textSecondary ?? colors.text,
              fontSize: 13
            }}>
              {t('tapPlusToAdd') ?? 'Tap + to add a new club'}
            </Text>
          </View>
        }
      />
    </Screen>
  );
}