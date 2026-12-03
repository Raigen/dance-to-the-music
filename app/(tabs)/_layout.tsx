import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs } from 'expo-router/js-tabs';
import type { ComponentProps } from 'react';
import { useTranslation } from 'react-i18next';
import type { ColorValue } from 'react-native';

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
  const { t } = useTranslation('navigation');

  return (
    <Tabs>
      <Tabs.Screen
        name="listen"
        options={{ title: t('tabs.listen'), tabBarIcon: tabIcon('ear', 'ear-outline') }}
      />
      <Tabs.Screen
        name="search"
        options={{ title: t('tabs.search'), tabBarIcon: tabIcon('search', 'search-outline') }}
      />
      <Tabs.Screen
        name="dances"
        options={{
          title: t('tabs.dances'),
          tabBarIcon: tabIcon('footsteps', 'footsteps-outline'),
        }}
      />
      <Tabs.Screen
        name="info"
        options={{
          title: t('tabs.info'),
          tabBarIcon: tabIcon('information-circle', 'information-circle-outline'),
        }}
      />
    </Tabs>
  );
}
