import React, { memo, useCallback, useMemo } from "react";
import { View, LayoutChangeEvent, StyleSheet } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import { GestureDetector, Pressable, usePanGesture } from "react-native-gesture-handler";
import Animated, {
	Easing,
	Extrapolation,
	ReduceMotion,
	interpolate,
	useAnimatedStyle,
	useSharedValue,
	withSpring,
	withTiming,
	type SharedValue,
} from "react-native-reanimated";
import { scheduleOnRN } from "react-native-worklets";

// components
import AppText from "./AppText";
import CheckBox from "./CheckBox";
import PatternPill from "./PatternPill";
import { EXPRESSIVE_GAP, getExpressiveRadii, type ExpressiveRadii } from "./ExpressiveItem";

// utils
import type { TaskEntity } from "../features/tasks/task.types";

const AnimatedMaterialIcons = Animated.createAnimatedComponent(MaterialIcons);

const SWIPE_GAP = 6;
const SWIPE_EDGE_WIDTH = 100;
const DELETE_THRESHOLD_RATIO = 0.75;
const FALLBACK_THRESHOLD = 200;
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1);

interface RightActionProps {
	dragX: SharedValue<number>;
	cardWidth: SharedValue<number>;
	radii: ExpressiveRadii;
}

const RightAction: React.FC<RightActionProps> = ({ dragX, cardWidth, radii }) => {
	const panelAnimatedStyle = useAnimatedStyle(() => {
		const width = cardWidth.get();
		const offset = Math.max(-dragX.get(), 0);
		const revealedWidth = width > 0 ? Math.min(Math.max(offset - SWIPE_GAP, 0), Math.max(width - SWIPE_GAP, 0)) : 0;
		return {
			width: revealedWidth,
			opacity: interpolate(offset, [0, 12], [0, 1], Extrapolation.CLAMP),
		};
	});

	const binAnimatedStyle = useAnimatedStyle(() => {
		const width = cardWidth.get();
		const offset = Math.max(-dragX.get(), 0);
		const revealRatio = width > 0 ? Math.min(offset / width, 1) : 0;

		return {
			opacity: interpolate(revealRatio, [0, 0.15, 1], [0.2, 0.75, 1], Extrapolation.CLAMP),
			transform: [
				{
					scale: interpolate(revealRatio, [0, 1], [0.7, 1], Extrapolation.CLAMP),
				},
				{
					rotate: `${interpolate(revealRatio, [0, 1], [12, 0], Extrapolation.CLAMP)}deg`,
				},
			],
		};
	});

	const labelAnimatedStyle = useAnimatedStyle(() => {
		const width = cardWidth.get();
		const offset = Math.max(-dragX.get(), 0);
		const revealRatio = width > 0 ? Math.min(offset / width, 1) : 0;

		return {
			opacity: interpolate(revealRatio, [0.1, 1], [0, 1], Extrapolation.CLAMP),
			transform: [
				{
					translateY: interpolate(revealRatio, [0.1, 1], [6, 0], Extrapolation.CLAMP),
				},
			],
		};
	});

	return (
		<View pointerEvents="none" style={[StyleSheet.absoluteFill, styles.rightActionContainer]}>
			<Animated.View
				style={[
					panelAnimatedStyle,
					{
						overflow: "hidden",
						borderTopRightRadius: radii.borderTopRightRadius,
						borderBottomRightRadius: radii.borderBottomRightRadius,
						borderTopLeftRadius: 20,
						borderBottomLeftRadius: 20,
						backgroundColor: "#EF4444",
						height: "100%",
					},
				]}
			>
				<View className="h-full w-full items-center justify-center">
					<View className="min-w-20 items-center justify-center gap-1.5">
						<AnimatedMaterialIcons
							name="delete-outline"
							size={28}
							color="#FFF7ED"
							style={binAnimatedStyle}
						/>
						<Animated.View style={labelAnimatedStyle}>
							<AppText className="font-interMedium text-surface text-xs tracking-wider uppercase">
								Delete
							</AppText>
						</Animated.View>
					</View>
				</View>
			</Animated.View>
		</View>
	);
};

export interface CardProps {
	item: TaskEntity;
	checked?: boolean;
	isFirst?: boolean;
	isLast?: boolean;
	bottomGap?: number;
	onDelete?: (id: string) => void;
	onToggle?: (id: string, nextValue: boolean) => void;
	onPress?: (task: TaskEntity) => void;
}

