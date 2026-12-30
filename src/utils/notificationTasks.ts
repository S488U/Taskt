import * as TaskManager from "expo-task-manager";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { handleNotificationAction } from "./notificationService";

export const BACKGROUND_NOTIFICATION_TASK = "TASKT_BACKGROUND_NOTIFICATION_TASK";

interface BackgroundNotificationPayload {
	actionIdentifier?: string;
	notification?: Notifications.Notification;
}

TaskManager.defineTask<BackgroundNotificationPayload>(BACKGROUND_NOTIFICATION_TASK, async ({ data, error }) => {
	if (error) {
		console.error("Background notification task error:", error);
		return Notifications.BackgroundNotificationTaskResult.Failed;
	}

	const actionIdentifier = data?.actionIdentifier;
	const notification = data?.notification;

	if (!actionIdentifier || !notification || actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
		return Notifications.BackgroundNotificationTaskResult.NoData;
	}

	try {
		const handled = await handleNotificationAction(actionIdentifier, notification);
		return handled
			? Notifications.BackgroundNotificationTaskResult.NewData
			: Notifications.BackgroundNotificationTaskResult.NoData;
	} catch (taskError) {
		console.error("Error handling background notification action:", taskError);
		return Notifications.BackgroundNotificationTaskResult.Failed;
	}
});

if (Platform.OS === "android") {
	Notifications.registerTaskAsync(BACKGROUND_NOTIFICATION_TASK).catch((err) => {
		console.warn("Failed to register background notification task:", err);
	});
}
