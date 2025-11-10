import Constants from "expo-constants";
import { Platform, StatusBar, View } from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import RootNavigator from "./src/navigation/RootNavigator";
import { ThemeProvider } from "./src/theme/ThemeProvider";

export default function App() {
  const androidTop = Platform.OS === "android" ? Constants.statusBarHeight : 0;

  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <View style={{ paddingTop: androidTop, flex: 1, backgroundColor: "transparent" }}>
          <StatusBar
            barStyle="light-content"
            translucent
            backgroundColor="transparent"
          />
          <SafeAreaView style={{ flex: 1 }}>
            <RootNavigator />
          </SafeAreaView>
        </View>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}
