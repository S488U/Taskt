import { Keyboard } from "react-native";
import { router } from "expo-router";
import { useState } from "react";
import "react-native-get-random-values";
import { v4 as uuidv4 } from "uuid";
import { Temporal } from "@js-temporal/polyfill";

import TaskForm from "./TaskForm";
import { useTaskDraft } from "../../context/TaskDraftContext";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";
import { taskService } from "../../db/taskService";
import { scheduleTaskReminder } from "../../utils/notificationService";
import type { TaskEntity } from "./task.types";

const CreateTask = () => {
	const { hapticsEnabled } = useSettings();
	const { draft, resetDraft } = useTaskDraft();
	const [titleError, setTitleError] = useState(false);

	const handleAddTask = async () => {
		Keyboard.dismiss();

		if (draft.title.trim() === "") {
			setTitleError(true);
			return;
		}

		try {
			const id = uuidv4();
			const now = Temporal.Now.instant().toString();
			const timezone = Temporal.Now.timeZoneId();

			const newTask: TaskEntity = {
				id,
				title: draft.title.trim(),
				description: draft.description?.trim() || null,
				kind: draft.pattern === "one-time" ? "one_time" : "recurring",
				status: "pending",
				dueDate: draft.pattern === "one-time" ? draft.date : null,
				dueTime: draft.time || null,
				recurringMode: draft.pattern === "recurring" ? draft.recurringMode : null,
				recurringDays: draft.pattern === "recurring" ? draft.recurringDays : [],
				createdAt: now,
				updatedAt: now,
				completedAt: null,
				timezone,
				notificationId: null,
			};

			const notificationId = await scheduleTaskReminder(newTask);
			if (notificationId) {
				newTask.notificationId = notificationId;
			}

			await taskService.createTask(newTask);
			triggerHaptic(hapticsEnabled, "success");
			resetDraft();
			router.dismissAll();
		} catch (error) {
			console.error("Error creating task:", error);
		}
	};

	const handleCancel = () => {
		triggerHaptic(hapticsEnabled, "impact");
		resetDraft();
		router.dismissAll();
	};

	return (
		<TaskForm
			heading="New Task"
			submitLabel="Create Task"
			onCancel={handleCancel}
			onSubmit={handleAddTask}
			titleError={titleError}
			onClearTitleError={() => setTitleError(false)}
		/>
	);
};

export default CreateTask;
