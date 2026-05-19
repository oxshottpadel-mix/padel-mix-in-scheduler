
import React, { useMemo, useState } from "react";
import { createRoot } from "react-dom/client";
import { Download, Shuffle } from "lucide-react";
import "./style.css";

function shuffle(array, seed) {
  const arr = [...array];
  let s = seed;
  const rand = () => {
    s = (s * 9301 + 49297) % 233280;
    return s / 233280;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function label(p) {
  return p?.name?.trim() || `Player ${p?.number}`;
}

function makeSchedule(players, courts, rounds, minutes, seed) {
  const capacity = courts * 4;
  const sitCounts = Object.fromEntries(players.map(p => [p.number, 0]));
  const playCounts = Object.fromEntries(players.map(p => [p.number, 0]));
  const partnerCounts = {};
  const pairKey = (a, b) => [a.number, b.number].sort((x, y) => x - y).join("-");
  const schedule = [];

  for (let r = 1; r <= rounds; r++) {
    const shuffled = shuffle(players, seed + r * 101);
    const sitNeeded = Math.max(0, players.length - capacity);

    const sitPool = [...shuffled].sort((a, b) => {
      if (sitCounts[a.number] !== sitCounts[b.number]) {
        return sitCounts[a.number] - sitCounts[b.number];
      }
      return playCounts[b.number] - playCounts[a.number];
    });

    const sittingOut = sitPool.slice(0, sitNeeded);
    const sitSet = new Set(sittingOut.map(p => p.number));
    const active = shuffled.filter(p => !sitSet.has(p.number)).slice(0, capacity);

    sittingOut.forEach(p => sitCounts[p.number]++);
    active.forEach(p => playCounts[p.number]++);

    const courtsRound = [];
    const pool = [...active];

    for (let c = 1; c <= courts; c++) {
      const group = pool.splice(0, 4);
      if (group.length < 4) break;

      const options = [
        [[group[0], group[1]], [group[2], group[3]]],
        [[group[0], group[2]], [group[1], group[3]]],
        [[group[0], group[3]], [group[1], group[2]]],
      ];

      options.sort((a, b) => {
        const scoreA =
          (partnerCounts[pairKey(a[0][0], a[0][1])] || 0) +
          (partnerCounts[pairKey(a[1][0], a[1][1])] || 0);
        const scoreB =
          (partnerCounts[pairKey(b[0][0], b[0][1])] || 0) +
          (partnerCounts[pairKey(b[1][0], b[1][1])] || 0);
        return scoreA - scoreB;
      });

      const [team1, team2] = options[0];
      partnerCounts[pairKey(team1[0], team1[1])] =
        (partnerCounts[pairKey(team1[0], team1[1])] || 0) + 1;
      partnerCounts[pairKey(team2[0], team2[1])] =
        (partnerCounts[pairKey(team2[0], team2[1])] || 0) + 1;

      courtsRound.push({ court: c, team1, team2 });
    }

    schedule.push({
      round: r,
      time: `${(r - 1) * minutes}-${r * minutes}`,
      courts: courtsRound,
      sittingOut
    });
  }

  return schedule;
}

function App() {
  const [courts, setCourts] = useState(2);
  const [playerCount, setPlayerCount] = useState(10);
  const [rounds, setRounds] = useState(4);
  const [minutes, setMinutes] = useState(20);
  const [seed, setSeed] = useState(10);
  const [names, setNames] = useState(Array.from({ length: 10 }, () => ""));

  const players = Array.from({ length: playerCount }, (_, i) => ({
    number: i + 1,
    name: names[i] || ""
  }));

  const schedule = useMemo(
    () => makeSchedule(players, courts, rounds, minutes, seed),
    [players, courts, rounds, minutes, seed]
  );

  const updatePlayerCount = (count) => {
    const safe = Math.max(4, Math.min(64, Number(count) || 4));
    setPlayerCount(safe);
    setNames(prev => Array.from({ length: safe }, (_, i) => prev[i] || ""));
  };

  const exportCsv = () => {
    const rows = [["Round", "Time", "Court", "Team 1", "Team 2", "Sitting Out"]];
    schedule.forEach(round => {
      round.courts.forEach(court => {
        rows.push([
          round.round,
          round.time,
          court.court,
          `${label(court.team1[0])} & ${label(court.team1[1])}`,
          `${label(court.team2[0])} & ${label(court.team2[1])}`,
          round.sittingOut.map(label).join(", ")
        ]);
      });
    });

    const csv = rows
      .map(r => r.map(x => `"${String(x).replaceAll('"', '""')}"`).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "padel-schedule.csv";
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <main>
      <header>
        <h1>Padel Mix-In Scheduler</h1>
        <p>Choose courts, add players, and create balanced matches with sit-outs.</p>
      </header>

      <section className="controls">
        <label>Courts
          <select value={courts} onChange={e => setCourts(Number(e.target.value))}>
            {[1,2,3,4,5,6,7,8].map(n => <option key={n} value={n}>{n}</option>)}
          </select>
        </label>

        <label>Players
          <input type="number" inputMode="numeric" min="4" max="64" value={playerCount} onChange={e => updatePlayerCount(e.target.value)} />
        </label>

        <label>Rounds
          <input type="number" inputMode="numeric" min="1" max="20" value={rounds} onChange={e => setRounds(Number(e.target.value) || 1)} />
        </label>

        <label>Minutes
          <input type="number" inputMode="numeric" min="5" max="60" value={minutes} onChange={e => setMinutes(Number(e.target.value) || 20)} />
        </label>
      </section>

      <section className="actions">
        <button onClick={() => setSeed(seed + 1)}><Shuffle size={18} /> Reshuffle</button>
        <button className="primary" onClick={exportCsv}><Download size={18} /> Export CSV</button>
      </section>

      <section className="layout">
        <div className="panel">
          <h2>Players</h2>
          {players.map((p, i) => (
            <div className="player" key={p.number}>
              <span>#{p.number}</span>
              <input placeholder={`Player ${p.number}`} value={names[i] || ""} onChange={e => {
                const next = [...names];
                next[i] = e.target.value;
                setNames(next);
              }} />
            </div>
          ))}
        </div>

        <div>
          {playerCount < courts * 4 && <div className="warning">You need at least {courts * 4} players for {courts} court(s).</div>}

          {schedule.map(round => (
            <section className="round" key={round.round}>
              <div className="roundTitle">
                <h2>Round {round.round}</h2>
                <span>{round.time} mins</span>
              </div>

              <div className="courts">
                {round.courts.map(court => (
                  <div className="court" key={court.court}>
                    <h3>Court {court.court}</h3>
                    <div className="team"><small>Team 1</small>{label(court.team1[0])} & {label(court.team1[1])}</div>
                    <div className="vs">vs</div>
                    <div className="team"><small>Team 2</small>{label(court.team2[0])} & {label(court.team2[1])}</div>
                  </div>
                ))}
              </div>

              {round.sittingOut.length > 0 && (
                <div className="sitout"><strong>Sitting out:</strong> {round.sittingOut.map(label).join(", ")}</div>
              )}
            </section>
          ))}
        </div>
      </section>
    </main>
  );
}

createRoot(document.getElementById("root")).render(<App />);
