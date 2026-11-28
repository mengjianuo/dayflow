import { useEffect, useState } from 'react';
import type { CompletionMode, Task, TaskCategory, TaskStatus, TimeSlotPreference, UrgencySource } from '../../types';
import { useData } from '../../state/DataContext';
import { recommendUrgency } from '../../services/factories';
import { todayISO } from '../../utils/time';
import { Badge, Btn, Chips, Field, Scale, Toggle } from '../ui/Primitives';
import { Modal } from '../ui/Modal';

interface FormState {
  title: string;
  category: TaskCategory;
  duration: number;
  deadline: string;
  urgency: number;
  urgencySource: UrgencySource;
  importance: number;
  energy: number;
  mode: CompletionMode;
  allowPostponement: boolean;
  allowEarly: boolean;
  requiresPreparation: boolean;
  slots: string[];
  status: TaskStatus;
  notes: string;
}

const CATEGORY_OPTIONS = [
  { value: 'study', label: 'STUDY / 学习' },
  { value: 'work', label: 'WORK / 工作' },
  { value: 'life', label: 'LIFE / 生活' },
  { value: 'health', label: 'HEALTH / 健康' },
  { value: 'other', label: 'OTHER / 其他' },
];

const SLOT_OPTIONS = [
  { value: 'morning', label: 'MORNING / 上午' },
  { value: 'afternoon', label: 'AFTERNOON / 下午' },
  { value: 'evening', label: 'EVENING / 晚间' },
  { value: 'anytime', label: 'ANY TIME / 不限' },
];

const STATUS_OPTIONS = [
  { value: 'inbox', label: 'INBOX / 收集箱' },
  { value: 'scheduled', label: 'SCHEDULED / 已安排' },
  { value: 'in-progress', label: 'IN PROGRESS / 进行中' },
  { value: 'completed', label: 'COMPLETED / 已完成' },
  { value: 'postponed', label: 'POSTPONED / 已延期' },
  { value: 'cancelled', label: 'CANCELLED / 已取消' },
];

const MODES: Array<{ value: CompletionMode; title: string; desc: string }> = [
  { value: 'single', title: 'SINGLE', desc: '必须一次完成，不可拆分' },
  { value: 'prefer-continuous', title: 'CONTINUOUS', desc: '优先连续，必要时允许拆分' },
  { value: 'splittable', title: 'SPLITTABLE', desc: '允许按空档自由拆分（最多 3 段）' },
];

function emptyForm(): FormState {
  return {
    title: '',
    category: 'work',
    duration: 60,
    deadline: '',
    urgency: 2,
    urgencySource: 'auto',
    importance: 3,
    energy: 3,
    mode: 'prefer-continuous',
    allowPostponement: true,
    allowEarly: true,
    requiresPreparation: false,
    slots: ['anytime'],
    status: 'inbox',
    notes: '',
  };
}

function fromTask(task: Task): FormState {
  return {
    title: task.title,
    category: task.category,
    duration: task.estimatedDuration,
    deadline: task.deadline ?? '',
    urgency: task.urgency,
    urgencySource: task.urgencySource,
    importance: task.importance,
    energy: task.energyDemand,
    mode: task.completionMode,
    allowPostponement: task.allowPostponement,
    allowEarly: task.allowEarlyScheduling,
    requiresPreparation: task.requiresPreparation,
    slots: task.preferredTimeSlots.length ? task.preferredTimeSlots : ['anytime'],
    status: task.status,
    notes: task.notes,
  };
}

