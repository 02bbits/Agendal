import { useId, useState, type ReactElement } from "react";
import {
  BellIcon,
  CornerDownRightIcon,
  XIcon,
} from "../../../components/icons";
import { NumberStepper } from "../../../components/NumberStepper";
import {
  SelectDropdown,
  type SelectOption,
} from "../../../components/SelectDropdown";
import { SwipeToDelete } from "../../../components/SwipeToDelete";
import { t } from "../../../copy";
import { cx } from "../../../components/cx";
import type { TaskPatch } from "../../../domain/api";
import {
  MAX_REMINDERS,
  type Reminder,
  type ReminderAnchor,
  type Task,
  type TaskReminder,
  type TimeFormat,
} from "../../../domain/types";
import { SettingsRow } from "./SettingsRow";

export type ReminderUnitName = "minutes" | "hours" | "days" | "weeks";

export interface ParsedReminder {
  value: number;
  unit: ReminderUnitName;
}

export function parseReminderString(
  reminder: Reminder | null | undefined,
): ParsedReminder {
  if (!reminder || reminder === "none") {
    return { value: 10, unit: "minutes" };
  }
  if (reminder === "0m") {
    return { value: 0, unit: "minutes" };
  }
  const match = String(reminder).match(/^(\d+)([mhdw])$/);
  if (!match) {
    return { value: 10, unit: "minutes" };
  }
  const val = parseInt(match[1]!, 10);
  const u = match[2]!;
  const unit: ReminderUnitName =
    u === "m" ? "minutes" : u === "h" ? "hours" : u === "d" ? "days" : "weeks";
  return { value: val, unit };
}

export function formatReminderString(
  value: number,
  unit: ReminderUnitName,
): Reminder {
  const safeVal = Math.max(0, Math.floor(value));
  const u =
    unit === "minutes"
      ? "m"
      : unit === "hours"
        ? "h"
        : unit === "days"
          ? "d"
          : "w";
  return `${safeVal}${u}` as Reminder;
}

export function computeReminderPreview(
  dateStr: string | null,
  timeStr: string | null,
  value: number,
  unit: ReminderUnitName,
  timeFormat: TimeFormat = "24h",
  defaultTime: string = "09:00",
): string | null {
  if (!dateStr) return null;
  const time = timeStr || defaultTime;
  const [year, month, day] = dateStr.split("-").map(Number);
  const [hour, min] = time.split(":").map(Number);
  if (!year || !month || !day) return null;

  const date = new Date(year, month - 1, day, hour ?? 9, min ?? 0);
  let subtractMinutes = value;
  if (unit === "hours") subtractMinutes = value * 60;
  else if (unit === "days") subtractMinutes = value * 1440;
  else if (unit === "weeks") subtractMinutes = value * 10080;

  const targetDate = new Date(date.getTime() - subtractMinutes * 60 * 1000);

  const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
  const months = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const dName = days[targetDate.getDay()];
  const mName = months[targetDate.getMonth()];
  const dNum = targetDate.getDate();

  let formattedTime = `${String(targetDate.getHours()).padStart(2, "0")}:${String(
    targetDate.getMinutes(),
  ).padStart(2, "0")}`;
  if (timeFormat === "12h") {
    const h = targetDate.getHours();
    const m = String(targetDate.getMinutes()).padStart(2, "0");
    const ampm = h >= 12 ? "pm" : "am";
    const h12 = h % 12 === 0 ? 12 : h % 12;
    formattedTime = `${h12}:${m} ${ampm}`;
  }

  // Format without excess middle dots
  return `${dName}, ${dNum} ${mName}, ${formattedTime}`;
}

export interface CalendarReminderControlProps {
  task: Task;
  disabled?: boolean;
  blocked?: boolean;
  timeFormat?: TimeFormat;
  onSave: (patch: TaskPatch) => void;
  variant?: "panel" | "screen";
}

interface ActiveReminderCardData {
  key: string;
  anchor: "start" | "due";
  value: number;
  unit: ReminderUnitName;
  preview: string | null;
  anchorDisabled: boolean;
  onUpdate: (val: number, unit: ReminderUnitName) => void;
  onAnchorChange: (
    anchor: "start" | "due",
    val: number,
    unit: ReminderUnitName,
  ) => void;
  onRemove: () => void;
}

