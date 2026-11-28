import { useEffect, useState } from 'react';
import type { ConstraintLevel, Event, EventType, RecurrenceFrequency } from '../../types';
import { useData } from '../../state/DataContext';
import { todayISO } from '../../utils/time';
import { Btn, Chips, Field, Segmented } from '../ui/Primitives';
import { Modal } from '../ui/Modal';

interface FormState {
  title: string;
  type: EventType;
  startTime: string;
  endTime: string;
  constraint: ConstraintLevel;
  frequency: RecurrenceFrequency;
  weekdays: string[];
  startDate: string;
  endDate: string;
  notes: string;
}

const TYPE_OPTIONS = [
  { value: 'class', label: 'CLASS / 课程' },
  { value: 'meeting', label: 'MEETING / 会议' },
  { value: 'work', label: 'WORK / 工作' },
  { value: 'meal', label: 'MEAL / 用餐' },
  { value: 'personal', label: 'PERSONAL / 私人' },
  { value: 'other', label: 'OTHER / 其他' },
];

const WEEKDAYS = [
  { value: '1', label: 'MON' },
  { value: '2', label: 'TUE' },
  { value: '3', label: 'WED' },
  { value: '4', label: 'THU' },
  { value: '5', label: 'FRI' },
  { value: '6', label: 'SAT' },
  { value: '0', label: 'SUN' },
];

function emptyForm(date = todayISO(), start = '09:00', end = '10:00'): FormState {
  return {
    title: '',
    type: 'work',
    startTime: start,
    endTime: end,
    constraint: 'hard',
    frequency: 'none',
    weekdays: [],
    startDate: date,
    endDate: '',
    notes: '',
  };
}

function fromEvent(event: Event): FormState {
  return {
    title: event.title,
    type: event.type,
    startTime: event.startTime,
    endTime: event.endTime,
    constraint: event.constraintLevel,
    frequency: event.recurrence.frequency,
    weekdays: event.recurrence.weekdays.map(String),
    startDate: event.startDate,
    endDate: event.endDate ?? '',
    notes: event.notes,
  };
}

