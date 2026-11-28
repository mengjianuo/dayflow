import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../state/DataContext';
import { isClockTime, formatDuration, timeToMinutes } from '../utils/time';
import { Badge, Btn, Field, Toggle } from '../components/ui/Primitives';
import { Modal } from '../components/ui/Modal';
import type { MealTime, UserSettings } from '../types';

export function SettingsPage() {
  const { data, actions } = useData();
  const settings = data.settings;
  const fileRef = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<{ name: string; text: string } | null>(null);
  const [importErrors, setImportErrors] = useState<string[]>([]);
  const [clearOpen, setClearOpen] = useState(false);
  const [clearWord, setClearWord] = useState('');

  const setTime = (key: keyof UserSettings, value: string) => {
    if (!isClockTime(value)) return;
    actions.updateSettings({ [key]: value } as Partial<UserSettings>);
  };

  const setMeal = (id: MealTime['id'], patch: Partial<MealTime>) => {
    actions.updateSettings({
      mealTimes: settings.mealTimes.map((meal) => (meal.id === id ? { ...meal, ...patch } : meal)),
    });
  };

  const setBreak = (patch: Partial<UserSettings['breakPreferences']>) => {
    actions.updateSettings({ breakPreferences: { ...settings.breakPreferences, ...patch } });
  };

  const setEnergy = (patch: Partial<UserSettings['energyPreferences']>) => {
    actions.updateSettings({ energyPreferences: { ...settings.energyPreferences, ...patch } });
  };

  const invalidFrame = timeToMinutes(settings.sleepTime) <= timeToMinutes(settings.wakeUpTime);
  const invalidWindow =
    timeToMinutes(settings.planningEndTime) <= timeToMinutes(settings.planningStartTime);

  const jumpTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const readFile = async (file: File) => {
    const text = await file.text();
    setPendingImport({ name: file.name, text });
    setImportErrors([]);
  };

  const confirmImport = () => {
    if (!pendingImport) return;
    const result = actions.importFromJSON(pendingImport.text);
    if (result.ok) {
      setPendingImport(null);
    } else {
      setImportErrors(result.errors ?? ['导入失败']);
    }
  };

  const confirmClear = () => {
    if (clearWord.trim().toUpperCase() !== 'CLEAR') return;
    actions.clearAll();
    setClearOpen(false);
    setClearWord('');
  };

  return (
    <div className="df-page df-settings-page">
      <header className="df-page-head">
        <div className="df-page-head__title">
          <span className="df-kicker">06 / SETTINGS / 设置</span>
          <h1>
            THE <em>FRAME.</em>
          </h1>
          <p>定义作息、可规划时间与节奏。所有修改自动保存在本机浏览器。</p>
        </div>
        <div className="df-page-head__side">
          <Badge tone="ink">AUTO-SAVED / 自动保存</Badge>
          <Link className="df-btn df-btn--outline" to="/setup">
            <span className="df-btn__label">GUIDED SETUP</span>
            <span className="df-btn__sub">重新引导</span>
          </Link>
        </div>
      </header>

      <div className="df-settings__grid">
        <aside className="df-settings__index">
          <span className="df-kicker">INDEX / 目录</span>
          <a
            href="#routine"
            onClick={(event) => {
              event.preventDefault();
              jumpTo('routine');
            }}
          >
            <span>01</span>ROUTINE / 作息
          </a>
          <a
            href="#planning"
            onClick={(event) => {
              event.preventDefault();
              jumpTo('planning');
            }}
          >
            <span>02</span>PLANNING / 规划
          </a>
          <a
            href="#data"
            onClick={(event) => {
              event.preventDefault();
              jumpTo('data');
            }}
          >
            <span>03</span>DATA / 数据
          </a>
          <div className="df-settings__facts">
            <span>SCHEMA V{data.schemaVersion}</span>
            <span>{data.tasks.length} TASKS</span>
            <span>{data.events.length} EVENTS</span>
            <span>{data.blocks.length} BLOCKS</span>
          </div>
        </aside>

        <div className="df-settings__sections">
          <section className="df-settings__section" id="routine">
            <div className="df-settings__head">
              <span className="df-settings__num">01</span>
              <div>
                <h2>ROUTINE</h2>
                <p>起床、睡眠与用餐是不可被任务占用的硬边界。</p>
              </div>
            </div>

            <div className="df-form__row">
              <Field en="WAKE UP" zh="起床时间" hint="最早可安排时间。">
                <input
                  type="time"
                  className="df-input df-input--time"
                  value={settings.wakeUpTime}
                  onChange={(event) => setTime('wakeUpTime', event.target.value)}
                />
              </Field>
              <Field en="SLEEP" zh="睡眠时间" hint="系统绝不安排任务到这里。">
                <input
                  type="time"
                  className="df-input df-input--time"
                  value={settings.sleepTime}
                  onChange={(event) => setTime('sleepTime', event.target.value)}
                />
              </Field>
            </div>
            {invalidFrame ? <p className="df-form__error">睡眠时间必须晚于起床时间。</p> : null}

            <div className="df-meals">
              {settings.mealTimes.map((meal) => (
                <div className="df-meal" key={meal.id}>
                  <Toggle
                    checked={meal.enabled}
                    onChange={(enabled) => setMeal(meal.id, { enabled })}
                    label={meal.label}
                    description={meal.enabled ? 'HARD BLOCK' : 'DISABLED'}
                  />
                  <div className="df-meal__times">
                    <input
                      type="time"
                      className="df-input df-input--time"
                      value={meal.start}
                      disabled={!meal.enabled}
                      onChange={(event) => setMeal(meal.id, { start: event.target.value })}
                      aria-label={`${meal.label} 开始`}
                    />
                    <span>→</span>
                    <input
                      type="time"
                      className="df-input df-input--time"
                      value={meal.end}
                      disabled={!meal.enabled}
                      onChange={(event) => setMeal(meal.id, { end: event.target.value })}
                      aria-label={`${meal.label} 结束`}
                    />
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="df-settings__section" id="planning">
            <div className="df-settings__head">
              <span className="df-settings__num">02</span>
              <div>
                <h2>PLANNING</h2>
                <p>可规划窗口、自由时间保护、负荷上限、休息与精力偏好。</p>
              </div>
            </div>

            <div className="df-form__row">
              <Field en="PLANNING START" zh="可规划开始">
                <input
                  type="time"
                  className="df-input df-input--time"
                  value={settings.planningStartTime}
                  onChange={(event) => setTime('planningStartTime', event.target.value)}
                />
              </Field>
              <Field en="PLANNING END" zh="可规划结束">
                <input
                  type="time"
                  className="df-input df-input--time"
                  value={settings.planningEndTime}
                  onChange={(event) => setTime('planningEndTime', event.target.value)}
                />
              </Field>
            </div>
            {invalidWindow ? (
              <p className="df-form__error">可规划结束时间必须晚于开始时间。</p>
            ) : null}

            <Field
              en="PROTECTED FREE TIME"
              zh="每日保留自由时间"
              hint="系统会预留这段时间，不用任务填满。"
            >
              <div className="df-range">
                <input
                  type="range"
                  min={0}
                  max={240}
                  step={15}
                  value={settings.preferredFreeTime}
                  onChange={(event) =>
                    actions.updateSettings({ preferredFreeTime: Number(event.target.value) })
                  }
                />
                <output>{formatDuration(settings.preferredFreeTime)}</output>
              </div>
            </Field>

            <Field
              en="DAILY TASK LOAD"
              zh="每日任务负荷偏好"
              hint="当天任务分钟数的软上限。0 表示不设上限。"
            >
              <div className="df-range">
                <input
                  type="range"
                  min={0}
                  max={720}
                  step={30}
                  value={settings.workloadPreference.dailyLimitMinutes}
                  onChange={(event) =>
                    actions.updateSettings({
                      workloadPreference: { dailyLimitMinutes: Number(event.target.value) },
                    })
                  }
                />
                <output>
                  {settings.workloadPreference.dailyLimitMinutes === 0
                    ? 'NO LIMIT'
                    : formatDuration(settings.workloadPreference.dailyLimitMinutes)}
                </output>
              </div>
            </Field>

            <div className="df-settings__subhead">
              <span className="df-kicker">BREAKS / 休息</span>
              <Toggle
                checked={settings.breakPreferences.enabled}
                onChange={(enabled) => setBreak({ enabled })}
                label="自动插入休息"
                description="连续任务达到间隔后插入短暂休息。"
              />
            </div>
            <div className="df-form__row">
              <Field en="INTERVAL" zh="休息间隔">
                <div className="df-range">
                  <input
                    type="range"
                    min={30}
                    max={180}
                    step={15}
                    disabled={!settings.breakPreferences.enabled}
                    value={settings.breakPreferences.intervalMinutes}
                    onChange={(event) => setBreak({ intervalMinutes: Number(event.target.value) })}
                  />
                  <output>{settings.breakPreferences.intervalMinutes} MIN</output>
                </div>
              </Field>
              <Field en="DURATION" zh="休息时长">
                <div className="df-range">
                  <input
                    type="range"
                    min={5}
                    max={30}
                    step={5}
                    disabled={!settings.breakPreferences.enabled}
                    value={settings.breakPreferences.durationMinutes}
                    onChange={(event) => setBreak({ durationMinutes: Number(event.target.value) })}
                  />
                  <output>{settings.breakPreferences.durationMinutes} MIN</output>
                </div>
              </Field>
            </div>

            <div className="df-settings__subhead">
              <span className="df-kicker">ENERGY / 精力</span>
              <p className="df-muted">高精力任务会被优先放进这个时间段。</p>
            </div>
            <div className="df-form__row">
              <Field en="PEAK START" zh="高精力开始">
                <input
                  type="time"
                  className="df-input df-input--time"
                  value={settings.energyPreferences.peakStart}
                  onChange={(event) => setEnergy({ peakStart: event.target.value })}
                />
              </Field>
              <Field en="PEAK END" zh="高精力结束">
                <input
                  type="time"
                  className="df-input df-input--time"
                  value={settings.energyPreferences.peakEnd}
                  onChange={(event) => setEnergy({ peakEnd: event.target.value })}
                />
              </Field>
            </div>
          </section>

          <section className="df-settings__section" id="data">
            <div className="df-settings__head">
              <span className="df-settings__num">03</span>
              <div>
                <h2>DATA</h2>
                <p>导出、导入或清空本地数据。不同浏览器的数据彼此独立。</p>
              </div>
            </div>

            <div className="df-data-grid">
              <div>
                <span className="df-kicker">EXPORT / 导出</span>
                <p className="df-muted">下载完整 JSON 备份，包含任务、固定事项、时间块与设置。</p>
                <Btn label="EXPORT JSON" sub="导出数据" variant="ink" onClick={actions.exportJSON} />
              </div>
              <div>
                <span className="df-kicker">IMPORT / 导入</span>
                <p className="df-muted">导入会校验 schemaVersion 与数据格式，并替换当前全部数据。</p>
                <input
                  ref={fileRef}
                  type="file"
                  accept="application/json,.json"
                  className="df-file-input"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    if (file) void readFile(file);
                    event.target.value = '';
                  }}
                />
                <Btn
                  label="SELECT FILE"
                  sub="选择 JSON"
                  variant="outline"
                  onClick={() => fileRef.current?.click()}
                />
              </div>
              <div>
                <span className="df-kicker">SAMPLE / 示例数据</span>
                <p className="df-muted">
                  {data.meta.sampleDataLoaded
                    ? '当前包含示例数据，可一键移除，不影响你自己的任务。'
                    : '载入一组带 SAMPLE 标记的任务与固定事项，用于体验排程。'}
                </p>
                {data.meta.sampleDataLoaded ? (
                  <Btn label="REMOVE SAMPLE" sub="移除示例" variant="outline" onClick={actions.removeSample} />
                ) : (
                  <Btn label="LOAD SAMPLE" sub="载入示例" variant="outline" onClick={actions.loadSample} />
                )}
              </div>
            </div>

            <div className="df-danger">
              <div>
                <span className="df-kicker">CLEAR LOCAL DATA / 清空本地数据</span>
                <p>
                  清空后无法恢复，除非事先导出。此操作会删除任务、固定事项、时间块与所有设置，
                  并重新进入初始设置。
                </p>
              </div>
              <Btn
                label="CLEAR ALL"
                sub="清空全部"
                variant="red"
                onClick={() => {
                  setClearWord('');
                  setClearOpen(true);
                }}
              />
            </div>

            <p className="df-rail__note">
              LOCALSTORAGE · schemaVersion {data.schemaVersion} · 数据不会上传到 GitHub 或任何服务器。
            </p>
          </section>
        </div>
      </div>

      <Modal
        open={Boolean(pendingImport)}
        onClose={() => setPendingImport(null)}
        kicker="IMPORT / 导入"
        title="替换当前全部数据？"
        footer={
          <>
            <span className="df-spacer" />
            <Btn label="CANCEL" sub="取消" variant="outline" onClick={() => setPendingImport(null)} />
            <Btn label="IMPORT" sub="确认导入" variant="red" onClick={confirmImport} />
          </>
        }
      >
        <p className="df-muted">
          {pendingImport?.name} 将被读取并校验。导入成功后，当前浏览器中的任务、固定事项、
          时间块与设置会被完整替换。
        </p>
        {importErrors.length > 0 ? (
          <ul className="df-error-list">
            {importErrors.map((error) => (
              <li key={error}>{error}</li>
            ))}
          </ul>
        ) : null}
      </Modal>

      <Modal
        open={clearOpen}
        onClose={() => setClearOpen(false)}
        kicker="DESTRUCTIVE ACTION / 危险操作"
        title="确认清空本地数据"
        footer={
          <>
            <span className="df-spacer" />
            <Btn label="CANCEL" sub="取消" variant="outline" onClick={() => setClearOpen(false)} />
            <Btn
              label="CLEAR EVERYTHING"
              sub="永久删除"
              variant="red"
              disabled={clearWord.trim().toUpperCase() !== 'CLEAR'}
              onClick={confirmClear}
            />
          </>
        }
      >
        <p>
          这一步不可撤销。建议先导出 JSON 备份。请输入 <strong>CLEAR</strong> 以确认：
        </p>
        <input
          className="df-input"
          value={clearWord}
          onChange={(event) => setClearWord(event.target.value)}
          placeholder="CLEAR"
          autoFocus
          aria-label="输入 CLEAR 确认清空"
        />
        <p className="df-field__error">
          此操作会删除全部任务、固定事项、时间块、设置，并返回初始设置流程。
        </p>
      </Modal>
    </div>
  );
}
