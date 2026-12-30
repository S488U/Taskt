import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import * as IntentLauncher from "expo-intent-launcher";
import * as Battery from "expo-battery";
import Constants from "expo-constants";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Temporal } from "@js-temporal/polyfill";
import type { TaskEntity, Weekday } from "../features/tasks/task.types";
import { taskService } from "../db/taskService";

export const REMINDERS_CHANNEL_ID = "task-reminders";
export const REMINDER_CATEGORY_ID = "task-reminder";
export const ACTION_MARK_DONE = "MARK_DONE";
export const ACTION_SNOOZE_15 = "SNOOZE_15";
export const SNOOZE_MINUTES = 15;

const REMINDER_CATEGORY_SYNC_KEY = "reminders_category_synced_v1";

// Maps app Weekday format to expo-notifications weekly trigger format (1 = Sunday, 7 = Saturday)
const WEEKDAY_MAP: Record<Weekday, number> = {
	Su: 1,
	M: 2,
	T: 3,
	W: 4,
	Th: 5,
	F: 6,
	S: 7,
};

// In-memory cache to avoid repeated asynchronous bridge calls
let isChannelInitialized = false;
let isCategoryInitialized = false;
let isPermissionGranted: boolean | null = null;

// Lightweight pub/sub so foreground lists refresh when notification actions mutate SQLite
type TasksChangedListener = () => void;
const tasksChangedListeners = new Set<TasksChangedListener>();

export function subscribeTasksChanged(listener: TasksChangedListener): () => void {
	tasksChangedListeners.add(listener);
	return () => {
		tasksChangedListeners.delete(listener);
	};
}

export function emitTasksChanged(): void {
	tasksChangedListeners.forEach((listener) => listener());
}

/**
 * Configure foreground notification presentation behavior.
 */
Notifications.setNotificationHandler({
	handleNotification: async () => ({
		shouldShowAlert: true,
		shouldShowBanner: true,
		shouldShowList: true,
		shouldPlaySound: true,
		shouldSetBadge: false,
	}),
});

/**
 * Sets up the Android notification channel with MAX priority and sound.
 * Cached so it only runs once per app process.
 */
export async function setupNotificationChannel(): Promise<void> {
	if (isChannelInitialized || Platform.OS !== "android") {
		return;
	}

	try {
		await Notifications.setNotificationChannelAsync(REMINDERS_CHANNEL_ID, {
			name: "Task Reminders",
			importance: AndroidImportance.MAX,
			vibrationPattern: [0, 250, 250, 250],
			lightColor: "#6366F1",
			enableVibrate: true,
		});
		isChannelInitialized = true;
	} catch (error) {
		console.warn("Failed to set up notification channel:", error);
	}
}

/**
 * Registers the reminder notification category with background Mark Done and Snooze 15m actions.
 * Cached so it only runs once per app process.
 */
export async function setupNotificationCategories(): Promise<void> {
	if (isCategoryInitialized) {
		return;
	}

	try {
		await Notifications.setNotificationCategoryAsync(REMINDER_CATEGORY_ID, [
			{
				identifier: ACTION_MARK_DONE,
				buttonTitle: "Mark Done",
				options: {
					opensAppToForeground: false,
				},
			},
			{
				identifier: ACTION_SNOOZE_15,
				buttonTitle: "Snooze 15m",
				options: {
					opensAppToForeground: false,
				},
			},
		]);
		isCategoryInitialized = true;
	} catch (error) {
		console.warn("Failed to set up notification categories:", error);
	}
}

/**
 * Requests notification permissions if not already granted.
 * Caches result to prevent redundant bridge overhead.
 */
export async function requestNotificationPermissions(): Promise<boolean> {
	if (isPermissionGranted === true) {
		return true;
	}

	try {
		const { status: existingStatus } = await Notifications.getPermissionsAsync();
		if (existingStatus === "granted") {
			isPermissionGranted = true;
			return true;
		}

		const { status } = await Notifications.requestPermissionsAsync();
		isPermissionGranted = status === "granted";
		return isPermissionGranted;
	} catch (error) {
		console.warn("Error requesting notification permissions:", error);
		return false;
	}
}

/**
 * Schedules a notification for a task and returns a JSON-serialized array of notification IDs.
 */