export function EventForm({
  open,
  event,
  initialDate,
  initialStart,
  initialEnd,
  onClose,
}: {
  open: boolean;
  event?: Event | null;
  initialDate?: string;
  initialStart?: string;
  initialEnd?: string;
  onClose: () => void;
}) {
  const { actions } = useData();
  const [form, setForm] = useState<FormState>(() =>
    event ? fromEvent(event) : emptyForm(initialDate, initialStart, initialEnd),
  );
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setForm(event ? fromEvent(event) : emptyForm(initialDate, initialStart, initialEnd));
    setError('');
  }, [open, event, initialDate, initialStart, initialEnd]);

  const patch = (next: Partial<FormState>) => setForm((current) => ({ ...current, ...next }));

  const submit = () => {
    if (!form.title.trim()) {
      setError('请填写固定事项名称。');
      return;
    }
    if (form.endTime <= form.startTime) {
      setError('结束时间必须晚于开始时间。');
      return;
    }
    if (form.frequency === 'weekly' && form.weekdays.length === 0) {
      setError('每周重复至少需要选择一天。');
      return;
    }
    if (form.endDate && form.endDate < form.startDate) {
      setError('结束日期不能早于开始日期。');
      return;
    }
    const payload = {
      title: form.title.trim(),
      type: form.type,
      startTime: form.startTime,
      endTime: form.endTime,
      constraintLevel: form.constraint,
      recurrence: {
        frequency: form.frequency,
        weekdays: form.weekdays.map(Number).sort((a, b) => a - b),
      },
      startDate: form.startDate,
      endDate: form.endDate || null,
      notes: form.notes,
    };
    if (event) {
      actions.updateEvent(event.id, payload);
    } else {
      actions.addEvent(payload);
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      kicker={event ? 'EDIT FIXED EVENT / 编辑固定事项' : 'NEW FIXED EVENT / 新建固定事项'}
      title={event ? event.title : '固定不可变的时间'}
      wide
      footer={
        <>
          {event ? (
            <Btn
              label="DELETE"
              sub="删除"
              variant="ghost"
              onClick={() => {
                if (window.confirm('确定删除这个固定事项？')) {
                  actions.deleteEvent(event.id);
                  onClose();
                }
              }}
            />
          ) : null}
          <span className="df-spacer" />
          <Btn label="CANCEL" sub="取消" variant="outline" onClick={onClose} />
          <Btn label="SAVE EVENT" sub="保存" variant="red" type="submit" form="event-form" />
        </>
      }
    >
      <form
        id="event-form"
        className="df-form"
        onSubmit={(submitEvent) => {
          submitEvent.preventDefault();
          submit();
        }}
      >
        <div className="df-form__row">
          <Field en="TITLE" zh="名称" htmlFor="event-title">
            <input
              id="event-title"
              className="df-input"
              value={form.title}
              onChange={(changeEvent) => patch({ title: changeEvent.target.value })}
              placeholder="例如：线性代数课 / 周会"
              autoFocus
              maxLength={80}
            />
          </Field>
          <Field en="TYPE" zh="类型" htmlFor="event-type">
            <select
              id="event-type"
              className="df-input"
              value={form.type}
              onChange={(changeEvent) => patch({ type: changeEvent.target.value as EventType })}
            >
              {TYPE_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="df-form__row">
          <Field en="START" zh="开始时间" htmlFor="event-start">
            <input
              id="event-start"
              className="df-input"
              type="time"
              value={form.startTime}
              onChange={(changeEvent) => patch({ startTime: changeEvent.target.value })}
            />
          </Field>
          <Field en="END" zh="结束时间" htmlFor="event-end">
            <input
              id="event-end"
              className="df-input"
              type="time"
              value={form.endTime}
              onChange={(changeEvent) => patch({ endTime: changeEvent.target.value })}
            />
          </Field>
        </div>

        <Field en="CONSTRAINT" zh="约束级别" hint="HARD 事项不会被排程覆盖；SOFT 事项可被占用但会提示。">
          <Segmented
            options={[
              { value: 'hard', label: 'HARD / 硬约束' },
              { value: 'soft', label: 'SOFT / 软约束' },
            ]}
            value={form.constraint}
            onChange={(value) => patch({ constraint: value as ConstraintLevel })}
          />
        </Field>

        <div className="df-form__row">
          <Field en="RECURRENCE" zh="重复方式">
            <Segmented
              options={[
                { value: 'none', label: 'ONCE / 单次' },
                { value: 'daily', label: 'DAILY / 每天' },
                { value: 'weekly', label: 'WEEKLY / 每周' },
              ]}
              value={form.frequency}
              onChange={(value) => patch({ frequency: value as RecurrenceFrequency })}
            />
          </Field>
          <Field en="FROM" zh="生效开始日期" htmlFor="event-from">
            <input
              id="event-from"
              className="df-input"
              type="date"
              value={form.startDate}
              onChange={(changeEvent) => patch({ startDate: changeEvent.target.value })}
            />
          </Field>
        </div>

        {form.frequency === 'weekly' ? (
          <Field en="WEEKDAYS" zh="重复星期">
            <Chips
              options={WEEKDAYS}
              value={form.weekdays}
              onChange={(next) => patch({ weekdays: next })}
              ariaLabel="每周重复的星期"
            />
          </Field>
        ) : null}

        <Field en="UNTIL" zh="生效结束日期" hint="留空表示一直重复。">
          <input
            className="df-input"
            type="date"
            value={form.endDate}
            onChange={(changeEvent) => patch({ endDate: changeEvent.target.value })}
          />
        </Field>

        <Field en="NOTES" zh="备注" htmlFor="event-notes">
          <textarea
            id="event-notes"
            className="df-input df-input--area"
            rows={2}
            value={form.notes}
            onChange={(changeEvent) => patch({ notes: changeEvent.target.value })}
            placeholder="地点、参与人或其他说明…"
          />
        </Field>

        {error ? <p className="df-form__error">{error}</p> : null}
      </form>
    </Modal>
  );
}
