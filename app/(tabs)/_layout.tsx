import { Ionicons } from "@expo/vector-icons";
import { Tabs } from "expo-router";

export default function Layout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: "#00BFFF",
        tabBarInactiveTintColor: "#999",
        tabBarStyle: {
          backgroundColor: "#f9f9f9",
          borderTopColor: "#e0e0e0",
          height: 60,
          shadowOpacity: 0.1,
          elevation: 4,
        },
        tabBarLabelStyle: {
          fontSize: 12,
          fontWeight: "600",
        },
      }}
    >
      {/* Home / Day Planner */}
      <Tabs.Screen
        name="dayplanner"
        options={{
          title: "Home",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="home-outline" size={size} color={color} />
          ),
        }}
      />

      {/* Recovery Tracker */}
      <Tabs.Screen
        name="recovery"
        options={{
          title: "Recovery",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="bed-outline" size={size} color={color} />
          ),
        }}
      />

      {/* Study Tracker */}
      <Tabs.Screen
        name="study"
        options={{
          title: "Study",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="book-outline" size={size} color={color} />
          ),
        }}
      />

      {/* Cricket Tracker */}
      <Tabs.Screen
        name="cricket"
        options={{
          title: "Cricket",
          tabBarIcon: ({ color, size }) => (
            <Ionicons name="baseball-outline" size={size} color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
