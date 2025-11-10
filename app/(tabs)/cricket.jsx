// CricketSession.js  —  v2.0 “Cricket Arena”
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AnimatePresence, MotiView } from 'moti';
import React, { useEffect, useRef, useState } from 'react';
import {
    Alert,
    Dimensions,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { LineChart } from 'react-native-chart-kit';

const COLORS = {
  bg: '#061415',
  surface: '#0b1d1e',
  primary: '#22c55e',
  accent: '#facc15',
  text: '#e2e8f0',
  sub: '#9ca3af',
  error: '#ef4444',
};

const QUOTES = [
  'Stay patient. One ball can change everything.',
  'Train like you’re unknown. Play like you’re unstoppable.',
  'Consistency beats talent when talent skips practice.',
  'Breathe. Focus. Hit straight.',
  'Your discipline is louder than your excuses.',
  'Pressure creates legends, not breakdowns.',
  'Trust the grind. The game will respect it.',
];

const PRACTICE_TYPES = ['Batting', 'Bowling', 'Fielding', 'Fitness'];

export default function CricketSession() {
  const [displayQuote, setDisplayQuote] = useState('');
  const [practiceType, setPracticeType] = useState('Batting');
  const [note, setNote] = useState('');
  const [minutes, setMinutes] = useState('30');
  const [timer, setTimer] = useState(0);
  const [running, setRunning] = useState(false);
  const [logs, setLogs] = useState([]);
  const [streak, setStreak] = useState(0);
  const [matchStats, setMatchStats] = useState({
    runs: '',
    balls: '',
    wickets: '',
    overs: '',
    economy: '',
    matchType: 'Practice',
  });
  const [achievements, setAchievements] = useState([]);
  const timerRef = useRef(null);

  // Load quote + logs
  useEffect(() => {
    (async () => {
      const today = new Date().toISOString().slice(0, 10);
      const stored = JSON.parse(await AsyncStorage.getItem('dailyQuote2'));
      if (stored && stored.key === today) setDisplayQuote(stored.quote);
      else {
        const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
        await AsyncStorage.setItem('dailyQuote2', JSON.stringify({ key: today, quote: q }));
        setDisplayQuote(q);
      }

      const data = await AsyncStorage.getItem('cricketLogs_v2');
      if (data) setLogs(JSON.parse(data));

      const st = await AsyncStorage.getItem('cricketStreak');
      if (st) setStreak(Number(st));
    })();
  }, []);

  // Timer
  useEffect(() => {
    if (running && timer > 0) {
      timerRef.current = setTimeout(() => setTimer(t => t - 1), 1000);
    } else if (running && timer === 0) {
      setRunning(false);
      handleSessionComplete();
    }
    return () => clearTimeout(timerRef.current);
  }, [running, timer]);

  const startTimer = () => {
    setTimer(Number(minutes) * 60);
    setRunning(true);
  };
  const pauseTimer = () => setRunning(false);
  const resetTimer = () => { setRunning(false); setTimer(0); };

  const handleSessionComplete = () => {
    addSession(`${practiceType} (${minutes} min)`);
    bumpStreak();
    checkAchievements();
    const q = QUOTES[Math.floor(Math.random() * QUOTES.length)];
    setDisplayQuote(q);
    Alert.alert('Session Complete', 'Another solid step toward greatness.');
  };

  const addSession = async (noteText) => {
    const newLog = {
      date: new Date().toISOString().slice(0, 10),
      type: practiceType,
      mins: Number(minutes),
      note: noteText || note,
    };
    const updated = [newLog, ...logs];
    setLogs(updated);
    await AsyncStorage.setItem('cricketLogs_v2', JSON.stringify(updated));
    setNote('');
  };

  const bumpStreak = async () => {
    const today = new Date().toISOString().slice(0, 10);
    const last = logs[0]?.date;
    let newStreak = streak;
    if (last !== today) newStreak += 1;
    setStreak(newStreak);
    await AsyncStorage.setItem('cricketStreak', String(newStreak));
  };

  const checkAchievements = () => {
    const totalMins = logs.reduce((a, b) => a + b.mins, 0) + Number(minutes);
    const newBadges = [];
    if (streak >= 7) newBadges.push('Consistency King');
    if (totalMins >= 1000) newBadges.push('Century Maker');
    if (logs.length >= 20) newBadges.push('Discipline Beast');
    if (!achievements.find(a => a === 'Recovery Mode') && practiceType === 'Fitness')
      newBadges.push('Recovery Mode');
    if (newBadges.length > 0) setAchievements(prev => [...new Set([...prev, ...newBadges])]);
  };

  const fmt = (s) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
  };

  // Graph Data
  const weekLabels = [...Array(7)].map((_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(5, 10);
  });
  const weekValues = weekLabels.map(date =>
    logs.filter(l => l.date.slice(5) === date).reduce((sum, l) => sum + l.mins, 0)
  );

  // Match Performance Graph (runs over time)
  const matchLabels = logs.filter(l => l.type === 'Match').map(l => l.date.slice(5));
  const matchRuns = logs.filter(l => l.type === 'Match').map(l => Number(l.note?.runs || 0));

  // Add Match
  const addMatchLog = () => {
    const { runs, balls, wickets, overs, economy, matchType } = matchStats;
    const strikeRate = balls > 0 ? ((runs / balls) * 100).toFixed(1) : 0;
    const log = {
      date: new Date().toISOString().slice(0, 10),
      type: 'Match',
      note: { runs, balls, wickets, overs, economy, matchType, strikeRate },
      mins: 0,
    };
    const updated = [log, ...logs];
    setLogs(updated);
    AsyncStorage.setItem('cricketLogs_v2', JSON.stringify(updated));
    Alert.alert('Match Logged', `Strike Rate: ${strikeRate}`);
  };

  return (
    <ScrollView style={{ backgroundColor: COLORS.bg }} contentContainerStyle={{ padding: 18, paddingBottom: 70 }}>
      {/* Daily Quote */}
      <MotiView from={{ opacity: 0, translateY: -10 }} animate={{ opacity: 1, translateY: 0 }} transition={{ duration: 600 }} style={styles.quoteBox}>
        <Text style={styles.title}>🏏 Daily Motivation</Text>
        <AnimatePresence>
          <MotiView key={displayQuote} from={{ opacity: 0 }} animate={{ opacity: 1 }}>
            <Text style={styles.quote}>“{displayQuote}”</Text>
          </MotiView>
        </AnimatePresence>
      </MotiView>

      {/* Timer Section */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🕒 Practice Timer</Text>
        <Text style={styles.timer}>{fmt(timer)}</Text>

        <View style={styles.row}>
          <TouchableOpacity style={styles.btn} onPress={startTimer}><Text style={styles.btnTxt}>Start</Text></TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={pauseTimer}><Text style={styles.btnTxt}>Pause</Text></TouchableOpacity>
          <TouchableOpacity style={styles.btn} onPress={resetTimer}><Text style={styles.btnTxt}>Reset</Text></TouchableOpacity>
        </View>

        <View style={styles.inputRow}>
          <TextInput style={styles.input} keyboardType="numeric" value={minutes} onChangeText={setMinutes} placeholder="Minutes" placeholderTextColor={COLORS.sub}/>
          <TextInput style={[styles.input, { flex: 1 }]} value={note} onChangeText={setNote} placeholder="Note" placeholderTextColor={COLORS.sub}/>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 10 }}>
          {PRACTICE_TYPES.map(t => (
            <TouchableOpacity key={t} style={[styles.typeBtn, t === practiceType && styles.typeSelected]} onPress={() => setPracticeType(t)}>
              <Text style={styles.btnTxt}>{t}</Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        <TouchableOpacity onPress={() => addSession()} style={[styles.btn, { marginTop: 10 }]}>
          <Text style={styles.btnTxt}>Add Session</Text>
        </TouchableOpacity>

        <Text style={{ color: COLORS.sub, marginTop: 8 }}>🔥 Current Streak: <Text style={{ color: COLORS.accent, fontWeight: '700' }}>{streak}</Text> days</Text>
      </View>

      {/* Match Logger */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📊 Match Performance</Text>
        <View style={styles.inputRow}>
          <TextInput placeholder="Runs" placeholderTextColor={COLORS.sub} value={matchStats.runs} onChangeText={t => setMatchStats({ ...matchStats, runs: t })} style={styles.input}/>
          <TextInput placeholder="Balls" placeholderTextColor={COLORS.sub} value={matchStats.balls} onChangeText={t => setMatchStats({ ...matchStats, balls: t })} style={styles.input}/>
          <TextInput placeholder="Wkts" placeholderTextColor={COLORS.sub} value={matchStats.wickets} onChangeText={t => setMatchStats({ ...matchStats, wickets: t })} style={styles.input}/>
        </View>
        <View style={styles.inputRow}>
          <TextInput placeholder="Overs" placeholderTextColor={COLORS.sub} value={matchStats.overs} onChangeText={t => setMatchStats({ ...matchStats, overs: t })} style={styles.input}/>
          <TextInput placeholder="Eco" placeholderTextColor={COLORS.sub} value={matchStats.economy} onChangeText={t => setMatchStats({ ...matchStats, economy: t })} style={styles.input}/>
          <TextInput placeholder="Type" placeholderTextColor={COLORS.sub} value={matchStats.matchType} onChangeText={t => setMatchStats({ ...matchStats, matchType: t })} style={styles.input}/>
        </View>
        <TouchableOpacity onPress={addMatchLog} style={[styles.btn, { marginTop: 10 }]}><Text style={styles.btnTxt}>Save Match</Text></TouchableOpacity>
      </View>

      {/* Charts */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>📈 Weekly Activity</Text>
        <LineChart
          data={{ labels: weekLabels, datasets: [{ data: weekValues }] }}
          width={Dimensions.get('window').width - 50}
          height={180}
          yAxisSuffix="m"
          chartConfig={{
            backgroundGradientFrom: COLORS.surface,
            backgroundGradientTo: COLORS.surface,
            decimalPlaces: 1,
            color: (o = 1) => `rgba(34,197,94,${o})`,
            labelColor: () => COLORS.sub,
          }}
          bezier
          style={{ borderRadius: 12, marginVertical: 10 }}
        />
      </View>

      {/* Achievements */}
      {achievements.length > 0 && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>🏆 Achievements</Text>
          {achievements.map((a, i) => (
            <Text key={i} style={{ color: COLORS.accent, fontWeight: '700', marginVertical: 2 }}>• {a}</Text>
          ))}
        </View>
      )}

      {/* Logs */}
      <View style={styles.card}>
        <Text style={styles.sectionTitle}>🗓 Recent Logs</Text>
        {logs.slice(0, 6).map((l, i) => (
          <Text key={i} style={styles.logItem}>
            {l.date} • {l.type} • {l.mins}m • {typeof l.note === 'string' ? l.note : `${l.note.runs}r ${l.note.balls}b SR${l.note.strikeRate}`}
          </Text>
        ))}
      </View>

      {/* Placeholder for future CoachGPT */}
      <View style={[styles.card, { backgroundColor: '#10221f' }]}>
        <Text style={styles.sectionTitle}>🤖 CoachGPT (coming soon)</Text>
        <Text style={{ color: COLORS.sub }}>Ask anything — strategy, focus tips, fitness adjustments. AI integration slot ready.</Text>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  quoteBox: { padding: 20, borderRadius: 15, backgroundColor: COLORS.surface, marginBottom: 15 },
  title: { color: COLORS.primary, fontSize: 16, fontWeight: '700' },
  quote: { color: COLORS.text, marginTop: 10, fontSize: 15, fontStyle: 'italic' },
  card: { backgroundColor: COLORS.surface, padding: 18, borderRadius: 15, marginBottom: 15 },
  sectionTitle: { color: COLORS.primary, fontSize: 16, fontWeight: '700', marginBottom: 8 },
  timer: { color: COLORS.text, fontSize: 40, textAlign: 'center', marginVertical: 10, fontFamily: 'monospace' },
  row: { flexDirection: 'row', justifyContent: 'space-around', marginBottom: 10 },
  btn: { backgroundColor: COLORS.primary + '33', padding: 10, borderRadius: 8 },
  btnTxt: { color: COLORS.primary, fontWeight: '700' },
  inputRow: { flexDirection: 'row', justifyContent: 'space-between', gap: 8, marginVertical: 6 },
  input: { backgroundColor: '#112e2f', color: COLORS.text, borderRadius: 8, paddingHorizontal: 10, flex: 1 },
  typeBtn: { backgroundColor: '#123', marginRight: 10, padding: 8, borderRadius: 8 },
  typeSelected: { backgroundColor: COLORS.primary + '33' },
  logItem: { color: COLORS.sub, fontSize: 13, marginVertical: 2 },
});
