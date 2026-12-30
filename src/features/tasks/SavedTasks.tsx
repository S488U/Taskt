import { useCallback, useEffect, useMemo, useState } from "react";
import { AppState, Pressable, View } from "react-native";
import { ScrollView } from "react-native-gesture-handler";
import { router, useFocusEffect } from "expo-router";
import { Temporal } from "@js-temporal/polyfill";

// components
import Card from "../../components/Card";
import { EXPRESSIVE_GAP } from "../../components/ExpressiveItem";
import AppText from "../../components/AppText";
import ProgressCard from "../../components/ProgressCard";
import EmptyState from "../../components/EmptyState";
import FloatingButton from "../../components/FloatingButton";
import FontAwesome6 from "@expo/vector-icons/FontAwesome6";

import { taskService } from "../../db/taskService";
import type { TaskEntity, TaskStatus } from "./task.types";
import { DAY_LABELS, isTaskCompletedForDate } from "../../utils/scheduleUtils";
import { cancelTaskReminders, scheduleTaskReminder, subscribeTasksChanged } from "../../utils/notificationService";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";

const SavedTasks = () => {
	const [allTasks, setAllTasks] = useState<TaskEntity[]>([]);
	const [viewAll, setViewAll] = useState(false);
	const { showProgressCard, hapticsEnabled, hideCompletedTasks } = useSettings();

	const loadTasks = useCallback(async () => {
		try {
			const tasks = await taskService.getAllTask();
			setAllTasks(tasks || []);
		} catch (error) {
			console.error("Error loading tasks from db:", error);
		}
	}, []);

	useFocusEffect(
		useCallback(() => {
			loadTasks();
		}, [loadTasks])
	);

	useEffect(() => {
		const unsubscribe = subscribeTasksChanged(() => {
			loadTasks();
		});
		const appStateSub = AppState.addEventListener("change", (nextState) => {
			if (nextState === "active") {
				loadTasks();
			}
		});
		return () => {
			unsubscribe();
			appStateSub.remove();
		};
	}, [loadTasks]);

	const isForToday = useCallback((task: TaskEntity) => {
		try {
			const today = Temporal.Now.plainDateISO();
			const todayDateStr = today.toString();
			const todayWeekday = DAY_LABELS[today.dayOfWeek % 7];

			if (task.kind === "one_time") {
				return task.dueDate === todayDateStr;
			}
			if (task.kind === "recurring") {
				return Array.isArray(task.recurringDays) && task.recurringDays.includes(todayWeekday);
			}
			return false;
		} catch {
			return false;
		}
	}, []);

	const isTaskDone = useCallback((task: TaskEntity) => {
		return isTaskCompletedForDate(task);
	}, []);

	const isTaskMissed = useCallback(
		(task: TaskEntity) => {
			if (isTaskDone(task)) return false;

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
						const dueTime = Temporal.PlainTime.from(task.dueTime);
						return Temporal.PlainTime.compare(dueTime, nowTime) < 0;
					}
					return false;
				}

				if (task.kind === "recurring" && isForToday(task) && task.dueTime) {
					const dueTime = Temporal.PlainTime.from(task.dueTime);
					return Temporal.PlainTime.compare(dueTime, nowTime) < 0;
				}

				return false;
			} catch {
				return false;
			}
		},
		[isForToday, isTaskDone]
	);

	const dailyTasks = useMemo(() => {
		return allTasks.filter(isForToday);
	}, [allTasks, isForToday]);

	const todoExtra = useMemo(() => {
		const target = viewAll ? allTasks : dailyTasks;
		return {
			length: target.length,
			status: target.filter(isTaskDone).length,
		};
	}, [viewAll, allTasks, dailyTasks, isTaskDone]);

	const groupedTasks = useMemo(() => {
		const baseTasks = viewAll ? allTasks : dailyTasks;
		const missed = allTasks.filter(isTaskMissed);
		const missedIds = new Set(missed.map((item) => item.id));

		const pending = baseTasks.filter((item) => !isTaskDone(item) && !missedIds.has(item.id));
		const completed = hideCompletedTasks ? [] : baseTasks.filter(isTaskDone);

		return { missed, pending, completed };
	}, [allTasks, viewAll, dailyTasks, hideCompletedTasks, isTaskDone, isTaskMissed]);

	const hasVisibleTasks =
		groupedTasks.missed.length > 0 || groupedTasks.pending.length > 0 || groupedTasks.completed.length > 0;

	const handleToggle = useCallback(
		async (id: string, nextChecked: boolean) => {
			triggerHaptic(hapticsEnabled, nextChecked ? "success" : "selection");
			const nowStr = Temporal.Now.instant().toString();
			const nextStatus: TaskStatus = nextChecked ? "done" : "pending";

			let currentTask: TaskEntity | undefined;
			setAllTasks((prev) => {
				currentTask = prev.find((item) => item.id === id);
				return prev.map((item) =>
					item.id === id
						? {
								...item,
								status: nextStatus,
								completedAt: nextChecked ? nowStr : null,
							}
						: item
				);
			});

			try {
				await taskService.updateStatus(id, nextStatus);

				// Only cancel/reschedule notifications for ONE-TIME tasks.
				// For recurring tasks, keep the repeating weekly alarm intact!
				if (currentTask?.kind === "one_time") {
					if (nextChecked) {
						if (currentTask?.notificationId) {
							await cancelTaskReminders(currentTask.notificationId);
							await taskService.updateNotificationId(id, null);
							setAllTasks((prev) =>
								prev.map((item) => (item.id === id ? { ...item, notificationId: null } : item))
							);
						}
					} else if (currentTask) {
						const newNotificationId = await scheduleTaskReminder({
							...currentTask,
							status: "pending",
						});
						if (newNotificationId) {
							await taskService.updateNotificationId(id, newNotificationId);
							setAllTasks((prev) =>
								prev.map((item) =>
									item.id === id ? { ...item, notificationId: newNotificationId } : item
								)
							);
						}
					}
				}
			} catch (error) {
				console.error("Error updating status:", error);
			}
		},
		[hapticsEnabled]
	);

	const handleDelete = useCallback(
		async (id: string) => {
			triggerHaptic(hapticsEnabled, "warning");
			let taskToDelete: TaskEntity | undefined;
			setAllTasks((prev) => {
				taskToDelete = prev.find((item) => item?.id === id);
				return prev.filter((item) => item?.id !== id);
			});

			try {
				if (taskToDelete?.notificationId) {
					await cancelTaskReminders(taskToDelete.notificationId);
				}
				await taskService.deleteTask(id);
			} catch (error) {
				console.error("Error deleting task:", error);
			}
		},
		[hapticsEnabled]
	);

	const handleViewTask = useCallback(
		(task: TaskEntity) => {
			triggerHaptic(hapticsEnabled, "selection");
			router.push({ pathname: "/view", params: { id: task.id } });
		},
		[hapticsEnabled]
	);

	const renderGroup = useCallback(
		(tasks: TaskEntity[], header?: string) => {
			if (tasks.length === 0) return null;

			return (
				<View className="gap-2">
					{header && (
						<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
							{header}
						</AppText>
					)}
					<View>
						{tasks.map((item, index) => (
							<Card
								key={item.id}
								item={item}
								checked={isTaskDone(item)}
								isFirst={index === 0}
								isLast={index === tasks.length - 1}
								bottomGap={index === tasks.length - 1 ? 0 : EXPRESSIVE_GAP}
								onDelete={handleDelete}
								onToggle={handleToggle}
								onPress={handleViewTask}
							/>
						))}
					</View>
				</View>
			);
		},
		[handleDelete, handleToggle, handleViewTask, isTaskDone]
	);

	// State 1: Brand New User (Zero tasks exist anywhere in the app)
	if (allTasks.length === 0) {
		return (
			<EmptyState
				type="first_time"
				title="Plan your day with Taskt"
				description="Set up one-time reminders or recurring habits. Everything is saved locally and rings on time."
				buttonText="Create a Task"
				onAction={() => {
					triggerHaptic(hapticsEnabled, "impact");
					router.push("/create");
				}}
			/>
		);
	}

	// State 2: Daily Clear (Tasks exist in DB, but none scheduled for today, missed, or all done)
	if (!hasVisibleTasks) {
		return (
			<>
				{showProgressCard && todoExtra.length > 0 && <ProgressCard todoExtra={todoExtra} />}
				<EmptyState
					type="all_clear"
					title="All clear for today"
					description="Your daily tasks have been completed or you haven't scheduled any for today. Ready to start fresh?"
					buttonText="Schedule a Task"
					secondaryButtonText={viewAll ? undefined : "View All Tasks"}
					onAction={() => {
						triggerHaptic(hapticsEnabled, "impact");
						router.push("/create");
					}}
					onSecondaryAction={() => {
						triggerHaptic(hapticsEnabled, "selection");
						setViewAll(true);
					}}
				/>
			</>
		);
	}

	// State 3: Active Task List
	return (
		<>
			{showProgressCard && (
				<View style={{ marginBottom: 16 }}>
					<ProgressCard todoExtra={todoExtra} />
				</View>
			)}

			<View className="mb-3 flex-row items-center justify-between gap-3 px-1">
				<AppText className="font-interBold text-text flex-1 text-xl capitalize" numberOfLines={1}>
					{viewAll ? "all tasks" : "daily tasks"}
				</AppText>
				<Pressable
					onPress={() => {
						triggerHaptic(hapticsEnabled, "selection");
						setViewAll((prev) => !prev);
					}}
					className="bg-surface shrink-0 rounded-full px-3.5 py-1.5 active:bg-indigo-50"
					style={{ flexShrink: 0 }}
				>
					<AppText
						key={viewAll ? "today" : "all"}
						className="font-interSBold text-primary text-xs"
						numberOfLines={1}
					>
						{viewAll ? "View Today" : "View All"}
					</AppText>
				</Pressable>
			</View>
			<ScrollView
				className="flex-1"
				contentContainerStyle={{ paddingHorizontal: 4, paddingTop: 4, paddingBottom: 96, gap: 16 }}
				showsVerticalScrollIndicator={false}
			>
				{renderGroup(groupedTasks.missed, "Overdue")}
				{renderGroup(
					groupedTasks.pending,
					groupedTasks.missed.length > 0 || groupedTasks.completed.length > 0
						? viewAll
							? "Upcoming"
							: "Up Next"
						: undefined
				)}
				{renderGroup(groupedTasks.completed, "Completed")}
			</ScrollView>
			<FloatingButton
				icon={<FontAwesome6 name="add" size={20} color="#FFFFFF" />}
				onPress={() => {
					triggerHaptic(hapticsEnabled, "impact");
					router.push("/create");
				}}
			/>
		</>
	);
};

export default SavedTasks;
