import { LinearGradient } from "expo-linear-gradient";
import { useEffect, useRef } from "react";
import {
    Animated,
    Platform,
    SafeAreaView,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

/* ============================
   THEME TOKENS (no provider yet)
   ============================ */
export const Colors = {
  // Base
  bgTop: "#E3F2FD",
  bgBottom: "#F9F9F9",
  card: "#FFFFFF",
  text: "#111827",
  textMuted: "#6B7280",

  // Brand
  primary: "#00BFFF",
  primaryDark: "#0d47a1",
  accent: "#00796B",

  // Status
  success: "#4CAF50",
  warn: "#FFC107",
  danger: "#E53935",

  // Lines
  line: "#E5E7EB",
};

export const Spacing = {
  xs: 6,
  sm: 10,
  md: 14,
  lg: 20,
  xl: 24,
  xxl: 32,
  screenPad: 16,
  sectionGap: 20,
  cardPad: 14,
};

/* ============================
   SHADOW PRESET (soft, Apple-ish)
   ============================ */
const shadow = Platform.select({
  ios: {
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
  },
  android: { elevation: 4 },
  default: {},
});

/* ============================
   ANIMATED WRAPPER
   ============================ */
export const AnimatedIn = ({ delay = 0, children, style }) => {
  const opacity = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(8)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 300, useNativeDriver: true, delay }),
      Animated.timing(translateY, { toValue: 0, duration: 300, useNativeDriver: true, delay }),
    ]).start();
  }, [delay, opacity, translateY]);

  return (
    <Animated.View style={[{ opacity, transform: [{ translateY }] }, style]}>
      {children}
    </Animated.View>
  );
};

/* ============================
   REUSABLE UI PRIMITIVES
   ============================ */

// Screen wrapper with gradient background and safe padding
export const ScreenWrapper = ({ title, right, children }) => {
  return (
    <LinearGradient colors={[Colors.bgTop, Colors.bgBottom]} style={{ flex: 1 }}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.header}>
          <Text style={styles.headerTitle}>{title}</Text>
          <View style={styles.headerRight}>{right}</View>
        </View>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: Spacing.screenPad,
            paddingBottom: Spacing.xxl + 20,
          }}
          showsVerticalScrollIndicator={false}
        >
          {children}
        </ScrollView>
      </SafeAreaView>
    </LinearGradient>
  );
};

// Section with title and optional description
export const Section = ({ title, subtitle, children, style }) => {
  return (
    <View style={[{ marginBottom: Spacing.sectionGap }, style]}>
      {title ? (
        <View style={{ marginBottom: Spacing.sm }}>
          <Text style={styles.sectionTitle}>{title}</Text>
          {!!subtitle && <Text style={styles.sectionSubtitle}>{subtitle}</Text>}
        </View>
      ) : null}
      {children}
    </View>
  );
};

// Card with radius 12 and soft shadow
export const Card = ({ children, style, onPress }) => {
  const Container = onPress ? TouchableOpacity : View;
  return (
    <AnimatedIn>
      <Container
        activeOpacity={0.9}
        onPress={onPress}
        style={[styles.card, shadow, style]}
      >
        {children}
      </Container>
    </AnimatedIn>
  );
};

// Progress bar (rounded)
export const ProgressBar = ({ value = 0 }) => {
  const clamped = Math.max(0, Math.min(100, value));
  return (
    <View style={styles.progressWrap}>
      <View style={[styles.progressFill, { width: `${clamped}%` }]} />
    </View>
  );
};

// Small stat tile
export const StatTile = ({ label, value, hint, color = Colors.primary }) => (
  <Card style={{ padding: Spacing.cardPad }}>
    <Text style={[styles.statValue, { color }]}>{value}</Text>
    <Text style={styles.statLabel}>{label}</Text>
    {!!hint && <Text style={styles.statHint}>{hint}</Text>}
  </Card>
);

/* ============================
   SAMPLE SCREEN (TODAY)
   Replace with your real content later
   ============================ */
