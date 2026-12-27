import React, { useCallback, useMemo, useState } from "react";
import { View, Pressable } from "react-native";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Temporal } from "@js-temporal/polyfill";

import AppText from "../../AppText";
import ExpressiveItem from "../../ExpressiveItem";
import { getToday, formatSelectedDate } from "../../../utils/temporal/datePicker";
import { parseTime } from "../../../utils/dateTime";
import DateGrid from "./DateGrid";

import SchedulerLayout from "../layout/SchedulerLayout";
import { useTaskDraft } from "../../../context/TaskDraftContext";
import { useSettings } from "../../../context/SettingsContext";
import { triggerHaptic } from "../../../utils/haptics";

const formatMonthYear = (displayedMonth: Temporal.PlainYearMonth) => {
	return displayedMonth.toPlainDate({ day: 1 }).toLocaleString(undefined, {
		month: "long",
		year: "numeric",
	});
};

const DateScreen = () => {
	const { draft, updateDraft } = useTaskDraft();
	const { hapticsEnabled } = useSettings();
	const today = useMemo(() => getToday(), []);

	const [displayedMonth, setDisplayedMonth] = useState<Temporal.PlainYearMonth>(() => {
		try {
			if (draft.date) {
				const initialDate = Temporal.PlainDate.from(draft.date);
				return Temporal.PlainYearMonth.from({
					year: initialDate.year,
					month: initialDate.month,
				});
			}
		} catch {
			// fallback
		}
		return Temporal.PlainYearMonth.from({
			year: today.year,
			month: today.month,
		});
	});

	const [selectedDate, setSelectedDate] = useState<Temporal.PlainDate>(() => {
		try {
			return draft.date ? Temporal.PlainDate.from(draft.date) : today;
		} catch {
			return today;
		}
	});

	const monthTitle = useMemo(() => formatMonthYear(displayedMonth), [displayedMonth]);
	const formattedDraftTime = draft.time ? parseTime(draft.time) : "Set time";

	const goToPreviousMonth = useCallback(() => {
		triggerHaptic(hapticsEnabled, "selection");
		setDisplayedMonth((currentMonth) => currentMonth.subtract({ months: 1 }));
	}, [hapticsEnabled]);

	const goToNextMonth = useCallback(() => {
		triggerHaptic(hapticsEnabled, "selection");
		setDisplayedMonth((currentMonth) => currentMonth.add({ months: 1 }));
	}, [hapticsEnabled]);

	const handleConfirm = useCallback(() => {
		updateDraft({ date: selectedDate.toString() });
		router.back();
	}, [selectedDate, updateDraft]);

	return (
		<SchedulerLayout title="Date" onConfirm={handleConfirm}>
			<View style={{ gap: 20 }}>
				{/* Flat M3 Expressive Calendar Card */}
				<View style={{ borderRadius: 24 }} className="bg-surface w-full px-5 py-5">
					<View className="flex-row items-center justify-between px-1">
						<AppText className="font-interBold text-text text-lg">{monthTitle}</AppText>

						<View className="flex-row gap-2">
							<Pressable
								onPress={goToPreviousMonth}
								accessibilityLabel="Previous month"
								className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 active:bg-indigo-50"
							>
								<MaterialIcons name="chevron-left" size={22} color="#0F172A" />
							</Pressable>

							<Pressable
								onPress={goToNextMonth}
								accessibilityLabel="Next month"
								className="h-9 w-9 items-center justify-center rounded-full bg-slate-100 active:bg-indigo-50"
							>
								<MaterialIcons name="chevron-right" size={22} color="#0F172A" />
							</Pressable>
						</View>
					</View>

					<DateGrid
						displayedMonth={displayedMonth}
						selectedDate={selectedDate}
						today={today}
						setDisplayedMonth={setDisplayedMonth}
						setSelectedDate={setSelectedDate}
					/>
				</View>

				{/* Grouped Summary & Time Shortcut */}
				<View>
					<ExpressiveItem
						isFirst
						isLast={false}
						className="bg-surface flex-row items-center justify-between px-5 py-4"
					>
						<View className="flex-row items-center gap-3.5">
							<View className="h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
								<Ionicons name="calendar-outline" size={20} color="#4F46E5" />
							</View>
							<View>
								<AppText className="text-secondary font-inter text-xs">Selected Date</AppText>
								<AppText className="font-interMedium text-text mt-0.5 text-base">
									{formatSelectedDate(selectedDate)}
								</AppText>
							</View>
						</View>
					</ExpressiveItem>

					<ExpressiveItem isFirst={false} isLast>
						<Pressable
							onPress={() => {
								triggerHaptic(hapticsEnabled, "selection");
								router.push("/timepicker");
							}}
							className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
						>
							<View className="flex-row items-center gap-3.5">
								<View className="h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
									<Ionicons name="time-outline" size={20} color="#4F46E5" />
								</View>
								<View>
									<AppText className="text-secondary font-inter text-xs">Reminder Time</AppText>
									<AppText className="font-interMedium text-text mt-0.5 text-base">
										{formattedDraftTime}
									</AppText>
								</View>
							</View>
							<MaterialIcons name="chevron-right" size={22} color="#94A3B8" />
						</Pressable>
					</ExpressiveItem>
				</View>
			</View>
		</SchedulerLayout>
	);
};

export default DateScreen;
