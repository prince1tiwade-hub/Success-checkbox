// StudyScreen.tsx
// Expo + React Native + react-native-chart-kit + @react-native-async-storage/async-storage + expo-notifications + react-native-animatable

import { Ionicons } from "@expo/vector-icons";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { LinearGradient } from "expo-linear-gradient";
import * as Notifications from "expo-notifications";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert,
  Animated,
  AppState,
  Dimensions,
  FlatList,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Animatable from "react-native-animatable";
import { BarChart, LineChart } from "react-native-chart-kit";

const screenWidth = Dimensions.get("window").width - 30;
const DURATIONS = { short: 25, medium: 45, long: 60 }; // minutes
const BREAK_MIN = 10;

type Chapter = { id: string; title: string; done: boolean };
type Subject = { name: string; chapters: Chapter[] };
type LogItem = { date: string; minutes: number; subject?: string };
type MoodLog = { date: string; mood: "focused" | "okay" | "distracted"; subject?: string };
type WeeklyPlanItem = { date: string; physics: string; chemistry: string; maths: string; done?: boolean };

type TimerPersist = {
  running: boolean;
  onBreak: boolean;
  startAt: number | null;    // ms epoch
  endAt: number | null;      // ms epoch
  remainingSec?: number;     // for paused state
  durationMin: number;
  subject: string | null;
};

const KEY_SUBJECTS = "study_subjects_v5";
const KEY_LOGS = "study_logs_v5";
const KEY_POINTS = "study_points_v2";
const KEY_MOOD = "study_mood_v2";
const KEY_WEEKLY_PLAN = "study_weekly_plan_v2";
const KEY_TIMER = "study_timer_state_v2";

// Android notification channel
async function ensureNotifSetup() {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true, // Added property
      shouldShowList: true,   // Added property
    }),
  });

  const perm = await Notifications.getPermissionsAsync();
  if (perm.status !== "granted") await Notifications.requestPermissionsAsync();

  await Notifications.setNotificationChannelAsync("study-reminders", {
    name: "Study Reminders",
    importance: Notifications.AndroidImportance.HIGH,
    sound: "default",
    vibrationPattern: [0, 150, 150, 150],
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    bypassDnd: true,
  });
}

