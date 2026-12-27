import React, { memo, useState, useCallback } from "react";
import { View, Pressable, LayoutChangeEvent } from "react-native";
import { MaterialIcons } from "@expo/vector-icons";
import Swipeable from "react-native-gesture-handler/ReanimatedSwipeable";
import Animated, { Extrapolation, interpolate, useAnimatedStyle, SharedValue } from "react-native-reanimated";

// components
import AppText from "./AppText";
import CheckBox from "./CheckBox";
import PatternPill from "./PatternPill";
import { EXPRESSIVE_GAP, getExpressiveRadii, type ExpressiveRadii } from "./ExpressiveItem";

// utils
import type { TaskEntity } from "../features/tasks/task.types";

const AnimatedMaterialIcons = Animated.createAnimatedComponent(MaterialIcons);

interface RightActionProps {
	progress: SharedValue<number>;
	dragX: SharedValue<number>;
	cardWidth: number;
	radii: ExpressiveRadii;
}

const SWIPE_GAP = 6;

const RightAction: React.FC<RightActionProps> = ({ progress, dragX, cardWidth, radii }) => {
	const panelAnimatedStyle = useAnimatedStyle(() => {
		const revealedWidth = Math.min(Math.max(-dragX.value - SWIPE_GAP, 0), Math.max(cardWidth - SWIPE_GAP, 0));
		return {
			width: revealedWidth,
			opacity: interpolate(Math.max(-dragX.value, 0), [0, 12], [0, 1], Extrapolation.CLAMP),
		};
	});

	const binAnimatedStyle = useAnimatedStyle(() => {
		const revealedWidth = Math.min(Math.max(-dragX.value, 0), cardWidth);
		const revealRatio = cardWidth > 0 ? revealedWidth / cardWidth : 0;
		const clampedProgress = Math.min(Math.max(progress.value, revealRatio), 1);

		return {
			opacity: interpolate(clampedProgress, [0, 0.15, 1], [0.2, 0.75, 1], Extrapolation.CLAMP),
			transform: [
				{
					scale: interpolate(clampedProgress, [0, 1], [0.7, 1], Extrapolation.CLAMP),
				},
				{
					rotate: `${interpolate(clampedProgress, [0, 1], [12, 0], Extrapolation.CLAMP)}deg`,
				},
			],
		};
	});

	const labelAnimatedStyle = useAnimatedStyle(() => {
		const revealedWidth = Math.min(Math.max(-dragX.value, 0), cardWidth);
		const revealRatio = cardWidth > 0 ? revealedWidth / cardWidth : 0;
		const clampedProgress = Math.min(Math.max(progress.value, revealRatio), 1);

		return {
			opacity: interpolate(clampedProgress, [0.1, 1], [0, 1], Extrapolation.CLAMP),
			transform: [
				{
					translateY: interpolate(clampedProgress, [0.1, 1], [6, 0], Extrapolation.CLAMP),
				},
			],
		};
	});

	return (
		<View style={{ width: cardWidth }} className="items-end">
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
	const [cardWidth, setCardWidth] = useState(0);
	const [isPressed, setIsPressed] = useState(false);

	const onLayout = useCallback((e: LayoutChangeEvent) => {
		const newWidth = e.nativeEvent.layout.width;
		setCardWidth((prev) => (prev === newWidth ? prev : newWidth));
	}, []);

	if (!item) return null;

	const id = item.id;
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
		<Swipeable
			key={item.id}
			overshootRight={false}
			rightThreshold={cardWidth > 0 ? cardWidth * 0.75 : 200}
			containerStyle={{
				marginBottom: spacingBottom,
				overflow: "hidden",
				...radii,
			}}
			onSwipeableOpen={() => {
				onDelete?.(id);
			}}
			renderRightActions={(progress, dragX) => (
				<RightAction progress={progress} dragX={dragX} cardWidth={cardWidth} radii={radii} />
			)}
		>
			<Pressable
				onLayout={onLayout}
				onPress={() => onPress?.(item)}
				onPressIn={() => setIsPressed(true)}
				onPressOut={() => setIsPressed(false)}
				style={{
					...radii,
					backgroundColor: isPressed ? pressedBg : surfaceBg,
				}}
				className="w-full flex-row items-center gap-3 px-4 py-[18px]"
			>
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
			</Pressable>
		</Swipeable>
	);
};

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
