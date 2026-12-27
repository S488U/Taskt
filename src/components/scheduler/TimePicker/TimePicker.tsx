import React, { forwardRef, useCallback, useImperativeHandle, useMemo, useRef, useState } from "react";
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, View } from "react-native";

import Animated, { useAnimatedScrollHandler, useSharedValue } from "react-native-reanimated";
import { Temporal } from "@js-temporal/polyfill";

import AppText from "../../AppText";
import WheelItem, { ITEM_HEIGHT } from "./WheelItem";
import { getCurrentTimeSegments } from "../../../utils/temporal/timePicker";
import { useSettings } from "../../../context/SettingsContext";
import { useTaskDraft } from "../../../context/TaskDraftContext";
import { triggerHaptic } from "../../../utils/haptics";

type Meridian = "AM" | "PM";

const REPEAT_COUNT = 12;
const MIDDLE_REPEAT = Math.floor(REPEAT_COUNT / 2);

const HOURS = Array.from({ length: 12 }, (_, index) => String(index + 1).padStart(2, "0"));
const MINUTES = Array.from({ length: 60 }, (_, index) => String(index).padStart(2, "0"));
const MERIDIANS: Meridian[] = ["AM", "PM"];

const INFINITE_HOURS = Array.from({ length: HOURS.length * REPEAT_COUNT }, (_, index) => HOURS[index % HOURS.length]);
const INFINITE_MINUTES = Array.from(
	{ length: MINUTES.length * REPEAT_COUNT },
	(_, index) => MINUTES[index % MINUTES.length]
);

const CONTENT_CONTAINER_STYLE = { paddingVertical: ITEM_HEIGHT };

const getWheelItemLayout = (_: ArrayLike<string> | null | undefined, index: number) => ({
	length: ITEM_HEIGHT,
	offset: ITEM_HEIGHT * index,
	index,
});

const hourKeyExtractor = (_: string, index: number) => `hour-${index}`;
const minuteKeyExtractor = (_: string, index: number) => `minute-${index}`;
const meridianKeyExtractor = (_: string, index: number) => `meridian-${index}`;

export type TimePickerRef = {
	scrollToTime: (hour: number, minute: number, meridian: Meridian) => void;
	getTime: () => { hour: number; minute: number; meridian: Meridian };
};

