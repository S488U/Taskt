import React, { useEffect, useState } from "react";
import { View, Animated } from "react-native";
import { Pressable } from "react-native-gesture-handler";

interface checkBoxProps {
	value: boolean;
	onChange: (value: boolean) => void;
}

const CheckBox = ({ value, onChange }: checkBoxProps) => {
	const [scaleAnim] = useState(() => new Animated.Value(value ? 1 : 0));

	useEffect(() => {
		Animated.spring(scaleAnim, {
			toValue: value ? 1 : 0,
			useNativeDriver: true,
			friction: 6,
		}).start();
	}, [value, scaleAnim]);

	const toggleButton = () => {
		onChange(!value);
	};

	return (
		<Pressable onPress={toggleButton} hitSlop={10}>
			<View className="border-primary h-7 w-7 items-center justify-center rounded-full border-2">
				<Animated.View
					style={{
						transform: [{ scale: scaleAnim }],
					}}
					className="bg-primary h-4 w-4 rounded-full"
				/>
			</View>
		</Pressable>
	);
};

export default CheckBox;
