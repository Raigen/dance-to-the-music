import { Tabs } from 'expo-router/js-tabs';

import { TAB_TITLES } from '@/lib/screenTitles';

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen name="listen" options={{ title: TAB_TITLES.listen }} />
      <Tabs.Screen name="search" options={{ title: TAB_TITLES.search }} />
      <Tabs.Screen name="dances" options={{ title: TAB_TITLES.dances }} />
      <Tabs.Screen name="info" options={{ title: TAB_TITLES.info }} />
    </Tabs>
  );
}
