import { useTranslation } from 'react-i18next';
import { ScrollView, StyleSheet, Text } from 'react-native';

export default function InfoScreen() {
  const { t } = useTranslation(['info', 'navigation']);

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {t('navigation:tabs.info')}
      </Text>

      <Text style={styles.heading} accessibilityRole="header">
        {t('recommendations.heading')}
      </Text>
      <Text style={styles.body}>{t('recommendations.body')}</Text>

      <Text style={styles.heading} accessibilityRole="header">
        {t('privacy.heading')}
      </Text>
      <Text style={styles.body}>{t('privacy.body')}</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    padding: 16,
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: 'bold',
  },
  heading: {
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 8,
  },
  body: {
    fontSize: 16,
    lineHeight: 22,
  },
});
