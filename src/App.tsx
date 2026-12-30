import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type FocusEvent } from "react";
import { Accordion, BoostDot, CompactNumber, FieldGrid, Help, HintLabel, NumberField, Section, Segmented, Select, Toggle, ToggleRow } from "./components/Fields";
import { segmentWidths } from "./lib/barSegments";
import { BOOST_BY_ID, BOOSTS, CHIP_HINTS, boostActive, boostChipsByRow, droneBoostId, type BoostChip } from "./lib/boosts";
import { bankFillMinutes } from "./lib/checkPanel";
import { fillSummary, fillTimers } from "./lib/fillTimers";
import { KEEGAN_DEFAULTS, KEEGAN_SAVE } from "./lib/exampleSave";
import { fmt } from "./lib/format";
import { bombBearSpawnMult, compute, effectiveLootbugSpawnRate, incomeAndSpend, SITE_DEFAULTS, type Inputs } from "./lib/gems";
import { checkAgainstGameRows } from "./lib/checkPanel";
import { detectedExportBuffSummary, encodeSettings, importSave, isSettingsCode, type ImportReport } from "./lib/save";
import { applyExportCorrections, chaosInRechargeAfterExportToggle, loadStored, saveStored } from "./lib/storage";

type NumKey = { [K in keyof Inputs]: Inputs[K] extends number ? K : never }[keyof Inputs];
type BoolKey = { [K in keyof Inputs]: Inputs[K] extends boolean ? K : never }[keyof Inputs];
type Badge = "Imported" | "Edited" | "Saved" | "";

const FREEBIE_KEYS: Array<keyof Inputs> = [
  "game_speed", "obelisk_level", "freebie_gems", "freebie_timer_sec", "jackpot_pct", "refresh_pct",
  "banked_freebies_cap", "stonks_pct", "stonks_mult", "super_stonks_pct", "super_stonks_mult",
  "ultra_stonks_pct", "ultra_stonks_mult", "stonks_all_mult", "soprano_level", "stonks_on",
];
const BOMB_KEYS: Array<keyof Inputs> = [
  "free_bomb_pct", "cherry3x_pct", "gem_recharge_s", "cherry_recharge_s", "battery_recharge_s",
  "d20_recharge_s", "d20_charges", "golden_gem_bomb", "veinmorph_bomb", "megabomb", "bomb_recharge_speed",
];
const LOOTBUG_KEYS: Array<keyof Inputs> = [
  "lootbug_spawn_rate", "lootbug_triple_pct", "lootbug_golden_pct", "lootbug_loot_mult", "lootbug_cost_reduction",
];
const ITEM_KEYS: Array<keyof Inputs> = ["items_per_chest", "worlds_unlocked", "fishing_unlocked"];
const DRONE_STAT_KEYS: Array<keyof Inputs> = [
  "elixir_suit", "frogger_suit", "fuel_duration_mult", "fuel_save_pct", "elixir_crit_chance", "elixir_crit_mult",
];
const LOOTFROG_KEYS: Array<keyof Inputs> = [
  "lootfrogs_unlocked", "lootfrog_loot_mult", "lootfrog_triple_pct", "lootfrog_10x_pct", "lootfrog_capacity",
  "lootfrog_golden_pct", "lootfrog_golden_mult", "lootfrog_big_pct", "lootfrog_big_mult",
  "lootfrog_massive_pct", "lootfrog_massive_mult", "black_hole_level",
];

function sameKeys(a: Inputs, b: Inputs, keys: Array<keyof Inputs>): boolean {
  return keys.every((k) => a[k] === b[k]);
}

function groupBadge(current: Inputs, baseline: Inputs | null, imported: boolean, keys: Array<keyof Inputs>): Badge {
  if (!baseline) return "";
  if (!sameKeys(current, baseline, keys)) return "Edited";
  return imported ? "Imported" : "Saved";
}

function elixirState(s: Inputs): "off" | "equipped" | "fueled" {
  if (s.elixir_fueled && s.elixir_on) return "fueled";
  if (s.elixir_on) return "equipped";
  return "off";
}

function froggerState(s: Inputs): "off" | "equipped" | "fueled" {
  if (s.frogger_fueled) return "fueled";
  if (s.frogger_on) return "equipped";
  return "off";
}

