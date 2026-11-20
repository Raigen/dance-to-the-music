import { Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { APP_TITLE } from '@/lib/app';

export default function HomeScreen() {
  return (
    <View style={styles.container}>
      <Stack.Screen options={{ title: APP_TITLE }} />
      <Text style={styles.title}>{APP_TITLE}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
});
