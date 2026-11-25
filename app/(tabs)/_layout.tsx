import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import type { ColorValue } from 'react-native';

import { TAB_TITLES } from '@/lib/screenTitles';

type IconName = ComponentProps<typeof Ionicons>['name'];

function tabIcon(focused: IconName, unfocused: IconName) {
  return function TabIcon(props: { focused: boolean; color: ColorValue; size: number }) {
    return (
      <Ionicons
        name={props.focused ? focused : unfocused}
        style={{ color: props.color }}
        size={props.size}
      />
    );
  };
}

export default function TabsLayout() {
  return (
    <Tabs>
      <Tabs.Screen
        name="listen"
        options={{ title: TAB_TITLES.listen, tabBarIcon: tabIcon('ear', 'ear-outline') }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: TAB_TITLES.search, tabBarIcon: tabIcon('search', 'search-outline') }}
      />
      <Tabs.Screen
        name="dances"
        options={{
          title: TAB_TITLES.dances,
          tabBarIcon: tabIcon('footsteps', 'footsteps-outline'),
        }}
      />
      <Tabs.Screen
        name="info"
        options={{
          title: TAB_TITLES.info,
          tabBarIcon: tabIcon('information-circle', 'information-circle-outline'),
        }}
      />
    </Tabs>
  );
}
