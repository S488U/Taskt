import React from "react";
import { View, Image, Pressable, Linking, ScrollView } from "react-native";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { MaterialIcons, Ionicons } from "@expo/vector-icons";
import Constants from "expo-constants";

import AppText from "../components/AppText";
import ExpressiveItem from "../components/ExpressiveItem";
import { triggerHaptic } from "../utils/haptics";
import { useSettings } from "../context/SettingsContext";

const BACKDROP_COLOR = "#EEF1F6";
const GITHUB_REPO_URL = "https://github.com/S488U/Taskt";

const AboutScreen = () => {
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();
	const appVersion = Constants.expoConfig?.version ?? "0.2.2";

	const handleBack = () => {
		triggerHaptic(hapticsEnabled, "selection");
		router.back();
	};

	const handleOpenGitHub = async () => {
		try {
			triggerHaptic(hapticsEnabled, "selection");
			await Linking.openURL(GITHUB_REPO_URL);
		} catch (error) {
			console.error("Error opening GitHub URL:", error);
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
					About Taskt
				</AppText>
			</View>

			<ScrollView
				className="flex-1"
				showsVerticalScrollIndicator={false}
				contentContainerStyle={{
					paddingHorizontal: 16,
					paddingTop: 20,
					paddingBottom: insets.bottom + 32,
					gap: 24,
				}}
			>
				{/* Hero */}
				<View className="items-center px-4 pt-2">
					<View className="bg-surface mb-4 h-24 w-24 items-center justify-center rounded-3xl">
						<Image
							source={require("../../assets/logo.png")}
							style={{ width: 68, height: 68 }}
							resizeMode="contain"
						/>
					</View>

					<AppText className="font-interBold text-text text-3xl">Taskt</AppText>

					<View className="bg-primary/10 mt-2 rounded-full px-3.5 py-1">
						<AppText className="font-interSBold text-primary text-xs">Version {appVersion}</AppText>
					</View>

					<AppText className="text-secondary font-inter mt-4 text-center text-sm leading-6">
						A local-first task manager built for privacy, reliable offline reminders, and calm daily focus.
					</AppText>
				</View>

				{/* Philosophy */}
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Highlights
					</AppText>
					<View>
						<ExpressiveItem
							isFirst
							isLast={false}
							className="bg-surface flex-row items-center gap-3.5 px-5 py-4"
						>
							<View className="h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
								<Ionicons name="shield-checkmark-outline" size={20} color="#4F46E5" />
							</View>
							<View className="flex-1">
								<AppText className="font-interMedium text-text text-base">Local-First Privacy</AppText>
								<AppText className="text-secondary font-inter mt-0.5 text-xs">
									All tasks stay on your device via SQLite
								</AppText>
							</View>
						</ExpressiveItem>

						<ExpressiveItem
							isFirst={false}
							isLast
							className="bg-surface flex-row items-center gap-3.5 px-5 py-4"
						>
							<View className="h-10 w-10 items-center justify-center rounded-full bg-indigo-50">
								<Ionicons name="notifications-outline" size={20} color="#4F46E5" />
							</View>
							<View className="flex-1">
								<AppText className="font-interMedium text-text text-base">Offline Reminders</AppText>
								<AppText className="text-secondary font-inter mt-0.5 text-xs">
									Timezone-aware alerts without cloud sync
								</AppText>
							</View>
						</ExpressiveItem>
					</View>
				</View>

				{/* Links */}
				<View className="gap-2">
					<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
						Links
					</AppText>
					<View>
						<ExpressiveItem isFirst isLast={false}>
							<Pressable
								onPress={handleOpenGitHub}
								className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
							>
								<View className="flex-row items-center gap-3.5">
									<View className="h-10 w-10 items-center justify-center rounded-full bg-slate-100">
										<Ionicons name="logo-github" size={20} color="#0F172A" />
									</View>
									<View>
										<AppText className="font-interMedium text-text text-base">
											GitHub Repository
										</AppText>
										<AppText className="text-secondary font-inter mt-0.5 text-xs">
											S488U / Taskt
										</AppText>
									</View>
								</View>
								<MaterialIcons name="open-in-new" size={20} color="#64748B" />
							</Pressable>
						</ExpressiveItem>

						<ExpressiveItem isFirst={false} isLast={false}>
							<Pressable
								onPress={() => {
									triggerHaptic(hapticsEnabled, "selection");
									router.push("/privacy");
								}}
								className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
							>
								<AppText className="font-interMedium text-text text-base">Privacy Policy</AppText>
								<MaterialIcons name="chevron-right" size={22} color="#64748B" />
							</Pressable>
						</ExpressiveItem>

						<ExpressiveItem isFirst={false} isLast>
							<Pressable
								onPress={() => {
									triggerHaptic(hapticsEnabled, "selection");
									router.push("/terms");
								}}
								className="flex-row items-center justify-between px-5 py-4 active:bg-indigo-50"
							>
								<AppText className="font-interMedium text-text text-base">Terms & Conditions</AppText>
								<MaterialIcons name="chevron-right" size={22} color="#64748B" />
							</Pressable>
						</ExpressiveItem>
					</View>
				</View>
			</ScrollView>
		</View>
	);
};

export default AboutScreen;
