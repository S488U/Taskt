import { View } from "react-native";
import { Ionicons } from "@expo/vector-icons";
import AppText from "../../AppText";

interface ErrorLayoutProps {
	error: string;
	customClass?: string;
}

const ErrorLayout = ({ error, customClass = "" }: ErrorLayoutProps) => {
	return (
		<View
			style={{ backgroundColor: "#FEE2E2" }}
			className={`${customClass} flex-row items-center gap-2 rounded-2xl px-4 py-3`}
		>
			<Ionicons name="alert-circle-outline" size={18} color="#DC2626" />
			<AppText className="font-interMedium flex-1 text-sm text-red-700">{error}</AppText>
		</View>
	);
};

export default ErrorLayout;
