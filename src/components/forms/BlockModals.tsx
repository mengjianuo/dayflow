import { useEffect, useState } from 'react';
import type { ScheduleBlock, Task } from '../../types';
import { useData } from '../../state/DataContext';
import { blockMinutes } from '../../algorithms/analyze';
import { formatDuration, isClockTime, minutesToTime, timeToMinutes } from '../../utils/time';
import { Badge, Btn } from '../ui/Primitives';
import { Modal } from '../ui/Modal';

export function BlockDetailModal({
  block: incomingBlock,
  task: incomingTask,
  onClose,
  onOpenTask,
}: {
  block: ScheduleBlock | null;
  task?: Task;
  onClose: () => void;
  onOpenTask?: (task: Task) => void;
}) {
  const { data, actions } = useData();
  const block = incomingBlock
    ? (data.blocks.find((candidate) => candidate.id === incomingBlock.id) ?? incomingBlock)
    : null;
  const task = block?.taskId
    ? (data.tasks.find((candidate) => candidate.id === block.taskId) ?? incomingTask)
    : incomingTask;
  const [start, setStart] = useState('09:00');
  const [end, setEnd] = useState('10:00');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!incomingBlock) return;
    setStart(incomingBlock.startTime.slice(11, 16));
    setEnd(incomingBlock.endTime.slice(11, 16));
    setError('');
  }, [incomingBlock]);

  if (!block) return null;

  const sourceLabel =
    block.source === 'break'
      ? 'BREAK / 休息'
      : block.source === 'prep'
        ? 'PREP / 准备'
        : block.source === 'manual'
          ? 'MANUAL / 手动'
          : 'AUTO / 自动';

  const updateTime = () => {
    if (end <= start) {
      setError('结束时间必须晚于开始时间。');
      return;
    }
    actions.moveBlock(block.id, timeToMinutes(start));
    actions.resizeBlock(block.id, timeToMinutes(end));
    onClose();
  };

  return (
    <Modal
      open={Boolean(block)}
      onClose={onClose}
      kicker="TIME BLOCK / 时间块"
      title={task?.title ?? block.title ?? sourceLabel}
      footer={
        <>
          <Btn
            label="REMOVE"
            sub="移除安排"
            variant="ghost"
            onClick={() => {
              actions.deleteBlock(block.id);
              onClose();
            }}
          />
          <span className="df-spacer" />
          <Btn label="CLOSE" sub="关闭" variant="outline" onClick={onClose} />
        </>
      }
    >
      <div className="df-block-detail">
        <div className="df-block-detail__tags">
          <Badge tone={block.source === 'manual' ? 'ink' : 'red'}>{sourceLabel}</Badge>
          {block.isLocked ? <Badge tone="ink">LOCKED / 已锁定</Badge> : null}
          {block.status === 'completed' ? <Badge tone="red">DONE / 已完成</Badge> : null}
          {block.isManuallyEdited ? <Badge tone="muted">EDITED / 已手动调整</Badge> : null}
        </div>

        <div className="df-block-detail__time">
          <span>{block.startTime.slice(11, 16)}</span>
          <span className="df-block-detail__arrow">→</span>
          <span>{block.endTime.slice(11, 16)}</span>
          <em>{formatDuration(blockMinutes(block))}</em>
        </div>

        {task ? (
          <dl className="df-detail-list">
            <div>
              <dt>CATEGORY</dt>
              <dd>{task.category.toUpperCase()}</dd>
            </div>
            <div>
              <dt>URGENCY</dt>
              <dd>{task.urgency} / 5</dd>
            </div>
            <div>
              <dt>IMPORTANCE</dt>
              <dd>{task.importance} / 5</dd>
            </div>
            <div>
              <dt>ENERGY</dt>
              <dd>{task.energyDemand} / 5</dd>
            </div>
            <div>
              <dt>MODE</dt>
              <dd>{task.completionMode.toUpperCase()}</dd>
            </div>
            <div>
              <dt>DEADLINE</dt>
              <dd>{task.deadline ?? '—'}</dd>
            </div>
          </dl>
        ) : null}

        <div className="df-block-detail__actions">
          <Btn
            label={block.isLocked ? 'UNLOCK' : 'LOCK BLOCK'}
            sub={block.isLocked ? '取消锁定' : '锁定时间'}
            variant="outline"
            size="sm"
            onClick={() => actions.toggleBlockLock(block.id)}
          />
          {block.taskId ? (
            block.status === 'completed' ? (
              <Btn
                label="REOPEN"
                sub="重新打开"
                variant="outline"
                size="sm"
                onClick={() => actions.uncompleteBlock(block.id)}
              />
            ) : (
              <Btn
                label="MARK DONE"
                sub="标记完成"
                variant="red"
                size="sm"
                onClick={() => {
                  actions.completeBlock(block.id);
                  onClose();
                }}
              />
            )
          ) : null}
          {task && onOpenTask ? (
            <Btn
              label="EDIT TASK"
              sub="编辑任务"
              variant="outline"
              size="sm"
              onClick={() => {
                onOpenTask(task);
                onClose();
              }}
            />
          ) : null}
        </div>

        <div className="df-block-detail__time-edit">
          <span className="df-kicker">ADJUST TIME / 调整时间</span>
          <div className="df-inline">
            <input
              type="time"
              className="df-input df-input--time"
              value={start}
              onChange={(event) => setStart(event.target.value)}
              aria-label="开始时间"
            />
            <span>→</span>
            <input
              type="time"
              className="df-input df-input--time"
              value={end}
              onChange={(event) => setEnd(event.target.value)}
              aria-label="结束时间"
            />
            <Btn label="APPLY" sub="应用" size="sm" variant="ink" onClick={updateTime} />
          </div>
          {error ? <p className="df-form__error">{error}</p> : null}
        </div>

        {block.source === 'manual' || block.source === 'auto' ? (
          <p className="df-block-detail__hint">
            {block.isLocked
              ? '锁定块在重新规划时会被完整保留。'
              : '拖动或调整时间后会自动标记为手动调整，并在重新规划时保留。'}
          </p>
        ) : null}
      </div>
    </Modal>
  );
}

