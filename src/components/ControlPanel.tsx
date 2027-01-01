import {
  DEFAULT_DERISK_TIERS,
  PRESETS,
  RUN_COUNT_MAX,
  RUN_COUNT_MIN,
  TRADE_COUNT_MAX,
  TRADE_COUNT_MIN,
  cloneDeriskTiers,
} from '../lib/presets'
import type { DeriskTier, FeeUnit, PresetId, RiskMode, SimulationParams } from '../types'
import { Field, inputClass } from './Field'
import { Tooltip } from './Tooltip'

interface ControlPanelProps {
  params: SimulationParams
  onChange: (patch: Partial<SimulationParams>) => void
  onPreset: (id: PresetId) => void
}

function NumberInput({
  value,
  min,
  max,
  step,
  onChange,
}: {
  value: number
  min?: number
  max?: number
  step?: number
  onChange: (value: number) => void
}) {
  return (
    <input
      className={inputClass}
      type="number"
      value={Number.isFinite(value) ? value : 0}
      min={min}
      max={max}
      step={step}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  )
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
}: {
  value: T
  options: { id: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div className="grid grid-cols-2 gap-1 rounded-lg border border-line bg-navy-950 p-1">
      {options.map((option) => (
        <button
          key={option.id}
          type="button"
          onClick={() => onChange(option.id)}
          className={`rounded-md px-2 py-1.5 text-xs font-semibold transition ${
            value === option.id ? 'bg-teal text-navy-950' : 'text-mist hover:text-ice'
          }`}
        >
          {option.label}
        </button>
      ))}
    </div>
  )
}

function updateTier(tiers: DeriskTier[], index: number, patch: Partial<DeriskTier>): DeriskTier[] {
  return tiers.map((tier, tierIndex) => (tierIndex === index ? { ...tier, ...patch } : tier))
}

