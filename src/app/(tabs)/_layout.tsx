import { useState } from "react";
import { Animated, View, Pressable, Text } from "react-native";
import { TopTabs, type MaterialTopTabBarProps } from "expo-router/js-top-tabs";
import { Ionicons } from "@expo/vector-icons";
import { useSafeAreaInsets } from "react-native-safe-area-context";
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

const PILL_WIDTH = 58;
const PILL_HEIGHT = 32;
const ICON_ROW_TOP = 8;

const ExpressiveTabBar = ({ state, descriptors, emitter, navigateToTab, position, layout }: MaterialTopTabBarProps) => {
	const insets = useSafeAreaInsets();
	const { hapticsEnabled } = useSettings();
	const bottomPadding = insets.bottom > 0 ? insets.bottom : 8;
	const [barWidth, setBarWidth] = useState(layout.width);

	const visibleRoutes = state.routes
		.map((route, routeIndex) => ({ route, routeIndex }))
		.filter(({ route }) => {
			const descriptor = descriptors[route.key];
			return Boolean(TAB_CONFIG[route.name]) && !descriptor?.options.hidden;
		});

	const tabWidth = visibleRoutes.length > 0 && barWidth > 0 ? barWidth / visibleRoutes.length : 0;

	const pillTranslateX =
		visibleRoutes.length > 1 && tabWidth > 0
			? position.interpolate({
					inputRange: visibleRoutes.map(({ routeIndex }) => routeIndex),
					outputRange: visibleRoutes.map((_, visibleIndex) => visibleIndex * tabWidth),
					extrapolate: "clamp",
				})
			: 0;

	return (
		<View
			onLayout={(event) => {
				const width = event.nativeEvent.layout.width;
				if (width > 0 && width !== barWidth) {
					setBarWidth(width);
				}
			}}
			style={{
				flexDirection: "row",
				position: "relative",
				backgroundColor: "#FFFFFF",
				borderTopColor: "#E2E8F0",
				borderTopWidth: 1,
				height: 66 + bottomPadding,
				paddingTop: ICON_ROW_TOP,
				paddingBottom: bottomPadding,
			}}
		>
			{tabWidth > 0 && (
				<Animated.View
					pointerEvents="none"
					style={{
						position: "absolute",
						top: ICON_ROW_TOP,
						left: (tabWidth - PILL_WIDTH) / 2,
						width: PILL_WIDTH,
						height: PILL_HEIGHT,
						borderRadius: 16,
						backgroundColor: "#EEF2FF",
						transform: [{ translateX: pillTranslateX }],
					}}
				/>
			)}

			{visibleRoutes.map(({ route, routeIndex }) => {
				const descriptor = descriptors[route.key];
				const config = TAB_CONFIG[route.name];
				const focused = state.index === routeIndex;
				const label = typeof descriptor?.options.title === "string" ? descriptor.options.title : config.label;

				const activeOpacity =
					visibleRoutes.length > 1
						? position.interpolate({
								inputRange: [routeIndex - 1, routeIndex, routeIndex + 1],
								outputRange: [0, 1, 0],
								extrapolate: "clamp",
							})
						: focused
							? 1
							: 0;

				const inactiveOpacity =
					visibleRoutes.length > 1
						? position.interpolate({
								inputRange: [routeIndex - 1, routeIndex, routeIndex + 1],
								outputRange: [1, 0, 1],
								extrapolate: "clamp",
							})
						: focused
							? 0
							: 1;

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
							justifyContent: "flex-start",
							backgroundColor: "transparent",
						}}
					>
						<View
							style={{
								width: PILL_WIDTH,
								height: PILL_HEIGHT,
								alignItems: "center",
								justifyContent: "center",
							}}
						>
							<Animated.View style={{ position: "absolute", opacity: inactiveOpacity }}>
								<Ionicons name={config.name} size={22} color="#64748B" />
							</Animated.View>
							<Animated.View style={{ position: "absolute", opacity: activeOpacity }}>
								<Ionicons name={config.focusedName} size={22} color="#4F46E5" />
							</Animated.View>
						</View>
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
				swipeEnabled: false,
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