export async function scheduleTaskReminder(task: TaskEntity): Promise<string | null> {
	if (task.status === "done") {
		return null;
	}

	if (!isChannelInitialized) {
		await setupNotificationChannel();
	}

	if (!isCategoryInitialized) {
		await setupNotificationCategories();
	}

	const hasPermission = await requestNotificationPermissions();
	if (!hasPermission) {
		return null;
	}

	try {
		if (task.kind === "one_time") {
			if (!task.dueDate || !task.dueTime) return null;

			const plainDate = Temporal.PlainDate.from(task.dueDate);
			const plainTime = Temporal.PlainTime.from(task.dueTime);
			const timeZone = task.timezone || Temporal.Now.timeZoneId();
			const zonedDateTime = plainDate.toPlainDateTime(plainTime).toZonedDateTime(timeZone);

			const epochMs = zonedDateTime.epochMilliseconds;
			const nowEpochMs = Temporal.Now.instant().epochMilliseconds;

			// Don't schedule if already in the past
			if (epochMs <= nowEpochMs) {
				return null;
			}

			const notificationId = await Notifications.scheduleNotificationAsync({
				content: {
					title: task.title,
					body: task.description || "Task reminder",
					data: { taskId: task.id },
					categoryIdentifier: REMINDER_CATEGORY_ID,
				},
				trigger: {
					type: Notifications.SchedulableTriggerInputTypes.DATE,
					date: new Date(epochMs),
					channelId: REMINDERS_CHANNEL_ID,
				},
			});

			return JSON.stringify([notificationId]);
		} else if (task.kind === "recurring") {
			if (!task.dueTime || !task.recurringDays || task.recurringDays.length === 0) {
				return null;
			}

			const plainTime = Temporal.PlainTime.from(task.dueTime);
			const hour = plainTime.hour;
			const minute = plainTime.minute;

			const scheduledIds: string[] = [];

			for (const day of task.recurringDays) {
				const weekdayNumber = WEEKDAY_MAP[day];
				if (!weekdayNumber) continue;

				const notificationId = await Notifications.scheduleNotificationAsync({
					content: {
						title: task.title,
						body: task.description || "Recurring task reminder",
						data: { taskId: task.id },
						categoryIdentifier: REMINDER_CATEGORY_ID,
					},
					trigger: {
						type: Notifications.SchedulableTriggerInputTypes.WEEKLY,
						weekday: weekdayNumber,
						hour,
						minute,
						channelId: REMINDERS_CHANNEL_ID,
					},
				});

				scheduledIds.push(notificationId);
			}

			return scheduledIds.length > 0 ? JSON.stringify(scheduledIds) : null;
		}
	} catch (error) {
		console.error("Error scheduling task reminder:", error);
	}

	return null;
}

/**
 * Cancels all scheduled notifications associated with a task's notificationId string.
 */
export async function cancelTaskReminders(notificationIdStr: string | null | undefined): Promise<void> {
	if (!notificationIdStr) return;

	let ids: string[] = [];
	try {
		if (notificationIdStr.startsWith("[")) {
			ids = JSON.parse(notificationIdStr);
		} else {
			ids = [notificationIdStr];
		}
	} catch {
		ids = [notificationIdStr];
	}

	for (const id of ids) {
		try {
			await Notifications.cancelScheduledNotificationAsync(id);
		} catch (error) {
			console.warn(`Failed to cancel notification with id ${id}:`, error);
		}
	}
}

/**
 * Checks whether Taskt is exempt from Android battery optimization (Doze restrictions).
 * Always returns true on non-Android platforms.
 */
export async function isBatteryOptimizationExempt(): Promise<boolean> {
	if (Platform.OS !== "android") return true;

	try {
		const isOptimized = await Battery.isBatteryOptimizationEnabledAsync();
		return !isOptimized;
	} catch (error) {
		console.warn("Could not check battery optimization status:", error);
		return false;
	}
}

/**
 * Opens Android's battery optimization settings list so the user can manually enable or disable exemption.
 * Falls back to the app details screen if the battery list intent cannot be launched.
 */
export async function openBatteryOptimizationSettings(): Promise<void> {
	if (Platform.OS !== "android") return;

	const pkg = Constants.expoConfig?.android?.package || "com.s488u.taskt";
	try {
		await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.IGNORE_BATTERY_OPTIMIZATION_SETTINGS);
	} catch (error) {
		console.warn("Could not open battery optimization settings, falling back to app details:", error);
		try {
			await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.APPLICATION_DETAILS_SETTINGS, {
				data: `package:${pkg}`,
			});
		} catch (fallbackError) {
			console.warn("Could not open app details settings:", fallbackError);
		}
	}
}

/**
 * Prompts the Android system dialog to exempt Taskt from battery optimization / app killing.
 * Falls back to battery optimization settings if the direct dialog is blocked by the OS/OEM.
 */
export async function requestBatteryOptimizationExemption(): Promise<void> {
	if (Platform.OS !== "android") return;

	try {
		const pkg = Constants.expoConfig?.android?.package || "com.s488u.taskt";
		await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
			data: `package:${pkg}`,
		});
	} catch (error) {
		console.warn("Could not request battery optimization exemption, opening settings:", error);
		await openBatteryOptimizationSettings();
	}
}

/**
 * Checks whether the app can schedule exact alarms (Android 12+).
 * Always returns true on older Android versions and non-Android platforms.
 */
export async function hasExactAlarmPermission(): Promise<boolean> {
	if (Platform.OS !== "android") return true;

	try {
		const { granted } = await Notifications.getExactAlarmPermissionsAsync();
		return granted;
	} catch (error) {
		console.warn("Could not check exact alarm permission:", error);
		return false;
	}
}

