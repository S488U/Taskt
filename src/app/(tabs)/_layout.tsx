import { useEffect } from "react";
import { View, Pressable, Text } from "react-native";
import { TopTabs, type MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import Animated, { useSharedValue, useAnimatedStyle, withSpring, withTiming } from "react-native-reanimated";
import { useSettings } from "../../context/SettingsContext";
import { triggerHaptic } from "../../utils/haptics";

type TabIconConfig = {
	name: keyof typeof Ionicons.glyphMap;
	focusedName: keyof typeof Ionicons.glyphMap;
	label: string;
};

const TAB_CONFIG: Record<string, TabIconConfig> = {
	index: { name: "home-outline", focusedName: "home", label: "Home" },
	calendar: { name: "calendar-outline", focusedName: "calendar", label: "Calendar" },
	settings: { name: "settings-outline", focusedName: "settings", label: "Settings" },
};

const AnimatedTabIcon = ({
	name,
	focusedName,
	focused,
}: {
	name: keyof typeof Ionicons.glyphMap;
	focusedName: keyof typeof Ionicons.glyphMap;
	focused: boolean;
}) => {
	const scaleX = useSharedValue(focused ? 1 : 0.3);
	const opacity = useSharedValue(focused ? 1 : 0);

	useEffect(() => {
		if (focused) {
			scaleX.value = withSpring(1, { damping: 14, stiffness: 160 });
			opacity.value = withTiming(1, { duration: 160 });
		} else {
			scaleX.value = withTiming(0.3, { duration: 140 });
			opacity.value = withTiming(0, { duration: 140 });
		}
	}, [focused, scaleX, opacity]);

	const pillAnimatedStyle = useAnimatedStyle(() => ({
		transform: [{ scaleX: scaleX.value }],
		opacity: opacity.value,
	}));

	return (
		<View
			style={{
				width: 58,
				height: 32,
				alignItems: "center",
				justifyContent: "center",
			}}
		>
			<Animated.View
				style={[
					{
						position: "absolute",
						width: 58,
						height: 32,
						borderRadius: 16,
						backgroundColor: "#EEF2FF",
					},
					pillAnimatedStyle,
				]}
			/>
			<Ionicons name={focused ? focusedName : name} size={22} color={focused ? "#4F46E5" : "#64748B"} />
		</View>
	);
};

const ExpressiveTabBar = ({ state, descriptors, emitter, navigateToTab }: MaterialTopTabBarProps) => {
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();
	const bottomPadding = insets.bottom > 0 ? insets.bottom : 8;

	return (
		<View
			style={{
				flexDirection: "row",
				backgroundColor: "#FFFFFF",
				borderTopColor: "#E2E8F0",
				borderTopWidth: 1,
				height: 66 + bottomPadding,
				paddingTop: 6,
				paddingBottom: bottomPadding,
			}}
		>
			{state.routes.map((route, index) => {
				const descriptor = descriptors[route.key];
				const config = TAB_CONFIG[route.name];
				if (!config || descriptor?.options.hidden) return null;

				const focused = state.index === index;
				const label = typeof descriptor?.options.title === "string" ? descriptor.options.title : config.label;

				const handlePress = () => {
					const event = emitter.emit({
						type: "tabPress",
						target: route.key,
						canPreventDefault: true,
					});

					if (!event.defaultPrevented && !focused) {
						triggerHaptic(hapticsEnabled, "selection");
						navigateToTab(route.key);
					}
				};

				return (
					<Pressable
						key={route.key}
						onPress={handlePress}
						accessibilityRole="tab"
						accessibilityState={{ selected: focused }}
						accessibilityLabel={descriptor?.options.tabBarAccessibilityLabel ?? label}
						style={{
							flex: 1,
							alignItems: "center",
							justifyContent: "center",
							backgroundColor: "transparent",
						}}
					>
						<AnimatedTabIcon name={config.name} focusedName={config.focusedName} focused={focused} />
						<Text
							style={{
								fontFamily: "InterSemiBold",
								fontSize: 12,
								marginTop: 2,
								color: focused ? "#0F172A" : "#64748B",
							}}
						>
							{label}
						</Text>
					</Pressable>
				);
			})}
		</View>
	);
};

const TabLayout = () => {
	return (
		<TopTabs
			tabBarPosition="bottom"
			tabBar={(props) => <ExpressiveTabBar {...props} />}
			screenOptions={{
				swipeEnabled: true,
				animationEnabled: true,
				lazy: false,
				sceneStyle: { backgroundColor: "#EEF1F6" },
			}}
		>
			<TopTabs.Screen name="index" options={{ title: "Home" }} />
			<TopTabs.Screen name="calendar" options={{ title: "Calendar" }} />
			<TopTabs.Screen name="settings" options={{ title: "Settings" }} />
		</TopTabs>
	);
};

export default TabLayout;
