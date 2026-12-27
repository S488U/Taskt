import * as Notifications from "expo-notifications";
import { AndroidImportance } from "expo-notifications";
import { Platform } from "react-native";
import * as IntentLauncher from "expo-intent-launcher";
import * as Battery from "expo-battery";
import Constants from "expo-constants";
import { Temporal } from "@js-temporal/polyfill";
import type { TaskEntity, Weekday } from "../features/tasks/task.types";

export const REMINDERS_CHANNEL_ID = "task-reminders";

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
let isPermissionGranted: boolean | null = null;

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
