import { View, Pressable } from "react-native";
import { StatusBar } from "expo-status-bar";
import { router } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";
import AppText from "../../AppText";
import { useSettings } from "../../../context/SettingsContext";
import { triggerHaptic } from "../../../utils/haptics";

const BACKDROP_COLOR = "#EEF1F6";

interface SchedulerLayoutProps {
	title: string;
	children: React.ReactNode;
	onConfirm?: () => void;
}

const SchedulerLayout = ({ title, children, onConfirm }: SchedulerLayoutProps) => {
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();
	const bottomInset = insets.bottom + 16;

	return (
		<View style={{ backgroundColor: BACKDROP_COLOR }} className="flex-1">
			<StatusBar style="dark" animated />

			{/* Floating M3 Expressive Header */}
			<View className="flex-row items-center gap-3 px-4 pt-3 pb-2">
				<Pressable
					onPress={() => {
						triggerHaptic(hapticsEnabled, "selection");
						router.back();
					}}
					accessibilityLabel="Close"
					className="bg-surface h-11 w-11 items-center justify-center rounded-full active:bg-indigo-50"
				>
					<Ionicons name="close" size={22} color="#0F172A" />
				</Pressable>
				<AppText numberOfLines={1} className="font-interBold text-text flex-1 text-2xl capitalize">
					Select {title}
				</AppText>
			</View>

			{/* Screen Content */}
			<View className="flex-1 px-4 pt-3">{children}</View>

			{/* Safe-area-aware Confirm Pill */}
			<View style={{ paddingHorizontal: 16, paddingTop: 12, paddingBottom: bottomInset }}>
				<Pressable
					onPress={() => {
						triggerHaptic(hapticsEnabled, "success");
						(onConfirm ?? (() => router.back()))();
					}}
					style={{ backgroundColor: "#4F46E5" }}
					className="flex-row items-center justify-center gap-2 rounded-full py-4 active:opacity-85"
				>
					<Ionicons name="checkmark-circle" size={20} color="#FFFFFF" />
					<AppText numberOfLines={1} className="font-interSBold text-base text-white capitalize">
						Confirm {title}
					</AppText>
				</Pressable>
			</View>
		</View>
	);
};

export default SchedulerLayout;
