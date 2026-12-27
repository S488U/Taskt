import { Pressable, View } from "react-native";
import AppText from "../../AppText";
import { useSettings } from "../../../context/SettingsContext";
import { triggerHaptic } from "../../../utils/haptics";

type Meridian = "AM" | "PM";

type Preset = {
	label: string;
	hour: number;
	minute: number;
	meridian: Meridian;
};

const PRESETS: Preset[] = [
	{ label: "09:00 AM", hour: 9, minute: 0, meridian: "AM" },
	{ label: "01:00 PM", hour: 1, minute: 0, meridian: "PM" },
	{ label: "06:00 PM", hour: 6, minute: 0, meridian: "PM" },
	{ label: "09:00 PM", hour: 9, minute: 0, meridian: "PM" },
];

interface QuickPresetsProps {
	onSelectPreset: (hour: number, minute: number, meridian: Meridian) => void;
}

const QuickPresets = ({ onSelectPreset }: QuickPresetsProps) => {
	const { hapticsEnabled } = useSettings();

	return (
		<View style={{ marginBottom: 8, gap: 10 }}>
			<AppText className="font-interSBold text-secondary px-1 text-xs tracking-wider uppercase">
				Quick Presets
			</AppText>
			<View className="flex-row items-center justify-between gap-2">
				{PRESETS.map((preset) => (
					<Pressable
						key={preset.label}
						onPress={() => {
							triggerHaptic(hapticsEnabled, "selection");
							onSelectPreset(preset.hour, preset.minute, preset.meridian);
						}}
						className="bg-surface flex-1 items-center justify-center rounded-full py-3 active:bg-indigo-50"
					>
						<AppText numberOfLines={1} className="font-interSBold text-text text-[11px]">
							{preset.label}
						</AppText>
					</Pressable>
				))}
			</View>
		</View>
	);
};

export default QuickPresets;