function ReminderCard({
  id,
  card,
  unitOptions,
  anchorOptions,
  canChooseAnchor,
}: {
  id: string;
  card: ActiveReminderCardData;
  unitOptions: ReadonlyArray<SelectOption<ReminderUnitName>>;
  anchorOptions: ReadonlyArray<SelectOption<"start" | "due">>;
  canChooseAnchor: boolean;
}) {
  const [prevVal, setPrevVal] = useState(card.value);
  const [val, setVal] = useState(card.value);
  if (card.value !== prevVal) {
    setPrevVal(card.value);
    setVal(card.value);
  }

  const [prevUnit, setPrevUnit] = useState(card.unit);
  const [unit, setUnit] = useState(card.unit);
  if (card.unit !== prevUnit) {
    setPrevUnit(card.unit);
    setUnit(card.unit);
  }

  const handleValChange = (nextVal: number) => {
    setVal(nextVal);
    card.onUpdate(nextVal, unit);
  };

  const handleUnitChange = (nextUnit: ReminderUnitName) => {
    setUnit(nextUnit);
    card.onUpdate(val, nextUnit);
  };

  const handleAnchorChange = (newAnchor: "start" | "due") => {
    card.onAnchorChange(newAnchor, val, unit);
  };

  return (
    <SwipeToDelete onDelete={card.onRemove}>
      <div className="grid grid-cols-[1fr_auto] items-center gap-2 rounded-box border border-separator/60 bg-fill/20 p-2.5 w-full sm:flex sm:flex-wrap sm:items-center">
        <div className="col-start-1 row-start-1 flex items-center gap-2 min-w-0 sm:contents">
          {/* Value Stepper */}
          <NumberStepper
            id={`${id}-val`}
            ariaLabel={t("task.reminder_value")}
            value={val}
            min={0}
            max={999}
            size="sm"
            placeholder={
              card.anchor === "due"
                ? t("task.at_due_short")
                : t("task.at_start_short")
            }
            inputClassName="w-12"
            onChange={handleValChange}
            decreaseLabel={t("common.decrease")}
            increaseLabel={t("common.increase")}
          />

          {/* Unit selector using system SelectDropdown */}
          <SelectDropdown<ReminderUnitName>
            label={t("task.unit_minutes")}
            hideLabel
            size="sm"
            options={unitOptions}
            value={unit}
            onChange={handleUnitChange}
            className="flex-1 min-w-0 sm:flex-none sm:w-32"
          />
        </div>

        {/* Anchor selector using system SelectDropdown (always rendered as dropdown, disabled if anchor cannot be changed) */}
        <SelectDropdown<"start" | "due">
          label={t("task.anchor_start")}
          hideLabel
          size="sm"
          options={anchorOptions}
          value={card.anchor}
          disabled={card.anchorDisabled || !canChooseAnchor}
          onChange={handleAnchorChange}
          className="col-start-1 col-span-2 row-start-2 w-full min-w-0 sm:order-1 sm:flex-1 sm:min-w-[150px] sm:max-w-[200px]"
        />

        {/* Delete button */}
        <button
          type="button"
          aria-label={t("task.remove_reminder")}
          onClick={card.onRemove}
          className="col-start-2 row-start-1 self-center sm:order-2 sm:ml-auto shrink-0 flex size-8 sm:size-9 cursor-pointer items-center justify-center rounded-full sm:rounded-lg bg-fill/60 sm:bg-transparent text-ink-secondary active:bg-error/15 active:text-error hover:bg-surface hover:text-ink transition-colors"
        >
          <XIcon size={16} />
        </button>

        {card.preview && (
          <div className="col-start-1 col-span-2 row-start-3 flex items-center gap-1.5 px-0.5 text-footnote text-ink-secondary sm:order-3 sm:basis-full sm:w-full">
            <CornerDownRightIcon
              size={14}
              className="text-ink-tertiary shrink-0"
            />
            <span>{card.preview}</span>
          </div>
        )}
      </div>
    </SwipeToDelete>
  );
}

/**
 * Calendar-style Notification & Reminder Control (#186, Google Calendar design):
 * - Clean row layout matching Project, Start date, Due, and Repeat.
 * - "+ Add notification" button right-aligned on the Reminder row.
 * - Custom touch-friendly number stepper with - / + buttons for mobile and desktop.
 * - Interactive anchor selector between start date and due date.
 * - Lucide CornerDownRightIcon for derived preview timestamp without excess middle dots.
 */
function getActiveReminders(task: Task): TaskReminder[] {
  if (task.reminders !== undefined) {
    return task.reminders.filter((r) => r.offset && r.offset !== "none");
  }
  const list: TaskReminder[] = [];
  if (task.reminder && task.reminder !== "none") {
    list.push({
      offset: task.reminder,
      anchor: task.start_date ? "start" : "due",
    });
  }
  if (task.due_reminder && task.due_reminder !== "none") {
    list.push({
      offset: task.due_reminder,
      anchor: "due",
    });
  }
  return list;
}

function buildRemindersPatch(next: TaskReminder[]): TaskPatch {
  const firstStart = next.find((r) => r.anchor === "start")?.offset ?? "none";
  const firstDue = next.find((r) => r.anchor === "due")?.offset ?? "none";
  return {
    reminders: next,
    reminder: firstStart,
    due_reminder: firstDue,
  };
}

