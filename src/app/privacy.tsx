import React from "react";
import { View, Pressable, ScrollView, Linking } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";

import AppText from "../components/AppText";
import ExpressiveItem from "../components/ExpressiveItem";
import { triggerHaptic } from "../utils/haptics";
import { useSettings } from "../context/SettingsContext";

const BACKDROP_COLOR = "#EEF1F6";
const CONTACT_EMAIL = "shahabasahx@gmail.com";

const PRIVACY_SECTIONS = [
	{
		title: "Local-First Storage",
		body: "Taskt stores all your tasks, schedules, and custom settings locally on your device via SQLite. We do not transmit or store your personal tasks on any remote servers.",
	},
	{
		title: "Zero Tracking",
		body: "We do not collect personal identifiers, usage telemetry, advertising IDs, or analytics.",
	},
	{
		title: "Device Permissions",
		body: "Notifications, exact alarms, and optional battery exemption are used solely to alert you of tasks you explicitly scheduled.",
	},
];

const PrivacyScreen = () => {
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();

	const handleBack = () => {
		triggerHaptic(hapticsEnabled, "selection");
		router.back();
	};

	const handleContact = async () => {
		try {
			triggerHaptic(hapticsEnabled, "selection");
			await Linking.openURL(`mailto:${CONTACT_EMAIL}`);
		} catch (error) {
			console.error("Error opening email client:", error);
		}
	};

	return (
		<View style={{ backgroundColor: BACKDROP_COLOR }} className="flex-1">
			{/* Floating Top Toolbar */}
			<View className="flex-row items-center gap-3 px-4 pt-3 pb-2">
				<Pressable
					onPress={handleBack}
					accessibilityLabel="Go back"
					className="bg-surface h-11 w-11 items-center justify-center rounded-full active:bg-indigo-50"
				>
					<MaterialIcons name="arrow-back" size={22} color="#0F172A" />
				</Pressable>
				<AppText numberOfLines={1} className="font-interBold text-text flex-1 text-2xl">
					Privacy Policy
				</AppText>
			</View>

			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: 12,
					paddingBottom: insets.bottom + 32,
					gap: 20,
				}}
			>
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Data & Permissions
					</AppText>
					<View>
						{PRIVACY_SECTIONS.map((section, index) => (
							<ExpressiveItem
								key={section.title}
								isFirst={index === 0}
								isLast={index === PRIVACY_SECTIONS.length - 1}
								className="bg-surface gap-1.5 px-5 py-4"
							>
								<AppText className="font-interSBold text-text text-base">{section.title}</AppText>
								<AppText className="text-secondary font-inter text-sm leading-5">
									{section.body}
								</AppText>
							</ExpressiveItem>
						))}
					</View>
				</View>

				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Contact
					</AppText>
					<ExpressiveItem isFirst isLast>
						<Pressable
							onPress={handleContact}
							className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
						>
							<View className="flex-row items-center gap-3.5">
								<View className="h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
									<Ionicons name="mail-outline" size={20} color="#4F46E5" />
								</View>
								<View>
									<AppText className="font-interMedium text-text text-base">Email Developer</AppText>
									<AppText className="text-secondary font-inter mt-0.5 text-xs">
										{CONTACT_EMAIL}
									</AppText>
								</View>
							</View>
							<MaterialIcons name="open-in-new" size={20} color="#64748B" />
						</Pressable>
					</ExpressiveItem>
				</View>
			</ScrollView>
		</View>
	);
};

export default PrivacyScreen;
