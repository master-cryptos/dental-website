import type { HealthValue } from "@/lib/types";
import { brand } from "@shared/brand.config";
import { Dot, Key } from "./braun";

export const emptyHealth: HealthValue = { conditions: [], none: false, medications: "" };

export const healthAnswered = (h: HealthValue) => h.none || h.conditions.length > 0;

export function HealthForm({ value, onChange }: { value: HealthValue; onChange: (v: HealthValue) => void }) {
  const toggle = (key: string) => {
    const has = value.conditions.includes(key);
    onChange({
      ...value,
      none: false,
      conditions: has ? value.conditions.filter(k => k !== key) : [...value.conditions, key],
    });
  };
  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5" role="group" aria-label="Do any of these apply to you?">
        {brand.healthQuestions.map(q => {
          const on = value.conditions.includes(q.key);
          return (
            <Key
              key={q.key}
              on={on}
              onClick={() => toggle(q.key)}
              className="justify-start text-left px-4 py-3 text-[16px] md:text-[17px] leading-snug"
              aria-pressed={on}
            >
              <Dot tone={on ? "signal" : "off"} />
              {q.label}
            </Key>
          );
        })}
        <Key
          tone="grey"
          on={value.none}
          onClick={() => onChange({ ...value, none: !value.none, conditions: [] })}
          className="justify-start text-left px-4 text-[16px] md:text-[17px] sm:col-span-2"
        >
          <Dot tone={value.none ? "go" : "off"} />
          None of these
        </Key>
      </div>
      <label className="flex flex-col gap-2">
        <span className="text-[16px] md:text-[17px] text-ink-2">Medications you take</span>
        <textarea
          className="field min-h-[96px] resize-y"
          value={value.medications}
          maxLength={500}
          placeholder="e.g. lisinopril 10 mg"
          onChange={e => onChange({ ...value, medications: e.target.value })}
        />
      </label>
    </div>
  );
}
