import { StatusBar } from 'expo-status-bar';
import { StyleSheet, Text, View } from 'react-native';
import * as Updates from 'expo-updates';

// "embedded" in the APK, "U1" in the first published update.
const LABEL = process.env.EXPO_PUBLIC_UPDATE ?? 'embedded';

export default function App() {
  return (
    <View style={styles.container}>
      <Text style={styles.label}>{LABEL}</Text>
      <Text>isEmbeddedLaunch: {String(Updates.isEmbeddedLaunch)}</Text>
      <Text>updateId: {Updates.updateId ?? 'none'}</Text>
      <StatusBar style="auto" />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#fff',
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontSize: 64,
    fontWeight: 'bold',
  },
});