export function CalendarReminderControl({
  task,
  disabled = false,
  blocked = false,
  timeFormat = "24h",
  onSave,
  variant = "panel",
}: CalendarReminderControlProps): ReactElement {
  const isScreen = variant === "screen";
  const id = useId();

  const hasStart = Boolean(task.start_date);
  const hasDue = Boolean(task.due_date);
  const hasDates = hasStart || hasDue;
  const canChooseAnchor = hasStart && hasDue;

  const activeReminders = getActiveReminders(task);
  const hasActiveReminders = activeReminders.length > 0;

  const canAddMore =
    !disabled && hasDates && activeReminders.length < MAX_REMINDERS;

  const handleAddNotification = () => {
    if (!hasDates || activeReminders.length >= MAX_REMINDERS) return;
    // Always default newly added reminders to "before start date" when start_date exists
    const defaultAnchor: ReminderAnchor = hasStart ? "start" : "due";
    const next: TaskReminder[] = [
      ...activeReminders,
      { offset: "10m", anchor: defaultAnchor },
    ];
    onSave(buildRemindersPatch(next));
  };

  const unitOptions: ReadonlyArray<SelectOption<ReminderUnitName>> = [
    { value: "minutes", label: t("task.unit_minutes") },
    { value: "hours", label: t("task.unit_hours") },
    { value: "days", label: t("task.unit_days") },
    { value: "weeks", label: t("task.unit_weeks") },
  ];

  const anchorOptions: ReadonlyArray<SelectOption<"start" | "due">> = [
    { value: "start", label: t("task.anchor_start") },
    { value: "due", label: t("task.anchor_due") },
  ];

  // Build card representations (up to MAX_REMINDERS)
  const cards: ActiveReminderCardData[] = activeReminders.map((item, idx) => {
    const parsed = parseReminderString(item.offset);
    const effectiveAnchor: ReminderAnchor =
      item.anchor === "due" && hasDue ? "due" : hasStart ? "start" : "due";
    const preview =
      effectiveAnchor === "due"
        ? computeReminderPreview(
            task.due_date,
            task.due_time,
            parsed.value,
            parsed.unit,
            timeFormat,
            "21:00",
          )
        : computeReminderPreview(
            task.start_date ?? task.due_date,
            task.start_date ? task.start_time : task.due_time,
            parsed.value,
            parsed.unit,
            timeFormat,
            task.start_date ? "09:00" : "21:00",
          );

    return {
      key: `reminder-${idx}`,
      anchor: effectiveAnchor,
      value: parsed.value,
      unit: parsed.unit,
      preview,
      anchorDisabled: false,
      onUpdate: (val, unit) => {
        const next = activeReminders.map((r, i) =>
          i === idx ? { ...r, offset: formatReminderString(val, unit) } : r,
        );
        onSave(buildRemindersPatch(next));
      },
      onAnchorChange: (newAnchor, currentVal, currentUnit) => {
        const next = activeReminders.map((r, i) =>
          i === idx
            ? {
                offset: formatReminderString(currentVal, currentUnit),
                anchor: newAnchor,
              }
            : r,
        );
        onSave(buildRemindersPatch(next));
      },
      onRemove: () => {
        const next = activeReminders.filter((_, i) => i !== idx);
        onSave(buildRemindersPatch(next));
      },
    };
  });

  const headerControl = (
    <>
      {canAddMore && (
        <button
          id={`${id}-add-btn`}
          type="button"
          onClick={handleAddNotification}
          aria-label={`+ ${t("task.add_notification")}`}
          className="flex items-center gap-1 text-body font-medium text-ink-secondary hover:text-ink hover:underline cursor-pointer"
        >
          <span>+</span>
          <span>{t("task.add_notification")}</span>
        </button>
      )}
      {!hasDates && (
        <span id={`${id}-add-btn`} className="text-body text-ink-secondary">
          {t("task.reminder_needs_date")}
        </span>
      )}
    </>
  );

  if (!hasActiveReminders) {
    return (
      <SettingsRow
        variant={variant}
        icon={<BellIcon size={18} />}
        label={t("task.reminder")}
        labelFor={`${id}-add-btn`}
        control={headerControl}
      />
    );
  }

  return (
    <div
      className={cx(
        "flex flex-col",
        isScreen ? "pb-3.5" : "border-b border-separator pb-2.5",
      )}
    >
      <SettingsRow
        variant={variant}
        icon={<BellIcon size={18} />}
        label={t("task.reminder")}
        labelFor={`${id}-${cards[0]?.key}-val`}
        control={headerControl}
        className={isScreen ? "pb-2" : "border-b-0 pb-2"}
      />

      {blocked && (
        <div
          className={cx(
            "rounded-lg bg-error/10 px-3 py-1.5 text-footnote text-error my-1",
            isScreen ? "mx-4" : "",
          )}
        >
          {t("task.push_denied")}
        </div>
      )}

      {/* Active Reminder Cards */}
      <div className={cx("flex flex-col gap-2 w-full", isScreen ? "px-4" : "")}>
        {cards.map((card) => (
          <ReminderCard
            key={card.key}
            id={`${id}-${card.key}`}
            card={card}
            unitOptions={unitOptions}
            anchorOptions={anchorOptions}
            canChooseAnchor={canChooseAnchor}
          />
        ))}
      </div>
    </div>
  );
}
