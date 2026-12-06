import { useEffect, type ReactElement, type ReactNode } from "react";
import { clearConflict } from "../../../../lib/conflicts";
import { cx } from "../../../components/cx";
import type { TaskPatch } from "../../../domain/api";
import type { Project, Task, WeekStart } from "../../../domain/types";
import type { Navigate } from "../../shell/routes";
import { useTaskStore } from "../store";
import { DetailsActions } from "./DetailsActions";
import { DetailsFooter } from "./DetailsFooter";
import { NotesField } from "./NotesField";
import { PriorityField } from "./PriorityField";
import { SettingsRows } from "./SettingsRows";
import { TaskHeader } from "./TaskHeader";

export interface TaskDetailsProps {
  task: Task;
  onBack: () => void;
  onClose?: () => void;
  navigate?: Navigate;
  sourceNote?: { name: string; href: string };
  deleteAction?: ReactNode;
  onDelete?: () => void;
  projects?: Project[];
  projectsStatus?: "ready" | "failed";
  onRetryProjects?: () => void;
  showSchedule?: boolean;
  variant?: "panel" | "screen";
  backLabel?: string;
  autoFocusTitle?: boolean;
  weekStart?: WeekStart;
}

export function TaskDetails({
  task,
  onBack,
  onClose,
  sourceNote,
  deleteAction,
  onDelete,
  projects,
  projectsStatus = "ready",
  onRetryProjects,
  showSchedule = true,
  variant = "panel",
  backLabel,
  autoFocusTitle,
  weekStart,
}: TaskDetailsProps): ReactElement {
  const store = useTaskStore();
  const currentProjects = projects ?? store.projects;
  const project = currentProjects.find((p) => p.id === task.project_id) ?? null;
  // Opening the task is seeing the change: its row loses the conflict marker (AP §2.2)
  useEffect(() => {
    void clearConflict(task.id);
  }, [task.id]);

  function save(patch: TaskPatch) {
    store.update(task, patch);
  }

  const isScreen = variant === "screen";

  return (
    <div
      className={cx(
        "flex flex-col text-ink",
        isScreen ? "min-h-screen bg-paper pb-8" : "h-full bg-surface",
      )}
    >
      <TaskHeader
        task={task}
        onSaveTitle={(title) => save({ title })}
        onBack={onBack}
        onClose={onClose}
        backLabel={backLabel}
        variant={variant}
        project={project}
        autoFocusTitle={autoFocusTitle}
      />

      <div
        className={cx(
          "flex flex-1 flex-col gap-5 min-h-0",
          isScreen
            ? "px-4 py-4"
            : "overflow-y-auto overscroll-contain px-4 py-4",
        )}
      >
        <NotesField
          value={task.notes}
          onSave={(notes) => save({ notes })}
          variant={variant}
        />

        <PriorityField
          value={task.priority ?? "low"}
          onChange={(priority) => save({ priority })}
          variant={variant}
        />

        <SettingsRows
          task={task}
          projects={currentProjects}
          projectsStatus={projectsStatus}
          onRetryProjects={onRetryProjects}
          todayDate={store.today}
          clock={store.clock}
          timeFormat={store.timeFormat}
          weekStart={weekStart}
          showSchedule={showSchedule}
          onSave={save}
          variant={variant}
        />

        <DetailsFooter
          createdAt={task.created_at}
          updatedAt={task.updated_at}
          todayDate={store.today}
          timeZone={store.clock.timeZone}
          timeFormat={store.timeFormat}
          createdBy={task.created_by}
          sourceNote={sourceNote}
        />
      </div>

      <div
        className={cx(
          "shrink-0 border-t border-separator/60 px-4 py-3",
          isScreen
            ? "sticky bottom-0 z-10 bg-paper pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]"
            : "bg-surface",
        )}
      >
        <DetailsActions
          canClear={Boolean(task.start_date || task.due_date)}
          onClear={() =>
            save({
              start_date: null,
              start_time: null,
              due_date: null,
              due_time: null,
            })
          }
          deleteAction={deleteAction}
          onDelete={onDelete}
          isScreen={isScreen}
        />
      </div>
    </div>
  );
}
