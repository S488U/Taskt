import { View, Pressable, Animated, Easing, ScrollView, KeyboardAvoidingView, Platform } from "react-native";
import { useEffect, useRef, useState } from "react";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons, MaterialIcons } from "@expo/vector-icons";
import type { TextInputInstance } from "react-native";

import AppText from "../../components/AppText";
import AppTextInput from "../../components/AppTextInput";
import ExpressiveItem from "../../components/ExpressiveItem";
import OneTime from "./OneTime";
import Recurring from "./Recurring";

import { useTaskDraft } from "../../context/TaskDraftContext";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";

const BACKDROP_COLOR = "#EEF1F6";

interface TaskFormProps {
	heading: string;
	submitLabel: string;
	onCancel: () => void;
	onSubmit: () => void;
	titleError: boolean;
	onClearTitleError: () => void;
}

const TaskForm = ({ heading, submitLabel, onCancel, onSubmit, titleError, onClearTitleError }: TaskFormProps) => {
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();
	const { draft, updateDraft } = useTaskDraft();

	const [patternWidth, setPatternWidth] = useState(0);
	const [scheduleErrors, setScheduleErrors] = useState({
		oneTime: false,
		recurring: false,
	});
	const descriptionInputRef = useRef<TextInputInstance>(null);
	const [patternAnim] = useState(() => new Animated.Value(draft.pattern === "one-time" ? 0 : 1));

	useEffect(() => {
		Animated.timing(patternAnim, {
			toValue: draft.pattern === "one-time" ? 0 : 1,
			duration: 220,
			easing: Easing.out(Easing.cubic),
			useNativeDriver: true,
		}).start();
	}, [draft.pattern, patternAnim]);

	const sliderTrackWidth = Math.max(patternWidth - 8, 0);
	const sliderSegmentWidth = sliderTrackWidth / 2;
	const sliderTranslateX = patternAnim.interpolate({
		inputRange: [0, 1],
		outputRange: [0, sliderSegmentWidth],
	});

	const isSubmitDisabled = draft.pattern === "one-time" ? scheduleErrors.oneTime : scheduleErrors.recurring;
	const bottomInset = insets.bottom + 16;

	return (
		<KeyboardAvoidingView
			behavior={Platform.OS === "ios" ? "padding" : undefined}
			style={{ backgroundColor: BACKDROP_COLOR }}
			className="flex-1"
		>
			{/* Floating M3 Expressive Top Toolbar */}
			<View className="flex-row items-center gap-3 px-4 pt-3 pb-2">
				<Pressable
					onPress={onCancel}
					accessibilityLabel="Close"
					className="bg-surface h-11 w-11 items-center justify-center rounded-full active:bg-indigo-50"
				>
					<MaterialIcons name="arrow-back" size={22} color="#0F172A" />
				</Pressable>
				<AppText className="font-interBold text-text text-2xl">{heading}</AppText>
			</View>

			{/* Scrollable Form */}
			<ScrollView
				className="flex-1"
				keyboardShouldPersistTaps="handled"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: 12,
					paddingBottom: bottomInset + 24,
					gap: 20,
				}}
			>
				{/* 1. TASK FIELDS */}
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Task
					</AppText>
					<View>
						<ExpressiveItem isFirst isLast={false} style={{ paddingHorizontal: 20 }}>
							<AppTextInput
								hasError={titleError}
								placeholder="What needs to be done?"
								returnKeyType="next"
								blurOnSubmit={false}
								onSubmitEditing={() => descriptionInputRef.current?.focus()}
								onChangeText={(text) => {
									updateDraft({ title: text });
									if (titleError && text.trim() !== "") {
										onClearTitleError();
									}
								}}
								onFocus={() => {
									if (titleError) onClearTitleError();
								}}
								value={draft.title}
								customClass="font-interMedium text-lg"
							/>
						</ExpressiveItem>

						<ExpressiveItem isFirst={false} isLast style={{ paddingHorizontal: 20 }}>
							<AppTextInput
								ref={descriptionInputRef}
								placeholder="Add notes or details (optional)"
								onChangeText={(text) => updateDraft({ description: text })}
								returnKeyType="done"
								blurOnSubmit
								submitBehavior="blurAndSubmit"
								onSubmitEditing={onSubmit}
								multiline
								value={draft.description}
							/>
						</ExpressiveItem>
					</View>

					{titleError && (
						<View className="flex-row items-center gap-1.5 px-1 pt-0.5">
							<Ionicons name="alert-circle-outline" size={14} color="#DC2626" />
							<AppText className="text-danger font-inter text-xs">Title is required.</AppText>
						</View>
					)}
				</View>

				{/* 2. PATTERN (M3 Expressive Segmented Pill) */}
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Type
					</AppText>
					<View
						className="bg-surface relative flex-row rounded-full p-1"
						onLayout={(event) => setPatternWidth(event.nativeEvent.layout.width)}
					>
						<Animated.View
							pointerEvents="none"
							className="bg-primary absolute top-1 bottom-1 left-1 rounded-full"
							style={{
								width: sliderSegmentWidth,
								transform: [{ translateX: sliderTranslateX }],
							}}
						/>
						<Pressable
							onPress={() => {
								triggerHaptic(hapticsEnabled, "selection");
								updateDraft({ pattern: "one-time" });
							}}
							className="flex-1 rounded-full py-3"
						>
							<AppText
								style={{ color: draft.pattern === "one-time" ? "#FFFFFF" : "#475569" }}
								className="font-interSBold text-center text-sm"
							>
								One-time
							</AppText>
						</Pressable>
						<Pressable
							onPress={() => {
								triggerHaptic(hapticsEnabled, "selection");
								updateDraft({ pattern: "recurring" });
							}}
							className="flex-1 rounded-full py-3"
						>
							<AppText
								style={{ color: draft.pattern === "recurring" ? "#FFFFFF" : "#475569" }}
								className="font-interSBold text-center text-sm"
							>
								Recurring
							</AppText>
						</Pressable>
					</View>
				</View>

				{/* 3. SCHEDULE */}
				{draft.pattern === "one-time" ? (
					<OneTime
						onErrorChange={(hasError: boolean) =>
							setScheduleErrors((prev) =>
								prev.oneTime === hasError ? prev : { ...prev, oneTime: hasError }
							)
						}
					/>
				) : (
					<Recurring
						onErrorChange={(hasError: boolean) =>
							setScheduleErrors((prev) =>
								prev.recurring === hasError ? prev : { ...prev, recurring: hasError }
							)
						}
					/>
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
					disabled={isSubmitDisabled}
					onPress={onSubmit}
					style={{ backgroundColor: isSubmitDisabled ? "#CBD5E1" : "#4F46E5" }}
					className="flex-row items-center justify-center gap-2 rounded-full py-4 active:opacity-85"
				>
					<Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
					<AppText numberOfLines={1} className="font-interSBold text-base text-white">
						{submitLabel}
					</AppText>
				</Pressable>
			</View>
		</KeyboardAvoidingView>
	);
};

export default TaskForm;
