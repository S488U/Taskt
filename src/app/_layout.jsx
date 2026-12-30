import "../../global.css";
import "../utils/notificationTasks";
import { useEffect, useRef } from "react";

import { Stack, router } from "expo-router";
import { useFonts } from "expo-font";
import { StatusBar } from "expo-status-bar";
import * as Notifications from "expo-notifications";

import { SafeAreaView } from "react-native-safe-area-context";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import * as SplashScreen from "expo-splash-screen";
import { useMigrations } from "drizzle-orm/expo-sqlite/migrator";
import { db } from "../db";
import migrations from "../../drizzle/migrations";

import { SettingsProvider } from "../context/SettingsContext";
import { TaskDraftProvider } from "../context/TaskDraftContext";
import {
	setupNotificationChannel,
	setupNotificationCategories,
	requestNotificationPermissions,
	handleNotificationAction,
	syncPendingTaskRemindersOnce,
} from "../utils/notificationService";

SplashScreen.preventAutoHideAsync().catch(() => {});

// Root
const RootLayout = () => {
	const [fontsLoaded, fontError] = useFonts({
		InterRegular: require("../../assets/fonts/Inter-Regular.ttf"),
		InterMedium: require("../../assets/fonts/Inter-Medium.ttf"),
		InterSemiBold: require("../../assets/fonts/Inter-SemiBold.ttf"),
		InterBold: require("../../assets/fonts/Inter-Bold.ttf"),
	});

	const { success: isDbReady, error: dbError } = useMigrations(db, migrations);
	const handledResponseIdsRef = useRef(new Set());

	// Initialise Notifications
	useEffect(() => {
		const initialiseNotifications = async () => {
			try {
				await setupNotificationChannel();
				await setupNotificationCategories();
				await requestNotificationPermissions();
			} catch (error) {
				console.error("Error setting up notifications:", error);
			}
		};

		initialiseNotifications();
	}, []);

	// Ensure pre-existing reminders get action buttons once, and handle taps/actions
	useEffect(() => {
		if (!isDbReady) return;

		syncPendingTaskRemindersOnce();

		const processResponse = async (response) => {
			if (!response) return;
			const responseId = response.notification?.request?.identifier;
			const dedupeKey = `${responseId ?? ""}:${response.actionIdentifier}`;
			if (handledResponseIdsRef.current.has(dedupeKey)) return;
			handledResponseIdsRef.current.add(dedupeKey);

			if (response.actionIdentifier === Notifications.DEFAULT_ACTION_IDENTIFIER) {
				const taskId = response.notification?.request?.content?.data?.taskId;
				if (typeof taskId === "string" && taskId.length > 0) {
					router.push({ pathname: "/view", params: { id: taskId } });
				}
				return;
			}

			try {
				await handleNotificationAction(response.actionIdentifier, response.notification);
			} catch (error) {
				console.error("Error handling foreground notification action:", error);
			}
		};

		Notifications.getLastNotificationResponseAsync()
			.then((lastResponse) => {
				if (lastResponse) {
					processResponse(lastResponse);
				}
			})
			.catch((error) => {
				console.warn("Failed to read last notification response:", error);
			});

		const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
			processResponse(response);
		});

		return () => {
			subscription.remove();
		};
	}, [isDbReady]);

	// Log errors if they occur
	useEffect(() => {
		if (fontError) {
			console.error("Font loading error:", fontError);
		}
		if (dbError) {
			console.error("Database migration error:", dbError);
		}
	}, [fontError, dbError]);

	// Hide splash screen once fonts and database are resolved
	useEffect(() => {
		if ((fontsLoaded || fontError) && (isDbReady || dbError)) {
			SplashScreen.hideAsync().catch((err) => {
				console.warn("Error hiding splash screen:", err);
			});
		}
	}, [fontsLoaded, fontError, isDbReady, dbError]);

	if ((!fontsLoaded && !fontError) || (!isDbReady && !dbError)) {
		return null;
	}
	return (
		<GestureHandlerRootView style={{ flex: 1 }}>
			<SettingsProvider>
				<TaskDraftProvider>
					<SafeAreaView edges={["top"]} style={{ flex: 1, backgroundColor: "#EEF1F6" }}>
						<StatusBar style="dark" />
						<Stack screenOptions={{ headerShown: false }} />
					</SafeAreaView>
				</TaskDraftProvider>
			</SettingsProvider>
		</GestureHandlerRootView>
	);
};

export default RootLayout;