const TimePicker = forwardRef<TimePickerRef>((_, ref) => {
	const { hapticsEnabled } = useSettings();
	const { draft } = useTaskDraft();

	const initialTime = useMemo(() => {
		if (draft.time) {
			try {
				const parsed = Temporal.PlainTime.from(draft.time);
				const meridian: Meridian = parsed.hour >= 12 ? "PM" : "AM";
				const hour = parsed.hour % 12 || 12;
				return { hour, minute: parsed.minute, meridian };
			} catch {
				// fallback to current time
			}
		}
		const seg = getCurrentTimeSegments();
		return { hour: seg.hour, minute: seg.minute, meridian: seg.meridian as Meridian };
	}, [draft.time]);

	const [hour, setHour] = useState(initialTime.hour);
	const [minute, setMinute] = useState(initialTime.minute);
	const [meridian, setMeridian] = useState<Meridian>(initialTime.meridian);

	const hourRef = useRef<FlatList<string>>(null);
	const minuteRef = useRef<FlatList<string>>(null);
	const meridianRef = useRef<FlatList<string>>(null);
	const hapticsRef = useRef(hapticsEnabled);
	hapticsRef.current = hapticsEnabled;

	const hourScrollY = useSharedValue(0);
	const minuteScrollY = useSharedValue(0);
	const meridianScrollY = useSharedValue(0);

	const initialHourIndex = useMemo(() => MIDDLE_REPEAT * HOURS.length + (initialTime.hour - 1), [initialTime.hour]);
	const initialMinuteIndex = useMemo(() => MIDDLE_REPEAT * MINUTES.length + initialTime.minute, [initialTime.minute]);
	const initialMeridianIndex = useMemo(() => (initialTime.meridian === "AM" ? 0 : 1), [initialTime.meridian]);

	useImperativeHandle(
		ref,
		() => ({
			scrollToTime: (h, m, mer) => {
				setHour(h);
				setMinute(m);
				setMeridian(mer);

				const hourIndex = MIDDLE_REPEAT * HOURS.length + (h - 1);
				const minuteIndex = MIDDLE_REPEAT * MINUTES.length + m;
				const meridianIndex = mer === "AM" ? 0 : 1;

				hourRef.current?.scrollToOffset({ offset: hourIndex * ITEM_HEIGHT, animated: true });
				minuteRef.current?.scrollToOffset({ offset: minuteIndex * ITEM_HEIGHT, animated: true });
				meridianRef.current?.scrollToOffset({ offset: meridianIndex * ITEM_HEIGHT, animated: true });
			},
			getTime: () => ({ hour, minute, meridian }),
		}),
		[hour, minute, meridian]
	);

	const hourScrollHandler = useAnimatedScrollHandler({
		onScroll: (event) => {
			hourScrollY.value = event.contentOffset.y;
		},
	});

	const minuteScrollHandler = useAnimatedScrollHandler({
		onScroll: (event) => {
			minuteScrollY.value = event.contentOffset.y;
		},
	});

	const meridianScrollHandler = useAnimatedScrollHandler({
		onScroll: (event) => {
			meridianScrollY.value = event.contentOffset.y;
		},
	});

	// Stable memoized renderers so updating selected time doesn't recreate wheel closures
	const renderHourItem = useCallback(
		({ item, index }: { item: string; index: number }) => (
			<WheelItem item={item} index={index} scrollY={hourScrollY} width={72} />
		),
		[hourScrollY]
	);

	const renderMinuteItem = useCallback(
		({ item, index }: { item: string; index: number }) => (
			<WheelItem item={item} index={index} scrollY={minuteScrollY} width={72} />
		),
		[minuteScrollY]
	);

	const renderMeridianItem = useCallback(
		({ item, index }: { item: string; index: number }) => (
			<WheelItem item={item} index={index} scrollY={meridianScrollY} width={68} fontSize={24} />
		),
		[meridianScrollY]
	);

	const handleHourMomentumEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
		triggerHaptic(hapticsRef.current, "selection");
		const offset = event.nativeEvent.contentOffset.y;
		const index = Math.round(offset / ITEM_HEIGHT);
		const value = index % HOURS.length;
		const normalizedValue = value < 0 ? value + HOURS.length : value;
		const newHour = normalizedValue + 1;

		setHour((prev) => (prev === newHour ? prev : newHour));

		if (index < HOURS.length * 3 || index > INFINITE_HOURS.length - HOURS.length * 3) {
			const middleIndex = MIDDLE_REPEAT * HOURS.length + normalizedValue;
			requestAnimationFrame(() => {
				hourRef.current?.scrollToOffset({ offset: middleIndex * ITEM_HEIGHT, animated: false });
				hourScrollY.value = middleIndex * ITEM_HEIGHT;
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const handleMinuteMomentumEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
		triggerHaptic(hapticsRef.current, "selection");
		const offset = event.nativeEvent.contentOffset.y;
		const index = Math.round(offset / ITEM_HEIGHT);
		const value = index % MINUTES.length;
		const normalizedValue = value < 0 ? value + MINUTES.length : value;

		setMinute((prev) => (prev === normalizedValue ? prev : normalizedValue));

		if (index < MINUTES.length * 3 || index > INFINITE_MINUTES.length - MINUTES.length * 3) {
			const middleIndex = MIDDLE_REPEAT * MINUTES.length + normalizedValue;
			requestAnimationFrame(() => {
				minuteRef.current?.scrollToOffset({ offset: middleIndex * ITEM_HEIGHT, animated: false });
				minuteScrollY.value = middleIndex * ITEM_HEIGHT;
			});
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, []);

	const handleMeridianMomentumEnd = useCallback((event: NativeSyntheticEvent<NativeScrollEvent>) => {
		triggerHaptic(hapticsRef.current, "selection");
		const offset = event.nativeEvent.contentOffset.y;
		const index = Math.round(offset / ITEM_HEIGHT);
		const normalizedValue = Math.max(0, Math.min(1, index));
		const next = MERIDIANS[normalizedValue];
		setMeridian((prev) => (prev === next ? prev : next));
	}, []);

	return (
		<View style={{ borderRadius: 24 }} className="bg-surface w-full px-5 py-7">
			{/* Selected Time Hero */}
			<View className="mb-6 items-center">
				<AppText className="font-interSBold text-secondary mb-2 text-xs tracking-wider uppercase">
					Selected Time
				</AppText>

				<AppText className="font-interBold text-primary text-5xl">
					{String(hour).padStart(2, "0")}:{String(minute).padStart(2, "0")}{" "}
					<AppText className="font-interBold text-primary text-3xl">{meridian}</AppText>
				</AppText>
			</View>

			{/* Picker Wheels */}
			<View className="relative h-43 w-full overflow-hidden rounded-2xl">
				{/* Flat M3 tonal selection indicator */}
				<View
					pointerEvents="none"
					style={{
						position: "absolute",
						top: ITEM_HEIGHT,
						left: 0,
						right: 0,
						height: ITEM_HEIGHT,
						backgroundColor: "#EEF2FF",
						borderRadius: 16,
					}}
				/>

				<View className="h-full flex-row items-center justify-center">
					<Animated.FlatList
						ref={hourRef as any}
						data={INFINITE_HOURS}
						keyExtractor={hourKeyExtractor}
						renderItem={renderHourItem}
						showsVerticalScrollIndicator={false}
						snapToInterval={ITEM_HEIGHT}
						decelerationRate="fast"
						bounces={false}
						overScrollMode="never"
						scrollEventThrottle={16}
						initialNumToRender={7}
						windowSize={5}
						maxToRenderPerBatch={5}
						contentContainerStyle={CONTENT_CONTAINER_STYLE}
						initialScrollIndex={initialHourIndex}
						getItemLayout={getWheelItemLayout}
						onScroll={hourScrollHandler}
						onMomentumScrollEnd={handleHourMomentumEnd}
					/>

					<View style={{ height: ITEM_HEIGHT, width: 24, alignItems: "center", justifyContent: "center" }}>
						<AppText className="font-interBold text-text text-3xl">:</AppText>
					</View>

					<Animated.FlatList
						ref={minuteRef as any}
						data={INFINITE_MINUTES}
						keyExtractor={minuteKeyExtractor}
						renderItem={renderMinuteItem}
						showsVerticalScrollIndicator={false}
						snapToInterval={ITEM_HEIGHT}
						decelerationRate="fast"
						bounces={false}
						overScrollMode="never"
						scrollEventThrottle={16}
						initialNumToRender={7}
						windowSize={5}
						maxToRenderPerBatch={5}
						contentContainerStyle={CONTENT_CONTAINER_STYLE}
						initialScrollIndex={initialMinuteIndex}
						getItemLayout={getWheelItemLayout}
						onScroll={minuteScrollHandler}
						onMomentumScrollEnd={handleMinuteMomentumEnd}
					/>

					<Animated.FlatList
						ref={meridianRef as any}
						data={MERIDIANS}
						keyExtractor={meridianKeyExtractor}
						renderItem={renderMeridianItem}
						showsVerticalScrollIndicator={false}
						snapToInterval={ITEM_HEIGHT}
						decelerationRate="fast"
						bounces={false}
						overScrollMode="never"
						scrollEventThrottle={16}
						initialNumToRender={7}
						windowSize={5}
						maxToRenderPerBatch={5}
						contentContainerStyle={CONTENT_CONTAINER_STYLE}
						initialScrollIndex={initialMeridianIndex}
						getItemLayout={getWheelItemLayout}
						onScroll={meridianScrollHandler}
						onMomentumScrollEnd={handleMeridianMomentumEnd}
					/>
				</View>
			</View>

			{/* Hint */}
			<View className="mt-6 items-center">
				<AppText className="font-inter text-secondary text-xs">Swipe up or down to adjust the time</AppText>
			</View>
		</View>
	);
});

TimePicker.displayName = "TimePicker";

export default TimePicker;
