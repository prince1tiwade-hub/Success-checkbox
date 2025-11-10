// DayPlannerScreen (fixed and cleaned)
// Requires:
//   @react-native-async-storage/async-storage
//   react-native-calendars
//   expo-linear-gradient
//   @expo/vector-icons
//   react-native-chart-kit
//   react-native-svg
//   expo-notifications
//
// Install: npx expo install expo-notifications

import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import React, { useEffect, useRef, useState } from "react";
import {
  Alert,
  Dimensions,
  FlatList,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Calendar } from "react-native-calendars";
import { LineChart } from "react-native-chart-kit";

const screenWidth = Dimensions.get("window").width;

// Configure notification handler (simple)
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: false,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export default function DayPlannerScreen() {
  // ---------- User-visible time + timers ----------
  const [selectedDate, setSelectedDate] = useState("");
  const [currentTime, setCurrentTime] = useState(new Date());
  const [checkedTasks, setCheckedTasks] = useState({});
  const [customTasks, setCustomTasks] = useState([]);
  const [modalVisible, setModalVisible] = useState(false);
  const [newTask, setNewTask] = useState("");
  const [newPurpose, setNewPurpose] = useState("");

  // Focus timer state
  const [secondsLeft, setSecondsLeft] = useState(0);
  const [running, setRunning] = useState(false);
  const timerRef = useRef(null);
  const [minutesInput, setMinutesInput] = useState("25");

  // Sessions and stats
  // session = {date:'YYYY-MM-DD', minutes:number, type:'Study'|'Cricket'|'Personal', mood:'energetic'...}
  const [sessions, setSessions] = useState([]);
  const [points, setPoints] = useState(0);
  const [hydrationMap, setHydrationMap] = useState({}); // { 'YYYY-MM-DD': glasses }
  const [reflections, setReflections] = useState({}); // { 'YYYY-MM-DD': 'text' }
  const [todayReflectionOpen, setTodayReflectionOpen] = useState(false);
  const [reflectionText, setReflectionText] = useState("");
  const [moodForLog, setMoodForLog] = useState("energetic");

  // UI
  const [suggestion, setSuggestion] = useState("");

  // Scheduling
  // event = { id:number, date:string, time:"HH:MM", title:string, notes?:string, notify:boolean, notificationId?:string|null, type:string }
  const [scheduledEvents, setScheduledEvents] = useState([]);
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [eventTitle, setEventTitle] = useState("");
  const [eventTime, setEventTime] = useState("06:00"); // HH:MM 24-hour string
  const [eventNotes, setEventNotes] = useState("");
  const [eventNotify, setEventNotify] = useState(true);
  const [eventType, setEventType] = useState("Personal"); // "Study" | "Cricket" | "Personal"

  // More moods
  const moods = [
    { key: "energetic", icon: "🔥", label: "Energetic" },
    { key: "focused", icon: "🎯", label: "Focused" },
    { key: "motivated", icon: "💪", label: "Motivated" },
    { key: "ok", icon: "😐", label: "Okay" },
    { key: "tired", icon: "😴", label: "Tired" },
    { key: "sore", icon: "🤕", label: "Sore" },
    { key: "distracted", icon: "💭", label: "Distracted" },
  ];

  // Timetable
  const timetable = [
    { time: "5:00 – 5:15 AM", task: "Wake up + drink water", purpose: "Jump-start metabolism" },
    { time: "5:15 – 5:30 AM", task: "Meditation / Visualization", purpose: "Calm and focus" },
    { time: "5:30 – 6:00 AM", task: "Stretching / Mobility", purpose: "Loosen up for cricket" },
    { time: "6:00 – 7:30 AM", task: "Study Block 1 – Physics", purpose: "1/3 Physics chapter" },
    { time: "7:30 – 8:00 AM", task: "Bath + sunlight", purpose: "Set circadian rhythm" },
    { time: "8:00 – 8:30 AM", task: "Breakfast", purpose: "Protein + carbs" },
    { time: "8:30 – 10:00 AM", task: "Study Block 2 – Maths", purpose: "1/3 Maths chapter" },
    { time: "10:00 – 10:15 AM", task: "Short walk + hydration", purpose: "Recharge" },
    { time: "10:15 – 11:45 AM", task: "Study Block 3 – Chemistry", purpose: "1/3 Chemistry chapter" },
    { time: "11:45 – 12:00 PM", task: "Review + Note-making", purpose: "Seal what you learned" },
    { time: "12:00 – 12:45 PM", task: "Lunch", purpose: "Balanced meal" },
    { time: "1:00 – 2:00 PM", task: "Nap / Deep rest", purpose: "Memory consolidation" },
    { time: "2:00 – 2:45 PM", task: "English / Reading / Journal", purpose: "Re-activate focus" },
    { time: "3:00 – 3:30 PM", task: "Snack + prep for cricket", purpose: "Energy boost" },
    { time: "3:30 – 7:30 PM", task: "Cricket practice", purpose: "Core athletic block" },
    { time: "7:30 – 8:00 PM", task: "Shower + unwind", purpose: "Cool down" },
    { time: "8:00 – 8:45 PM", task: "Revision / Grammar", purpose: "Consolidate learning" },
    { time: "8:45 – 9:15 PM", task: "Dinner", purpose: "Recovery carbs" },
    { time: "9:15 – 9:25 PM", task: "Gratitude + reflection", purpose: "Write 3 positives" },
    { time: "9:30 – 10:00 PM", task: "Sleep", purpose: "Deep recovery" },
  ];

  // Quotes
  const quotes = [
    "Discipline beats motivation.",
    "Every small win counts.",
    "You don’t get lucky, you get disciplined.",
    "Stay calm. Stay consistent. Stay legendary.",
    "You’re building something great — keep going.",
  ];
  const dailyQuote = quotes[currentTime.getDate() % quotes.length];

  // ---------- Utilities ----------
  const todayKey = (d = new Date()) => d.toISOString().slice(0, 10);

  // Parse a time like "6:00 AM" or "7:30 PM" into minutes since midnight
  function parseClockToMinutes(str) {
    if (!str || str === "Custom") return Infinity;
    const parts = str.trim().split(" ");
    const timePart = parts[0];
    const modifier = parts[1] || "";
    const pair = timePart.split(":");
    const h = Number(pair[0]);
    const m = Number(pair[1] || 0);
    let hh = Number.isFinite(h) ? h : 0;
    const mm = Number.isFinite(m) ? m : 0;
    hh = hh % 12;
    if (modifier.toUpperCase() === "PM") hh += 12;
    return hh * 60 + mm;
  }

  // parse slot time like "6:00 – 7:30 AM" or "3:30 – 7:30 PM"
  function slotDurationMinutes(slotTime) {
    try {
      const parts = slotTime.split("–").map((p) => p.trim());
      if (parts.length !== 2) return 0;
      const left = parts[0];
      const right = parts[1];
      const rightPieces = right.split(" ");
      const rightModifier = rightPieces.length === 2 ? rightPieces[1] : "";
      const leftPieces = left.split(" ");
      const leftModifier = leftPieces.length === 2 ? leftPieces[1] : rightModifier || "";
      const leftTime = `${leftPieces[0]} ${leftModifier}`.trim();
      const rightTime = `${rightPieces[0]} ${rightModifier}`.trim();
      const minsLeft = parseClockToMinutes(leftTime);
      const minsRight = parseClockToMinutes(rightTime);
      if (!isFinite(minsLeft) || !isFinite(minsRight)) return 0;
      return Math.max(0, minsRight - minsLeft);
    } catch (e) {
      return 0;
    }
  }

  // ---------- Notifications setup ----------
  useEffect(() => {
    (async () => {
      try {
        const { status: existing } = await Notifications.getPermissionsAsync();
        if (existing !== "granted") {
          await Notifications.requestPermissionsAsync();
        }
      } catch {
        // ignore
      }
    })();
  }, []);

  // ---------- Load saved data ----------
  useEffect(() => {
    const loadData = async () => {
      try {
        const [
          savedChecked,
          savedCustom,
          savedSessions,
          savedPoints,
          savedHydration,
          savedReflections,
          savedLastReset,
          savedEvents,
        ] = await Promise.all([
          AsyncStorage.getItem("checkedTasks"),
          AsyncStorage.getItem("customTasks"),
          AsyncStorage.getItem("dp_sessions"),
          AsyncStorage.getItem("dp_points"),
          AsyncStorage.getItem("dp_hydration"),
          AsyncStorage.getItem("dp_reflections"),
          AsyncStorage.getItem("lastResetDate"),
          AsyncStorage.getItem("dp_events"),
        ]);

        if (savedChecked) setCheckedTasks(JSON.parse(savedChecked));
        if (savedCustom) setCustomTasks(JSON.parse(savedCustom));
        if (savedSessions) setSessions(JSON.parse(savedSessions));
        if (savedPoints) setPoints(Number(savedPoints) || 0);
        if (savedHydration) setHydrationMap(JSON.parse(savedHydration));
        if (savedReflections) setReflections(JSON.parse(savedReflections));
        if (savedEvents) setScheduledEvents(JSON.parse(savedEvents) || []);

        // Auto reset at 5 AM (clear checkedTasks daily)
        const today = new Date().toDateString();
        const lastReset = savedLastReset || null;
        if (lastReset !== today) {
          const now = new Date();
          if (now.getHours() >= 5) {
            await AsyncStorage.removeItem("checkedTasks");
            await AsyncStorage.setItem("lastResetDate", today);
            setCheckedTasks({});
          } else {
            // keep previous checkedTasks until 5am passes
          }
        }
      } catch (e) {
        console.warn("Load data failed", e);
      }
    };
    loadData();
  }, []); // run once

  // ---------- Persist changes ----------
  useEffect(() => {
    AsyncStorage.setItem("checkedTasks", JSON.stringify(checkedTasks));
  }, [checkedTasks]);

  useEffect(() => {
    AsyncStorage.setItem("customTasks", JSON.stringify(customTasks));
  }, [customTasks]);

  useEffect(() => {
    AsyncStorage.setItem("dp_sessions", JSON.stringify(sessions));
  }, [sessions]);

  useEffect(() => {
    AsyncStorage.setItem("dp_points", String(points));
  }, [points]);

  useEffect(() => {
    AsyncStorage.setItem("dp_hydration", JSON.stringify(hydrationMap));
  }, [hydrationMap]);

  useEffect(() => {
    AsyncStorage.setItem("dp_reflections", JSON.stringify(reflections));
  }, [reflections]);

  useEffect(() => {
    AsyncStorage.setItem("dp_events", JSON.stringify(scheduledEvents));
  }, [scheduledEvents]);

  // ---------- Clock tick ----------
  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  // ---------- Focus Timer logic ----------
  useEffect(() => {
    if (running && secondsLeft > 0) {
      timerRef.current = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    } else if (running && secondsLeft === 0) {
      setRunning(false);
      const mins = Math.max(1, Math.round(Number(minutesInput) || 0));
      const session = { date: todayKey(), minutes: mins, type: "Study", mood: moodForLog };
      setSessions((prev) => [session, ...prev].slice(0, 1000));
      setPoints((p) => p + mins);
      const insight = computeInsight(mins, todayKey());
      Alert.alert("Session logged", `${insight}\n+${mins} points`);
    }
    return () => {
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, [running, secondsLeft]); // eslint-disable-line react-hooks/exhaustive-deps

  const startTimer = () => {
    const m = Math.max(1, Math.round(Number(minutesInput) || 0));
    setSecondsLeft(m * 60);
    setRunning(true);
  };
  const pauseTimer = () => setRunning(false);
  const resetTimer = () => {
    setRunning(false);
    setSecondsLeft(0);
  };

  function fmtTime(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  // ---------- Task helpers ----------
  const toggleTask = (id) => {
    setCheckedTasks((prev) => {
      const next = { ...prev, [id]: !prev[id] };
      return next;
    });
  };

  const addCustomTask = () => {
    if (!newTask.trim()) {
      Alert.alert("Empty Task", "Please enter a task name.");
      return;
    }
    const newEntry = {
      id: Date.now(),
      task: newTask,
      purpose: newPurpose || "Personal Task",
      time: "Custom",
    };
    setCustomTasks((prev) => [...prev, newEntry]);
    setNewTask("");
    setNewPurpose("");
    setModalVisible(false);
  };

  const deleteCustomTask = (id) => {
    setCustomTasks(customTasks.filter((task) => task.id !== id));
  };

  // ---------- Hydration ----------
  function addGlassToday() {
    const key = todayKey();
    setHydrationMap((prev) => {
      const next = { ...prev };
      next[key] = (next[key] || 0) + 1;
      return next;
    });
  }
  function getHydrationFor(dateKey) {
    return hydrationMap[dateKey] || 0;
  }

  // ---------- Sessions / Stats ----------
  function computeInsight(newSessionMin, date = todayKey()) {
    const yesterday = addDays(date, -1);
    const yTotal = sessions.filter((s) => s.date === yesterday).reduce((a, b) => a + b.minutes, 0);
    const todayTotal =
      sessions.filter((s) => s.date === date).reduce((a, b) => a + b.minutes, 0) + newSessionMin;
    if (yTotal === 0) return "Baseline set — good start today.";
    const pct = Math.round(((todayTotal - yTotal) / (yTotal || 1)) * 100);
    if (pct >= 20) return `🔥 You outworked ${Math.abs(pct)}% more than yesterday.`;
    if (pct <= -20) return `Take it steady — ${Math.abs(pct)}% less than yesterday.`;
    return "Solid effort — keep the rhythm.";
  }

  function addDays(dateStr, delta) {
    const d = new Date(dateStr);
    d.setDate(d.getDate() + delta);
    return d.toISOString().slice(0, 10);
  }

  // Weekly totals array for last 7 days (for chart & leaderboard)
  const weeklyTotals = (() => {
    const arr = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const total = sessions
        .filter((s) => s.date === key)
        .reduce((a, b) => a + b.minutes, 0);
      arr.push({ date: key, total });
    }
    return arr;
  })();

  const weeklyMinutes = weeklyTotals.reduce((a, b) => a + b.total, 0);

  // Streak calculation (consecutive days up to today with >0 minutes)
  const streak = (() => {
    let s = 0;
    for (let i = 0; i < 365; i++) {
      const key = addDays(todayKey(), -i);
      const total = sessions.filter((x) => x.date === key).reduce((a, b) => a + b.minutes, 0);
      if (total > 0) s++;
      else break;
    }
    return s;
  })();

  // Mini leaderboard: compare this week vs last week
  const weekVsLastWeek = (() => {
    const thisWeekKeys = [];
    const lastWeekKeys = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      thisWeekKeys.push(d.toISOString().slice(0, 10));
      const d2 = new Date();
      d2.setDate(d2.getDate() - 7 - i);
      lastWeekKeys.push(d2.toISOString().slice(0, 10));
    }
    const thisWeekMinutes = thisWeekKeys.reduce(
      (sum, k) => sum + sessions.filter((s) => s.date === k).reduce((a, b) => a + b.minutes, 0),
      0
    );
    const lastWeekMinutes = lastWeekKeys.reduce(
      (sum, k) => sum + sessions.filter((s) => s.date === k).reduce((a, b) => a + b.minutes, 0),
      0
    );
    return { thisWeekMinutes, lastWeekMinutes };
  })();

  // ---------- Smart suggestions ----------
  useEffect(() => {
    const today = todayKey();
    const todaySessions = sessions.filter((s) => s.date === today);
    const totalToday = todaySessions.reduce((a, b) => a + b.minutes, 0);
    const cricketRecent = sessions.some(
      (s) => s.type === "Cricket" && (new Date() - new Date(s.date)) / (1000 * 60 * 60 * 24) < 3
    );
    let s = "";
    if (totalToday >= 120) s = "Great workload today — remember mobility and sleep.";
    else if (!cricketRecent) s = "You haven't logged cricket recently — consider a light nets session.";
    else if (currentTime.getHours() >= 20 && totalToday > 0 && totalToday < 60)
      s = "Focus score dropping after 8PM — pick a light study topic.";
    else s = "Keep the rhythm — small wins add up.";
    setSuggestion(s);
  }, [sessions, currentTime]);

  // ---------- Reflection (auto prompt after 21:30) ----------
  useEffect(() => {
    const key = todayKey();
    const has = reflections[key];
    const now = new Date();
    if (now.getHours() >= 21 && (now.getMinutes() >= 30 || now.getHours() > 21) && !has) {
      setTodayReflectionOpen(true);
    }
  }, [currentTime, reflections]);

  // ---------- compute progress bar (tasks completed) ----------
  const allTasks = [...timetable, ...customTasks];
  const completedCount = Object.values(checkedTasks || {}).filter(Boolean).length;
  const progress = allTasks.length ? (completedCount / allTasks.length) * 100 : 0;

  // find next task
  function timeToMinutesLabel(t) {
    try {
      const parts = t.split("–").map((p) => p.trim());
      const end = parts[1] || parts[0];
      return end;
    } catch {
      return t;
    }
  }

  const currentMinutesAll = currentTime.getHours() * 60 + currentTime.getMinutes();
  const nextTask = allTasks.find((slot) => {
    const parts = slot.time.split("–").map((t) => t.trim());
    const end = parts[1] || parts[0];
    const endPieces = end.split(" ");
    let endKey = end;
    if (endPieces.length === 1) {
      const text = slot.time;
      const mod = text.includes("PM") ? "PM" : text.includes("AM") ? "AM" : "";
      endKey = `${end} ${mod}`.trim();
    }
    const slotEnd = parseClockToMinutes(endKey);
    return currentMinutesAll < slotEnd;
  });

  // ---------- Render helpers for chart ----------
  const chartData = {
    labels: weeklyTotals.map((w) => {
      const d = new Date(w.date);
      return d.toLocaleDateString(undefined, { weekday: "short" });
    }),
    datasets: [
      {
        data: weeklyTotals.map((w) => w.total),
        strokeWidth: 2,
      },
    ],
  };

  // ---------- Scheduling helpers ----------
  function buildMarkedDates() {
    const map = {};
    // events
    scheduledEvents.forEach((ev) => {
      if (!map[ev.date]) map[ev.date] = { dots: [] };
      map[ev.date].dots.push({
        key: `ev-${ev.id}`,
        color: ev.type === "Cricket" ? "#f97316" : ev.type === "Study" ? "#06b6d4" : "#8b5cf6",
      });
    });
    // selected
    if (selectedDate) {
      map[selectedDate] = { ...(map[selectedDate] || {}), selected: true, selectedColor: "#00BFFF" };
    }
    return map;
  }

  async function scheduleLocalNotificationForEvent(ev) {
    try {
      if (!ev.notify) return null;
      const [hh, mm] = ev.time.split(":").map((n) => Number(n));
      const parts = ev.date.split("-");
      const y = Number(parts[0]),
        m = Number(parts[1]) - 1,
        d = Number(parts[2]);
      const dt = new Date(y, m, d, hh, mm, 0);
      if (dt <= new Date()) return null;
      const id = await Notifications.scheduleNotificationAsync({
        content: {
          title: ev.title || "Scheduled Task",
          body: ev.notes || `${ev.type} • ${ev.time}`,
          data: { eventId: ev.id },
        },
        trigger: { date: dt }, // safer than passing Date directly
      });
      return id;
    } catch (e) {
      console.warn("scheduleLocalNotificationForEvent error", e);
      return null;
    }
  }

  async function addEventToDate(date) {
    if (!eventTitle.trim()) {
      Alert.alert("Empty title", "Please enter an event title.");
      return;
    }
    const newE = {
      id: Date.now(),
      date,
      time: eventTime,
      title: eventTitle,
      notes: eventNotes,
      notify: eventNotify,
      type: eventType,
      notificationId: null,
    };
    if (eventNotify) {
      const notifId = await scheduleLocalNotificationForEvent(newE);
      newE.notificationId = notifId;
    }
    setScheduledEvents((prev) => [newE, ...prev]);
    setEventTitle("");
    setEventTime("06:00");
    setEventNotes("");
    setEventNotify(true);
    setEventType("Personal");
    setEventModalOpen(false);
    Alert.alert("Scheduled", `Event saved on ${date} at ${newE.time}`);
  }

  async function deleteEvent(ev) {
    try {
      if (ev.notificationId) {
        await Notifications.cancelScheduledNotificationAsync(ev.notificationId);
      }
    } catch {
      // ignore
    }
    setScheduledEvents((prev) => prev.filter((x) => x.id !== ev.id));
  }

  // ---------- UI ----------
  return (
    <LinearGradient colors={["#E3F2FD", "#f9f9f9"]} style={{ flex: 1 }}>
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView style={{ flex: 1, padding: 15 }}>
          {/* Header */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              marginBottom: 10,
            }}
          >
            <Text style={{ fontSize: 26, fontWeight: "bold", color: "#0d47a1" }}>
              👑 Prince’s Day Planner
            </Text>
            <Text style={{ fontSize: 14, color: "#555" }}>
              {currentTime.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
            </Text>
          </View>

          {/* Quote */}
          <View
            style={{ backgroundColor: "#fff", borderRadius: 10, padding: 10, marginBottom: 10 }}
          >
            <Text style={{ fontStyle: "italic", color: "#333" }}>“{dailyQuote}”</Text>
          </View>

          {/* Hydration + Points + Streak row */}
          <View
            style={{
              flexDirection: "row",
              marginBottom: 10,
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center" }}>
              <TouchableOpacity
                onPress={addGlassToday}
                style={{
                  backgroundColor: "#00BFFF",
                  padding: 8,
                  borderRadius: 8,
                  marginRight: 8,
                }}
              >
                <Text style={{ color: "#fff", fontWeight: "700" }}>+ Glass</Text>
              </TouchableOpacity>
              <Text style={{ color: "#0d47a1" }}>Glasses: {getHydrationFor(todayKey())}</Text>
            </View>

            <View style={{ alignItems: "center" }}>
              <Text style={{ color: "#0d47a1", fontWeight: "700" }}>Points</Text>
              <Text style={{ color: "#0d47a1" }}>🏅 {points}</Text>
            </View>

            <View style={{ alignItems: "center" }}>
              <Text style={{ color: "#0d47a1", fontWeight: "700" }}>Streak</Text>
              <Text style={{ color: "#0d47a1" }}>🔥 {streak}d</Text>
            </View>
          </View>

          {/* Progress Bar */}
          <View
            style={{
              height: 20,
              backgroundColor: "#e3f2fd",
              borderRadius: 10,
              overflow: "hidden",
              marginBottom: 10,
            }}
          >
            <View
              style={{
                height: "100%",
                width: `${progress}%`,
                backgroundColor: "#00BFFF",
                borderRadius: 10,
              }}
            />
          </View>
          <Text style={{ color: "#0d47a1", fontWeight: "600", marginBottom: 10 }}>
            {Math.round(progress)}% of your day completed
          </Text>

          {/* Next Task */}
          {nextTask && (
            <View
              style={{
                backgroundColor: "#E3F2FD",
                borderRadius: 12,
                padding: 10,
                marginBottom: 15,
              }}
            >
              <Text style={{ color: "#0d47a1", fontWeight: "600", fontSize: 15 }}>
                ⏭ Next: {nextTask.task}
              </Text>
              <Text style={{ fontSize: 12, color: "#555" }}>{nextTask.time}</Text>
            </View>
          )}

          {/* Focus Timer */}
          <View style={{ backgroundColor: "#fff", borderRadius: 10, padding: 12, marginBottom: 12 }}>
            <Text style={{ fontWeight: "700", color: "#0d47a1", marginBottom: 8 }}>
              🎯 Focus Timer
            </Text>
            <View style={{ alignItems: "center" }}>
              <Text style={{ fontSize: 36, fontWeight: "700", color: "#0077b6" }}>
                {fmtTime(secondsLeft)}
              </Text>
              <View
                style={{
                  flexDirection: "row",
                  marginTop: 8,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <TextInput
                  value={minutesInput}
                  onChangeText={setMinutesInput}
                  keyboardType="numeric"
                  style={{
                    borderWidth: 1,
                    borderColor: "#ddd",
                    padding: 8,
                    width: 80,
                    borderRadius: 6,
                    marginRight: 8,
                  }}
                  placeholder="min"
                  placeholderTextColor="#777"
                />
                <TouchableOpacity
                  onPress={startTimer}
                  style={{
                    backgroundColor: "#00BFFF",
                    padding: 8,
                    borderRadius: 6,
                    marginRight: 6,
                  }}
                >
                  <Text style={{ color: "#fff" }}>Start</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={pauseTimer}
                  style={{ backgroundColor: "#ccc", padding: 8, borderRadius: 6, marginRight: 6 }}
                >
                  <Text>Pause</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={resetTimer}
                  style={{ backgroundColor: "#ff6b6b", padding: 8, borderRadius: 6 }}
                >
                  <Text style={{ color: "#fff" }}>Reset</Text>
                </TouchableOpacity>
              </View>

              <View
                style={{
                  flexDirection: "row",
                  marginTop: 10,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Text style={{ marginRight: 8 }}>Mood:</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {moods.map((m) => (
                    <TouchableOpacity
                      key={m.key}
                      onPress={() => setMoodForLog(m.key)}
                      style={{
                        padding: 8,
                        marginRight: 6,
                        borderRadius: 8,
                        backgroundColor: moodForLog === m.key ? "#ffd54f" : "#eee",
                        minWidth: 50,
                        alignItems: "center",
                      }}
                    >
                      <Text style={{ fontSize: 16 }}>{m.icon}</Text>
                      <Text style={{ fontSize: 10 }}>{m.label}</Text>
                    </TouchableOpacity>
                  ))}
                </ScrollView>
              </View>
            </View>
          </View>

          {/* Task List */}
          {[...timetable, ...customTasks].map((slot, index) => {
            let slotEnd = Infinity;
            try {
              const rightPieces = slot.time.split("–")[1] || slot.time;
              const right = rightPieces.trim();
              const mod = slot.time.includes("PM") ? "PM" : slot.time.includes("AM") ? "AM" : "";
              const endWithMod =
                right.includes("AM") || right.includes("PM") ? right : `${right} ${mod}`.trim();
              slotEnd = parseClockToMinutes(endWithMod);
            } catch {
              slotEnd = Infinity;
            }
            const currentMinutes = currentTime.getHours() * 60 + currentTime.getMinutes();
            const isPast = currentMinutes > slotEnd;
            const done = checkedTasks[index];

            return (
              <TouchableOpacity
                key={slot.id || index}
                onPress={() => toggleTask(index)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  backgroundColor:
                    currentMinutes >=
                      (parseClockToMinutes(
                        slot.time.split("–")[0].split(" ")[0] +
                          " " +
                          (slot.time.includes("PM") ? "PM" : "AM")
                      ) || 0) && currentMinutes < slotEnd
                      ? "#E3F2FD"
                      : done
                      ? "#C8E6C9"
                      : "#ffffff",
                  borderRadius: 12,
                  padding: 12,
                  marginBottom: 8,
                  shadowColor: "#000",
                  shadowOpacity: 0.05,
                  shadowRadius: 5,
                  elevation: 2,
                  opacity: isPast && !done ? 0.6 : 1,
                }}
              >
                <Ionicons
                  name={done ? "checkmark-circle" : "ellipse-outline"}
                  size={24}
                  color={done ? "#00BFFF" : "#999"}
                  style={{ marginRight: 10 }}
                />
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      fontSize: 16,
                      fontWeight: "600",
                      color: isPast ? "#777" : "#222",
                      textDecorationLine: done ? "line-through" : "none",
                    }}
                  >
                    {slot.task}
                  </Text>
                  <Text style={{ fontSize: 13, color: "#555" }}>{slot.purpose}</Text>
                  <Text style={{ fontSize: 12, color: "#00BFFF" }}>{slot.time}</Text>
                </View>
                {slot.time === "Custom" && "id" in slot && (
                  <TouchableOpacity onPress={() => deleteCustomTask(slot.id)}>
                    <Ionicons name="trash-outline" size={20} color="#ff4444" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}

          {/* Weekly Progress Graph */}
          <View style={{ marginTop: 10, backgroundColor: "#fff", borderRadius: 12, padding: 10 }}>
            <Text style={{ fontWeight: "700", color: "#0d47a1", marginBottom: 6 }}>
              📈 Weekly Progress (minutes)
            </Text>
            <LineChart
              data={{
                labels: chartData.labels,
                datasets: chartData.datasets,
              }}
              width={screenWidth - 40}
              height={180}
              fromZero
              yAxisLabel=""          // keep TS happy in some setups
              yAxisSuffix="m"
              chartConfig={{
                backgroundGradientFrom: "#ffffff",
                backgroundGradientTo: "#ffffff",
                decimalPlaces: 0,
                color: (opacity = 1) => `rgba(0, 191, 255, ${opacity})`,
                labelColor: (opacity = 1) => `rgba(33,33,33, ${opacity})`,
                style: { borderRadius: 12 },
                propsForDots: { r: "4", strokeWidth: "2", stroke: "#00BFFF" },
              }}
              bezier
              style={{ borderRadius: 12 }}
            />

            {/* Leaderboard mini */}
            <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 10 }}>
              <Text style={{ color: "#333" }}>This Week: {Math.round(weekVsLastWeek.thisWeekMinutes)}m</Text>
              <Text style={{ color: "#333" }}>Last Week: {Math.round(weekVsLastWeek.lastWeekMinutes)}m</Text>
            </View>
          </View>

          {/* Calendar */}
          <Text
            style={{
              fontSize: 20,
              fontWeight: "600",
              color: "#0d47a1",
              marginVertical: 15,
            }}
          >
            📅 Calendar
          </Text>
          <View style={{ backgroundColor: "#ffffff", borderRadius: 12, elevation: 3, marginBottom: 10 }}>
            <Calendar
              onDayPress={(day) => {
                setSelectedDate(day.dateString);
              }}
              markedDates={buildMarkedDates()}
              markingType={"multi-dot"}
              theme={{
                calendarBackground: "#fff",
                textSectionTitleColor: "#00BFFF",
                todayTextColor: "#ff4081",
                dayTextColor: "#333",
                arrowColor: "#00BFFF",
                monthTextColor: "#0d47a1",
                textMonthFontWeight: "bold",
              }}
            />
          </View>

          {/* Scheduled events for selected date */}
          <View style={{ marginBottom: 20, backgroundColor: "#fff", borderRadius: 12, padding: 10 }}>
            <View
              style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}
            >
              <Text style={{ fontWeight: "700" }}>
                {selectedDate ? `Events on ${selectedDate}` : "Select a date to view / add events"}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  if (!selectedDate) {
                    Alert.alert("Choose a date", "Tap a date in calendar first.");
                    return;
                  }
                  setEventModalOpen(true);
                }}
                style={{ backgroundColor: "#00BFFF", padding: 8, borderRadius: 8 }}
              >
                <Text style={{ color: "#fff" }}>+ Add</Text>
              </TouchableOpacity>
            </View>

            {selectedDate ? (
              <>
                {scheduledEvents.filter((ev) => ev.date === selectedDate).length === 0 ? (
                  <Text style={{ color: "#666" }}>No events on this date.</Text>
                ) : (
                  <FlatList
                    data={scheduledEvents
                      .filter((ev) => ev.date === selectedDate)
                      .sort((a, b) => a.time.localeCompare(b.time))}
                    keyExtractor={(item) => String(item.id)}
                    renderItem={({ item }) => (
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          paddingVertical: 8,
                          borderBottomWidth: 1,
                          borderBottomColor: "#f0f0f0",
                        }}
                      >
                        <View style={{ flex: 1 }}>
                          <Text style={{ fontWeight: "700" }}>
                            {item.time} • {item.title}
                          </Text>
                          <Text style={{ color: "#555" }}>{item.notes}</Text>
                          <Text style={{ color: "#666", fontSize: 12 }}>
                            {item.type} {item.notify ? "• Notified" : ""}
                          </Text>
                        </View>
                        <View style={{ marginLeft: 8 }}>
                          <TouchableOpacity onPress={() => deleteEvent(item)} style={{ padding: 8 }}>
                            <Ionicons name="trash-outline" size={20} color="#ff4444" />
                          </TouchableOpacity>
                        </View>
                      </View>
                    )}
                  />
                )}
              </>
            ) : null}
          </View>
        </ScrollView>

        {/* Add Task Floating Button */}
        <TouchableOpacity
          onPress={() => setModalVisible(true)}
          style={{
            position: "absolute",
            bottom: 25,
            right: 25,
            backgroundColor: "#00BFFF",
            padding: 16,
            borderRadius: 50,
            elevation: 5,
          }}
        >
          <Ionicons name="add" size={26} color="#fff" />
        </TouchableOpacity>

        {/* Custom Task Modal */}
        <Modal visible={modalVisible} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.4)",
            }}
          >
            <View
              style={{ width: "85%", backgroundColor: "#fff", padding: 20, borderRadius: 12, elevation: 5 }}
            >
              <Text
                style={{
                  fontSize: 18,
                  fontWeight: "600",
                  color: "#0d47a1",
                  marginBottom: 10,
                }}
              >
                ➕ Add Custom Task
              </Text>
              <TextInput
                placeholder="Task Name"
                value={newTask}
                onChangeText={setNewTask}
                style={{
                  borderWidth: 1,
                  borderColor: "#ccc",
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 10,
                }}
              />
              <TextInput
                placeholder="Purpose (optional)"
                value={newPurpose}
                onChangeText={setNewPurpose}
                style={{
                  borderWidth: 1,
                  borderColor: "#ccc",
                  borderRadius: 8,
                  padding: 10,
                  marginBottom: 15,
                }}
              />
              <View style={{ flexDirection: "row", justifyContent: "space-around" }}>
                <TouchableOpacity
                  onPress={addCustomTask}
                  style={{
                    backgroundColor: "#00BFFF",
                    padding: 10,
                    borderRadius: 8,
                    width: "40%",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#fff", fontWeight: "600" }}>Add</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  style={{
                    backgroundColor: "#ccc",
                    padding: 10,
                    borderRadius: 8,
                    width: "40%",
                    alignItems: "center",
                  }}
                >
                  <Text style={{ color: "#333", fontWeight: "600" }}>Cancel</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Event Modal (schedule event on selectedDate) */}
        <Modal visible={eventModalOpen} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.45)",
            }}
          >
            <View style={{ width: "92%", backgroundColor: "#fff", padding: 18, borderRadius: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#0d47a1", marginBottom: 8 }}>
                Schedule Event
              </Text>
              <Text style={{ color: "#666", marginBottom: 8 }}>
                {selectedDate || "Select a date in calendar first"}
              </Text>
              <TextInput
                placeholder="Title (e.g. Physics Revision)"
                value={eventTitle}
                onChangeText={setEventTitle}
                style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, marginBottom: 8 }}
              />
              <View style={{ flexDirection: "row", marginBottom: 8 }}>
                <TextInput
                  placeholder="Time (HH:MM) 24h"
                  value={eventTime}
                  onChangeText={setEventTime}
                  style={{ flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, marginRight: 8 }}
                />
                <TextInput
                  placeholder="Type (Study/Cricket/Personal)"
                  value={eventType}
                  onChangeText={setEventType}
                  style={{ flex: 1, borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10 }}
                />
              </View>
              <TextInput
                placeholder="Notes (optional)"
                value={eventNotes}
                onChangeText={setEventNotes}
                style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, marginBottom: 8 }}
              />
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 12,
                }}
              >
                <Text>Send local notification</Text>
                <TouchableOpacity
                  onPress={() => setEventNotify((v) => !v)}
                  style={{ backgroundColor: eventNotify ? "#00BFFF" : "#eee", padding: 8, borderRadius: 8 }}
                >
                  <Text style={{ color: eventNotify ? "#fff" : "#333" }}>
                    {eventNotify ? "Yes" : "No"}
                  </Text>
                </TouchableOpacity>
              </View>
              <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
                <TouchableOpacity
                  onPress={() => setEventModalOpen(false)}
                  style={{ backgroundColor: "#ccc", padding: 12, borderRadius: 8, width: "45%", alignItems: "center" }}
                >
                  <Text>Cancel</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => addEventToDate(selectedDate)}
                  style={{ backgroundColor: "#00BFFF", padding: 12, borderRadius: 8, width: "45%", alignItems: "center" }}
                >
                  <Text style={{ color: "#fff", fontWeight: "700" }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>

        {/* Reflection modal */}
        <Modal visible={todayReflectionOpen} animationType="slide" transparent>
          <View
            style={{
              flex: 1,
              justifyContent: "center",
              alignItems: "center",
              backgroundColor: "rgba(0,0,0,0.4)",
            }}
          >
            <View style={{ width: "90%", backgroundColor: "#fff", padding: 18, borderRadius: 12 }}>
              <Text style={{ fontSize: 18, fontWeight: "700", color: "#0d47a1", marginBottom: 8 }}>
                How was your day?
              </Text>
              <TextInput
                value={reflectionText}
                onChangeText={setReflectionText}
                placeholder="Write 1–3 lines about today's practice & study"
                placeholderTextColor="#777"
                multiline
                style={{ borderWidth: 1, borderColor: "#ccc", borderRadius: 8, padding: 10, minHeight: 80 }}
              />
              <View style={{ flexDirection: "row", justifyContent: "space-between", marginTop: 12 }}>
                <TouchableOpacity
                  onPress={() => {
                    setReflectionText("");
                    setTodayReflectionOpen(false);
                  }}
                  style={{ backgroundColor: "#ccc", padding: 10, borderRadius: 8, width: "45%", alignItems: "center" }}
                >
                  <Text style={{ color: "#333" }}>Skip</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={() => {
                    const key = todayKey();
                    setReflections((prev) => {
                      const next = { ...prev, [key]: reflectionText };
                      setReflectionText("");
                      setTodayReflectionOpen(false);
                      return next;
                    });
                  }}
                  style={{ backgroundColor: "#00BFFF", padding: 10, borderRadius: 8, width: "45%", alignItems: "center" }}
                >
                  <Text style={{ color: "#fff" }}>Save</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </Modal>
      </KeyboardAvoidingView>
    </LinearGradient>
  );
}
