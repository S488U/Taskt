import React, { useState, useCallback, useEffect, useMemo } from "react";
import { AppState, View, ScrollView, Pressable, Modal } from "react-native";
import { router, useLocalSearchParams, useFocusEffect } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import { Temporal } from "@js-temporal/polyfill";

// components
import AppText from "../../components/AppText";
import PatternPill from "../../components/PatternPill";
import ExpressiveItem from "../../components/ExpressiveItem";

// db & utils
import { taskService } from "../../db/taskService";
import type { TaskEntity, TaskStatus } from "./task.types";
import { useTaskDraft } from "../../context/TaskDraftContext";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";
import { parseDate, parseTime } from "../../utils/dateTime";
import { DAY_LABELS, isTaskCompletedForDate } from "../../utils/scheduleUtils";
import { cancelTaskReminders, scheduleTaskReminder, subscribeTasksChanged } from "../../utils/notificationService";

const BACKDROP_COLOR = "#EEF1F6";

const formatTimestamp = (iso?: string | null, timezone?: string | null): string | null => {
	if (!iso) return null;
	try {
		const tz = timezone || Temporal.Now.timeZoneId();
		const zdt = Temporal.Instant.from(iso).toZonedDateTimeISO(tz);
		const datePart = parseDate(zdt.toPlainDate().toString());
		const timePart = parseTime(`${String(zdt.hour).padStart(2, "0")}:${String(zdt.minute).padStart(2, "0")}`);
		return `${datePart} at ${timePart}`;
	} catch {
		return null;
	}
};

