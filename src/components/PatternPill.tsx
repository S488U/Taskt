import { View } from "react-native";
import AppText from "./AppText";

interface PatternPillProps {
	pattern: string;
	checked: boolean;
}

const PatternPill = ({ pattern = "one-time", checked }: PatternPillProps) => {
	const strikePill = checked ? "bg-secondary/10" : "bg-primary/10";
	const strikePillText = checked ? "text-secondary/50" : "text-primary";
	return (
		<View
			className={`min-w-[74px] shrink-0 items-center justify-center rounded-full border-none px-2.5 py-1 ${strikePill}`}
		>
			<AppText className={`font-interSBold text-[10px] leading-3 tracking-wide uppercase ${strikePillText}`}>
				{pattern}
			</AppText>
		</View>
	);
};

export default PatternPill;
