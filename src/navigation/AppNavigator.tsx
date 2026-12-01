import { Ionicons } from "@expo/vector-icons";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createStackNavigator } from "@react-navigation/stack";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import CatalogScreen from "../screens/CatalogScreen";
import DetailScreen from "../screens/DetailScreen";
import LoansScreen from "../screens/LoansScreen";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";

const Stack = createStackNavigator();
const Tab = createBottomTabNavigator();

const TAB_CONFIG: Record<
  string,
  { label: string; icon: string; iconOutline: string }
> = {
  Inicio: {
    label: "Inicio",
    icon: "home",
    iconOutline: "home-outline",
  },
  Prestamos: {
    label: "Préstamos",
    icon: "documents",
    iconOutline: "documents-outline",
  },
  Perfil: {
    label: "Perfil",
    icon: "person",
    iconOutline: "person-outline",
  },
};

function CustomTabBar({ state, navigation }: any) {
  const insets = useSafeAreaInsets();

  return (
    <View
      pointerEvents="box-none"
      style={[
        styles.tabWrapper,
        { bottom: Math.max(insets.bottom, 12) + 8 },
      ]}
    >
      <View style={styles.tabBar}>
        {state.routes.map((route: any, index: number) => {
          const isFocused = state.index === index;
          const config = TAB_CONFIG[route.name] ?? {
            label: route.name,
            icon: "ellipse",
            iconOutline: "ellipse-outline",
          };

          const onPress = () => {
            const event = navigation.emit({
              type: "tabPress",
              target: route.key,
              canPreventDefault: true,
            });
            if (!isFocused && !event.defaultPrevented) {
              navigation.navigate(route.name);
            }
          };

          return (
            <View key={route.key} style={styles.tabSlot}>
              <Pressable
                onPress={onPress}
                style={[styles.tabPill, isFocused && styles.tabPillActive]}
              >
                <Ionicons
                  name={(isFocused ? config.icon : config.iconOutline) as any}
                  size={21}
                  color={isFocused ? "#9E0B33" : "#FFFFFF"}
                />
                <Text
                  numberOfLines={1}
                  style={[styles.tabLabel, isFocused && styles.tabLabelActive]}
                >
                  {config.label}
                </Text>
              </Pressable>
            </View>
          );
        })}
      </View>
    </View>
  );
}

// Navegación principal
function MainTabs() {
  return (
    <Tab.Navigator
      tabBar={(props) => <CustomTabBar {...props} />}
      screenOptions={{ headerShown: false }}
    >
      <Tab.Screen name="Inicio" component={CatalogScreen} />
      <Tab.Screen name="Prestamos" component={LoansScreen} />
      {/* Descomenta si también quieres la pestaña de Perfil en el navbar:
      <Tab.Screen name="Perfil" component={ProfileScreen} />
      */}
    </Tab.Navigator>
  );
}

// Navegación general
export default function AppNavigator() {
  return (
    <Stack.Navigator>
      <Stack.Screen
        name="Login"
        component={LoginScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="Registro"
        component={RegisterScreen}
        options={{ headerShown: false }}
      />

      <Stack.Screen
        name="Principal"
        component={MainTabs}
        options={{ headerShown: false }}
      />

      <Stack.Screen name="Detalle" component={DetailScreen} />
    </Stack.Navigator>
  );
}

const styles = StyleSheet.create({
  tabWrapper: {
    position: "absolute",
    left: 16,
    right: 16,
  },
  tabBar: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#A30B35",
    borderRadius: 34,
    height: 64,
    paddingHorizontal: 18,
    shadowColor: "#4A0013",
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.25,
    shadowRadius: 10,
    elevation: 12,
  },
  tabSlot: {
    flex: 1,
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  tabPill: {
    height: "100%",
    width: "82%",
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    gap: 2,
  },
  tabPillActive: {
    backgroundColor: "#FFFFFF",
  },
  tabLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#FFFFFF",
  },
  tabLabelActive: {
    color: "#9E0B33",
    fontWeight: "800",
  },
});