import { NavigationContainer } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Animated,
  Image,
  StatusBar,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AppNavigator from "./src/navigation/AppNavigator";

const LOGO_APP = require("./assets/icon.png");

export default function App() {
  const [mostrarSplash, setMostrarSplash] = useState(true);
  const fadeAnim = useRef(new Animated.Value(1)).current;
  const scaleAnim = useRef(new Animated.Value(0.9)).current;

  useEffect(() => {
    Animated.spring(scaleAnim, {
      toValue: 1,
      friction: 7,
      tension: 60,
      useNativeDriver: true,
    }).start();

    const timer = setTimeout(() => {
      Animated.timing(fadeAnim, {
        toValue: 0,
        duration: 350,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) {
          setMostrarSplash(false);
        }
      });
    }, 1200);

    return () => clearTimeout(timer);
  }, [fadeAnim, scaleAnim]);

  return (
    <SafeAreaProvider>
      <NavigationContainer>
        <AppNavigator />
      </NavigationContainer>

      {mostrarSplash && (
        <Animated.View
          pointerEvents="none"
          style={[styles.splashOverlay, { opacity: fadeAnim }]}
        >
          <StatusBar barStyle="light-content" />
          <LinearGradient
            colors={["#A91038", "#981035", "#6E001D"]}
            style={styles.splashGradient}
          >
            <Animated.View
              style={[
                styles.logoShadowBox,
                { transform: [{ scale: scaleAnim }] },
              ]}
            >
              <View style={styles.logoClipBox}>
                <Image
                  source={LOGO_APP}
                  style={styles.logoImage}
                  resizeMode="cover"
                />
              </View>
            </Animated.View>

            <ActivityIndicator
              size="small"
              color="#FAD4E2"
              style={styles.spinner}
            />
          </LinearGradient>
        </Animated.View>
      )}
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  splashOverlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 999,
  },
  splashGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  logoShadowBox: {
    borderRadius: 42,
    shadowColor: "#3D0010",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.35,
    shadowRadius: 16,
    elevation: 10,
  },
  logoClipBox: {
    width: 190,
    height: 190,
    borderRadius: 42,
    overflow: "hidden",
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#FFF5F7",
  },
  logoImage: {
    width: "108%",
    height: "108%",
  },
  spinner: {
    marginTop: 28,
  },
});