export function ControlPanel({ params, onChange, onPreset }: ControlPanelProps) {
  const tiers = params.deriskTiers.length > 0 ? params.deriskTiers : cloneDeriskTiers()

  return (
    <aside className="min-w-0 rounded-2xl border border-line bg-navy-900/90 p-4 shadow-[0_20px_60px_rgba(0,0,0,0.28)] sm:p-5">
      <div className="mb-4">
        <h2 className="text-sm font-semibold uppercase tracking-[0.16em] text-ice">Strategy & Risk</h2>
        <p className="mt-1 text-xs text-mist">Adjust inputs and the Monte Carlo engine recalculates automatically.</p>
      </div>

      <div className="mb-5 grid gap-2">
        {(Object.keys(PRESETS) as PresetId[]).map((id) => (
          <button
            key={id}
            type="button"
            onClick={() => onPreset(id)}
            className="rounded-xl border border-line bg-navy-850 px-3 py-2.5 text-left transition hover:border-teal/60"
          >
            <span className="block text-sm font-semibold text-ice">{PRESETS[id].label}</span>
            <span className="block text-xs text-mist">{PRESETS[id].description}</span>
          </button>
        ))}
      </div>

      <div className="grid gap-4">
        <Field
          label="Starting balance (USD)"
          tooltip="Account equity at trade zero. Prop-firm presets often use the challenge account size, such as $100,000."
        >
          <NumberInput
            value={params.startingBalance}
            min={100}
            step={100}
            onChange={(startingBalance) => onChange({ startingBalance })}
          />
        </Field>

        <Field
          label="Risk sizing"
          tooltip="Percent risk compounds with equity. Fixed USD risk stays constant until the account can no longer fund the next trade."
        >
          <Segmented<RiskMode>
            value={params.riskMode}
            onChange={(riskMode) => onChange({ riskMode })}
            options={[
              { id: 'percent', label: '% of equity' },
              { id: 'fixed', label: 'Fixed USD' },
            ]}
          />
        </Field>

        {params.riskMode === 'percent' ? (
          <Field
            label="Risk per trade (%)"
            tooltip="Share of current equity lost if the trade hits a full stop. Many professionals stay at or below 1%."
          >
            <NumberInput
              value={params.riskPercent}
              min={0.1}
              max={100}
              step={0.1}
              onChange={(riskPercent) => onChange({ riskPercent })}
            />
            <input
              className="mt-2 w-full"
              type="range"
              min={0.1}
              max={5}
              step={0.1}
              value={Math.min(5, params.riskPercent)}
              onChange={(event) => onChange({ riskPercent: Number(event.target.value) })}
            />
          </Field>
        ) : (
          <Field
            label="Risk per trade (USD)"
            tooltip="Dollar amount lost on a full losing trade, before optional fees. The engine never risks more than remaining equity."
          >
            <NumberInput
              value={params.riskFixedUsd}
              min={1}
              step={1}
              onChange={(riskFixedUsd) => onChange({ riskFixedUsd })}
            />
          </Field>
        )}

        <Field
          label="Win rate (%)"
          tooltip="Probability that a trade closes as a winner. Combined with reward-to-risk, this drives expectancy."
        >
          <NumberInput
            value={params.winRate}
            min={0}
            max={100}
            step={0.5}
            onChange={(winRate) => onChange({ winRate })}
          />
          <input
            className="mt-2 w-full"
            type="range"
            min={0}
            max={100}
            step={0.5}
            value={params.winRate}
            onChange={(event) => onChange({ winRate: Number(event.target.value) })}
          />
        </Field>

        <Field
          label="Reward-to-risk (R:R)"
          tooltip="Average winner divided by average loser, measured in R. A 2.0 R:R means winners pay twice the amount risked."
        >
          <NumberInput
            value={params.rewardRisk}
            min={0.1}
            step={0.1}
            onChange={(rewardRisk) => onChange({ rewardRisk })}
          />
        </Field>

        <Field
          label="Trades per simulation"
          tooltip="Length of each equity path. Use a horizon that matches how you actually trade, from a challenge window to a full season."
          hint={`${TRADE_COUNT_MIN}–${TRADE_COUNT_MAX} trades`}
        >
          <NumberInput
            value={params.tradeCount}
            min={TRADE_COUNT_MIN}
            max={TRADE_COUNT_MAX}
            step={10}
            onChange={(tradeCount) => onChange({ tradeCount })}
          />
          <input
            className="mt-2 w-full"
            type="range"
            min={TRADE_COUNT_MIN}
            max={TRADE_COUNT_MAX}
            step={10}
            value={params.tradeCount}
            onChange={(event) => onChange({ tradeCount: Number(event.target.value) })}
          />
        </Field>

        <Field
          label="Monte Carlo runs"
          tooltip="Number of independent randomized paths. More runs stabilize percentiles and probabilities, at a modest CPU cost."
          hint={`${RUN_COUNT_MIN}–${RUN_COUNT_MAX} runs`}
        >
          <NumberInput
            value={params.runCount}
            min={RUN_COUNT_MIN}
            max={RUN_COUNT_MAX}
            step={100}
            onChange={(runCount) => onChange({ runCount })}
          />
          <input
            className="mt-2 w-full"
            type="range"
            min={RUN_COUNT_MIN}
            max={RUN_COUNT_MAX}
            step={100}
            value={params.runCount}
            onChange={(event) => onChange({ runCount: Number(event.target.value) })}
          />
        </Field>

        <div className="rounded-xl border border-line bg-navy-850 p-3">
          <label className="flex items-center justify-between gap-3 text-sm font-medium text-ice">
            Fees / slippage
            <input
              type="checkbox"
              checked={params.feesEnabled}
              onChange={(event) => onChange({ feesEnabled: event.target.checked })}
            />
          </label>
          <p className="mt-1 text-xs text-mist">Deduct a cost from every trade, quoted in R or percent of equity.</p>
          {params.feesEnabled ? (
            <div className="mt-3 grid gap-3">
              <Segmented<FeeUnit>
                value={params.feeUnit}
                onChange={(feeUnit) => onChange({ feeUnit })}
                options={[
                  { id: 'r', label: 'Cost in R' },
                  { id: 'percent', label: 'Cost in %' },
                ]}
              />
              <Field
                label={params.feeUnit === 'r' ? 'Fee per trade (R)' : 'Fee per trade (%)'}
                tooltip="Round-trip commission plus slippage. 0.05R is a common placeholder for liquid markets; raise it for thin crypto pairs."
              >
                <NumberInput
                  value={params.feeValue}
                  min={0}
                  step={params.feeUnit === 'r' ? 0.01 : 0.01}
                  onChange={(feeValue) => onChange({ feeValue })}
                />
              </Field>
            </div>
          ) : null}
        </div>

        <div className="rounded-xl border border-line bg-navy-850 p-3">
          <label className="flex items-center justify-between gap-3 text-sm font-medium text-ice">
            Prop Firm Challenge Mode
            <input
              type="checkbox"
              checked={params.propFirmEnabled}
              onChange={(event) => onChange({ propFirmEnabled: event.target.checked })}
            />
          </label>
          <p className="mt-1 text-xs text-mist">
            Track whether a path hits the profit target before total or daily loss limits.
          </p>
          {params.propFirmEnabled ? (
            <div className="mt-3 grid gap-3">
              <Field
                label="Profit target (%)"
                tooltip="Challenge profit goal measured from the starting balance. A path passes only if it reaches this level before a loss-limit breach."
              >
                <NumberInput
                  value={params.profitTargetPct}
                  min={0.1}
                  step={0.5}
                  onChange={(profitTargetPct) => onChange({ profitTargetPct })}
                />
              </Field>
              <Field
                label="Max total drawdown (%)"
                tooltip="Static loss limit from the starting balance. If equity falls to this floor, the challenge fails."
              >
                <NumberInput
                  value={params.maxTotalDrawdownPct}
                  min={0.1}
                  max={100}
                  step={0.5}
                  onChange={(maxTotalDrawdownPct) => onChange({ maxTotalDrawdownPct })}
                />
              </Field>
              <Field
                label="Max daily drawdown (%)"
                tooltip="Loss limit measured from equity at the start of each trading day. A daily breach fails the challenge even if total drawdown is still intact."
              >
                <NumberInput
                  value={params.maxDailyDrawdownPct}
                  min={0.1}
                  max={100}
                  step={0.5}
                  onChange={(maxDailyDrawdownPct) => onChange({ maxDailyDrawdownPct })}
                />
              </Field>
              <Field
                label="Trades per day"
                tooltip="How many simulated trades make up one challenge day. Daily drawdown resets after this many trades."
              >
                <NumberInput
                  value={params.tradesPerDay}
                  min={1}
                  max={50}
                  step={1}
                  onChange={(tradesPerDay) => onChange({ tradesPerDay })}
                />
              </Field>
            </div>
          ) : (
            <div className="mt-3">
              <Field
                label="Ruin drawdown threshold (%)"
                tooltip="When challenge mode is off, a path counts as a max-drawdown breach if peak-to-trough equity falls by this percentage."
              >
                <NumberInput
                  value={params.ruinDrawdownPct}
                  min={1}
                  max={100}
                  step={1}
                  onChange={(ruinDrawdownPct) => onChange({ ruinDrawdownPct })}
                />
              </Field>
            </div>
          )}
        </div>

        <div className="rounded-xl border border-line bg-navy-850 p-3">
          <label className="flex items-center justify-between gap-3 text-sm font-medium text-ice">
            <span className="flex items-center">
              Drawdown De-Risking
              <Tooltip label="Drawdown De-Risking help">
                Cut size after a peak-to-trough decline. Before every trade the engine measures drawdown from the
                running equity peak and applies the deepest matching tier. Full size returns when drawdown recovers
                below the first enabled tier, including when equity prints a new high.
              </Tooltip>
            </span>
            <input
              type="checkbox"
              checked={params.deriskEnabled}
              onChange={(event) => {
                const deriskEnabled = event.target.checked
                const nextTiers =
                  deriskEnabled && tiers.every((tier) => !tier.enabled)
                    ? cloneDeriskTiers(DEFAULT_DERISK_TIERS)
                    : tiers
                onChange({ deriskEnabled, deriskTiers: nextTiers })
              }}
            />
          </label>
          <p className="mt-1 text-xs text-mist">
            Optional size cuts after a drawdown. Off by default so existing results stay unchanged.
          </p>
          {params.deriskEnabled ? (
            <div className="mt-3 grid gap-3">
              {tiers.map((tier, index) => (
                <div key={index} className="rounded-lg border border-line/80 bg-navy-950/70 p-2.5">
                  <label className="mb-2 flex items-center justify-between gap-3 text-xs font-semibold uppercase tracking-[0.12em] text-mist">
                    Tier {index + 1}
                    <input
                      type="checkbox"
                      checked={tier.enabled}
                      onChange={(event) =>
                        onChange({ deriskTiers: updateTier(tiers, index, { enabled: event.target.checked }) })
                      }
                    />
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <Field
                      label="Drawdown ≥ (%)"
                      tooltip="Activate this tier when equity is at least this far below the running peak."
                    >
                      <NumberInput
                        value={tier.drawdownPct}
                        min={0.1}
                        max={100}
                        step={0.5}
                        onChange={(drawdownPct) =>
                          onChange({
                            deriskTiers: updateTier(tiers, index, {
                              drawdownPct: Number.isFinite(drawdownPct) ? drawdownPct : tier.drawdownPct,
                            }),
                          })
                        }
                      />
                    </Field>
                    <Field
                      label="Risk multiplier"
                      tooltip="0.5 risks half the usual amount per trade. Use a smaller multiplier on deeper tiers."
                    >
                      <NumberInput
                        value={tier.riskMultiplier}
                        min={0.01}
                        max={1}
                        step={0.05}
                        onChange={(riskMultiplier) =>
                          onChange({
                            deriskTiers: updateTier(tiers, index, {
                              riskMultiplier: Number.isFinite(riskMultiplier) ? riskMultiplier : tier.riskMultiplier,
                            }),
                          })
                        }
                      />
                    </Field>
                  </div>
                </div>
              ))}
              <p className="text-xs text-mist">
                Works with percent-of-equity and fixed-USD risk, including Prop Firm Challenge Mode. Fees scale with
                the reduced position size.
              </p>
            </div>
          ) : null}
        </div>
      </div>
    </aside>
  )
}