export default function App() {
  const stored = useMemo(() => loadStored(), []);
  const [inputs, setInputs] = useState<Inputs>(stored ? stored.inputs : SITE_DEFAULTS);
  const [baseline, setBaseline] = useState<Inputs | null>(stored ? stored.inputs : null);
  const [imported, setImported] = useState(false);
  const [paste, setPaste] = useState<string>("");
  const [rawSave, setRawSave] = useState<string>(stored?.rawSave ?? "");
  const [report, setReport] = useState<ImportReport | null>(
    stored?.report
      ? { inputs: stored.inputs, found: stored.report.found, missing: stored.report.missing, notes: stored.report.notes, version: stored.report.version }
      : null,
  );
  const [status, setStatus] = useState<string>(
    stored?.migrated
      ? "Older saved stats were recalculated, including Bomb Bear's lootbug spawn bonus. Import your ExportStats again if the totals look off."
      : stored
        ? "Showing the stats saved from your last visit."
        : "Paste your ExportStats JSON, upload a file, or load the example save.",
  );
  const [showAllRows, setShowAllRows] = useState(false);
  const [rewardsOpen, setRewardsOpen] = useState(() => {
    try { return window.localStorage.getItem("iom-gems-calculator:buy-rewards-open") === "1"; } catch { return false; }
  });
  const [tab, setTab] = useState<string>(() => {
    try {
      const stored = window.localStorage.getItem("iom-gems-calculator:tab");
      return stored === null ? "settings" : stored;
    } catch { return "settings"; }
  });
  const chooseTab = (id: string) => {
    setTab((current) => {
      const next = current === id ? "" : id;
      try { window.localStorage.setItem("iom-gems-calculator:tab", next); } catch { /* storage unavailable */ }
      return next;
    });
  };
  const [debugOpen, setDebugOpen] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLTextAreaElement>(null);
  const [copyStatus, setCopyStatus] = useState<string>("");
  const settingsCode = useMemo(() => encodeSettings(inputs), [inputs]);
  const exportBuffSummary = useMemo(() => detectedExportBuffSummary(inputs), [inputs]);
  const checkRows = useMemo(() => checkAgainstGameRows(inputs), [inputs]);

  useEffect(() => {
    saveStored(inputs, report?.version, report ? { found: report.found, missing: report.missing, notes: report.notes, version: report.version } : null, rawSave);
  }, [inputs, report, rawSave]);

  const result = useMemo(() => compute(inputs), [inputs]);
  const boostChips = useMemo(() => boostChipsByRow(inputs), [inputs]);
  const fills = useMemo(() => fillTimers(inputs), [inputs]);
  const setNum = (k: NumKey) => (v: number) => setInputs((s) => ({ ...s, [k]: v }));
  const setBool = (k: BoolKey) => (v: boolean) => setInputs((s) => ({ ...s, [k]: v }));
  const setExportBuff = (k: "export_10x_buff" | "export_ice_cream_buff" | "export_chaos_temp_buff" | "export_blue_cow_buff" | "export_lantern_buff") => (v: boolean) => {
    setInputs((s) => {
      const next = applyExportCorrections({ ...s, [k]: v });
      return k === "export_chaos_temp_buff" ? { ...next, chaos_in_recharge: chaosInRechargeAfterExportToggle(next) } : next;
    });
  };

  const applyText = (text: string) => {
    const rep = importSave(text, inputs);
    if (rep.error) { setStatus(rep.error); setReport(null); return; }
    setInputs(rep.inputs);
    setBaseline(rep.inputs);
    if (isSettingsCode(text)) {
      setReport(null);
      setImported(false);
      setStatus("Settings code restored, including your manual inputs and toggles.");
      return;
    }
    setRawSave(text);
    setReport(rep);
    setImported(true);
    setTab("settings");
    try { window.localStorage.setItem("iom-gems-calculator:tab", "settings"); } catch { /* storage unavailable */ }
    setStatus("Imported" + (rep.version ? " game " + rep.version : "") + ". " + rep.found.length + " stats read. Check Your settings for anything the export does not include.");
  };

  const onFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files && e.target.files[0];
    if (!f) return;
    const reader = new FileReader();
    reader.onload = () => { const t = String(reader.result ?? ""); setPaste(t); applyText(t); };
    reader.readAsText(f);
    e.target.value = "";
  };

  const copySettings = async () => {
    try {
      if (!navigator.clipboard || !navigator.clipboard.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(settingsCode);
      setCopyStatus("Settings code copied.");
    } catch {
      let copied = false;
      try {
        const el = settingsRef.current;
        if (el) {
          el.focus();
          el.select();
          el.setSelectionRange(0, el.value.length);
          copied = typeof document.execCommand === "function" && document.execCommand("copy");
        }
      } catch { /* the user can copy the selected text manually */ }
      setCopyStatus(copied ? "Settings code copied." : "Automatic copying isn't available here. Copy the selected settings code manually.");
    }
  };

  const loadExample = () => {
    const report = importSave(KEEGAN_SAVE, KEEGAN_DEFAULTS);
    if (report.error) {
      setStatus(report.error);
      setReport(null);
      return;
    }
    setInputs(report.inputs);
    setBaseline(report.inputs);
    setReport(report);
    setImported(true);
    setRawSave(KEEGAN_SAVE);
    setTab("settings");
    try { window.localStorage.setItem("iom-gems-calculator:tab", "settings"); } catch { /* storage unavailable */ }
    setPaste(KEEGAN_SAVE);
    setStatus("Loaded MiningYeti's example save through the same import as a pasted export, with lootbug buys for 10× Bomb Recharge, Relic Chest, Archaeology, and Fishing Ticks, Polychrome recharge cards, Founder supply drops, and VIP 5.");
  };

  const resetDefaults = () => {
    setInputs(SITE_DEFAULTS);
    setBaseline(null);
    setReport(null);
    setImported(false);
    setPaste("");
    setRawSave("");
    setStatus("Reset to generic site defaults.");
  };

  const enabledBuys = result.buys.filter((buy) => inputs[buy.key]);
  const buysOn = enabledBuys.length;
  const buysNet = enabledBuys.reduce((sum, buy) => sum + buy.netPerHour, 0);
  const rewardsSummary = enabledBuys.length
    ? enabledBuys.map((buy) => buy.rewardText).join(" · ")
    : "no buys on";
  const total = result.total;
  const split = incomeAndSpend(result.sources, total);
  const visible = result.sources.filter((s) => showAllRows || Math.abs(s.perHour) > 0.005);
  const gains = visible.filter((s) => s.perHour >= 0).sort((a, b) => b.perHour - a.perHour);
  const costs = visible.filter((s) => s.perHour < 0).sort((a, b) => a.perHour - b.perHour);
  const maxAbs = Math.max(1, ...visible.map((s) => Math.abs(s.perHour)));

  const droneRows: Array<{
    key: string;
    label: string;
    mode: "tri" | "fuel";
    state: string;
    grade: number;
    help: string;
    onState: (v: string) => void;
    onGrade: (v: number) => void;
  }> = [
    {
      key: "elixir", label: "Elixir", mode: "tri", state: elixirState(inputs), grade: inputs.elixir_grade,
      help: "Equipped Elixir grants 10× bomb recharge. Fueled Elixir lasts longer and costs fuel.",
      onState: (v) => setInputs((s) => ({ ...s, elixir_on: v !== "off", elixir_fueled: v === "fueled" })),
      onGrade: setNum("elixir_grade"),
    },
    {
      key: "bear", label: "Bomb Bear", mode: "fuel", state: inputs.bomb_bear_fueled ? "fueled" : "off", grade: inputs.bear_grade,
      help: "Fuel cost only. The spawn bonus is already in your Lootbug spawn rate.",
      onState: (v) => setInputs((s) => ({ ...s, bomb_bear_fueled: v === "fueled", bear_on_fueled_cost: v === "fueled" })),
      onGrade: setNum("bear_grade"),
    },
    {
      key: "frogger", label: "Frogger", mode: "tri", state: froggerState(inputs), grade: inputs.frogger_grade,
      help: "Equipped without fuel fires 1 bomb per shot. Fueled Frogger fires 5 + grade bombs and can spawn Lootfrogs.",
      onState: (v) => setInputs((s) => ({ ...s, frogger_on: v !== "off", frogger_fueled: v === "fueled" })),
      onGrade: setNum("frogger_grade"),
    },
    { key: "starburst", label: "Starburst", mode: "fuel", state: inputs.starburst_fueled ? "fueled" : "off", grade: inputs.starburst_grade, help: "Fuel cost only.", onState: (v) => setBool("starburst_fueled")(v === "fueled"), onGrade: setNum("starburst_grade") },
    { key: "chain", label: "Chain Bomber", mode: "fuel", state: inputs.chain_fueled ? "fueled" : "off", grade: inputs.chain_grade, help: "Fuel cost only.", onState: (v) => setBool("chain_fueled")(v === "fueled"), onGrade: setNum("chain_grade") },
    { key: "void", label: "Void", mode: "fuel", state: inputs.void_fueled ? "fueled" : "off", grade: inputs.void_grade, help: "Fuel cost only.", onState: (v) => setBool("void_fueled")(v === "fueled"), onGrade: setNum("void_grade") },
    { key: "veinseeker", label: "Veinseeker", mode: "fuel", state: inputs.veinseeker_fueled ? "fueled" : "off", grade: inputs.veinseeker_grade, help: "Fuel cost only.", onState: (v) => setBool("veinseeker_fueled")(v === "fueled"), onGrade: setNum("veinseeker_grade") },
    { key: "angler", label: "Angler", mode: "fuel", state: inputs.angler_fueled ? "fueled" : "off", grade: inputs.angler_grade, help: "Fuel cost only.", onState: (v) => setBool("angler_fueled")(v === "fueled"), onGrade: setNum("angler_grade") },
    { key: "midas", label: "Midas", mode: "fuel", state: inputs.midas_fueled ? "fueled" : "off", grade: inputs.midas_grade, help: "Fuel cost only.", onState: (v) => setBool("midas_fueled")(v === "fueled"), onGrade: setNum("midas_grade") },
    { key: "prism", label: "Prism", mode: "fuel", state: inputs.prism_fueled ? "fueled" : "off", grade: inputs.prism_grade, help: "Fuel cost only.", onState: (v) => setBool("prism_fueled")(v === "fueled"), onGrade: setNum("prism_grade") },
  ];

  return (
    <div className="page">
      <header className="hero">
        <p className="eyebrow">Idle Obelisk Miner</p>
        <h1>Gems per hour</h1>
        <p className="summary">Paste ExportStats, then read gems per hour. Math follows ObeliskFarm.</p>
      </header>

      <Section heading="Import save">
        <textarea
          className="paste"
          value={paste}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setPaste(e.target.value)}
          placeholder="Paste ExportStats JSON or a settings code"
          spellCheck={false}
          aria-label="Save JSON or settings code"
        />
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={() => applyText(paste)} disabled={paste.trim() === ""}>Import</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Upload file</button>
          <button type="button" className="btn" onClick={loadExample}>Load example (MiningYeti&apos;s save)</button>
          <button type="button" className="btn quiet" onClick={resetDefaults}>Reset</button>
          <input ref={fileRef} type="file" accept=".json,.txt,application/json,text/plain" onChange={onFile} hidden />
        </div>
        <p className="caption import-note">Temporary buffs active when you exported (10x Bomb Recharge, Ice Cream, short Chaos Totem, Blue Cow, Lootbug Lantern) are detected automatically and removed from your stats.</p>
        {exportBuffSummary ? <p className="status import-detected">{exportBuffSummary}</p> : null}
        <p className="status">{status}</p>
        {report && report.missing.length > 0 ? (
          <div className="callout warning">
            <strong>Not in the export, so check Your settings</strong>
            <p className="caption">Lootbug gem buffs you buy are not in the save. Import leaves those toggles as they were. Relic, Archaeology, and Fishing buys change the total a lot.</p>
          </div>
        ) : null}
      </Section>

      <div className="mobile-total" aria-live="polite">
        <strong>{fmt(total, 1)} gems/h</strong>
        <span>
          <span className="income">{fmt(split.incomeShown, 1)} income</span>
          {" − "}
          <span className="spend">{fmt(split.spendShown, 1)} spent</span>
          {" = "}
          {fmt(split.totalShown, 1)} net /h
        </span>
      </div>

      <div className="workspace">
      <section className="results-panel">
        <div className="headline">
          <div>
            <div className="headline-value">{fmt(total, 1)}</div>
            <div className="headline-label">gems / hour</div>
          </div>
          <div>
            <div className="headline-value secondary">{fmt(total * 24, 0)}</div>
            <div className="headline-label">gems / day</div>
          </div>
          <p className="headline-split">
            <span className="income">{fmt(split.incomeShown, 1)} income</span>
            <span>−</span>
            <span className="spend">{fmt(split.spendShown, 1)} spent</span>
            <span>=</span>
            <span>{fmt(split.totalShown, 1)} net /h</span>
            <Help text={"Includes: every positive row, including Lootbugs, minus Lootbug buys and drone fuel.\nNot included: nothing outside the rows. The result equals gems/hour."} />
          </p>
        </div>
        <div className="boost-legend" aria-label="Boost source colors">
          {BOOSTS.filter((boost) => boost.id !== "cards" && boost.id !== "chaos" && (["elixir", "bear", "lootbug10x", "lootbugChests", "founder", "frogger"].includes(boost.id) || boostActive(inputs, boost.id))).map((boost) => (
            <span className="boost-legend-item" key={boost.id}>
              <BoostDot color={boost.color} label={boost.label} />
              {boost.label}
            </span>
          ))}
          {inputs.founder_supply_drop_on && inputs.lobster_jackpot_on ? (
            <span className="boost-legend-item"><BoostDot color="#96a85a" label="Buttery Lobster" />Buttery Lobster</span>
          ) : null}
          <span className="boost-legend-item"><BoostDot color="#7dd3c7" label="Base" />Base</span>
          <span className="boost-legend-item"><BoostDot color="#9aabbc" label="Base buys" />Base buys</span>
        </div>
        <p className="caption boost-note">Chips split each row between the things that boost it and add up to the row.</p>
        <div className="breakdown">
          {gains.map((s) => (
            <div className="src-row" key={s.key}>
              <div className="src-name"><HintLabel text={ROW_HINTS[s.key] ?? s.label}>{s.label}</HintLabel></div>
              <div className="src-nums">
                <span>{fmt(s.perHour, 1)}/h</span>
                <span>{fmt(s.perHour * 24, 0)}/d</span>
              </div>
              <BoostChips chips={boostChips[s.key]} />
              <SourceBar perHour={s.perHour} maxAbs={maxAbs} chips={boostChips[s.key]} />
            </div>
          ))}
          {costs.length > 0 ? <div className="cost-label">Costs</div> : null}
          {costs.map((s) => (
            <div className="src-row cost" key={s.key}>
              <div className="src-name"><HintLabel text={ROW_HINTS[s.key] ?? s.label}>{s.label}</HintLabel></div>
              <div className="src-nums">
                <span>{fmt(s.perHour, 1)}/h</span>
                <span>{fmt(s.perHour * 24, 0)}/d</span>
              </div>
              <BoostChips chips={boostChips[s.key]} />
              <SourceBar perHour={s.perHour} maxAbs={maxAbs} chips={boostChips[s.key]} negative />
            </div>
          ))}
        </div>
        <button type="button" className="btn quiet tiny" onClick={() => setShowAllRows((v) => !v)}>
          {showAllRows ? "Hide zero rows" : "Show all sources"}
        </button>
      </section>

      <div className="tab-area">
        <div className="tab-bar" role="tablist" aria-label="Calculator panels">
          {TABS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="tab"
              aria-selected={tab === item.id}
              className={"tab" + (tab === item.id ? " on" : "")}
              onClick={() => chooseTab(item.id)}
            >
              {item.label}
            </button>
          ))}
        </div>
        {tab === "fill" ? (
      <section className="tab-panel">
        <h2>When things fill up</h2>
        <p className="caption">{fillSummary(fills)}</p>
        <div className="acc-body tab-body">
          <dl className="fill-list">
            {fills.map((row) => (
              <div className="fill-block" key={row.key}>
                <div className="fill-row">
                  <dt>
                    {row.label}
                    <Help text={row.hint} />
                  </dt>
                  <dd>
                    <span className="fill-time">{row.value}</span>
                    <span className="fill-detail">{row.detail}</span>
                  </dd>
                </div>
                {row.children ? (
                  <div className="fill-children">
                    {row.children.map((child) => (
                      <div className="fill-child" key={child.label}>
                        <span>{child.label}</span>
                        <span>{child.value}</span>
                      </div>
                    ))}
                  </div>
                ) : null}
              </div>
            ))}
          </dl>
        </div>
      </section>
        ) : null}
        {tab === "check" ? (
      <section className="tab-panel check-panel">
        <h2>Check against your game</h2>
        <div className="acc-body tab-body">
          <dl className="check-list compact-check">
            {checkRows.map((row) => (
              <div className="check-row" key={row.label}>
                <dt>{row.label}</dt>
                <dd>{row.value}</dd>
              </div>
            ))}
          </dl>
          <p className="caption">
            <button type="button" className="debug-link" onClick={() => chooseTab("imported")}>Full imported stats</button>
          </p>
        </div>
      </section>
        ) : null}
        {tab === "drones" ? (
      <section className="tab-panel">
        <h2>Drones</h2>
        <p className="caption">{droneRows.filter((d) => d.state !== "off").map((d) => d.label + (d.state === "equipped" ? " equipped" : " fueled")).join(", ") || "none running"}</p>
        <div className="drone-list compact">
          {droneRows.map((d) => (
            <div
              className={"drone-row compact" + (droneBoostId(d.key) ? " boosted" : "")}
              key={d.key}
              style={droneBoostId(d.key) ? { borderLeftColor: BOOST_BY_ID[droneBoostId(d.key)!].color } : undefined}
            >
              <div className="drone-name">
                {droneBoostId(d.key) ? <BoostDot color={BOOST_BY_ID[droneBoostId(d.key)!].color} label={d.label} /> : null}
                {d.label}
                <Help text={d.help} />
              </div>
              <Segmented
                label={d.label}
                value={d.state}
                onChange={d.onState}
                options={d.mode === "tri"
                  ? [{ value: "off", label: "Off" }, { value: "equipped", label: "Eq" }, { value: "fueled", label: "Fuel" }]
                  : [{ value: "off", label: "Off" }, { value: "fueled", label: "On" }]}
              />
              <label className="grade">
                <span>G</span>
                <input
                  type="text"
                  inputMode="decimal"
                  aria-label={d.label + " fuel grade"}
                  value={String(d.grade)}
                  onChange={(e) => {
                    const n = Number(e.target.value.replace(",", "."));
                    if (e.target.value.trim() !== "" && Number.isFinite(n)) d.onGrade(n);
                  }}
                />
              </label>
            </div>
          ))}
        </div>
      </section>
        ) : null}
        {tab === "settings" ? (
      <section className="tab-panel">
        <h2>Settings</h2>
        <p className="caption">{settingsSummary(inputs)}</p>
        <div className="acc-body tab-body">
        <p className="caption">These are not in the export, or they are play choices. Set them yourself.</p>
        <div className="toggle-stack">
          <Toggle label="Founder supply drop" value={inputs.founder_supply_drop_on} onChange={setBool("founder_supply_drop_on")} hint="Turn off if you cannot collect supply drops while offline. This also removes the Buttery Lobster jackpot." boostColor={BOOST_BY_ID.founder.color} boostLabel="Founder supply drop" />
          <Toggle
            label="Buttery Lobster jackpot (from supply drops)"
            value={inputs.lobster_jackpot_on}
            onChange={setBool("lobster_jackpot_on")}
            disabled={!inputs.founder_supply_drop_on}
            nested
            hint="1/1500 supply-drop jackpot fills the freebie bank. Unavailable while supply drops are off."
          />
          <div className="founder-vip">
            <CompactNumber label="VIP level" value={inputs.vip_level} onChange={setNum("vip_level")} disabled={!inputs.founder_supply_drop_on} hint="1–12. Not in the export. Used by supply drops." />
          </div>
        </div>
        <ToggleRow>
          <Toggle label="W3 floor debuff" value={inputs.w3_debuff} onChange={setBool("w3_debuff")} hint="−30% game speed on some World 3 floors." />
          <Toggle label="Skill shards" value={inputs.skill_shards_on} onChange={setBool("skill_shards_on")} hint="Counts skill shards at 12.5 gems each." />
          <Toggle label="Include lootbugs" value={inputs.lootbug_on} onChange={setBool("lootbug_on")} boostColor={BOOST_BY_ID.lootbugChests.color} boostLabel="Lootbug chests" />
          <Toggle label="Charge Magnets" value={inputs.charge_magnets_on} onChange={setBool("charge_magnets_on")} hint="Turn off to leave Charge Magnet gems from item chests out of the total." />
          <Toggle label="Count Founder Bomb" value={inputs.founder_bomb} onChange={setBool("founder_bomb")} />
        </ToggleRow>
        <div className="settings-groups">
          <div className="settings-group bombs-group">
            <h3>Bombs</h3>
            <label className="cycle-row">
              <span className="compact-label">Bomb cycle</span>
              <select className="cycle-select" value={inputs.bomb_cycle} onChange={(e) => setInputs((s) => ({ ...s, bomb_cycle: e.target.value }))}>
                <option value="early">Early: Cherry → Battery → D20 → Gem</option>
                <option value="late">Late: Cherry → Gem → Battery → D20</option>
              </select>
            </label>
            <CompactNumber label="Gem chance %" value={inputs.gem_bomb_pct} onChange={setNum("gem_bomb_pct")} hint="Not in the export. Base 3%." />
            <CompactNumber label="D20 refill %" value={inputs.d20_refill_pct} onChange={setNum("d20_refill_pct")} hint="Not in the export. Base 5%." />
            <div className="boost-stack">
              <Toggle
                label="Chaos Totem always running"
                value={inputs.chaos_100}
                onChange={setBool("chaos_100")}
                hint="Chaos Totem is treated as always running and is included in Gem Bombs Base. Turn this off to remove Chaos from bomb recharge."
                boostColor={BOOST_BY_ID.chaos.color}
                boostLabel="Chaos Totem"
              />
              <div className="boost-inline">
                <BoostDot color={BOOST_BY_ID.cards.color} label="Recharge cards" />
                <span>Recharge cards</span>
              </div>
            </div>
            <div className="card-picks">
              {([["gem_card", "Gem"], ["cherry_card", "Cherry"], ["battery_card", "Battery"], ["d20_card", "D20"]] as Array<[NumKey, string]>).map(([k, label]) => (
                <label key={k} className="card-pick">
                  <span>{label}</span>
                  <select value={String(inputs[k])} onChange={(e) => setInputs((s) => ({ ...s, [k]: Number(e.target.value) }))}>
                    <option value="0">None</option>
                    <option value="1">Standard</option>
                    <option value="2">Gilded</option>
                    <option value="3">Polychrome</option>
                  </select>
                </label>
              ))}
            </div>
          </div>
        </div>
        <Accordion title="Overrides" summary="Caught lootbugs, other gems, Lootfrog override">
          <div className="settings-group tight">
            <CompactNumber label="Caught lootbugs/hr" value={inputs.lootbug_caught_ph ?? 0} onChange={setNum("lootbug_caught_ph")} hint="0 uses the calculated catch rate." />
            <CompactNumber label="Other gems/hr" value={inputs.extra_gems_ph} onChange={setNum("extra_gems_ph")} />
            <CompactNumber label="Lootfrog override" value={inputs.lootfrog_gems_ph} onChange={setNum("lootfrog_gems_ph")} hint="0 uses the calculated Lootfrog value. Does not replace Frogger bombs or fuel." />
          </div>
        </Accordion>
        </div>
      </section>
        ) : null}
        {tab === "buys" ? (
      <section className="tab-panel">
        <h2>Lootbug buys</h2>
        <p className="caption">{buysOn} on · net {buysNet >= 0 ? "+" : "−"}{fmt(Math.abs(buysNet), 1)}/h</p>
        <div className="acc-body tab-body">
        <p className="caption">Gem return is the extra gems from turning the buy on, before its cost. Golden lootbugs already grant the buff for free.</p>
        <details
          className="buy-rewards"
          open={rewardsOpen}
          onToggle={(event) => {
            const open = event.currentTarget.open;
            setRewardsOpen(open);
            try { window.localStorage.setItem("iom-gems-calculator:buy-rewards-open", open ? "1" : "0"); } catch { /* storage unavailable */ }
          }}
        >
          <summary>
            <span className="acc-title">Rewards per hour</span>
            <span className="acc-summary">{rewardsSummary}</span>
            <Help text={"Includes: item chests, relic chests, archaeology time, fishing ticks, and 10x procs or minutes from the buys that are on, using the current shop weights, buy rate, and loot multiplier.\nNot included: gem cost, golden free rolls already counted in the hourly rates, and buys that are off."} />
          </summary>
          <dl className="fill-list">
            {enabledBuys.length === 0 ? <p className="caption">Turn a buy on to see what it gives per hour.</p> : null}
            {enabledBuys.map((buy) => (
              <div className="fill-row" key={buy.key}>
                <dt>{buy.label}</dt>
                <dd><span className="fill-time">{buy.rewardText}</span></dd>
              </div>
            ))}
          </dl>
        </details>
        <div className="buy-list">
          {result.buys.map((buy) => (
            <div className="buy-row" key={buy.key}>
              <div className="buy-toggle">
                <Toggle
                  label={buy.label}
                  value={Boolean(inputs[buy.key])}
                  onChange={setBool(buy.key)}
                  hint={buy.gemValued
                    ? "Shows buys, cost, return, and net per hour even while the buy is off."
                    : "Pays in non-gem resources. No gem return; only the gem cost is subtracted while this buy is on."}
                  boostColor={buy.key === "lootbug_buy_10x" ? BOOST_BY_ID.lootbug10x.color : buy.key === "lootbug_buy_chests" ? BOOST_BY_ID.lootbugChests.color : undefined}
                  boostLabel={buy.key === "lootbug_buy_10x" ? "Lootbug 10×" : buy.key === "lootbug_buy_chests" ? "Lootbug chests" : undefined}
                />
                {buy.gemValued ? null : <span className="buy-note">pays in non-gem resources</span>}
              </div>
              <span className="buy-stat">{fmt(buy.buysPerHour, 2)} buys/h</span>
              <span className="buy-stat">cost {fmt(buy.costPerHour, 1)}/h</span>
              <span className="buy-stat">{buy.gemValued ? `return ${fmt(buy.returnPerHour, 1)}/h` : "no gem return"}</span>
              {buy.gemValued ? (
                <span className={"buy-badge " + (buy.netPerHour >= 0 ? "worth" : "not-worth")}>
                  {buy.netPerHour >= 0 ? "Worth it: +" : "Not worth it: −"}{fmt(Math.abs(buy.netPerHour), 1)}/hr
                </span>
              ) : (
                <span className="buy-badge not-worth">Cost only: −{fmt(buy.costPerHour, 1)}/hr</span>
              )}
            </div>
          ))}
        </div>
        </div>
      </section>
        ) : null}
        {tab === "imported" ? (
      <section className="tab-panel" id="imported-stats">
        <h2>Imported stats</h2>
        <p className="caption">Auto-filled from the save. Collapsed by default, still editable.</p>
        <p className="caption">
          Bomb recharge {fmt(inputs.bomb_recharge_speed, 4)}×.
          Recharge seconds, game / real: Gem {fmt(inputs.gem_recharge_s, 2)} / {fmt(inputs.gem_recharge_s / Math.max(0.0001, inputs.game_speed), 2)}s,
          Cherry {fmt(inputs.cherry_recharge_s, 2)} / {fmt(inputs.cherry_recharge_s / Math.max(0.0001, inputs.game_speed), 2)}s,
          Battery {fmt(inputs.battery_recharge_s, 2)} / {fmt(inputs.battery_recharge_s / Math.max(0.0001, inputs.game_speed), 2)}s,
          D20 {fmt(inputs.d20_recharge_s, 2)} / {fmt(inputs.d20_recharge_s / Math.max(0.0001, inputs.game_speed), 2)}s.
          Freebie cooldown {fmt(inputs.freebie_timer_sec / Math.max(0.0001, inputs.game_speed), 1)}s real,
          {fmt(result.info.freebiesPerHour, 1)} freebies/h, bank fill {fmt(bankFillMinutes(inputs), 1)} min.
          Lootbugs caught {fmt(result.info.lootbugsPerHour, 1)}/h.
        </p>
        <Accordion title="Freebies" summary={`${fmt(inputs.freebie_gems, 0)} gems · ${fmt(inputs.freebie_timer_sec, 0)}s timer · ${fmt(inputs.jackpot_pct, 0)}% jackpot`} badge={groupBadge(inputs, baseline, imported, FREEBIE_KEYS)}>
          <FieldGrid>
            <NumberField label="Game speed (×)" value={inputs.game_speed} onChange={setNum("game_speed")} />
            <NumberField label="Obelisk level" value={inputs.obelisk_level} onChange={setNum("obelisk_level")} />
            <NumberField label="Freebie gems" value={inputs.freebie_gems} onChange={setNum("freebie_gems")} />
            <NumberField label="Freebie cooldown (s)" value={inputs.freebie_timer_sec} onChange={setNum("freebie_timer_sec")} hint="Before game speed." />
            <NumberField label="Jackpot (%)" value={inputs.jackpot_pct} onChange={setNum("jackpot_pct")} />
            <NumberField label="Instant refresh (%)" value={inputs.refresh_pct} onChange={setNum("refresh_pct")} />
            <NumberField label="Banked freebie cap" value={inputs.banked_freebies_cap} onChange={setNum("banked_freebies_cap")} />
            <NumberField label="Stonks chance (%)" value={inputs.stonks_pct} onChange={setNum("stonks_pct")} />
            <NumberField label="Stonks multiplier" value={inputs.stonks_mult} onChange={setNum("stonks_mult")} />
            <NumberField label="Super Stonks (%)" value={inputs.super_stonks_pct} onChange={setNum("super_stonks_pct")} />
            <NumberField label="Super Stonks mult" value={inputs.super_stonks_mult} onChange={setNum("super_stonks_mult")} />
            <NumberField label="Ultra Stonks (%)" value={inputs.ultra_stonks_pct} onChange={setNum("ultra_stonks_pct")} />
            <NumberField label="Ultra Stonks mult" value={inputs.ultra_stonks_mult} onChange={setNum("ultra_stonks_mult")} />
            <NumberField label="All Stonks mult" value={inputs.stonks_all_mult} onChange={setNum("stonks_all_mult")} />
            <NumberField label="Skill shard chance (%)" value={inputs.skill_shard_pct} onChange={setNum("skill_shard_pct")} hint="Not in the export. Site default 12%." />
            <Select label="Statue of Soprano" value={String(inputs.soprano_level)} onChange={(v: string) => setInputs((s) => ({ ...s, soprano_level: Number(v) }))}
              options={[{ value: "0", label: "Not built" }, { value: "1", label: "Normal" }, { value: "2", label: "Gilded" }, { value: "3", label: "Platinized" }]} />
          </FieldGrid>
          <ToggleRow>
            <Toggle label="Stonks unlocked" value={inputs.stonks_on} onChange={setBool("stonks_on")} />
          </ToggleRow>
        </Accordion>
        <Accordion title="Bombs" summary={`Gem ${fmt(inputs.gem_recharge_s, 1)}s · free ${fmt(inputs.free_bomb_pct, 0)}% · D20 ${fmt(inputs.d20_charges, 0)}`} badge={groupBadge(inputs, baseline, imported, BOMB_KEYS)}>
          <FieldGrid>
            <NumberField label="Free bomb (%)" value={inputs.free_bomb_pct} onChange={setNum("free_bomb_pct")} />
            <NumberField label="Cherry 3× (%)" value={inputs.cherry3x_pct} onChange={setNum("cherry3x_pct")} />
            <NumberField label="D20 charges distributed" value={inputs.d20_charges} onChange={setNum("d20_charges")} hint="Imported as 20 + workshop D20 upgrade. Edit to override." />
          </FieldGrid>
          <ToggleRow>
            <Toggle label="Golden Gem Bomb" value={inputs.golden_gem_bomb} onChange={setBool("golden_gem_bomb")} hint="Gem chance ×1.25." />
            <Toggle label="Veinmorph" value={inputs.veinmorph_bomb} onChange={setBool("veinmorph_bomb")} />
            <Toggle label="Megabomb" value={inputs.megabomb} onChange={setBool("megabomb")} />
          </ToggleRow>
        </Accordion>
        <Accordion title="Lootbugs" summary={`base spawn ${fmt(inputs.lootbug_spawn_rate, 2)}× · effective ${fmt(effectiveLootbugSpawnRate(inputs), 2)}× · triple ${fmt(inputs.lootbug_triple_pct, 0)}%`} badge={groupBadge(inputs, baseline, imported, LOOTBUG_KEYS)}>
          <FieldGrid>
            <NumberField label="Spawn rate without Bomb Bear (×)" value={inputs.lootbug_spawn_rate} onChange={setNum("lootbug_spawn_rate")} hint="Base rate with Bomb Bear removed. A fueled Bear multiplies it by 1 + (30 + 3 × grade) / 100." />
            <NumberField label="Triple (%)" value={inputs.lootbug_triple_pct} onChange={setNum("lootbug_triple_pct")} />
            <NumberField label="Golden (%)" value={inputs.lootbug_golden_pct} onChange={setNum("lootbug_golden_pct")} />
            <NumberField label="Loot multiplier" value={inputs.lootbug_loot_mult} onChange={setNum("lootbug_loot_mult")} />
            <NumberField label="Gem cost reduction" value={inputs.lootbug_cost_reduction} onChange={setNum("lootbug_cost_reduction")} />
          </FieldGrid>
          <p className="caption">
            Effective spawn {fmt(effectiveLootbugSpawnRate(inputs), 2)}×
            {inputs.bomb_bear_fueled ? ` with Bomb Bear grade ${fmt(inputs.bear_grade, 0)} (${fmt(bombBearSpawnMult(inputs.bear_grade), 2)}×)` : " with Bomb Bear off"}.
            Caught lootbugs / hour overrides this rate.
            Lootbug 10× adds +{fmt(result.info.lb10xEv, 1)} to Gem Bombs; lootbug chests add +{fmt(result.info.lbChestEv, 1)} to Charge Magnets.
          </p>
        </Accordion>
        <Accordion title="Items & Chaos" summary={`${fmt(inputs.items_per_chest, 0)} items/chest · ${fmt(inputs.worlds_unlocked, 0)} worlds · Chaos ${fmt(result.info.chaosUptime * 100, 0)}%`} badge={groupBadge(inputs, baseline, imported, ITEM_KEYS)}>
          <div className="boost-inline">
            <BoostDot color={BOOST_BY_ID.chaos.color} label="Chaos Totem" />
            <span>Chaos Totem affects Gem Bombs. Uptime {fmt(result.info.chaosUptime * 100, 1)}%.</span>
          </div>
          <FieldGrid>
            <NumberField label="Items per chest" value={inputs.items_per_chest} onChange={setNum("items_per_chest")} />
            <NumberField label="Worlds unlocked" value={inputs.worlds_unlocked} onChange={setNum("worlds_unlocked")} />
          </FieldGrid>
          <ToggleRow>
            <Toggle label="Fishing unlocked" value={inputs.fishing_unlocked} onChange={setBool("fishing_unlocked")} hint="Elixir uses 10 buffs instead of 9." />
          </ToggleRow>
        </Accordion>
        <Accordion title="Drone stats" summary={`Elixir suit ${fmt(inputs.elixir_suit, 0)} · Frogger suit ${fmt(inputs.frogger_suit, 0)} · fuel ${fmt(inputs.fuel_duration_mult, 2)}×`} badge={groupBadge(inputs, baseline, imported, DRONE_STAT_KEYS)}>
          <FieldGrid>
            <NumberField label="Elixir suit" value={inputs.elixir_suit} onChange={setNum("elixir_suit")} />
            <NumberField label="Frogger suit" value={inputs.frogger_suit} onChange={setNum("frogger_suit")} hint="Autofire every 30s of game time, minus 1.5s per level." />
            <NumberField label="Fuel duration (×)" value={inputs.fuel_duration_mult} onChange={setNum("fuel_duration_mult")} />
            <NumberField label="Fuel save (%)" value={inputs.fuel_save_pct} onChange={setNum("fuel_save_pct")} />
            <NumberField label="Elixir crit chance" value={inputs.elixir_crit_chance} onChange={setNum("elixir_crit_chance")} />
            <NumberField label="Elixir crit mult" value={inputs.elixir_crit_mult} onChange={setNum("elixir_crit_mult")} />
          </FieldGrid>
        </Accordion>
        <Accordion title="Lootfrogs" summary={`${inputs.lootfrogs_unlocked ? "counted" : "locked"} · loot ${fmt(inputs.lootfrog_loot_mult, 2)}× · cap ${fmt(inputs.lootfrog_capacity, 0)}`} badge={groupBadge(inputs, baseline, imported, LOOTFROG_KEYS)}>
          <ToggleRow>
            <Toggle label="Count lootfrogs" value={inputs.lootfrogs_unlocked} onChange={setBool("lootfrogs_unlocked")} />
          </ToggleRow>
          <FieldGrid>
            <NumberField label="Loot multiplier" value={inputs.lootfrog_loot_mult} onChange={setNum("lootfrog_loot_mult")} />
            <NumberField label="Triple (%)" value={inputs.lootfrog_triple_pct} onChange={setNum("lootfrog_triple_pct")} />
            <NumberField label="10× (%)" value={inputs.lootfrog_10x_pct} onChange={setNum("lootfrog_10x_pct")} />
            <NumberField label="Capacity" value={inputs.lootfrog_capacity} onChange={setNum("lootfrog_capacity")} />
            <NumberField label="Golden (%)" value={inputs.lootfrog_golden_pct} onChange={setNum("lootfrog_golden_pct")} />
            <NumberField label="Golden mult" value={inputs.lootfrog_golden_mult} onChange={setNum("lootfrog_golden_mult")} />
            <NumberField label="Big (%)" value={inputs.lootfrog_big_pct} onChange={setNum("lootfrog_big_pct")} />
            <NumberField label="Big mult" value={inputs.lootfrog_big_mult} onChange={setNum("lootfrog_big_mult")} />
            <NumberField label="Massive (%)" value={inputs.lootfrog_massive_pct} onChange={setNum("lootfrog_massive_pct")} />
            <NumberField label="Massive mult" value={inputs.lootfrog_massive_mult} onChange={setNum("lootfrog_massive_mult")} />
          </FieldGrid>
          <p className="caption">
            Calculated Lootfrogs: {fmt(result.info.lootfrogCalculated, 1)} gems/h if you collect every one.
            {inputs.black_hole_level === 0 ? " This export has Black Hole 0, so Lootfrogs are not unlocked in game yet." : ""}
          </p>
        </Accordion>
      </section>
        ) : null}
        {tab === "details" ? (
      <section className="tab-panel">
        <h2>Details & import log</h2>
        <p className="caption">
          Chaos uptime {fmt(result.info.chaosUptime * 100, 1)}%. Chests/h {fmt(result.info.chests, 1)}. Lootbugs/h {fmt(result.info.lootbugsPerHour, 1)}.
          10× from Elixir {fmt(result.info.drone10x, 1)} min/h, from Lootbug {fmt(result.info.lb10xMin, 1)} min/h.
          Bomb types {result.info.totalBombTypes}. Gift EV {fmt(result.info.giftEv, 1)}.
          Freebie claims/h {fmt(result.info.freebiesPerHour, 1)}.
          Lootbug 10× adds +{fmt(result.info.lb10xEv, 1)} to Gem Bombs; lootbug chests add +{fmt(result.info.lbChestEv, 1)} to Charge Magnets.
        </p>
        {inputs.frogger_on || inputs.frogger_fueled ? (
          <p className="caption">
            Lootfrogs {fmt(result.info.lootfrogsPerHour, 2)} initial spawns/h. Frogger fires {fmt(result.info.froggerBombsPerHour, 0)} bombs/h.
            Frogger fuel {fmt(result.info.froggerFuel, 1)} gems/h.
          </p>
        ) : null}
        {report && report.missing.length > 0 ? (
          <div className="callout warning">
            <strong>Not in the export</strong>
            <ul>{report.missing.map((item) => <li key={item}>{item}</li>)}</ul>
          </div>
        ) : null}
        {report && report.notes.length > 0 ? <p className="caption">{report.notes.join(" ")}</p> : null}
        {report && report.found.length > 0 ? (
          <ul className="found-list">{report.found.map((item) => <li key={item}>{item}</li>)}</ul>
        ) : null}
        <div className="settings-block">
          <p className="caption">Inputs save in this browser automatically. Copy this code to restore everything later.</p>
          <label className="field-label" htmlFor="iom-settings-code">Settings code</label>
          <textarea
            id="iom-settings-code"
            ref={settingsRef}
            className="paste short"
            readOnly
            value={settingsCode}
            rows={3}
            onFocus={(e: FocusEvent<HTMLTextAreaElement>) => e.currentTarget.select()}
          />
          <div className="btn-row">
            <button type="button" className="btn" onClick={() => { void copySettings(); }}>Copy settings code</button>
            {copyStatus ? <span className="caption" role="status">{copyStatus}</span> : null}
          </div>
        </div>
      </section>
        ) : null}
      </div>
      </div>

      <footer className="footnote">
        Math comes from ObeliskFarm (arisboeuf.github.io/ObeliskFarm): the Gem EV, Bombs, Lootbug, Drone and Items modules, source as of Dec 12, 2026. Base bomb cooldowns and the drone suit index come from the Idle Obelisk Miner wiki. Save JSON keys follow the game's ExportStats format.
        {" "}Math ported from <a href="https://arisboeuf.github.io/ObeliskFarm/">ObeliskFarm</a> and the IOM wiki.
        {" "}
        <button type="button" className="debug-link" onClick={() => setDebugOpen((v) => !v)} aria-expanded={debugOpen}>
          Debug
        </button>
      </footer>
      {debugOpen ? (
        <section className="card debug-panel">
          <h2>Debug</h2>
          <p className="caption">Temporary export buffs are detected automatically. Use these switches only if the import guessed wrong.</p>
          <div className="settings-group tight">
            <CompactNumber label="Chaos obtain %" value={inputs.chaos_obtain_pct} onChange={setNum("chaos_obtain_pct")} />
            <CompactNumber label="Chaos duration min" value={inputs.chaos_duration_min} onChange={setNum("chaos_duration_min")} />
          </div>
          {inputs.bomb_recharge_export_speed > 0 || inputs.game_speed_export > 0 ? (
            <>
              <p className="caption">
                Exported bomb recharge speed {fmt(inputs.bomb_recharge_export_speed, 4)}×, effective {fmt(inputs.bomb_recharge_speed, 4)}×.
                Game speed {fmt(inputs.game_speed, 4)}×. Base lootbug spawn {fmt(inputs.lootbug_spawn_rate, 4)}×, effective {fmt(effectiveLootbugSpawnRate(inputs), 4)}×.
              </p>
              <p className="caption">
                Derived recharge: Gem {fmt(inputs.gem_recharge_s, 2)}s · Cherry {fmt(inputs.cherry_recharge_s, 2)}s · Battery {fmt(inputs.battery_recharge_s, 2)}s · D20 {fmt(inputs.d20_recharge_s, 2)}s.
              </p>
              <ul className="found-list">
                <li>10× Bomb Recharge: {fmt(inputs.export_uptime_10x, 2)}s left. {inputs.export_10x_buff ? "Divided bomb recharge speed by 10." : inputs.export_10x_detected ? "Detected, override off, no divide." : inputs.export_uptime_10x >= 3600 ? "Banked, treated as permanent, no divide." : "Inactive, no correction."}</li>
                <li>Ice Cream: {fmt(inputs.export_uptime_ice_cream, 2)}s left. {inputs.export_ice_cream_buff ? "Divided bomb recharge speed by 2.5." : inputs.export_ice_cream_detected ? "Detected, override off, no divide." : "Inactive, no correction."}</li>
                <li>Chaos Totem: {fmt(inputs.export_uptime_chaos, 2)}s left. {inputs.export_chaos_banked_detected ? (inputs.chaos_100 ? "Banked, Chaos 100% uptime on." : "Banked, Chaos 100% uptime overridden off.") : inputs.export_chaos_temp_buff ? "Temporary, divided bomb recharge speed by 2 and left Chaos 100% off." : inputs.export_chaos_temp_detected ? "Temporary Chaos detected, override off, no divide." : "Inactive, no correction."}</li>
                <li>Blue Cow: {fmt(inputs.export_uptime_blue_cow, 2)}s left. {inputs.export_blue_cow_buff ? "Temporary, divided game speed by 2." : inputs.export_blue_cow_detected ? "Temporary Blue Cow detected, override off, game speed kept." : inputs.export_uptime_blue_cow >= 3600 ? "Banked, kept game speed." : "Inactive, no correction."}</li>
                <li>Lootbug Lantern: {fmt(inputs.export_uptime_lantern, 2)}s left. {inputs.export_lantern_buff ? "Temporary, divided lootbug spawn rate by 3." : inputs.export_lantern_detected ? "Temporary lantern detected, override off, spawn rate kept." : inputs.export_uptime_lantern >= 3600 ? "Banked, kept lootbug spawn rate." : "Inactive, no correction."}</li>
                <li>Charge Magnet: {fmt(inputs.export_uptime_charge_magnet, 2)}s left. No import correction.</li>
              </ul>
              <ToggleRow>
                <Toggle label="10x Bomb Recharge buff active in this export" value={inputs.export_10x_buff} onChange={setExportBuff("export_10x_buff")} hint="Divides the exported bomb recharge speed by 10." />
                <Toggle label="Ice Cream active in this export" value={inputs.export_ice_cream_buff} onChange={setExportBuff("export_ice_cream_buff")} hint="Divides the exported bomb recharge speed by 2.5." />
                <Toggle label="Temporary Chaos Totem in this export" value={inputs.export_chaos_temp_buff} onChange={setExportBuff("export_chaos_temp_buff")} hint="Divides the exported bomb recharge speed by 2." />
                <Toggle label="Temporary Blue Cow in this export" value={inputs.export_blue_cow_buff} onChange={setExportBuff("export_blue_cow_buff")} hint="Divides the exported game speed by 2." />
                <Toggle label="Temporary Lootbug Lantern in this export" value={inputs.export_lantern_buff} onChange={setExportBuff("export_lantern_buff")} hint="Divides the exported lootbug spawn rate by 3." />
              </ToggleRow>
            </>
          ) : (
            <p className="caption">Import a save to detect export buffs and show derived recharge seconds.</p>
          )}
        </section>
      ) : null}
    </div>
  );
}

