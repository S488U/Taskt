import React, { memo, useState, useMemo, useCallback, useEffect, useRef } from "react";
import { AppState, View, Pressable } from "react-native";
import { FlatList } from "react-native-gesture-handler";
import { router, useFocusEffect } from "expo-router";
import { Ionicons } from "@expo/vector-icons";
import { Temporal } from "@js-temporal/polyfill";

// components
import AppText from "../../components/AppText";
import Card from "../../components/Card";
import { EXPRESSIVE_GAP } from "../../components/ExpressiveItem";

// services & utils
import { taskService } from "../../db/taskService";
import type { TaskEntity, TaskStatus } from "../tasks/task.types";
import { DAY_LABELS, isTaskCompletedForDate } from "../../utils/scheduleUtils";
import { cancelTaskReminders, scheduleTaskReminder, subscribeTasksChanged } from "../../utils/notificationService";
import { getToday, getCalendarDates, formatSelectedDate } from "../../utils/temporal/datePicker";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const CELL_WIDTH_PERCENT = `${100 / 7}%` as const;

type FilterType = "all" | "recurring" | "one_time";

const formatMonthYear = (displayedMonth: Temporal.PlainYearMonth) => {
	return displayedMonth.toPlainDate({ day: 1 }).toLocaleString(undefined, {
		month: "long",
		year: "numeric",
	});
};

interface CalendarDayCellProps {
	dateStr: string;
	day: number;
	isCurrentMonth: boolean;
	isToday: boolean;
	isSelected: boolean;
	hasTasks: boolean;
	onPress: (dateStr: string) => void;
}

// Memoized day cell so selecting a date only re-renders 2 cells,
// and toggling, deleting, or filtering tasks skips all 42 cells.
const CalendarDayCell = memo(
	({ dateStr, day, isCurrentMonth, isToday, isSelected, hasTasks, onPress }: CalendarDayCellProps) => {
		const handlePress = useCallback(() => {
			onPress(dateStr);
		}, [dateStr, onPress]);

		return (
			<View style={{ width: CELL_WIDTH_PERCENT }} className="h-10 items-center justify-center">
				<Pressable onPress={handlePress} className="items-center justify-center">
					<View
						style={{
							width: 34,
							height: 34,
							borderRadius: 17,
							overflow: "hidden",
							alignItems: "center",
							justifyContent: "center",
							backgroundColor: isSelected ? "#4F46E5" : "transparent",
							borderWidth: isToday && !isSelected ? 2 : 0,
							borderColor: "#4F46E5",
						}}
					>
						<AppText
							className={`text-xs ${
								isSelected
									? "font-interBold text-white"
									: isToday
										? "font-interBold text-text"
										: !isCurrentMonth
											? "font-interMedium text-secondary/40"
											: "font-interMedium text-text"
							}`}
						>
							{day}
						</AppText>

						{/* Indicator dot inside the circle */}
						{hasTasks && (
							<View
								style={{
									position: "absolute",
									bottom: 3,
									width: 4,
									height: 4,
									borderRadius: 2,
									backgroundColor: isSelected ? "#FFFFFF" : "#4F46E5",
								}}
							/>
						)}
					</View>
				</Pressable>
			</View>
		);
	}
);

CalendarDayCell.displayName = "CalendarDayCell";

