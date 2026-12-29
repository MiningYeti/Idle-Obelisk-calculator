import { useEffect, useMemo, useRef, useState, type ChangeEvent, type FocusEvent } from "react";
import { FieldGrid, NumberField, Section, Select, Toggle, ToggleRow } from "./components/Fields";
import { KEEGAN_DEFAULTS, KEEGAN_IMPORT, KEEGAN_SAVE } from "./lib/exampleSave";
import { fmt, fmtShort } from "./lib/format";
import { compute, DRONE_FUELS, SITE_DEFAULTS, type Inputs } from "./lib/gems";
import { encodeSettings, importSave, isSettingsCode, type ImportReport } from "./lib/save";
import { loadStored, saveStored } from "./lib/storage";

type NumKey = { [K in keyof Inputs]: Inputs[K] extends number ? K : never }[keyof Inputs];
type BoolKey = { [K in keyof Inputs]: Inputs[K] extends boolean ? K : never }[keyof Inputs];

export default function App() {
  const stored = useMemo(() => loadStored(), []);
  const [inputs, setInputs] = useState<Inputs>(stored ? stored.inputs : SITE_DEFAULTS);
  const [paste, setPaste] = useState<string>("");
  const [report, setReport] = useState<ImportReport | null>(
    stored?.report
      ? { inputs: stored.inputs, found: stored.report.found, missing: stored.report.missing, notes: stored.report.notes, version: stored.report.version }
      : null,
  );
  const [status, setStatus] = useState<string>(
    stored
      ? "Showing the stats saved from your last visit."
      : "Using generic site defaults. Paste your ExportStats JSON, upload a file, or load the example save.",
  );
  const fileRef = useRef<HTMLInputElement>(null);
  const settingsRef = useRef<HTMLTextAreaElement>(null);
  const [copyStatus, setCopyStatus] = useState<string>("");
  const settingsCode = useMemo(() => encodeSettings(inputs), [inputs]);

  useEffect(() => {
    saveStored(inputs, report?.version, report ? { found: report.found, missing: report.missing, notes: report.notes, version: report.version } : null);
  }, [inputs, report]);

  const result = useMemo(() => compute(inputs), [inputs]);

  const setNum = (k: NumKey) => (v: number) => setInputs((s) => ({ ...s, [k]: v }));
  const setBool = (k: BoolKey) => (v: boolean) => setInputs((s) => ({ ...s, [k]: v }));

  const applyText = (text: string) => {
    const rep = importSave(text, inputs);
    if (rep.error) { setStatus(rep.error); setReport(null); return; }
    setInputs(rep.inputs);
    if (isSettingsCode(text)) {
      setReport(null);
      setStatus("Settings code restored, including your manual inputs and toggles.");
      return;
    }
    setReport(rep);
    setStatus("Imported" + (rep.version ? " game " + rep.version : "") + ". " + rep.found.length + " stats read from the JSON. Review the fields below and adjust anything marked as not in the export.");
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
    setInputs(KEEGAN_DEFAULTS);
    setReport(KEEGAN_IMPORT);
    setPaste(KEEGAN_SAVE);
    setStatus("Loaded MiningYeti's example save from Dec 28, 2026 (game v2.2.66), with lootbug buys for 10× Bomb Recharge, Relic Chest, Archaeology, and Fishing Ticks.");
  };

  const resetDefaults = () => {
    setInputs(SITE_DEFAULTS);
    setReport(null);
    setPaste("");
    setStatus("Reset to generic site defaults.");
  };

  const total = result.total;
  const chartSources = result.sources.filter((s) => Math.abs(s.perHour) > 0.005);
  const maxAbs = Math.max(1, ...chartSources.map((s) => Math.abs(s.perHour)));

  return (
    <div className="page">
      <header className="hero">
        <p className="eyebrow">Idle Obelisk Miner</p>
        <h1>Gems per hour</h1>
        <p className="summary">
          Paste your ExportStats JSON to fill in your stats, then read gems per hour and per day for each source. The math follows the ObeliskFarm Gem EV calculator.
        </p>
      </header>

      <Section heading="Import your save JSON or restore settings" caption="Use the Export Stats to JSON button in the game's Stats menu (or the EXPORTSTATS code), then paste it here or upload the file. You can also paste a settings code saved from this calculator.">
        <textarea
          className="paste"
          value={paste}
          onChange={(e: ChangeEvent<HTMLTextAreaElement>) => setPaste(e.target.value)}
          placeholder="Paste your ExportStats JSON or a saved settings code here"
          spellCheck={false}
          aria-label="Save JSON or settings code"
        />
        <div className="btn-row">
          <button type="button" className="btn primary" onClick={() => applyText(paste)} disabled={paste.trim() === ""}>Import pasted JSON</button>
          <button type="button" className="btn" onClick={() => fileRef.current?.click()}>Upload JSON file</button>
          <button type="button" className="btn" onClick={loadExample}>Load example (MiningYeti&apos;s save)</button>
          <button type="button" className="btn quiet" onClick={resetDefaults}>Reset to site defaults</button>
          <input ref={fileRef} type="file" accept=".json,.txt,application/json,text/plain" onChange={onFile} hidden />
        </div>
        <p className="status">{status}</p>
        {report && report.missing.length > 0 ? (
          <div className="callout warning">
            <strong>Not in the export, so check these yourself</strong>
            <ul>
              {report.missing.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </div>
        ) : null}
        {report && report.notes.length > 0 ? <p className="caption">{report.notes.join(" ")}</p> : null}
        {report && report.found.length > 0 ? (
          <Section heading="Stats read from the JSON" collapsible defaultOpen={false}>
            <ul className="found-list">
              {report.found.map((item) => <li key={item}>{item}</li>)}
            </ul>
          </Section>
        ) : null}
        <div className="settings-block">
          <p className="caption">
            Inputs are saved in this browser automatically, including manual entries and toggles. Copy and keep this code as a backup, or paste it into the box above to restore everything.
          </p>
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
      </Section>

      <Section heading="Results" caption="Gem-equivalents, as on ObeliskFarm. Per day = per hour × 24.">
        <div className="metrics">
          <div className="metric"><div className="metric-value">{fmt(total, 1)}</div><div className="metric-label">Total gems / hour</div></div>
          <div className="metric"><div className="metric-value">{fmt(total * 24, 0)}</div><div className="metric-label">Total gems / day</div></div>
          <div className="metric"><div className="metric-value">{fmt(result.info.freebiesPerHour, 1)}</div><div className="metric-label">Freebie claims / hour</div></div>
          <div className="metric"><div className="metric-value">{fmt(result.info.total10x, 1)}</div><div className="metric-label">10× bomb recharge min / hour</div></div>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Source</th>
                <th>Gems / hour</th>
                <th>Gems / day</th>
                <th>Share of total</th>
              </tr>
            </thead>
            <tbody>
              {result.sources.map((s) => (
                <tr key={s.key}>
                  <td>{s.label}</td>
                  <td>{fmt(s.perHour, 1)}</td>
                  <td>{fmt(s.perHour * 24, 0)}</td>
                  <td>{total !== 0 ? fmt((s.perHour / total) * 100, 1) + "%" : "—"}</td>
                </tr>
              ))}
              <tr className="total-row">
                <td>Total</td>
                <td>{fmt(total, 1)}</td>
                <td>{fmt(total * 24, 0)}</td>
                <td>100%</td>
              </tr>
            </tbody>
          </table>
        </div>
        {chartSources.length > 0 ? (
          <div className="bars" aria-label="Gems per hour by source">
            {chartSources.map((s) => (
              <div className="bar-row" key={s.key}>
                <div className="bar-label">{s.label}</div>
                <div className="bar-track">
                  <div
                    className={"bar-fill" + (s.perHour < 0 ? " neg" : "")}
                    style={{ width: `${(Math.abs(s.perHour) / maxAbs) * 100}%` }}
                  />
                </div>
                <div className="bar-value">{fmtShort(s.perHour)}/h</div>
              </div>
            ))}
          </div>
        ) : null}
        <p className="caption">
          Chaos Totem uptime used: {fmt(result.info.chaosUptime * 100, 1)}%. Item chests per hour: {fmt(result.info.chests, 1)}. Lootbugs per hour: {fmt(result.info.lootbugsPerHour, 1)}
          {result.info.bearMult > 1 ? " (Bomb Bear ×" + fmt(result.info.bearMult, 2) + " spawn rate)" : ""}. 10× bomb recharge from Elixir drone: {fmt(result.info.drone10x, 1)} min/h, from Lootbug: {fmt(result.info.lb10xMin, 1)} min/h.
          Bomb types counted: {result.info.totalBombTypes}. Gift EV: {fmt(result.info.giftEv, 1)} gems per gift.
        </p>
        {inputs.frogger_on || inputs.frogger_fueled ? (
          <p className="caption">
            Lootfrogs: {fmt(result.info.lootfrogsPerHour, 2)} initial spawns per hour, before Frogspawn. Frogger fires {fmt(result.info.froggerBombsPerHour, 0)} bombs per hour.
            Frogger fuel, included in Drone fuel cost: {fmt(result.info.froggerFuel, 1)} gems/h.
            {inputs.lootfrog_gems_ph > 0 ? " Lootfrogs are using your manual override." : ""}
          </p>
        ) : null}
      </Section>

      <Section heading="General">
        <FieldGrid>
          <NumberField label="Game speed (×)" value={inputs.game_speed} onChange={setNum("game_speed")} />
          <NumberField label="Obelisk level" value={inputs.obelisk_level} onChange={setNum("obelisk_level")} />
        </FieldGrid>
        <ToggleRow>
          <Toggle label="W3 floor debuff (−30% game speed)" value={inputs.w3_debuff} onChange={setBool("w3_debuff")} />
        </ToggleRow>
      </Section>

      <Section heading="Freebies">
        <FieldGrid>
          <NumberField label="Freebie gems (per roll)" value={inputs.freebie_gems} onChange={setNum("freebie_gems")} />
          <NumberField label="Freebie cooldown (seconds, before game speed)" value={inputs.freebie_timer_sec} onChange={setNum("freebie_timer_sec")} />
          <NumberField label="Freebie jackpot chance (%)" value={inputs.jackpot_pct} onChange={setNum("jackpot_pct")} />
          <NumberField label="Instant refresh chance (%)" value={inputs.refresh_pct} onChange={setNum("refresh_pct")} />
          <NumberField label="Skill shard chance (%)" value={inputs.skill_shard_pct} onChange={setNum("skill_shard_pct")} />
          <NumberField label="Banked freebie cap (for Buttery Lobster)" value={inputs.banked_freebies_cap} onChange={setNum("banked_freebies_cap")} />
        </FieldGrid>
        <ToggleRow>
          <Toggle label="Include skill shards (12.5 gems each)" value={inputs.skill_shards_on} onChange={setBool("skill_shards_on")} />
          <Toggle label="Stonks unlocked" value={inputs.stonks_on} onChange={setBool("stonks_on")} />
        </ToggleRow>
        <FieldGrid>
          <NumberField label="Stonks chance (%)" value={inputs.stonks_pct} onChange={setNum("stonks_pct")} hint="ObeliskFarm's own screen fixes this at 1%." />
          <NumberField label="Stonks multiplier (×)" value={inputs.stonks_mult} onChange={setNum("stonks_mult")} />
          <NumberField label="Super Stonks chance (%)" value={inputs.super_stonks_pct} onChange={setNum("super_stonks_pct")} />
          <NumberField label="Super Stonks multiplier (×)" value={inputs.super_stonks_mult} onChange={setNum("super_stonks_mult")} />
          <NumberField label="Ultra Stonks chance (%)" value={inputs.ultra_stonks_pct} onChange={setNum("ultra_stonks_pct")} />
          <NumberField label="Ultra Stonks multiplier (×)" value={inputs.ultra_stonks_mult} onChange={setNum("ultra_stonks_mult")} />
          <NumberField label="All Stonks multiplier (×)" value={inputs.stonks_all_mult} onChange={setNum("stonks_all_mult")} />
          <Select label="Statue of Soprano" value={String(inputs.soprano_level)} onChange={(v: string) => setInputs((s) => ({ ...s, soprano_level: Number(v) }))}
            options={[{ value: "0", label: "Not built" }, { value: "1", label: "Normal" }, { value: "2", label: "Gilded" }, { value: "3", label: "Platinized" }]} />
        </FieldGrid>
      </Section>

      <Section heading="Founder supply drop">
        <ToggleRow>
          <Toggle label="Founder enabled" value={inputs.founder_on} onChange={setBool("founder_on")} />
        </ToggleRow>
        <FieldGrid>
          <NumberField label="VIP Lounge level (1–12)" value={inputs.vip_level} onChange={setNum("vip_level")} />
          <NumberField label="Worlds unlocked (1–4)" value={inputs.worlds_unlocked} onChange={setNum("worlds_unlocked")} />
        </FieldGrid>
      </Section>

      <Section heading="Bombs" caption="Recharge seconds are before game speed and without Chaos Totem, as on ObeliskFarm's Bombs page.">
        <FieldGrid>
          <NumberField label="Free bomb chance (%)" value={inputs.free_bomb_pct} onChange={setNum("free_bomb_pct")} />
          <NumberField label="Cherry 3× charge chance (%)" value={inputs.cherry3x_pct} onChange={setNum("cherry3x_pct")} />
          <NumberField label="Gem Bomb recharge (s)" value={inputs.gem_recharge_s} onChange={setNum("gem_recharge_s")} />
          <NumberField label="Cherry Bomb recharge (s)" value={inputs.cherry_recharge_s} onChange={setNum("cherry_recharge_s")} />
          <NumberField label="Battery Bomb recharge (s)" value={inputs.battery_recharge_s} onChange={setNum("battery_recharge_s")} />
          <NumberField label="D20 Bomb recharge (s)" value={inputs.d20_recharge_s} onChange={setNum("d20_recharge_s")} />
          <NumberField label="Gem Bomb gem chance (%)" value={inputs.gem_bomb_pct} onChange={setNum("gem_bomb_pct")} />
          <NumberField label="D20 charges distributed" value={inputs.d20_charges} onChange={setNum("d20_charges")} />
          <NumberField label="D20 refill chance (%)" value={inputs.d20_refill_pct} onChange={setNum("d20_refill_pct")} />
          <Select label="Bomb cycle" value={inputs.bomb_cycle} onChange={(v: string) => setInputs((s) => ({ ...s, bomb_cycle: v }))}
            options={[{ value: "early", label: "Early: Cherry → Battery → D20 → Gem" }, { value: "late", label: "Late: Cherry → Gem → Battery → D20" }]} />
        </FieldGrid>
        <FieldGrid>
          {([["gem_card", "Gem Bomb recharge card"], ["cherry_card", "Cherry Bomb recharge card"], ["battery_card", "Battery Bomb recharge card"], ["d20_card", "D20 Bomb recharge card"]] as Array<[NumKey, string]>).map(([k, label]) => (
            <Select key={k} label={label} value={String(inputs[k])} onChange={(v: string) => setInputs((s) => ({ ...s, [k]: Number(v) }))}
              options={[{ value: "0", label: "None" }, { value: "1", label: "Card (×1.5)" }, { value: "2", label: "Gilded (×2)" }, { value: "3", label: "Polychrome (×3)" }]} />
          ))}
        </FieldGrid>
        <ToggleRow>
          <Toggle label="Golden Gem Bomb (gem chance ×1.25)" value={inputs.golden_gem_bomb} onChange={setBool("golden_gem_bomb")} />
          <Toggle label="Count Founder Bomb in bomb types" value={inputs.founder_bomb} onChange={setBool("founder_bomb")} />
          <Toggle label="Veinmorph bomb unlocked" value={inputs.veinmorph_bomb} onChange={setBool("veinmorph_bomb")} />
          <Toggle label="Megabomb unlocked" value={inputs.megabomb} onChange={setBool("megabomb")} />
          <Toggle label="Chaos Totem 100% uptime (recharge times already include it)" value={inputs.chaos_100} onChange={setBool("chaos_100")} />
        </ToggleRow>
      </Section>

      <Section heading="Item chests: Charge Magnet and Chaos Totem">
        <FieldGrid>
          <NumberField label="Items per item chest" value={inputs.items_per_chest} onChange={setNum("items_per_chest")} />
          <NumberField label="Chaos Totem obtain chance (%)" value={inputs.chaos_obtain_pct} onChange={setNum("chaos_obtain_pct")} />
          <NumberField label="Chaos Totem duration (minutes)" value={inputs.chaos_duration_min} onChange={setNum("chaos_duration_min")} />
        </FieldGrid>
      </Section>

      <Section heading="Lootbugs">
        <ToggleRow>
          <Toggle label="Include lootbugs" value={inputs.lootbug_on} onChange={setBool("lootbug_on")} />
        </ToggleRow>
        <FieldGrid>
          <NumberField label="Lootbug spawn rate (×, as shown in-game, Bomb Bear included)" value={inputs.lootbug_spawn_rate} onChange={setNum("lootbug_spawn_rate")} />
          <NumberField label="Lootbugs you actually catch per hour (0 = use the calculated rate)" value={inputs.lootbug_caught_ph ?? 0} onChange={setNum("lootbug_caught_ph")} />
          <NumberField label="Triple lootbug chance (%)" value={inputs.lootbug_triple_pct} onChange={setNum("lootbug_triple_pct")} />
          <NumberField label="Golden lootbug chance (%)" value={inputs.lootbug_golden_pct} onChange={setNum("lootbug_golden_pct")} />
          <NumberField label="Lootbug loot multiplier (×)" value={inputs.lootbug_loot_mult} onChange={setNum("lootbug_loot_mult")} />
          <NumberField label="Lootbug gem cost reduction" value={inputs.lootbug_cost_reduction} onChange={setNum("lootbug_cost_reduction")} />
          <NumberField label="Bomb Bear fuel grade" value={inputs.bear_grade} onChange={setNum("bear_grade")} />
        </FieldGrid>
        <ToggleRow>
          <Toggle label="Bomb Bear equipped and fueled" value={inputs.bomb_bear_fueled} onChange={(v: boolean) => setInputs((s) => ({ ...s, bomb_bear_fueled: v, bear_on_fueled_cost: v }))} />
          <Toggle label="Buy 10× Bomb Recharge gem buff" value={inputs.lootbug_buy_10x} onChange={setBool("lootbug_buy_10x")} />
          <Toggle label="Buy +3 Item Chests gem buff" value={inputs.lootbug_buy_chests} onChange={setBool("lootbug_buy_chests")} />
          <Toggle label="Buy +1 Relic Chest gem buff (15 gems)" value={inputs.lootbug_buy_relic ?? false} onChange={setBool("lootbug_buy_relic")} />
          <Toggle label="Buy Archaeology +600 Attacks gem buff (25 gems)" value={inputs.lootbug_buy_arch ?? false} onChange={setBool("lootbug_buy_arch")} />
          <Toggle label="Buy Fishing +12 Ticks gem buff (35 gems)" value={inputs.lootbug_buy_fishing ?? false} onChange={setBool("lootbug_buy_fishing")} />
        </ToggleRow>
        <p className="caption">
          Gem buff costs are the base cost (10× Bomb Recharge and Relic Chest 15, Archaeology 25, Fishing Ticks 35) minus your cost reduction, and golden lootbugs make them free. The Relic Chest, Archaeology and Fishing Ticks buffs give non-gem rewards, so only their gem cost is subtracted from Lootbug net. Buff weights follow ObeliskFarm.
        </p>
      </Section>

      <Section heading="Drones" caption="Fuel costs 5 gems each. Fuel duration multiplier and save chance come from the export.">
        <FieldGrid>
          <NumberField label="Elixir fuel grade" value={inputs.elixir_grade} onChange={setNum("elixir_grade")} />
          <NumberField label="Elixir suit level" value={inputs.elixir_suit} onChange={setNum("elixir_suit")} />
          <NumberField label="Fuel duration multiplier (×)" value={inputs.fuel_duration_mult} onChange={setNum("fuel_duration_mult")} />
          <NumberField label="Fuel save chance (%)" value={inputs.fuel_save_pct} onChange={setNum("fuel_save_pct")} />
          {DRONE_FUELS.filter((d) => d.key !== "elixir" && d.key !== "bear" && d.key !== "frogger").map((d) => (
            <NumberField key={d.key} label={d.label + " fuel grade"} value={inputs[d.grade as NumKey]} onChange={setNum(d.grade as NumKey)} />
          ))}
        </FieldGrid>
        <ToggleRow>
          <Toggle label="Elixir drone equipped" value={inputs.elixir_on} onChange={(v: boolean) => setInputs((s) => ({ ...s, elixir_on: v, elixir_fueled: v ? s.elixir_fueled : false }))} />
          <Toggle label="Elixir drone fueled" value={inputs.elixir_fueled && inputs.elixir_on} onChange={(v: boolean) => setInputs((s) => ({ ...s, elixir_fueled: v, elixir_on: v ? true : s.elixir_on }))} />
          <Toggle label="Fishing unlocked (10 Elixir buffs instead of 9)" value={inputs.fishing_unlocked} onChange={setBool("fishing_unlocked")} />
          <Toggle label="Starburst fueled" value={inputs.starburst_fueled} onChange={setBool("starburst_fueled")} />
          <Toggle label="Frogger fueled" value={inputs.frogger_fueled} onChange={(v: boolean) => setInputs((s) => ({ ...s, frogger_fueled: v, frogger_on: v }))} />
          <Toggle label="Void fueled" value={inputs.void_fueled} onChange={setBool("void_fueled")} />
          <Toggle label="Veinseeker fueled" value={inputs.veinseeker_fueled} onChange={setBool("veinseeker_fueled")} />
          <Toggle label="Angler fueled" value={inputs.angler_fueled} onChange={setBool("angler_fueled")} />
          <Toggle label="Chain Bomber fueled" value={inputs.chain_fueled} onChange={setBool("chain_fueled")} />
          <Toggle label="Midas fueled" value={inputs.midas_fueled} onChange={setBool("midas_fueled")} />
          <Toggle label="Prism fueled" value={inputs.prism_fueled} onChange={setBool("prism_fueled")} />
        </ToggleRow>
        <p className="caption">
          Starburst, Void, Veinseeker, Angler, Chain Bomber, Midas and Prism affect ore, stars, portals or fishing rather than direct gems. For those drones, and for Bomb Bear (whose spawn bonus is already in your Lootbug spawn rate), this calculator subtracts fuel cost only.
        </p>
      </Section>

      <Section heading="Frogger drone and Lootfrogs" caption="Turning on Frogger fueled in Drones equips it and counts Lootfrogs, Frogger bombs and fuel. Equipped without fuel, Frogger fires one bomb per autofire and does not spawn Lootfrogs.">
        <ToggleRow>
          <Toggle label="Frogger equipped" value={inputs.frogger_on || inputs.frogger_fueled} onChange={(v: boolean) => setInputs((s) => ({ ...s, frogger_on: v, frogger_fueled: v ? s.frogger_fueled : false }))} />
          <Toggle label="Count lootfrogs" value={inputs.lootfrogs_unlocked} onChange={setBool("lootfrogs_unlocked")} />
        </ToggleRow>
        <FieldGrid>
          <NumberField label="Frogger suit level" value={inputs.frogger_suit} onChange={setNum("frogger_suit")} hint="Autofire every 30 seconds of game time, minus 1.5 seconds per level." />
          <NumberField label="Frogger fuel grade" value={inputs.frogger_grade} onChange={setNum("frogger_grade")} hint="0.003% Lootfrog chance per grade, up to 0.135%. Fueled Frogger fires 5 + grade bombs." />
          <NumberField label="Lootfrog loot multiplier (×)" value={inputs.lootfrog_loot_mult} onChange={setNum("lootfrog_loot_mult")} />
          <NumberField label="Triple lootfrog chance (%)" value={inputs.lootfrog_triple_pct} onChange={setNum("lootfrog_triple_pct")} />
          <NumberField label="10× lootfrog chance (%)" value={inputs.lootfrog_10x_pct} onChange={setNum("lootfrog_10x_pct")} />
          <NumberField label="Lootfrog capacity" value={inputs.lootfrog_capacity} onChange={setNum("lootfrog_capacity")} />
          <NumberField label="Golden lootfrog chance (%)" value={inputs.lootfrog_golden_pct} onChange={setNum("lootfrog_golden_pct")} />
          <NumberField label="Golden lootfrog multiplier (×)" value={inputs.lootfrog_golden_mult} onChange={setNum("lootfrog_golden_mult")} />
          <NumberField label="Big lootfrog chance (%)" value={inputs.lootfrog_big_pct} onChange={setNum("lootfrog_big_pct")} />
          <NumberField label="Big lootfrog multiplier (×)" value={inputs.lootfrog_big_mult} onChange={setNum("lootfrog_big_mult")} />
          <NumberField label="Massive lootfrog chance (%)" value={inputs.lootfrog_massive_pct} onChange={setNum("lootfrog_massive_pct")} />
          <NumberField label="Massive lootfrog multiplier (×)" value={inputs.lootfrog_massive_mult} onChange={setNum("lootfrog_massive_mult")} />
          <NumberField label="Lootfrog gems per hour override (0 = calculated)" value={inputs.lootfrog_gems_ph} onChange={setNum("lootfrog_gems_ph")} hint="Applies while Frogger is equipped. Replaces only the Lootfrog row, not Frogger bombs or fuel." />
        </FieldGrid>
        <p className="caption">
          Calculated Lootfrogs: {fmt(result.info.lootfrogCalculated, 1)} gems/h, assuming you collect every Lootfrog. Includes gems and the gem value ObeliskFarm assigns to fuel and skill points.
          {inputs.black_hole_level === 0 ? " Your imported export has Black Hole level 0, so in game these Lootfrogs are not unlocked yet." : ""}
        </p>
      </Section>

      <Section heading="Manual additions">
        <FieldGrid>
          <NumberField label="Other gems per hour" value={inputs.extra_gems_ph} onChange={setNum("extra_gems_ph")} />
        </FieldGrid>
      </Section>

      <footer className="footnote">
        Math comes from ObeliskFarm (arisboeuf.github.io/ObeliskFarm): the Gem EV, Bombs, Lootbug, Drone and Items modules, source as of Dec 12, 2026. Base bomb cooldowns and the drone suit index come from the Idle Obelisk Miner wiki. Save JSON keys follow the game's ExportStats format.
        {" "}Math ported from <a href="https://arisboeuf.github.io/ObeliskFarm/">ObeliskFarm</a> and the IOM wiki.
      </footer>
    </div>
  );
}
