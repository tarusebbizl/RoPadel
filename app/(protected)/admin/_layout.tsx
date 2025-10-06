//

import { Stack } from 'expo-router';

export default function AdminLayout() {
  return (
    <Stack>
      <Stack.Screen 
        name="clubmanagement" 
        options={{ 
          title: 'Club Management',
          headerShown: true
        }} 
      />
      <Stack.Screen 
        name="new-club" 
        options={{ 
          title: 'New Club',
          presentation: 'modal'
        }} 
      />
    </Stack>
  );
}