const CalendarScreen = () => {
	const today = useMemo(() => getToday(), []);
	const todayStr = useMemo(() => today.toString(), [today]);

	const [allTasks, setAllTasks] = useState<TaskEntity[]>([]);
	const [selectedDate, setSelectedDate] = useState<Temporal.PlainDate>(today);
	const [displayedMonth, setDisplayedMonth] = useState<Temporal.PlainYearMonth>(() =>
		Temporal.PlainYearMonth.from({ year: today.year, month: today.month })
	);
	const [activeFilter, setActiveFilter] = useState<FilterType>("all");
	const { hapticsEnabled, hideRecurringCalendarDots } = useSettings();
	const displayedMonthRef = useRef(displayedMonth);
	const hapticsRef = useRef(hapticsEnabled);

	useEffect(() => {
		displayedMonthRef.current = displayedMonth;
	}, [displayedMonth]);

	useEffect(() => {
		hapticsRef.current = hapticsEnabled;
	}, [hapticsEnabled]);

	const loadTasks = useCallback(async () => {
		try {
			const tasks = await taskService.getAllTask();
			setAllTasks(tasks || []);
		} catch (error) {
			console.error("Error loading tasks for calendar:", error);
		}
	}, []);

	// Preload on mount so swiping to Calendar before focus never flashes 0 tasks
	useEffect(() => {
		let cancelled = false;
		taskService
			.getAllTask()
			.then((tasks) => {
				if (!cancelled) setAllTasks(tasks || []);
			})
			.catch((error) => {
				console.error("Error loading tasks for calendar:", error);
			});
		return () => {
			cancelled = true;
		};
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

	// Navigation
	const goToPreviousMonth = useCallback(() => {
		triggerHaptic(hapticsEnabled, "selection");
		setDisplayedMonth((current) => current.subtract({ months: 1 }));
	}, [hapticsEnabled]);

	const goToNextMonth = useCallback(() => {
		triggerHaptic(hapticsEnabled, "selection");
		setDisplayedMonth((current) => current.add({ months: 1 }));
	}, [hapticsEnabled]);

	const goToToday = useCallback(() => {
		triggerHaptic(hapticsEnabled, "selection");
		setSelectedDate(today);
		setDisplayedMonth(Temporal.PlainYearMonth.from({ year: today.year, month: today.month }));
	}, [today, hapticsEnabled]);

	const handleDatePress = useCallback((dateStr: string) => {
		triggerHaptic(hapticsRef.current, "selection");
		const date = Temporal.PlainDate.from(dateStr);
		setSelectedDate(date);
		const currentMonth = displayedMonthRef.current;
		if (date.year !== currentMonth.year || date.month !== currentMonth.month) {
			setDisplayedMonth(Temporal.PlainYearMonth.from({ year: date.year, month: date.month }));
		}
	}, []);

	// Calendar Grid Dates
	const calendarDates = useMemo(() => getCalendarDates(displayedMonth), [displayedMonth]);
	const calendarCells = useMemo(
		() =>
			calendarDates.map((date) => ({
				dateStr: date.toString(),
				day: date.day,
				isCurrentMonth: date.year === displayedMonth.year && date.month === displayedMonth.month,
			})),
		[calendarDates, displayedMonth]
	);
	const selectedDateStr = useMemo(() => selectedDate.toString(), [selectedDate]);

	// Helper to determine if a task applies to a specific PlainDate
	const isTaskOnDate = useCallback((task: TaskEntity, date: Temporal.PlainDate) => {
		try {
			const dateStr = date.toString();
			const weekday = DAY_LABELS[date.dayOfWeek % 7];

			if (task.kind === "one_time") {
				return task.dueDate === dateStr;
			}
			if (task.kind === "recurring") {
				return Array.isArray(task.recurringDays) && task.recurringDays.includes(weekday);
			}
			return false;
		} catch {
			return false;
		}
	}, []);

	// Dates in displayed grid that have at least one task (for dot indicators)
	const datesWithTasks = useMemo(() => {
		const set = new Set<string>();
		if (allTasks.length === 0) return set;

		const candidateTasks = hideRecurringCalendarDots
			? allTasks.filter((task) => task.kind === "one_time")
			: allTasks;

		if (candidateTasks.length === 0) return set;

		for (const date of calendarDates) {
			const dateStr = date.toString();
			const hasTask = candidateTasks.some((task) => isTaskOnDate(task, date));
			if (hasTask) {
				set.add(dateStr);
			}
		}
		return set;
	}, [allTasks, calendarDates, isTaskOnDate, hideRecurringCalendarDots]);

	const isTaskDoneOnSelectedDate = useCallback(
		(task: TaskEntity) => {
			return isTaskCompletedForDate(task, selectedDate);
		},
		[selectedDate]
	);

	// Tasks for the selected date, filtered by kind and sorted (pending first, completed last)
	const tasksForSelectedDate = useMemo(() => {
		const filtered = allTasks.filter((task) => {
			const matchesDate = isTaskOnDate(task, selectedDate);
			if (!matchesDate) return false;

			if (activeFilter === "recurring") return task.kind === "recurring";
			if (activeFilter === "one_time") return task.kind === "one_time";
			return true;
		});

		return [...filtered].sort((a, b) => {
			const aDone = isTaskDoneOnSelectedDate(a);
			const bDone = isTaskDoneOnSelectedDate(b);
			if (aDone === bDone) return 0;
			return aDone ? 1 : -1;
		});
	}, [allTasks, selectedDate, activeFilter, isTaskOnDate, isTaskDoneOnSelectedDate]);

	// Task actions (matching SavedTasks.tsx behavior)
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

				// Only cancel/reschedule notifications for ONE-TIME tasks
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
				console.error("Error updating status in calendar:", error);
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
				console.error("Error deleting task in calendar:", error);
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

	const keyExtractor = useCallback((item: TaskEntity) => item.id, []);

	const renderItem = useCallback(
		({ item, index }: { item: TaskEntity; index: number }) => {
			const done = isTaskDoneOnSelectedDate(item);
			const prevItem = index > 0 ? tasksForSelectedDate[index - 1] : undefined;
			const nextItem = index < tasksForSelectedDate.length - 1 ? tasksForSelectedDate[index + 1] : undefined;
			const isFirst = !prevItem || isTaskDoneOnSelectedDate(prevItem) !== done;
			const isLast = !nextItem || isTaskDoneOnSelectedDate(nextItem) !== done;
			const bottomGap = !nextItem ? 0 : isLast ? 14 : EXPRESSIVE_GAP;

			return (
				<Card
					item={item}
					checked={done}
					isFirst={isFirst}
					isLast={isLast}
					bottomGap={bottomGap}
					onDelete={handleDelete}
					onToggle={handleToggle}
					onPress={handleViewTask}
				/>
			);
		},
		[handleDelete, handleToggle, handleViewTask, isTaskDoneOnSelectedDate, tasksForSelectedDate]
	);

	const isSelectedToday = selectedDateStr === todayStr;
	const selectedDateLabel = isSelectedToday ? "Today" : formatSelectedDate(selectedDate);

	return (
		<View style={{ backgroundColor: "#EEF1F6" }} className="flex-1 px-4 pt-3">
			{/* Top Bar: Title + Today Pill */}
			<View className="flex-row items-center justify-between pb-3">
				<AppText className="font-interBold text-text text-3xl">Calendar</AppText>
				<Pressable onPress={goToToday} className="bg-surface rounded-full px-4 py-1.5 active:bg-indigo-50">
					<AppText className="font-interSBold text-primary text-xs">Today</AppText>
				</Pressable>
			</View>

			{/* Filter Chips */}
			<View className="flex-row gap-2 pb-3">
				<Pressable
					onPress={() => {
						triggerHaptic(hapticsEnabled, "selection");
						setActiveFilter("all");
					}}
					style={{ backgroundColor: activeFilter === "all" ? "#4F46E5" : "#FFFFFF" }}
					className="rounded-full px-4 py-2 active:opacity-85"
				>
					<AppText
						style={{ color: activeFilter === "all" ? "#FFFFFF" : "#475569" }}
						className="font-interSBold text-xs"
					>
						All Tasks
					</AppText>
				</Pressable>

				<Pressable
					onPress={() => {
						triggerHaptic(hapticsEnabled, "selection");
						setActiveFilter("recurring");
					}}
					style={{ backgroundColor: activeFilter === "recurring" ? "#4F46E5" : "#FFFFFF" }}
					className="rounded-full px-4 py-2 active:opacity-85"
				>
					<AppText
						style={{ color: activeFilter === "recurring" ? "#FFFFFF" : "#475569" }}
						className="font-interSBold text-xs"
					>
						Repeating
					</AppText>
				</Pressable>

				<Pressable
					onPress={() => {
						triggerHaptic(hapticsEnabled, "selection");
						setActiveFilter("one_time");
					}}
					style={{ backgroundColor: activeFilter === "one_time" ? "#4F46E5" : "#FFFFFF" }}
					className="rounded-full px-4 py-2 active:opacity-85"
				>
					<AppText
						style={{ color: activeFilter === "one_time" ? "#FFFFFF" : "#475569" }}
						className="font-interSBold text-xs"
					>
						One-time
					</AppText>
				</Pressable>
			</View>

			{/* Calendar Card */}
			<View style={{ borderRadius: 24, marginBottom: 16 }} className="bg-surface px-5 py-4">
				{/* Month header & navigation */}
				<View className="flex-row items-center justify-between px-1 pb-2">
					<AppText className="font-interBold text-text text-lg">{formatMonthYear(displayedMonth)}</AppText>
					<View className="flex-row gap-2">
						<Pressable
							onPress={goToPreviousMonth}
							accessibilityLabel="Previous month"
							className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 active:bg-indigo-50"
						>
							<Ionicons name="chevron-back" size={18} color="#0F172A" />
						</Pressable>
						<Pressable
							onPress={goToNextMonth}
							accessibilityLabel="Next month"
							className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 active:bg-indigo-50"
						>
							<Ionicons name="chevron-forward" size={18} color="#0F172A" />
						</Pressable>
					</View>
				</View>

				{/* Weekdays */}
				<View className="flex-row pt-1">
					{weekdays.map((day) => (
						<View
							key={day}
							style={{ width: CELL_WIDTH_PERCENT }}
							className="items-center justify-center py-1"
						>
							<AppText className="font-interSBold text-secondary text-xs">{day}</AppText>
						</View>
					))}
				</View>

				{/* Days Grid */}
				<View className="flex-row flex-wrap pt-1">
					{calendarCells.map((cell) => (
						<CalendarDayCell
							key={cell.dateStr}
							dateStr={cell.dateStr}
							day={cell.day}
							isCurrentMonth={cell.isCurrentMonth}
							isToday={cell.dateStr === todayStr}
							isSelected={cell.dateStr === selectedDateStr}
							hasTasks={datesWithTasks.has(cell.dateStr)}
							onPress={handleDatePress}
						/>
					))}
				</View>
			</View>

			{/* Section Header: Tasks for Date */}
			<View className="flex-row items-center justify-between px-1 pb-3">
				<AppText className="font-interBold text-text text-lg">Tasks for {selectedDateLabel}</AppText>
				<View className="bg-primary/10 rounded-full px-2.5 py-0.5">
					<AppText className="font-interSBold text-primary text-xs">
						{tasksForSelectedDate.length} {tasksForSelectedDate.length === 1 ? "task" : "tasks"}
					</AppText>
				</View>
			</View>

			{/* Task List (Using our own Card layout!) */}
			{tasksForSelectedDate.length > 0 ? (
				<FlatList
					className="flex-1"
					data={tasksForSelectedDate}
					keyExtractor={keyExtractor}
					renderItem={renderItem}
					contentContainerClassName="flex flex-col pb-6 px-1 pt-1"
					showsVerticalScrollIndicator={false}
					removeClippedSubviews={true}
					maxToRenderPerBatch={8}
					windowSize={5}
				/>
			) : (
				<View className="flex-1 items-center justify-center pb-12">
					<Ionicons name="calendar-outline" size={40} color="#94A3B8" />
					<AppText className="text-secondary font-interMedium mt-2 text-sm">
						No tasks scheduled for this day
					</AppText>
				</View>
			)}
		</View>
	);
};

export default CalendarScreen;
