import React from "react";
import { View, type ViewProps, type ViewStyle } from "react-native";

export const EXPRESSIVE_OUTER_RADIUS = 24;
export const EXPRESSIVE_INNER_RADIUS = 6;
export const EXPRESSIVE_GAP = 3;

export interface ExpressiveRadii {
	borderTopLeftRadius: number;
	borderTopRightRadius: number;
	borderBottomLeftRadius: number;
	borderBottomRightRadius: number;
}

/**
 * Computes Material 3 Expressive grouped corner radii for an item in a vertical list.
 * Outer corners (top of first item, bottom of last item) are generously rounded;
 * inner corners between adjacent items stay tight to form a cohesive group.
 */
export function getExpressiveRadii(isFirst = true, isLast = true): ExpressiveRadii {
	const top = isFirst ? EXPRESSIVE_OUTER_RADIUS : EXPRESSIVE_INNER_RADIUS;
	const bottom = isLast ? EXPRESSIVE_OUTER_RADIUS : EXPRESSIVE_INNER_RADIUS;

	return {
		borderTopLeftRadius: top,
		borderTopRightRadius: top,
		borderBottomLeftRadius: bottom,
		borderBottomRightRadius: bottom,
	};
}

export interface ExpressiveItemProps extends ViewProps {
	isFirst?: boolean;
	isLast?: boolean;
	gap?: number;
	style?: ViewStyle | ViewStyle[];
	children: React.ReactNode;
}

/**
 * Reusable Material 3 Expressive tonal surface container for grouped list items.
 * No drop shadows; uses corner-radius contrast and tight spacing to group items cleanly.
 */
const ExpressiveItem: React.FC<ExpressiveItemProps> = ({
	isFirst = true,
	isLast = true,
	gap = EXPRESSIVE_GAP,
	style,
	className,
	children,
	...rest
}) => {
	const radii = getExpressiveRadii(isFirst, isLast);

	return (
		<View
			style={[
				radii,
				{
					overflow: "hidden",
					marginBottom: isLast ? 0 : gap,
				},
				style,
			]}
			className={className ?? "bg-surface"}
			{...rest}
		>
			{children}
		</View>
	);
};

export default ExpressiveItem;
