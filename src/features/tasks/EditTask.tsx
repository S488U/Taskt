import { Keyboard } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Temporal } from "@js-temporal/polyfill";

import TaskForm from "./TaskForm";
import { useTaskDraft } from "../../context/TaskDraftContext";
import { taskService } from "../../db/taskService";
import { cancelTaskReminders, scheduleTaskReminder } from "../../utils/notificationService";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";
import type { TaskEntity } from "./task.types";

const EditTask = () => {
	const { hapticsEnabled } = useSettings();
	const { id } = useLocalSearchParams<{ id: string }>();
	const { draft, resetDraft, loadDraft } = useTaskDraft();
	const [titleError, setTitleError] = useState(false);

	const loadedIdRef = useRef<string | null>(null);

	useEffect(() => {
		if (!id || loadedIdRef.current === id) return;
		loadedIdRef.current = id;

		const loadTaskFromDb = async () => {
			try {
				const existing = await taskService.getTaskById(id);
				if (existing) {
					loadDraft(existing);
				}
			} catch (err) {
				console.error("Error loading task to edit:", err);
			}
		};
		loadTaskFromDb();
	}, [id, loadDraft]);

	const handleSave = async () => {
		if (!id) return;
		Keyboard.dismiss();

		if (draft.title.trim() === "") {
			setTitleError(true);
			return;
		}

		try {
			const existing = await taskService.getTaskById(id);
			const now = Temporal.Now.instant().toString();
			const timezone = Temporal.Now.timeZoneId();

			const updatedData: Partial<Omit<TaskEntity, "id" | "createdAt">> = {
				title: draft.title.trim(),
				description: draft.description?.trim() || null,
				kind: draft.pattern === "one-time" ? "one_time" : "recurring",
				dueDate: draft.pattern === "one-time" ? draft.date : null,
				dueTime: draft.time || null,
				recurringMode: draft.pattern === "recurring" ? draft.recurringMode : null,
				recurringDays: draft.pattern === "recurring" ? draft.recurringDays : [],
				timezone,
			};

			if (existing?.notificationId) {
				await cancelTaskReminders(existing.notificationId);
				updatedData.notificationId = null;
			}

			if (existing?.status !== "done") {
				const newNotificationId = await scheduleTaskReminder({
					...existing,
					...updatedData,
					id,
					status: existing?.status || "pending",
					createdAt: existing?.createdAt || now,
					updatedAt: now,
					completedAt: existing?.completedAt || null,
				} as TaskEntity);

				if (newNotificationId) {
					updatedData.notificationId = newNotificationId;
				}
			}

			await taskService.updateTask(id, updatedData);
			triggerHaptic(hapticsEnabled, "success");
			resetDraft();
			router.back();
		} catch (error) {
			console.error("Error saving updated task:", error);
		}
	};

	const handleCancel = () => {
		triggerHaptic(hapticsEnabled, "impact");
		resetDraft();
		router.back();
	};

	return (
		<TaskForm
			heading="Edit Task"
			submitLabel="Save Changes"
			onCancel={handleCancel}
			onSubmit={handleSave}
			titleError={titleError}
			onClearTitleError={() => setTitleError(false)}
		/>
	);
};

export default EditTask;
