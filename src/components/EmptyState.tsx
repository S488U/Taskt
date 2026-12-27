import React from "react";
import { View, Pressable } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AppText from "./AppText";

export type EmptyStateType = "first_time" | "all_clear" | "calendar_empty";

export interface EmptyStateProps {
	type: EmptyStateType;
	title: string;
	description: string;
	buttonText?: string;
	secondaryButtonText?: string;
	onAction?: () => void;
	onSecondaryAction?: () => void;
}

const STATE_STYLES: Record<
	EmptyStateType,
	{ icon: keyof typeof Ionicons.glyphMap; outerBg: string; iconColor: string }
> = {
	first_time: {
		icon: "calendar-outline",
		outerBg: "#E0E7FF",
		iconColor: "#4F46E5",
	},
	all_clear: {
		icon: "checkmark-circle-outline",
		outerBg: "#DCFCE7",
		iconColor: "#15803D",
	},
	calendar_empty: {
		icon: "calendar-clear-outline",
		outerBg: "#E0E7FF",
		iconColor: "#4F46E5",
	},
};

const EmptyState: React.FC<EmptyStateProps> = ({
	type,
	title,
	description,
	buttonText,
	secondaryButtonText,
	onAction,
	onSecondaryAction,
}) => {
	const { icon, outerBg, iconColor } = STATE_STYLES[type];

	return (
		<View className="flex-1 items-center justify-center px-6 py-8">
			{/* Flat M3 Expressive layered tonal badge */}
			<View
				style={{
					backgroundColor: outerBg,
					borderRadius: 36,
					marginBottom: 24,
				}}
				className="h-28 w-28 items-center justify-center"
			>
				<View style={{ borderRadius: 24 }} className="bg-surface h-20 w-20 items-center justify-center">
					<Ionicons name={icon} size={38} color={iconColor} />
				</View>
			</View>

			{/* Title & Description */}
			<AppText className="font-interBold text-text mb-2 text-center text-2xl">{title}</AppText>
			<AppText className="text-secondary font-inter mb-8 max-w-xs text-center text-sm leading-6">
				{description}
			</AppText>

			{/* Primary Action Pill */}
			{buttonText && onAction && (
				<Pressable
					onPress={onAction}
					style={{ backgroundColor: "#4F46E5" }}
					className="flex-row items-center justify-center gap-2 rounded-full px-7 py-3.5 active:opacity-85"
				>
					<Ionicons name="add" size={20} color="#FFFFFF" />
					<AppText numberOfLines={1} className="font-interSBold text-base text-white">
						{buttonText}
					</AppText>
				</Pressable>
			)}

			{/* Secondary Tonal Pill */}
			{secondaryButtonText && onSecondaryAction && (
				<Pressable
					onPress={onSecondaryAction}
					style={{ marginTop: 12 }}
					className="bg-surface rounded-full px-6 py-3 active:bg-indigo-50"
				>
					<AppText numberOfLines={1} className="font-interSBold text-primary text-sm">
						{secondaryButtonText}
					</AppText>
				</Pressable>
			)}
		</View>
	);
};

export default React.memo(EmptyState);