/**
 * Opens Android's "Alarms & reminders" permission screen for Taskt so the user can grant exact alarms.
 */
export async function requestExactAlarmPermission(): Promise<boolean> {
	if (Platform.OS !== "android") return true;

	try {
		const { granted } = await Notifications.requestExactAlarmPermissionsAsync();
		return granted;
	} catch (error) {
		console.warn("Could not request exact alarm permission:", error);
		return false;
	}
}

/**
 * Opens Android's "Alarms & reminders" settings page for Taskt so the user can revoke or review exact alarm access.
 */
export async function openExactAlarmSettings(): Promise<void> {
	if (Platform.OS !== "android") return;

	const pkg = Constants.expoConfig?.android?.package || "com.s488u.taskt";
	try {
		await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.REQUEST_SCHEDULE_EXACT_ALARM, {
			data: `package:${pkg}`,
		});
	} catch (error) {
		console.warn("Could not open exact alarm settings, falling back to app details:", error);
		try {
			await IntentLauncher.startActivityAsync(IntentLauncher.ActivityAction.APPLICATION_DETAILS_SETTINGS, {
				data: `package:${pkg}`,
			});
		} catch (fallbackError) {
			console.warn("Could not open app details settings:", fallbackError);
		}
	}
}

export async function cancelAllReminders(): Promise<void> {
	try {
		await Notifications.cancelAllScheduledNotificationsAsync();
	} catch (error) {
		console.error("Error cancelling all notifications:", error);
	}
}

/**
 * Schedules a one-shot snooze notification without modifying the task's stored notificationId,
 * preserving repeating weekly alarms for recurring tasks.
 */
export async function scheduleSnoozeReminder(
	taskId: string,
	title?: string | null,
	body?: string | null,
	minutes: number = SNOOZE_MINUTES
): Promise<string | null> {
	if (!isChannelInitialized) {
		await setupNotificationChannel();
	}
	if (!isCategoryInitialized) {
		await setupNotificationCategories();
	}

	const hasPermission = await requestNotificationPermissions();
	if (!hasPermission) {
		return null;
	}

	try {
		const snoozeMs = Temporal.Now.instant().epochMilliseconds + minutes * 60 * 1000;
		return await Notifications.scheduleNotificationAsync({
			content: {
				title: title || "Task reminder",
				body: body || `Snoozed for ${minutes} min`,
				data: { taskId },
				categoryIdentifier: REMINDER_CATEGORY_ID,
			},
			trigger: {
				type: Notifications.SchedulableTriggerInputTypes.DATE,
				date: new Date(snoozeMs),
				channelId: REMINDERS_CHANNEL_ID,
			},
		});
	} catch (error) {
		console.error("Error scheduling snooze reminder:", error);
		return null;
	}
}

/**
 * Executes a non-navigation notification action (Mark Done / Snooze 15m).
 * Safe to invoke from both foreground listeners and headless Android background tasks.
 */
export async function handleNotificationAction(
	actionIdentifier: string,
	notification: Notifications.Notification
): Promise<boolean> {
	const rawData = notification?.request?.content?.data;
	const taskId = typeof rawData?.taskId === "string" ? rawData.taskId : null;
	const notificationIdentifier = notification?.request?.identifier;

	if (!taskId) {
		return false;
	}

	if (actionIdentifier === ACTION_MARK_DONE) {
		await taskService.updateStatus(taskId, "done");

		const task = await taskService.getTaskById(taskId);
		if (task?.kind === "one_time" && task.notificationId) {
			await cancelTaskReminders(task.notificationId);
			await taskService.updateNotificationId(taskId, null);
		}

		if (notificationIdentifier) {
			await Notifications.dismissNotificationAsync(notificationIdentifier).catch(() => {});
		}

		emitTasksChanged();
		return true;
	}

	if (actionIdentifier === ACTION_SNOOZE_15) {
		const content = notification?.request?.content;
		await scheduleSnoozeReminder(taskId, content?.title, content?.body, SNOOZE_MINUTES);

		if (notificationIdentifier) {
			await Notifications.dismissNotificationAsync(notificationIdentifier).catch(() => {});
		}
		return true;
	}

	return false;
}

/**
 * One-time migration so reminders scheduled before action categories were added
 * also display Mark Done and Snooze 15m buttons.
 */
export async function syncPendingTaskRemindersOnce(): Promise<void> {
	try {
		const alreadySynced = await AsyncStorage.getItem(REMINDER_CATEGORY_SYNC_KEY);
		if (alreadySynced === "1") {
			return;
		}

		const tasks = await taskService.getAllTask();
		for (const task of tasks) {
			if (task.status === "done") continue;
			if (!task.notificationId) continue;

			await cancelTaskReminders(task.notificationId);
			const newId = await scheduleTaskReminder(task);
			await taskService.updateNotificationId(task.id, newId);
		}

		await AsyncStorage.setItem(REMINDER_CATEGORY_SYNC_KEY, "1");
	} catch (error) {
		console.warn("Failed to sync pending task reminders:", error);
	}
}
