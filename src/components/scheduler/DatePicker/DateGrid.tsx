import React, { memo, useMemo, useCallback, useRef } from "react";
import { View, Pressable } from "react-native";
import { getCalendarDates } from "../../../utils/temporal/datePicker";
import { Temporal } from "@js-temporal/polyfill";
import AppText from "../../AppText";
import { useSettings } from "../../../context/SettingsContext";
import { triggerHaptic } from "../../../utils/haptics";

type DatePickerGridProps = {
	displayedMonth: Temporal.PlainYearMonth;
	selectedDate: Temporal.PlainDate;
	today: Temporal.PlainDate;
	setDisplayedMonth: React.Dispatch<React.SetStateAction<Temporal.PlainYearMonth>>;
	setSelectedDate: React.Dispatch<React.SetStateAction<Temporal.PlainDate>>;
};

const weekdays = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const CELL_WIDTH_PERCENT = `${100 / 7}%` as const;

interface DateCellProps {
	dateStr: string;
	day: number;
	isCurrentMonth: boolean;
	isToday: boolean;
	isSelected: boolean;
	onSelect: (dateStr: string) => void;
}

/**
 * Memoized single date cell so selecting a new date only re-renders
 * the previously selected cell and the newly selected cell (2 cells vs 42).
 */
const DateCell = memo(({ dateStr, day, isCurrentMonth, isToday, isSelected, onSelect }: DateCellProps) => {
	const handlePress = useCallback(() => {
		onSelect(dateStr);
	}, [dateStr, onSelect]);

	return (
		<View style={{ width: CELL_WIDTH_PERCENT }} className="h-11 items-center justify-center">
			<Pressable onPress={handlePress} hitSlop={4}>
				<View
					style={{
						backgroundColor: isSelected ? "#4F46E5" : "transparent",
						borderWidth: isToday && !isSelected ? 1.5 : 0,
						borderColor: "#4F46E5",
					}}
					className="h-9 w-9 items-center justify-center rounded-full"
				>
					<AppText
						style={{
							color: isSelected ? "#FFFFFF" : !isCurrentMonth ? "#94A3B8" : "#0F172A",
						}}
						className={isSelected || isToday ? "font-interBold text-sm" : "font-interMedium text-sm"}
					>
						{day}
					</AppText>
				</View>
			</Pressable>
		</View>
	);
});

DateCell.displayName = "DateCell";

const DateGrid = memo(
	({ displayedMonth, selectedDate, today, setDisplayedMonth, setSelectedDate }: DatePickerGridProps) => {
		const { hapticsEnabled } = useSettings();
		const displayedMonthRef = useRef(displayedMonth);
		displayedMonthRef.current = displayedMonth;
		const hapticsRef = useRef(hapticsEnabled);
		hapticsRef.current = hapticsEnabled;

		const calendarDates = useMemo(() => {
			return getCalendarDates(displayedMonth).map((date) => ({
				dateStr: date.toString(),
				day: date.day,
				isCurrentMonth: date.year === displayedMonth.year && date.month === displayedMonth.month,
			}));
		}, [displayedMonth]);

		const todayStr = today.toString();
		const selectedDateStr = selectedDate.toString();

		const handleSelectDate = useCallback(
			(dateStr: string) => {
				triggerHaptic(hapticsRef.current, "selection");
				const date = Temporal.PlainDate.from(dateStr);
				setSelectedDate(date);

				const currentMonth = displayedMonthRef.current;
				if (date.year !== currentMonth.year || date.month !== currentMonth.month) {
					setDisplayedMonth(
						Temporal.PlainYearMonth.from({
							year: date.year,
							month: date.month,
						})
					);
				}
			},
			[setDisplayedMonth, setSelectedDate]
		);

		return (
			<View className="mt-4">
				{/* Weekdays */}
				<View className="flex-row">
					{weekdays.map((day) => (
						<View
							key={day}
							style={{ width: CELL_WIDTH_PERCENT }}
							className="h-9 items-center justify-center"
						>
							<AppText className="font-interSBold text-secondary text-xs">{day}</AppText>
						</View>
					))}
				</View>

				{/* Dates */}
				<View className="flex-row flex-wrap">
					{calendarDates.map((cell) => (
						<DateCell
							key={cell.dateStr}
							dateStr={cell.dateStr}
							day={cell.day}
							isCurrentMonth={cell.isCurrentMonth}
							isToday={cell.dateStr === todayStr}
							isSelected={cell.dateStr === selectedDateStr}
							onSelect={handleSelectDate}
						/>
					))}
				</View>
			</View>
		);
	}
);

DateGrid.displayName = "DatePickerGrid";

export default DateGrid;