export default function StudyScreen() {
  // ---------- Default subjects & chapters ----------
  const defaultSubjects: Subject[] = [
    {
      name: "Maths 1",
      chapters: [
        { id: "m1_1", title: "Mathematical Logic", done: false },
        { id: "m1_2", title: "Matrices", done: false },
        { id: "m1_3", title: "Trigonometric Functions", done: false },
        { id: "m1_4", title: "Pair of Straight Lines", done: false },
        { id: "m1_5", title: "Vectors", done: false },
        { id: "m1_6", title: "Line and Plane", done: false },
        { id: "m1_7", title: "Linear Programming", done: false },
      ],
    },
    {
      name: "Maths 2",
      chapters: [
        { id: "m2_1", title: "Differentiation", done: false },
        { id: "m2_2", title: "Applications of Derivatives", done: false },
        { id: "m2_3", title: "Indefinite Integration", done: false },
        { id: "m2_4", title: "Definite Integration", done: false },
        { id: "m2_5", title: "Application of Definite Integration", done: false },
        { id: "m2_6", title: "Differential Equations", done: false },
        { id: "m2_7", title: "Probability Distributions", done: false },
        { id: "m2_8", title: "Binomial Distribution", done: false },
      ],
    },
    {
      name: "Chemistry",
      chapters: [
        { id: "ch_1", title: "Solid State", done: false },
        { id: "ch_2", title: "Solutions", done: false },
        { id: "ch_3", title: "Ionic Equilibria", done: false },
        { id: "ch_4", title: "Chemical Thermodynamics", done: false },
        { id: "ch_5", title: "Electrochemistry", done: false },
        { id: "ch_6", title: "Chemical Kinetics", done: false },
        { id: "ch_7", title: "Elements of Groups 16,17 and 18", done: false },
        { id: "ch_8", title: "Transition & Inner Transition Elements", done: false },
        { id: "ch_9", title: "Coordination Compounds", done: false },
        { id: "ch_10", title: "Halogen Derivatives", done: false },
        { id: "ch_11", title: "Alcohols, Phenols and Ethers", done: false },
        { id: "ch_12", title: "Aldehydes, Ketones & Carboxylic acids", done: false },
        { id: "ch_13", title: "Amines", done: false },
        { id: "ch_14", title: "Biomolecules", done: false },
        { id: "ch_15", title: "Polymer Chemistry", done: false },
        { id: "ch_16", title: "Green Chemistry & Nanochemistry", done: false },
      ],
    },
    {
      name: "Physics",
      chapters: [
        { id: "p_1", title: "Rotational Dynamics", done: false },
        { id: "p_2", title: "Mechanical Properties of Fluids", done: false },
        { id: "p_3", title: "Kinetic Theory of Gases & Radiation", done: false },
        { id: "p_4", title: "Thermodynamics", done: false },
        { id: "p_5", title: "Oscillations", done: false },
        { id: "p_6", title: "Superposition of Waves", done: false },
        { id: "p_7", title: "Wave Optics", done: false },
        { id: "p_8", title: "Electrostatics", done: false },
        { id: "p_9", title: "Current Electricity", done: false },
        { id: "p_10", title: "Magnetic Fields due to Electric Current", done: false },
        { id: "p_11", title: "Magnetic Materials", done: false },
        { id: "p_12", title: "Electromagnetic Induction", done: false },
        { id: "p_13", title: "AC Circuits", done: false },
        { id: "p_14", title: "Dual Nature of Radiation and Matter", done: false },
        { id: "p_15", title: "Structure of Atoms & Nuclei", done: false },
        { id: "p_16", title: "Semiconductor Devices", done: false },
      ],
    },
    {
      name: "Electronics",
      chapters: [
        { id: "e_1", title: "Logic Gates", done: false },
        { id: "e_2", title: "Amplifiers", done: false },
        { id: "e_3", title: "Communication Basics", done: false },
        { id: "e_4", title: "Diodes & Transistors", done: false },
      ],
    },
  ];

  // ---------- Full weekly plan Nov 7 → Dec 31 ----------
  const defaultWeeklyPlan: WeeklyPlanItem[] = [
    // 7–13 Nov
    { date: "2025-11-07", physics: "Thermodynamics (1/3)", chemistry: "Chemical Thermodynamics (1/3)", maths: "Pair of Straight Lines (1/3)" },
    { date: "2025-11-08", physics: "Thermodynamics (2/3)", chemistry: "Chemical Thermodynamics (2/3)", maths: "Pair of Straight Lines (2/3)" },
    { date: "2025-11-09", physics: "Thermodynamics (finish)", chemistry: "Chemical Thermodynamics (finish)", maths: "Pair of Straight Lines (finish)" },
    { date: "2025-11-10", physics: "Oscillations (1/3)", chemistry: "Electrochemistry (1/3)", maths: "Vectors (1/3)" },
    { date: "2025-11-11", physics: "Oscillations (2/3)", chemistry: "Electrochemistry (2/3)", maths: "Vectors (2/3)" },
    { date: "2025-11-12", physics: "Oscillations (finish)", chemistry: "Electrochemistry (finish)", maths: "Vectors (finish)" },
    { date: "2025-11-13", physics: "Superposition of Waves (1/3)", chemistry: "Chemical Kinetics (1/3)", maths: "Line & Plane (1/3)" },

    // 14–20 Nov
    { date: "2025-11-14", physics: "Superposition of Waves (2/3)", chemistry: "Chemical Kinetics (2/3)", maths: "Line & Plane (2/3)" },
    { date: "2025-11-15", physics: "Superposition of Waves (finish)", chemistry: "Chemical Kinetics (finish)", maths: "Line & Plane (finish)" },
    { date: "2025-11-16", physics: "Wave Optics (1/3)", chemistry: "Elements of Groups 16–18 (1/3)", maths: "Linear Programming (1/3)" },
    { date: "2025-11-17", physics: "Wave Optics (2/3)", chemistry: "Elements of Groups 16–18 (2/3)", maths: "Linear Programming (2/3)" },
    { date: "2025-11-18", physics: "Wave Optics (finish)", chemistry: "Elements of Groups 16–18 (finish)", maths: "Linear Programming (finish)" },
    { date: "2025-11-19", physics: "Electrostatics (1/3)", chemistry: "Transition Elements (1/3)", maths: "Differentiation (1/3)" },
    { date: "2025-11-20", physics: "Electrostatics (2/3)", chemistry: "Transition Elements (2/3)", maths: "Differentiation (2/3)" },

    // 21–27 Nov
    { date: "2025-11-21", physics: "Electrostatics (finish)", chemistry: "Transition Elements (finish)", maths: "Differentiation (finish)" },
    { date: "2025-11-22", physics: "Current Electricity (1/3)", chemistry: "Coordination Compounds (1/3)", maths: "Applications of Derivatives (1/3)" },
    { date: "2025-11-23", physics: "Current Electricity (2/3)", chemistry: "Coordination Compounds (2/3)", maths: "Applications of Derivatives (2/3)" },
    { date: "2025-11-24", physics: "Current Electricity (finish)", chemistry: "Coordination Compounds (finish)", maths: "Applications of Derivatives (finish)" },
    { date: "2025-11-25", physics: "Magnetic Fields (1/3)", chemistry: "Halogen Derivatives (1/3)", maths: "Indefinite Integration (1/3)" },
    { date: "2025-11-26", physics: "Magnetic Fields (2/3)", chemistry: "Halogen Derivatives (2/3)", maths: "Indefinite Integration (2/3)" },
    { date: "2025-11-27", physics: "Magnetic Fields (finish)", chemistry: "Halogen Derivatives (finish)", maths: "Indefinite Integration (finish)" },

    // 28 Nov – 4 Dec
    { date: "2025-11-28", physics: "Magnetic Fields due to Electric Current (1/3)", chemistry: "Amines (1/3)", maths: "Probability (1/3)" },
    { date: "2025-11-29", physics: "Magnetic Fields due to Electric Current (2/3)", chemistry: "Amines (2/3)", maths: "Probability (2/3)" },
    { date: "2025-11-30", physics: "Magnetic Fields due to Electric Current (finish)", chemistry: "Amines (finish)", maths: "Probability (finish)" },
    { date: "2025-12-01", physics: "Magnetic Materials (1/3)", chemistry: "Biomolecules (1/3)", maths: "Binomial Distribution (1/3)" },
    { date: "2025-12-02", physics: "Magnetic Materials (2/3)", chemistry: "Biomolecules (2/3)", maths: "Binomial Distribution (2/3)" },
    { date: "2025-12-03", physics: "Magnetic Materials (finish)", chemistry: "Biomolecules (finish)", maths: "Binomial Distribution (finish)" },
    { date: "2025-12-04", physics: "Electromagnetic Induction (1/3)", chemistry: "Polymers (1/3)", maths: "Calculus Revision (1/3)" },

    // 5–11 Dec
    { date: "2025-12-05", physics: "Electromagnetic Induction (2/3)", chemistry: "Polymers (2/3)", maths: "Calculus Revision (2/3)" },
    { date: "2025-12-06", physics: "Electromagnetic Induction (finish)", chemistry: "Polymers (finish)", maths: "Calculus Revision (finish)" },
    { date: "2025-12-07", physics: "AC Circuits (1/3)", chemistry: "Green Chemistry (1/3)", maths: "Revision (1/3)" },
    { date: "2025-12-08", physics: "AC Circuits (2/3)", chemistry: "Green Chemistry (2/3)", maths: "Revision (2/3)" },
    { date: "2025-12-09", physics: "AC Circuits (finish)", chemistry: "Green Chemistry (finish)", maths: "Revision (finish)" },
    { date: "2025-12-10", physics: "Dual Nature of Radiation (1/3)", chemistry: "—", maths: "Linear Programming (Revise)" },
    { date: "2025-12-11", physics: "Dual Nature of Radiation (2/3)", chemistry: "—", maths: "Probability (Revise)" },

    // 12–20 Dec
    { date: "2025-12-12", physics: "Dual Nature (finish)", chemistry: "Structure of Atom (1/3)", maths: "Applications (Revise)" },
    { date: "2025-12-13", physics: "Structure of Atom (2/3)", chemistry: "Structure of Nuclei (1/3)", maths: "Calculus (Deep Practice)" },
    { date: "2025-12-14", physics: "Structure of Atom (finish)", chemistry: "Structure of Nuclei (finish)", maths: "Calculus (Finish)" },
    { date: "2025-12-15", physics: "Semiconductor Devices (1/3)", chemistry: "Revision", maths: "Mock Practice" },
    { date: "2025-12-16", physics: "Semiconductor Devices (2/3)", chemistry: "Revision", maths: "Mock Practice" },
    { date: "2025-12-17", physics: "Semiconductor Devices (finish)", chemistry: "Revision", maths: "Mock Practice" },
    { date: "2025-12-18", physics: "PCM Combined Revision", chemistry: "PCM Combined Revision", maths: "PCM Combined Revision" },
    { date: "2025-12-19", physics: "PCM Combined Revision", chemistry: "PCM Combined Revision", maths: "PCM Combined Revision" },
    { date: "2025-12-20", physics: "PCM Combined Revision", chemistry: "PCM Combined Revision", maths: "PCM Combined Revision" },

    // 21–31 Dec
    { date: "2025-12-21", physics: "Full Revision PCM", chemistry: "Final Formula Review", maths: "Mock Papers" },
    { date: "2025-12-22", physics: "Full Revision PCM", chemistry: "Final Formula Review", maths: "Mock Papers" },
    { date: "2025-12-23", physics: "Full Revision PCM", chemistry: "Final Formula Review", maths: "Mock Papers" },
    { date: "2025-12-24", physics: "Full Revision PCM", chemistry: "Final Formula Review", maths: "Mock Papers" },
    { date: "2025-12-25", physics: "Practice Set 2 + Weak Topics", chemistry: "—", maths: "—" },
    { date: "2025-12-26", physics: "Practice Set 2 + Weak Topics", chemistry: "—", maths: "—" },
    { date: "2025-12-27", physics: "Practice Set 2 + Weak Topics", chemistry: "—", maths: "—" },
    { date: "2025-12-28", physics: "Practice Set 2 + Weak Topics", chemistry: "—", maths: "—" },
    { date: "2025-12-29", physics: "Final Grand Revision – Formula Sheet + Concept Map + Rest", chemistry: "Final Grand Revision", maths: "Final Grand Revision" },
    { date: "2025-12-30", physics: "Final Grand Revision – Formula Sheet + Concept Map + Rest", chemistry: "Final Grand Revision", maths: "Final Grand Revision" },
    { date: "2025-12-31", physics: "Final Grand Revision – Formula Sheet + Concept Map + Rest", chemistry: "Final Grand Revision", maths: "Final Grand Revision" },
  ];

  // ---------- State ----------
  const [subjects, setSubjects] = useState<Subject[]>(defaultSubjects);
  const [logs, setLogs] = useState<LogItem[]>([]);
  const [timetable] = useState([
    { time: "5:00 – 5:15 AM", task: "Wake up + drink water", purpose: "Jump-start metabolism" },
    { time: "5:15 – 5:30 AM", task: "Meditation / Visualization", purpose: "Calm and focus" },
    { time: "5:30 – 6:00 AM", task: "Stretching / Mobility", purpose: "Loosen up for cricket" },
    { time: "6:00 – 7:30 AM", task: "Study Block 1 – Physics", purpose: "1/3 Physics chapter" },
    { time: "8:30 – 10:00 AM", task: "Study Block 2 – Maths", purpose: "1/3 Maths chapter" },
    { time: "10:15 – 11:45 AM", task: "Study Block 3 – Chemistry", purpose: "1/3 Chemistry chapter" },
    { time: "8:00 – 8:45 PM", task: "Revision / Grammar", purpose: "Consolidate learning" },
  ]);
  const [checkedSlots, setCheckedSlots] = useState<Record<number, boolean>>({});
  const [selectedSubject, setSelectedSubject] = useState<string | null>(null);

  const [durationMin, setDurationMin] = useState<number>(DURATIONS.medium);
  const [secondsLeft, setSecondsLeft] = useState(DURATIONS.medium * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [isOnBreak, setIsOnBreak] = useState(false);
  const [points, setPoints] = useState<number>(0);
  const [moodLogs, setMoodLogs] = useState<MoodLog[]>([]);
  const [pointsModalVisible, setPointsModalVisible] = useState(false);
  const [weeklyPlan, setWeeklyPlan] = useState<WeeklyPlanItem[]>(defaultWeeklyPlan);

  // animations
  const progressAnim = useRef(new Animated.Value(0)).current;
  const ringAnim = useRef(new Animated.Value(0)).current;

  // tick interval
  const tickRef = useRef<NodeJS.Timeout | null>(null);

  // ---------- Notifications setup ----------
  useEffect(() => {
    ensureNotifSetup().catch(() => {});
  }, []);

  const scheduleAt = async (whenMs: number, title: string, body: string) => {
    try {
      await Notifications.scheduleNotificationAsync({
        content: { title, body },
        trigger: { channelId: "study-reminders", date: new Date(whenMs) } as any,
      });
    } catch {}
  };

  // ---------- Load saved data ----------
  useEffect(() => {
    (async () => {
      try {
        const s = await AsyncStorage.getItem(KEY_SUBJECTS);
        const l = await AsyncStorage.getItem(KEY_LOGS);
        const p = await AsyncStorage.getItem(KEY_POINTS);
        const m = await AsyncStorage.getItem(KEY_MOOD);
        const w = await AsyncStorage.getItem(KEY_WEEKLY_PLAN);
        if (s) setSubjects(JSON.parse(s));
        if (l) setLogs(JSON.parse(l));
        if (p) setPoints(Number(p));
        if (m) setMoodLogs(JSON.parse(m));
        if (w) setWeeklyPlan(JSON.parse(w));
      } catch {}
    })();
  }, []);

  // ---------- Persist updates ----------
  useEffect(() => { AsyncStorage.setItem(KEY_SUBJECTS, JSON.stringify(subjects)); }, [subjects]);
  useEffect(() => { AsyncStorage.setItem(KEY_LOGS, JSON.stringify(logs)); }, [logs]);
  useEffect(() => { AsyncStorage.setItem(KEY_POINTS, String(points)); }, [points]);
  useEffect(() => { AsyncStorage.setItem(KEY_MOOD, JSON.stringify(moodLogs)); }, [moodLogs]);
  useEffect(() => { AsyncStorage.setItem(KEY_WEEKLY_PLAN, JSON.stringify(weeklyPlan)); }, [weeklyPlan]);

  // ---------- Background Timer: wall-clock based ----------
  const saveTimer = async (state: Partial<TimerPersist>) => {
    const prev = JSON.parse((await AsyncStorage.getItem(KEY_TIMER)) || "{}");
    const merged = { ...prev, ...state };
    await AsyncStorage.setItem(KEY_TIMER, JSON.stringify(merged));
  };

  const loadTimer = async (): Promise<TimerPersist | null> => {
    const raw = await AsyncStorage.getItem(KEY_TIMER);
    if (!raw) return null;
    return JSON.parse(raw);
  };

  const clearTick = () => { if (tickRef.current) { clearInterval(tickRef.current); tickRef.current = null; } };

  const beginTick = (endAt: number) => {
    clearTick();
    tickRef.current = setInterval(() => {
      const now = Date.now();
      const remain = Math.max(0, Math.floor((endAt - now) / 1000));
      setSecondsLeft(remain);
      if (remain <= 0) {
        clearTick();
        handleTimerFinish(); // will switch focus->break or break->done
      }
    }, 1000);
  };

  const startTimer = async (mins?: number) => {
    if (!selectedSubject) return Alert.alert("Pick a subject first!");
    const m = mins ?? durationMin;
    const startAt = Date.now();
    const endAt = startAt + m * 60 * 1000;

    setDurationMin(m);
    setIsRunning(true);
    setIsOnBreak(false);
    setSecondsLeft(m * 60);

    await saveTimer({
      running: true,
      onBreak: false,
      startAt,
      endAt,
      durationMin: m,
      subject: selectedSubject,
      remainingSec: undefined,
    });

    beginTick(endAt);
    scheduleAt(endAt, "Study session finished", `You completed ${m} minutes. Take a ${BREAK_MIN}-minute break.`);
  };

  const pauseTimer = async () => {
    if (!isRunning) return;
    const st = (await loadTimer()) || null;
    let remain = secondsLeft;
    if (st?.endAt) {
      const now = Date.now();
      remain = Math.max(0, Math.floor((st.endAt - now) / 1000));
    }
    setIsRunning(false);
    clearTick();
    await saveTimer({ running: false, remainingSec: remain, endAt: null });
  };

  const resetTimer = async () => {
    setIsRunning(false);
    setIsOnBreak(false);
    setSecondsLeft(durationMin * 60);
    clearTick();
    await AsyncStorage.removeItem(KEY_TIMER);
  };

  const resumeTimer = async () => {
    const st = await loadTimer();
    if (!st?.remainingSec || st.remainingSec <= 0) return;
    const endAt = Date.now() + st.remainingSec * 1000;

    setIsRunning(true);
    setIsOnBreak(!!st.onBreak);
    beginTick(endAt);

    await saveTimer({ running: true, endAt, remainingSec: undefined });
    const title = st.onBreak ? "Break ends" : "Study session finished";
    const body = st.onBreak ? "Back to work soon." : `You completed ${st.durationMin} minutes.`;
    scheduleAt(endAt, title, body);
  };

  const handleTimerFinish = async () => {
    const st = await loadTimer();
    if (!st) return;

    if (!st.onBreak) {
      // Focus finished -> log, points, mood, start break
      const mins = st.durationMin || durationMin;
      const today = new Date().toISOString().slice(0, 10);
      setLogs(prev => [...prev, { date: today, minutes: mins, subject: st.subject || selectedSubject || "General" }]);
      const earned = Math.round((mins / 60) * 50);
      setPoints(p => p + earned);

      // Switch to break
      const endAt = Date.now() + BREAK_MIN * 60 * 1000;
      setIsOnBreak(true);
      setIsRunning(true);
      setSecondsLeft(BREAK_MIN * 60);
      beginTick(endAt);
      await saveTimer({ onBreak: true, running: true, startAt: Date.now(), endAt, durationMin: BREAK_MIN });

      scheduleAt(endAt, "Break over", "Ready for the next session?");
      setTimeout(() => showMoodPopup(mins), 400);
    } else {
      // Break finished -> stop timer, reset to focus duration
      setIsOnBreak(false);
      setIsRunning(false);
      setSecondsLeft(durationMin * 60);
      await saveTimer({ running: false, onBreak: false, endAt: null, remainingSec: durationMin * 60 });
      Alert.alert("Break Over", "Ready for the next focus session?");
    }
  };

  // Restore on mount and when app returns to foreground
  const restoreFromStorage = async () => {
    const st = await loadTimer();
    if (!st) return;

    setDurationMin(st.durationMin ?? durationMin);
    if (st.subject) setSelectedSubject(st.subject);

    if (st.running && st.endAt) {
      const now = Date.now();
      const remain = Math.max(0, Math.floor((st.endAt - now) / 1000));
      if (remain <= 0) {
        // Timer finished while we were gone
        setSecondsLeft(0);
        await handleTimerFinish();
      } else {
        setIsOnBreak(!!st.onBreak);
        setIsRunning(true);
        setSecondsLeft(remain);
        beginTick(st.endAt);
      }
    } else if (!st.running && st.remainingSec) {
      setIsRunning(false);
      setIsOnBreak(!!st.onBreak);
      setSecondsLeft(st.remainingSec);
    } else {
      // nothing active
      setIsRunning(false);
      setIsOnBreak(false);
      setSecondsLeft((st.durationMin ?? durationMin) * 60);
    }
  };

  useEffect(() => {
    restoreFromStorage();
    const sub = AppState.addEventListener("change", s => { if (s === "active") restoreFromStorage(); });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // subtle ring animation loop
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(ringAnim, { toValue: 1, duration: 1700, useNativeDriver: true }),
        Animated.timing(ringAnim, { toValue: 0, duration: 1700, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  // progress animation for daily minutes visual
  const todayMinutes = logs
    .filter((l) => l.date === new Date().toISOString().slice(0, 10))
    .reduce((a, b) => a + b.minutes, 0);

  useEffect(() => {
    const pct = Math.min(100, Math.round((todayMinutes / (4 * 60)) * 100));
    Animated.timing(progressAnim, { toValue: pct, duration: 700, useNativeDriver: false }).start();
  }, [todayMinutes, progressAnim]);

  // ---------- Weekly chart data ----------
  const weekly = useMemo(() => {
    const labels: string[] = [];
    const data: number[] = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString(undefined, { weekday: "short" }));
      const key = d.toISOString().slice(0, 10);
      const total = logs.filter((l) => l.date === key).reduce((a, b) => a + b.minutes, 0);
      data.push(Number((total / 60).toFixed(2)));
    }
    return { labels, data };
  }, [logs]);

  // ---------- Mood trends dataset (last 14 days) ----------
  const moodSeries = useMemo(() => {
    const labels: string[] = [];
    const moodScores: number[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      labels.push(d.toLocaleDateString(undefined, { day: "numeric", month: "short" }));
      const key = d.toISOString().slice(0, 10);
      const todays = moodLogs.filter((m) => m.date === key);
      if (todays.length === 0) {
        moodScores.push(0);
      } else {
        const avg = todays.reduce((acc, cur) => acc + (cur.mood === "focused" ? 3 : cur.mood === "okay" ? 2 : 1), 0) / todays.length;
        moodScores.push(Number(avg.toFixed(2)));
      }
    }
    return { labels, moodScores };
  }, [moodLogs]);

  // ---------- Most studied subject (this week) ----------
  const mostStudied = useMemo(() => {
    const start = new Date();
    start.setDate(start.getDate() - 6);
    const startKey = start.toISOString().slice(0, 10);
    const weekLogs = logs.filter((l) => l.date >= startKey);
    const map: Record<string, number> = {};
    weekLogs.forEach((l) => {
      const name = l.subject || "General";
      map[name] = (map[name] || 0) + l.minutes;
    });
    const entries = Object.entries(map);
    if (entries.length === 0) return { name: "None", minutes: 0, color: "#94a3b8" };
    entries.sort((a, b) => b[1] - a[1]);
    const [name, minutes] = entries[0];
    const color =
      name.toLowerCase().includes("phys") ? "#2563eb" :
      name.toLowerCase().includes("chem") ? "#fb923c" :
      name.toLowerCase().includes("math") ? "#10b981" :
      name.toLowerCase().includes("elect") ? "#7c3aed" :
      "#64748b";
    return { name, minutes, color };
  }, [logs]);

  // ---------- Helpers ----------
  const subjectCompletion = subjects.map((s) => {
    const total = s.chapters.length;
    const done = s.chapters.filter((c) => c.done).length;
    const pct = Math.round((done / total) * 100);
    return { name: s.name, pct };
  });

  const toggleChapter = (si: number, ci: number) => {
    const updated = [...subjects];
    updated[si].chapters[ci].done = !updated[si].chapters[ci].done;
    setSubjects(updated);
  };

  const showMoodPopup = (sessionMins: number) => {
    Alert.alert(
      "How did you feel during this session?",
      "",
      [
        {
          text: "🔥 Focused",
          onPress: () => setMoodLogs((m) => [...m, { date: new Date().toISOString().slice(0, 10), mood: "focused", subject: selectedSubject || "General" }]),
        },
        {
          text: "😐 Okay",
          onPress: () => setMoodLogs((m) => [...m, { date: new Date().toISOString().slice(0, 10), mood: "okay", subject: selectedSubject || "General" }]),
        },
        {
          text: "😴 Distracted",
          onPress: () => setMoodLogs((m) => [...m, { date: new Date().toISOString().slice(0, 10), mood: "distracted", subject: selectedSubject || "General" }]),
        },
      ],
      { cancelable: true }
    );
  };

  // ---------- Weekly Plan: horizontal slider (7 days per page) ----------
  const weekPages: WeeklyPlanItem[][] = useMemo(() => {
    const chunks: WeeklyPlanItem[][] = [];
    for (let i = 0; i < weeklyPlan.length; i += 7) {
      chunks.push(weeklyPlan.slice(i, i + 7));
    }
    return chunks;
  }, [weeklyPlan]);

  const togglePlanDone = (globalIndex: number) => {
    // global index in the flat list order equals index in weeklyPlan
    const copy = [...weeklyPlan];
    copy[globalIndex].done = !copy[globalIndex].done;
    setWeeklyPlan(copy);
  };

  // ---------- UI ----------
  return (
    <LinearGradient colors={["#E3F2FD", "#F1F8FF"]} style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={{ padding: 14, paddingBottom: 80 }}>
        <Text style={{ fontSize: 22, fontWeight: "800", color: "#0b3d91", marginBottom: 10 }}>📘 Study Command Center</Text>

        {/* Focus Timer Card */}
        <Animatable.View animation="fadeInUp" style={{ backgroundColor: "rgba(255,255,255,0.95)", borderRadius: 14, padding: 14, marginBottom: 12, shadowColor: "#000", shadowOpacity: 0.05, shadowRadius: 8 }}>
          <Text style={{ color: "#0b3d91", fontWeight: "800", marginBottom: 6, fontSize: 16 }}>🎯 Focus Session</Text>

          <View style={{ alignItems: "center" }}>
            <Animated.View
              style={{
                width: 170,
                height: 170,
                borderRadius: 85,
                justifyContent: "center",
                alignItems: "center",
                transform: [{ scale: ringAnim.interpolate({ inputRange: [0, 1], outputRange: [1, 1.04] }) }],
                shadowColor: "#4f46e5",
                shadowOpacity: 0.12,
                shadowRadius: 14,
              }}
            >
              <View style={{ position: "absolute", borderWidth: 8, borderColor: "rgba(56,189,248,0.12)", width: 170, height: 170, borderRadius: 85 }} />
              <View style={{ width: 150, height: 150, borderRadius: 75, backgroundColor: "#fff", justifyContent: "center", alignItems: "center" }}>
                <Text style={{ fontSize: 36, fontWeight: "900", color: "#0f172a" }}>
                  {Math.floor(secondsLeft / 60).toString().padStart(2, "0")}:{(secondsLeft % 60).toString().padStart(2, "0")}
                </Text>
                <Text style={{ color: "#6b7280", marginTop: 6 }}>{isOnBreak ? "Break" : "Focus"}</Text>
              </View>
            </Animated.View>

            <View style={{ flexDirection: "row", marginTop: 12 }}>
              {!isRunning ? (
                <TouchableOpacity onPress={() => startTimer(durationMin)} style={{ backgroundColor: "#2563eb", paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10, marginRight: 8, shadowColor: "#2563eb", shadowOpacity: 0.18, shadowRadius: 8 }}>
                  <Text style={{ color: "#fff", fontWeight: "800" }}>Start</Text>
                </TouchableOpacity>
              ) : (
                <TouchableOpacity onPress={pauseTimer} style={{ backgroundColor: "#f59e0b", paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10, marginRight: 8 }}>
                  <Text style={{ color: "#fff", fontWeight: "800" }}>Pause</Text>
                </TouchableOpacity>
              )}

              <TouchableOpacity onPress={resetTimer} style={{ backgroundColor: "#fff", paddingVertical: 10, paddingHorizontal: 18, borderRadius: 10, borderWidth: 1, borderColor: "#e6e9f2" }}>
                <Text style={{ color: "#0f172a", fontWeight: "700" }}>Reset</Text>
              </TouchableOpacity>
            </View>

            <View style={{ flexDirection: "row", marginTop: 12 }}>
              {[DURATIONS.short, DURATIONS.medium, DURATIONS.long].map((d) => (
                <TouchableOpacity
                  key={d}
                  onPress={async () => {
                    setDurationMin(d);
                    // if not running, reflect immediately
                    if (!isRunning || !isOnBreak) setSecondsLeft(d * 60);
                    // store preferred duration
                    await saveTimer({ durationMin: d });
                  }}
                  style={{
                    marginHorizontal: 6,
                    padding: 8,
                    borderRadius: 8,
                    borderWidth: durationMin === d ? 0 : 1,
                    borderColor: "#e6edf8",
                    backgroundColor: durationMin === d ? "#2563eb" : "#fff",
                  }}
                >
                  <Text style={{ color: durationMin === d ? "#fff" : "#0f172a", fontWeight: "800" }}>{d} min</Text>
                </TouchableOpacity>
              ))}
            </View>

            <Text style={{ color: "#64748b", marginTop: 8 }}>{isOnBreak ? "Take a short break — you earned it." : "Stay focused — one session at a time."}</Text>
            <View style={{ flexDirection: "row", justifyContent: "space-between", width: "100%", marginTop: 10 }}>
              <Text style={{ color: "#94a3b8" }}>
                Selected: <Text style={{ color: "#0f172a", fontWeight: "700" }}>{selectedSubject ?? "None"}</Text>
              </Text>
              <TouchableOpacity onPress={() => setPointsModalVisible(true)}>
                <Text style={{ color: "#7c3aed", fontWeight: "800" }}>Points: {points} ★</Text>
              </TouchableOpacity>
            </View>
          </View>
        </Animatable.View>

        {/* Most studied subject card */}
        <Animatable.View animation="fadeInUp" delay={80} style={{ backgroundColor: "rgba(255,255,255,0.98)", borderRadius: 12, padding: 12, marginBottom: 12, flexDirection: "row", justifyContent: "space-between", alignItems: "center", shadowColor: "#000", shadowOpacity: 0.04, shadowRadius: 8 }}>
          <View>
            <Text style={{ color: "#0b3d91", fontWeight: "800" }}>🏅 Most Studied This Week</Text>
            <Text style={{ marginTop: 6, fontWeight: "800", color: mostStudied.color }}>{mostStudied.name}</Text>
            <Text style={{ color: "#64748b", marginTop: 4 }}>{Math.round(mostStudied.minutes)} minutes</Text>
          </View>
          <View style={{ backgroundColor: mostStudied.color + "20", padding: 10, borderRadius: 8 }}>
            <Ionicons name="trophy" size={28} color={mostStudied.color} />
          </View>
        </Animatable.View>

        {/* Timetable */}
        <Text style={{ fontSize: 18, fontWeight: "800", color: "#0b3d91", marginBottom: 6 }}>🕒 Daily Timetable</Text>
        {timetable.map((slot, i) => (
          <TouchableOpacity key={i} onPress={() => setCheckedSlots((prev) => ({ ...prev, [i]: !prev[i] }))} style={{ backgroundColor: checkedSlots[i] ? "#f0fdf4" : "#fff", padding: 10, borderRadius: 10, marginBottom: 6, borderWidth: 1, borderColor: "#eef2ff" }}>
            <Text style={{ fontWeight: "800", color: "#0f172a" }}>{slot.task}</Text>
            <Text style={{ color: "#64748b", fontSize: 12 }}>{slot.time} • {slot.purpose}</Text>
          </TouchableOpacity>
        ))}

        {/* Subjects & Chapters */}
        <Text style={{ fontSize: 18, fontWeight: "800", color: "#0b3d91", marginTop: 14, marginBottom: 6 }}>📚 Subjects & Chapters</Text>
        {subjects.map((s, si) => (
          <Animatable.View key={s.name} animation="fadeInUp" delay={si * 40} style={{ backgroundColor: "#fff", padding: 12, borderRadius: 12, marginBottom: 10, shadowColor: "#000", shadowOpacity: 0.03, shadowRadius: 6 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontWeight: "800", color: "#0f172a" }}>{s.name}</Text>
              <TouchableOpacity onPress={() => setSelectedSubject(s.name)}>
                <Text style={{ color: selectedSubject === s.name ? "#2563eb" : "#9ca3af", fontWeight: "800" }}>{selectedSubject === s.name ? "Selected" : "Select"}</Text>
              </TouchableOpacity>
            </View>
            <View style={{ marginTop: 8 }}>
              {s.chapters.map((c, ci) => (
                <TouchableOpacity key={c.id} onPress={() => toggleChapter(si, ci)} style={{ flexDirection: "row", alignItems: "center", marginBottom: 6 }}>
                  <View style={{ width: 22, height: 22, borderRadius: 6, borderWidth: 1, borderColor: c.done ? "#22c55e" : "#e6eefc", justifyContent: "center", alignItems: "center", marginRight: 8, backgroundColor: c.done ? "#ecfdf4" : "#fff" }}>
                    {c.done && <Ionicons name="checkmark" size={14} color="#059669" />}
                  </View>
                  <Text style={{ color: "#0f172a" }}>{c.title}</Text>
                </TouchableOpacity>
              ))}
            </View>
          </Animatable.View>
        ))}

        {/* Weekly Plan - Horizontal Slider */}
        <Text style={{ fontSize: 18, fontWeight: "800", color: "#0b3d91", marginTop: 14, marginBottom: 6 }}>🗓️ Weekly Plan (Swipe left/right)</Text>
        <FlatList
          data={weekPages}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(_, idx) => `week-${idx}`}
          renderItem={({ item: week, index: pageIndex }) => {
            // pageIndex * 7 + dayIndex gives global index in weeklyPlan
            return (
              <View style={{ width: Dimensions.get("window").width - 28, marginRight: 14 }}>
                {week.map((day, i) => {
                  const globalIdx = pageIndex * 7 + i;
                  const isToday = day.date === new Date().toISOString().slice(0, 10);
                  return (
                    <TouchableOpacity
                      key={day.date}
                      onPress={() => togglePlanDone(globalIdx)}
                      style={{
                        backgroundColor: day.done ? "#f0fdf4" : "#fff",
                        padding: 12,
                        borderRadius: 12,
                        marginBottom: 8,
                        borderWidth: 1,
                        borderColor: isToday ? "#c7f9ff" : "#eef2ff",
                        shadowColor: isToday ? "#0ea5b7" : "#000",
                        shadowOpacity: isToday ? 0.08 : 0.02,
                        shadowRadius: 10,
                      }}
                    >
                      <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
                        <Text style={{ fontWeight: "800" }}>
                          {new Date(day.date).toLocaleDateString(undefined, { weekday: "short", day: "numeric", month: "short" })}
                        </Text>
                        <View style={{ flexDirection: "row", alignItems: "center" }}>
                          {day.done && <Text style={{ color: "#059669", fontWeight: "800", marginRight: 6 }}>Done</Text>}
                          {isToday && <Text style={{ color: "#0ea5b7", fontWeight: "800" }}>Today</Text>}
                        </View>
                      </View>
                      <Text style={{ color: "#64748b", marginTop: 6 }}>Physics: {day.physics}</Text>
                      <Text style={{ color: "#64748b" }}>Chemistry: {day.chemistry}</Text>
                      <Text style={{ color: "#64748b" }}>Maths: {day.maths}</Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            );
          }}
        />

        {/* Progress Overview + Weekly Study Graph */}
        <Text style={{ fontSize: 18, fontWeight: "800", color: "#0b3d91", marginTop: 14, marginBottom: 6 }}>📊 Progress Overview</Text>
        <Animatable.View animation="fadeInUp" style={{ backgroundColor: "#fff", padding: 12, borderRadius: 12, marginBottom: 12 }}>
          <Text style={{ fontWeight: "800", color: "#0b3d91", marginBottom: 8 }}>Study Hours This Week</Text>
          <BarChart
            data={{ labels: weekly.labels, datasets: [{ data: weekly.data }] }}
            width={screenWidth}
            height={180}
            yAxisSuffix="h"
            yAxisLabel="hhh"
            fromZero
            chartConfig={{
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              decimalPlaces: 1,
              color: (opacity = 1) => `rgba(59,130,246,${opacity})`,
              labelColor: (opacity = 1) => `rgba(75,85,99,${opacity})`,
            }}
            style={{ borderRadius: 10 }}
          />

          {/* Subject completion bars */}
          {subjectCompletion.map((s) => (
            <View key={s.name} style={{ marginTop: 10 }}>
              <Text style={{ fontWeight: "800", color: "#0f172a" }}>{s.name}: {s.pct}%</Text>
              <View style={{ height: 10, backgroundColor: "#eef2ff", borderRadius: 8, overflow: "hidden", marginTop: 6 }}>
                <Animated.View style={{ height: "100%", width: `${s.pct}%`, backgroundColor: "#34d399", borderRadius: 8 }} />
              </View>
            </View>
          ))}
        </Animatable.View>

        {/* Mood Trends Graph */}
        <Text style={{ fontSize: 18, fontWeight: "800", color: "#0b3d91", marginTop: 6, marginBottom: 6 }}>📈 Mood Trends (last 14 days)</Text>
        <Animatable.View animation="fadeInUp" style={{ backgroundColor: "#fff", padding: 12, borderRadius: 12, marginBottom: 24 }}>
          <LineChart
            data={{ labels: moodSeries.labels, datasets: [{ data: moodSeries.moodScores }] }}
            width={screenWidth}
            height={180}
            yAxisInterval={1}
            chartConfig={{
              backgroundGradientFrom: "#fff",
              backgroundGradientTo: "#fff",
              decimalPlaces: 2,
              color: (opacity = 1) => `rgba(124,58,237,${opacity})`,
              labelColor: (opacity = 1) => `rgba(75,85,99,${opacity})`,
              propsForDots: { r: "4", strokeWidth: "2", stroke: "#7c3aed" },
            }}
            bezier
            style={{ borderRadius: 10 }}
          />
          <View style={{ flexDirection: "row", justifyContent: "space-around", marginTop: 10 }}>
            <View style={{ alignItems: "center" }}>
              <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: "#22c55e" }} />
              <Text style={{ fontSize: 12, color: "#64748b" }}>Focused</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: "#facc15" }} />
              <Text style={{ fontSize: 12, color: "#64748b" }}>Okay</Text>
            </View>
            <View style={{ alignItems: "center" }}>
              <View style={{ width: 14, height: 14, borderRadius: 4, backgroundColor: "#ef4444" }} />
              <Text style={{ fontSize: 12, color: "#64748b" }}>Distracted</Text>
            </View>
          </View>
        </Animatable.View>

        <View style={{ height: 50 }} />
      </ScrollView>

      {/* Points modal */}
      <Modal visible={pointsModalVisible} animationType="slide" transparent>
        <View style={{ flex: 1, justifyContent: "flex-end" }}>
          <View style={{ backgroundColor: "#fff", padding: 16, borderTopLeftRadius: 12, borderTopRightRadius: 12 }}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", alignItems: "center" }}>
              <Text style={{ fontWeight: "900", fontSize: 18 }}>Focus Points</Text>
              <TouchableOpacity onPress={() => setPointsModalVisible(false)}>
                <Text style={{ color: "#2563eb", fontWeight: "800" }}>Close</Text>
              </TouchableOpacity>
            </View>
            <Text style={{ marginTop: 8, color: "#64748b" }}>
              Total Points: <Text style={{ fontWeight: "800", color: "#7c3aed" }}>{points}</Text>
            </Text>
            <View style={{ marginTop: 12 }}>
              <Text style={{ fontWeight: "800" }}>Milestones</Text>
              <Text style={{ marginTop: 6 }}>• 500 pts — Disciplined Scholar</Text>
              <Text>• 1000 pts — Elite Focuser</Text>
            </View>
            <View style={{ height: 12 }} />
          </View>
        </View>
      </Modal>
    </LinearGradient>
  );
}

