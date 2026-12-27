import { View, Pressable } from "react-native";
import { useState, useEffect, useMemo } from "react";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Temporal } from "@js-temporal/polyfill";

import AppText from "../../components/AppText";
import ExpressiveItem from "../../components/ExpressiveItem";
import { useTaskDraft } from "../../context/TaskDraftContext";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";

import type { RecurringMode, Weekday } from "./task.types";
import { DAY_LABELS, getPresetDays, hasFutureOccurrence } from "../../utils/scheduleUtils";

const DAY_SHORT_MAP: Record<Weekday, string> = {
	Su: "S",
	M: "M",
	T: "T",
	W: "W",
	Th: "T",
	F: "F",
	S: "S",
};

const formatTimeString = (timeStr?: string) => {
	if (!timeStr) return "Select time";
	try {
		const plainTime = Temporal.PlainTime.from(timeStr);
		const hour12 = plainTime.hour % 12 || 12;
		const hour = hour12.toString().padStart(2, "0");
		const minute = plainTime.minute.toString().padStart(2, "0");
		const meridian = plainTime.hour >= 12 ? "PM" : "AM";
		return `${hour}:${minute} ${meridian}`;
	} catch {
		return timeStr;
	}
};

type RecurringProps = {
	onErrorChange?: (hasError: boolean) => void;
};

const Recurring = ({ onErrorChange }: RecurringProps) => {
	const { draft, updateDraft } = useTaskDraft();
	const { hapticsEnabled } = useSettings();
	const [hasInteracted, setHasInteracted] = useState(false);

	const isPast = useMemo(() => {
		if (!hasInteracted || !draft.recurringDays.length || !draft.time) return false;
		return !hasFutureOccurrence({
			days: draft.recurringDays,
			time: draft.time,
		});
	}, [hasInteracted, draft.recurringDays, draft.time]);

	useEffect(() => {
		onErrorChange?.(isPast);
	}, [isPast, onErrorChange]);

	const toggleDay = (day: Weekday) => {
		triggerHaptic(hapticsEnabled, "selection");
		setHasInteracted(true);
		const currentDays = draft.recurringDays || [];
		const days = currentDays.includes(day) ? currentDays.filter((d) => d !== day) : [...currentDays, day];

		updateDraft({
			recurringMode: "custom",
			recurringDays: days,
		});
	};

	useEffect(() => {
		if (draft.recurringMode === "custom") return;

		const presetDays = getPresetDays(draft.recurringMode);
		if (presetDays.length) {
			updateDraft({
				recurringDays: presetDays,
			});
		}
	}, [draft.recurringMode, updateDraft]);

	return (
		<View className="gap-2">
			<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">Schedule</AppText>
			<View>
				{/* Presets + Circular Weekday Chips */}
				<ExpressiveItem isFirst isLast={false} className="bg-surface gap-4 px-5 py-4">
					<View className="flex-row gap-2">
						{(["today", "tomorrow", "everyday"] as RecurringMode[]).map((item) => {
							const active = draft.recurringMode === item;
							return (
								<Pressable
									key={item}
									onPress={() => {
										triggerHaptic(hapticsEnabled, "selection");
										setHasInteracted(true);
										updateDraft({
											recurringMode: item,
											recurringDays: getPresetDays(item),
										});
									}}
									style={{ backgroundColor: active ? "#4F46E5" : "#EEF2FF" }}
									className="flex-1 rounded-full py-2 active:opacity-80"
								>
									<AppText
										numberOfLines={1}
										style={{ color: active ? "#FFFFFF" : "#4F46E5" }}
										className="font-interSBold text-center text-xs capitalize"
									>
										{item}
									</AppText>
								</Pressable>
							);
						})}
					</View>

					<View className="gap-2">
						<AppText className="text-secondary font-inter text-xs">Repeat on</AppText>
						<View className="flex-row items-center justify-between">
							{DAY_LABELS.map((day) => {
								const selected = draft.recurringDays?.includes(day);
								return (
									<Pressable
										key={day}
										onPress={() => toggleDay(day)}
										accessibilityLabel={day}
										accessibilityState={{ selected }}
										style={{ backgroundColor: selected ? "#4F46E5" : "#F1F5F9" }}
										className="h-10 w-10 items-center justify-center rounded-full active:opacity-80"
									>
										<AppText
											style={{ color: selected ? "#FFFFFF" : "#475569" }}
											className="font-interSBold text-sm"
										>
											{DAY_SHORT_MAP[day]}
										</AppText>
									</Pressable>
								);
							})}
						</View>
					</View>
				</ExpressiveItem>

				{/* Time Picker Row */}
				<ExpressiveItem isFirst={false} isLast>
					<Pressable
						onPress={() => {
							triggerHaptic(hapticsEnabled, "selection");
							router.push("/timepicker");
						}}
						className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
					>
						<View className="flex-row items-center gap-3.5">
							<View
								style={{ backgroundColor: isPast ? "#FEE2E2" : "#EEF2FF" }}
								className="h-10 w-10 items-center justify-center rounded-full"
							>
								<Ionicons name="time-outline" size={20} color={isPast ? "#DC2626" : "#4F46E5"} />
							</View>
							<View>
								<AppText className="text-secondary font-inter text-xs">Reminder Time</AppText>
								<AppText
									style={isPast ? { color: "#B91C1C" } : undefined}
									className="font-interMedium text-text mt-0.5 text-base"
								>
									{formatTimeString(draft.time)}
								</AppText>
							</View>
						</View>
						<MaterialIcons name="chevron-right" size={22} color="#94A3B8" />
					</Pressable>
				</ExpressiveItem>
			</View>

			{isPast && (
				<View className="flex-row items-center gap-1.5 px-1 pt-0.5">
					<Ionicons name="alert-circle-outline" size={14} color="#DC2626" />
					<AppText className="text-danger font-inter text-xs">
						No upcoming occurrence. Choose another time or day.
					</AppText>
				</View>
			)}
		</View>
	);
};

export default Recurring;