export const TodayScreen = () => {
  return (
    <ScreenWrapper
      title="Today"
      right={
        <View style={{ flexDirection: "row", gap: 12 }}>
          {/* placeholder for icons/buttons in header */}
        </View>
      }
    >
      <Section title="Focus" subtitle="Lock in and get it done">
        <Card style={{ padding: Spacing.cardPad }}>
          <Text style={styles.cardTitle}>🎯 Focus Session</Text>
          <Text style={styles.cardBody}>00:25:00</Text>
          <View style={{ flexDirection: "row", gap: Spacing.sm, marginTop: Spacing.sm }}>
            <PillButton label="Start" variant="primary" />
            <PillButton label="Reset" variant="ghost" />
          </View>
        </Card>
      </Section>

      <Section title="Recovery" subtitle="Keep it light and consistent">
        <View style={styles.grid2}>
          <StatTile label="Hydration" value="4 / 8" hint="glasses" color={Colors.primary} />
          <StatTile label="Sleep" value="7.0h" hint="last night" color={Colors.accent} />
        </View>
        <Card style={{ padding: Spacing.cardPad, marginTop: Spacing.md }}>
          <Text style={styles.cardTitle}>Recovery Score</Text>
          <View style={{ marginVertical: Spacing.sm }}>
            <ProgressBar value={72} />
          </View>
          <Text style={[styles.cardHint, { color: Colors.warn }]}>Moderate • aim for 8h sleep</Text>
        </Card>
      </Section>

      <Section title="Up Next" subtitle="Stay ahead of the clock">
        <Card style={{ padding: Spacing.cardPad }}>
          <Text style={styles.cardTitle}>⏭ Next: Study Physics</Text>
          <Text style={styles.cardHint}>5:30 – 6:30 PM</Text>
        </Card>
      </Section>
    </ScreenWrapper>
  );
};

/* ============================
   BUTTON PRIMITIVE (rounded)
   ============================ */
export const PillButton = ({ label, onPress, variant = "primary" }) => {
  const variants = {
    primary: {
      bg: Colors.primary,
      fg: "#FFFFFF",
      border: "transparent",
    },
    ghost: {
      bg: "#FFFFFF",
      fg: Colors.text,
      border: Colors.line,
    },
  };
  const v = variants[variant] || variants.primary;
  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      style={[
        {
          borderRadius: 999,
          paddingVertical: 10,
          paddingHorizontal: 16,
          backgroundColor: v.bg,
          borderWidth: v.border === "transparent" ? 0 : StyleSheet.hairlineWidth,
          borderColor: v.border === "transparent" ? "transparent" : v.border,
        },
        shadow,
      ]}
    >
      <Text style={{ color: v.fg, fontWeight: "700" }}>{label}</Text>
    </TouchableOpacity>
  );
};

/* ============================
   STYLES
   ============================ */
const styles = StyleSheet.create({
  header: {
    paddingHorizontal: Spacing.screenPad,
    paddingTop: Spacing.sm,
    paddingBottom: Spacing.md,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headerTitle: {
    fontSize: 24,
    fontWeight: "800",
    color: Colors.primaryDark,
    letterSpacing: 0.2,
  },
  headerRight: { flexDirection: "row", alignItems: "center" },

  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: Colors.text,
  },
  sectionSubtitle: {
    marginTop: 2,
    color: Colors.textMuted,
    fontSize: 13,
  },

  card: {
    borderRadius: 12, // your chosen geometry
    backgroundColor: Colors.card,
  },

  progressWrap: {
    height: 10,
    borderRadius: 8,
    backgroundColor: "#E5F6FF",
    overflow: "hidden",
  },
  progressFill: {
    height: "100%",
    backgroundColor: Colors.primary,
    borderRadius: 8,
  },

  statValue: {
    fontSize: 22,
    fontWeight: "800",
  },
  statLabel: {
    marginTop: 4,
    color: Colors.text,
    fontWeight: "600",
  },
  statHint: {
    marginTop: 2,
    color: Colors.textMuted,
    fontSize: 12,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: Colors.text,
  },
  cardBody: {
    marginTop: 6,
    fontSize: 22,
    fontWeight: "800",
    color: Colors.primaryDark,
  },
  cardHint: {
    marginTop: 6,
    color: Colors.textMuted,
    fontSize: 12,
  },

  grid2: {
    flexDirection: "row",
    gap: Spacing.md,
  },
});
