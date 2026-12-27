import { Pressable, View } from "react-native";
import { router } from "expo-router";

// components
import Header from "../../components/Header";
import Today from "../../components/Today";
import SavedTasks from "./SavedTasks";

// custom hooks
import useGreeter from "../../hooks/useGreeter";
import { useSettings } from "../../context/SettingsContext";

const TodoScreen = () => {
	const { greeter } = useGreeter();
	const { greeterSize } = useSettings();

	return (
		<View style={{ backgroundColor: "#EEF1F6" }} className="relative flex-1 p-3 px-4">
			{/* <Header title="Taskt"/> */}

			<Pressable onPress={() => router.push("/settings")} style={{ marginBottom: 14 }} className="px-1 pt-1">
				<Header title={greeter} customClass={greeterSize ? "text-2xl leading-7" : "text-4xl leading-[44px]"} />
				<Today />
			</Pressable>

			<View className="flex-1">
				<SavedTasks />
			</View>
		</View>
	);
};

export default TodoScreen;