const TABS = [
  { id: "settings", label: "Settings" },
  { id: "drones", label: "Drones" },
  { id: "buys", label: "Lootbug buys" },
  { id: "fill", label: "Fill-up timers" },
  { id: "check", label: "Check vs game" },
  { id: "imported", label: "Imported" },
  { id: "details", label: "Details" },
];

function settingsSummary(s: Inputs): string {
  const on: string[] = [];
  if (s.founder_supply_drop_on) on.push("Supply drops");
  if (s.lootbug_on) on.push("Lootbugs");
  if (s.charge_magnets_on) on.push("Charge Magnets");
  if (s.skill_shards_on) on.push("Skill shards");
  if (s.chaos_100) on.push("Chaos");
  if (s.w3_debuff) on.push("W3 debuff");
  const cards = [s.gem_card, s.cherry_card, s.battery_card, s.d20_card];
  const cardText = cards.every((card) => card === cards[0])
    ? (cards[0] === 0 ? "cards none" : cards[0] === 3 ? "cards Polychrome" : cards[0] === 2 ? "cards Gilded" : "cards Standard")
    : "cards mixed";
  return `${on.join(", ") || "no toggles on"} · VIP ${s.vip_level} · ${cardText}`;
}

const ROW_HINTS: Record<string, string> = {
  freebie: "Includes: freebie claim gems, jackpots, and instant refreshes.\nNot included: Stonks, skill shards, gifts.",
  stonks: "Includes: extra gems from Stonks procs on freebie claims.\nNot included: the base freebie gems.",
  shards: "Includes: skill shards from freebies, at 12.5 gems each.\nNot included: freebie gem rolls.",
  gifts: "Includes: gem value of Statue of Soprano gifts.\nNot included: freebie claims.",
  founder: "Includes: crate gems from Founder supply drops, plus the Buttery Lobster jackpot when that toggle is on.\nNot included: Charge Magnets from those crates.",
  bombs: "Includes: gem bomb hits and golden-lootbug cherry charges.\nNot included: Frogger bombs, Charge Magnets.",
  magnet: "Includes: Charge Magnet gems from item chests at 2.275% per item.\nNot included: the chest items themselves.",
  lootbug: "Includes: gems you get directly from lootbugs, including Bomb Bear's extra spawns.\nNot included: buy costs (Lootbug buys), golden cherry charges (Gem Bombs).",
  lootbug_buys: "Includes: spend on 10x, relic, archaeology, fishing, and chest buys.\nNot included: direct lootbug gems, golden lootbugs (free).",
  lootfrog: "Includes: gem value of Lootfrogs while Frogger is fueled.\nNot included: Frogger bombs and fuel.",
  frogger_bombs: "Includes: extra gem bombs fired by Frogger.\nNot included: Lootfrog gems and Frogger fuel.",
  fuel: "Includes: gem cost of fueled drones. Starburst lasts 140s + 7s per grade, Chain Bomber 220s + 11s, Veinseeker 160s + 8s.\nNot included: the gem gains those drones add.",
  extra: "Includes: manual gems per hour from Overrides.\nNot included: any calculated row.",
};

