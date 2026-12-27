import { View, Pressable } from "react-native";
import { useEffect, useMemo } from "react";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import { router } from "expo-router";
import { Temporal } from "@js-temporal/polyfill";

import AppText from "../../components/AppText";
import ExpressiveItem from "../../components/ExpressiveItem";
import { useTaskDraft } from "../../context/TaskDraftContext";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";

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

const formatDateString = (dateStr?: string) => {
	if (!dateStr) return "Select date";
	try {
		const plainDate = Temporal.PlainDate.from(dateStr);
		return plainDate.toLocaleString(undefined, {
			weekday: "short",
			day: "2-digit",
			month: "short",
			year: "numeric",
		});
	} catch {
		return dateStr;
	}
};

type OneTimeProps = {
	onErrorChange?: (hasError: boolean) => void;
};

const OneTime = ({ onErrorChange }: OneTimeProps) => {
	const { draft } = useTaskDraft();
	const { hapticsEnabled } = useSettings();

	const isPast = useMemo(() => {
		try {
			if (!draft.date) return false;
			const today = Temporal.Now.plainDateISO();
			const taskDate = Temporal.PlainDate.from(draft.date);
			const dateCmp = Temporal.PlainDate.compare(taskDate, today);
			if (dateCmp < 0) return true;
			if (dateCmp === 0 && draft.time) {
				const nowTime = Temporal.Now.plainTimeISO().round({
					smallestUnit: "minute",
					roundingMode: "floor",
				});
				const taskTime = Temporal.PlainTime.from(draft.time);
				return Temporal.PlainTime.compare(taskTime, nowTime) < 0;
			}
			return false;
		} catch {
			return false;
		}
	}, [draft.date, draft.time]);

	useEffect(() => {
		onErrorChange?.(isPast);
	}, [isPast, onErrorChange]);

	return (
		<View className="gap-2">
			<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">Schedule</AppText>
			<View>
				<ExpressiveItem isFirst isLast={false}>
					<Pressable
						onPress={() => {
							triggerHaptic(hapticsEnabled, "selection");
							router.push("/datepicker");
						}}
						className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
					>
						<View className="flex-row items-center gap-3.5">
							<View
								style={{ backgroundColor: isPast ? "#FEE2E2" : "#EEF2FF" }}
								className="h-10 w-10 items-center justify-center rounded-full"
							>
								<Ionicons name="calendar-outline" size={20} color={isPast ? "#DC2626" : "#4F46E5"} />
							</View>
							<View>
								<AppText className="text-secondary font-inter text-xs">Date</AppText>
								<AppText
									style={isPast ? { color: "#B91C1C" } : undefined}
									className="font-interMedium text-text mt-0.5 text-base"
								>
									{formatDateString(draft.date)}
								</AppText>
							</View>
						</View>
						<MaterialIcons name="chevron-right" size={22} color="#94A3B8" />
					</Pressable>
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
						Choose a future date or time for this reminder.
					</AppText>
				</View>
			)}
		</View>
	);
};

export default OneTime;
