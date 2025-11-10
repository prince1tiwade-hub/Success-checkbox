import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
  Alert,
  Dimensions,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { BarChart, LineChart } from "react-native-chart-kit";

const screenWidth = Dimensions.get("window").width;

export default function RecoveryScreen() {
  const [sleepHours, setSleepHours] = useState("");
  const [hydration, setHydration] = useState(0);
  const [sleepGoal, setSleepGoal] = useState(8);
  const [hydrationGoal, setHydrationGoal] = useState(8);
  const [recoveryScore, setRecoveryScore] = useState(0);
  const [quote, setQuote] = useState("");
  const [sleepLog, setSleepLog] = useState<Record<string, number>>({});
  const [hydrationLog, setHydrationLog] = useState<Record<string, number>>({});

  const todayKey = new Date().toISOString().slice(0, 10);

  const quotes = [
    "Sleep well, hydrate better, recover best.",
    "Recovery isn't rest — it's preparation for greatness.",
    "You rebuild when you rest, not when you rush.",
    "Sleep fuels your discipline.",
    "Every drop of water counts as progress.",
  ];

  // ---------- Load saved data ----------
  useEffect(() => {
    const load = async () => {
      try {
        const savedSleep = await AsyncStorage.getItem("sleepLog");
        const savedHydration = await AsyncStorage.getItem("hydrationLog");
        const savedGoals = await AsyncStorage.getItem("recoveryGoals");
        if (savedSleep) setSleepLog(JSON.parse(savedSleep));
        if (savedHydration) setHydrationLog(JSON.parse(savedHydration));
        if (savedGoals) {
          const g = JSON.parse(savedGoals);
          setSleepGoal(g.sleepGoal || 8);
          setHydrationGoal(g.hydrationGoal || 8);
        }
        setQuote(quotes[new Date().getDate() % quotes.length]);

        if (savedHydration) {
          const hyd = JSON.parse(savedHydration);
          setHydration(hyd[todayKey] || 0);
        }

        const sleep = savedSleep ? JSON.parse(savedSleep)[todayKey] || 0 : 0;
        const water = savedHydration ? JSON.parse(savedHydration)[todayKey] || 0 : 0;
        computeRecovery(sleep, water);
      } catch (err) {
        console.log("Load error:", err);
      }
    };
    load();
  }, []);

  // ---------- Save functions ----------
  const saveSleep = async () => {
    const hours = parseFloat(sleepHours);
    if (isNaN(hours) || hours <= 0 || hours > 24) {
      Alert.alert("Invalid input", "Please enter valid sleep hours (1–24).");
      return;
    }
    const updated = { ...sleepLog, [todayKey]: hours };
    setSleepLog(updated);
    await AsyncStorage.setItem("sleepLog", JSON.stringify(updated));
    setSleepHours("");
    computeRecovery(hours, hydrationLog[todayKey] || 0);
  };

  const addGlass = async () => {
    const updated = { ...hydrationLog };
    updated[todayKey] = (updated[todayKey] || 0) + 1;
    setHydrationLog(updated);
    await AsyncStorage.setItem("hydrationLog", JSON.stringify(updated));
    setHydration(updated[todayKey]);
    computeRecovery(sleepLog[todayKey] || 0, updated[todayKey]);
  };

  const saveGoals = async () => {
    const g = { sleepGoal, hydrationGoal };
    await AsyncStorage.setItem("recoveryGoals", JSON.stringify(g));
    Alert.alert("Saved", "Your goals have been updated!");
  };

  // ---------- Compute Recovery Score ----------
  const computeRecovery = (sleep: number, water: number) => {
    const sleepScore = sleepGoal > 0 ? Math.min(sleep / sleepGoal, 1) : 0;
    const hydrationScore = hydrationGoal > 0 ? Math.min(water / hydrationGoal, 1) : 0;
    const score = Math.round((sleepScore * 0.6 + hydrationScore * 0.4) * 100);
    setRecoveryScore(score);
  };

  // ---------- Calculate feedback ----------
  const getRecoveryFeedback = (score: number) => {
    if (score >= 90) return { label: "Excellent", color: "#4CAF50" };
    if (score >= 80) return { label: "Good", color: "#8BC34A" };
    if (score >= 60) return { label: "Moderate", color: "#FFC107" };
    return { label: "Poor", color: "#E53935" };
  };

  const feedback = getRecoveryFeedback(recoveryScore);

  // ---------- Calculate Progress ----------
  const sleepToday = sleepLog[todayKey] || 0;
  const waterToday = hydrationLog[todayKey] || 0;
  const sleepProgress = Math.min((sleepToday / sleepGoal) * 100, 100);
  const waterProgress = Math.min((waterToday / hydrationGoal) * 100, 100);

  useEffect(() => {
    computeRecovery(sleepToday, waterToday);
  }, [sleepLog, hydrationLog, sleepGoal, hydrationGoal]);

  // ---------- Weekly / Monthly helpers & aggregates ----------
  const formatKey = (d: Date) => d.toISOString().slice(0, 10);

  const getLastNDates = (n: number) => {
    const arr = [];
    for (let i = 0; i < n; i++) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      arr.push(formatKey(d));
    }
    return arr;
  };

  const getMonthDates = () => {
    const today = new Date();
    const arr: string[] = [];
    const start = new Date(today.getFullYear(), today.getMonth(), 1);
    for (let d = new Date(start); d <= today; d.setDate(d.getDate() + 1)) {
      arr.push(formatKey(new Date(d)));
    }
    return arr;
  };

  const sumLog = (log: Record<string, number>, keys: string[]) =>
    keys.reduce((acc, k) => acc + (Number(log[k]) || 0), 0);

  const weekKeys = getLastNDates(7);
  const monthKeys = getMonthDates();

  const sleepWeekTotal = sumLog(sleepLog, weekKeys);
  const sleepWeekAvg = weekKeys.length > 0 ? +(sleepWeekTotal / weekKeys.length).toFixed(1) : 0;
  const sleepMonthTotal = sumLog(sleepLog, monthKeys);

  const waterWeekTotal = sumLog(hydrationLog, weekKeys);
  const waterMonthTotal = sumLog(hydrationLog, monthKeys);

  // ---------- Chart data ----------
  const weekKeysChron = [...weekKeys].reverse();
  const weekLabels = weekKeysChron.map(k => 
    new Date(k).toLocaleDateString(undefined, { weekday: 'short' })
  );
  const sleepWeekData = weekKeysChron.map(k => Number(sleepLog[k] || 0));
  const waterWeekData = weekKeysChron.map(k => Number(hydrationLog[k] || 0));

  const chartConfig = {
    backgroundGradientFrom: "#fff",
    backgroundGradientTo: "#fff",
    color: (opacity = 1) => `rgba(0, 121, 107, ${opacity})`,
    strokeWidth: 2,
    barPercentage: 0.7,
    useShadowColorFromDataset: false,
    decimalPlaces: 1,
  };

  return (
    <LinearGradient colors={["#E3F2FD", "#E8F5E9"]} style={{ flex: 1 }}>
      <ScrollView style={{ padding: 20 }}>
        {/* Header */}
        <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <Text style={{ fontSize: 26, fontWeight: "bold", color: "#00796B" }}>
            🧘 Recovery Dashboard
          </Text>
          <Text style={{ color: "#555" }}>{new Date().toLocaleDateString()}</Text>
        </View>

        {/* Quote */}
        <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 10, marginBottom: 15 }}>
          <Text style={{ fontStyle: "italic", color: "#333" }}>"{quote}"</Text>
        </View>

        {/* Sleep Section */}
        <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 15, marginBottom: 15 }}>
          <Text style={{ color: "#00796B", fontWeight: "700", fontSize: 16 }}>
            😴 Sleep Tracker
          </Text>
          <Text style={{ marginTop: 5, color: "#555" }}>
            Today: {sleepToday} / {sleepGoal} hrs
          </Text>
          <View style={{ height: 10, backgroundColor: "#E0E0E0", borderRadius: 6, marginVertical: 8, overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${sleepProgress}%`, backgroundColor: "#4CAF50" }} />
          </View>
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <TextInput
              placeholder="Enter hours"
              value={sleepHours}
              onChangeText={setSleepHours}
              keyboardType="numeric"
              style={{
                borderWidth: 1,
                borderColor: "#ccc",
                borderRadius: 8,
                padding: 8,
                width: 80,
                marginRight: 8,
              }}
            />
            <TouchableOpacity
              onPress={saveSleep}
              style={{ backgroundColor: "#00796B", padding: 10, borderRadius: 8 }}
            >
              <Text style={{ color: "#fff", fontWeight: "600" }}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Hydration Section */}
        <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 15, marginBottom: 15 }}>
          <Text style={{ color: "#00796B", fontWeight: "700", fontSize: 16 }}>
            💧 Hydration Tracker
          </Text>
          <Text style={{ marginTop: 5, color: "#555" }}>
            Today: {waterToday} / {hydrationGoal} glasses
          </Text>
          <View style={{ height: 10, backgroundColor: "#E0E0E0", borderRadius: 6, marginVertical: 8, overflow: "hidden" }}>
            <View style={{ height: "100%", width: `${waterProgress}%`, backgroundColor: "#00BFFF" }} />
          </View>
          <TouchableOpacity
            onPress={addGlass}
            style={{ backgroundColor: "#00BFFF", padding: 10, borderRadius: 8, alignItems: "center" }}
          >
            <Text style={{ color: "#fff", fontWeight: "600" }}>+ Add Glass</Text>
          </TouchableOpacity>
        </View>

        {/* Goal Settings */}
        <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 15, marginBottom: 15 }}>
          <Text style={{ fontWeight: "700", color: "#00796B", fontSize: 16 }}>
            🎯 Update Goals
          </Text>
          <View style={{ flexDirection: "row", marginTop: 8, gap: 10 }}>
            <View>
              <Text>Sleep Goal (hrs)</Text>
              <TextInput
                value={sleepGoal.toString()}
                onChangeText={(v) => setSleepGoal(Number(v))}
                keyboardType="numeric"
                style={{
                  borderWidth: 1,
                  borderColor: "#ccc",
                  borderRadius: 6,
                  padding: 6,
                  width: 80,
                  textAlign: "center",
                }}
              />
            </View>
            <View>
              <Text>Hydration Goal</Text>
              <TextInput
                value={hydrationGoal.toString()}
                onChangeText={(v) => setHydrationGoal(Number(v))}
                keyboardType="numeric"
                style={{
                  borderWidth: 1,
                  borderColor: "#ccc",
                  borderRadius: 6,
                  padding: 6,
                  width: 80,
                  textAlign: "center",
                }}
              />
            </View>
            <TouchableOpacity
              onPress={saveGoals}
              style={{
                backgroundColor: "#00796B",
                padding: 10,
                borderRadius: 8,
                alignSelf: "center",
              }}
            >
              <Text style={{ color: "#fff" }}>Save</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Recovery Score */}
        <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 20, alignItems: "center", marginBottom: 20 }}>
          <Text style={{ fontSize: 18, fontWeight: "700", color: "#00796B" }}>
            Recovery Score
          </Text>
          <Text style={{ fontSize: 42, fontWeight: "bold", color: feedback.color, marginVertical: 5 }}>
            {recoveryScore}
          </Text>
          <Text style={{ fontWeight: "700", color: feedback.color }}>{feedback.label}</Text>
          <Text style={{ color: "#555", marginTop: 10, textAlign: "center" }}>
            100 = near-perfect (8+ hrs, 8 glasses){"\n"}
            80–90 = good • 60–75 = moderate • Below 50 = poor
          </Text>
        </View>

        {/* Weekly & Monthly Summary */}
        <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 15, marginBottom: 30 }}>
          <Text style={{ fontSize: 16, fontWeight: "700", color: "#00796B" }}>
            📊 Weekly & Monthly Summary
          </Text>

          <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12 }}>
            <View style={{ flex: 1, marginRight: 8 }}>
              <Text style={{ fontWeight: "700" }}>This Week</Text>
              <Text style={{ color: "#555", marginTop: 6 }}>
                Sleep: {sleepWeekTotal} hrs (avg {sleepWeekAvg} / night)
              </Text>
              <Text style={{ color: "#555", marginTop: 4 }}>
                Water: {waterWeekTotal} glasses
              </Text>
            </View>

            <View style={{ flex: 1, marginLeft: 8 }}>
              <Text style={{ fontWeight: "700" }}>This Month</Text>
              <Text style={{ color: "#555", marginTop: 6 }}>
                Sleep: {sleepMonthTotal} hrs
              </Text>
              <Text style={{ color: "#555", marginTop: 4 }}>
                Water: {waterMonthTotal} glasses
              </Text>
            </View>
          </View>

          {/* Charts */}
          <View style={{ marginTop: 20 }}>
            <Text style={{ fontWeight: "700", marginBottom: 10 }}>Sleep Trend</Text>
            <LineChart
              data={{
                labels: weekLabels,
                datasets: [{ data: sleepWeekData }],
              }}
              width={screenWidth - 60}
              height={180}
              chartConfig={chartConfig}
              bezier
              style={{
                marginVertical: 8,
                borderRadius: 16,
              }}
              yAxisSuffix="h"
            />

            <Text style={{ fontWeight: "700", marginTop: 20, marginBottom: 10 }}>
              Hydration Trend
            </Text>
            <BarChart
              data={{
                labels: weekLabels,
                datasets: [{ data: waterWeekData }],
              }}
              width={screenWidth - 60}
              height={180}
              chartConfig={{
                ...chartConfig,
                color: (opacity = 1) => `rgba(0, 191, 255, ${opacity})`,
              }}
              style={{
                marginVertical: 8,
                borderRadius: 16,
              }}
              showValuesOnTopOfBars
              withInnerLines={false}
              yAxisLabel=""
              yAxisSuffix=" glasses"
            />
          </View>

          {/* Last 7 days quick log */}
          <View style={{ marginTop: 20 }}>
            <Text style={{ fontWeight: "700", marginBottom: 6 }}>Last 7 days</Text>
            {weekKeysChron.map((k) => (
              <View
                key={k}
                style={{ flexDirection: "row", justifyContent: "space-between", paddingVertical: 3 }}
              >
                <Text style={{ color: "#333" }}>{new Date(k).toLocaleDateString()}</Text>
                <Text style={{ color: "#333" }}>
                  {sleepLog[k] || 0}h • {hydrationLog[k] || 0}☕
                </Text>
              </View>
            ))}
          </View>
        </View>
      </ScrollView>
    </LinearGradient>
  );
}