import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import type { MealTime, UserSettings } from '../types';
import { useData } from '../state/DataContext';
import { formatDuration, timeToMinutes } from '../utils/time';
import { Btn, Field, Toggle } from '../components/ui/Primitives';

const STEPS = [
  { en: 'FRAME', zh: '作息框架' },
  { en: 'MEALS', zh: '用餐' },
  { en: 'PLANNING', zh: '可规划时间' },
  { en: 'RHYTHM', zh: '节奏偏好' },
];

export function Setup() {
  const { data, actions } = useData();
  const navigate = useNavigate();
  const [step, setStep] = useState(0);
  const [draft, setDraft] = useState<UserSettings>(() =>
    JSON.parse(JSON.stringify(data.settings)) as UserSettings,
  );
  const [error, setError] = useState('');

  const patch = (next: Partial<UserSettings>) => setDraft((current) => ({ ...current, ...next }));

  const updateMeal = (id: MealTime['id'], next: Partial<MealTime>) => {
    setDraft((current) => ({
      ...current,
      mealTimes: current.mealTimes.map((meal) => (meal.id === id ? { ...meal, ...next } : meal)),
    }));
  };

  const wake = timeToMinutes(draft.wakeUpTime);
  const sleep = timeToMinutes(draft.sleepTime);
  const planStart = Math.max(wake, timeToMinutes(draft.planningStartTime));
  const planEnd = Math.min(sleep, timeToMinutes(draft.planningEndTime));
  const available = Math.max(0, planEnd - planStart);

  const validate = (): boolean => {
    if (sleep <= wake) {
      setError('睡眠时间必须晚于起床时间。');
      return false;
    }
    if (planEnd <= planStart) {
      setError('可规划时间窗口必须有效，且落在起床与睡眠之间。');
      return false;
    }
    setError('');
    return true;
  };

  const finish = () => {
    if (!validate()) return;
    actions.completeOnboarding(draft);
    navigate('/app');
  };

  const next = () => {
    if (!validate()) return;
    setStep((current) => Math.min(STEPS.length - 1, current + 1));
  };

  return (
    <div className="df-setup">
      <header className="df-setup__head">
        <Link className="df-wordmark" to="/">
          <span className="df-wordmark__main">DAYFLOW</span>
          <span className="df-wordmark__reg">®</span>
          <span className="df-wordmark__sub">INITIAL SETUP / 初始设置</span>
        </Link>
        {data.meta.onboarded ? (
          <Link className="df-setup__exit" to="/app">
            BACK TO APP / 返回应用 →
          </Link>
        ) : (
          <button type="button" className="df-setup__exit" onClick={finish}>
            SKIP / 使用默认值 →
          </button>
        )}
      </header>

      <div className="df-setup__body">
        <aside className="df-setup__rail">
          <span className="df-kicker">SYSTEM INITIALIZATION</span>
          <h1>
            SET YOUR
            <br />
            <em>FRAME.</em>
          </h1>
          <p>先定义不可动摇的时间框架。排程只会在这之内寻找空间。</p>
          <ol className="df-setup__steps">
            {STEPS.map((item, index) => (
              <li key={item.en} className={index === step ? 'is-active' : index < step ? 'is-done' : ''}>
                <span>{String(index + 1).padStart(2, '0')}</span>
                <div>
                  <strong>{item.en}</strong>
                  <em>{item.zh}</em>
                </div>
              </li>
            ))}
          </ol>
          <div className="df-setup__preview">
            <span>AVAILABLE WINDOW</span>
            <strong>{formatDuration(available)}</strong>
            <em>扣除睡眠与用餐后，系统只在此范围内排程。</em>
          </div>
        </aside>

        <main className="df-setup__main">
          <div className="df-setup__step-head">
            <span className="df-kicker">
              STEP {String(step + 1).padStart(2, '0')} / {String(STEPS.length).padStart(2, '0')}
            </span>
            <h2>
              {step === 0 ? '你的一天从几点开始？' : null}
              {step === 1 ? '什么时候吃饭？' : null}
              {step === 2 ? '哪些时间可以被规划？' : null}
              {step === 3 ? '你的节奏是怎样的？' : null}
            </h2>
          </div>

          {step === 0 ? (
            <div className="df-setup__panel">
              <div className="df-form__row">
                <Field en="WAKE UP" zh="起床时间" hint="睡眠结束，也是最早可安排时间。">
                  <input
                    className="df-input df-input--time"
                    type="time"
                    value={draft.wakeUpTime}
                    onChange={(event) => patch({ wakeUpTime: event.target.value })}
                  />
                </Field>
                <Field en="SLEEP" zh="睡眠时间" hint="系统绝不会把任务安排到睡眠时间里。">
                  <input
                    className="df-input df-input--time"
                    type="time"
                    value={draft.sleepTime}
                    onChange={(event) => patch({ sleepTime: event.target.value })}
                  />
                </Field>
              </div>
              <div className="df-setup__note">
                <strong>HARD RULE / 硬规则</strong>
                <p>睡眠与用餐属于不可占用时间。任务排不下时，系统会保留未安排任务，而不是牺牲休息。</p>
              </div>
            </div>
          ) : null}

          {step === 1 ? (
            <div className="df-setup__panel">
              {draft.mealTimes.map((meal) => (
                <div className="df-meal" key={meal.id}>
                  <div className="df-meal__name">
                    <Toggle
                      checked={meal.enabled}
                      onChange={(next) => updateMeal(meal.id, { enabled: next })}
                      label={meal.label}
                      description={meal.enabled ? '占用为硬约束' : '不占用时间'}
                    />
                  </div>
                  <div className="df-meal__times">
                    <input
                      className="df-input df-input--time"
                      type="time"
                      value={meal.start}
                      onChange={(event) => updateMeal(meal.id, { start: event.target.value })}
                      aria-label={`${meal.label} 开始`}
                      disabled={!meal.enabled}
                    />
                    <span>→</span>
                    <input
                      className="df-input df-input--time"
                      type="time"
                      value={meal.end}
                      onChange={(event) => updateMeal(meal.id, { end: event.target.value })}
                      aria-label={`${meal.label} 结束`}
                      disabled={!meal.enabled}
                    />
                  </div>
                </div>
              ))}
              <p className="df-field__hint">用餐时间会显示在时间轴上，并作为不可覆盖的休息时段。</p>
            </div>
          ) : null}

          {step === 2 ? (
            <div className="df-setup__panel">
              <div className="df-form__row">
                <Field en="PLANNING START" zh="可规划开始">
                  <input
                    className="df-input df-input--time"
                    type="time"
                    value={draft.planningStartTime}
                    onChange={(event) => patch({ planningStartTime: event.target.value })}
                  />
                </Field>
                <Field en="PLANNING END" zh="可规划结束">
                  <input
                    className="df-input df-input--time"
                    type="time"
                    value={draft.planningEndTime}
                    onChange={(event) => patch({ planningEndTime: event.target.value })}
                  />
                </Field>
              </div>
              <Field
                en="PROTECTED FREE TIME"
                zh="每日保留自由时间"
                hint="每天至少留下这么多不被安排的时间。"
              >
                <div className="df-range">
                  <input
                    type="range"
                    min={0}
                    max={240}
                    step={15}
                    value={draft.preferredFreeTime}
                    onChange={(event) => patch({ preferredFreeTime: Number(event.target.value) })}
                  />
                  <output>{formatDuration(draft.preferredFreeTime)}</output>
                </div>
              </Field>
              <Field
                en="DAILY TASK LOAD"
                zh="每日任务负荷上限"
                hint="当天最多安排多少分钟的任务。0 表示不设上限。"
              >
                <div className="df-range">
                  <input
                    type="range"
                    min={0}
                    max={720}
                    step={30}
                    value={draft.workloadPreference.dailyLimitMinutes}
                    onChange={(event) =>
                      patch({
                        workloadPreference: { dailyLimitMinutes: Number(event.target.value) },
                      })
                    }
                  />
                  <output>
                    {draft.workloadPreference.dailyLimitMinutes === 0
                      ? 'NO LIMIT'
                      : formatDuration(draft.workloadPreference.dailyLimitMinutes)}
                  </output>
                </div>
              </Field>
            </div>
          ) : null}

          {step === 3 ? (
            <div className="df-setup__panel">
              <Toggle
                checked={draft.breakPreferences.enabled}
                onChange={(enabled) =>
                  patch({ breakPreferences: { ...draft.breakPreferences, enabled } })
                }
                label="自动插入休息 / Insert breaks"
                description="连续工作达到间隔后，在任务之间插入短暂休息。"
              />
              <Field en="BREAK INTERVAL" zh="休息间隔">
                <div className="df-range">
                  <input
                    type="range"
                    min={30}
                    max={180}
                    step={15}
                    value={draft.breakPreferences.intervalMinutes}
                    onChange={(event) =>
                      patch({
                        breakPreferences: {
                          ...draft.breakPreferences,
                          intervalMinutes: Number(event.target.value),
                        },
                      })
                    }
                    disabled={!draft.breakPreferences.enabled}
                  />
                  <output>{draft.breakPreferences.intervalMinutes} MIN</output>
                </div>
              </Field>
              <Field en="BREAK DURATION" zh="休息时长">
                <div className="df-range">
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={5}
                    value={draft.breakPreferences.durationMinutes}
                    onChange={(event) =>
                      patch({
                        breakPreferences: {
                          ...draft.breakPreferences,
                          durationMinutes: Number(event.target.value),
                        },
                      })
                    }
                    disabled={!draft.breakPreferences.enabled}
                  />
                  <output>{draft.breakPreferences.durationMinutes} MIN</output>
                </div>
              </Field>
              <div className="df-form__row">
                <Field en="PEAK START" zh="高精力时段开始" hint="高精力任务会优先安排在这里。">
                  <input
                    className="df-input df-input--time"
                    type="time"
                    value={draft.energyPreferences.peakStart}
                    onChange={(event) =>
                      patch({
                        energyPreferences: { ...draft.energyPreferences, peakStart: event.target.value },
                      })
                    }
                  />
                </Field>
                <Field en="PEAK END" zh="高精力时段结束">
                  <input
                    className="df-input df-input--time"
                    type="time"
                    value={draft.energyPreferences.peakEnd}
                    onChange={(event) =>
                      patch({
                        energyPreferences: { ...draft.energyPreferences, peakEnd: event.target.value },
                      })
                    }
                  />
                </Field>
              </div>
            </div>
          ) : null}

          {error ? <p className="df-setup__error">{error}</p> : null}

          <div className="df-setup__actions">
            {step > 0 ? (
              <Btn label="BACK" sub="上一步" variant="outline" onClick={() => setStep((s) => s - 1)} />
            ) : (
              <Link className="df-btn df-btn--ghost" to="/">
                <span className="df-btn__label">EXIT</span>
                <span className="df-btn__sub">退出</span>
              </Link>
            )}
            <span className="df-spacer" />
            {step < STEPS.length - 1 ? (
              <Btn label="NEXT" sub="下一步" variant="ink" onClick={next} />
            ) : (
              <Btn label="ENTER DAYFLOW" sub="进入系统" variant="red" onClick={finish} />
            )}
          </div>
        </main>
      </div>
    </div>
  );
}