function SourceBar({
  perHour,
  maxAbs,
  chips,
  negative,
}: {
  perHour: number;
  maxAbs: number;
  chips?: BoostChip[];
  negative?: boolean;
}) {
  const width = `${(Math.abs(perHour) / maxAbs) * 100}%`;
  const parts = (chips ?? []).filter((chip) => Math.abs(chip.perHour) > 0.0001);
  const share = parts.reduce((sum, chip) => sum + Math.abs(chip.perHour), 0);
  const fillRef = useRef<HTMLDivElement>(null);
  const [barPx, setBarPx] = useState(0);
  useLayoutEffect(() => {
    const el = fillRef.current;
    if (!el) return;
    const update = () => setBarPx(el.getBoundingClientRect().width);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width, parts.length, share]);
  const widths = barPx > 0 ? segmentWidths(parts.map((chip) => chip.perHour), barPx) : null;
  return (
    <div className="src-bar">
      {parts.length > 0 && share > 0 ? (
        <div className="bar-fill stacked" ref={fillRef} style={{ width }}>
          {parts.map((chip, index) => (
            <div
              className="bar-seg"
              key={chip.id}
              style={{
                width: widths ? `${widths[index]}px` : `${(Math.abs(chip.perHour) / share) * 100}%`,
                background: chip.color,
              }}
            />
          ))}
        </div>
      ) : (
        <div className={"bar-fill" + (negative ? " neg" : "")} style={{ width }} />
      )}
    </div>
  );
}

function BoostChips({ chips }: { chips?: BoostChip[] }) {
  if (!chips || chips.length === 0) return null;
  return (
    <div className="src-chips">
      {chips.map((chip) => (
        <span className="boost-chip" key={chip.id} style={{ borderColor: chip.color, color: chip.color }}>
          {chip.id === "base" || chip.id === "other"
            ? `${chip.label} ${chip.perHour < 0 ? "−" : ""}${fmt(Math.abs(chip.perHour), 1)}/h`
            : `${chip.label} ${chip.perHour >= 0 ? "+" : "−"}${fmt(Math.abs(chip.perHour), 1)}/h`}
          <Help text={chip.hint ?? CHIP_HINTS[chip.id]} />
        </span>
      ))}
    </div>
  );
}
