import { forwardRef } from "react";
import { TextInput, type TextInputInstance, type TextInputProps } from "react-native";

type AppTextInputProps = TextInputProps & {
	customClass?: string;
	hasError?: boolean;
};

const AppTextInput = forwardRef<TextInputInstance, AppTextInputProps>(
	(
		{
			customClass = "",
			multiline = false,
			hasError = false,
			placeholderTextColor = "#94A3B8",
			placeholder = "",
			value = "",
			onChangeText,
			style,
			...props
		},
		ref
	) => {
		const inputStyle = {
			paddingTop: multiline ? 16 : 0,
			paddingBottom: multiline ? 16 : 0,
			...(style && typeof style === "object" && !Array.isArray(style) ? style : {}),
		};

		return (
			<TextInput
				ref={ref}
				className={`${customClass} ${multiline ? "min-h-[96px]" : "h-14"} font-inter text-text text-base ${
					hasError ? "text-danger" : ""
				}`}
				style={inputStyle}
				placeholderTextColor={hasError ? "#FCA5A5" : placeholderTextColor}
				textAlignVertical={multiline ? "top" : "center"}
				placeholder={placeholder}
				multiline={multiline}
				value={value}
				onChangeText={onChangeText}
				autoCapitalize="sentences"
				autoCorrect={true}
				autoFocus={!multiline}
				spellCheck={true}
				{...props}
			/>
		);
	}
);

export default AppTextInput;
