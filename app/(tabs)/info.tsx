import { ScrollView, StyleSheet, Text } from 'react-native';

import { TAB_TITLES } from '@/lib/screenTitles';

export default function InfoScreen() {
  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title} accessibilityRole="header">
        {TAB_TITLES.info}
      </Text>

      <Text style={styles.heading} accessibilityRole="header">
        So entstehen die Empfehlungen
      </Text>
      <Text style={styles.body}>
        Die App bestimmt Tempo und Takt eines Liedes, entweder aus der Liederdatenbank oder indem
        sie das Lied über das Mikrofon anhört. Das Tempo vergleicht sie mit den Tempobereichen der
        Tänze und schlägt dir die passenden Tänze vor. Die Bewertungen anderer Nutzerinnen und
        Nutzer helfen, die Vorschläge zu verbessern.
      </Text>

      <Text style={styles.heading} accessibilityRole="header">
        Datenschutz
      </Text>
      <Text style={styles.body}>
        Die Aufnahme wird nur auf deinem Gerät analysiert und nicht gespeichert. Gespeichert werden
        nur das gemessene Tempo (BPM), die Taktart, deine Bewertungen und Lieder, die du anlegst.
        Sie sind mit einer anonymen Kennung verknüpft, ohne Konto und ohne persönliche Daten.
      </Text>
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