const ViewTask = () => {
	const { id } = useLocalSearchParams<{ id: string }>();
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();
	const { loadDraft } = useTaskDraft();

	const [task, setTask] = useState<TaskEntity | null>(null);
	const [loading, setLoading] = useState<boolean>(true);
	const [showDeleteModal, setShowDeleteModal] = useState<boolean>(false);
	const [isDeleting, setIsDeleting] = useState<boolean>(false);

	const fetchTask = useCallback(async () => {
		if (!id) return;
		try {
			const found = await taskService.getTaskById(id);
			if (found) {
				setTask(found);
			}
		} catch (error) {
			console.error("Error fetching task for view:", error);
		} finally {
			setLoading(false);
		}
	}, [id]);

	useFocusEffect(
		useCallback(() => {
			fetchTask();
		}, [fetchTask])
	);

	useEffect(() => {
		const unsubscribe = subscribeTasksChanged(() => {
			fetchTask();
		});
		const appStateSub = AppState.addEventListener("change", (nextState) => {
			if (nextState === "active") {
				fetchTask();
			}
		});
		return () => {
			unsubscribe();
			appStateSub.remove();
		};
	}, [fetchTask]);

	const handleBack = () => {
		triggerHaptic(hapticsEnabled, "selection");
		router.back();
	};

	const handleEdit = () => {
		if (!task) return;
		triggerHaptic(hapticsEnabled, "selection");
		loadDraft(task);
		router.push({ pathname: "/edit", params: { id: task.id } });
	};

	const isDone = task ? isTaskCompletedForDate(task) : false;

	const isOverdue = useMemo(() => {
		if (!task || isDone) return false;
		try {
			const now = Temporal.Now.plainDateTimeISO();
			const today = now.toPlainDate();
			const nowTime = now.toPlainTime();

			if (task.kind === "one_time") {
				if (!task.dueDate) return false;
				const dueDate = Temporal.PlainDate.from(task.dueDate);
				const dateCmp = Temporal.PlainDate.compare(dueDate, today);
				if (dateCmp < 0) return true;
				if (dateCmp === 0 && task.dueTime) {
					return Temporal.PlainTime.compare(Temporal.PlainTime.from(task.dueTime), nowTime) < 0;
				}
				return false;
			}

			const todayWeekday = DAY_LABELS[today.dayOfWeek % 7];
			if (
				task.kind === "recurring" &&
				Array.isArray(task.recurringDays) &&
				task.recurringDays.includes(todayWeekday) &&
				task.dueTime
			) {
				return Temporal.PlainTime.compare(Temporal.PlainTime.from(task.dueTime), nowTime) < 0;
			}

			return false;
		} catch {
			return false;
		}
	}, [task, isDone]);

	const handleToggleStatus = async () => {
		if (!task) return;
		const nextChecked = !isDone;
		triggerHaptic(hapticsEnabled, nextChecked ? "success" : "selection");

		const nextStatus: TaskStatus = nextChecked ? "done" : "pending";
		const nowStr = Temporal.Now.instant().toString();

		const updatedTask: TaskEntity = {
			...task,
			status: nextStatus,
			completedAt: nextChecked ? nowStr : null,
		};
		setTask(updatedTask);

		try {
			await taskService.updateStatus(task.id, nextStatus);

			if (task.kind === "one_time") {
				if (nextChecked) {
					if (task.notificationId) {
						await cancelTaskReminders(task.notificationId);
						await taskService.updateNotificationId(task.id, null);
						setTask((prev) => (prev ? { ...prev, notificationId: null } : null));
					}
				} else {
					const newNotifId = await scheduleTaskReminder({ ...task, status: "pending" });
					if (newNotifId) {
						await taskService.updateNotificationId(task.id, newNotifId);
						setTask((prev) => (prev ? { ...prev, notificationId: newNotifId } : null));
					}
				}
			}
		} catch (error) {
			console.error("Error toggling task status:", error);
		}
	};

	const handleDeletePress = () => {
		triggerHaptic(hapticsEnabled, "warning");
		setShowDeleteModal(true);
	};

	const confirmDelete = async () => {
		if (!task) return;
		try {
			setIsDeleting(true);
			triggerHaptic(hapticsEnabled, "warning");
			if (task.notificationId) {
				await cancelTaskReminders(task.notificationId);
			}
			await taskService.deleteTask(task.id);
			setShowDeleteModal(false);
			router.back();
		} catch (error) {
			console.error("Error deleting task:", error);
		} finally {
			setIsDeleting(false);
		}
	};

	const bottomInset = insets.bottom + 16;

	if (loading) {
		return (
			<View style={{ backgroundColor: BACKDROP_COLOR }} className="flex-1 items-center justify-center">
				<AppText className="text-secondary font-interMedium text-sm">Loading task...</AppText>
			</View>
		);
	}

	if (!task) {
		return (
			<View style={{ backgroundColor: BACKDROP_COLOR }} className="flex-1 items-center justify-center p-6">
				<View className="bg-surface w-full max-w-xs items-center rounded-3xl p-6">
					<View className="mb-3 h-12 w-12 items-center justify-center rounded-full bg-indigo-50">
						<Ionicons name="alert-circle-outline" size={24} color="#4F46E5" />
					</View>
					<AppText className="font-interBold text-text text-lg">Task not found</AppText>
					<AppText className="text-secondary font-inter mt-1 text-center text-sm">
						This task may have been deleted.
					</AppText>
					<Pressable
						onPress={() => router.back()}
						className="bg-primary mt-5 rounded-full px-6 py-2.5 active:opacity-80"
					>
						<AppText className="font-interSBold text-sm text-white">Go Back</AppText>
					</Pressable>
				</View>
			</View>
		);
	}

	const patternLabel = task.kind === "one_time" ? "one-time" : "recurring";
	const hasDescription = Boolean(task.description && task.description.trim() !== "");

	const schedulePrimary = (() => {
		if (task.kind === "one_time") {
			return task.dueDate ? parseDate(task.dueDate) : "No date set";
		}
		if (Array.isArray(task.recurringDays) && task.recurringDays.length > 0) {
			return task.recurringDays.length === 7 ? "Every day" : task.recurringDays.join(", ");
		}
		return "No days set";
	})();

	const scheduleSecondary = task.kind === "one_time" ? "Due date" : "Repeats weekly";
	const formattedTime = task.dueTime ? parseTime(task.dueTime) : null;
	const reminderActive = Boolean(task.notificationId && !isDone);
	const completedLabel = isDone ? formatTimestamp(task.completedAt, task.timezone) : null;
	const createdLabel = formatTimestamp(task.createdAt, task.timezone);

	const statusBadge = isDone
		? { label: "Completed", bg: "#DCFCE7", text: "#15803D" }
		: isOverdue
			? { label: "Overdue", bg: "#FEE2E2", text: "#B91C1C" }
			: { label: "Pending", bg: "#E2E8F0", text: "#475569" };

	return (
		<View style={{ backgroundColor: BACKDROP_COLOR }} className="flex-1">
			{/* Top Toolbar: Floating circular M3 Expressive buttons */}
			<View className="flex-row items-center justify-between px-4 pt-3 pb-2">
				<Pressable
					onPress={handleBack}
					accessibilityLabel="Go back"
					className="bg-surface h-11 w-11 items-center justify-center rounded-full active:bg-indigo-50"
				>
					<MaterialIcons name="arrow-back" size={22} color="#0F172A" />
				</Pressable>

				<View className="flex-row items-center gap-2">
					<Pressable
						onPress={handleEdit}
						accessibilityLabel="Edit task"
						className="bg-surface h-11 w-11 items-center justify-center rounded-full active:bg-indigo-50"
					>
						<MaterialIcons name="edit" size={20} color="#4F46E5" />
					</Pressable>

					<Pressable
						onPress={handleDeletePress}
						accessibilityLabel="Delete task"
						className="bg-surface h-11 w-11 items-center justify-center rounded-full active:bg-red-50"
					>
						<MaterialIcons name="delete-outline" size={22} color="#EF4444" />
					</Pressable>
				</View>
			</View>

			{/* Scrollable Expressive Body */}
			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: 12,
					paddingBottom: bottomInset + 88,
					gap: 20,
				}}
			>
				{/* Hero: Badges + Title */}
				<View className="gap-3 px-1">
					<View className="flex-row items-center gap-2">
						<PatternPill pattern={patternLabel} checked={isDone} />
						<View style={{ backgroundColor: statusBadge.bg }} className="rounded-full px-2.5 py-1">
							<AppText
								style={{ color: statusBadge.text }}
								className="font-interSBold text-[10px] leading-3 tracking-wide uppercase"
							>
								{statusBadge.label}
							</AppText>
						</View>
					</View>

					<AppText
						className={`font-interBold text-[28px] leading-[34px] capitalize ${
							isDone ? "text-text/45 line-through" : "text-text"
						}`}
					>
						{task.title}
					</AppText>
				</View>

				{/* 1. SCHEDULE */}
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Schedule
					</AppText>
					<View>
						<ExpressiveItem
							isFirst
							isLast={!formattedTime}
							className="bg-surface flex-row items-center gap-3.5 px-5 py-4"
						>
							<View className="h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
								<Ionicons
									name={task.kind === "one_time" ? "calendar-outline" : "repeat-outline"}
									size={20}
									color="#4F46E5"
								/>
							</View>
							<View className="flex-1">
								<AppText className="font-interMedium text-text text-base">{schedulePrimary}</AppText>
								<AppText className="text-secondary font-inter mt-0.5 text-xs">
									{scheduleSecondary}
								</AppText>
							</View>
						</ExpressiveItem>

						{formattedTime && (
							<ExpressiveItem
								isFirst={false}
								isLast
								className="bg-surface flex-row items-center gap-3.5 px-5 py-4"
							>
								<View
									style={{ backgroundColor: isOverdue ? "#FEE2E2" : "#EEF2FF" }}
									className="h-10 w-10 items-center justify-center rounded-full"
								>
									<Ionicons
										name={reminderActive ? "notifications-outline" : "time-outline"}
										size={20}
										color={isOverdue ? "#DC2626" : "#4F46E5"}
									/>
								</View>
								<View className="flex-1">
									<AppText
										style={isOverdue ? { color: "#B91C1C" } : undefined}
										className="font-interMedium text-text text-base"
									>
										{formattedTime}
									</AppText>
									<AppText className="text-secondary font-inter mt-0.5 text-xs">
										{isDone
											? "Completed for this schedule"
											: isOverdue
												? "Reminder time has passed"
												: reminderActive
													? "Notification reminder active"
													: "Scheduled time"}
									</AppText>
								</View>
							</ExpressiveItem>
						)}
					</View>
				</View>

				{/* 2. NOTES */}
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Notes
					</AppText>
					<ExpressiveItem isFirst isLast>
						{hasDescription ? (
							<View className="px-5 py-4">
								<AppText className="text-text font-inter text-base leading-6">
									{task.description?.trim()}
								</AppText>
							</View>
						) : (
							<Pressable
								onPress={handleEdit}
								className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
							>
								<View className="flex-row items-center gap-3">
									<View className="h-9 w-9 items-center justify-center rounded-full bg-slate-100">
										<Ionicons name="add" size={20} color="#64748B" />
									</View>
									<AppText className="text-secondary font-interMedium text-sm">
										Add a note or description
									</AppText>
								</View>
								<MaterialIcons name="chevron-right" size={22} color="#94A3B8" />
							</Pressable>
						)}
					</ExpressiveItem>
				</View>

				{/* 3. DETAILS */}
				{(completedLabel || createdLabel || task.timezone) && (
					<View className="gap-2">
						<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
							Details
						</AppText>
						<View>
							{completedLabel && (
								<ExpressiveItem
									isFirst
									isLast={!createdLabel && !task.timezone}
									className="bg-surface flex-row items-center justify-between px-5 py-3.5"
								>
									<AppText className="text-secondary font-inter text-sm">Completed</AppText>
									<AppText className="text-text font-interMedium text-sm">{completedLabel}</AppText>
								</ExpressiveItem>
							)}

							{createdLabel && (
								<ExpressiveItem
									isFirst={!completedLabel}
									isLast={!task.timezone}
									className="bg-surface flex-row items-center justify-between px-5 py-3.5"
								>
									<AppText className="text-secondary font-inter text-sm">Created</AppText>
									<AppText className="text-text font-interMedium text-sm">{createdLabel}</AppText>
								</ExpressiveItem>
							)}

							{task.timezone && (
								<ExpressiveItem
									isFirst={!completedLabel && !createdLabel}
									isLast
									className="bg-surface flex-row items-center justify-between px-5 py-3.5"
								>
									<AppText className="text-secondary font-inter text-sm">Timezone</AppText>
									<AppText className="text-text font-interMedium text-sm">{task.timezone}</AppText>
								</ExpressiveItem>
							)}
						</View>
					</View>
				)}
			</ScrollView>

			{/* Bottom Primary Action Pill (safe-area aware!) */}
			<View
				style={{
					paddingBottom: bottomInset,
					paddingTop: 12,
					paddingHorizontal: 16,
					backgroundColor: BACKDROP_COLOR,
				}}
			>
				<Pressable
					onPress={handleToggleStatus}
					style={{
						backgroundColor: isDone ? "#FFFFFF" : "#4F46E5",
					}}
					className="flex-row items-center justify-center gap-2 rounded-full py-4 active:opacity-85"
				>
					<Ionicons
						name={isDone ? "arrow-undo-outline" : "checkmark-circle"}
						size={22}
						color={isDone ? "#0F172A" : "#FFFFFF"}
					/>
					<AppText style={{ color: isDone ? "#0F172A" : "#FFFFFF" }} className="font-interSBold text-base">
						{isDone ? "Mark as Pending" : "Mark as Complete"}
					</AppText>
				</Pressable>
			</View>

			{/* ================= MODAL: DELETE TASK ================= */}
			<Modal
				visible={showDeleteModal}
				transparent
				animationType="fade"
				onRequestClose={() => setShowDeleteModal(false)}
			>
				<View className="flex-1 items-center justify-center bg-black/50 p-6">
					<View className="bg-surface w-full max-w-sm rounded-3xl p-6">
						<View className="mb-4 h-12 w-12 items-center justify-center rounded-full bg-red-50">
							<Ionicons name="trash-outline" size={24} color="#EF4444" />
						</View>

						<AppText className="font-interBold text-text text-xl">Delete Task?</AppText>
						<AppText className="text-secondary font-inter mt-2 text-sm leading-5">
							This will permanently delete this task and cancel any scheduled reminders. This action
							cannot be undone.
						</AppText>

						<View className="mt-6 flex-row justify-end gap-2">
							<Pressable
								onPress={() => setShowDeleteModal(false)}
								className="rounded-full px-5 py-2.5 active:bg-slate-100"
							>
								<AppText className="font-interMedium text-secondary text-sm">Cancel</AppText>
							</Pressable>
							<Pressable
								onPress={confirmDelete}
								disabled={isDeleting}
								className="rounded-full bg-red-500 px-5 py-2.5 active:bg-red-600"
							>
								<AppText className="font-interBold text-sm text-white">
									{isDeleting ? "Deleting..." : "Delete"}
								</AppText>
							</Pressable>
						</View>
					</View>
				</View>
			</Modal>
		</View>
	);
};

export default ViewTask;