export function TaskForm({
  open,
  task,
  onClose,
}: {
  open: boolean;
  task?: Task | null;
  onClose: () => void;
}) {
  const { actions } = useData();
  const [form, setForm] = useState<FormState>(() => (task ? fromTask(task) : emptyForm()));
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(task ? fromTask(task) : emptyForm());
    setError('');
  }, [open, task]);

  const patch = (next: Partial<FormState>) => setForm((current) => ({ ...current, ...next }));

  const handleDeadline = (value: string) => {
    setForm((current) => ({
      ...current,
      deadline: value,
      urgency:
        current.urgencySource === 'auto'
          ? recommendUrgency(value || null, todayISO())
          : current.urgency,
    }));
  };

  const submit = () => {
    if (!form.title.trim()) {
      setError('请填写任务名称。');
      return;
    }
    if (!Number.isFinite(form.duration) || form.duration < 15) {
      setError('预计耗时至少为 15 分钟。');
      return;
    }
    const payload = {
      title: form.title.trim(),
      category: form.category,
      estimatedDuration: Math.min(720, Math.round(form.duration)),
      deadline: form.deadline || null,
      urgency: form.urgency,
      urgencySource: form.urgencySource,
      importance: form.importance,
      energyDemand: form.energy,
      completionMode: form.mode,
      allowPostponement: form.allowPostponement,
      allowEarlyScheduling: form.allowEarly,
      requiresPreparation: form.requiresPreparation,
      preferredTimeSlots: form.slots as TimeSlotPreference[],
      status: form.status,
      notes: form.notes,
    };
    if (task) {
      actions.updateTask(task.id, payload);
    } else {
      actions.addTask({ ...payload, status: 'inbox' });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      kicker={task ? 'EDIT TASK / 编辑任务' : 'NEW TASK / 新建任务'}
      title={task ? task.title : '定义一个任务'}
      wide
      footer={
        <>
          {task ? (
            <Btn
              label="DELETE"
              sub="删除"
              variant="ghost"
              onClick={() => {
                if (window.confirm('确定删除这个任务及其所有时间块？')) {
                  actions.deleteTask(task.id);
                  onClose();
                }
              }}
            />
          ) : null}
          <span className="df-spacer" />
          <Btn label="CANCEL" sub="取消" variant="outline" onClick={onClose} />
          <Btn label="SAVE TASK" sub="保存" variant="red" type="submit" form="task-form" />
        </>
      }
    >
      <form
        id="task-form"
        className="df-form"
        onSubmit={(event) => {
          event.preventDefault();
          submit();
        }}
      >
        <div className="df-form__row">
          <Field en="TITLE" zh="任务名称" htmlFor="task-title">
            <input
              id="task-title"
              className="df-input"
              value={form.title}
              onChange={(event) => patch({ title: event.target.value })}
              placeholder="例如：完成项目提案"
              autoFocus
              maxLength={80}
            />
          </Field>
          <Field en="CATEGORY" zh="分类" htmlFor="task-category">
            <select
              id="task-category"
              className="df-input"
              value={form.category}
              onChange={(event) => patch({ category: event.target.value as TaskCategory })}
            >
              {CATEGORY_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="df-form__row">
          <Field en="DURATION" zh="预计耗时" hint="15–720 分钟，排程按真实时长占位。">
            <div className="df-duration">
              <input
                className="df-input"
                type="number"
                min={15}
                max={720}
                step={15}
                value={form.duration}
                onChange={(event) => patch({ duration: Number(event.target.value) })}
              />
              <span className="df-duration__unit">MIN</span>
            </div>
            <div className="df-presets">
              {[15, 30, 45, 60, 90, 120].map((minutes) => (
                <button
                  type="button"
                  key={minutes}
                  className={`df-preset ${form.duration === minutes ? 'is-active' : ''}`}
                  onClick={() => patch({ duration: minutes })}
                >
                  {minutes}
                </button>
              ))}
            </div>
          </Field>
          <Field en="DEADLINE" zh="截止日期" hint="可选。留空表示没有硬性截止日期。">
            <input
              className="df-input"
              type="date"
              value={form.deadline}
              onChange={(event) => handleDeadline(event.target.value)}
            />
          </Field>
        </div>

        <div className="df-form__row">
          <Field
            en="URGENCY"
            zh="紧急程度"
            hint={
              form.urgencySource === 'auto'
                ? '当前为系统按截止日期自动推荐，改动滑块即转为手动。'
                : '当前为手动设定，系统不会覆盖。'
            }
          >
            <div className="df-inline">
              <Scale value={form.urgency} onChange={(n) => patch({ urgency: n, urgencySource: 'manual' })} low="LOW" high="HIGH" name="紧急程度" />
              <Badge tone={form.urgencySource === 'auto' ? 'blue' : 'ink'}>
                {form.urgencySource === 'auto' ? 'AUTO' : 'MANUAL'}
              </Badge>
            </div>
            <button
              type="button"
              className="df-mini-link"
              onClick={() =>
                patch({
                  urgencySource: 'auto',
                  urgency: recommendUrgency(form.deadline || null, todayISO()),
                })
              }
            >
              RE-CALCULATE FROM DEADLINE / 由截止日期重算
            </button>
          </Field>
          <Field en="IMPORTANCE" zh="重要程度">
            <Scale value={form.importance} onChange={(n) => patch({ importance: n })} low="LOW" high="HIGH" name="重要程度" />
          </Field>
        </div>

        <div className="df-form__row">
          <Field en="ENERGY DEMAND" zh="精力消耗" hint="高精力任务会被优先放在你的高能时段。">
            <Scale value={form.energy} onChange={(n) => patch({ energy: n })} low="LIGHT" high="INTENSE" name="精力消耗" />
          </Field>
          <Field en="PREFERRED TIME" zh="偏好时段" hint="软偏好，不会阻止任务被安排在其他时段。">
            <Chips
              options={SLOT_OPTIONS}
              value={form.slots}
              exclusive="anytime"
              onChange={(next) => patch({ slots: next })}
              ariaLabel="偏好时段"
            />
          </Field>
        </div>

        <Field en="COMPLETION MODE" zh="完成方式">
          <div className="df-mode-grid">
            {MODES.map((mode) => (
              <button
                type="button"
                key={mode.value}
                className={`df-mode ${form.mode === mode.value ? 'is-active' : ''}`}
                onClick={() => patch({ mode: mode.value })}
              >
                <strong>{mode.title}</strong>
                <span>{mode.desc}</span>
              </button>
            ))}
          </div>
        </Field>

        <div className="df-form__row df-form__row--tight">
          <Toggle
            checked={form.allowPostponement}
            onChange={(next) => patch({ allowPostponement: next })}
            label="允许延期 / Allow postponement"
            description="排不下时可以移到之后，而不是强行塞进今天。"
          />
          <Toggle
            checked={form.allowEarly}
            onChange={(next) => patch({ allowEarly: next })}
            label="允许提前安排 / Allow early"
            description="关闭后，任务只会在截止日期当天进入排程。"
          />
        </div>

        <div className="df-form__row df-form__row--tight">
          <Toggle
            checked={form.requiresPreparation}
            onChange={(next) => patch({ requiresPreparation: next })}
            label="需要额外准备时间 / Preparation"
            description="在任务前额外占用 15 分钟准备块。"
          />
          {task ? (
            <Field en="STATUS" zh="任务状态" htmlFor="task-status">
              <select
                id="task-status"
                className="df-input"
                value={form.status}
                onChange={(event) => patch({ status: event.target.value as TaskStatus })}
              >
                {STATUS_OPTIONS.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
        </div>

        <Field en="NOTES" zh="备注" htmlFor="task-notes">
          <textarea
            id="task-notes"
            className="df-input df-input--area"
            rows={3}
            value={form.notes}
            onChange={(event) => patch({ notes: event.target.value })}
            placeholder="补充说明、链接或验收标准…"
          />
        </Field>

        {error ? <p className="df-form__error">{error}</p> : null}
      </form>
    </Modal>
  );
}
