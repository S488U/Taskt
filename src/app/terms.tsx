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

const TERMS_SECTIONS = [
	{
		title: "Acceptance of Terms",
		body: "By using Taskt, you agree to these terms. Taskt is provided as a personal offline task management utility.",
	},
	{
		title: "Reliability of Reminders",
		body: "Taskt schedules reminders through Android's alarm system. Manufacturers and battery-saver mechanisms may occasionally delay or suppress notifications if battery optimization is enabled.",
	},
	{
		title: "Disclaimer of Warranties",
		body: 'The app is provided "as is" without warranty of any kind. You are responsible for backing up critical tasks using the export feature.',
	},
];

const TermsScreen = () => {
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
					Terms & Conditions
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
						Terms of Use
					</AppText>
					<View>
						{TERMS_SECTIONS.map((section, index) => (
							<ExpressiveItem
								key={section.title}
								isFirst={index === 0}
								isLast={index === TERMS_SECTIONS.length - 1}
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
						Support & Feedback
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

export default TermsScreen;