export function CreateBlockModal({
  open,
  date,
  startMinutes,
  endMinutes,
  onClose,
  onCreateEvent,
}: {
  open: boolean;
  date: string;
  startMinutes: number;
  endMinutes: number;
  onClose: () => void;
  onCreateEvent: (start: string, end: string) => void;
}) {
  const { data, actions } = useData();
  const [mode, setMode] = useState<'task' | 'personal'>('task');
  const [taskId, setTaskId] = useState('');
  const [title, setTitle] = useState('');
  const [start, setStart] = useState(minutesToTime(startMinutes));
  const [duration, setDuration] = useState(Math.max(15, endMinutes - startMinutes));

  useEffect(() => {
    if (!open) return;
    setMode('task');
    setTaskId('');
    setTitle('');
    setStart(minutesToTime(startMinutes));
    setDuration(Math.max(15, endMinutes - startMinutes));
  }, [open, startMinutes, endMinutes]);

  const activeTasks = data.tasks.filter(
    (task) => task.status !== 'completed' && task.status !== 'cancelled',
  );
  const selectedTask = activeTasks.find((task) => task.id === taskId);

  const create = () => {
    if (!isClockTime(start)) return;
    if (mode === 'task' && !taskId) return;
    const safeDuration = Number.isFinite(duration) ? Math.max(15, duration) : 60;
    const startValue = Math.min(timeToMinutes(start), 1439 - 15);
    const endValue = Math.min(1439, startValue + safeDuration);
    if (mode === 'task') {
      if (!taskId) return;
      actions.addBlock({
        taskId,
        date,
        startMinutes: startValue,
        endMinutes: endValue,
        source: 'manual',
        isManuallyEdited: true,
      });
    } else {
      actions.addBlock({
        title: title.trim() || 'PERSONAL BLOCK',
        date,
        startMinutes: startValue,
        endMinutes: endValue,
        source: 'manual',
        isManuallyEdited: true,
      });
    }
    onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      kicker="NEW BLOCK / 新建时间块"
      title={`${date} · ${start}`}
      footer={
        <>
          <Btn
            label="FIXED EVENT"
            sub="改为固定事项"
            variant="ghost"
            onClick={() => {
              const safeDuration = Number.isFinite(duration) ? Math.max(15, duration) : 60;
              onCreateEvent(start, minutesToTime(timeToMinutes(start) + safeDuration));
              onClose();
            }}
          />
          <span className="df-spacer" />
          <Btn label="CANCEL" sub="取消" variant="outline" onClick={onClose} />
          <Btn
            label="ADD BLOCK"
            sub="添加"
            variant="red"
            disabled={mode === 'task' && !taskId}
            onClick={create}
          />
        </>
      }
    >
      <div className="df-form">
        <div className="df-segmented" role="group" aria-label="时间块类型">
          <button
            type="button"
            className={`df-segmented__item ${mode === 'task' ? 'is-active' : ''}`}
            onClick={() => setMode('task')}
          >
            TASK / 任务
          </button>
          <button
            type="button"
            className={`df-segmented__item ${mode === 'personal' ? 'is-active' : ''}`}
            onClick={() => setMode('personal')}
          >
            PERSONAL / 个人
          </button>
        </div>

        {mode === 'task' ? (
          <label className="df-field">
            <span className="df-field__head">
              <span className="df-field__en">TASK</span>
              <span className="df-field__zh">选择任务</span>
            </span>
            <select
              className="df-input"
              value={taskId}
              onChange={(event) => setTaskId(event.target.value)}
            >
              <option value="">— SELECT —</option>
              {activeTasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title} · {task.estimatedDuration}M
                </option>
              ))}
            </select>
            {selectedTask ? (
              <span className="df-field__hint">
                {selectedTask.status.toUpperCase()} · {selectedTask.completionMode.toUpperCase()} ·{' '}
                {selectedTask.estimatedDuration} 分钟
              </span>
            ) : null}
          </label>
        ) : (
          <label className="df-field">
            <span className="df-field__head">
              <span className="df-field__en">TITLE</span>
              <span className="df-field__zh">名称（可选）</span>
            </span>
            <input
              className="df-input"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="PERSONAL BLOCK"
              maxLength={60}
            />
          </label>
        )}

        <div className="df-form__row">
          <label className="df-field">
            <span className="df-field__head">
              <span className="df-field__en">START</span>
              <span className="df-field__zh">开始</span>
            </span>
            <input
              type="time"
              className="df-input"
              value={start}
              onChange={(event) => setStart(event.target.value)}
            />
          </label>
          <label className="df-field">
            <span className="df-field__head">
              <span className="df-field__en">DURATION</span>
              <span className="df-field__zh">时长（分钟）</span>
            </span>
            <input
              type="number"
              min={15}
              max={720}
              step={15}
              className="df-input"
              value={duration}
              onChange={(event) => setDuration(Number(event.target.value))}
            />
          </label>
        </div>

        <p className="df-field__hint">
          手动创建的时间块会以米白底黑框显示，并在重新规划时优先保留。
        </p>
      </div>
    </Modal>
  );
}