const Card: React.FC<CardProps> = ({
	item,
	checked: propsChecked,
	isFirst = true,
	isLast = true,
	bottomGap,
	onDelete,
	onToggle,
	onPress,
}) => {
	const dragX = useSharedValue(0);
	const startDragX = useSharedValue(0);
	const cardWidth = useSharedValue(0);
	const isDeleting = useSharedValue(false);

	const onLayout = useCallback(
		(e: LayoutChangeEvent) => {
			const newWidth = e.nativeEvent.layout.width;
			if (newWidth > 0 && newWidth !== cardWidth.get()) {
				cardWidth.set(newWidth);
			}
		},
		[cardWidth]
	);

	const id = item?.id;

	const panConfig = useMemo(
		() => ({
			activeOffsetX: [-16, 9999] as [number, number],
			failOffsetY: [-10, 10] as [number, number],
			hitSlop: { right: 0, width: SWIPE_EDGE_WIDTH },
			onActivate: () => {
				"worklet";
				if (isDeleting.get()) return;
				startDragX.set(dragX.get());
			},
			onUpdate: (event: { translationX: number }) => {
				"worklet";
				if (isDeleting.get()) return;
				const width = cardWidth.get();
				const minX = width > 0 ? -width : -400;
				const next = startDragX.get() + event.translationX;
				dragX.set(Math.min(0, Math.max(minX, next)));
			},
			onDeactivate: (event: { velocityX: number }) => {
				"worklet";
				if (isDeleting.get()) return;
				const width = cardWidth.get();
				const threshold = width > 0 ? width * DELETE_THRESHOLD_RATIO : FALLBACK_THRESHOLD;
				if (-dragX.get() >= threshold && onDelete && id) {
					isDeleting.set(true);
					const targetX = width > 0 ? -width : -400;
					dragX.set(
						withTiming(
							targetX,
							{ duration: 180, easing: EASE_OUT, reduceMotion: ReduceMotion.System },
							(f) => {
								if (f) {
									scheduleOnRN(onDelete, id);
								}
							}
						)
					);
				} else {
					dragX.set(
						withSpring(0, {
							duration: 300,
							dampingRatio: 0.9,
							velocity: event.velocityX,
							overshootClamping: true,
							reduceMotion: ReduceMotion.System,
						})
					);
				}
			},
		}),
		[cardWidth, dragX, id, isDeleting, onDelete, startDragX]
	);

	const panGesture = usePanGesture(panConfig);

	const cardAnimatedStyle = useAnimatedStyle(() => ({
		transform: [{ translateX: dragX.get() }],
	}));

	if (!item) return null;

	const checked = propsChecked !== undefined ? propsChecked : item.status === "done";
	const title = item.title?.trim() || "";
	const desc = item.description?.trim();
	const pattern = item.kind ? (item.kind === "one_time" ? "one-time" : "recurring") : "one-time";
	const radii = getExpressiveRadii(isFirst, isLast);

	const strikeThroughText = checked ? "line-through text-text/35" : "";
	const strikeSubText = checked ? "line-through text-secondary/45" : "text-secondary";
	const surfaceBg = checked ? "#E5EAF1" : "#FFFFFF";
	const pressedBg = checked ? "#DAE0E9" : "#EEF2FF";
	const spacingBottom = bottomGap !== undefined ? bottomGap : isLast ? 0 : EXPRESSIVE_GAP;

	const handleToggle = (nextValue: boolean) => {
		onToggle?.(id, nextValue);
	};

	return (
		<GestureDetector gesture={panGesture} touchAction="pan-y">
			<View
				style={{
					marginBottom: spacingBottom,
					overflow: "hidden",
					...radii,
				}}
			>
				<RightAction dragX={dragX} cardWidth={cardWidth} radii={radii} />
				<Animated.View style={cardAnimatedStyle}>
					<Pressable
						onLayout={onLayout}
						onPress={() => onPress?.(item)}
						unstable_pressDelay={75}
						style={({ pressed }) => ({
							...radii,
							backgroundColor: pressed ? pressedBg : surfaceBg,
						})}
					>
						<View className="w-full flex-row items-center gap-3 px-4 py-[18px]">
							<CheckBox value={checked} onChange={handleToggle} />
							<View className="flex-1 flex-row items-center gap-3.5">
								<View className="flex-1 justify-center">
									<AppText
										numberOfLines={2}
										ellipsizeMode="tail"
										className={`${strikeThroughText} font-interMedium text-text text-lg leading-6 capitalize`}
									>
										{title}
									</AppText>

									{desc && (
										<AppText
											numberOfLines={2}
											ellipsizeMode="tail"
											className={`${strikeSubText} text-secondary mt-0.5 text-sm leading-5`}
										>
											{desc}
										</AppText>
									)}
								</View>

								<PatternPill pattern={pattern} checked={checked} />
							</View>
						</View>
					</Pressable>
				</Animated.View>
			</View>
		</GestureDetector>
	);
};

const styles = StyleSheet.create({
	rightActionContainer: {
		alignItems: "flex-end",
	},
});

export default memo(Card, (prev, next) => {
	return (
		prev.item.id === next.item.id &&
		prev.checked === next.checked &&
		prev.isFirst === next.isFirst &&
		prev.isLast === next.isLast &&
		prev.bottomGap === next.bottomGap &&
		prev.item.status === next.item.status &&
		prev.item.title === next.item.title &&
		prev.item.description === next.item.description &&
		prev.item.kind === next.item.kind &&
		prev.onDelete === next.onDelete &&
		prev.onToggle === next.onToggle &&
		prev.onPress === next.onPress
	);
});
